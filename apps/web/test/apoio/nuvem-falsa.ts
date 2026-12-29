// A nuvem e o Worker na memória, para testar a ordem das coisas sem rede, sem banco e com relógio de mentira.
import type { ConcursoNaNuvem, EstadoLocal, RegistroNaNuvem } from '@pf/core-engine'
import type { SoDeUmLado } from '@pf/database/web'
import { ErroDaNuvem } from '../../src/acesso/nuvem'
import type { Baralhos } from '../../src/nuvem/baralhos'
import { PerdeuAVez, type Parte, type Registros } from '../../src/nuvem/registros'
import type { DoWorker } from '../../src/nuvem/sincronizador'
import type { ItemDoBaralho } from '../../src/worker/baralho-local'

export const AGORA = '2026-12-22T17:30:00.000Z'
export const MIGRACAO = '0015_x'
const NADA: SoDeUmLado = { estudos: [], flashcards: 0, erros: 0, bizus: [], revisoes: 0, extras: 0, extrasExcluidas: 0, assuntosDeExtras: 0, marcas: 0, assuntosAcrescentados: 0, assuntosExcluidos: 0 }

export const semRede = () => new ErroDaNuvem('sem-resposta')
export const recusado = () => new ErroDaNuvem('recusado', 'permission-denied')

/** Deixa andar tudo o que já pode andar. */
export async function assentar(): Promise<void> {
  for (let i = 0; i < 3; i++) await new Promise((ok) => setImmediate(ok))
}

export function relogioFalso(inicio = AGORA) {
  let ms = Date.parse(inicio)
  let marcados: { em: number; fn: () => void }[] = []
  return {
    agora: () => new Date(ms).toISOString(),
    marcados: () => marcados.length,
    esperar(espera: number, fn: () => void) {
      const m = { em: ms + espera, fn }
      marcados.push(m)
      return () => void (marcados = marcados.filter((x) => x !== m))
    },
    /** Sem disparar nada: como um computador que dormiu. */
    dormir: (s: number) => void (ms += s * 1000),
    async avancar(s: number) {
      const fim = ms + s * 1000
      for (;;) {
        const proximo = marcados.filter((m) => m.em <= fim).sort((a, b) => a.em - b.em)[0]
        if (!proximo) break
        marcados = marcados.filter((m) => m !== proximo)
        ms = Math.max(ms, proximo.em)
        proximo.fn()
        await assentar()
      }
      ms = fim
      await assentar()
    }
  }
}

