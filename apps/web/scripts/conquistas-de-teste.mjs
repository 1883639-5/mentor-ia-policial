// Põe na página conquistas e desafios de mentira, para a fumaça ver toda a arte (SPEC 4.15). Nada vai ao banco: recarregar desfaz.
// Roda dentro da página: não usa nada de fora.
export async function conquistasDeTeste({ novas, celebrado }) {
  const real = (await window.pf.conquistasConferir()).valor
  const niveis = [5, 4, 3, 2, 1, 0, 2, 0]
  const trilhas = real.trilhas.map((t, i) => {
    const nivel = niveis[i]
    const proximo = t.marcas[nivel] ?? null
    const valor = Math.round((t.marcas[nivel - 1] ?? 0) + ((proximo ?? t.marcas[4]) - (t.marcas[nivel - 1] ?? 0)) * 0.4)
    return { ...t, nivel, proximo, valor, falta: proximo ? proximo - valor : 0, fracao: proximo ? valor / proximo : 1 }
  })
  let avisar = novas
  window.pf.conquistasConferir = async () => {
    const valor = { ...real, trilhas, maisPerto: trilhas[1], divisas: 17, patente: { indice: 3, nome: 'Batedor', proxima: 'Rastreador', faltam: 1 }, novas: avisar }
    avisar = []
    return { ok: true, valor }
  }
  const D = [
    ['questoes', 'Acerto de contas', 45, 'questões', 2], ['atencao', 'Olho vivo', 60, 'questões', 3], ['manha', 'Plantão da manhã', 3, 'dias', 1], ['reforcos', 'Sem dever nada', 3, 'reforços', 2],
    ['semana', 'Semana cheia', 7, 'dias', 3], ['arena', 'Baralho em dia', 200, 'cards', 2], ['terreno', 'Terreno novo', 6, 'tópicos', 3]
  ]
  const visao = ([tipo, nome, alvo, unidade, dificuldade], i, status) => ({
    id: `teste-${status}-${i}`, semana: '2026-12-13', vaga: 'semana', status, trocou: false, feito: status === 'cumprido' ? alvo : 1, acerto: null, terminaEm: '2026-12-31', diasRestantes: 3,
    encerradoEm: status === 'cumprido' ? '2026-12-20T12:00:00.000Z' : null, celebrado: i > 0 || celebrado,
    desafio: { chave: tipo, tipo, nome, texto: `${alvo} ${unidade} em 7 dias`, porque: 'Desafio de teste.', dificuldade, alvo, unidade, acerto: null, formato: 'ce', hora: null, prazoDias: 7, extraMin: 0, disciplinaId: null }
  })
  // os seis lendários: o primeiro ganho, o segundo aberto, o resto por vir
  const L = [['alvorada-2027', 'Alvorada', '01-10', '01-23'], ['folia-2027', 'Plantão da folia', '02-06', '02-10'], ['tiradentes-2027', 'Tiradentes', '04-01', '04-21'], ['inverno-2027', 'Campanha de inverno', '07-01', '07-31'], ['setembro-2027', 'Sete de setembro', '09-01', '09-07'], ['guarda-2027', 'Última guarda', '12-20', '12-31']]
  const lendarios = L.map(([id, nome, inicio, fim], i) => ({
    id, nome, inicio: `2027-${inicio}`, fim: `2027-${fim}`, texto: 'Lendário de teste.', meta: '10 dias estudados e 20 horas',
    estado: ['ganho', 'aberto'][i] ?? 'por_abrir', ganhoEm: i === 0 ? '2027-01-21T12:00:00.000Z' : null,
    partes: [{ feito: i === 0 ? 10 : 4, alvo: 10, unidade: 'dias' }, { feito: i === 0 ? 1200 : 480, alvo: 1200, unidade: 'min' }]
  }))
  const novo = ['mira', 'Zerar a mira', 45, 'questões', 2]
  const lendario = visao(['lendario', 'Alvorada', 10, 'dias', 3], 1, 'cumprido')
  let cumpridos = [
    ...D.map((d, i) => visao(d, i, 'cumprido')),
    { ...visao(novo, 0, 'cumprido'), id: 'teste-cumprido-novo' },
    { ...lendario, id: 'lendario:alvorada-2027', vaga: 'lendario', desafio: { ...lendario.desafio, lendario: 'alvorada-2027' } }
  ]
  window.pf.desafiosLer = async () => ({
    ok: true,
    valor: { atual: visao(D[4], 9, 'aceito'), queda: { ...visao(['marcha', 'Marcha forçada', 840, 'min', 2], 8, 'aceito'), vaga: 'queda', feito: 510 }, lendarios, cumpridos: [...cumpridos] }
  })
  // um minuto a mais no resumo faz o app reler os desafios, como depois de um estudo
  const { briefing } = window.pf
  window.pf.briefing = async (...a) => {
    const r = await briefing(...a)
    return r.ok ? { ...r, valor: { ...r.valor, minutosHoje: r.valor.minutosHoje + 1 } } : r
  }
  window.pf.desafioCelebrar = async (id) => {
    cumpridos = cumpridos.map((c) => (c.id === id ? { ...c, celebrado: true } : c))
    return { ok: true, valor: null }
  }
}
