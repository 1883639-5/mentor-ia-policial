// Um banco por concurso (desenho da versão web, 4.2): o ativo fica na memória e é guardado inteiro a cada mudança.
//   <conta>/perfis       último concurso usado, os já criados e o nome dos que são da pessoa
//   <conta>/<concurso>   o arquivo do banco
//   <conta>/<concurso>/nuvem   o que falta enviar (estado.ts)
// O concurso da pessoa ocupa uma das cinco vagas, e o edital dele mora no próprio banco. Excluir deixa um banco vazio na vaga,
// que vai para a nuvem como qualquer mudança.
import { LIMITES_EDITAL, montarConcurso, type EditalDaPessoa, type EstadoLocal } from '@pf/core-engine'
import {
  abrirBancoWasm,
  contarDias,
  copiarPreferencias,
  guardarConcursoDaPessoa,
  lerConcursoDaPessoa,
  medidasDoBanco,
  migrar,
  PERFIL_PADRAO,
  prepararBanco,
  type BancoWeb,
  type Edital,
  type Guardado,
  type Medidas,
  type MotorSqlite,
  type Perfil,
  type SqliteBruto
} from '@pf/database/web'
import type { Armazem, Gravacao } from './armazem'
import { chaveDoBanco, ESTADO_NOVO, gravar, gravarBanco, lerEstado } from './estado'
import { ehVaga, VAGAS } from './vagas'

/** Existe uma cópia guardada deste concurso, mas ela não abre. A cópia fica como está. */
export class ConcursoEstragado extends Error {
  constructor(
    readonly perfil: string,
    causa: unknown
  ) {
    super(`Não consegui abrir os dados deste concurso (${perfil}): ${causa instanceof Error ? causa.message : String(causa)}`, { cause: causa })
    this.name = 'ConcursoEstragado'
  }
}

/** A vaga não tem concurso: nunca teve, ou ele foi excluído (aqui ou em outro aparelho). */
export class VagaVazia extends Error {
  constructor() {
    super('Este concurso foi excluído.')
    this.name = 'VagaVazia'
  }
}

/** `criados` vai do usado há mais tempo ao mais recente. `nomes`: dos concursos da pessoa, para quando o banco não abre. */
export type Registro = { ultimo: string; criados: string[]; nomes?: Record<string, string> }

export type OpcoesWeb = {
  conta: string
  armazem: Armazem
  motor: MotorSqlite
  editais: Record<string, Edital>
  perfis: Perfil[]
  agora(): string
  /** O banco ativo foi trocado por outro, no último estado salvo: quem guardou o anterior precisa pegar de novo. */
  aoReabrir(): void
}

/** Os que gravam não podem se sobrepor: quem chama põe tudo numa fila. */
export type GerenciadorWeb = {
  /** O edital da pessoa é lido do banco a cada vez: ele muda com "Corrigir edital". */
  ativo(): { id: string; banco: BancoWeb; edital: Edital; perfil: Perfil }
  /**
   * true se gravou; em falha lança e o banco ativo volta ao último estado salvo. `daPessoa`: conta como mudança por enviar à nuvem.
   * `junto` entra na mesma gravação: ou tudo, ou nada.
   */
  salvar(daPessoa: boolean, ...junto: Gravacao[]): Promise<boolean>
  /** Salva o atual e abre o outro; se não der, o atual continua. Devolve false se já era o atual. */
  trocar(id: string): Promise<boolean>
  /** Os perfis das vagas ocupadas, na ordem de criação; por último, as que não abrem. */
  daPessoa(): Promise<Perfil[]>
  /** `evitar`: vagas ocupadas na nuvem e ausentes aqui. Devolve a vaga; não troca o concurso aberto. */
  criar(e: EditalDaPessoa, evitar: string[]): Promise<string>
  /** Só o aberto, e só se for da pessoa: deixa a vaga vazia e abre o usado antes dele. */
  excluir(): Promise<void>
  diasDeEstudo(id: string): Promise<number>
  /** 6.24: o que cada concurso já criado soma para as conquistas */
  medidas(): Promise<Medidas[]>
  fechar(): void
}

const chaveDoRegistro = (conta: string): string => `${conta}/perfis`

