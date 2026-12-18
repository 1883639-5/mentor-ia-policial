// Gera os dois HTML que viram PDF (sempre claros, A4). Depois rode: electron pdf.cjs
const { fs, logo, fontes, vars, doc, assunto, pag1, pag2, pag3 } = require('./comum.cjs')
fs.mkdirSync('pdf', { recursive: true })

const cab = (tipo, linhas) => `<header><div class="mk">${logo(40)}<div><b>Delogo<span>Con</span></b><small>${tipo}</small></div></div><dl>${linhas.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></header>`
const css = `@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@700;800&display=swap');${fontes}
:root{${vars('claro')}}
*{box-sizing:border-box;margin:0}
body{font:400 11.5pt/1.6 Inter,sans-serif;color:#0f172a;-webkit-print-color-adjust:exact}
header{border-bottom:2px solid #d4af37;padding-bottom:14px;margin-bottom:24px;display:flex;flex-direction:column;gap:14px}
.mk{display:flex;gap:11px;align-items:center}.mk b{font:800 17pt/1.1 'Plus Jakarta Sans';letter-spacing:-.4px;display:block}.mk b span{color:#8a6700}.mk small{font-size:9.5pt;color:#526071}
dl{display:grid;grid-template-columns:1fr 1fr;gap:7px 34px}dl div:nth-child(3){grid-column:1/-1}dt{font-size:8.5pt;color:#526071;line-height:1.3}dd{font-weight:600;font-size:10.5pt;line-height:1.35;margin:0}
${doc}
.doc{font-size:11.5pt}.doc h2{font-size:17pt}.doc h3{font-size:13pt;break-after:avoid}.doc .serif{font-size:12pt}.doc .mao{font-size:14pt}
.folha+.folha{break-before:page}li,.erro{break-inside:avoid}
.as{font:700 13pt/1.35 'Plus Jakarta Sans';margin:20px 0 10px;break-after:avoid}.as small{font:400 9.5pt Inter;color:#526071;margin-left:8px;white-space:nowrap}
.erro{border:1px solid #d5dce6;border-radius:8px;padding:12px 14px;margin-bottom:10px;font-size:10.5pt;line-height:1.5;display:flex;flex-direction:column;gap:7px}
.erro .h{display:flex;justify-content:space-between;font-size:9pt;color:#526071}.erro .h b{color:#9f1239}.erro .c{background:#e7f7f0;color:#065f46;border-radius:6px;padding:6px 10px}.erro .n{color:#3b4757}`
const salvar = (arq, t, corpo) => fs.writeFileSync(`pdf/${arq}`, `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${t}</title><style>${css}</style></head><body>${corpo}</body></html>`)

salvar('exemplo-bizu.html', 'Bizu', cab('Bizu', [['Concurso', 'Polícia Federal · Agente'], ['Matéria', 'Direito Constitucional'], ['Assunto', assunto], ['Última edição', '17/12/2026, 14:32']]) + [pag1, pag2, pag3].map((p) => `<article class="folha doc">${p}</article>`).join(''))

const erro = (motivo, data, enunciado, certa, nota) => `<div class="erro"><div class="h"><b>${motivo}</b><span>${data}</span></div><p>${enunciado}</p><p class="c"><b>Resposta certa:</b> ${certa}</p>${nota ? `<p class="n"><b>Anotação:</b> ${nota}</p>` : ''}</div>`
salvar('exemplo-caderno-de-erros.html', 'Caderno de erros', [
  cab('Caderno de erros', [['Concurso', 'Polícia Federal · Agente'], ['Matéria', 'Direito Constitucional'], ['Assunto', 'Todos os assuntos desta matéria (4 erros)'], ['Gerado em', '17/12/2026, 14:40']]),
  `<h2 class="as">${assunto}<small>3 erros</small></h2>`,
  erro('Confundi', '16/12/2026', 'O direito de reunião em local aberto ao público depende de autorização prévia da autoridade competente.', 'Errado. Independe de autorização; exige só prévio aviso (art. 5º, XVI).', 'Troquei aviso por autorização.'),
  erro('Li errado', '14/12/2026', 'Por determinação judicial, é possível entrar na casa sem consentimento do morador, a qualquer hora do dia ou da noite.', 'Errado. Por determinação judicial, só durante o dia (art. 5º, XI).', 'Grifar “dia” e “noite” no enunciado.'),
  erro('Não sabia', '11/12/2026', 'A prática do racismo é crime inafiançável e imprescritível, sujeito à pena de reclusão.', 'Certo (art. 5º, XLII).', ''),
  '<h2 class="as">Defesa do Estado e das instituições democráticas: segurança pública<small>1 erro</small></h2>',
  erro('Confundi', '10/12/2026', 'A Polícia Federal exerce, com exclusividade, as funções de polícia judiciária da União.', 'Certo (art. 144, § 1º, IV).', 'Exclusividade é da polícia judiciária da União, não de toda investigação.')
].join(''))
