// SPEC 6.47: o que o cronômetro em bits escreve, e o brasão de cada concurso.
import { describe, expect, it } from 'vitest'
import type { BateriaAnotada } from '@pf/core-engine'
import { brasaoEmPontos, estudoEmBits } from '../src/renderer/src/bits/estudo'
import { lerPreferencias } from '../src/renderer/src/preferencias-cronometro'

const bateria = (certas: number, erradas: number, brancos = 0): BateriaAnotada => ({ certas, erradas, brancos, causas: {} }) as BateriaAnotada

describe('6.47 cronômetro em bits', () => {
  it('EX-394: a lista mostra as três últimas, com o número de cada uma, e o total soma todas', () => {
    const r = estudoEmBits('estudando', 'Questões', [bateria(8, 2), bateria(5, 5), bateria(9, 1), bateria(16, 3, 1)])
    expect(r.ultimas.map((b) => b.numero)).toEqual(['02', '03', '04'])
    expect(r.total).toEqual(['4 baterias', '38 certas', '11 erradas · 1 em branco'])
  })
  it('EX-395: o placar só fala de branco quando há', () => {
    const r = estudoEmBits('estudando', 'Questões', [bateria(17, 2, 1), bateria(17, 2)])
    expect(r.ultimas.map((b) => b.placar)).toEqual(['17 C  2 E  1 B', '17 C  2 E'])
  })
  it('uma de cada: singular', () => {
    expect(estudoEmBits('estudando', 'Questões', [bateria(1, 1)]).total).toEqual(['1 bateria', '1 certa', '1 errada'])
  })
  it('sem bateria, não há lista nem total', () => {
    expect(estudoEmBits('estudando', 'Teoria', [])).toMatchObject({ linha: 'Teoria', ultimas: [], total: [] })
  })
  it('EX-396: a meta vai ao lado do tipo; pausa, descanso e fins tomam o lugar', () => {
    const linha = (s: Parameters<typeof estudoEmBits>[0]): string => estudoEmBits(s, 'Questões', [], '18 de 30 questões').linha
    expect(linha('estudando')).toBe('Questões · 18 de 30 questões')
    expect(linha('pausado')).toBe('Pausado')
    expect(linha('descansando')).toBe('Descanso')
    expect(linha('esperando')).toBe('Fim do descanso')
    expect(linha('encerrado')).toBe('Tempo encerrado')
  })
  it('EX-397: cada concurso tem o seu brasão; o criado pela pessoa, o emblema do app', () => {
    const neutro = brasaoEmPontos('meu-concurso')
    expect(brasaoEmPontos('constructor')).toBe(neutro)
    const vistos = new Set([neutro])
    for (const id of ['pf-agente', 'prf', 'pmpr-cadete', 'pcpr-delegado']) vistos.add(brasaoEmPontos(id))
    expect(vistos.size).toBe(5)
    for (const b of vistos) {
      expect(b.pontos.length).toBeGreaterThan(2000)
      expect(b.pontos.every((p) => p.x < b.largura && p.y < b.altura && p.tom >= 1 && p.tom <= 5)).toBe(true)
    }
  })
  it('o mostrador escolhido é guardado neste aparelho', () => {
    expect(lerPreferencias('{"mostrador":"bits"}').mostrador).toBe('bits')
  })
})
