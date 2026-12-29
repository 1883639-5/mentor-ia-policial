// SPEC 6.25 — desafios gravados: as vagas, o descanso, as medidas dos novos e os lendários.
import { beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import { abrirBanco, aplicarSeed, lerDesafios, migrar, recusarDesafio, registrarBateria, salvarConfig, salvarDisponibilidade, salvarNiveis, trocarDesafio, type Banco, type Edital } from '../src/index'
import { MIGRACOES, migracoesPendentes } from '../src/migrador'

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

const bateria = (disciplinaId: string, certas: number, erradas: number, em = AGORA) =>
  registrarBateria(b, { disciplinaId, certas, erradas, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: erradas ? { desconhecimento: erradas } : {}, duracaoMin: 30, source: 'manual', iniciadaEm: em }, em)

const dados = (d: Record<string, unknown>) => ({ chave: d.tipo, nome: 'Teste', texto: '', porque: '', dificuldade: 2, alvo: 10, unidade: 'x', acerto: null, formato: 'ce', hora: null, prazoDias: 7, extraMin: 0, disciplinaId: null, ...d })

let serie = 0
/** Uma linha gravada à mão: sem `aceito`, fica como oferta. */
const inserirLinha = (l: { vaga?: string; semana?: string; status?: string; aceito?: string; termina?: string; desafio?: Record<string, unknown> }): string => {
  const id = `linha-${++serie}`
  b.raw
    .prepare('insert into desafios (id, vaga, semana, dados_json, status, trocou, criado_em, aceito_em, termina_em) values (?, ?, ?, ?, ?, 0, ?, ?, ?)')
    .run(id, l.vaga ?? 'semana', l.semana ?? '2026-12-13', JSON.stringify(dados({ tipo: 'mira', ...l.desafio })), l.status ?? 'oferta', AGORA, l.aceito ?? null, l.termina ?? null)
  return id
}
const linhas = () => b.raw.prepare("select id, vaga, semana, status, json_extract(dados_json, '$.chave') as chave from desafios order by criado_em, id").all() as { id: string; vaga: string; semana: string; status: string; chave: string }[]

describe('6.25 as vagas', () => {
  it('oferta velha de queda não aparece nem segura a vaga', async () => {
    inserirLinha({ vaga: 'queda', semana: '2026-11-29' })
    expect((await lerDesafios(b, AGORA)).queda).toBeNull()
  })

  it('a vaga da queda não impede a da semana, e a oferta de queda da semana aparece', async () => {
    await bateria('contabilidade', 4, 16)
    const velha = inserirLinha({ vaga: 'queda', semana: '2026-12-06', status: 'aceito', aceito: '2026-12-10T13:00:00.000Z', termina: '2026-12-16' })
    const v = await lerDesafios(b, AGORA)
    expect(v.queda).toMatchObject({ id: velha, vaga: 'queda', status: 'aceito' })
    expect(v.atual).toMatchObject({ vaga: 'semana', status: 'oferta' })
    expect(v.lendarios).toEqual([])
  })

  it('a da semana não repete a chave que já está na semana', async () => {
    await bateria('contabilidade', 4, 16)
    const antes = (await lerDesafios(b, AGORA)).atual!.desafio.chave
    b.raw.exec('delete from desafios')
    inserirLinha({ vaga: 'queda', desafio: { tipo: 'questoes', chave: antes } })
    expect((await lerDesafios(b, AGORA)).atual?.desafio.chave).not.toBe(antes)
  })

  it('trocar fica na vaga e o recusado descansa 4 semanas', async () => {
    // duas matérias fracas, para sempre haver para onde trocar
    await bateria('contabilidade', 4, 16)
    await bateria('direito-penal', 4, 16)
    const o = (await lerDesafios(b, AGORA)).atual!
    await trocarDesafio(b, o.id, AGORA)
    const trocado = (await lerDesafios(b, AGORA)).atual!
    expect(trocado).toMatchObject({ id: o.id, vaga: 'semana', trocou: true })
    expect(trocado.desafio.chave).not.toBe(o.desafio.chave)
    await recusarDesafio(b, o.id, AGORA)
    for (const semanas of [1, 2, 3]) {
      const v = await lerDesafios(b, mais(24 * 7 * semanas))
      expect(v.atual?.desafio.chave).not.toBe(trocado.desafio.chave)
      if (v.atual) await recusarDesafio(b, v.atual.id, mais(24 * 7 * semanas))
    }
  })

  it('EX-333 a migração mantém os desafios antigos', () => {
    const velho = abrirBanco(':memory:')
    migracoesPendentes(velho.raw) // cria a tabela de controle
    for (const m of MIGRACOES.filter((m) => m.nome < '0024')) {
      for (const comando of m.sql.split('--> statement-breakpoint')) if (comando.trim()) velho.raw.exec(comando)
      velho.raw.prepare('insert into _migracoes (nome, aplicada_em) values (?, ?)').run(m.nome, AGORA)
    }
    velho.raw.prepare("insert into desafios (id, semana, dados_json, status, criado_em) values ('a', '2026-12-06', '{}', 'cumprido', ?)").run(AGORA)
    migrar(velho.raw)
    expect(velho.raw.prepare('select semana, vaga, status from desafios').all()).toEqual([{ semana: '2026-12-06', vaga: 'semana', status: 'cumprido' }])
    // o mesmo domingo agora cabe uma vez em cada vaga, e só uma
    const outra = (id: string) => velho.raw.prepare("insert into desafios (id, vaga, semana, dados_json, status, criado_em) values (?, 'queda', '2026-12-06', '{}', 'oferta', ?)").run(id, AGORA)
    outra('b')
    expect(() => outra('c')).toThrow(/UNIQUE/)
  })
})