export async function lerRegistro(armazem: Armazem, conta: string): Promise<Registro> {
  const dados = await armazem.ler(chaveDoRegistro(conta))
  try {
    const r = JSON.parse(new TextDecoder().decode(dados)) as Registro
    if (typeof r.ultimo === 'string' && Array.isArray(r.criados)) return r
  } catch {
    // sem registro, ou estragado: começa outro
  }
  return { ultimo: PERFIL_PADRAO, criados: [] }
}

/** Este navegador já abriu algum concurso desta conta? */
export const temRegistro = async (armazem: Armazem, conta: string): Promise<boolean> => (await armazem.ler(chaveDoRegistro(conta))) !== undefined

export const registroEmBytes = (conta: string, r: Registro): Gravacao => ({ chave: chaveDoRegistro(conta), dados: new TextEncoder().encode(JSON.stringify(r)) })

const gravarRegistro = (armazem: Armazem, conta: string, r: Registro): Promise<void> => gravar(armazem, chaveDoRegistro(conta), registroEmBytes(conta, r).dados)

/** O nome guardado de um concurso da pessoa; undefined nos do app. */
export const nomeGuardado = async (armazem: Armazem, conta: string, id: string): Promise<string | undefined> => (await lerRegistro(armazem, conta)).nomes?.[id]

/** Um banco novo no lugar do que havia. O que está na nuvem não volta por cima dele: vira a cópia guardada no próximo envio. */
async function porNoLugar({ conta, armazem, agora }: OpcoesDosBancos, id: string, banco: BancoWeb): Promise<void> {
  const antes = await lerEstado(armazem, conta, id)
  // `enviando` nulo: um pacote de antes, se tiver chegado, não é este banco
  await gravarBanco(armazem, conta, id, await banco.exportar(), { base: antes.base, sujo: true, alteradoEm: agora(), mudancas: antes.mudancas + 1, guardarAnterior: true, enviando: null })
}

async function esvaziarVaga(o: OpcoesDosBancos, id: string): Promise<void> {
  const vazio = abrirBancoWasm(o.motor)
  try {
    migrar(vazio.raw)
    await porNoLugar(o, id, vazio)
  } finally {
    vazio.fechar()
  }
}

/** Começa de novo um concurso, já como mudança da pessoa. O que é dela não tem edital para começar de novo: é excluído. */
export async function recomecarConcurso(o: OpcoesDosBancos, perfil: string): Promise<void> {
  if (ehVaga(perfil)) return esvaziarVaga(o, perfil)
  const { criados } = await lerRegistro(o.armazem, o.conta)
  const banco = await criarBanco(o, perfil, criados)
  try {
    await porNoLugar(o, perfil, banco)
  } finally {
    banco.fechar()
  }
}

/** Só muda o `ultimo` do registro, para a próxima abertura; não toca em nenhum banco. */
export async function escolherConcurso(armazem: Armazem, conta: string, perfil: string): Promise<void> {
  await gravarRegistro(armazem, conta, { ...(await lerRegistro(armazem, conta)), ultimo: perfil })
}

export type OpcoesDosBancos = Omit<OpcoesWeb, 'aoReabrir'>

/** Lê algo da cópia guardada de um concurso que não está aberto; undefined se não houver cópia ou ela não abrir. */
export async function espiar<T>({ conta, armazem, motor }: OpcoesDosBancos, id: string, fn: (b: BancoWeb) => T | Promise<T>): Promise<T | undefined> {
  try {
    const copia = await armazem.ler(chaveDoBanco(conta, id))
    if (!copia) return undefined
    const b = abrirBancoWasm(motor, copia)
    try {
      return await fn(b)
    } finally {
      b.fechar()
    }
  } catch {
    return undefined
  }
}

/** O perfil e o edital de um concurso da pessoa, no formato dos do app. */
function montar(id: string, { edital, atualizadoEm }: Guardado): { edital: Edital; perfil: Perfil } {
  const m = montarConcurso(edital, atualizadoEm)
  return { edital: m.edital, perfil: { id, ordem: 100 + VAGAS.findIndex((v) => v === id), ...m.perfil } }
}

