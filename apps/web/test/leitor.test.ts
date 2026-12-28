// Subir edital (desenho de 2026-12-27, seção 5): os dois pedidos à IA, com um motor de mentira que conta os pedidos.
import { pendencias, type LeituraDoEdital } from '@pf/core-engine'
import type { FalhaDaLeitura, Rascunho, RespostaDaLeitura } from '@pf/servicos'
import { beforeEach, describe, expect, it } from 'vitest'
import { CARGOS_GRAVADOS, CONTEUDOS_GRAVADOS, motorGravado } from '../src/edital/gravado'
import { COTA_ESGOTADA, EDITAL_INVENTADO, SEMPRE_CORTADA } from '../src/edital/inventado'
import { abrirPaginas, criarLeitor, ErroDoMotor, erroDaResposta, type Motor } from '../src/edital/leitor'
import { SO_ESTAS } from '../src/edital/pedidos'

type Resposta = object | string | Error | { cortada: string }
let respostas: Resposta[]
let pedidos: Parameters<Motor['pedir']>[0][]
let esperas: number[]
const motor: Motor = {
  async pedir(p) {
    pedidos.push(p)
    const r = respostas.shift()
    if (r === undefined) throw new Error('pedido a mais')
    if (r instanceof Error) throw r
    if (typeof r === 'object' && 'cortada' in r) return { texto: r.cortada, terminou: false }
    return { texto: typeof r === 'string' ? r : JSON.stringify(r), terminou: true }
  }
}
const leitor = criarLeitor(motor, async (ms) => void esperas.push(ms))
const sinal = new AbortController().signal
const PERITO = 'Perito Criminal'
const perito = CONTEUDOS_GRAVADOS[PERITO]!

beforeEach(() => {
  respostas = []
  pedidos = []
  esperas = []
})

const valor = (r: RespostaDaLeitura): Rascunho => {
  if (!r.ok) throw new Error(`falhou: ${r.falha}`)
  return r.valor
}
const falha = (f: FalhaDaLeitura) => ({ ok: false, falha: f })
const aberto = (paginas = EDITAL_INVENTADO) => valor(abrirPaginas({ nome: 'edital.pdf', tamanho: 1000 }, paginas))
const comCargos = (): Rascunho => ({ ...aberto(), cargos: CARGOS_GRAVADOS })
/** a mesma leitura, sem os assuntos de uma matéria */
const semAssuntos = (l: LeituraDoEdital, nome: string): LeituraDoEdital => ({
  ...l,
  blocos: l.blocos.map((b) => ({ ...b, materias: b.materias.map((m) => (m.nome === nome ? { ...m, assuntos: [] } : m)) }))
})
const soEsta = (l: LeituraDoEdital, nome: string): LeituraDoEdital => ({ ...l, blocos: l.blocos.map((b) => ({ ...b, materias: b.materias.filter((m) => m.nome === nome) })) })
const materias = (r: Rascunho) => r.edital!.blocos.flatMap((b) => b.materias)

describe('abrirPaginas', () => {
  it('guarda todas as páginas, sem a linha que se repete', () => {
    const r = aberto()
    expect(r).toMatchObject({ arquivo: 'edital.pdf', digitalizado: false, cargos: null, cargo: null, edital: null })
    expect(r.paginas.map((p) => p.numero)).toEqual([1, 2, 3, 4, 5])
    expect(r.paginas[1]!.texto).toMatch(/^DAS PROVAS/)
  })
  const texto = (n: number) => Array.from({ length: n }, (_, i) => `Página de conteúdo com texto próprio, número por extenso ${'x'.repeat(i + 1)}`)
  it('mais de 10% das páginas sem texto: é digitalizado', () => {
    expect(aberto([...texto(18), '', '']).digitalizado).toBe(false)
    expect(aberto([...texto(17), '', '', ' \n ']).digitalizado).toBe(true)
  })
  it('carimbo repetido em toda página não faz do digitalizado um PDF com texto', () => {
    expect(aberto(Array.from({ length: 5 }, () => 'Documento assinado digitalmente. Confira a autenticidade no portal do órgão.')).digitalizado).toBe(true)
  })
  it('digitalizado acima de 14 MB, ou mais de 300 páginas: grande', () => {
    const abrir = (paginas: string[], mb: number) => abrirPaginas({ nome: 'e.pdf', tamanho: mb * 1024 * 1024 }, paginas)
    expect(abrir(['', ''], 14)).toMatchObject({ ok: true })
    expect(abrir(['', ''], 14.1)).toEqual(falha('grande'))
    expect(abrir(texto(3), 40)).toMatchObject({ ok: true })
    expect(abrir(texto(300), 1)).toMatchObject({ ok: true })
    expect(abrir(texto(301), 1)).toEqual(falha('grande'))
  })
})

