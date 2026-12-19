// Prévia das três direções de redesign. Dados de exemplo; nada aqui toca no app.
const NAV = [
  ['briefing', 'Briefing'], ['semana', 'Semana'], ['foco', 'Cronômetro'], ['arena', 'Arena'], ['paineis', 'Painéis'],
  ['materiais', 'Materiais'], ['historico', 'Histórico'], ['bateria', 'Registrar bateria'], ['erros', 'Caderno de erros'],
  ['simulados', 'Simulados'], ['concurso', 'Concurso'], ['edital', 'Edital'], ['config', 'Configurações'],
  ['atualizacoes', 'Atualizações'], ['ajuda', 'Ajuda']
]
const NOME = Object.fromEntries(NAV)
const CORP = {
  'pf-agente': ['PF · Agente', 'Cebraspe'], prf: ['PRF · Policial', 'Cebraspe'],
  'pcpr-delegado': ['PC-PR · Delegado', 'Múltipla escolha'], 'pmpr-cadete': ['PM-PR · Cadete', 'Múltipla escolha']
}
const DIRECOES = [['divisa', 'Divisa'], ['viatura', 'Viatura'], ['inquerito', 'Inquérito']]
const TONS = [['amarelo', 'Amarelo queimado'], ['azul', 'Azul escuro']]
const TIPO = { reforco: 'Reforço', teoria: 'Teoria', questoes: 'Questões', mapeamento: 'Mapeamento', lei: 'Lei Seca', revisao: 'Revisão' }

const hoje = [
  { t: 'reforco', s: 'Contabilidade', nivel: 'Intenso', nota: 'expira em 47 h', urg: true, min: 30 },
  { t: 'reforco', s: 'Direito Constitucional', nivel: 'Intenso', nota: 'expira em 47 h', urg: true, min: 30 },
  { t: 'questoes', s: 'Conceito de internet e intranet', nota: 'Informática', min: 45 },
  { t: 'lei', s: 'Princípios básicos', nota: 'Direito Penal', min: 30 }
]
const compromissos = [
  ['Acerto líquido de Informática em 27% ou mais', '22,2%', 'alvo 27%', 0.82],
  ['Acerto líquido de Contabilidade em 53% ou mais', '18,2%', 'alvo 53%', 0.34],
  ['18h de estudo na quinzena', '4h50', 'de 18h', 0.27],
  ['Questões em 30% do tempo de estudo', '52%', 'alvo 30%', 1]
]
const reforcos = [['Contabilidade', 'Intenso, 30 min', '47 h'], ['Direito Constitucional', 'Intenso, 30 min', '47 h'], ['Informática', 'Intenso, 30 min', '47 h']]
const indicadores = [
  ['Sequência', '2', 'dias', 'hoje já conta', 'historico'], ['Estudo hoje', '2h50', '', '3 registros', 'historico'],
  ['Nota líquida projetada', '41,5', 'de 120', 'últimos 28 dias', 'paineis'], ['Semana', '19%', '', '2h00 de 10h45', 'semana']
]
const semana = [
  ['Seg', 14, '2h15', [['mapeamento', 'Informática', 45, 1], ['teoria', 'Português', 45, 1]]],
  ['Ter', 15, '2h15', [['lei', 'Direito Administrativo', 30, 1]]],
  ['Qua', 16, '2h15', []],
  ['Qui', 17, '2h15', [['questoes', 'Raciocínio Lógico', 60, 0]]],
  ['Sex', 18, '2h15', [['reforco', 'Contabilidade', 30, 0], ['reforco', 'Direito Constitucional', 30, 0], ['questoes', 'Informática', 45, 0], ['lei', 'Direito Penal', 30, 0]]],
  ['Sáb', 19, '4h15', [['reforco', 'Informática', 30, 0], ['teoria', 'Estatística', 75, 0], ['questoes', 'Estatística', 45, 0], ['revisao', 'Português', 60, 0]]],
  ['Dom', 20, '2h45', [['mapeamento', 'Direito Penal', 60, 0], ['questoes', 'Direito Penal', 60, 0]]]
]
const disciplinas = [
  ['Português', 'I', 48, 62], ['Direito Administrativo', 'I', 37, 30], ['Direito Constitucional', 'I', 23, 26], ['Direito Penal e Processual Penal', 'I', 25, 32],
  ['Legislação Especial', 'I', 40, 20], ['Raciocínio Lógico', 'I', 62, 24], ['Estatística', 'I', 67, 18], ['Informática', 'II', 22, 54], ['Contabilidade', 'III', 18, 44]
]
const REGUA = 60

