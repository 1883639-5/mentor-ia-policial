// O lado do computador na nuvem dos registros (SPEC 6.28): exporta, recebe e compara cópias. Sem conhecer o Firebase.
import type { EstadoLocal } from '@pf/core-engine'
import { abrirBancoWasm, lerConcursoDaPessoa, migrar, soDesteLado, type MotorSqlite, type SoDeUmLado, type SqliteBruto } from '@pf/database/web'
import type { Armazem } from './armazem'
import { chaveDoBanco, chaveDoEstado, estadoEmBytes, gravar, gravarBanco, lerEstado } from './estado'
import { desempacotar, empacotar, type Pacote } from './pacote'
import { escolherConcurso, temRegistro } from './perfis-web'
import { ehVaga } from './vagas'

export type Exportado = Pacote & { migracao: string; alteradoEm: string; mudancas: number }

/** `nome`: só nas vagas da pessoa; null se o concurso foi excluído daquele lado. */
export type LadoComparado = { so: SoDeUmLado; nome?: string | null }

export type NuvemLocal = {
  /** Só concursos com banco guardado. */
  estados(): Promise<Record<string, EstadoLocal>>
  /** Grava `enviando` antes de responder. Rejeita se o banco não abre: cópia estragada não sobe por cima da boa. */
  exportar(concurso: string): Promise<Exportado>
  /** `sujo` só vira falso se `mudancas` ainda for a do pacote. Limpa `enviando`. */
  enviado(concurso: string, versao: number, mudancas: number): Promise<void>
  /** Só com o banco fechado. Se o que veio não servir, o daqui continua. */
  receber(concurso: string, partes: Uint8Array[], copia: { sha256: string; versao: number }): Promise<void>
  comparar(concurso: string, partes: Uint8Array[], sha256: string): Promise<{ aqui: LadoComparado; nuvem: LadoComparado }>
  /** Só com o banco fechado: apaga banco e estado, para a próxima abertura buscar o da nuvem. */
  trazerDeNovo(concurso: string): Promise<void>
  /** Só se este navegador ainda não tem registro. */
  escolherUltimo(concurso: string): Promise<void>
  /** Só com o banco fechado: apaga tudo desta conta neste navegador. */
  esquecer(): Promise<void>
}

export type OpcoesDaNuvemLocal = {
  conta: string
  armazem: Armazem
  motor: MotorSqlite
  concursos: string[]
  agora(): string
  /** A fila da sessão. O que é pesado (comprimir, conferir) fica fora dela, para não atrasar a tela. */
  emFila<T>(fn: () => Promise<T>): Promise<T>
  aberto(): boolean
}

const ultimaMigracao = (raw: SqliteBruto): string => (raw.prepare('select max(nome) as nome from _migracoes').get() as { nome: string }).nome

export function criarNuvemLocal({ conta, armazem, motor, concursos, agora, emFila, aberto }: OpcoesDaNuvemLocal): NuvemLocal {
  const banco = (concurso: string) => armazem.ler(chaveDoBanco(conta, concurso))
  const mudarEstado = async (concurso: string, fn: (e: EstadoLocal) => EstadoLocal): Promise<void> =>
    gravar(armazem, chaveDoEstado(conta, concurso), estadoEmBytes(fn(await lerEstado(armazem, conta, concurso))))
  const fechado = (): void => {
    if (aberto()) throw new Error('Os registros estão abertos nesta aba.')
  }

  /** Abre só na memória; rejeita se os bytes não forem um banco do app. */
  function usar<T>(bytes: Uint8Array, fn: (raw: SqliteBruto) => T): T {
    const b = abrirBancoWasm(motor, bytes)
    try {
      return fn(b.raw)
    } finally {
      b.fechar()
    }
  }

  async function guardado(concurso: string): Promise<Uint8Array> {
    const bytes = await banco(concurso)
    if (!bytes) throw new Error(`Não há registros deste concurso neste navegador (${concurso}).`)
    return bytes
  }

  return {
    estados: () =>
      emFila(async () => {
        const r: Record<string, EstadoLocal> = {}
        for (const c of concursos) if (await banco(c)) r[c] = await lerEstado(armazem, conta, c)
        return r
      }),

    async exportar(concurso) {
      // os dois na mesma vez da fila: o pacote e o `mudancas` são do mesmo instante
      const { bytes, estado } = await emFila(async () => ({ bytes: await guardado(concurso), estado: await lerEstado(armazem, conta, concurso) }))
      const migracao = usar(bytes, ultimaMigracao)
      const pacote = await empacotar(bytes)
      await emFila(() => mudarEstado(concurso, (e) => ({ ...e, enviando: { sha256: pacote.sha256, mudancas: estado.mudancas } })))
      return { ...pacote, migracao, alteradoEm: estado.alteradoEm ?? agora(), mudancas: estado.mudancas }
    },

    enviado: (concurso, versao, mudancas) =>
      emFila(() => mudarEstado(concurso, (e) => ({ ...e, base: versao, sujo: e.sujo && e.mudancas !== mudancas, guardarAnterior: false, enviando: null }))),

    async receber(concurso, partes, { sha256, versao }) {
      fechado()
      const bytes = await desempacotar(partes, sha256)
      usar(bytes, ultimaMigracao)
      await emFila(async () => {
        fechado()
        const { mudancas } = await lerEstado(armazem, conta, concurso)
        await gravarBanco(armazem, conta, concurso, bytes, { base: versao, sujo: false, alteradoEm: null, mudancas, guardarAnterior: false, enviando: null })
      })
    },

    async comparar(concurso, partes, sha256) {
      const daNuvem = await desempacotar(partes, sha256)
      const daqui = await emFila(() => guardado(concurso))
      return usar(daqui, (aqui) =>
        usar(daNuvem, (nuvem) => {
          for (const raw of [aqui, nuvem]) migrar(raw)
          const lado = (deste: SqliteBruto, outro: SqliteBruto): LadoComparado => ({
            so: soDesteLado(deste, outro),
            ...(ehVaga(concurso) && { nome: lerConcursoDaPessoa(deste)?.edital.cargo ?? null })
          })
          return { aqui: lado(aqui, nuvem), nuvem: lado(nuvem, aqui) }
        })
      )
    },

    trazerDeNovo: (concurso) =>
      emFila(async () => {
        fechado()
        await armazem.apagar(chaveDoBanco(conta, concurso), chaveDoEstado(conta, concurso))
      }),

    escolherUltimo: (concurso) =>
      emFila(async () => {
        if (!(await temRegistro(armazem, conta))) await escolherConcurso(armazem, conta, concurso)
      }),

    esquecer: () =>
      emFila(async () => {
        fechado()
        await armazem.apagarConta(conta)
      })
  }
}