describe('lerCargos', () => {
  it('manda o texto de todas as páginas, com o número de cada uma', async () => {
    respostas = [CARGOS_GRAVADOS]
    const r = valor(await leitor.lerCargos(aberto(), { pdf: null, sinal }))
    expect(r.cargos).toEqual(CARGOS_GRAVADOS)
    expect(r.cargo).toBeNull()
    expect(pedidos).toHaveLength(1)
    expect(pedidos[0]!.pdf).toBeUndefined()
    for (const n of [1, 2, 3, 4, 5]) expect(pedidos[0]!.texto).toContain(`=== PÁGINA ${n} ===`)
  })
  it('cargo único pula a escolha', async () => {
    respostas = [{ ...CARGOS_GRAVADOS, cargos: CARGOS_GRAVADOS.cargos.slice(0, 1) }]
    expect(valor(await leitor.lerCargos(aberto(), { pdf: null, sinal })).cargo).toBe(PERITO)
  })
  it('nenhum cargo, ou nenhuma página de conteúdo: sem-conteudo', async () => {
    respostas = [
      { ...CARGOS_GRAVADOS, cargos: [] },
      { ...CARGOS_GRAVADOS, cargos: CARGOS_GRAVADOS.cargos.map((c) => ({ ...c, paginasDoConteudo: [] })) },
      { ...CARGOS_GRAVADOS, cargos: CARGOS_GRAVADOS.cargos.map((c) => ({ ...c, paginasDoConteudo: [900] })) }
    ]
    for (let i = 0; i < 3; i++) expect(await leitor.lerCargos(aberto(), { pdf: null, sinal })).toEqual(falha('sem-conteudo'))
  })
  it('com os cargos já lidos, não pede de novo', async () => {
    expect(await leitor.lerCargos(comCargos(), { pdf: null, sinal })).toEqual({ ok: true, valor: comCargos() })
    expect(pedidos).toHaveLength(0)
  })
  it('digitalizado leva o PDF, e não o texto; sem o arquivo, pede que a pessoa o escolha', async () => {
    const r = aberto(['', '', '', '', ''])
    respostas = [CARGOS_GRAVADOS]
    const pdf = new Uint8Array([1, 2])
    expect(await leitor.lerCargos(r, { pdf: null, sinal })).toEqual(falha('sem-arquivo'))
    valor(await leitor.lerCargos(r, { pdf, sinal }))
    expect(pedidos).toHaveLength(1)
    expect(pedidos[0]).toMatchObject({ pdf })
    expect(pedidos[0]!.texto).toBeUndefined()
  })
})

