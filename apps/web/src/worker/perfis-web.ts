// Um banco por concurso (desenho da versão web, 4.2): o ativo fica na memória e é guardado inteiro a cada mudança.
//   <conta>/perfis       último concurso usado e os já criados
//   <conta>/<concurso>   o arquivo do banco
//   <conta>/<concurso>/nuvem   o que falta enviar (estado.ts)
import type { EstadoLocal } from '@pf/core-engine'
import {
  abrirBancoWasm,
  contarDias,
  copiarPreferencias,
  medidasDoBanco,
  PERFIL_PADRAO,
  prepararBanco,
  type BancoWeb,
  type Edital,
  type Medidas,
  type MotorSqlite,
  type SqliteBruto
} from '@pf/database/web'
import type { Armazem } from './armazem'
import { chaveDoBanco, ESTADO_NOVO, gravar, gravarBanco, lerEstado } from './estado'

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

/** `criados` vai do usado há mais tempo ao mais recente. */
type Registro = { ultimo: string; criados: string[] }

export type OpcoesWeb = {
  conta: string
  armazem: Armazem
  motor: MotorSqlite
  editais: Record<string, Edital>
  formatos: Record<string, 'ce' | 'me'>
  agora(): string
  /** O banco ativo foi trocado por outro, no último estado salvo: quem guardou o anterior precisa pegar de novo. */
  aoReabrir(): void
}

/** `salvar` e `trocar` não podem se sobrepor: quem chama põe tudo numa fila. */
export type GerenciadorWeb = {
  ativo(): { id: string; banco: BancoWeb }
  /** true se gravou; em falha lança e o banco ativo volta ao último estado salvo. `daPessoa`: conta como mudança por enviar à nuvem. */
  salvar(daPessoa: boolean): Promise<boolean>
  /** Salva o atual e abre o outro; se não der, o atual continua. Devolve false se já era o atual. */
  trocar(id: string): Promise<boolean>
  diasDeEstudo(id: string): Promise<number>
  /** 6.24: o que cada concurso já criado soma para as conquistas */
  medidas(): Promise<Medidas[]>
  fechar(): void
}

const chaveDoRegistro = (conta: string): string => `${conta}/perfis`