/** Banco aberto → o concurso dele. */
function concursoDe({ editais, perfis }: OpcoesDosBancos, id: string, raw: SqliteBruto): { edital: Edital; perfil: Perfil } {
  if (!ehVaga(id)) return { edital: editais[id]!, perfil: perfis.find((p) => p.id === id)! }
  const guardado = lerConcursoDaPessoa(raw)
  if (!guardado) throw new VagaVazia()
  return montar(id, guardado)
}

export async function prontoParaUso(o: OpcoesDosBancos, id: string, copia?: Uint8Array): Promise<BancoWeb> {
  let banco: BancoWeb | null = null
  try {
    banco = abrirBancoWasm(o.motor, copia)
    // o edital da pessoa está dentro do banco, que pode ser de uma versão anterior do app
    if (ehVaga(id)) migrar(banco.raw)
    const { edital, perfil } = concursoDe(o, id, banco.raw)
    await prepararBanco(banco, { edital, formato: perfil.formato, agora: o.agora() })
    return banco
  } catch (e) {
    banco?.fechar()
    throw copia && !(e instanceof VagaVazia) ? new ConcursoEstragado(id, e) : e
  }
}

const vazia = (id: string, raw: SqliteBruto): boolean => ehVaga(id) && lerConcursoDaPessoa(raw) === null

/** Sem as preferências dos outros concursos, o nome e a foto em branco iriam para eles na próxima troca. */
async function criarBanco(o: OpcoesDosBancos, id: string, criados: string[]): Promise<BancoWeb> {
  const banco = await prontoParaUso(o, id)
  try {
    for (const outro of criados.filter((c) => c !== id).reverse()) {
      // vaga vazia não tem preferência nenhuma: copiar dela apagaria o nome e a foto
      if (await espiar(o, outro, async (b) => !vazia(outro, b.raw) && (await copiarPreferencias(b, banco), true))) break
    }
    return banco
  } catch (e) {
    banco.fechar()
    throw e
  }
}

