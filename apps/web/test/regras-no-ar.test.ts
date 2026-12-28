// Trava do `pnpm publicar:web`: o site novo não vai ao ar com as regras antigas do Firestore (SPEC 11).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { problemaDasRegras, problemaDosIndices } from '../scripts/regras.mjs'

const daqui = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8')

describe('regras no ar', () => {
  it('iguais às do repositório: pode publicar', () => {
    expect(problemaDasRegras(daqui, daqui)).toBeNull()
  })

  it('quebra de linha do Windows e espaço no fim da linha, que vêm de colar no console, não contam', () => {
    const colada = daqui.replaceAll('\r\n', '\n').replaceAll('\n', ' \r\n') + '\r\n\r\n'
    expect(problemaDasRegras(colada, daqui)).toBeNull()
  })

  // o que aconteceu em 2026-12-22: o site da etapa 3 saiu com as regras da etapa 2, e a nuvem recusou todos os envios
  it('sem a parte dos registros: para', () => {
    const antigas = daqui.slice(0, daqui.indexOf('// Registros de estudo')) + '}\n}\n'
    expect(problemaDasRegras(antigas, daqui)).toMatch(/diferentes/)
  })

  it('uma condição a menos: para', () => {
    expect(problemaDasRegras(daqui.replace('allow list: if admin();', 'allow list: if logado();'), daqui)).toMatch(/diferentes/)
  })

  it('projeto sem nenhuma regra publicada: para', () => {
    expect(problemaDasRegras(null, daqui)).toMatch(/nenhuma regra/)
  })
})

describe('índices no ar', () => {
  const indices = JSON.parse(readFileSync(new URL('../firestore.indexes.json', import.meta.url), 'utf8'))
  const noAr = (state: string) => [
    {
      name: 'projects/x/databases/(default)/collectionGroups/conversas/indexes/abc',
      state,
      fields: [{ fieldPath: 'pessoas', arrayConfig: 'CONTAINS' }, { fieldPath: 'ultimoEm', order: 'DESCENDING' }, { fieldPath: '__name__', order: 'DESCENDING' }]
    }
  ]
  it('pronto: pode publicar', () => expect(problemaDosIndices(noAr('READY'), indices)).toBeNull())
  it('ausente ou ainda sendo criado: não pode', () => {
    expect(problemaDosIndices([], indices)).toMatch(/falta no ar.*conversas/)
    expect(problemaDosIndices(noAr('CREATING'), indices)).toMatch(/sendo criado/)
  })
})
