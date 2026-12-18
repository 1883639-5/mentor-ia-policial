// Gera as prévias do Bizu (b1 a b5). Rode nesta pasta: node gerar.cjs
const { fs, cores, ic, I, page, css, assunto, pag2 } = require('./comum.cjs')
fs.writeFileSync('bizu.css', css)

// ---------- b1 editor
const sw = (bg, on, q) => `<span class="sw${q ? ' q' : ''}${on ? ' on' : ''}" style="background:${bg}"></span>`
const cssEd = `
.modal.ed{width:1176px;height:752px}
.topo{display:flex;align-items:center;gap:12px;padding:13px 16px 12px 18px;border-bottom:1px solid var(--bd)}
.topo .tt{flex:1;min-width:0}.topo .tt small{display:block;font-size:12px;color:var(--mu)}
.topo .tt b{display:block;font:700 16px 'Plus Jakarta Sans';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.salvo{display:flex;gap:5px;align-items:center;font-size:12.5px;color:var(--ok-tx);white-space:nowrap}
.barra{display:flex;align-items:center;gap:4px;padding:8px 14px;border-bottom:1px solid var(--bd)}
.barra .sep{width:1px;height:22px;background:var(--bd);margin:0 6px}.barra .sel{padding:6px 10px}
.rot{font-size:11.5px;color:var(--mu);margin:0 3px 0 2px}
.sw{width:22px;height:22px;border-radius:50%;border:1px solid var(--bd);display:inline-block;margin:0 1px}.sw.q{border-radius:6px}
.sw.on{outline:2px solid var(--gold);outline-offset:2px;margin:0 4px}
.tam{display:flex;align-items:center;border:1px solid var(--bd);border-radius:8px;background:var(--bg)}.tam span{padding:6px 9px;font-size:13px}.tam .num{border-inline:1px solid var(--bd);font-weight:700}
.corpo{flex:1;min-height:0;display:grid;grid-template-columns:232px minmax(0,1fr)}
.pgs{border-right:1px solid var(--bd);padding:13px 10px;display:flex;flex-direction:column;gap:3px}
.pgs .r{font-size:12px;color:var(--mu);padding:0 8px 6px;display:flex;justify-content:space-between}
.pg{display:grid;grid-template-columns:16px 1fr 14px;gap:8px;align-items:center;padding:9px 8px;border-radius:8px;font-size:13.5px;line-height:1.3}
.pg .num{font-size:11.5px;color:var(--mu)}.pg svg{color:var(--mu)}
.pg.on{background:var(--gold-bg);color:var(--gold-tx);font-weight:600}.pg.on .num,.pg.on svg{color:var(--gold-tx)}
.nova{display:flex;gap:8px;align-items:center;padding:9px 8px;font-size:13.5px;font-weight:600;border:1px dashed var(--mu);border-radius:8px;margin-top:6px}
.mesa{background:var(--bg);overflow:hidden;padding:20px 0 0;display:flex;justify-content:center;border-radius:0 0 14px 0}
.folha{width:730px;background:var(--folha);border:1px solid var(--bd);border-bottom:0;border-radius:6px 6px 0 0;padding:34px 50px}
.cur{display:inline-block;width:2px;height:20px;background:var(--gold);vertical-align:-4px;margin-left:2px}`
const fundoEdital = '<main class="main"><div class="sobre">EDITAL</div><h1>Edital</h1><div class="cartao" style="height:640px"></div></main>'
const pgs = ['Conceito e aplicação', 'Art. 5º: o que mais cai', 'Crimes na Constituição', 'Remédios constitucionais']
const editor = ({ mesa, paginas, ativa, menuFonte }) => `${fundoEdital}<div class="dim"></div><section class="modal ed">
<div class="topo"><span class="gd">${ic(I.lamp, 20)}</span><div class="tt"><small>Bizu · Direito Constitucional</small><b>${assunto}</b></div><span class="salvo">${ic(I.ok, 14)}Salvo</span><span class="btn">${ic(I.pdf)}Exportar PDF</span><span class="ib">${ic(I.x, 18)}</span></div>
<div class="barra"><span class="sel">${menuFonte ? 'Texto' : 'Texto'} <i>▾</i></span><span class="sel${menuFonte ? ' on' : ''}" id="fonte">Inter <i>▾</i></span><span class="tam"><span>−</span><span class="num">16</span><span>+</span></span><span class="sep"></span><span class="ib"><b>N</b></span><span class="ib"><i>I</i></span><span class="ib"><u>S</u></span><span class="sep"></span><span class="rot">Cor</span>${sw('var(--tx)', true)}${sw('var(--t-vermelho)')}${sw('var(--t-azul)')}${sw('var(--t-verde)')}<span class="sep"></span><span class="rot">Marca-texto</span>${Object.keys(cores.marca).map((k) => sw(`var(--m-${k})`, false, true)).join('')}<span class="sep"></span><span class="ib">${ic(I.ul, 17)}</span><span class="ib">${ic(I.ol, 17)}</span><span class="sep"></span><span class="ib">${ic(I.limpa, 16)}</span><span class="ib">${ic(I.undo, 16)}</span><span class="ib">${ic(I.redo, 16)}</span></div>
<div class="corpo"><div class="pgs"><div class="r"><span>Páginas</span><span class="num">${paginas.length}</span></div>${paginas.map((p, i) => `<div class="pg${i === ativa ? ' on' : ''}"><span class="num">${i + 1}</span>${p}${ic(i === ativa ? I.pts : I.grip, 14)}</div>`).join('')}<div class="nova">${ic(I.mais, 15)}Nova página</div></div>
<div class="mesa"><article class="folha doc">${mesa}</article></div></div></section>`
const cheio = editor({ mesa: pag2.replace('duas vezes!', 'duas vezes!<span class="cur"></span>'), paginas: pgs, ativa: 1 })
page('b1-editor.html', 'Editor do Bizu', cssEd, cheio, 'Edital')

