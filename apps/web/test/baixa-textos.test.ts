// Os textos da baixa automática e o bloco que o cronômetro leva (SPEC 6.38).
import { describe, expect, it } from 'vitest'
import type { Baixa } from '@pf/servicos/canais'
import { textoDaBaixa, tempoRegistrado } from '../../desktop/src/renderer/src/baixa-textos'
import { abrirDoCard, novoBloco, trocarMateria } from '../../desktop/src/renderer/src/cronometro'
import type { Cronometro } from '../../desktop/src/renderer/src/estado'
import { PREFERENCIAS_PADRAO } from '../../desktop/src/renderer/src/preferencias-cronometro'

const HOJE = '2026-12-28'
const bloco = (x: Partial<Baixa['blocos'][number]> = {}): Baixa['blocos'][number] => ({ itemId: 'a', disciplina: 'Português', topicoId: 't', topico: 'Crase', data: HOJE, concluido: true, feitoMin: 60, previstoMin: 60, ...x })
const texto = (...blocos: Baixa['blocos']) => textoDaBaixa({ sessaoIds: ['s'], blocos }, HOJE)

describe('texto da baixa', () => {
  it.each([
    ['Bloco de hoje concluído: Crase.', [bloco()]],
    ['Bloco de ontem concluído.', [bloco({ topico: null, data: '2026-12-27' })]],
    ['Bloco de 24/12 concluído.', [bloco({ topico: null, data: '2026-12-24' })]],
    ['Bloco de hoje: 30 de 60 min.', [bloco({ concluido: false, feitoMin: 30 })]],
    ['2 blocos de hoje concluídos.', [bloco(), bloco({ itemId: 'b' })]],
    ['Bloco de hoje concluído: Crase. No seguinte, 20 de 60 min.', [bloco(), bloco({ itemId: 'b', concluido: false, feitoMin: 20 })]],
    ['Sessão da volta concluída: Crase.', [bloco({ data: null })]],
    ['Sessão da volta: 30 de 60 min.', [bloco({ data: null, concluido: false, feitoMin: 30 })]],
    ['2 sessões da volta concluídas.', [bloco({ data: null }), bloco({ itemId: 'b', data: null })]]
  ])('%s', (esperado, blocos) => expect(texto(...blocos)).toBe(esperado))

  it('a concordância do tempo', () => {
    expect([1, 30, 60, 90, 120].map((m) => tempoRegistrado('Português', m).split(' ').at(-1))).toEqual(['registrado.', 'registrados.', 'registrada.', 'registradas.', 'registradas.'])
    expect(tempoRegistrado('Português', 60)).toMatch(/^Português: /)
  })
})

describe('o bloco que o cronômetro leva', () => {
  const prefs = PREFERENCIAS_PADRAO
  const vazio = novoBloco({ disciplinaId: 'a', arquivo: null, abrirBateria: true, tipo: 'questoes', reforcoId: null } as unknown as Cronometro, prefs)
  const card = { id: 'm1', kind: 'activity', activityType: 'teoria', disciplinaId: 'b' }

  it('guarda o bloco comum, também com um estudo em andamento', () => {
    expect(abrirDoCard(vazio, card, 40, prefs).blocoId).toBe('m1')
    expect(abrirDoCard({ ...vazio, iniciadaEm: '2026-12-28T12:00:00.000Z' }, card, 40, prefs).blocoId).toBe('m1')
  })
  it('reforço, revisão marcada e aprofundamento têm caminho próprio', () => {
    for (const c of [{ ...card, kind: 'reinforcement', activityType: null }, { ...card, revisaoMarcada: true }, { ...card, kind: 'deepening', activityType: null }]) expect(abrirDoCard(vazio, c, 40, prefs).blocoId).toBeNull()
  })
  it('trocar de matéria e começar outro bloco soltam o anterior', () => {
    const c = abrirDoCard(vazio, card, 40, prefs)
    expect({ ...c, ...trocarMateria(c, 'z', []) }.blocoId).toBeNull()
    expect({ ...c, ...trocarMateria({ ...c, tipo: 'reforco' }, 'z', []) }.blocoId).toBeNull()
    expect(novoBloco(c, prefs).blocoId).toBeNull()
  })
})
