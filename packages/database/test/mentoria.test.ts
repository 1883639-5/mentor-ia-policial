// SPEC 6.23 a 6.25 — nível do mentor, tempo somado, conquistas e desafios gravados.
import { beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aceitarDesafio,
  aplicarSeed,
  concluirItem,
  conferirConquistas,
  escolherNivel,
  gerarMetaSemanal,
  lerConfig,
  lerDesafios,
  lerSemana,
  medidasDoBanco,
  migrar,
  promoverNivel,
  recusarDesafio,
  reforcoDaBateria,
  registrarBateria,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  trocarDesafio,
  briefingDoMotor,
  type Banco,
  type Edital
} from '../src/index'

let b: Banco
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const mais = (h: number) => new Date(Date.parse(AGORA) + h * 3_600_000).toISOString()

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [120, 120, 120, 120, 120, 0, 0])
  await salvarConfig(b, { onboardingConcluido: true, inicioUso: '2026-12-14' })
})

const bateria = async (disciplinaId: string, certas: number, erradas: number, em = AGORA) => {
  const s = await registrarBateria(b, { disciplinaId, certas, erradas, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: erradas ? { desconhecimento: erradas } : {}, duracaoMin: 30, source: 'manual', iniciadaEm: em }, em)
  await reforcoDaBateria(b, s.id, em)
  return s
}

describe('6.23 nível do mentor', () => {
  it('a troca vale a partir do domingo seguinte', async () => {
    await escolherNivel(b, 'dificil', AGORA)
    await promoverNivel(b, mais(24 * 5)) // sábado
    expect((await lerConfig(b)).nivelMentor).toBe('medio')
    await promoverNivel(b, mais(24 * 6))
    expect((await lerConfig(b))).toMatchObject({ nivelMentor: 'dificil', nivelMentorProximo: '' })
  })

  it('reforço novo entra no tempo do mentor e não conta como pendente', async () => {
    await gerarMetaSemanal(b, AGORA)
    const antes = await lerSemana(b, AGORA)
    await bateria('informatica', 5, 7) // abaixo da régua
    const depois = await lerSemana(b, AGORA)
    const reforco = depois.itens.find((i) => i.kind === 'reinforcement')!
    expect(reforco.extra).toBe(true)
    expect(depois.mentorMin).toBe(reforco.duracaoMin)
    expect(depois.pendenteMin).toBe(antes.pendenteMin)
    expect(depois.modoAtraso).toBe(false)
  })

  it('no nível Fácil o mentor não soma nada', async () => {
    await salvarConfig(b, { nivelMentor: 'facil' })
    await gerarMetaSemanal(b, AGORA)
    await bateria('informatica', 2, 10)
    expect((await lerSemana(b, AGORA)).mentorMin).toBe(0)
  })

  it('o Briefing mostra o que já foi feito hoje', async () => {
    await gerarMetaSemanal(b, AGORA)
    const [primeiro] = (await briefingDoMotor(b, AGORA)).blocosHoje
    await concluirItem(b, primeiro!.id, AGORA)
    const m = await briefingDoMotor(b, AGORA)
    expect(m.feitosHoje.map((i) => i.id)).toEqual([primeiro!.id])
    expect(m.blocosHoje.map((i) => i.id)).not.toContain(primeiro!.id)
  })
})

describe('6.24 conquistas', () => {
  it('soma os concursos, grava e devolve a divisa nova uma vez', async () => {
    for (let i = 0; i < 4; i++) await bateria('portugues', 20, 0, mais(-24 * i))
    const meu = medidasDoBanco(b.raw)
    expect(meu).toMatchObject({ questoes: 80, pontaria: 4 })
    const outro = { ...meu, minutosPorDia: { '2026-12-01': 60 } }
    const c = await conferirConquistas(b, [meu, outro], AGORA)
    expect(c.totais).toMatchObject({ questoes: 160, pontaria: 8, constancia: 4, horas: 3 })
    expect(c.novas.sort()).toEqual(['constancia:1', 'pontaria:1', 'questoes:1'])
    expect((await conferirConquistas(b, [meu, outro], AGORA)).novas).toEqual([])
    expect(c.desde).toBe('2026-12-01')
  })
})

describe('6.25 desafios', () => {
  it('oferece o da semana, aceita com blocos do mentor e cumpre', async () => {
    await gerarMetaSemanal(b, AGORA)
    await bateria('contabilidade', 4, 16, mais(-24 * 3))
    const oferta = (await lerDesafios(b, AGORA)).atual!
    expect(oferta.status).toBe('oferta')
    expect((await lerDesafios(b, AGORA)).atual!.id).toBe(oferta.id)

    // força o de Contabilidade para o teste não depender do sorteio
    b.raw.prepare('update desafios set dados_json = ? where id = ?').run(
      JSON.stringify({ ...oferta.desafio, tipo: 'questoes', chave: 'questoes:contabilidade', disciplinaId: 'contabilidade', formato: 'ce', alvo: 45, acerto: 0.6, prazoDias: 5, extraMin: 40 }),
      oferta.id
    )
    await aceitarDesafio(b, oferta.id, AGORA)
    const blocos = b.raw.prepare('select duration_min as m, extra from meta_items where desafio_id = ?').all(oferta.id) as { m: number; extra: number }[]
    expect(blocos.length).toBeGreaterThan(0)
    expect(blocos.every((x) => x.extra === 1)).toBe(true)

    await bateria('contabilidade', 40, 8, mais(2))
    const fim = await lerDesafios(b, mais(3))
    expect(fim.atual).toMatchObject({ status: 'cumprido', feito: 48 })
    expect(fim.cumpridos).toHaveLength(1)
    expect(b.raw.prepare("select count(*) as n from meta_items where desafio_id = ? and status = 'pendente'").get(oferta.id)).toEqual({ n: 0 })
  })

  it('o desafio oferecido na segunda, antes de a semana começar no domingo, continua valendo', async () => {
    const quarta = '2026-12-23T13:00:00.000Z'
    await bateria('contabilidade', 4, 16, AGORA) // um ponto fraco, para haver desafio
    await lerDesafios(b, quarta)
    b.raw.prepare("update desafios set semana = '2026-12-21'").run()
    const id = (b.raw.prepare('select id from desafios').get() as { id: string }).id
    expect((await lerDesafios(b, quarta)).atual!.id).toBe(id)
    expect(b.raw.prepare('select count(*) as n from desafios').get()).toEqual({ n: 1 })
  })

  it('prazo vencido encerra sem punição; recusado não volta na semana', async () => {
    await gerarMetaSemanal(b, AGORA)
    await bateria('contabilidade', 4, 16, mais(-24 * 3))
    const o = (await lerDesafios(b, AGORA)).atual!
    await aceitarDesafio(b, o.id, AGORA)
    const depois = await lerDesafios(b, mais(24 * 14))
    expect(depois.atual!.id).not.toBe(o.id) // venceu; a semana nova tem outro
    expect(b.raw.prepare('select status from desafios where id = ?').get(o.id)).toEqual({ status: 'falhou' })

    await recusarDesafio(b, depois.atual!.id, mais(24 * 14))
    expect((await lerDesafios(b, mais(24 * 14 + 1))).atual!.status).toBe('recusado')
    await expect(trocarDesafio(b, depois.atual!.id, mais(24 * 14 + 1))).rejects.toThrow('não está mais em aberto')
  })
})