async function lerRegistro(armazem: Armazem, conta: string): Promise<Registro> {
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

const gravarRegistro = (armazem: Armazem, conta: string, r: Registro): Promise<void> => gravar(armazem, chaveDoRegistro(conta), new TextEncoder().encode(JSON.stringify(r)))

/**
 * Põe um banco vazio no lugar do que havia neste concurso, já como mudança da pessoa. O que está na nuvem não volta por cima dele:
 * vira a cópia guardada no próximo envio.
 */
export async function recomecarConcurso(o: OpcoesDosBancos, perfil: string): Promise<void> {
  const antes = await lerEstado(o.armazem, o.conta, perfil)
  const { criados } = await lerRegistro(o.armazem, o.conta)
  const banco = await criarBanco(o, perfil, criados)
  try {
    // `enviando` nulo: um pacote de antes, se tiver chegado, não é este banco
    const estado = { base: antes.base, sujo: true, alteradoEm: o.agora(), mudancas: antes.mudancas + 1, guardarAnterior: true, enviando: null }
    await gravarBanco(o.armazem, o.conta, perfil, await banco.exportar(), estado)
  } finally {
    banco.fechar()
  }
}

/** Só muda o `ultimo` do registro, para a próxima abertura; não toca em nenhum banco. */
export async function escolherConcurso(armazem: Armazem, conta: string, perfil: string): Promise<void> {
  await gravarRegistro(armazem, conta, { ...(await lerRegistro(armazem, conta)), ultimo: perfil })
}

type OpcoesDosBancos = Omit<OpcoesWeb, 'aoReabrir'>

/** Lê algo da cópia guardada de um concurso que não está aberto; undefined se não houver cópia ou ela não abrir. */
async function espiar<T>({ conta, armazem, motor }: OpcoesDosBancos, id: string, fn: (b: BancoWeb) => T | Promise<T>): Promise<T | undefined> {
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

async function prontoParaUso({ motor, editais, formatos, agora }: OpcoesDosBancos, id: string, copia?: Uint8Array): Promise<BancoWeb> {
  let banco: BancoWeb | null = null
  try {
    banco = abrirBancoWasm(motor, copia)
    await prepararBanco(banco, { edital: editais[id]!, formato: formatos[id], agora: agora() })
    return banco
  } catch (e) {
    banco?.fechar()
    throw copia ? new ConcursoEstragado(id, e) : e
  }
}

/** Sem as preferências dos outros concursos, o nome e a foto em branco iriam para eles na próxima troca. */
async function criarBanco(o: OpcoesDosBancos, id: string, criados: string[]): Promise<BancoWeb> {
  const banco = await prontoParaUso(o, id)
  try {
    for (const outro of criados.filter((c) => c !== id).reverse()) {
      if (await espiar(o, outro, async (b) => (await copiarPreferencias(b, banco), true))) break
    }
    return banco
  } catch (e) {
    banco.fechar()
    throw e
  }
}

export async function abrirGerenciadorWeb({ aoReabrir, ...o }: OpcoesWeb): Promise<GerenciadorWeb> {
  const { conta, armazem, motor, editais, agora } = o
  /** O banco, os bytes da última gravação e o total de mudanças que eles já contêm. */
  type Aberto = { id: string; banco: BancoWeb; salvo: Uint8Array; mudancas: number }

  async function guardar(id: string, banco: BancoWeb, estado: EstadoLocal): Promise<Aberto> {
    // lido antes de exportar: o que mudar no meio do caminho fica para o próximo salvamento
    const mudancas = banco.totalDeMudancas()
    const salvo = await banco.exportar()
    await gravarBanco(armazem, conta, id, salvo, estado)
    return { id, banco, salvo, mudancas }
  }

  async function marcarComoUltimo(id: string): Promise<void> {
    const { criados } = await lerRegistro(armazem, conta)
    await gravarRegistro(armazem, conta, { ultimo: id, criados: [...criados.filter((c) => c !== id), id] })
  }

  /** O banco guardado, ou null se este concurso ainda não tem um aqui. */
  async function abrirGuardado(id: string): Promise<BancoWeb | null> {
    const copia = await armazem.ler(chaveDoBanco(conta, id))
    return copia ? prontoParaUso(o, id, copia) : null
  }

  async function abrirInicial(id: string, criados: string[]): Promise<Aberto> {
    const daqui = await abrirGuardado(id)
    const banco = daqui ?? (await criarBanco(o, id, criados))
    try {
      // migrar e semear já mudaram o banco, mas não é mudança da pessoa
      const aberto = await guardar(id, banco, daqui ? await lerEstado(armazem, conta, id) : ESTADO_NOVO)
      await marcarComoUltimo(id)
      return aberto
    } catch (e) {
      banco.fechar()
      throw e
    }
  }

  const registro = await lerRegistro(armazem, conta)
  let atual = await abrirInicial(Object.hasOwn(editais, registro.ultimo) ? registro.ultimo : PERFIL_PADRAO, registro.criados)

  async function salvar(daPessoa: boolean): Promise<boolean> {
    if (atual.banco.totalDeMudancas() === atual.mudancas) return false
    try {
      const estado = await lerEstado(armazem, conta, atual.id)
      atual = await guardar(atual.id, atual.banco, daPessoa ? { ...estado, sujo: true, alteradoEm: agora(), mudancas: estado.mudancas + 1 } : estado)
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

  return {
    ativo: () => ({ id: atual.id, banco: atual.banco }),
    salvar,

    async trocar(id) {
      if (!Object.hasOwn(editais, id)) throw new Error('Este concurso ainda não tem edital no app.')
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
        atual.banco.fechar()
        atual = novo
        return true
      } catch (e) {
        banco.fechar()
        throw e
      }
    },

    diasDeEstudo: async (id) => (await lerRaw(id, contarDias)) ?? 0,

    async medidas() {
      const { criados } = await lerRegistro(armazem, conta)
      // os editais entram na conta para um registro perdido não esconder concursos
      const ids = [...new Set([...criados, ...Object.keys(editais)])]
      const todas = await Promise.all(ids.map((id) => lerRaw(id, medidasDoBanco)))
      return todas.filter((m) => m !== undefined)
    },

    fechar: () => atual.banco.fechar()
  }
}