type Operacao = keyof Registros
/** Uma nuvem só, vista por todos os computadores do teste. */
export function nuvemFalsa(agora: () => string) {
  let registro: RegistroNaNuvem | null = null
  const partes = new Map<string, { dados: Uint8Array; aparelho: string }>()
  const chamadas: string[] = []
  /** a data da marca de dados apagados (SPEC 6.29) */
  let marca: string | null = null
  /** chamado antes de cada operação: pode lançar, ou mexer no que está em volta */
  let antes: (op: Operacao, vezes: number) => void | Promise<void> = () => undefined
  /** chamado depois de valer: lançar aqui é perder a resposta */
  let depois: (op: Operacao) => void | Promise<void> = () => undefined
  const vezes = new Map<Operacao, number>()

  async function operar<T>(op: Operacao, fn: () => T): Promise<T> {
    chamadas.push(op)
    vezes.set(op, (vezes.get(op) ?? 0) + 1)
    await antes(op, vezes.get(op)!)
    const r = structuredClone(fn())
    await depois(op)
    return r
  }
  const nome = ({ concurso, conjunto, n }: Parte) => `${concurso}-${conjunto}-${n}`
  const conferirVez = (aparelho: string): RegistroNaNuvem => {
    if (registro?.vez?.aparelho !== aparelho) throw new PerdeuAVez(registro?.vez ?? null)
    return registro
  }

  const registros: Registros = {
    ler: () => operar('ler', () => registro),
    tomarVez: (_uid, eu, depois) =>
      operar('tomarVez', () => {
        // como a regra do Firestore: com marca de dados apagados, só toma a vez quem conhece a data dela
        if (depois !== marca) throw recusado()
        registro ??= { vez: null, ultimo: '', concursos: {} }
        registro.vez = { aparelho: eu.id, nome: eu.nome, desde: agora(), vistoEm: agora() }
        return registro
      }),
    renovarVez: (_uid, aparelho) => operar('renovarVez', () => void (conferirVez(aparelho).vez!.vistoEm = agora())),
    liberarVez: (_uid, aparelho) =>
      operar('liberarVez', () => {
        if (registro?.vez?.aparelho === aparelho) registro.vez = null
      }),
    gravarParte: (_uid, aparelho, onde, dados) =>
      operar('gravarParte', () => {
        // como a regra do Firestore: recusa sem dizer por quê
        if (registro?.vez?.aparelho !== aparelho) throw recusado()
        partes.set(nome(onde), { dados: dados.slice(), aparelho })
      }),
    lerParte: (_uid, onde) =>
      operar('lerParte', () => {
        const p = partes.get(nome(onde))
        if (!p) throw new ErroDaNuvem('recusado', 'not-found')
        return p.dados
      }),
    trocar: (_uid, aparelho, concurso, mudar) =>
      operar('trocar', () => {
        const r = conferirVez(aparelho)
        const novo = mudar(structuredClone(r.concursos[concurso] ?? null))
        if (!novo) return null
        const comHora = structuredClone(novo) as ConcursoNaNuvem
        comHora.atual.salvoEm ||= agora()
        if (comHora.guardada) comHora.guardada.salvoEm ||= agora()
        r.concursos[concurso] = comHora
        r.ultimo = concurso
        r.vez!.vistoEm = agora()
        return comHora
      })
  }

  return {
    registros,
    chamadas,
    registro: () => registro,
    /** A pessoa apagou os dados em outro aparelho. */
    apagarTudo: (em: string) => {
      registro = null
      marca = em
    },
    por: (r: RegistroNaNuvem | null) => void (registro = r),
    antes: (fn: typeof antes) => {
      vezes.clear()
      antes = fn
    },
    depois: (fn: typeof depois) => void (depois = fn),
    normal: () => {
      antes = () => undefined
      depois = () => undefined
    },
    concurso: (id = 'pf') => registro?.concursos[id],
    /** O texto do banco que está em uma das cópias. */
    conteudo(qual: 'atual' | 'guardada' = 'atual', id = 'pf'): string | null {
      const c = registro?.concursos[id]?.[qual]
      if (!c) return null
      return Array.from({ length: c.partes }, (_, n) => new TextDecoder().decode(partes.get(nome({ concurso: id, conjunto: c.conjunto, n }))!.dados)).join('')
    },
    estragar(id = 'pf') {
      const c = registro!.concursos[id]!.atual
      partes.get(nome({ concurso: id, conjunto: c.conjunto, n: 0 }))!.dados = new TextEncoder().encode('lixo')
    }
  }
}

const LIMPO: EstadoLocal = { base: null, sujo: false, alteradoEm: null, mudancas: 0, guardarAnterior: false, enviando: null }
const sha = (texto: string): string => `sha de ${texto}`

