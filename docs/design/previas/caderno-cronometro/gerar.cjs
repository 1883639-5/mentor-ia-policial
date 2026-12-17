const fs = require('fs')
const logo = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="#0b0e14"/><path d="M160 128 H256 A128 128 0 0 1 256 384 H160 Z" fill="none" stroke="#e6e8ec" stroke-width="28" stroke-linejoin="round"/><path d="M206 262 L246 300 L318 214" fill="none" stroke="#d4af37" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const itens = [['Briefing', 'Ctrl 1'], ['Semana', 'Ctrl 3'], ['Cronômetro', 'Ctrl 2'], ['Arena', 'Ctrl 4'], ['Painéis', 'Ctrl 5'], ['Materiais', 'Ctrl 6'], ['Histórico', 'Ctrl 7'], ['Registrar bateria', 'Ctrl B'], ['Caderno de erros', 'Ctrl E'], ['Simulados', 'Ctrl S'], ['Concurso', ''], ['Edital', ''], ['Configurações', '']]
const side = (on) => `<nav class="side"><div class="marca"><div class="app" style="display:flex;gap:8px;align-items:center;padding:0 0 4px 6px">${logo(22)}<span style="font:800 15px 'Plus Jakarta Sans';letter-spacing:-.2px;color:var(--tx)">Delogo<span style="color:var(--gold-tx)">Con</span></span></div><div class="lin"><img src="brasoes/pcpr.png" alt=""><div><b>PC-PR · Delegado</b><small>Múltipla escolha</small></div><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m7 15 5 5 5-5M7 9l5-5 5 5"/></svg></div></div>${itens.map(([n, k]) => `<a${n === on ? ' class="on"' : ''}>${n}<span>${k}</span></a>`).join('')}<div style="margin-top:auto"></div><a>Atualizações<span></span></a></nav>`
const page = (t, css, corpo, on) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${t}</title><link rel="stylesheet" href="base.css"><script src="tema.js"></script><style>${css}</style></head><body>${side(on)}${corpo}</body></html>`

// ---------- 1. Aviso do cronômetro
const cssCrono = `
.g3{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.g3 .cartao{padding:14px 16px;display:flex;flex-direction:column;gap:6px}
.big{font:800 30px 'Plus Jakarta Sans'}
.reg{height:9px;border-radius:5px;background:var(--neutro);position:relative}.reg i{position:absolute;inset:0 38% 0 0;background:var(--ok);border-radius:5px}
.tabela{display:flex;flex-direction:column}.tabela .l{display:grid;grid-template-columns:1.6fr 1fr 1fr 80px;gap:10px;padding:10px 16px;border-top:1px solid var(--bd);font-size:13px}.tabela .l:first-child{border-top:0;color:var(--mu);font-size:11.5px}
.toast{position:absolute;right:20px;bottom:20px;width:318px;background:var(--sf);border:1px solid var(--gold);border-radius:12px;padding:13px 15px;box-shadow:0 10px 30px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:10px}
.toast .t1{display:flex;align-items:center;gap:8px;font:600 11px 'JetBrains Mono';letter-spacing:1.2px;color:var(--gold-tx)}
.toast .pt{width:9px;height:9px;border-radius:50%;background:var(--gold)}
.toast .t2{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.toast .mat{font-weight:600;font-size:13.5px}.toast .hh{font:700 24px 'JetBrains Mono';letter-spacing:-.5px}
.toast .bt{display:flex;gap:8px}.toast .bt .btn{flex:1;justify-content:center}
.toast .meta{height:4px;background:var(--neutro);border-radius:3px}.toast .meta i{display:block;height:100%;width:47%;background:var(--gold);border-radius:3px}
body{position:relative}`
fs.writeFileSync('c1-cronometro.html', page('Aviso do cronômetro', cssCrono, `<main class="main"><div class="sobre">PAINÉIS · CTRL 5</div><h1>Desempenho</h1>
<div class="g3"><div class="cartao"><span class="mu" style="font-size:12px">Acerto geral</span><span class="big num">72,4%</span><div class="reg"><i></i></div><span class="mu" style="font-size:12px">régua 70%</span></div><div class="cartao"><span class="mu" style="font-size:12px">Questões na semana</span><span class="big num">214</span><span class="ok" style="font-size:12.5px">+38 sobre a anterior</span></div><div class="cartao"><span class="mu" style="font-size:12px">Horas na semana</span><span class="big num">11h20</span><span class="mu" style="font-size:12.5px">meta 14h</span></div></div>
<div class="cartao tabela"><div class="l"><span>Matéria</span><span>Acerto</span><span>Questões</span><span>Nível</span></div><div class="l"><span>Direito Penal</span><span class="num ok">76%</span><span class="num">62</span><span class="chip c-ok" style="width:fit-content">Ok</span></div><div class="l"><span>Processual Penal</span><span class="num">68%</span><span class="num">48</span><span class="chip c-gold" style="width:fit-content">Leve</span></div><div class="l"><span>Constitucional</span><span class="num al">61%</span><span class="num">40</span><span class="chip c-ref" style="width:fit-content">Médio</span></div></div>
<div class="toast"><div class="t1"><span class="pt"></span>CRONÔMETRO ATIVO</div><div class="t2"><div><div class="mat">Direito Penal</div><div class="mu" style="font-size:12px">Teoria · bloco de 1h30</div></div><div class="hh">00:42:17</div></div><div class="meta"><i></i></div><div class="bt"><span class="btn sm">Pausar</span><span class="btn sm pri">Voltar ao Foco</span></div></div></main>`, 'Painéis'))

// ---------- 2. Caderno de erros (lista)
const cssCad = `
.topo{display:flex;justify-content:space-between;align-items:flex-end}
.filtros{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.sel{border:1px solid var(--bd);border-radius:8px;padding:6px 11px;font-size:12.5px;background:var(--bg)}
.mot{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.mot .cartao{padding:10px 14px;display:flex;justify-content:space-between;align-items:center;font-size:13px}.mot b{font:700 18px 'JetBrains Mono'}
.err{padding:14px 16px;display:flex;flex-direction:column;gap:9px}.err+.err{margin-top:0}
.err .h{display:flex;justify-content:space-between;align-items:center;gap:10px}.err .h .l{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.err .en{font-size:13.5px;line-height:1.5}
.resp{display:grid;grid-template-columns:1fr 1fr;gap:10px}.resp div{border-radius:8px;padding:8px 11px;font-size:12.5px}.resp .e{background:var(--al-bg);color:var(--al-tx)}.resp .c{background:var(--ok-bg);color:var(--ok-tx)}.resp small{display:block;font-size:10.5px;letter-spacing:1px;font-family:'JetBrains Mono';margin-bottom:2px;opacity:.9}
.resp1{border-radius:8px;padding:8px 11px;font-size:12.5px;background:var(--ok-bg);color:var(--ok-tx)}.resp1 small{display:block;font-size:10.5px;letter-spacing:1px;font-family:'JetBrains Mono';margin-bottom:2px}
.nota{font-size:12.5px;color:var(--mu);border-left:2px solid var(--gold);padding-left:10px;line-height:1.5}
.lista{display:flex;flex-direction:column;gap:10px;overflow:hidden}`
fs.writeFileSync('c2-caderno.html', page('Caderno de erros', cssCad, `<main class="main"><div class="topo"><div><div class="sobre">CADERNO DE ERROS · CTRL E</div><h1>Caderno de erros</h1></div><span class="btn pri">+ Novo erro</span></div>
<div class="filtros"><span class="sel">Todas as matérias ▾</span><span class="sel">Todos os tópicos ▾</span><span class="sel">Todos os motivos ▾</span><span class="sel">Mais recentes ▾</span><span class="mu" style="font-size:12.5px;margin-left:auto">47 erros · 12 nesta semana</span></div>
<div class="mot"><div class="cartao"><span class="mu">Não sabia</span><b>19</b></div><div class="cartao"><span class="mu">Confundi</span><b>14</b></div><div class="cartao"><span class="mu">Li errado</span><b>9</b></div><div class="cartao"><span class="mu">Falta de tempo</span><b>5</b></div></div>
<div class="lista">
<div class="cartao err"><div class="h"><div class="l"><span class="chip c-teo">Direito Penal</span><span class="mu" style="font-size:12.5px">Concurso de pessoas</span></div><div class="l"><span class="chip c-ref">Confundi</span><span class="mu num" style="font-size:12px">16/12</span></div></div><div class="en">No concurso de pessoas, a participação de menor importância pode ter a pena reduzida de um sexto a um terço, e a cooperação dolosamente distinta é causa de aumento.</div><div class="resp1"><small>RESPOSTA CERTA</small>E: a cooperação dolosamente distinta é causa de diminuição</div><div class="nota">Troquei diminuição por aumento. Reler o art. 29, §§ 1º e 2º.</div></div>
<div class="cartao err"><div class="h"><div class="l"><span class="chip c-teo">Constitucional</span><span class="mu" style="font-size:12.5px">Remédios constitucionais</span></div><div class="l"><span class="chip c-que">Não sabia</span><span class="mu num" style="font-size:12px">15/12</span></div></div><div class="en">O mandado de injunção coletivo pode ser impetrado por partido político com representação no Congresso Nacional.</div><div class="resp1"><small>RESPOSTA CERTA</small>D</div></div>
</div></main>`, 'Caderno de erros'))

// ---------- 3. Novo erro
const cssNovo = cssCad + `
.dim{position:absolute;inset:0;background:rgba(0,0,0,.5)}
.modal{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:640px;background:var(--sf);border:1px solid var(--bd);border-radius:14px;padding:20px 22px;display:flex;flex-direction:column;gap:13px;box-shadow:0 20px 50px rgba(0,0,0,.45)}
.cp{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--mu)}.cp .campo{border:1px solid var(--bd);border-radius:8px;padding:8px 11px;font-size:13.5px;color:var(--tx);background:var(--bg)}
.dois{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.mots{display:flex;gap:8px;flex-wrap:wrap}.mots span{border:1px solid var(--bd);border-radius:999px;padding:5px 12px;font-size:12.5px;font-weight:600;color:var(--mu)}.mots span.on{background:var(--gold-bg);color:var(--gold-tx);border-color:var(--gold)}
body{position:relative}`
const lista = fs.readFileSync('c2-caderno.html', 'utf8').match(/<main[\s\S]*<\/main>/)[0]
fs.writeFileSync('c3-novo-erro.html', page('Novo erro', cssNovo, lista + `<div class="dim"></div><div class="modal"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Novo erro</h2><span class="mu" style="font-size:12px">Esc para fechar</span></div>
<div class="dois"><div class="cp">Matéria<div class="campo">Direito Penal ▾</div></div><div class="cp">Tópico do edital<div class="campo">Concurso de pessoas ▾</div></div></div>
<div class="cp">Por que errei<div class="mots"><span>Não sabia</span><span class="on">Confundi</span><span>Li errado</span><span>Falta de tempo</span><span>Chute</span></div></div>
<div class="cp">Enunciado (ou um resumo)<div class="campo" style="min-height:62px;line-height:1.5">No concurso de pessoas, a participação de menor importância pode ter a pena reduzida de um sexto a um terço…</div></div>
<div class="cp">Resposta certa<div class="campo">E: a cooperação dolosamente distinta é causa de diminuição</div></div>
<div class="cp">Anotação<div class="campo" style="min-height:42px">Troquei diminuição por aumento. Reler o art. 29, §§ 1º e 2º.</div></div>
<div style="display:flex;justify-content:flex-end;gap:8px"><span class="btn">Cancelar</span><span class="btn pri">Salvar erro</span></div></div>`, 'Caderno de erros'))