// ---------- b2 página nova, com o menu de fontes aberto
const cssMenu = `${cssEd}
.menu{position:absolute;background:var(--sf);border:1px solid var(--bd);border-radius:10px;padding:6px;box-shadow:0 12px 30px rgba(0,0,0,.4);display:flex;flex-direction:column;gap:2px}
.menu div{padding:8px 11px;border-radius:7px;display:flex;justify-content:space-between;gap:26px;align-items:center}.menu small{font:400 11.5px Inter;color:var(--mu)}
.menu .on{background:var(--gold-bg);color:var(--gold-tx)}.ph{color:var(--mu)}`
page('b2-nova-pagina.html', 'Nova página e fontes', cssMenu, `${editor({ mesa: '<h2 class="ph">Título da página</h2><p class="ph">Escreva aqui. A página cresce com o texto, sem limite. Para separar outro tema, crie uma nova página ao lado.</p>', paginas: [...pgs, 'Página 5'], ativa: 4, menuFonte: true })}<div class="menu" style="left:147px;top:132px;width:316px"><div class="on" style="font:500 15px Inter">Inter<small>para tudo</small></div><div style="font:400 16.5px 'Source Serif 4'">Source Serif<small>leitura longa</small></div><div style="font:500 14px 'JetBrains Mono'">JetBrains Mono<small>fórmulas, códigos</small></div><div style="font:400 19px 'Patrick Hand'">Patrick Hand<small>manuscrita</small></div></div>`, 'Edital')

// ---------- b3 Materiais, aba Bizus
const cssMat = `
.th,.tr{display:grid;grid-template-columns:176px minmax(0,1fr) 66px 112px 162px;gap:14px;align-items:center;padding:12px 16px}
.th{font-size:12px;color:var(--mu)}.tr{border-top:1px solid var(--bd);font-size:13.5px}
.tr b{font-weight:600;display:block;line-height:1.35}
.tr small{display:block;color:var(--mu);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.ac{display:flex;gap:6px;justify-content:flex-end}.filtros{display:flex;gap:10px;align-items:center}.busca{flex:1}`
const linhas = [
  ['Direito Constitucional', assunto, 'Conceito e aplicação · Art. 5º: o que mais cai · Crimes na Constituição · Remédios constitucionais', 4, 'hoje, 14:32'],
  ['Direito Constitucional', 'Defesa do Estado e das instituições democráticas: segurança pública', 'Órgãos do art. 144 · Competências da PF', 2, 'ontem, 21:10'],
  ['Português', 'Compreensão e interpretação de textos de gêneros variados', 'Método de leitura · Extrapolação e redução', 2, '15/12/2026'],
  ['Português', 'Reescrita de textos de diferentes gêneros e níveis de formalidade', 'Conectivos que trocam o sentido', 1, '12/12/2026'],
  ['Contabilidade', 'Conceitos, objetivos e finalidades da contabilidade', 'Resumo · Contas e saldos · Fórmulas', 3, '09/12/2026'],
  ['Informática', 'Conceito de internet e intranet', 'Protocolos e portas', 1, '08/12/2026']
]
page('b3-materiais.html', 'Bizus em Materiais', cssMat, `<main class="main"><div class="sobre">MATERIAIS · SEUS PDFS E DOCUMENTOS</div><h1>Materiais</h1><div class="abas"><span>Busca</span><span class="on">Bizus</span><span>Cadernos .docx</span></div>
<div class="filtros"><span class="sel">Todas as matérias <i>▾</i></span><span class="sel" style="color:var(--mu)">Todos os assuntos <i>▾</i></span><span class="sel busca mu">${ic(I.lupa)}Buscar no texto dos Bizus</span><span class="btn pri">${ic(I.mais)}Novo Bizu</span></div>
<div class="cartao"><div class="th"><span>Matéria</span><span>Assunto</span><span>Páginas</span><span>Última edição</span><span></span></div>${linhas.map((l) => `<div class="tr"><span>${l[0]}</span><div style="min-width:0"><b>${l[1]}</b><small>${l[2]}</small></div><span class="num">${l[3]}</span><span class="mu">${l[4]}</span><div class="ac"><span class="btn sm">${ic(I.lapis, 13)}Abrir</span><span class="btn sm">${ic(I.pdf, 13)}PDF</span></div></div>`).join('')}</div>
<span class="mu" style="font-size:13px">6 Bizus, 13 páginas</span></main>`, 'Materiais')

