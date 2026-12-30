import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import PX, { type Cena } from '../src/renderer/src/cenas/pixel.js'
import { cenaDeDia, cenaEscolhida, cenasDoConcurso, mostradorDoConcurso, rotuloDaCena } from '../src/renderer/src/cenas/catalogo'

const arquivos = import.meta.glob<{ default: Cena }>('../src/renderer/src/cenas/cena-*.js')
const pasta = fileURLToPath(new URL('../src/renderer/src/cenas/', import.meta.url))
const ids = (c: string) => cenasDoConcurso(c).map((x) => x.id)

describe('animações do cronômetro (6.44)', () => {
  it('EX-367: cada concurso só vê as animações da própria força', () => {
    expect(ids('pf-agente')).toEqual(['cot', 'pf', 'cqb', 'aeroporto'])
    expect(ids('pmpr-cadete')).toEqual(['pmpr', 'guatupe', 'pontobase'])
    expect(ids('prf')).toEqual(['prf', 'motos'])
    expect(ids('pcpr-delegado')).toEqual(['pcpr', 'bo'])
  })
  it('toda cena da pasta está em uma força só, com as duas miniaturas', () => {
    const doCatalogo = ['pf-agente', 'pmpr-cadete', 'prf', 'pcpr-delegado'].flatMap(ids)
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
  it('EX-369: num concurso sem animação, o mostrador Animação vira Círculo', () => {
    expect(cenasDoConcurso('concurso-da-pessoa')).toEqual([])
    expect(cenasDoConcurso('constructor')).toEqual([])
    expect(mostradorDoConcurso('animacao', 'concurso-da-pessoa')).toBe('circulo')
    expect(mostradorDoConcurso('animacao', 'prf')).toBe('animacao')
    expect(mostradorDoConcurso('placas', 'concurso-da-pessoa')).toBe('placas')
  })
  it('EX-370: a luz segue o tema do app até a pessoa escolher o Sol ou a Lua', () => {
    expect([cenaDeDia('app', 'claro'), cenaDeDia('app', 'escuro'), cenaDeDia('dia', 'escuro'), cenaDeDia('noite', 'claro')]).toEqual([true, false, true, false])
  })
  it('a linha sob o relógio diz a matéria e o tipo, ou o que está acontecendo', () => {
    expect(rotuloDaCena('estudando', 'Direito Penal', 'Teoria + questões · 2 baterias, 20 questões')).toBe('DIREITO PENAL · TEORIA + QUESTÕES · 2 BATERIAS, 20 QUESTÕES')
    expect(rotuloDaCena('estudando', 'Direito Administrativo', 'Teoria + questões · 1 bateria, 5 questões')).toBe('DIREITO ADMINISTRATIVO · TEORIA + QUESTÕES')
    expect(rotuloDaCena('parado', 'Informática (TI) / Dados', 'Teoria')).toBe('INFORMÁTICA TI DADOS · TEORIA')
    expect(rotuloDaCena('estudando', 'Legislação '.repeat(12), 'Lei Seca').length).toBeLessThanOrEqual(60)
    expect(rotuloDaCena('descansando', 'Direito Penal', 'Teoria')).toBe('DESCANSO')
    expect(rotuloDaCena('encerrado', 'Direito Penal', 'Teoria')).toBe('TEMPO ENCERRADO')
  })
})
