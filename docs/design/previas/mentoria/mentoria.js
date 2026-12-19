// Prévia: mentor com três níveis, conquistas, desafios, perfil, Briefing com divisas e ícone.
const num = (n) => n.toLocaleString('pt-BR')
const nivelT = (t) => t.m.filter((x) => t.v >= x).length
const patente = () => {
  const d = TRILHAS.reduce((s, t) => s + nivelT(t), 0)
  const i = PATENTES.findLastIndex((p) => d >= p[1])
  return { n: PATENTES[i][0], i, d, prox: PATENTES[i + 1] }
}
const falta = (t) => { const k = nivelT(t); return k === 5 ? null : { alvo: t.m[k], resta: t.m[k] - t.v, p: t.v / t.m[k] } }
const maisPerto = () => TRILHAS.filter(falta).sort((a, b) => falta(b).p - falta(a).p)[0]

// ---------- estado ----------
const guarda = (() => { try { return JSON.parse(localStorage.getItem('previa-mentoria')) || {} } catch { return {} } })()
const h = location.hash.slice(1).split('/')
const E = {
  tela: TELAS.some((t) => t[0] === h[0]) ? h[0] : 'briefing', nivel: NIVEL[h[1]] ? h[1] : 'medio', tom: h[2] === 'azul' ? 'azul' : 'amarelo', tema: h[3] === 'claro' ? 'claro' : 'escuro',
  feitos: new Set(), novo: -1, aberta: innerWidth > 760, filtro: 'todas', des: { i: 0, st: 'oferta', trocas: 1 }, av: AVATAR[guarda.av] ? guarda.av : 'onca', nome: guarda.nome || '', edita: false, sel: null, premio: null
}
const $ = (s) => document.querySelector(s)
const ic = (n, t = 18) => `<svg class="ic" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n] || ''}</svg>`
const marca = `<svg class="marca" width="34" height="34" viewBox="0 0 512 512" aria-hidden="true"><path d="M130 96 H256 A160 160 0 0 1 256 416 H130 Z" fill="none" stroke="currentColor" stroke-width="40"/><path d="M196 262 L246 310 L336 204" fill="none" stroke="currentColor" stroke-width="40"/></svg>`
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const N = () => NIVEL[E.nivel]
const I = () => IDX[E.nivel]
const nomeDele = () => esc(E.nome || 'Seu nome')
const dur = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`)
const barra = (p, cls = '') => `<span class="barra ${cls}" aria-hidden="true"><i style="--p:${Math.min(1, p)}"></i></span>`
const fala = (k) => {
  const [ex, t] = FALA[k]
  return `<section class="fala ${ex === 'bravo' || ex === 'cobrando' ? 'cobra' : ''}" aria-label="Recado do Inspetor Coruja"><span class="quadro">${mentor(N().esp, ex)}</span><div><b>Inspetor Coruja</b><p>${t[I()]}</p></div></section>`
}

// ---------- peças ----------
function divisas() {
  const n = hoje.length, alt = 76 + n * 40
  return `<svg class="divisas" viewBox="0 0 260 ${alt}" role="img" aria-label="${E.feitos.size} de ${n} blocos feitos">${hoje.map((_, i) => {
    const y = alt - 110 - i * 40
    const p = `4,${y + 76} 130,${y + 6} 256,${y + 76} 256,${y + 104} 130,${y + 34} 4,${y + 104}`
    return `<polygon class="dv-f" points="${p}"/><polygon class="dv-c ${i < E.feitos.size ? 'on' : ''} ${i === E.novo ? 'nova' : ''}" points="${p}"/>`
  }).join('')}</svg>`
}

const ACOES_DESAFIO = {
  oferta: () => `<div class="acoes"><button class="bt bt-p" data-acao="aceitar">Aceitar desafio</button>${E.des.trocas ? `<button class="bt" data-acao="trocar">${ic('trocar', 16)}Trocar</button>` : '<span class="mu">A troca desta semana já foi usada.</span>'}<button class="lk" data-acao="recusar">Agora não</button></div>`,
  aceito: (d, k) => {
    const alvo = parseInt(d.sel[k]), feito = d.id === 'manha' ? 1 : 12
    return `<div class="and"><div class="tit"><span><b>${feito}</b> de ${alvo} ${d.id === 'manha' ? 'dias' : 'questões'}</span><span class="mu">termina em ${d.prazo[k] - 1} dias</span></div>${barra(feito / alvo, 'ok')}<button class="lk" data-acao="cumprir">Simular desafio cumprido</button></div>`
  },
  feito: () => '<p class="mu">O brasão está no seu perfil. O próximo desafio sai na segunda-feira.</p>',
  recusado: () => '<p class="mu">Semana sem desafio. Recusar não tira pontos nem divisas.</p>'
}
const cartaDesafio = () => {
  const d = DESAFIOS[E.des.i], k = I(), s = E.des.st
  const ex = { oferta: 'neutro', aceito: 'cobrando', feito: 'satisfeito', recusado: 'neutro' }[s]
  const corpo = s === 'recusado' ? '' : `<h2>${d.n}</h2><p class="des-t">${d.t[k]}.</p>${s === 'feito' ? '' : `<p class="mu">${d.porque} ${d.extra[k]}.</p>`}`
  const brasao = s === 'recusado' ? '' : `${remendo(d.ic, d.tec, d.sel[k], d.n)}<small>${s === 'feito' ? 'Conquistado hoje' : 'Brasão deste desafio'}</small>`
  return `<section class="painel desafio" aria-label="Desafio do Coruja"><div class="des-m">${mentor(N().esp, ex, 'corpo')}</div><div class="des-c"><p class="des-f">${FRASE_DESAFIO[s][k]}</p>${corpo}${ACOES_DESAFIO[s](d, k)}</div><div class="des-b ${s === 'feito' ? '' : 'vazio'}">${brasao}</div></section>`
}
const tabs = (sel) => `<div class="abas" role="tablist">${[['conquistas', 'Insígnias'], ['desafios', 'Desafios']].map(([i, t]) => `<button role="tab" aria-selected="${i === sel}" data-ir="${i}">${t}</button>`).join('')}</div>`
const faixaPatente = () => {
  const p = patente(), de = PATENTES[p.i][1], ate = p.prox ? p.prox[1] : 40
  const resta = p.prox ? p.prox[1] - p.d : 0
  return `<div class="pat"><div class="pat-n"><small>Patente</small><strong>${p.n}</strong></div><div><div class="tit"><span><b class="n">${p.d}</b> de 40 divisas</span>${resta ? `<span class="mu">${resta === 1 ? 'Falta 1' : `Faltam ${resta}`} para ${p.prox[0]}</span>` : ''}</div>
    <ol class="escada" aria-label="Escada de patentes">${PATENTES.map(([n], i) => `<li class="${i < p.i ? 'ja' : i === p.i ? 'eu' : ''}" ${i === p.i ? 'aria-current="step"' : ''}><i style="--p:${i < p.i ? 1 : i === p.i ? Math.max(0.12, (p.d - de) / (ate - de)) : 0}"></i><span>${n}</span></li>`).join('')}</ol></div></div>`
}

// ---------- telas ----------
const linhaBloco = (b, i) => {
  const f = E.feitos.has(i)
  return `<li class="${f ? 'f' : ''}"><span class="li-i ${b.t === 'reforco' ? 'r' : ''}">${ic(b.t, 22)}</span><span class="li-t"><b>${b.s}</b><small>${TIPO[b.t]}${b.nivel ? ` ${b.nivel}` : ''}, <em class="${b.urg && !f ? 'urg' : ''}">${f && b.urg ? 'feito no prazo' : b.nota}</em></small></span><span class="n">${b.min} min</span><button class="feito ${f ? 'on' : ''}" data-feito="${i}" aria-pressed="${f}" aria-label="${f ? 'Desfazer' : 'Marcar como feito'}: ${b.s}">${ic(f ? 'desfazer' : 'check', 17)}</button></li>`
}
const TELA = {
  briefing: () => {
    const n = E.feitos.size
    const pan = [['Sequência', '11', 'dias', 'hoje já conta'], ['Estudo hoje', dur([...E.feitos].reduce((s, i) => s + hoje[i].min, 0)), '', n === 1 ? '1 registro' : `${n} registros`], ['Nota líquida projetada', '41,5', 'de 120', 'últimos 28 dias'], ['Semana', '58%', '', `14h30 de 25h${N().extra ? `, e até ${dur(N().extra)} do mentor` : ''}`]]
    return `<div class="cab"><div><h1>Ordem do dia</h1><p class="sub">Sábado, 19 de dezembro de 2026</p></div><button class="bt bt-p" data-nada="O cronômetro não faz parte desta prévia.">${ic('play', 16)}Iniciar missão<kbd>Enter</kbd></button></div>
    ${fala(n === hoje.length ? 'fim' : n ? 'meio' : 'manha')}
    <section class="painel dia"><div class="dia-l"><div class="tit"><h2>Blocos de hoje</h2><button class="lk" data-nada="A Semana não faz parte desta prévia.">Ver a semana</button></div><ol>${hoje.map(linhaBloco).join('')}</ol></div>
    <div class="dia-d">${divisas()}<p><b class="n">${n}</b> de ${hoje.length} blocos feitos</p></div></section>
    ${cartaDesafio()}
    <section class="painel"><div class="tit"><h2>Panorama</h2></div><div class="pan">${pan.map(([r, v, u, t]) => `<button data-nada="No app, abre a tela correspondente."><span class="pan-r">${r}${ic('seta', 16)}</span><span class="pan-v"><b>${v}</b> ${u}</span><small>${t}</small></button>`).join('')}</div></section>
    <div class="duas"><section class="painel"><div class="tit"><h2>Compromissos</h2><span class="mu">dia 6 de 14</span></div><ul class="comp">${[['Acerto líquido de Contabilidade em 53% ou mais', '18,2%', 'alvo 53%', 0.34], ['18h de estudo na quinzena', '14h30', 'de 18h', 0.8]].map(([t, r, a, p]) => `<li><span>${t}</span><span class="comp-n"><b>${r}</b> ${a}</span>${barra(p)}</li>`).join('')}</ul></section>
    <section class="painel"><div class="tit"><h2>Reforços a vencer</h2></div><ul class="ref"><li><span><b>Contabilidade</b><small>Intenso, 30 min</small></span><span class="prazo">47 h</span></li></ul></section>
    <section class="painel"><div class="tit"><h2>Arena</h2></div><div class="arena"><p><b class="n">20</b> cards vencem hoje</p>${barra(0)}<button class="bt" data-nada="A Arena não faz parte desta prévia.">Revisar agora</button></div></section></div>`
  },
  conquistas: () => {
    const mp = maisPerto(), f = falta(mp), s = TRILHAS.find((t) => t.id === E.sel)
    const lista = TRILHAS.filter((t) => E.filtro === 'todas' || (E.filtro === 'ganhas') === nivelT(t) > 0)
    const item = (t) => {
      const k = nivelT(t), q = falta(t)
      return `<li><button data-sel="${t.id}" aria-expanded="${E.sel === t.id}" class="${E.sel === t.id ? 'sel' : ''}">${insignia(t.ic, k, false, t.n)}<b>${t.n}</b><small>${k ? `Nível ${k} de 5` : 'Ainda bloqueada'}</small><span class="g-p">${barra(q ? q.p : 1, k ? 'ok' : '')}<small class="n">${num(t.v)} de ${num(q ? q.alvo : t.m[4])} ${t.u}</small></span></button></li>`
    }
    const niveis = s ? `<div class="niveis"><div class="tit"><h2>${s.n}: os cinco níveis</h2><button class="so-ic" data-sel="${s.id}" aria-label="Fechar">${ic('x')}</button></div><ol>${s.m.map((m, i) => `<li class="${s.v >= m ? '' : 'nao'}">${insignia(s.ic, i + 1, false, s.n)}<b class="n">${num(m)}</b><small>${s.u}</small></li>`).join('')}</ol></div>` : ''
    return `<div class="cab"><div><h1>Conquistas</h1><p class="sub">Somam o estudo de todos os seus concursos</p></div></div>${tabs('conquistas')}
    <section class="painel">${faixaPatente()}</section>
    <section class="perto">${insignia(mp.ic, nivelT(mp), false, mp.n)}<div><h2>Mais perto: ${mp.n}, nível ${nivelT(mp) + 1}</h2><p>${f.resta === 1 ? 'Falta 1' : `Faltam ${num(f.resta)}`} para ${num(f.alvo)} ${mp.u}.</p>${barra(f.p, 'ok')}</div></section>
    <section class="painel"><div class="tit"><h2>Insígnias</h2><div class="filtro" role="group" aria-label="Filtrar insígnias">${[['todas', 'Todas'], ['ganhas', 'Conquistadas'], ['faltam', 'Bloqueadas']].map(([k, t]) => `<button data-filtro="${k}" aria-pressed="${E.filtro === k}">${t}</button>`).join('')}</div></div>
    ${niveis}<ul class="grade">${lista.map(item).join('')}</ul></section>`
  },
  desafios: () => `<div class="cab"><div><h1>Conquistas</h1><p class="sub">Um desafio por semana, sorteado entre os que atacam seus pontos fracos</p></div></div>${tabs('desafios')}${cartaDesafio()}
    <section class="painel"><div class="tit"><h2>Desafios cumpridos</h2><span class="mu">${CUMPRIDOS.length + (E.des.st === 'feito' ? 1 : 0)} brasões</span></div><ul class="cump">${CUMPRIDOS.map(([i, t, x, n, d, f]) => `<li>${remendo(i, t, x, n)}<div><b>${n}</b><small>${d}</small><p>${f}</p></div></li>`).join('')}</ul></section>`,
  perfil: () => {
    const p = patente(), d = DESAFIOS[E.des.i]
    const brasoes = (E.des.st === 'feito' ? [[d.ic, d.tec, d.sel[I()], d.n]] : []).concat(CUMPRIDOS)
    const editor = `<div class="ed"><label>Nome<input id="nome" maxlength="30" value="${esc(E.nome)}" placeholder="Como o mentor deve chamar você"></label><fieldset><legend>Avatar</legend><div class="avs">${Object.keys(AVATAR).map((a) => `<button data-av="${a}" aria-pressed="${a === E.av}">${avatar(a, 72)}<small>${AVATAR[a][0]}</small></button>`).join('')}<button data-nada="No app, abre a escolha de um arquivo. A foto fica só no seu computador."><span class="av-f">${ic('foto', 26)}</span><small>Sua foto</small></button></div></fieldset></div>`
    const numeros = `<dl class="nums">${[['64h', 'estudadas'], ['1.430', 'questões'], ['11 dias', 'maior sequência'], ['22', 'tópicos concluídos']].map(([a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('')}</dl>`
    return `<section class="painel pf"><div class="pf-a">${avatar(E.av, 132)}<button class="bt" data-acao="editar" aria-expanded="${E.edita}">${E.edita ? 'Concluir' : 'Editar perfil'}</button></div><div><h1>${nomeDele()}</h1><p class="sub">${p.n}, com ${p.d} divisas. Estuda com o app desde 22 de outubro de 2026.</p>${E.edita ? editor : numeros}</div></section>
    <section class="painel">${faixaPatente()}</section>
    <div class="pf-d"><section class="painel"><div class="tit"><h2>Insígnias</h2><button class="lk" data-ir="conquistas">Ver todas</button></div><ul class="vit">${TRILHAS.filter(nivelT).sort((a, b) => nivelT(b) - nivelT(a)).map((t) => `<li>${insignia(t.ic, nivelT(t), false, t.n)}<small>${t.n}</small></li>`).join('')}</ul></section>
    <section class="painel"><div class="tit"><h2>Brasões</h2><button class="lk" data-ir="desafios">Ver desafios</button></div><ul class="vit">${brasoes.map(([i, t, x, n]) => `<li>${remendo(i, t, x, n)}<small>${n}</small></li>`).join('')}</ul></section></div>`
  },
  config: () => {
    const col = (f) => Object.entries(NIVEL).map(([k, v]) => f(v, k === E.nivel ? 'eu' : '')).join('')
    const linhas = [['Reforço abre', (v) => v.reforco], ['Questões por reforço', (v) => v.questoes], ['Tempo somado à sua semana', (v) => (v.extra ? `Até ${dur(v.extra)}` : 'Nenhum')], ['Numa semana de 25h', (v) => `${25 + v.extra / 60}h no máximo`], ['Prazo dos desafios', (v) => v.prazo]]
    return `<div class="cab"><div><h1>Mentor</h1><p class="sub">Fica em Configurações. Quem já usa o app começa no Médio; a troca vale a partir da segunda-feira seguinte.</p></div></div>
    <div class="escolha" role="radiogroup" aria-label="Nível de mentoria">${Object.entries(NIVEL).map(([k, v]) => `<button role="radio" aria-checked="${k === E.nivel}" data-nivel="${k}"><span class="esc-m">${mentor(v.esp, k === 'dificil' ? 'cobrando' : k === 'facil' ? 'satisfeito' : 'neutro', 'corpo')}</span><span class="esc-t"><strong>${v.nome}</strong><span>${ESPECIE[v.esp].nome}</span><span class="mu">${v.tom}</span></span></button>`).join('')}</div>
    <section class="painel"><table class="cmp"><caption>O que muda em cada nível</caption><thead><tr><td></td>${col((v, c) => `<th scope="col" class="${c}">${v.nome}</th>`)}</tr></thead><tbody>${linhas.map(([r, f]) => `<tr><th scope="row">${r}</th>${col((v, c) => `<td class="${c}">${f(v)}</td>`)}</tr>`).join('')}</tbody></table><p class="mu">As horas do mentor aparecem separadas das suas e não contam como atraso. Em Modo Atraso, ele não soma nada.</p></section>
    <section class="painel"><h2>Como ele fala com você</h2><ul class="falas">${[['bom', 'Bateria acima da régua'], ['manha', 'Começo do dia'], ['atraso', 'Horas em aberto'], ['ruim', 'Bateria muito abaixo da régua']].map(([k, t]) => `<li><small>${t}</small>${fala(k)}</li>`).join('')}</ul></section>`
  },
  icone: () => {
    const trio = ['a', 'b'].map((o) => [32, 24, 16].map((t) => `<span>${iconeApp(t, o)}</span>`).join('')).join('<i></i>')
    return `<div class="cab"><div><h1>Ícone do Windows</h1><p class="sub">Barra de tarefas, atalho e instalador</p></div></div><section class="painel icones"><div class="ico-l"><figure><img src="icone-atual.png" width="120" height="120" alt="Ícone atual"><figcaption><b>Atual</b><small>Arte antiga</small></figcaption></figure><figure>${iconeApp(120)}<figcaption><b>Opção A</b><small>Fundo grafite</small></figcaption></figure><figure>${iconeApp(120, 'b')}<figcaption><b>Opção B</b><small>Fundo amarelo queimado</small></figcaption></figure></div><div class="tarefas">${trio}</div><div class="tarefas cl">${trio}</div><p class="mu">O ícone é um só para as duas cores da interface, porque o atalho do Windows é gravado na instalação.</p></section>`
  }
}

// ---------- momento da conquista ----------
const premio = () => !E.premio ? '' : `<div class="premio" role="dialog" aria-modal="true" aria-labelledby="pr-t"><div class="pr-c"><div class="pr-m">${mentor(N().esp, 'satisfeito', 'corpo')}</div><div class="pr-i">${E.premio.arte}</div><div class="pr-t"><h2 id="pr-t">${E.premio.t}</h2><p>${E.premio.s}</p><button class="bt bt-p" data-acao="fechar">Continuar</button></div></div></div>`

const navItem = ([i, t]) => `<button class="nav-i" ${TELA[i] ? `data-ir="${i}"` : `data-nada="${t} não faz parte desta prévia."`} ${(E.tela === 'desafios' ? 'conquistas' : E.tela) === i ? 'aria-current="page"' : ''} aria-label="${t}">${ic(i, 20)}<span class="nav-t">${t}</span></button>`
const casca = (c) => `<div class="casca ${E.aberta ? 'aberta' : ''}"><nav class="lado" aria-label="Navegação principal"><div class="lado-m">${marca}<span class="nav-t">DelogoCon</span></div><div class="lado-l">${NAV.map(navItem).join('')}</div></nav>
  <header class="topo"><button class="so-ic" data-acao="lado" aria-label="${E.aberta ? 'Recolher' : 'Expandir'} menu" aria-expanded="${E.aberta}">${ic('menu', 20)}</button><div class="corp-b"><img src="../redesign/brasoes/pf-agente.png" alt="" height="40"><span class="corp-t"><b>PF · Agente</b><small>Cebraspe</small></span></div><span class="esp"></span><button class="so-ic" data-acao="tema" aria-label="Mudar para tema ${E.tema === 'escuro' ? 'claro' : 'escuro'}">${ic(E.tema === 'escuro' ? 'sol' : 'lua', 19)}</button><button class="eu-b" data-ir="perfil" aria-label="Seu perfil" ${E.tela === 'perfil' ? 'aria-current="page"' : ''}><span><b>${nomeDele()}</b><small>${patente().n}</small></span>${avatar(E.av, 40)}</button></header><main class="an-tela">${c}</main></div>${premio()}`

function desenhar(parado) {
  const R = document.documentElement.dataset; R.tema = E.tema; R.tom = E.tom
  const foco = document.activeElement
  const chave = foco && foco !== document.body ? [...foco.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('') : ''
  document.body.classList.toggle('parado', !!parado)
  $('#app').innerHTML = casca(TELA[E.tela]())
  $('#controle').innerHTML = `<span class="ct-r">Prévia</span><div class="ct-g">${TELAS.map(([i, t]) => `<button data-ir="${i}" aria-pressed="${E.tela === i}">${t}</button>`).join('')}</div><div class="ct-g">${Object.entries(NIVEL).map(([i, v]) => `<button data-nivel="${i}" aria-pressed="${E.nivel === i}">${v.nome}</button>`).join('')}</div><div class="ct-g">${[['amarelo', 'Amarelo'], ['azul', 'Azul']].map(([i, t]) => `<button data-tom="${i}" aria-pressed="${E.tom === i}">${t}</button>`).join('')}<button data-acao="tema">${E.tema === 'escuro' ? 'Tema claro' : 'Tema escuro'}</button></div>`
  history.replaceState(null, '', '#' + [E.tela, E.nivel, E.tom, E.tema].join('/'))
  if (E.premio) $('.premio .bt').focus()
  else if (chave) document.querySelector(chave)?.focus({ preventScroll: true })
  E.novo = -1
}
let tAviso
const avisar = (t) => { $('#avisos').innerHTML = `<p>${t}</p>`; clearTimeout(tAviso); tAviso = setTimeout(() => ($('#avisos').innerHTML = ''), 3200) }
const salvar = () => { try { localStorage.setItem('previa-mentoria', JSON.stringify({ av: E.av, nome: E.nome })) } catch { /* sem armazenamento, só não guarda */ } }
let jaGanhou = false
const ACAO = {
  lado: () => (E.aberta = !E.aberta),
  tema: () => (E.tema = E.tema === 'escuro' ? 'claro' : 'escuro'),
  editar: () => (E.edita = !E.edita),
  aceitar: () => (E.des.st = 'aceito'),
  recusar: () => (E.des.st = 'recusado'),
  trocar: () => { E.des.i = (E.des.i + 1) % DESAFIOS.length; E.des.trocas = 0 },
  cumprir: () => {
    const d = DESAFIOS[E.des.i]; E.des.st = 'feito'
    E.premio = { arte: remendo(d.ic, d.tec, d.sel[I()], d.n), t: 'Desafio cumprido', s: `${d.n}. O brasão já está no seu perfil.` }
  },
  fechar: () => (E.premio = null)
}
function marcarBloco(i) {
  if (E.feitos.delete(i)) return
  E.feitos.add(i); E.novo = E.feitos.size - 1
  if (hoje[i].t !== 'reforco' || jaGanhou) return
  jaGanhou = true
  const t = TRILHAS.find((x) => x.id === 'reforcos'), antes = patente().n
  t.v++
  E.premio = { arte: insignia(t.ic, nivelT(t), true, t.n), t: `Reforços, nível ${nivelT(t)}`, s: `${t.v} reforços feitos no prazo.${patente().n !== antes ? ` Você subiu para ${patente().n}.` : ''}` }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) { if (e.target.classList.contains('premio')) { E.premio = null; desenhar(true) } return }
  const d = b.dataset
  if (d.nada) return avisar(d.nada)
  if (d.ir) { E.tela = d.ir; E.edita = false; desenhar(); scrollTo(0, 0); return }
  if (d.acao) ACAO[d.acao]()
  else if (d.nivel) E.nivel = d.nivel
  else if (d.tom) E.tom = d.tom
  else if (d.filtro) E.filtro = d.filtro
  else if (d.sel) E.sel = E.sel === d.sel ? null : d.sel
  else if (d.av) { E.av = d.av; salvar() }
  else if (d.feito) marcarBloco(+d.feito)
  else return
  desenhar(true)
})
document.addEventListener('input', (e) => {
  if (e.target.id !== 'nome') return
  E.nome = e.target.value; salvar()
  for (const s of ['.pf h1', '.eu-b b']) $(s).textContent = E.nome || 'Seu nome'
})
document.addEventListener('keydown', (e) => {
  if (!E.premio) return
  if (e.key === 'Escape') { E.premio = null; desenhar(true) }
  if (e.key === 'Tab') e.preventDefault() // só há um botão no diálogo
})
desenhar()