/** O banco é um texto. Sobe em partes de 4 letras. */
export function workerFalso(agora: () => string, migracao = MIGRACAO) {
  const bancos = new Map<string, { texto: string; estado: EstadoLocal }>()
  let ultimo: string | null = null
  /** chamado no fim de `exportar` */
  let aoExportar = (): void => undefined
  const pegar = (c: string) => {
    const b = bancos.get(c)
    if (!b) throw new Error(`sem banco: ${c}`)
    return b
  }
  const abrir = (partes: Uint8Array[], sha256: string): string => {
    const texto = partes.map((p) => new TextDecoder().decode(p)).join('')
    if (sha(texto) !== sha256) throw new Error('incompleta')
    return texto
  }
  const worker: DoWorker = {
    estados: async () => structuredClone(Object.fromEntries([...bancos].map(([c, b]) => [c, b.estado]))),
    async exportar(c) {
      const { texto, estado } = pegar(c)
      estado.enviando = { sha256: sha(texto), mudancas: estado.mudancas }
      const partes = texto.match(/.{1,4}/gs)!.map((p) => new TextEncoder().encode(p))
      const r = { partes, sha256: sha(texto), migracao, alteradoEm: estado.alteradoEm ?? agora(), mudancas: estado.mudancas }
      aoExportar()
      return r
    },
    async enviado(c, versao, mudancas) {
      const b = pegar(c)
      b.estado = { ...b.estado, base: versao, sujo: b.estado.sujo && b.estado.mudancas !== mudancas, guardarAnterior: false, enviando: null }
    },
    async receber(c, partes, copia) {
      const texto = abrir(partes, copia.sha256)
      bancos.set(c, { texto, estado: { ...LIMPO, base: copia.versao, mudancas: bancos.get(c)?.estado.mudancas ?? 0 } })
    },
    async comparar(c, partes, sha256) {
      return { aqui: { so: { ...NADA, bizus: [pegar(c).texto] } }, nuvem: { so: { ...NADA, bizus: [abrir(partes, sha256)] } } }
    },
    escolherUltimo: async (c) => void (ultimo ??= c)
  }
  return {
    worker,
    ultimo: () => ultimo,
    texto: (c = 'pf') => bancos.get(c)?.texto,
    estado: (c = 'pf') => bancos.get(c)?.estado,
    concursos: () => [...bancos.keys()],
    por: (texto: string, estado: Partial<EstadoLocal> = {}, c = 'pf') => void bancos.set(c, { texto, estado: { ...LIMPO, ...estado } }),
    /** A pessoa registrou algo; quem usa avisa o sincronizador com `mudou`. */
    mudar(texto: string, c = 'pf') {
      const b = pegar(c)
      b.texto = texto
      b.estado = { ...b.estado, sujo: true, alteradoEm: agora(), mudancas: b.estado.mudancas + 1 }
    },
    aoExportar: (fn: () => void) => void (aoExportar = fn)
  }
}

/** Os baralhos na conta (SPEC 6.36), vistos por todos os aparelhos do teste. */
export function baralhosFalsos() {
  let itens: ItemDoBaralho[] = []
  const vagas = new Map<number, Uint8Array>()
  /** o que mudou a conta, na ordem */
  const passos: string[] = []
  /** chamado antes de cada operação: pode lançar, esperar, ou mexer no que está em volta */
  let antes: (op: keyof Baralhos, vaga?: number) => void | Promise<void> = () => undefined
  const baralhos: Baralhos = {
    async ler() {
      await antes('ler')
      return structuredClone(itens)
    },
    async trocar(_uid, _depois, mudar) {
      await antes('trocar')
      const novos = mudar(structuredClone(itens))
      if (novos) {
        itens = structuredClone(novos)
        passos.push(`índice ${itens.map((i) => (i.pronto ? 'pronto' : 'a caminho')).join(', ') || 'vazio'}`)
      }
      return structuredClone(itens)
    },
    async gravarVaga(_uid, vaga, dados, { id, em }) {
      await antes('gravarVaga', vaga)
      const espera = itens.some((i) => i.id === id && i.em === em && !i.pronto && i.partes.some((p) => p.vaga === vaga))
      if (!espera) return false
      vagas.set(vaga, dados.slice())
      passos.push(`vaga ${vaga}`)
      return true
    },
    async lerVaga(_uid, vaga) {
      await antes('lerVaga', vaga)
      const dados = vagas.get(vaga)
      if (!dados) throw new ErroDaNuvem('recusado', 'not-found')
      return dados.slice()
    },
    async apagarVagas(_uid, quais) {
      await antes('apagarVagas')
      const emUso = itens.flatMap((i) => i.partes.map((p) => p.vaga))
      for (const v of quais) if (!emUso.includes(v)) vagas.delete(v)
    }
  }
  return {
    baralhos,
    passos,
    vagas,
    itens: () => itens,
    por: (i: ItemDoBaralho[]) => void (itens = structuredClone(i)),
    antes: (fn: typeof antes) => void (antes = fn),
    normal: () => void (antes = () => undefined)
  }
}
