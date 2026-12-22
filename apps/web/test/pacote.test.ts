// Conferência do pacote antes de ir ao ar (SPEC 6.26, 6.27 e 11).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { problemasDoPacote } from '../scripts/pacote.mjs'

let pasta = ''
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'pacote-'))
  mkdirSync(join(pasta, 'assets'))
})
afterEach(() => rmSync(pasta, { recursive: true, force: true }))

const montar = (js: string, html = '<script src="/assets/index-Ab12.js"></script>'): void => {
  writeFileSync(join(pasta, 'index.html'), html)
  writeFileSync(join(pasta, 'assets', 'index-Ab12.js'), js)
}

describe('problemasDoPacote', () => {
  it('pacote bom não tem problema', () => {
    montar('const t={incidenciaFonte:null}')
    expect(problemasDoPacote(pasta)).toEqual([])
  })

  it('pasta vazia ou que não existe', () => {
    expect(problemasDoPacote(pasta)).toEqual(['falta index.html', 'não há nenhum arquivo .js'])
    expect(problemasDoPacote(join(pasta, 'nao-existe'))).toEqual(['falta index.html', 'não há nenhum arquivo .js'])
  })

  it.each(['demo-delogocon', '127.0.0.1:9099', 'Entrar como'])('marca do emulador: %s', (marca) => {
    montar(`const x="${marca}"`)
    expect(problemasDoPacote(pasta)).toEqual([`"${marca}" em assets/index-Ab12.js`])
  })

  it.each(['incidenciaFonte:"x"', '"incidenciaFonte": "x"', 'incidenciaFonte:`x`'])('incidência de dossiê embutida: %s', (trecho) => {
    montar(`const t={${trecho}}`)
    expect(problemasDoPacote(pasta)).toEqual(['incidência embutida em assets/index-Ab12.js'])
  })

  it('página sem a política de conteúdo', () => {
    montar('', '<meta content="%POLITICA%">')
    expect(problemasDoPacote(pasta)).toEqual(['"%POLITICA%" em index.html'])
  })
})
