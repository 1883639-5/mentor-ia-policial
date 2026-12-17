// SPEC 6.21 — formato de questão no banco: gravação, reforço, falso domínio, simulado, painéis e Histórico.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  editarSessao,
  falsoDominioDaBateria,
  lancarSimulado,
  lerConfig,
  listarHistorico,
  listarSimulados,
  migrar,
  painelBenchmark,
  painelDesempenho,
  preverEdicao,
  reforcoDaBateria,
  reforcosDoSimuladoGravado,
  registrarBateria,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  type Banco,
  type Edital
} from '../src/index'

let b: Banco
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const mais = (h: number) => new Date(Date.parse(AGORA) + h * 3_600_000).toISOString()

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
  await salvarConfig(b, { inicioUso: '2026-12-14' })
})
afterEach(() => b.fechar())

const bateria = (disciplinaId: string, certas: number, erradas: number, brancos: number, formato?: 'ce' | 'me', agora = AGORA, revisouAntes = false) =>
  registrarBateria(b, { disciplinaId, certas, erradas, brancos, revisouAntes, gabarito: 'ao_final', causas: erradas ? { desconhecimento: erradas } : {}, duracaoMin: 30, ...(formato ? { formato } : {}) }, agora)
const formatoGravado = (id: string) => (b.raw.prepare('select formato as f from study_sessions where id = ?').get(id) as { f: string }).f

describe('6.21 Formato de questão no banco', () => {
  it('padrões: régua da múltipla escolha 70%, formato Certo ou Errado; sem formato, a bateria usa o padrão do perfil', async () => {
    expect(await lerConfig(b)).toMatchObject({ regua: 0.6, reguaMe: 0.7, formatoPadrao: 'ce' })
    expect(formatoGravado((await bateria('portugues', 10, 5, 5)).id)).toBe('ce')
    await salvarConfig(b, { formatoPadrao: 'me' })
    expect(formatoGravado((await bateria('portugues', 10, 5, 5)).id)).toBe('me')
    expect(formatoGravado((await bateria('portugues', 10, 5, 5, 'ce')).id)).toBe('ce')
  })

  it('EX-38: me 18/6/1 → acerto 72%, sem reforço; o mesmo placar em ce gera Leve', async () => {
    const me = await bateria('direito-penal', 18, 6, 1, 'me')
    expect(me.resultado).toMatchObject({ formato: 'me', N: 25, classificacao: null })
    expect(me.resultado.AL).toBeCloseTo(0.72)
    expect(await reforcoDaBateria(b, me.id, AGORA)).toBeNull()
    const ce = await bateria('direito-penal', 18, 6, 1, 'ce', mais(1))
    expect(await reforcoDaBateria(b, ce.id, mais(1))).toMatchObject({ nivel: 'leve' })
  })

  it('EX-39 e EX-41: o em branco conta no total; a régua da múltipla escolha vem de settings', async () => {
    const s = await bateria('portugues', 13, 0, 7, 'me')
    expect(await reforcoDaBateria(b, s.id, AGORA)).toMatchObject({ nivel: 'leve' })
    await salvarConfig(b, { reguaMe: 0.6 })
    const t = await bateria('direito-administrativo', 13, 0, 7, 'me', mais(1))
    expect(await reforcoDaBateria(b, t.id, mais(1))).toBeNull()
  })

  it('EX-42: falso domínio me com 75% e 76% sem revisão → rebaixa um nível', async () => {
    await salvarNiveis(b, { 'direito-constitucional': 4 })
    await bateria('direito-constitucional', 15, 5, 0, 'me', mais(0))
    const s2 = await bateria('direito-constitucional', 19, 6, 0, 'me', mais(1))
    const fd = await falsoDominioDaBateria(b, s2.id, mais(1))
    expect(fd).toMatchObject({ tipo: 'rebaixar', de: 4, para: 3 })
    expect(fd!.motivo).toContain('abaixo de 80%')
  })

  it('EX-46: simulado me grava o formato nas linhas e gera reforço só em Direito Penal', async () => {
    const s = await lancarSimulado(
      b,
      {
        titulo: 'Simulado ME',
        data: '2026-12-13',
        formato: 'me',
        linhas: [
          { disciplinaId: 'portugues', certas: 7, erradas: 2, brancos: 1 },
          { disciplinaId: 'direito-penal', certas: 5, erradas: 4, brancos: 1 },
          { disciplinaId: 'direito-constitucional', certas: 4, erradas: 1, brancos: 1 }
        ]
      },
      AGORA
    )
    expect(s.resultado.total).toMatchObject({ certas: 16, N: 26, L: 16 })
    const formatos = (b.raw.prepare('select distinct formato as f from study_sessions where simulado_id = ?').all(s.id) as { f: string }[]).map((x) => x.f)
    expect(formatos).toEqual(['me'])
    expect((await listarSimulados(b))[0]).toMatchObject({ formato: 'me', N: 26, L: 16 })
    const r = await reforcosDoSimuladoGravado(b, s.id, AGORA)
    expect(r.map((x) => [x.disciplinaId, x.nivel])).toEqual([['direito-penal', 'medio']])
  })

  it('painéis: cada formato em separado; o Benchmark usa o formato padrão do perfil', async () => {
    await bateria('portugues', 14, 4, 2, 'ce') // líquido 50%
    await bateria('portugues', 18, 6, 1, 'me') // acerto 72%
    const ce = await painelDesempenho(b, AGORA)
    expect(ce).toMatchObject({ formato: 'ce', regua: 0.6, formatos: ['ce', 'me'] })
    expect(ce.disciplinas.find((d) => d.id === 'portugues')).toMatchObject({ n: 20, al: expect.closeTo(0.5, 6) })
    const me = await painelDesempenho(b, AGORA, 'me')
    expect(me).toMatchObject({ formato: 'me', regua: 0.7 })
    expect(me.disciplinas.find((d) => d.id === 'portugues')).toMatchObject({ n: 25, al: expect.closeTo(0.72, 6) })

    expect((await painelBenchmark(b, AGORA)).projecao).toMatchObject({ formato: 'ce', total: expect.closeTo(0.5 * 60, 6) })
    await salvarConfig(b, { formatoPadrao: 'me' })
    expect((await painelDesempenho(b, AGORA)).formatos).toEqual(['me', 'ce'])
    expect((await painelBenchmark(b, AGORA)).projecao).toMatchObject({ formato: 'me', total: expect.closeTo(0.72 * 60, 6) })
  })

  it('Histórico mostra o formato e o desempenho dele; a edição pode corrigir o formato', async () => {
    const s = await bateria('portugues', 18, 6, 1, 'me')
    const h = await listarHistorico(b, { de: '2026-12-14', ate: '2026-12-14' })
    expect(h.itens[0]).toMatchObject({ formato: 'me', al: expect.closeTo(0.72, 6) })
    expect(h.resumo.porFormato).toEqual([{ formato: 'me', questoes: 25, valor: expect.closeTo(0.72, 6) }])
    expect(h.resumo.al).toBeNull()

    const previa = await preverEdicao(b, s.id, { formato: 'ce' })
    expect(previa.antes).toMatchObject({ formato: 'me', reforco: null })
    expect(previa.depois).toMatchObject({ formato: 'ce', al: expect.closeTo(0.48, 6), reforco: 'leve' })
    const r = await editarSessao(b, s.id, { formato: 'ce' }, mais(1))
    expect(r.reforco).toMatchObject({ nivel: 'leve' })
    expect(formatoGravado(s.id)).toBe('ce')
  })
})
