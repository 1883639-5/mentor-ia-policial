// O Google de mentira das fumaças, atendendo as chamadas de verdade do app por HTTP.
import type { Evento } from '@pf/core-engine'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { abrirAgendaDeMentira, CHAVE_DE_TESTE } from '../scripts/agenda-de-mentira.mjs'
import { criarGoogle, type Google } from '../src/agenda/google'

let mentira: Awaited<ReturnType<typeof abrirAgendaDeMentira>>
let g: Google
const abrir = (chave = CHAVE_DE_TESTE) => criarGoogle({ base: `http://127.0.0.1:${mentira.porta}`, chave, pedir: fetch, esperar: async () => undefined })
beforeEach(async () => {
  mentira = await abrirAgendaDeMentira(0)
  g = abrir()
})
afterEach(() => mentira.fechar())

const EVENTO: Evento = { chave: 'b1', dia: '2027-01-04', horario: { ini: 1380, fim: 1440 }, titulo: 'Português · Crase', descricao: 'Teoria 60 min', cor: 3, lembrete: 10 }

it('o que o app cria e corrige volta igual na leitura', async () => {
  const id = await g.criarAgenda('DelogoCon · PF')
  await g.criar(id, EVENTO)
  const [lido] = await g.listar(id)
  expect(lido).toMatchObject({ ...EVENTO, diaDaMarca: EVENTO.dia })
  for (const novo of [{ ...EVENTO, horario: null, lembrete: 0, cor: null }, { ...EVENTO, dia: '2027-01-05', horario: { ini: 360, fim: 420 } }]) {
    await g.corrigir(id, lido!.id, novo)
    expect(await g.listar(id)).toEqual([{ ...novo, id: lido!.id, diaDaMarca: novo.dia }])
  }
  await g.retirar(id, lido!.id)
  await g.retirar(id, lido!.id)
  expect(await g.listar(id)).toEqual([])
  await g.excluirAgenda(id)
  expect(await g.existe(id)).toBe(false)
})

it('as falhas ligadas chegam como as do Google', async () => {
  const id = await g.criarAgenda('DelogoCon · PF')
  const falha = (p: Promise<unknown>) => p.then(() => null, (e: { falha: string }) => e.falha)
  expect(await falha(abrir('outra').existe(id))).toBe('vencida')
  mentira.mandar({ falha: { status: 0, depoisDe: 1 } })
  expect(await falha(g.criar(id, EVENTO))).toBeNull()
  expect(await falha(g.criar(id, EVENTO))).toBe('sem-internet')
  mentira.mandar({ falha: { status: 403, motivo: 'insufficientPermissions' } })
  expect(await falha(g.listar(id))).toBe('permissao')
  mentira.mandar({ falha: null, excluir: true })
  expect(await falha(g.listar(id))).toBe('excluida')
})