describe('lerConteudo', () => {
  it('manda só as páginas do cargo, guarda só elas e devolve o edital conferido', async () => {
    respostas = [perito]
    const r = valor(await leitor.lerConteudo(comCargos(), PERITO, { pdf: null, sinal }))
    expect(pedidos).toHaveLength(1)
    expect(pedidos[0]!.instrucao).toContain(`o cargo "${PERITO}"`)
    expect(pedidos[0]!.texto).not.toContain('ARQUIVOLOGIA')
    expect(r.cargo).toBe(PERITO)
    expect(r.paginas.map((p) => p.numero)).toEqual([1, 2, 3, 4])
    expect(materias(r).map((m) => [m.nome, m.assuntos.length, m.situacao])).toEqual([
      ['LÍNGUA PORTUGUESA', 3, 'confere'],
      ['NOÇÕES DE DIREITO PENAL', 2, 'confere'],
      ['CRIMINALÍSTICA', 3, 'confere']
    ])
    expect(r.edital!.total).toMatchObject({ valor: 60, situacao: 'confere' })
  })

  it('EX-195: resposta cortada duas vezes não vira edital', async () => {
    const metade = { cortada: JSON.stringify(perito).slice(0, 300) }
    respostas = [metade, metade]
    const antes = comCargos()
    expect(await leitor.lerConteudo(antes, PERITO, { pdf: null, sinal })).toEqual(falha('incompleta'))
    expect(pedidos).toHaveLength(2)
    expect(antes).toEqual(comCargos())
  })
  it('cortada uma vez e depois boa: segue. JSON fora do esquema conta como cortada', async () => {
    for (const ruim of [{ cortada: '{"blocos":' }, '{"blocos":[]}', 'não é JSON', { cortada: JSON.stringify(perito) }]) {
      respostas = [ruim, perito]
      expect(materias(valor(await leitor.lerConteudo(comCargos(), PERITO, { pdf: null, sinal })))).toHaveLength(3)
    }
    expect(pedidos).toHaveLength(8)
  })

  it('EX-203: matéria vazia é pedida de novo, uma vez, só ela', async () => {
    respostas = [semAssuntos(perito, 'CRIMINALÍSTICA'), soEsta(perito, 'CRIMINALÍSTICA')]
    const r = valor(await leitor.lerConteudo(comCargos(), PERITO, { pdf: null, sinal }))
    expect(pedidos).toHaveLength(2)
    expect(pedidos[0]!.instrucao).not.toContain(SO_ESTAS)
    expect(pedidos[1]!.instrucao).toContain(`${SO_ESTAS} CRIMINALÍSTICA.`)
    expect(materias(r).map((m) => m.assuntos.length)).toEqual([3, 2, 3])
  })
  it('se a repescagem não vier, fica a primeira leitura, com a matéria vazia para conferir', async () => {
    for (const erro of [new ErroDoMotor('cota-do-dia'), new ErroDoMotor('sem-internet')]) {
      respostas = [semAssuntos(perito, 'CRIMINALÍSTICA'), erro]
      const r = valor(await leitor.lerConteudo(comCargos(), PERITO, { pdf: null, sinal }))
      expect(materias(r)[2]).toMatchObject({ assuntos: [] })
      expect(pendencias(r.edital!).textos).toContain(`${materias(r)[2]!.nome} está sem assunto.`)
    }
  })

  it('ocupado espera o que o Google pedir, até 65 segundos, e tenta mais uma vez só', async () => {
    respostas = [new ErroDoMotor('ocupado', 34_000), perito]
    valor(await leitor.lerConteudo(comCargos(), PERITO, { pdf: null, sinal }))
    expect(esperas).toEqual([34_000])
    respostas = [new ErroDoMotor('ocupado', 500_000), new ErroDoMotor('ocupado')]
    expect(await leitor.lerConteudo(comCargos(), PERITO, { pdf: null, sinal })).toEqual(falha('ocupado'))
    expect(esperas).toEqual([34_000, 65_000])
    expect(pedidos).toHaveLength(4)
  })
  it('cota do dia e falta de internet não tentam de novo', async () => {
    for (const tipo of ['cota-do-dia', 'sem-internet'] as const) {
      respostas = [new ErroDoMotor(tipo)]
      expect(await leitor.lerConteudo(comCargos(), PERITO, { pdf: null, sinal })).toEqual(falha(tipo))
    }
    expect(pedidos).toHaveLength(2)
    expect(esperas).toEqual([])
  })

  it('reabrir com o edital já lido não faz pedido nenhum; outro cargo precisa do arquivo', async () => {
    respostas = [perito]
    const r = valor(await leitor.lerConteudo(comCargos(), PERITO, { pdf: null, sinal }))
    expect(await leitor.lerCargos(r, { pdf: null, sinal })).toEqual({ ok: true, valor: r })
    expect(await leitor.lerConteudo(r, PERITO, { pdf: null, sinal })).toEqual({ ok: true, valor: r })
    expect(await leitor.lerConteudo(r, 'Escrivão de Laboratório', { pdf: null, sinal })).toEqual(falha('sem-arquivo'))
    expect(pedidos).toHaveLength(1)
  })
  it('nenhuma matéria: sem-conteudo', async () => {
    respostas = [{ ...perito, blocos: [] }]
    expect(await leitor.lerConteudo(comCargos(), PERITO, { pdf: null, sinal })).toEqual(falha('sem-conteudo'))
  })
  it('cancelar solta a leitura, mesmo com o motor parado', async () => {
    const parado = criarLeitor({ pedir: () => new Promise(() => undefined) })
    const c = new AbortController()
    const lendo = parado.lerConteudo(comCargos(), PERITO, { pdf: null, sinal: c.signal })
    c.abort()
    await expect(lendo).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('erroDaResposta', () => {
  const quota = (quotaId: string) => [{ violations: [{ quotaId }] }, { retryDelay: '34.5s' }]
  it('separa a cota do dia do limite por minuto', () => {
    expect(erroDaResposta(429, quota('GenerateRequestsPerDayPerProjectPerModel-FreeTier'))).toMatchObject({ tipo: 'cota-do-dia' })
    expect(erroDaResposta(429, quota('GenerateContentInputTokensPerModelPerMinute-FreeTier'))).toMatchObject({ tipo: 'ocupado', esperarMs: 34_500 })
    expect(erroDaResposta(429, undefined)).toMatchObject({ tipo: 'ocupado', esperarMs: undefined })
    expect(erroDaResposta(503, undefined)).toMatchObject({ tipo: 'ocupado' })
  })
  it('o que não é cota nem fila não vira "ocupado"', () => {
    for (const status of [400, 401, 403, 404]) expect(erroDaResposta(status, undefined)).toBeNull()
  })
})

describe('motorGravado', () => {
  const gravado = criarLeitor(motorGravado(0))
  it('lê o edital inventado inteiro, cargo por cargo, sem nada para conferir', async () => {
    const cargos = valor(await gravado.lerCargos(aberto(), { pdf: null, sinal }))
    for (const { nome } of cargos.cargos!.cargos) {
      const r = valor(await gravado.lerConteudo(cargos, nome, { pdf: null, sinal }))
      for (const m of materias(r)) expect(m).toMatchObject({ situacao: 'confere', sobras: [] })
    }
  })
  it('as marcas no texto fazem a leitura falhar', async () => {
    const com = (marca: string) => aberto([...EDITAL_INVENTADO.slice(0, 1).map((p) => `${p}\n${marca}`), ...EDITAL_INVENTADO.slice(1)])
    expect(await gravado.lerCargos(com(COTA_ESGOTADA), { pdf: null, sinal })).toEqual(falha('cota-do-dia'))
    expect(await gravado.lerCargos(com(SEMPRE_CORTADA), { pdf: null, sinal })).toEqual(falha('incompleta'))
  })
})
