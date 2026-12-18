// Peças comuns às prévias do Bizu: logo, ícones, barra lateral, folha de estilo e o texto de exemplo.
const fs = require('fs')
const cores = require('./cores.json')

const logo = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="#0b0e14"/><path d="M160 128 H256 A128 128 0 0 1 256 384 H160 Z" fill="none" stroke="#e6e8ec" stroke-width="28" stroke-linejoin="round"/><path d="M206 262 L246 300 L318 214" fill="none" stroke="#d4af37" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const ic = (d, s = 15) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${d}</svg>`
const I = {
  lamp: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5A5.5 5.5 0 0 0 18 8 6 6 0 0 0 6 8c0 1.3.5 2.6 1.5 3.5.8.8 1.3 1.500 1.500 2.500M9 18h6M10 22h4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  pdf: '<path d="M12 15V3M7 10l5 5 5-5M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/>',
  pts: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  ul: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  ol: '<path d="M10 6h11M10 12h11M10 18h11M4 4v5M3 9h2M3 14h2l-2 4h2"/>',
  undo: '<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3"/>',
  ok: '<path d="M20 6 9 17l-5-5"/>',
  pasta: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  lapis: '<path d="M17 3l4 4L7 21H3v-4z"/>',
  lupa: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  limpa: '<path d="M4 7V4h16v3M9 20h6M12 4v16M3 3l18 18"/>'
}

const itens = [['Briefing', 'Ctrl 1'], ['Semana', 'Ctrl 3'], ['Cronômetro', 'Ctrl 2'], ['Arena', 'Ctrl 4'], ['Painéis', 'Ctrl 5'], ['Materiais', 'Ctrl 6'], ['Histórico', 'Ctrl 7'], ['Registrar bateria', 'Ctrl B'], ['Caderno de erros', 'Ctrl E'], ['Simulados', 'Ctrl S'], ['Concurso', ''], ['Edital', ''], ['Configurações', '']]
const side = (on) => `<nav class="side"><div class="marca"><div style="display:flex;gap:8px;align-items:center;padding:0 0 4px 6px">${logo(22)}<span style="font:800 15px 'Plus Jakarta Sans';letter-spacing:-.2px">Delogo<span class="gd">Con</span></span></div><div class="lin"><img src="brasoes/pf.png" alt=""><div><b>PF · Agente</b><small>Cebraspe</small></div><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m7 15 5 5 5-5M7 9l5-5 5 5"/></svg></div></div>${itens.map(([n, k]) => `<a${n === on ? ' class="on"' : ''}>${n}<span>${k}</span></a>`).join('')}</nav>`
const page = (arq, t, css, corpo, on) => fs.writeFileSync(arq, `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${t}</title><link rel="stylesheet" href="base.css"><link rel="stylesheet" href="bizu.css"><script src="tema.js"></script><style>${css}</style></head><body>${side(on)}${corpo}</body></html>`)

// Só cor e marca-texto por nome: o mesmo Bizu funciona no claro, no escuro e no PDF.
const fontes = `@import url('https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,wght@0,400;0,600;0,700;1,400&family=Patrick+Hand&display=swap');`
const vars = (t) => [...Object.entries(cores.texto).map(([k, v]) => `--t-${k}:${v[t]}`), ...Object.entries(cores.marca).map(([k, v]) => `--m-${k}:${v[t]}`)].join(';')
const doc = `
.doc{font:400 16px/1.62 Inter,sans-serif;display:flex;flex-direction:column;gap:11px}
.doc h2{font:800 24px/1.25 'Plus Jakarta Sans';letter-spacing:-.4px}
.doc h3{font:700 17.5px/1.3 'Plus Jakarta Sans';margin-top:7px}
.doc ul,.doc ol{padding-left:22px;display:flex;flex-direction:column;gap:5px}
.t-vermelho{color:var(--t-vermelho)}.t-azul{color:var(--t-azul)}.t-verde{color:var(--t-verde)}
mark{color:#0f172a;border-radius:3px;padding:1px 3px;${Object.entries(cores.texto).map(([k, v]) => `--t-${k}:${v.claro}`).join(';')}}
${Object.keys(cores.marca).map((k) => `.m-${k}{background:var(--m-${k})}`).join('')}
.doc .serif{font-family:'Source Serif 4',serif;font-size:17px}.doc .mao{font-family:'Patrick Hand',cursive;font-size:20px;line-height:1.4}`