// ---------- b4 exportar Bizu
const cssEx = `${cssEd}
.modal.ex{width:560px;padding:20px 22px;gap:16px}.op{display:flex;gap:10px;align-items:center;font-size:13.5px;color:var(--tx);padding:5px 0}
.pe{display:flex;justify-content:flex-end;gap:8px}.hd{display:flex;justify-content:space-between;align-items:center}`
const salvarEm = (texto) => `<div class="cp">Salvar em<div style="display:flex;gap:8px"><div class="campo" style="flex:1">${ic(I.pasta)}<span>G:\\Meu Drive\\DelogoCon</span></div><span class="btn" style="color:var(--tx)">Trocar pasta</span></div><span style="line-height:1.5">${texto}</span></div>`
const pe = `<div class="pe"><span class="btn">Cancelar</span><span class="btn pri">${ic(I.pdf)}Exportar PDF</span></div>`
page('b4-exportar-bizu.html', 'Exportar Bizu', cssEx, `${cheio}<div class="dim"></div><section class="modal ex"><div class="hd"><h2>Exportar Bizu em PDF</h2><span class="ib">${ic(I.x, 18)}</span></div>
<div class="cp">Páginas no PDF<div>${pgs.map((p, i) => `<div class="op"><span class="ck on">${ic(I.ok, 12)}</span>${i + 1}. ${p}</div>`).join('')}</div></div>
<div class="op" style="border-top:1px solid var(--bd);padding-top:14px"><span class="ck on">${ic(I.ok, 12)}</span>Começar cada página em folha nova</div>
${salvarEm('Vai para PF - Agente › Bizus › Direito Constitucional. Se o PDF já existir, a versão nova fica no lugar dele.')}${pe}</section>`, 'Edital')

// ---------- b5 exportar Caderno de erros (sobre a tela que já existe)
const cad = fs.readFileSync('../caderno-cronometro/c2-caderno.html', 'utf8')
const cssCad = cad.match(/<style>([\s\S]*?)<\/style>/)[1].replace('.topo{', '.tpc{').replace(/\.sel\{[^}]*\}/, '')
const mainCad = cad.match(/<main[\s\S]*<\/main>/)[0].replace('class="topo"', 'class="tpc"').replace('<span class="btn pri">+ Novo erro</span>', `<span class="row"><span class="btn">${ic(I.pdf)}Exportar PDF</span><span class="btn pri">+ Novo erro</span></span>`)
const campo = (r, v) => `<div class="cp">${r}<div class="campo" style="justify-content:space-between">${v}<span class="mu" style="font-size:10px">▾</span></div></div>`
page('b5-exportar-erros.html', 'Exportar Caderno de erros', cssCad + cssEx, `${mainCad}<div class="dim"></div><section class="modal ex"><div class="hd"><h2>Exportar Caderno de erros em PDF</h2><span class="ib">${ic(I.x, 18)}</span></div>
${campo('Matéria', 'Direito Constitucional')}${campo('Assunto', 'Todos os assuntos desta matéria')}
<div style="font-size:13.5px">O PDF terá <b>12 erros em 3 assuntos</b>, separados por assunto.</div>
${salvarEm('Vai para PF - Agente › Caderno de erros. Se o PDF já existir, a versão nova fica no lugar dele.')}${pe}</section>`, 'Caderno de erros')
