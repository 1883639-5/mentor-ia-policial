// docs/plano-perfis.md, Etapa 2 — o Coruja no Escritório foi desativado: o arquivo que o app gravava é apagado.
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { apagarStatusDoEscritorio } from '../src/index'

let raiz: string
beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'pf-escritorio-'))
})
afterEach(() => {
  rmSync(raiz, { recursive: true, force: true })
})

const existe = (nome: string) => existsSync(join(raiz, nome))

describe('coruja-status.json antigo (SPEC 9.6)', () => {
  it('apaga o arquivo e o temporário que o app deixou, sem tocar no resto', () => {
    for (const nome of ['coruja-status.json', 'coruja-status.json.tmp', 'perfis.json']) writeFileSync(join(raiz, nome), '{}')
    expect(apagarStatusDoEscritorio(raiz)).toBe(true)
    expect(existe('coruja-status.json')).toBe(false)
    expect(existe('coruja-status.json.tmp')).toBe(false)
    expect(existe('perfis.json')).toBe(true)
  })

  it('sem arquivo, não faz nada', () => {
    expect(apagarStatusDoEscritorio(raiz)).toBe(false)
  })
})