const css = `${fontes}
:root,[data-tema=escuro]{${vars('escuro')};--folha:#131822}
[data-tema=claro]{${vars('claro')};--folha:#fff}
body{position:relative}
.dim{position:absolute;inset:0;background:rgba(0,0,0,.55)}
.sel{border:1px solid var(--bd);border-radius:8px;padding:7px 11px;font-size:13px;background:var(--bg);display:inline-flex;gap:8px;align-items:center;white-space:nowrap}
.sel i{font-style:normal;color:var(--mu);font-size:10px}
.sel.on{border-color:var(--gold);color:var(--gold-tx);background:var(--gold-bg)}
.ib{width:32px;height:32px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;font-size:15px}
.ib.on{background:var(--gold-bg);color:var(--gold-tx)}
.modal{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:var(--sf);border:1px solid var(--bd);border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.45);display:flex;flex-direction:column}
.abas{display:flex;width:fit-content;border:1px solid var(--bd);border-radius:8px;padding:3px;background:var(--sf)}
.abas span{padding:7px 14px;border-radius:6px;font-size:13.5px;font-weight:600;color:var(--mu)}
.abas .on{background:var(--gold-bg);color:var(--gold-tx)}
.cp{display:flex;flex-direction:column;gap:6px;font-size:12.5px;color:var(--mu)}
.cp .campo{border:1px solid var(--bd);border-radius:8px;padding:9px 11px;font-size:13.5px;color:var(--tx);background:var(--bg);display:flex;align-items:center;gap:8px;min-width:0}
.ck{width:17px;height:17px;border-radius:5px;border:1px solid var(--mu);display:inline-flex;align-items:center;justify-content:center;flex:none}
.ck.on{background:var(--gold);border-color:var(--gold);color:var(--sobre-gold)}
${doc}`

// ---------- texto de exemplo (art. 5º da Constituição)
const assunto = 'Direitos e garantias fundamentais: direitos e deveres individuais e coletivos'
const pag1 = `<h2>Conceito e aplicação</h2>
<p>As normas definidoras dos direitos e garantias fundamentais têm <mark class="m-amarelo">aplicação imediata</mark> (art. 5º, § 1º).</p>
<ul><li><b>Direito:</b> o bem protegido. Exemplo: a liberdade de locomoção.</li><li><b>Garantia:</b> o instrumento que protege o direito. Exemplo: o <i>habeas corpus</i>.</li></ul>
<p>O rol do art. 5º <b class="t-azul">não é taxativo</b>: não exclui outros direitos decorrentes do regime, dos princípios e dos tratados (§ 2º).</p>`
const pag2 = `<h2>Art. 5º: o que mais cai</h2>
<h3>Casa é asilo inviolável (XI)</h3>
<p>Sem consentimento do morador, só se entra nestes casos:</p>
<ul><li><b>A qualquer hora:</b> flagrante delito, desastre ou para prestar socorro.</li><li><mark class="m-amarelo">Só durante o dia: por determinação judicial.</mark></li></ul>
<p><b class="t-vermelho">Pegadinha:</b> a banca troca “determinação judicial” por <u>“ordem da autoridade policial”</u>. Está errado.</p>
<h3>Direito de reunião (XVI)</h3>
<p class="serif">Pacífica, sem armas, em local aberto ao público. <mark class="m-verde">Independe de autorização</mark>, mas <b class="t-azul">exige prévio aviso</b> à autoridade competente e não pode frustrar outra reunião já convocada para o mesmo local.</p>
<p class="mao t-verde">aviso ≠ autorização. Errei isso duas vezes!</p>`
const pag3 = `<h2>Crimes na Constituição</h2>
<ul><li><b>Racismo</b> (XLII): <mark class="m-rosa">inafiançável e imprescritível</mark>, sujeito à pena de reclusão.</li><li><b>Ação de grupos armados</b> contra a ordem constitucional e o Estado Democrático (XLIV): <mark class="m-rosa">inafiançável e imprescritível</mark>.</li><li><b>Tortura, tráfico, terrorismo e hediondos</b> (XLIII): <mark class="m-azul">inafiançáveis e insuscetíveis de graça ou anistia</mark>.</li></ul>
<p><b class="t-vermelho">Pegadinha:</b> dizer que o art. 5º declara a tortura imprescritível. O inciso XLIII não diz isso.</p>`

module.exports = { fs, cores, logo, ic, I, page, fontes, vars, doc, css, assunto, pag1, pag2, pag3 }
