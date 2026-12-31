import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import PX, { type Cena } from '../src/renderer/src/cenas/pixel.js'
import { cenaDeDia, cenaEscolhida, cenasDoConcurso, noDescanso, rotuloDaCena } from '../src/renderer/src/cenas/catalogo'

const arquivos = import.meta.glob<{ default: Cena }>('../src/renderer/src/cenas/cena-*.js')
const pasta = fileURLToPath(new URL('../src/renderer/src/cenas/', import.meta.url))
const ids = (c: string) => cenasDoConcurso(c).map((x) => x.id)

describe('animações do cronômetro (6.44)', () => {
  it('EX-367: cada concurso só vê as animações da própria força', () => {
    expect(ids('pf-agente')).toEqual(['cot', 'pf', 'cqb', 'aeroporto', 'nepom'])
    expect(ids('pmpr-cadete')).toEqual(['pmpr', 'guatupe', 'pontobase', 'apmg', 'adaptacao', 'choque'])
    expect(ids('prf')).toEqual(['prf', 'motos', 'onibus'])
    expect(ids('pcpr-delegado')).toEqual(['pcpr', 'bo', 'tiro'])
  })
  it('toda cena da pasta está em uma lista só, com as duas miniaturas', () => {
    const doCatalogo = ['pf-agente', 'pmpr-cadete', 'prf', 'pcpr-delegado', 'concurso-da-pessoa'].flatMap(ids)
    const daPasta = readdirSync(pasta).flatMap((n) => /^cena-(.+)\.js$/.exec(n)?.[1] ?? [])
    expect([...doCatalogo].sort()).toEqual(daPasta.sort())
    for (const id of doCatalogo) for (const luz of ['dia', 'noite']) expect(existsSync(`${pasta}miniaturas/${id}-${luz}.webp`), `${id}-${luz}`).toBe(true)
  })
  it('as cenas do app desenham de dia e de noite, e se mexem', async () => {
    for (const [nome, abrir] of Object.entries(arquivos)) {
      const { default: cena } = await abrir()
      const quadros = [false, true].flatMap((dia) => {
        PX.preparar(cena, dia)
        return [0, 7.4].map((t) => {
          const buf = new PX.Tela(PX.W, PX.H)
          PX.pintar(buf, cena, t)
          PX.relogio(buf, 5025, rotuloDaCena('estudando', 'Direito Penal', 'Teoria'), { ...cena.relogio, pausado: false, t })
          return Buffer.from(buf.d.buffer).toString('base64')
        })
      })
      expect(new Set(quadros).size, nome).toBe(4)
    }
  }, 30_000)
  it('EX-368: a escolha é de cada concurso; sem escolha, ou com uma de outra força, vale a primeira', () => {
    const cenas = { 'pf-agente': 'cqb', prf: 'cot' }
    expect(cenaEscolhida('pf-agente', cenas)?.id).toBe('cqb')
    expect(cenaEscolhida('prf', cenas)?.id).toBe('prf')
    expect(cenaEscolhida('pmpr-cadete', cenas)?.id).toBe('pmpr')
  })
  it('EX-369: o concurso criado pela pessoa tem a cena neutra', () => {
    expect(ids('concurso-da-pessoa')).toEqual(['quarto'])
    expect(ids('constructor')).toEqual(['quarto'])
    expect(cenaEscolhida('concurso-da-pessoa', { prf: 'motos' }).id).toBe('quarto')
  })
  it('EX-372: pausar ou descansar leva ao café, e continuar volta ao mesmo ponto da cena', () => {
    expect((['estudando', 'pausado', 'descansando', 'esperando', 'encerrado', 'parado'] as const).filter(noDescanso)).toEqual(['pausado', 'descansando', 'esperando'])
    const p = PX.ponto(100, false)
    PX.andar(p, 110, false)
    expect(p).toMatchObject({ t: 10, k: 0 })
    PX.andar(p, 110.3, true)
    expect(p.k).toBeGreaterThan(0)
    expect(p.k).toBeLessThan(1)
    PX.andar(p, 140, true)
    expect(p).toMatchObject({ t: 10, k: 1 })
    expect(p.s).toBeCloseTo(30)
    PX.andar(p, 145, false)
    expect(p).toMatchObject({ t: 15, k: 0, s: 0 })
    // aberto já em pausa: começa no café, sem passagem
    expect(PX.ponto(0, true).k).toBe(1)
  })
  it('EX-372: toda cena tem o seu descanso, de dia e de noite, e ele se mexe', async () => {
    for (const [nome, abrir] of Object.entries(arquivos)) {
      const { default: cena } = await abrir()
      const quadros = [false, true].flatMap((dia) => {
        PX.preparar(cena, dia)
        return [{ s: 1, k: 0 }, { s: 1, k: 0.5 }, { s: 1, k: 1 }, { s: 6.5, k: 1 }].map((pausa) => {
          const buf = new PX.Tela(PX.W, PX.H)
          PX.pintar(buf, cena, 7.4, pausa)
          return Buffer.from(buf.d.buffer).toString('base64')
        })
      })
      expect(new Set(quadros).size, nome).toBe(8)
    }
  }, 60_000)
  it('todo quadro repinta a tela inteira: nada do anterior aparece', async () => {
    for (const [nome, abrir] of Object.entries(arquivos)) {
      const { default: cena } = await abrir()
      PX.preparar(cena, true)
      for (const [t, k] of [[4, 0], [4, 1], [31, 0], [31, 1]] as const) {
        const [limpo, sujo] = [0, 0xff00ffff].map((cor) => {
          const buf = new PX.Tela(PX.W, PX.H)
          buf.d.fill(cor)
          PX.pintar(buf, cena, t, { s: 3, k })
          return buf.d
        })
        expect(limpo!.findIndex((c, i) => c !== sujo![i]), `${nome} em ${t} s, descanso ${k}`).toBe(-1)
      }
    }
  }, 60_000)
  it('EX-373: em pé, a cena enche a altura e a janela nunca sai do desenho', async () => {
    expect(PX.emRetrato(390, 844)).toEqual({ w: 200, h: 433 })
    expect(PX.emRetrato(844, 390)).toBeNull()
    const tablet = PX.emRetrato(768, 1024)!
    expect(tablet.h).toBeGreaterThan(PX.H + 50)
    for (const abrir of Object.values(arquivos)) {
      const { default: cena } = await abrir()
      for (const w of [200, 340]) for (let t = 0; t < 60; t += 3) for (const k of [0, 1]) {
        const x = PX.janela(cena, { t, s: t, k, em: 0 }, w)
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x + w).toBeLessThanOrEqual(PX.W)
      }
    }
  })
  it('EX-370: a luz segue o tema do app até a pessoa escolher o Sol ou a Lua', () => {
    expect([cenaDeDia('app', 'claro'), cenaDeDia('app', 'escuro'), cenaDeDia('dia', 'escuro'), cenaDeDia('noite', 'claro')]).toEqual([true, false, true, false])
  })
  it('a linha sob o relógio diz a matéria e o tipo, ou o que está acontecendo', () => {
    expect(rotuloDaCena('estudando', 'Direito Penal', 'Teoria + questões · 2 baterias, 20 questões')).toBe('DIREITO PENAL · TEORIA + QUESTÕES · 2 BATERIAS, 20 QUESTÕES')
    expect(rotuloDaCena('estudando', 'Direito Administrativo', 'Teoria + questões · 1 bateria, 5 questões')).toBe('DIREITO ADMINISTRATIVO · TEORIA + QUESTÕES')
    expect(rotuloDaCena('parado', 'Informática (TI) / Dados', 'Teoria')).toBe('INFORMÁTICA TI DADOS · TEORIA')
    expect(rotuloDaCena('estudando', 'Legislação '.repeat(12), 'Lei Seca').length).toBeLessThanOrEqual(60)
    expect(rotuloDaCena('estudando', 'Direito Penal', 'Teoria + questões · 2 baterias, 20 questões', true)).toBe('DIREITO PENAL\nTEORIA + QUESTÕES')
    expect(rotuloDaCena('descansando', 'Direito Penal', 'Teoria')).toBe('DESCANSO')
    expect(rotuloDaCena('encerrado', 'Direito Penal', 'Teoria')).toBe('TEMPO ENCERRADO')
  })
})