// ---------- estado ----------
const h = location.hash.slice(1).split('/')
const E = {
  d: DIRECOES.some((x) => x[0] === h[0]) ? h[0] : 'divisa',
  tema: h[1] === 'claro' ? 'claro' : 'escuro',
  tela: NOME[h[2]] ? h[2] : 'briefing',
  corp: CORP[h[3]] ? h[3] : 'pf-agente',
  tom: TONS.some((x) => x[0] === h[4]) ? h[4] : 'amarelo',
  feitos: new Set(), recem: -1, seg: 0, rodando: false, aberta: false, mais: false, menuCorp: false, ordem: 'edital'
}
const $ = (s) => document.querySelector(s)
const ic = (n, t = 18) => `<svg class="ic" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n] || ''}</svg>`
const coruja = `<svg class="ic" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4l3 3h8l3-3v9a7 7 0 0 1-14 0z"/><circle cx="9" cy="11" r="1.6"/><circle cx="15" cy="11" r="1.6"/><path d="M11 15l1 1 1-1"/></svg>`
const marca = `<svg class="marca" width="34" height="34" viewBox="0 0 512 512" aria-hidden="true"><path d="M130 96 H256 A160 160 0 0 1 256 416 H130 Z" fill="none" stroke="currentColor" stroke-width="40" stroke-linejoin="miter"/><path d="M196 262 L246 310 L336 204" fill="none" stroke="currentColor" stroke-width="40"/></svg>`
const brasao = (c = E.corp, t = 40) => `<img src="brasoes/${c}.png" alt="" height="${t}">`
const relogio = () => [E.seg / 3600, (E.seg / 60) % 60, E.seg % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':')
const dur = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`)
const proximo = () => hoje.findIndex((_, i) => !E.feitos.has(i))

// ---------- peças comuns ----------
const navBtn = (id, txt = true) => `<button class="nav-i" data-ir="${id}" ${E.tela === id ? 'aria-current="page"' : ''} ${txt ? '' : `aria-label="${NOME[id]}"`}>${ic(id, 20)}<span class="nav-t">${NOME[id]}</span></button>`
const corpBtn = () => `<div class="corp"><button class="corp-b" data-acao="corp" aria-expanded="${E.menuCorp}" aria-label="Trocar de concurso. Atual: ${CORP[E.corp][0]}">${brasao()}<span class="corp-t"><b>${CORP[E.corp][0]}</b><small>${CORP[E.corp][1]}</small></span>${ic('baixo', 16)}</button>
  ${E.menuCorp ? `<div class="menu corp-m">${Object.entries(CORP).map(([k, v]) => `<button data-corp="${k}" ${k === E.corp ? 'aria-current="true"' : ''}>${brasao(k, 34)}<span><b>${v[0]}</b><small>${v[1]}</small></span>${k === E.corp ? ic('check', 16) : ''}</button>`).join('')}</div>` : ''}</div>`
const temaBtn = () => `<button class="so-ic" data-acao="tema" aria-label="Mudar para tema ${E.tema === 'escuro' ? 'claro' : 'escuro'}">${ic(E.tema === 'escuro' ? 'sol' : 'lua', 19)}</button>`
const tempo = () => `<div class="tempo" role="group" aria-label="Cronômetro"><button class="so-ic" data-acao="iniciar" aria-label="${E.rodando ? 'Pausar' : 'Iniciar'} cronômetro">${ic(E.rodando ? 'pause' : 'play', 18)}</button><output data-relogio>${relogio()}</output></div>`
const missao = () => `<button class="bt bt-p" data-acao="iniciar">${ic(E.rodando ? 'pause' : 'play', 16)}${E.rodando ? 'Pausar missão' : 'Iniciar missão'}<kbd>Enter</kbd></button>`
const concluir = (i, rotulo) => {
  const f = E.feitos.has(i)
  return `<button class="feito ${f ? 'on' : ''}" data-feito="${i}" aria-pressed="${f}" aria-label="${f ? 'Desfazer' : 'Marcar como feito'}: ${hoje[i].s}">${ic(f ? 'desfazer' : 'check', 17)}${rotulo ? `<span>${f ? 'Desfazer' : 'Feito'}</span>` : ''}</button>`
}
const tipo = (t, extra = '') => `<span class="tipo ${t === 'reforco' ? 'tipo-r' : ''}">${ic(t, 15)}${TIPO[t]}${extra ? ` ${extra.toLowerCase()}` : ''}</span>`
const barra = (p, cls = '') => `<span class="barra ${cls}" aria-hidden="true"><i style="--p:${p}"></i></span>`
const recado = () => `<section class="recado" aria-label="Recado do Inspetor Coruja"><span class="recado-i">${coruja}</span><p><b>Inspetor Coruja:</b> Modo Atraso ligado: faltam 8h45 desta semana e você tem 6h25 até domingo.</p>${E.tela === 'semana' ? '' : '<button class="lk" data-ir="semana">Ver a semana</button>'}</section>`
const listaComp = () => `<ul class="comp">${compromissos.map(([t, r, a, p]) => `<li><span class="comp-t">${t}</span><span class="comp-n"><b>${r}</b> ${a}</span>${barra(p, p >= 1 ? 'ok' : '')}</li>`).join('')}</ul>`
const listaRef = () => `<ul class="ref">${reforcos.map(([d, n, p]) => `<li><span><b>${d}</b><small>${n}</small></span><span class="prazo">${p}</span></li>`).join('')}</ul>`
const arena = () => `<div class="arena"><p><b class="n">12</b> cards vencem hoje</p>${barra(0.4)}<small>8 de 20 min hoje</small><button class="bt" data-nada="arena">Revisar agora</button></div>`
const tabs = (l, sel) => `<div class="abas" role="tablist">${l.map((x) => `<button role="tab" aria-selected="${x === sel}" ${x === sel ? '' : 'data-nada="paineis"'}>${x}</button>`).join('')}</div>`
const linhasDisc = () => {
  const l = E.ordem === 'pior' ? [...disciplinas].sort((a, b) => a[2] - b[2]) : disciplinas
  return `<div class="disc" style="--regua:${REGUA}%"><div class="disc-h"><span>Disciplina</span><span>Acerto líquido</span><span></span><span>Situação</span><span>Questões</span></div>${l.map(([n, b, p, q], i) => {
    const ok = p >= REGUA
    return `<div class="disc-l ${ok ? '' : 'ab'}" style="--i:${i}"><span class="disc-n"><b>${n}</b><small>Bloco ${b}</small></span><span class="medidor" aria-hidden="true"><i style="--p:${p / 100}"></i></span><b class="n">${p}%</b><span class="sit">${ok ? 'Na régua' : `Faltam ${REGUA - p} pontos`}</span><span class="n mu">${q}</span></div>`
  }).join('')}</div>`
}
const ordemBtn = () => `<button class="bt" data-acao="ordem">${E.ordem === 'pior' ? 'Ordem do edital' : 'Pior primeiro'}</button>`
const totalSemana = `<b>2h00</b> de 10h45 feitas`
const blocoSem = ([t, s, m, f]) => `<button class="bs ${t === 'reforco' ? 'bs-r' : ''} ${f ? 'bs-f' : ''}" style="--m:${m}" data-bloco="${s}">${tipo(t)}<b>${s}</b><small>${dur(m)}${f ? ', feito' : ''}</small></button>`
const ABAS = ['Benchmark', 'Desempenho', 'Padrão de Erros', 'Jornada', 'Favoritas', 'Avaliações']

// ---------- 1. Divisa ----------
function divisas() {
  const n = hoje.length
  return `<svg class="divisas" viewBox="0 0 260 236" role="img" aria-label="${E.feitos.size} de ${n} blocos feitos">${hoje.map((_, i) => {
    const y = 126 - i * 40
    const pts = `4,${y + 76} 130,${y + 6} 256,${y + 76} 256,${y + 104} 130,${y + 34} 4,${y + 104}`
    const on = i < E.feitos.size
    return `<polygon class="dv-f" points="${pts}"/><polygon class="dv-c ${on ? 'on' : ''}" points="${pts}"/>`
  }).join('')}</svg>`
}
const DIVISA = {
  casca: (c) => `<div class="casca ${E.aberta ? 'aberta' : ''}"><nav class="lado" aria-label="Navegação principal"><div class="lado-m">${marca}<span class="nav-t">DelogoCon</span></div><div class="lado-l">${NAV.map((n) => navBtn(n[0])).join('')}</div></nav>
    <header class="topo"><button class="so-ic" data-acao="lado" aria-label="${E.aberta ? 'Recolher' : 'Expandir'} menu" aria-expanded="${E.aberta}">${ic('menu', 20)}</button>${corpBtn()}<span class="esp"></span>${tempo()}<button class="so-ic" data-nada="busca" aria-label="Buscar">${ic('busca', 19)}</button>${temaBtn()}</header><main class="an-tela">${c}</main></div>`,
  briefing: () => `<div class="cab"><div><h1>Ordem do dia</h1><p class="sub">Sexta, 18 de dezembro de 2026</p></div>${missao()}</div>${recado()}
    <section class="painel dia"><div class="dia-l"><div class="tit"><h2>Blocos de hoje</h2><button class="lk" data-ir="semana">Ver a semana</button></div><ol>${hoje.map((b, i) => `<li class="${E.feitos.has(i) ? 'f' : ''}"><span class="li-i ${b.t === 'reforco' ? 'r' : ''}">${ic(b.t, 22)}</span><span class="li-t"><b>${b.s}</b><small>${TIPO[b.t]}${b.nivel ? ` ${b.nivel.toLowerCase()}` : ''}, <em class="${b.urg ? 'urg' : ''}">${b.nota}</em></small></span><span class="n">${b.min} min</span>${concluir(i)}</li>`).join('')}</ol></div>
    <div class="dia-d">${divisas()}<p><b class="n">${E.feitos.size}</b> de ${hoje.length} blocos feitos</p></div></section>
    <section class="painel"><div class="tit"><h2>Panorama</h2></div><div class="pan">${indicadores.map(([r, v, u, n, ir]) => `<button ${ir === 'historico' ? 'data-nada' : 'data-ir'}="${ir}"><span class="pan-r">${r}${ic('seta', 16)}</span><span class="pan-v"><b>${v}</b> ${u}</span><small>${n}</small></button>`).join('')}</div></section>
    <div class="duas"><section class="painel"><div class="tit"><h2>Compromissos</h2><span class="mu">dia 5 de 14</span></div>${listaComp()}</section><section class="painel"><div class="tit"><h2>Reforços a vencer</h2></div>${listaRef()}</section><section class="painel"><div class="tit"><h2>Arena</h2></div>${arena()}</section></div>`,
  semana: () => `<div class="cab"><div><h1>Semana</h1><p class="sub">14 a 20 de dezembro, ${totalSemana}</p></div><button class="bt" data-nada="semana">Novo planejamento</button></div>${recado()}<section class="cal">${semana.map(([d, n, m, b]) => `<div class="cal-d ${n === 18 ? 'hj' : ''}"><div class="cal-h"><span>${d}</span><b class="n">${n}</b></div><small class="mu">meta ${m}</small>${b.map(blocoSem).join('') || '<p class="vz">Sem blocos</p>'}</div>`).join('')}</section>`,
  paineis: () => `<div class="cab"><div><h1>Desempenho</h1><p class="sub">Acerto líquido nos últimos 28 dias, régua em ${REGUA}%</p></div>${ordemBtn()}</div>${tabs(ABAS, 'Desempenho')}<section class="painel">${linhasDisc()}</section>`
}

// ---------- 2. Viatura ----------
const faixas = `<svg class="faixas" viewBox="0 0 520 300" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><polygon class="fx1" points="190,0 330,0 180,300 40,300"/><polygon class="fx2" points="350,0 386,0 236,300 200,300"/><polygon class="fx3" points="406,0 418,0 268,300 256,300"/></svg>`
const bandaVtr = (titulo, sub, acao, baixo = '') => `<section class="banda ${E.rodando ? 'rod' : ''}">${faixas}<div class="banda-c"><div><h1>${titulo}</h1><p class="sub">${sub}</p></div>${acao}</div>${baixo}</section>`
const VIATURA = {
  casca: (c) => `<div class="casca"><header class="topo"><span class="nome">${marca}DelogoCon</span>${corpBtn()}<nav aria-label="Navegação principal">${NAV.slice(0, 7).map((n) => navBtn(n[0])).join('')}<div class="mais"><button class="nav-i" data-acao="mais" aria-expanded="${E.mais}"><span>Mais</span>${ic('baixo', 15)}</button>${E.mais ? `<div class="menu">${NAV.slice(7).map((n) => navBtn(n[0])).join('')}</div>` : ''}</div></nav><span class="esp"></span><button class="so-ic" data-nada="busca" aria-label="Buscar">${ic('busca', 19)}</button>${temaBtn()}</header><main class="an-tela">${c}</main></div>`,
  briefing: () => {
    const p = proximo(); const b = hoje[p]
    return `${bandaVtr('Ordem do dia', 'Sexta, 18 de dezembro de 2026', '', `<div class="agora"><div class="agora-t">${b ? `<span class="agora-r">${E.rodando ? 'Em andamento' : 'Próximo bloco'}</span><strong>${b.s}</strong><span>${TIPO[b.t]}${b.nivel ? ` ${b.nivel.toLowerCase()}` : ''}, ${b.min} min, ${b.nota}</span>` : '<span class="agora-r">Blocos de hoje</span><strong>Todos feitos</strong><span>Use o tempo livre num aprofundamento.</span>'}</div><div class="agora-a"><output data-relogio>${relogio()}</output>${missao()}</div></div>`)}
    <section class="rota-s"><div class="tit"><h2>Blocos de hoje</h2><span class="mu">${E.feitos.size} de ${hoje.length} feitos</span></div><ol class="rota">${hoje.map((b, i) => `<li class="${E.feitos.has(i) ? 'f' : ''} ${i === p ? 'prox' : ''}" style="--m:${b.min}"><span class="via"></span>${tipo(b.t, b.nivel)}<b>${b.s}</b><small class="${b.urg ? 'urg' : ''}">${b.nota}</small><div class="rota-p"><span class="n">${b.min} min</span>${concluir(i, true)}</div></li>`).join('')}</ol></section>${recado()}
    <section class="placa">${indicadores.map(([r, v, u, n]) => `<div><span>${r}</span><b>${v}</b><small>${u ? `${u}, ` : ''}${n}</small></div>`).join('')}</section>
    <div class="tres"><section><div class="tit"><h2>Compromissos</h2><span class="mu">dia 5 de 14</span></div>${listaComp()}</section><section><div class="tit"><h2>Reforços a vencer</h2></div>${listaRef()}</section><section><div class="tit"><h2>Arena</h2></div>${arena()}</section></div>`
  },
  semana: () => `${bandaVtr('Semana', `14 a 20 de dezembro, ${totalSemana}`, '<button class="bt bt-b" data-nada="semana">Novo planejamento</button>')}<section class="escala">${semana.map(([d, n, m, b]) => `<div class="esc-l ${n === 18 ? 'hj' : ''}"><div class="esc-d"><b>${d}</b><span class="n">${n}</span><small>meta ${m}</small></div><div class="esc-b">${b.map(blocoSem).join('') || '<p class="vz">Sem blocos</p>'}</div></div>`).join('')}</section>${recado()}`,
  paineis: () => `${bandaVtr('Desempenho', `Acerto líquido nos últimos 28 dias, régua em ${REGUA}%`, ordemBtn().replace('class="bt"', 'class="bt bt-b"'))}${tabs(ABAS, 'Desempenho')}<section>${linhasDisc()}</section>`
}

// ---------- 3. Inquérito ----------
const GRUPOS = [['Rotina', ['briefing', 'semana', 'foco', 'arena']], ['Registros', ['bateria', 'simulados', 'erros', 'historico']], ['Análise', ['paineis']], ['Concurso', ['concurso', 'edital', 'materiais']], ['Sistema', ['config', 'atualizacoes', 'ajuda']]]
const campos = (l) => `<dl class="campos">${l.map(([r, v]) => `<div><dt>${r}</dt><dd>${v}</dd></div>`).join('')}</dl>`
const INQUERITO = {
  casca: (c) => `<div class="casca"><nav class="indice" aria-label="Navegação principal"><div class="ind-m">${marca}<b>DelogoCon</b></div>${GRUPOS.map(([g, l]) => `<div class="ind-g"><span>${g}</span>${l.map((id) => navBtn(id)).join('')}</div>`).join('')}</nav><div class="mesa"><div class="orelhas">${corpBtn()}<span class="esp"></span>${tempo()}<button class="so-ic" data-nada="busca" aria-label="Buscar">${ic('busca', 19)}</button>${temaBtn()}</div><main class="folha an-tela">${c}</main></div></div>`,
  briefing: () => `<div class="cab"><h1>Ordem do dia</h1>${missao()}</div>${campos([['Data', 'Sexta, 18/12/2026'], ...indicadores.map(([r, v, u, n]) => [r, `<b>${v}</b> ${u}<small>${n}</small>`])])}${recado()}
    <section class="sec"><div class="tit"><h2>Blocos de hoje</h2><span class="mu">${E.feitos.size} de ${hoje.length} feitos</span></div><table class="autos"><thead><tr><th>Ordem</th><th>Tipo</th><th>Matéria</th><th>Tempo</th><th>Situação</th></tr></thead><tbody>${hoje.map((b, i) => `<tr class="${E.feitos.has(i) ? 'f' : ''}"><td class="n">${i + 1}º</td><td>${tipo(b.t, b.nivel)}</td><td><b>${b.s}</b><small class="${b.urg ? 'urg' : ''}">${b.nota}</small></td><td class="n">${b.min} min</td><td class="sit-c">${E.feitos.has(i) ? `<span class="carimbo ${E.recem === i ? 'bate' : ''}">Feito</span>` : ''}${concluir(i, !E.feitos.has(i))}</td></tr>`).join('')}</tbody></table></section>
    <div class="cols"><section><div class="tit"><h2>Compromissos</h2><span class="mu">dia 5 de 14</span></div>${listaComp()}</section><section><div class="tit"><h2>Reforços a vencer</h2></div>${listaRef()}</section><section><div class="tit"><h2>Arena</h2></div>${arena()}</section></div>`,
  semana: () => `<div class="cab"><h1>Semana</h1><button class="bt" data-nada="semana">Novo planejamento</button></div>${campos([['Período', '14 a 20/12/2026'], ['Feito', totalSemana], ['Situação', 'Modo Atraso ligado']])}<section class="cal">${semana.map(([d, n, m, b]) => `<div class="cal-d ${n === 18 ? 'hj' : ''}"><div class="cal-h"><span>${d}</span><b class="n">${n}</b></div><small class="mu">meta ${m}</small>${b.map(blocoSem).join('') || '<p class="vz">Sem blocos</p>'}</div>`).join('')}</section>`,
  paineis: () => `<div class="cab"><h1>Desempenho</h1>${ordemBtn()}</div>${tabs(ABAS, 'Desempenho')}${campos([['Período', 'Últimos 28 dias'], ['Régua', `${REGUA}% de acerto líquido`], ['Na régua', '2 de 9 disciplinas']])}<section class="sec">${linhasDisc()}</section>`
}
const D = { divisa: DIVISA, viatura: VIATURA, inquerito: INQUERITO }

// ---------- desenho ----------
function controle() {
  $('#controle').innerHTML = `<span class="ct-r">${E.d === 'divisa' ? 'Divisa' : 'Prévia'}</span><div class="ct-g">${E.d === 'divisa' ? TONS.map(([k, n]) => `<button data-tom="${k}" aria-pressed="${E.tom === k}">${n}</button>`).join('') : DIRECOES.map(([k, n]) => `<button data-d="${k}" aria-pressed="${E.d === k}">${n}</button>`).join('')}</div><div class="ct-g">${['escuro', 'claro'].map((t) => `<button data-tema="${t}" aria-pressed="${E.tema === t}">${t === 'escuro' ? 'Escuro' : 'Claro'}</button>`).join('')}</div>`
}
let antes = ''
function desenhar() {
  if (!D[E.d][E.tela]) E.tela = 'briefing'
  const r = document.documentElement
  Object.assign(r.dataset, { d: E.d, tema: E.tema, corp: E.corp, tela: E.tela, tom: E.tom })
  const foco = document.activeElement?.closest('#app button')
  const chave = foco && ['ir', 'acao', 'feito', 'corp', 'tom', 'tema', 'v'].map((k) => foco.dataset[k] && `[data-${k}="${foco.dataset[k]}"]`).find(Boolean)
  $('#app').innerHTML = D[E.d].casca(D[E.d][E.tela]())
  const agora = E.d + E.tela + E.tema + E.tom
  if (antes === agora) $('#app').classList.add('parado')
  else { $('#app').classList.remove('parado'); if (antes) scrollTo(0, 0) }
  antes = agora
  if (chave) $(`#app ${chave}`)?.focus({ preventScroll: true })
  controle()
  history.replaceState(null, '', `#${E.d}/${E.tema}/${E.tela}/${E.corp}/${E.tom}`)
}
let sumir
function avisar(t) {
  $('#avisos').innerHTML = `<p>${t}</p>`
  clearTimeout(sumir)
  sumir = setTimeout(() => ($('#avisos').innerHTML = ''), 3200)
}
function iniciar() {
  E.rodando = !E.rodando
  desenhar()
  avisar(E.rodando ? 'Cronômetro iniciado.' : `Cronômetro pausado em ${relogio()}.`)
}
setInterval(() => {
  if (!E.rodando) return
  E.seg++
  document.querySelectorAll('[data-relogio]').forEach((o) => (o.textContent = relogio()))
}, 1000)

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button')
  if (!b) {
    if ((E.mais || E.menuCorp) && !ev.target.closest('.menu')) { E.mais = E.menuCorp = false; desenhar() }
    return
  }
  const s = b.dataset
  if (s.acao !== 'mais') E.mais = false
  if (s.acao !== 'corp') E.menuCorp = false
  if (s.ir) {
    if (D[E.d][s.ir]) E.tela = s.ir
    else avisar(`${NOME[s.ir]} não faz parte desta prévia. Veja Briefing, Semana e Painéis.`)
  } else if (s.d) E.d = s.d
  else if (s.x) ACOES[s.x](s.v)
  else if (s.tom) E.tom = s.tom
  else if (s.tema) E.tema = s.tema
  else if (s.corp) E.corp = s.corp
  else if (s.feito) {
    const i = +s.feito
    E.recem = E.feitos.has(i) ? -1 : i
    E.feitos.has(i) ? E.feitos.delete(i) : E.feitos.add(i)
    avisar(E.recem === i ? `${hoje[i].s}: bloco feito.` : `${hoje[i].s}: voltou para a lista.`)
  } else if (s.acao === 'iniciar') return iniciar()
  else if (s.acao === 'tema') E.tema = E.tema === 'escuro' ? 'claro' : 'escuro'
  else if (s.acao === 'lado') E.aberta = !E.aberta
  else if (s.acao === 'mais') E.mais = !E.mais
  else if (s.acao === 'corp') E.menuCorp = !E.menuCorp
  else if (s.acao === 'ordem') E.ordem = E.ordem === 'pior' ? 'edital' : 'pior'
  else if (s.bloco) avisar(`${s.bloco}: no app, abre o painel do bloco.`)
  else avisar('Esta ação não faz parte da prévia.')
  desenhar()
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target === document.body && E.tela === 'briefing') iniciar()
  if (e.key === 'Escape' && (E.mais || E.menuCorp)) { E.mais = E.menuCorp = false; desenhar() }
})
