// Conferência do pacote antes de ir ao ar (SPEC 6.26, 6.27 e 11).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { problemaDaInstalacao, problemaDasVersoes, problemasDoPacote } from '../scripts/pacote.mjs'

let pasta = ''
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'pacote-'))
  mkdirSync(join(pasta, 'assets'))
})
afterEach(() => rmSync(pasta, { recursive: true, force: true }))

const MANIFESTO = JSON.stringify({ icons: [{ src: '/icones/icone-512.png' }] })

const montar = (js: string, html = '<script src="/assets/index-Ab12.js"></script>'): void => {
  writeFileSync(join(pasta, 'index.html'), html)
  writeFileSync(join(pasta, 'assets', 'index-Ab12.js'), js)
  writeFileSync(join(pasta, 'manifest.webmanifest'), MANIFESTO)
  mkdirSync(join(pasta, 'icones'), { recursive: true })
  writeFileSync(join(pasta, 'icones', 'icone-512.png'), 'png')
  writeFileSync(join(pasta, 'icones', 'icone-180.png'), 'png')
}

describe('problemasDoPacote', () => {
  it('pacote bom não tem problema', () => {
    montar('const t={incidenciaFonte:null}')
    expect(problemasDoPacote(pasta)).toEqual([])
  })

  it('pasta vazia ou que não existe', () => {
    const faltas = ['falta index.html', 'não há nenhum arquivo .js', 'falta manifest.webmanifest']
    expect(problemasDoPacote(pasta)).toEqual(faltas)
    expect(problemasDoPacote(join(pasta, 'nao-existe'))).toEqual(faltas)
  })

  it('sem o manifesto', () => {
    montar('')
    rmSync(join(pasta, 'manifest.webmanifest'))
    expect(problemasDoPacote(pasta)).toEqual(['falta manifest.webmanifest'])
  })

  it('o manifesto cita um ícone que não veio', () => {
    montar('')
    rmSync(join(pasta, 'icones', 'icone-512.png'))
    expect(problemasDoPacote(pasta)).toEqual(['falta icones/icone-512.png'])
  })

  it('sem o ícone do iPhone', () => {
    montar('')
    rmSync(join(pasta, 'icones', 'icone-180.png'))
    expect(problemasDoPacote(pasta)).toEqual(['falta icones/icone-180.png'])
  })

  it.each(['{}', '{"icons":[]}'])('o manifesto não traz ícones: %s', (manifesto) => {
    montar('')
    writeFileSync(join(pasta, 'manifest.webmanifest'), manifesto)
    expect(problemasDoPacote(pasta)).toEqual(['manifest.webmanifest não traz ícones'])
  })

  it('o manifesto não é um JSON', () => {
    montar('')
    writeFileSync(join(pasta, 'manifest.webmanifest'), '{ icons: ')
    expect(problemasDoPacote(pasta)).toEqual(['manifest.webmanifest não é um JSON válido'])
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

describe('problemaDasVersoes', () => {
  it('não deixa publicar com a versão do topo sem data', () => {
    expect(problemaDasVersoes([{ versao: '1.1.0', data: null }, { versao: '1.0.0', data: '2026-12-22' }])).toBe(
      'ponha a data de hoje na versão 1.1.0 em apps/web/novidades.json e faça o commit.'
    )
    expect(problemaDasVersoes([{ versao: '1.1.0', data: '2027-01-05' }])).toBeNull()
  })
})

describe('problemaDaInstalacao', () => {
  const local = '{"name":"DelogoCon"}'
  const PROBLEMA = 'não entrega o que o navegador precisa para instalar'
  const servidor = ({ manifesto = local, cache = 'no-cache', tipo = 'image/png', status = 200 } = {}) =>
    async (caminho: string) =>
      caminho === '/manifest.webmanifest'
        ? new Response(manifesto, { status, headers: { 'cache-control': cache } })
        : new Response('png', { headers: { 'content-type': caminho === '/icones/icone-192.png' ? tipo : 'text/html' } })

  it('publicado como deveria', async () => {
    expect(await problemaDaInstalacao(servidor(), local)).toBeNull()
  })

  it.each([
    ['manifesto de outra versão', { manifesto: '{}' }],
    ['manifesto guardado pelo navegador', { cache: 'public, max-age=3600' }],
    ['manifesto que não veio', { status: 404 }],
    // o Hosting devolve a página no lugar do que não existe
    ['ícone que não é PNG', { tipo: 'text/html' }]
  ])('%s', async (_caso, opcoes) => {
    expect(await problemaDaInstalacao(servidor(opcoes), local)).toBe(PROBLEMA)
  })
})
