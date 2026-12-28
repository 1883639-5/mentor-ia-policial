// O formato do backup em arquivo (SPEC 6.35).
import { describe, expect, it } from 'vitest'
import { abrirArquivo, montarArquivo, type ArquivoLido } from '../src/worker/arquivo-de-backup'

const RESUMO = { dias: 1, questoes: 20, ate: '2026-12-12' }
const texto = (s: string) => new TextEncoder().encode(s)
const bancos = [texto('banco da PF '.repeat(200)), texto('banco da PRF')]
const montar = (versao = '1.11.0') =>
  montarArquivo(
    { versao, feitoEm: '2026-12-12T23:10:00.000Z', conta: 'abc' },
    ['pf-agente', 'prf'].map((id, i) => ({ id, nome: id, identidade: null, resumo: RESUMO, banco: bancos[i]! }))
  )
const abrir = (b: Uint8Array) => abrirArquivo(b, '1.11.0')

it('o que entra é o que sai', async () => {
  const lido = (await abrir(await montar())) as ArquivoLido
  expect(lido.cabecalho).toMatchObject({ formato: 1, versao: '1.11.0', concursos: [{ id: 'pf-agente', resumo: RESUMO }, { id: 'prf' }] })
  expect(lido.bancos.map((b) => [...b])).toEqual(bancos.map((b) => [...b]))
})

describe('EX-214', () => {
  it('um byte trocado em qualquer parte: incompleto', async () => {
    const bom = await montar()
    // no tamanho do cabeçalho, no resumo dele, nele, no primeiro banco e no último
    for (const onde of [8, 20, 60, bom.length - 40, bom.length - 1]) {
      const ruim = bom.slice()
      ruim[onde]! ^= 1
      expect(await abrir(ruim), `byte ${onde}`).toBe('incompleto')
    }
  })
  it('cortado, ou com sobra: incompleto', async () => {
    const bom = await montar()
    for (const n of [8, 30, 100, bom.length - 1]) expect(await abrir(bom.slice(0, n)), `até ${n}`).toBe('incompleto')
    expect(await abrir(new Uint8Array([...bom, 0]))).toBe('incompleto')
  })
})

it('o que não é um backup', async () => {
  for (const x of [new Uint8Array(), texto('oi'), texto('%PDF-1.7 um edital qualquer, bem comprido, que não tem nada com isto')]) expect(await abrir(x)).toBe('outro-arquivo')
})

it('EX-217: de versão mais nova do app', async () => {
  expect(await abrir(await montar('1.12.0'))).toBe('versao-nova')
})
