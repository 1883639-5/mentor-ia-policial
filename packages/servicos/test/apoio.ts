// Banco em memória com o edital fixo dos testes, e um motor que só conta as chamadas.
import { abrirBanco, aplicarSeed, migrar, type Banco, type Edital } from '@pf/database'
import edital from '../../database/test/edital-teste.json'
import type { Motor } from '../src/motor'

export const EDITAL_DE_TESTE = edital as unknown as Edital

export async function bancoDeTeste(): Promise<Banco> {
  const b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, EDITAL_DE_TESTE)
  return b
}

export function motorParado(): Motor & { mudancas: number } {
  const m = {
    mudancas: 0,
    mudou: () => {
      m.mudancas++
      return Promise.resolve()
    },
    parar: () => Promise.resolve()
  }
  return m
}
