// Um banco por concurso (desenho da versão web, 4.2): o ativo fica na memória e é guardado inteiro a cada mudança.
//   <conta>/perfis       último concurso usado e os já criados
//   <conta>/<concurso>   o arquivo do banco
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
  /** true se gravou; em falha lança e o banco ativo volta ao último estado salvo */
  salvar(): Promise<boolean>
  /** Salva o atual e abre o outro; se não der, o atual continua. Devolve false se já era o atual. */
  trocar(id: string): Promise<boolean>
  diasDeEstudo(id: string): Promise<number>
  /** 6.24: o que cada concurso já criado soma para as conquistas */
  medidas(): Promise<Medidas[]>
  fechar(): void
}

const chaveDoBanco = (conta: string, perfil: string): string => `${conta}/${perfil}`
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

async function gravar(armazem: Armazem, chave: string, dados: Uint8Array): Promise<void> {
  try {
    await armazem.gravar(chave, dados)
  } catch (e) {
    const semEspaco = (e as Error | null)?.name === 'QuotaExceededError'
    throw new Error(`Não consegui salvar neste navegador${semEspaco ? ': o espaço acabou' : ''}.`, { cause: e })
  }
}

const gravarRegistro = (armazem: Armazem, conta: string, r: Registro): Promise<void> => gravar(armazem, chaveDoRegistro(conta), new TextEncoder().encode(JSON.stringify(r)))

/** Apaga só os dados deste concurso; na próxima abertura ele começa vazio. */
export function recomecarConcurso(armazem: Armazem, conta: string, perfil: string): Promise<void> {
  return armazem.apagar(chaveDoBanco(conta, perfil))
}

/** Só muda o `ultimo` do registro, para a próxima abertura; não toca em nenhum banco. */
export async function escolherConcurso(armazem: Armazem, conta: string, perfil: string): Promise<void> {
  await gravarRegistro(armazem, conta, { ...(await lerRegistro(armazem, conta)), ultimo: perfil })
}

export async function abrirGerenciadorWeb({ conta, armazem, motor, editais, formatos, agora, aoReabrir }: OpcoesWeb): Promise<GerenciadorWeb> {
  /** O banco, os bytes da última gravação e o total de mudanças que eles já contêm. */
  type Aberto = { id: string; banco: BancoWeb; salvo: Uint8Array; mudancas: number }

  async function guardar(id: string, banco: BancoWeb): Promise<Aberto> {
    // lido antes de exportar: o que mudar no meio do caminho fica para o próximo salvamento
    const mudancas = banco.totalDeMudancas()
    const salvo = await banco.exportar()
    await gravar(armazem, chaveDoBanco(conta, id), salvo)
    return { id, banco, salvo, mudancas }
  }

  async function marcarComoUltimo(id: string): Promise<void> {
    const { criados } = await lerRegistro(armazem, conta)
    await gravarRegistro(armazem, conta, { ultimo: id, criados: [...criados.filter((c) => c !== id), id] })
  }

  /** Lê algo da cópia guardada de um concurso que não está aberto; undefined se não houver cópia ou ela não abrir. */
  async function espiar<T>(id: string, fn: (b: BancoWeb) => T | Promise<T>): Promise<T | undefined> {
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

  async function abrir(id: string): Promise<{ banco: BancoWeb; novo: boolean }> {
    const copia = await armazem.ler(chaveDoBanco(conta, id))
    let banco: BancoWeb | null = null
    try {
      banco = abrirBancoWasm(motor, copia)
      await prepararBanco(banco, { edital: editais[id]!, formato: formatos[id], agora: agora() })
      return { banco, novo: !copia }
    } catch (e) {
      banco?.fechar()
      throw copia ? new ConcursoEstragado(id, e) : e
    }
  }

  async function abrirInicial(id: string, criados: string[]): Promise<Aberto> {
    const { banco, novo } = await abrir(id)
    try {
      // recomeçado: sem isto, o nome e a foto em branco iriam para os outros concursos na próxima troca
      if (novo) {
        for (const outro of criados.filter((c) => c !== id).reverse()) {
          if (await espiar(outro, async (b) => (await copiarPreferencias(b, banco), true))) break
        }
      }
      const aberto = await guardar(id, banco) // migrar e semear já mudaram o banco
      await marcarComoUltimo(id)
      return aberto
    } catch (e) {
      banco.fechar()
      throw e
    }
  }

  const registro = await lerRegistro(armazem, conta)
  let atual = await abrirInicial(Object.hasOwn(editais, registro.ultimo) ? registro.ultimo : PERFIL_PADRAO, registro.criados)

  async function salvar(): Promise<boolean> {
    if (atual.banco.totalDeMudancas() === atual.mudancas) return false
    try {
      atual = await guardar(atual.id, atual.banco)
      return true
    } catch (e) {
      const banco = abrirBancoWasm(motor, atual.salvo)
      atual.banco.fechar()
      atual = { ...atual, banco, mudancas: banco.totalDeMudancas() }
      aoReabrir()
      throw new Error(`${(e as Error).message} A última alteração não foi registrada.`, { cause: e })
    }
  }

  const lerRaw = <T>(id: string, fn: (raw: SqliteBruto) => T): Promise<T | undefined> => (id === atual.id ? Promise.resolve(fn(atual.banco.raw)) : espiar(id, (b) => fn(b.raw)))

  return {
    ativo: () => ({ id: atual.id, banco: atual.banco }),
    salvar,

    async trocar(id) {
      if (!Object.hasOwn(editais, id)) throw new Error('Este concurso ainda não tem edital no app.')
      if (id === atual.id) return false
      await salvar()
      let banco: BancoWeb
      try {
        banco = (await abrir(id)).banco
      } catch (e) {
        // a página recarrega já na tela dele, de onde dá para começar de novo ou voltar
        if (e instanceof ConcursoEstragado) await escolherConcurso(armazem, conta, id)
        throw e
      }
      try {
        await copiarPreferencias(atual.banco, banco)
        const novo = await guardar(id, banco)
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
