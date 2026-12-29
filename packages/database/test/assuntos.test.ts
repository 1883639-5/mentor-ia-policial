// SPEC 6.40: situação do assunto e edição dos assuntos da matéria.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import { abrirBanco, aplicarSeed, definirSituacao, migrar, progressoEdital, salvarConfig, salvarDisponibilidade, salvarNiveis, type Banco, type Edital } from '../src/index'

const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: [
    { id: 'cont-1', disciplina: 'contabilidade', numero: '1', titulo: 'Escrituração' },
    { id: 'cont-2', disciplina: 'contabilidade', numero: '2', titulo: 'Balanço' }
  ]
}
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const HOJE = '2026-12-14'
const CONT = 'contabilidade'

let b: Banco
beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, EDITAL)
  await salvarNiveis(b, Object.fromEntries(EDITAL.disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
  await salvarConfig(b, { inicioUso: HOJE })
})
afterEach(() => b.fechar())

let blocos = 0
const inserirBloco = (topicoId: string, campos: { tipo?: string; status?: string; concluidoEm?: string | null; daPessoa?: number; revisaoMarcada?: number; disciplina?: string } = {}): string => {
  const id = `bloco-${++blocos}`
  b.raw
    .prepare("insert into meta_items (id, kind, activity_type, discipline_id, topic_id, duration_min, status, created_at, completed_at, da_pessoa, revisao_marcada) values (?, 'activity', ?, ?, ?, 60, ?, ?, ?, ?, ?)")
    .run(id, campos.tipo ?? 'teoria', campos.disciplina ?? CONT, topicoId, campos.status ?? 'pendente', AGORA, campos.concluidoEm ?? null, campos.daPessoa ?? 0, campos.revisaoMarcada ?? 0)
  return id
}
const concluirTeoria = (topicoId: string, em: string) => inserirBloco(topicoId, { status: 'concluido', concluidoEm: em })
const materia = async (id: string) => (await progressoEdital(b)).find((d) => d.id === id)!
const topico = async (id: string) => (await materia(CONT)).topicos.find((t) => t.id === id)!

describe('situação gravada', () => {
  it('EX-301 Finalizado marcado: 40% e a marca Estudo', async () => {
    await definirSituacao(b, 'cont-1', 'finalizado', AGORA)
    expect(await topico('cont-1')).toMatchObject({ situacao: 'finalizado', situacaoAutomatica: 'nao_iniciado', situacaoMarcada: true, estudo: true, pct: 0.4 })
  })
  it('EX-302 Não iniciado depois da teoria: 0%', async () => {
    concluirTeoria('cont-1', '2026-12-10T13:00:00.000Z')
    await definirSituacao(b, 'cont-1', 'nao_iniciado', AGORA)
    expect(await topico('cont-1')).toMatchObject({ situacao: 'nao_iniciado', estudo: false, pct: 0 })
  })
  it('escolher o automático apaga a marca gravada', async () => {
    await definirSituacao(b, 'cont-1', 'finalizado', AGORA)
    await definirSituacao(b, 'cont-1', 'nao_iniciado', AGORA)
    expect(b.raw.prepare("select situacao_usuario as s, situacao_em as em from topics where id = 'cont-1'").get()).toEqual({ s: null, em: null })
  })
  it('assunto que não existe', async () => {
    await expect(definirSituacao(b, 'x', 'iniciado', AGORA)).rejects.toThrow('Tópico não encontrado.')
  })
})