export async function abrirGerenciadorWeb({ aoReabrir, ...o }: OpcoesWeb): Promise<GerenciadorWeb> {
  const { conta, armazem, motor, editais, agora } = o
  const existe = (id: string): boolean => Object.hasOwn(editais, id) || ehVaga(id)
  /** O banco, os bytes da última gravação e o total de mudanças que eles já contêm. */
  type Aberto = { id: string; banco: BancoWeb; salvo: Uint8Array; mudancas: number }

  async function guardar(id: string, banco: BancoWeb, estado: EstadoLocal, ...junto: Gravacao[]): Promise<Aberto> {
    // lido antes de exportar: o que mudar no meio do caminho fica para o próximo salvamento
    const mudancas = banco.totalDeMudancas()
    const salvo = await banco.exportar()
    await gravarBanco(armazem, conta, id, salvo, estado, ...junto)
    return { id, banco, salvo, mudancas }
  }

  async function marcarComoUltimo(id: string): Promise<void> {
    const { criados, nomes } = await lerRegistro(armazem, conta)
    await gravarRegistro(armazem, conta, { ultimo: id, criados: [...criados.filter((c) => c !== id), id], ...(nomes && { nomes }) })
  }

  /** O nome de um concurso da pessoa no registro; null tira a vaga dele, e de `criados`. */
  async function anotar(id: string, nome: string | null): Promise<void> {
    const r = await lerRegistro(armazem, conta)
    const { [id]: antes, ...outros } = r.nomes ?? {}
    if (nome !== null && antes === nome) return
    const nomes = nome === null ? outros : { ...outros, [id]: nome }
    await gravarRegistro(armazem, conta, { ultimo: r.ultimo, criados: nome === null ? r.criados.filter((c) => c !== id) : r.criados, ...(Object.keys(nomes).length > 0 && { nomes }) })
  }

  /** O banco guardado, ou null se este concurso do app ainda não tem um aqui. */
  async function abrirGuardado(id: string): Promise<BancoWeb | null> {
    const copia = await armazem.ler(chaveDoBanco(conta, id))
    if (!copia && ehVaga(id)) throw new VagaVazia()
    return copia ? prontoParaUso(o, id, copia) : null
  }

  async function abrirInicial(id: string, criados: string[]): Promise<Aberto> {
    const daqui = await abrirGuardado(id)
    const banco = daqui ?? (await criarBanco(o, id, criados))
    try {
      // migrar e semear já mudaram o banco, mas não é mudança da pessoa
      const aberto = await guardar(id, banco, daqui ? await lerEstado(armazem, conta, id) : ESTADO_NOVO)
      await marcarComoUltimo(id)
      if (ehVaga(id)) await anotar(id, concursoDe(o, id, banco.raw).perfil.cargo)
      return aberto
    } catch (e) {
      banco.fechar()
      throw e
    }
  }

  /**
   * O primeiro da lista que tem concurso. A vaga que ficou vazia (excluída em outro aparelho, talvez) sai do registro.
   * `pularEstragados`: quem só precisa de um concurso qualquer não para no que não abre; a cópia dele fica como está.
   */
  async function abrirPrimeiro(ids: string[], pularEstragados = false): Promise<Aberto> {
    const { criados } = await lerRegistro(armazem, conta)
    for (const id of [...new Set(ids)].filter(existe)) {
      try {
        return await abrirInicial(id, criados)
      } catch (e) {
        if (pularEstragados && e instanceof ConcursoEstragado) continue
        if (!(e instanceof VagaVazia)) throw e
        await anotar(id, null)
      }
    }
    return abrirInicial(PERFIL_PADRAO, criados)
  }

  /** Do usado por último ao mais antigo; depois, os que têm banco aqui sem nunca terem sido abertos (vieram da nuvem). */
  async function outros(criados: string[]): Promise<string[]> {
    const guardados: string[] = []
    for (const id of [...Object.keys(editais), ...VAGAS]) if (await armazem.ler(chaveDoBanco(conta, id))) guardados.push(id)
    return [...criados.toReversed(), ...guardados]
  }

  const registro = await lerRegistro(armazem, conta)
  let atual = await abrirPrimeiro([registro.ultimo, ...(ehVaga(registro.ultimo) ? await outros(registro.criados) : [])])

  async function salvar(daPessoa: boolean, ...junto: Gravacao[]): Promise<boolean> {
    if (atual.banco.totalDeMudancas() === atual.mudancas && !junto.length) return false
    try {
      const estado = await lerEstado(armazem, conta, atual.id)
      atual = await guardar(atual.id, atual.banco, daPessoa ? { ...estado, sujo: true, alteradoEm: agora(), mudancas: estado.mudancas + 1 } : estado, ...junto)
      return true
    } catch (e) {
      const banco = abrirBancoWasm(motor, atual.salvo)
      atual.banco.fechar()
      atual = { ...atual, banco, mudancas: banco.totalDeMudancas() }
      aoReabrir()
      throw new Error(`${(e as Error).message} A última alteração não foi registrada.`, { cause: e })
    }
  }

  const lerRaw = <T>(id: string, fn: (raw: SqliteBruto) => T): Promise<T | undefined> => (id === atual.id ? Promise.resolve(fn(atual.banco.raw)) : espiar(o, id, (b) => fn(b.raw)))

  /** `estragada`: há uma cópia, mas ela não abre. */
  async function olharVaga(id: string): Promise<{ guardado: Guardado | null; estragada: boolean }> {
    // lê uma tabela de verdade antes: um arquivo que não é banco abre sem reclamar, e só falha na primeira consulta
    const lida = await lerRaw(id, (raw) => (raw.prepare('select count(*) as n from sqlite_master').get(), { guardado: lerConcursoDaPessoa(raw) }))
    if (lida) return { ...lida, estragada: false }
    return { guardado: null, estragada: (await armazem.ler(chaveDoBanco(conta, id))) !== undefined }
  }

  return {
    ativo: () => ({ id: atual.id, banco: atual.banco, ...concursoDe(o, atual.id, atual.banco.raw) }),
    salvar,

    async trocar(id) {
      if (!existe(id)) throw new Error('Este concurso ainda não tem edital no app.')
      if (id === atual.id) return false
      await salvar(false)
      let daqui: BancoWeb | null
      try {
        daqui = await abrirGuardado(id)
      } catch (e) {
        // a página recarrega já na tela dele, de onde dá para começar de novo ou voltar
        if (e instanceof ConcursoEstragado) await escolherConcurso(armazem, conta, id)
        throw e
      }
      const banco = daqui ?? (await prontoParaUso(o, id))
      try {
        await copiarPreferencias(atual.banco, banco)
        const novo = await guardar(id, banco, daqui ? await lerEstado(armazem, conta, id) : ESTADO_NOVO)
        await marcarComoUltimo(id)
        if (ehVaga(id)) await anotar(id, concursoDe(o, id, banco.raw).perfil.cargo)
        atual.banco.fechar()
        atual = novo
        return true
      } catch (e) {
        banco.fechar()
        throw e
      }
    },

    async daPessoa() {
      const { nomes } = await lerRegistro(armazem, conta)
      const vagas = await Promise.all(VAGAS.map(async (id) => ({ id, ...(await olharVaga(id)) })))
      const abertas = vagas.flatMap((v) => (v.guardado ? [{ perfil: montar(v.id, v.guardado).perfil, criadoEm: v.guardado.criadoEm }] : []))
      // a que não abre também aparece: sem isso, não haveria como chegar a ela para excluir
      const estragadas = vagas.flatMap(({ id, estragada }): Perfil[] =>
        estragada ? [{ id, ordem: 100, instituicao: '', sigla: '', cargo: nomes?.[id] ?? 'Concurso seu', cargoCompleto: nomes?.[id] ?? 'Concurso seu', banca: null, formato: 'ce' }] : []
      )
      return [...abertas.sort((a, b) => a.criadoEm.localeCompare(b.criadoEm)).map((x) => x.perfil), ...estragadas]
    },

    async criar(e, evitar) {
      let vaga: string | undefined
      for (const id of VAGAS) {
        if (evitar.includes(id)) continue
        const { guardado, estragada } = await olharVaga(id)
        if (guardado || estragada) continue
        vaga = id
        break
      }
      if (!vaga) throw new Error(`Você já tem ${LIMITES_EDITAL.concursos} concursos seus, o limite por conta.`)
      const novo = abrirBancoWasm(motor)
      try {
        migrar(novo.raw)
        await guardarConcursoDaPessoa(novo, e, agora())
        await copiarPreferencias(atual.banco, novo)
        const usada = (await armazem.ler(chaveDoBanco(conta, vaga))) !== undefined
        const antes = usada ? await lerEstado(armazem, conta, vaga) : ESTADO_NOVO
        // a exclusão que ainda não foi enviada continua valendo: o que está na nuvem vira a cópia guardada
        await gravarBanco(armazem, conta, vaga, await novo.exportar(), { ...antes, sujo: true, alteradoEm: agora(), mudancas: antes.mudancas + 1, enviando: null })
        return vaga
      } finally {
        novo.fechar()
      }
    },

    async excluir() {
      const { id, banco } = atual
      if (!ehVaga(id)) throw new Error('Este concurso não veio de um edital seu.')
      await salvar(false)
      const { criados } = await lerRegistro(armazem, conta)
      let novo: Aberto | null = null
      try {
        novo = await abrirPrimeiro((await outros(criados)).filter((c) => c !== id), true)
        await copiarPreferencias(banco, novo.banco)
        novo = await guardar(novo.id, novo.banco, await lerEstado(armazem, conta, novo.id))
        await esvaziarVaga(o, id)
      } catch (e) {
        novo?.banco.fechar()
        await marcarComoUltimo(id).catch(() => undefined)
        throw e
      }
      banco.fechar()
      atual = novo
      // se não der, a próxima abertura encontra a vaga vazia e faz o mesmo
      await anotar(id, null).catch(() => undefined)
    },

    diasDeEstudo: async (id) => (await lerRaw(id, contarDias)) ?? 0,

    async medidas() {
      const { criados } = await lerRegistro(armazem, conta)
      // os editais entram na conta para um registro perdido não esconder concursos
      const ids = [...new Set([...criados, ...Object.keys(editais), ...VAGAS])]
      const todas = await Promise.all(ids.map((id) => lerRaw(id, (raw) => (vazia(id, raw) ? undefined : medidasDoBanco(raw)))))
      return todas.filter((m) => m !== undefined)
    },

    fechar: () => atual.banco.fechar()
  }
}
