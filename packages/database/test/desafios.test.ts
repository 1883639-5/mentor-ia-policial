// SPEC 6.25 — desafios gravados: as vagas, o descanso, as medidas dos novos e os lendários.
import { beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import { abrirBanco, aceitarDesafio, acrescentarExtras, aplicarSeed, excluirAssunto, excluirExtra, gerarMetaSemanal, lerDesafios, migrar, recusarDesafio, registrarBateria, salvarConfig, salvarDisponibilidade, salvarNiveis, trocarDesafio, type Banco, type Edital } from '../src/index'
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
    expect(v.lendarios.map((l) => l.estado)).toEqual(Array(6).fill('por_abrir'))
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

// ---------- registros gravados à mão, com o instante escolhido ----------
const sp = (instante: string) => new Date(Date.parse(instante) - 3 * 3_600_000).toISOString().slice(0, 10)
const sessao = (s: { em?: string; dia?: string; min?: number; disciplina?: string; topico?: string | null; tipo?: string | null; certas?: number; erradas?: number; paginas?: number } = {}) => {
  const em = s.em ?? mais(2)
  const placar = s.certas === undefined ? [null, null, null] : [s.certas, s.erradas ?? 0, 0]
  b.raw
    .prepare("insert into study_sessions (id, source, discipline_id, topic_id, tipo, started_at, dia_estudo, duration_min, correct, wrong, blank, formato, created_at, page_from, page_to, page_count) values (?, 'manual', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ce', ?, ?, ?, ?)")
    .run(`s-${++serie}`, s.disciplina ?? 'contabilidade', s.topico ?? null, s.tipo === undefined ? 'teoria' : s.tipo, em, s.dia ?? sp(em), s.min ?? 30, ...placar, em, s.paginas ? 1 : null, s.paginas ?? null, s.paginas ?? null)
}
const antes = mais(-2) // no dia do aceite, mas antes dele
const assunto = (id: string, disciplina = 'contabilidade') => void b.raw.prepare('insert or ignore into topics (id, discipline_id, ordem, titulo) values (?, ?, ?, ?)').run(id, disciplina, ++serie, `Assunto ${id}`)
const bloco = (o: { metaId: string; data: string; concluido?: string; revisao?: boolean; topico?: string; tipo?: string }) =>
  void b.raw
    .prepare("insert into meta_items (id, meta_id, kind, activity_type, discipline_id, topic_id, duration_min, scheduled_date, status, created_at, completed_at, revisao_marcada) values (?, ?, 'activity', ?, 'contabilidade', ?, 30, ?, ?, ?, ?, ?)")
    .run(`i-${++serie}`, o.metaId, o.tipo ?? 'questoes', o.topico ?? null, o.data, o.concluido ? 'concluido' : 'pendente', antes, o.concluido ?? null, o.revisao ? 1 : 0)
const metaDaSemana = async (): Promise<string> => {
  await gerarMetaSemanal(b, AGORA)
  b.raw.exec('delete from meta_items')
  return (b.raw.prepare('select id from weekly_metas').get() as { id: string }).id
}
const cartao = (id: string) => void b.raw.prepare("insert into arena_cards (id, tipo, gabarito, discipline_id, frente, status, criado_por, chave, fsrs_json, due_at, created_at) values (?, 'cebraspe', 'C', 'contabilidade', 'f', 'ativo', 'usuario', ?, '{}', ?, ?)").run(id, id, antes, antes)
const resposta = (card: string, em: string, certa: boolean | null, nota = 3, fora = false) =>
  void b.raw.prepare('insert into arena_reviews (id, card_id, reviewed_at, dia_estudo, rating, elapsed_ms, certa, fora_da_conta) values (?, ?, ?, ?, ?, 1000, ?, ?)').run(`r-${++serie}`, card, em, sp(em), nota, certa === null ? null : Number(certa), Number(fora))

/** Um desafio aceito em AGORA, com 7 dias de prazo e meta que não se alcança; devolve o que foi medido. */
const aceito = (desafio: Record<string, unknown>) => inserirLinha({ status: 'aceito', aceito: AGORA, termina: '2026-12-20', desafio: { alvo: 9999, ...desafio } })
const medida = async (id: string, em = mais(48)) => {
  const v = await lerDesafios(b, em)
  return [v.atual, v.queda, ...v.cumpridos].find((d) => d?.id === id)!
}
const statusDe = (id: string) => (b.raw.prepare('select status from desafios where id = ?').get(id) as { status: string }).status

describe('6.25 os novos no banco', () => {
  it('EX-334 duas ofertas na semana quando há queda, e não três', async () => {
    await salvarConfig(b, { inicioUso: '2026-11-01' })
    // 20 de 20 há 40 dias e 4 de 20 ontem: ponto fraco e queda
    await bateria('contabilidade', 20, 0, mais(-24 * 40))
    await bateria('contabilidade', 4, 16, mais(-24))
    // uma média de horas que a última semana não acompanhou: a segunda queda
    for (const d of [17, 18, 19, 20]) sessao({ em: mais(-24 * d), min: 150, disciplina: 'portugues' })
    const v = await lerDesafios(b, AGORA)
    expect(v.atual!.status).toBe('oferta')
    expect(v.queda!.status).toBe('oferta')
    expect(v.queda!.desafio.chave).not.toBe(v.atual!.desafio.chave)
    expect(['mira', 'marcha']).toContain(v.queda!.desafio.tipo)
    await lerDesafios(b, mais(24))
    expect(linhas()).toHaveLength(2)
  })

  describe('EX-335 cada novo conta só o feito depois do aceite', () => {
    it('Rota de volta: dias seguidos', async () => {
      const id = aceito({ tipo: 'retorno' })
      sessao({ em: antes })
      sessao({ em: mais(24) })
      sessao({ em: mais(48) })
      sessao({ em: mais(2), dia: '2026-12-13' }) // lançado depois, mas com data de antes do aceite
      expect((await medida(id, mais(50))).feito).toBe(2)
    })
    it('Zerar a mira: questões da matéria e o acerto', async () => {
      const id = aceito({ tipo: 'mira', disciplinaId: 'contabilidade', acerto: 0.6 })
      sessao({ em: antes, certas: 10, erradas: 0 })
      sessao({ certas: 24, erradas: 6 })
      sessao({ certas: 9, erradas: 0, disciplina: 'portugues' })
      expect(await medida(id)).toMatchObject({ feito: 30, acerto: 0.6 })
    })
    it('Marcha forçada: minutos de qualquer registro', async () => {
      const id = aceito({ tipo: 'marcha', unidade: 'min' })
      sessao({ em: antes, min: 60 })
      sessao({ min: 90 })
      sessao({ min: 15, disciplina: 'portugues' })
      expect((await medida(id)).feito).toBe(105)
    })
    it('Ordem de serviço: blocos dos dias do prazo concluídos', async () => {
      const metaId = await metaDaSemana()
      const id = aceito({ tipo: 'ordem', pct: 0.75 })
      bloco({ metaId, data: '2026-12-15', concluido: antes })
      bloco({ metaId, data: '2026-12-15', concluido: mais(2) })
      bloco({ metaId, data: '2026-12-16', concluido: mais(26) })
      bloco({ metaId, data: '2026-12-22', concluido: mais(3) }) // fora do prazo
      bloco({ metaId, data: '2026-12-16' })
      expect((await medida(id)).feito).toBe(2)
    })
    it('Ponto cego: questões daquele assunto', async () => {
      assunto('cego.a')
      assunto('cego.b')
      const id = aceito({ tipo: 'pontocego', disciplinaId: 'contabilidade', topicoId: 'cego.a' })
      sessao({ em: antes, topico: 'cego.a', certas: 5 })
      sessao({ topico: 'cego.a', certas: 8, erradas: 4 })
      sessao({ topico: 'cego.b', certas: 7 })
      expect((await medida(id)).feito).toBe(12)
    })
    it('Volume de fogo: questões de qualquer matéria', async () => {
      const id = aceito({ tipo: 'volume' })
      sessao({ em: antes, certas: 20 })
      sessao({ certas: 10, erradas: 5 })
      sessao({ certas: 5, disciplina: 'portugues' })
      expect((await medida(id)).feito).toBe(20)
    })
    it('Varredura: matérias da lista com o tempo pedido', async () => {
      const id = aceito({ tipo: 'varredura', ids: ['contabilidade', 'direito-penal', 'rlm'], porItemMin: 30 })
      sessao({ min: 20 })
      sessao({ min: 10 })
      sessao({ min: 20, disciplina: 'direito-penal' })
      sessao({ em: antes, min: 60, disciplina: 'rlm' })
      expect((await medida(id)).feito).toBe(1)
    })
    it('Ronda das revisões: revisões marcadas concluídas', async () => {
      const metaId = await metaDaSemana()
      const id = aceito({ tipo: 'ronda' })
      bloco({ metaId, data: '2026-12-10', revisao: true, concluido: antes })
      bloco({ metaId, data: '2026-12-10', revisao: true, concluido: mais(2) })
      bloco({ metaId, data: '2026-12-10', concluido: mais(2) })
      expect((await medida(id)).feito).toBe(1)
    })
    it('Memória de serviço: a primeira resposta do dia de cada card', async () => {
      const id = aceito({ tipo: 'memoria', acerto: 0.8 })
      for (const c of ['a', 'b', 'c', 'd']) cartao(c)
      resposta('a', antes, true)
      resposta('a', mais(2), true)
      resposta('b', mais(2), false)
      resposta('b', mais(3), true)
      resposta('c', mais(2), null, 3) // pergunta e resposta: só "Errei" é erro
      resposta('d', mais(2), false, 1, true)
      expect(await medida(id)).toMatchObject({ feito: 2, acerto: 0.5 })
    })
    it('Prova de fogo: simulado lançado', async () => {
      const id = aceito({ tipo: 'prova' })
      const simulado = (em: string) => void b.raw.prepare('insert into simulados (id, titulo, data, created_at) values (?, ?, ?, ?)').run(`sim-${++serie}`, 's', sp(em), em)
      simulado(antes)
      simulado(mais(2))
      expect((await medida(id)).feito).toBe(1)
    })
    it('Marcha de leitura: páginas anotadas', async () => {
      const id = aceito({ tipo: 'leitura' })
      sessao({ em: antes, paginas: 10 })
      sessao({ paginas: 25 })
      expect((await medida(id)).feito).toBe(25)
    })
    it('Fincar bandeira: assuntos da lista finalizados depois do aceite', async () => {
      const metaId = await metaDaSemana()
      for (const a of ['b.marcado', 'b.antigo', 'b.aberto', 'b.teoria']) assunto(a)
      const id = aceito({ tipo: 'bandeira', ids: ['b.marcado', 'b.antigo', 'b.aberto', 'b.teoria'] })
      b.raw.prepare("update topics set situacao_usuario = 'finalizado', situacao_em = ? where id = 'b.marcado'").run(mais(2))
      bloco({ metaId, data: '2026-12-14', topico: 'b.antigo', tipo: 'teoria', concluido: antes })
      bloco({ metaId, data: '2026-12-15', topico: 'b.teoria', tipo: 'teoria', concluido: mais(3) })
      sessao({ topico: 'b.aberto', certas: 5 })
      expect((await medida(id)).feito).toBe(2)
    })
  })

  it('o prazo fecha a medida: o que vem depois do último dia não conta', async () => {
    const id = aceito({ tipo: 'marcha', unidade: 'min' })
    sessao({ min: 40 })
    sessao({ em: mais(24 * 7), min: 500 }) // 21/12, um dia depois do prazo
    expect(await medida(id, mais(24 * 7 + 1))).toBeUndefined()
    expect(statusDe(id)).toBe('falhou')
  })

  it('excluir o assunto retira o desafio dele', async () => {
    for (const a of ['x.um', 'x.dois', 'x.tres']) assunto(a)
    const cego = aceito({ tipo: 'pontocego', disciplinaId: 'contabilidade', topicoId: 'x.um' })
    const bandeira = inserirLinha({ vaga: 'queda', desafio: { tipo: 'bandeira', ids: ['x.dois', 'x.tres', 'x.um'] } })
    const outra = inserirLinha({ vaga: 'semana', semana: '2026-12-06', desafio: { tipo: 'bandeira', ids: ['x.dois'] } })
    await excluirAssunto(b, 'x.um', mais(1))
    expect([statusDe(cego), statusDe(bandeira), statusDe(outra)]).toEqual(['recusado', 'recusado', 'oferta'])
    expect((await lerDesafios(b, mais(2))).atual!.status).toBe('recusado')
  })

  it('excluir a matéria retira a Varredura que a tinha na lista', async () => {
    const [ingles] = await acrescentarExtras(b, [{ nome: 'Inglês', nivel: 3, assuntos: [] }], antes)
    const id = aceito({ tipo: 'varredura', ids: ['rlm', ingles], porItemMin: 30 })
    await excluirExtra(b, ingles!, mais(1))
    expect(statusDe(id)).toBe('recusado')
  })

  it('o que já foi cumprido rende o brevê mesmo que o assunto seja excluído em seguida', async () => {
    assunto('x.um')
    const id = aceito({ tipo: 'pontocego', disciplinaId: 'contabilidade', topicoId: 'x.um', alvo: 5 })
    sessao({ topico: 'x.um', certas: 5 })
    await excluirAssunto(b, 'x.um', mais(3))
    expect(statusDe(id)).toBe('cumprido')
  })

  it('Ordem de serviço fixa o total no aceite', async () => {
    const metaId = await metaDaSemana()
    bloco({ metaId, data: '2026-12-14', concluido: antes }) // já feito: não entra no total
    for (const dia of [15, 15, 16, 16, 17, 17, 18, 18]) bloco({ metaId, data: `2026-12-${dia}` })
    const id = inserirLinha({ desafio: { tipo: 'ordem', alvo: 3, pct: 0.75 } })
    await aceitarDesafio(b, id, AGORA)
    expect((await medida(id, mais(1))).desafio.alvo).toBe(6)
    const pendentes = (b.raw.prepare("select id from meta_items where status = 'pendente' order by id").all() as { id: string }[]).slice(0, 6)
    for (const p of pendentes) b.raw.prepare("update meta_items set status = 'concluido', completed_at = ? where id = ?").run(mais(2), p.id)
    expect(await medida(id)).toMatchObject({ status: 'cumprido', feito: 6 })
  })

  it('Ordem de serviço sem blocos à frente fica com o total da oferta, e não se cumpre sozinha', async () => {
    await metaDaSemana()
    const id = inserirLinha({ desafio: { tipo: 'ordem', alvo: 3, pct: 0.75 } })
    await aceitarDesafio(b, id, AGORA)
    expect(await medida(id, mais(1))).toMatchObject({ status: 'aceito', feito: 0 })
    expect((await medida(id, mais(1))).desafio.alvo).toBe(3)
  })

  it('Fincar bandeira aceita depois de alguns finalizados pede só dos que restam', async () => {
    for (const a of ['y.um', 'y.dois', 'y.tres']) assunto(a)
    b.raw.exec("update topics set situacao_usuario = 'finalizado', situacao_em = '2026-12-14T12:00:00.000Z' where id in ('y.um', 'y.dois')")
    const id = inserirLinha({ desafio: { tipo: 'bandeira', alvo: 2, unidade: 'assuntos', ids: ['y.um', 'y.dois', 'y.tres'] } })
    await aceitarDesafio(b, id, AGORA)
    expect((await medida(id, mais(1))).desafio).toMatchObject({ alvo: 1, unidade: 'assunto', ids: ['y.tres'] })
  })

  it('os números de cada um chegam à oferta', async () => {
    await salvarConfig(b, { inicioUso: '2026-11-01' })
    const metaId = await metaDaSemana()
    // retorno: 4 dias estudados há uma semana e nada depois
    for (const d of [6, 7, 8, 9]) sessao({ em: mais(-24 * d), min: 40 })
    // ronda e ordem: atrasados e blocos à frente
    for (const d of [10, 11, 12]) bloco({ metaId, data: `2026-12-${d}`, revisao: true })
    for (const d of [15, 16, 17]) bloco({ metaId, data: `2026-12-${d}` })
    // ponto cego: três erros no mesmo assunto
    assunto('z.um')
    for (const n of [1, 2, 3]) b.raw.prepare("insert into caderno_erros (id, discipline_id, topic_id, motivo, enunciado, resposta_certa, created_at) values (?, 'contabilidade', 'z.um', 'desconhecimento', 'e', 'r', ?)").run(`e-${n}`, mais(-24))
    const tipos = new Set<string>()
    for (let semanas = 0; semanas < 12; semanas++) {
      const em = mais(24 * 7 * semanas)
      const v = await lerDesafios(b, em)
      for (const d of [v.atual, v.queda]) if (d) tipos.add(d.desafio.tipo)
    }
    expect(tipos).toContain('retorno')
    expect(tipos).toContain('pontocego')
    expect(tipos).toContain('ronda')
  })
})

describe('6.25 lendários no banco', () => {
  /** um registro por dia a partir de `desde`; `criado`: quando foi gravado (no próprio dia, se omitido) */
  const estudar = (o: { dias: number; min: number; desde: string; criado?: string }) => {
    for (let i = 0; i < o.dias; i++) {
      const dia = new Date(Date.parse(`${o.desde}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10)
      sessao({ em: o.criado ?? `${dia}T13:00:00.000Z`, dia, min: o.min })
    }
  }
  const linhaDe = (id: string) => b.raw.prepare('select status, semana, vaga, aceito_em as aceitoEm, termina_em as terminaEm from desafios where id = ?').get(`lendario:${id}`)

  it('EX-336 o que foi registrado desde a abertura conta, mesmo visto depois', async () => {
    estudar({ dias: 10, min: 120, desde: '2027-01-10' }) // sem ler os desafios no meio
    const v = await lerDesafios(b, '2027-01-19T23:00:00.000Z')
    expect(v.lendarios[0]).toMatchObject({ id: 'alvorada-2027', estado: 'ganho', ganhoEm: '2027-01-19T23:00:00.000Z' })
    const brasao = v.cumpridos.find((d) => d.id === 'lendario:alvorada-2027')!
    expect(brasao).toMatchObject({ vaga: 'lendario', celebrado: false, desafio: { tipo: 'lendario', lendario: 'alvorada-2027', dificuldade: 3, alvo: 10, unidade: 'dias', nome: 'Alvorada' } })
    expect(brasao.partes).toEqual([{ feito: 10, alvo: 10, unidade: 'dias' }, { feito: 1200, alvo: 1200, unidade: 'min' }])
  })

  it('fechado, mas cumprido dentro do prazo, ainda rende o brevê na primeira leitura', async () => {
    estudar({ dias: 10, min: 120, desde: '2027-01-10' })
    expect((await lerDesafios(b, '2027-03-02T13:00:00.000Z')).lendarios[0]!.estado).toBe('ganho')
  })

  it('EX-337 lançar depois do prazo não ganha', async () => {
    estudar({ dias: 10, min: 120, desde: '2027-01-10', criado: '2027-01-25T12:00:00.000Z' })
    const v = await lerDesafios(b, '2027-01-25T13:00:00.000Z')
    expect(v.lendarios[0]!.estado).toBe('encerrado')
    expect(linhaDe('alvorada-2027')).toBeUndefined()
  })

  it('aberto: vira linha aceita com o progresso, sem gastar as vagas da semana, e falha ao fechar', async () => {
    await bateria('contabilidade', 4, 16, '2027-01-11T13:00:00.000Z')
    estudar({ dias: 4, min: 120, desde: '2027-01-12' })
    const v = await lerDesafios(b, '2027-01-15T13:00:00.000Z')
    expect(v.lendarios[0]).toMatchObject({ estado: 'aberto', ganhoEm: null, partes: [{ feito: 5, alvo: 10, unidade: 'dias' }, { feito: 510, alvo: 1200, unidade: 'min' }] })
    expect(v.atual!.status).toBe('oferta')
    expect(linhaDe('alvorada-2027')).toEqual({ status: 'aceito', semana: '2027-01-10', vaga: 'lendario', aceitoEm: '2027-01-10', terminaEm: '2027-01-23' })
    await expect(recusarDesafio(b, 'lendario:alvorada-2027', '2027-01-15T13:00:00.000Z')).rejects.toThrow('não está mais em aberto')
    await lerDesafios(b, '2027-01-24T13:00:00.000Z')
    expect(linhaDe('alvorada-2027')).toMatchObject({ status: 'falhou' })
  })

  it('sem o primeiro acesso concluído não há linha', async () => {
    await salvarConfig(b, { onboardingConcluido: false })
    const v = await lerDesafios(b, '2027-01-15T13:00:00.000Z')
    expect(v.lendarios[0]!.estado).toBe('aberto')
    expect(linhas()).toEqual([])
  })

  it('estados por data', async () => {
    const v = await lerDesafios(b, '2027-02-07T13:00:00.000Z')
    expect(v.lendarios.map((l) => l.estado)).toEqual(['encerrado', 'aberto', 'por_abrir', 'por_abrir', 'por_abrir', 'por_abrir'])
    expect((await lerDesafios(b, AGORA)).lendarios.map((l) => l.estado)).toEqual(Array(6).fill('por_abrir'))
  })

  it('Última guarda pede um simulado com data e lançamento dentro do prazo', async () => {
    estudar({ dias: 10, min: 30, desde: '2027-12-20' })
    const simulado = (id: string, data: string, criado: string) => void b.raw.prepare('insert into simulados (id, titulo, data, created_at) values (?, ?, ?, ?)').run(id, 's', data, criado)
    simulado('fora', '2027-12-19', '2027-12-30T13:00:00.000Z')
    simulado('tarde', '2027-12-28', '2028-01-02T13:00:00.000Z')
    expect((await lerDesafios(b, '2027-12-31T13:00:00.000Z')).lendarios[5]!.estado).toBe('aberto')
    simulado('vale', '2027-12-28', '2027-12-31T14:00:00.000Z')
    expect((await lerDesafios(b, '2027-12-31T15:00:00.000Z')).lendarios[5]!.estado).toBe('ganho')
  })
})
