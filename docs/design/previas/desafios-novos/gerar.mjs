import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
const [, , raiz, repo] = process.argv
// ── arte do app, com os ícones e cores novos acrescentados ──
let fonte = readFileSync(`${raiz}/apps/desktop/src/renderer/src/arte/insignias.ts`, 'utf8')
const troca = (de, para) => { if (!fonte.includes(de)) throw new Error('não achei: ' + de); fonte = fonte.replace(de, para) }
troca(`  bandeira: '`, `  volta: '<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
  marcha: '<path d="m5 20 7-6 7 6M5 14l7-6 7 6M5 8l7-6 7 6"/>',
  fogo: '<path d="M12.500 2c.5 4.500 5.500 6 5.500 12a6 6 0 0 1-12 0c0-2.500 1-4 2.500-5 .3 2 1 3 2.200 3.300C12.500 9 10.500 6 12.500 2z"/>',
  bussola: '<circle cx="12" cy="12" r="9.500"/><path d="m16 8-2.500 5.500L8 16l2.500-5.500z"/>',
  livro: '<path d="M12 6C10 4 6 3.500 2.500 4.500V19c3.500-1 7.500-.5 9.500 1.500 2-2 6-2.500 9.500-1.500V4.500C18 3.500 14 4 12 6zM12 6v14.500"/>',
  fincada: '<path d="M6 22V3h13l-3.500 4.500L19 12H6M2.500 22h8"/>',
  ronda: '<path d="M3 12a9 9 0 1 0 3-6.700L3 8M3 3v5h5M12 7v5l3.500 2"/>',
  cego: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM4 20.500 20 3.500"/>',
  ordem: '<path d="M12 2l8 3v7c0 5-3.500 8-8 10-4.500-2-8-5-8-10V5zM8 12l3 3 5-5.500"/>',
  raio: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  mascara: '<path d="M2.500 7c4.500-2 14.500-2 19 0 0 6.500-2 10.500-5.300 10.500-2.200 0-2.700-2.500-4.200-2.500s-2 2.500-4.200 2.500C4.500 17.500 2.500 13.500 2.500 7zM6.500 11h3M14.500 11h3"/>',
  triangulo: '<path d="M3 4h18v16H3zM12 7.500l5 9H7z"/>',
  neve: '<path d="M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M9.500 3.500 12 6l2.500-2.500M9.500 20.500 12 18l2.500 2.500"/>',
  espada: '<path d="M12 1.500 9.500 5v11h5V5zM6.500 16h11M12 16v6M10 22h4"/>',
  ampulheta: '<path d="M6 2h12M6 22h12M7.500 2v4l4.500 6-4.500 6v4M16.500 2v4L12 12l4.500 6v4"/>',
  bandeira: '`)
troca(`  grafite: ['#26282c'`, `  cobre: ['#5a3218', '#f0cfae', '#a8805c'], gelo: ['#36434e', '#d3dfe8', '#8494a1'], ameixa: ['#35234a', '#cfc0e2', '#85749b'],
  grafite: ['#26282c'`)
troca(`  terreno: { icone: 'bandeira', cor: 'grafite' }`, `  terreno: { icone: 'bandeira', cor: 'grafite' }, volta: { icone: 'volta', cor: 'cobre' }, zerar: { icone: 'pontaria', cor: 'grafite' }, marcha: { icone: 'marcha', cor: 'musgo' }, fogo: { icone: 'fogo', cor: 'tijolo' },
  varredura: { icone: 'bussola', cor: 'petroleo' }, paginas: { icone: 'livro', cor: 'areia' }, finalizar: { icone: 'fincada', cor: 'marinho' }, ronda: { icone: 'ronda', cor: 'ameixa' }, cego: { icone: 'cego', cor: 'vinho' },
  simulado: { icone: 'simulados', cor: 'gelo' }, ordem: { icone: 'ordem', cor: 'musgo' }, memoria: { icone: 'raio', cor: 'ameixa' }`)
fonte += `
export function svgLendario({ icone, cor, nome, ano, apagado }) {
  const O = apagado ? METAIS[0] : OURO, g = uid('l'), f = apagado ? '#5d5b58' : cor
  const escudo = 'M120 26 C132 33 146 35 160 34 V82 C160 108 142 124 120 134 C98 124 80 108 80 82 V34 C94 35 108 33 120 26Z'
  const dentro = 'M120 35 C131 41 142 43 152 42.500 V82 C152 102 138 116 120 125 C102 116 88 102 88 82 V42.500 C98 43 109 41 120 35Z'
  const larg = Math.max(120, nome.length * 9.200 + 26), a = 120 - larg / 2, b = 120 + larg / 2
  return '<svg class="lendario' + (apagado ? ' apagada' : '') + '" viewBox="0 0 240 182" role="img" aria-label="Brevê lendário ' + nome + ', ' + ano + '">'
  + '<defs><radialGradient id="' + g + 'r" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient></defs>'
  + '<g transform="translate(-8 -126) scale(1.600)">' + asas(O) + '</g>'
  + relevo('<path stroke="none" d="' + escudo + '"/>', O, 1.600)
  + '<path d="' + dentro + '" fill="' + f + '" stroke="' + O.escuro + '" stroke-width="1.200"/><path d="' + dentro + '" fill="url(#' + g + 'r)"/>'
  + relevo('<path stroke="none" d="' + estrela(120, 16, 11) + '"/>', O, 1)
  + '<g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(97.300 53.500) scale(1.950)" stroke="#000" stroke-opacity=".55">' + IC[icone] + '</g><g transform="translate(96.600 52) scale(1.950)" stroke="' + O.brilho + '">' + IC[icone] + '</g></g>'
  + relevo('<path stroke="none" d="M' + a + ' 126 H' + b + ' L' + (b + 9) + ' 137 L' + b + ' 148 H' + a + ' L' + (a - 9) + ' 137Z"/>', O, 1.200)
  + '<text x="120" y="141.500" text-anchor="middle" font-family="Saira, sans-serif" font-weight="700" font-size="12.500" letter-spacing="1" fill="' + O.escuro + '">' + nome.toUpperCase() + '</text>'
  + relevo('<path stroke="none" d="M96 153 H144 L149 162 L144 171 H96 L91 162Z"/>', O, 1)
  + '<text x="120" y="166.500" text-anchor="middle" font-family="Saira, sans-serif" font-weight="700" font-size="13" letter-spacing="2" fill="' + O.escuro + '">' + ano + '</text></svg>'
}`
const js = stripTypeScriptTypes(fonte, { mode: 'strip' })
const { svgBreve, svgLendario } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))

// ── conteúdo: [tipo, nome, quando aparece, [fácil, médio, difícil] = [faixa, meta], motivo, de onde vem o dado] ──
const q = 'Queda', f = 'Dificuldade'
const NOVOS = [
  ['volta', 'Rota de volta', q, '4 dias ou mais sem estudar, para quem vinha estudando', [['2 DIAS', '2 dias seguidos com 30 min, em até 7 dias'], ['3 DIAS', '3 dias seguidos com 30 min, em até 7 dias'], ['4 DIAS', '4 dias seguidos com 30 min, em até 7 dias']], 'Você ficou 5 dias parado. Não precisa compensar nada: só voltar.'],
  ['zerar', 'Zerar a mira', q, 'uma matéria caiu 10 pontos ou mais em relação aos 28 dias anteriores', [['30 QUESTÕES', '30 questões da matéria em 7 dias, a até 5 pontos do acerto de antes'], ['45 QUESTÕES', '45 questões da matéria em 7 dias, de volta ao acerto de antes'], ['60 QUESTÕES', '60 questões da matéria em 6 dias, 5 pontos acima do acerto de antes']], 'Contabilidade foi de 71% para 58%. Hora de ajustar a pontaria.'],
  ['marcha', 'Marcha forçada', q, 'as horas da última semana caíram 30% ou mais frente à sua média', [['RITMO DE ANTES', 'uma semana com 90% da sua média de horas'], ['RITMO DE ANTES', 'uma semana com 100% da sua média de horas'], ['RITMO +15%', 'uma semana com 115% da sua média de horas']], 'Sua média era 14h por semana; a última teve 8h30.'],
  ['ordem', 'Ordem de serviço', q, '3 blocos ou mais não cumpridos nos últimos 7 dias', [['60% FEITO', 'cumprir 60% dos blocos dos próximos 7 dias'], ['75% FEITO', 'cumprir 75% dos blocos dos próximos 7 dias'], ['90% FEITO', 'cumprir 90% dos blocos dos próximos 7 dias']], '4 blocos ficaram para trás na semana. O plano só funciona cumprido.'],
  ['cego', 'Ponto cego', f, '3 erros ou mais do mesmo assunto no caderno de erros', [['15 QUESTÕES', '15 questões do assunto em 7 dias, com 50% de aproveitamento'], ['20 QUESTÕES', '20 questões do assunto em 6 dias, com 60% de aproveitamento'], ['30 QUESTÕES', '30 questões do assunto em 5 dias, com 70% de aproveitamento']], 'Controle de constitucionalidade já aparece 4 vezes no seu caderno.'],
  ['fogo', 'Volume de fogo', f, 'menos de 25% do tempo dos últimos 14 dias foi em questões', [['80 QUESTÕES', '80 questões em 10 dias, de qualquer matéria'], ['150 QUESTÕES', '150 questões em 10 dias, de qualquer matéria'], ['250 QUESTÕES', '250 questões em 10 dias, de qualquer matéria']], 'Só 14% do seu tempo foi em questões. A prova cobra o resto.'],
  ['varredura', 'Varredura', f, '3 matérias ou mais do plano sem estudo há 14 dias', [['2 MATÉRIAS', 'estudar 2 das matérias paradas, 30 min cada, em 7 dias'], ['3 MATÉRIAS', 'estudar 3 das matérias paradas, 30 min cada, em 7 dias'], ['4 MATÉRIAS', 'estudar 4 das matérias paradas, 45 min cada, em 7 dias']], 'Estatística, Raciocínio Lógico e Arquivologia estão paradas há 16 dias.'],
  ['ronda', 'Ronda das revisões', f, '3 revisões marcadas ou mais atrasadas', [['3 REVISÕES', 'concluir 3 revisões marcadas em 7 dias'], ['5 REVISÕES', 'concluir 5 revisões marcadas em 7 dias'], ['7 REVISÕES', 'concluir 7 revisões marcadas em 7 dias']], '6 revisões passaram da data. O que não se revê, se perde.'],
  ['memoria', 'Memória de serviço', f, 'acerto abaixo de 70% nos cards da Arena em 14 dias', [['50 CARDS', '50 cards revistos em 7 dias, com 70% de acerto'], ['100 CARDS', '100 cards revistos em 7 dias, com 80% de acerto'], ['150 CARDS', '150 cards revistos em 7 dias, com 85% de acerto']], 'Você acertou 62% dos cards nas últimas duas semanas.'],
  ['simulado', 'Prova de fogo', f, '30 dias ou mais sem lançar simulado, com 20% do edital visto', [['1 SIMULADO', '1 simulado lançado em até 14 dias'], ['1 SIMULADO', '1 simulado lançado em até 10 dias'], ['1 SIMULADO', '1 simulado lançado em até 7 dias']], 'Faz 34 dias do seu último simulado.'],
  ['paginas', 'Marcha de leitura', f, 'as páginas lidas na semana caíram 30% ou mais', [['60 PÁGINAS', '60 páginas em 7 dias'], ['120 PÁGINAS', '120 páginas em 7 dias'], ['200 PÁGINAS', '200 páginas em 7 dias']], 'Foram 40 páginas nesta semana, contra 95 na anterior.', 'Usa as páginas do item 5'],
  ['finalizar', 'Fincar bandeira', f, '3 assuntos ou mais “iniciados” há 14 dias sem terminar', [['1 ASSUNTO', 'finalizar 1 assunto iniciado em 10 dias'], ['2 ASSUNTOS', 'finalizar 2 assuntos iniciados em 10 dias'], ['4 ASSUNTOS', 'finalizar 4 assuntos iniciados em 10 dias']], '5 assuntos estão abertos há mais de duas semanas.', 'Usa a marcação do item 6']
]
const LEND = [
  ['sol', '#6a3a12', 'Alvorada', 2027, '10 a 23 de janeiro', '10 dias estudados e 20 horas', 'O ano da aprovação começa antes do sol. Quatorze dias para mostrar o ritmo que você quer manter.'],
  ['mascara', '#4a1f4d', 'Plantão da folia', 2027, 'Carnaval, 6 a 10 de fevereiro', '5 dias seguidos e 10 horas', 'Enquanto o bloco passa, você está de plantão. Cinco dias, nenhum em branco.'],
  ['triangulo', '#6b1d22', 'Tiradentes', 2027, '1 a 21 de abril', '21 horas e 210 questões', 'Vinte e um dias em honra ao patrono das polícias. O número é o do dia dele.'],
  ['neve', '#23445c', 'Campanha de inverno', 2027, '1 a 31 de julho', '1.000 questões no mês', 'Um mês inteiro de treino pesado, com frio e tudo. Cerca de 32 questões por dia.'],
  ['espada', '#2b2f36', 'Sete de setembro', 2027, '1 a 7 de setembro', '7 dias seguidos com 1 hora ou mais', 'Uma semana sem falhar, do primeiro dia do mês ao da Independência.'],
  ['ampulheta', '#1b2c4a', 'Última guarda', 2027, '20 a 31 de dezembro', '10 dias estudados e 1 simulado', 'O ano só acaba quando a guarda é passada. Feche com simulado feito.']
]
const NIV = ['facil', 'medio', 'dificil']
const breve = (tipo, nome, metas) => metas.map((m, i) => `<div class="so ${NIV[i]}">${svgBreve({ tipo, nome, texto: m[0], dificuldade: i + 1 })}</div>`).join('')
const meta = (metas) => metas.map((m, i) => `<span class="so ${NIV[i]}">${m[1][0].toUpperCase() + m[1].slice(1)}.</span>`).join('')
const cardNovo = ([tipo, nome, grupo, quando, metas, fala, dep], i) => `<article class="cartao"><header><span class="cod">N${i + 1}</span><span class="chip ${grupo === q ? 'queda' : ''}">${grupo}</span></header>
<div class="arte">${breve(tipo, nome, metas)}</div><h3>${nome}</h3><p class="meta">${meta(metas)}</p><dl><dt>Aparece quando</dt><dd>${quando}.</dd><dt>O Coruja diz</dt><dd>“${fala}”</dd></dl>${dep ? `<p class="dep">${dep}</p>` : ''}</article>`
const cardLend = ([ic, cor, nome, ano, janela, m, txt], i) => `<article class="cartao lend"><header><span class="cod">L${i + 1}</span><span class="chip ouro">Lendário</span></header>
<div class="arte">${svgLendario({ icone: ic, cor, nome, ano })}</div><h3>${nome}</h3><p class="janela">${janela} de ${ano}</p><p class="meta">${m}.</p><p class="txt">${txt}</p></article>`
const L0 = LEND[0], N1 = NOVOS[1], N0 = NOVOS[0]
const semana = (n, selo, prazo) => `<div class="linha"><div class="mini">${breve(n[0], n[1], n[4])}</div><div class="corpo"><span class="sobre">${selo}</span><h3>${n[1]}</h3><p>${n[5]}</p><p class="meta">${meta(n[4])}</p><div class="acoes"><button class="bt p">Aceitar desafio</button><button class="bt">Trocar</button><button class="bt f">Agora não</button></div></div></div>`

const css0 = readFileSync(`${raiz}/apps/desktop/src/renderer/src/estilos.css`, 'utf8').replace(/\r/g, '')
const tokens = css0.slice(css0.indexOf(":root,\n[data-tema='escuro']"), css0.indexOf('/* marca-texto do Bizu')).replace(/\r/g, '')
if (tokens.length < 1000) throw new Error('tokens não encontrados')
const fontes = [400, 600, 700].map((p) => `@font-face{font-family:Saira;font-weight:${p};src:url(data:font/woff2;base64,${readFileSync(`${repo}/node_modules/@fontsource/saira/files/saira-latin-${p}-normal.woff2`).toString('base64')}) format('woff2')}`).join('')
const seg = (nome, attr, ops, ini) => `<fieldset class="seg"><legend>${nome}</legend>${ops.map(([v, r]) => `<button type="button" data-a="${attr}" data-v="${v}" aria-pressed="${v === ini}">${r}</button>`).join('')}</fieldset>`
const html = `<!DOCTYPE html>
<html lang="pt-BR" data-tema="escuro" data-cor="amarelo" data-nivel="medio"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Prévia: novos desafios do Coruja</title><style>
${fontes}
${tokens}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:400 15px/1.5 Saira,sans-serif}
main{max-width:1180px;margin:0 auto;padding:28px 24px 64px}h1{font-size:28px;line-height:1.2;margin:0 0 6px}h2{font-size:21px;margin:44px 0 4px}h3{font-size:18px;line-height:1.25;margin:0}p{margin:0}.sub{color:var(--mu);max-width:72ch}
.barra{position:sticky;top:0;z-index:2;background:var(--bg);border-bottom:1px solid var(--bd);display:flex;flex-wrap:wrap;gap:10px 22px;padding:12px 0;margin:18px 0 0}
.seg{border:0;padding:0;margin:0;display:flex;align-items:center;gap:4px}.seg legend{float:left;font-size:13px;color:var(--mu);margin-right:8px;padding:0}
.seg button,.bt{font:600 14px Saira,sans-serif;color:var(--tx);background:var(--sf);border:1px solid var(--bd2);border-radius:4px;height:36px;padding:0 14px;cursor:pointer}.seg button[aria-pressed=true],.bt.p{background:var(--gold);color:var(--sobre-gold);border-color:var(--gold)}.bt.f{background:transparent;border-color:transparent}
button:focus-visible{outline:2px solid var(--tx);outline-offset:2px}
.grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr));gap:16px;margin-top:16px}
.grade.tres{grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr))}
.cartao{background:var(--sf);border:1px solid var(--bd-cartao);border-radius:4px;padding:16px;display:flex;flex-direction:column;gap:10px}.cartao header{display:flex;justify-content:space-between;align-items:center}
.cod{font-weight:700;color:var(--mu);font-size:14px}.chip{font-size:12px;font-weight:600;padding:2px 8px;border-radius:4px;background:var(--neutro-bg);color:var(--tx)}.chip.queda{background:var(--al-bg);color:var(--al-tx)}.chip.ouro{background:var(--gold-bg);color:var(--gold-tx)}
.arte svg{display:block;width:100%;max-width:236px;margin:0 auto}.meta{font-weight:600}.janela{color:var(--gold-tx);font-weight:600;font-size:14px}.txt{color:var(--mu);font-size:14px}
dl{margin:0;border-top:1px solid var(--bd);padding-top:10px;font-size:14px}dt{color:var(--mu);font-size:13px}dd{margin:0 0 8px}.dep{font-size:13px;color:var(--gold-tx);margin-top:auto}
.so{display:none}[data-nivel=facil] .facil,[data-nivel=medio] .medio,[data-nivel=dificil] .dificil{display:block}
.painel{background:var(--sf);border:1px solid var(--bd-cartao);border-radius:4px;margin-top:16px}.linha{display:flex;gap:22px;align-items:center;padding:18px 20px}.linha+.linha{border-top:1px solid var(--bd)}.mini{flex:none;width:190px}.mini svg{display:block;width:100%}.corpo{display:flex;flex-direction:column;gap:5px;min-width:0}.sobre{font-size:13px;font-weight:600;color:var(--mu)}.linha.dest .sobre{color:var(--gold-tx)}
.acoes{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.prog{height:6px;background:var(--neutro-bg);border-radius:2px;max-width:420px}.prog i{display:block;height:100%;width:40%;background:var(--gold);border-radius:2px}
.regras{margin:12px 0 0;padding-left:20px;max-width:78ch}.regras li{margin-bottom:7px}
.album{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;margin-top:16px}.album figure{margin:0;text-align:center;font-size:13px}.album figcaption span{display:block;color:var(--mu)}.apagada{opacity:.5;filter:grayscale(1)}
@media(max-width:640px){.linha{flex-direction:column;align-items:flex-start}main{padding:18px 14px 48px}.seg button{height:44px}}
</style></head><body><main>
<h1>Novos desafios do Coruja</h1><p class="sub">Prévia para aprovação, com dados de exemplo. Cada desafio tem um código (N1, L1) para você dizer o que fica, o que sai e o que muda. Os 7 desafios atuais continuam.</p>
<div class="barra">${seg('Tema', 'tema', [['escuro', 'Escuro'], ['claro', 'Claro']], 'escuro')}${seg('Cor', 'cor', [['amarelo', 'Amarelo'], ['azul', 'Azul']], 'amarelo')}${seg('Nível do Coruja', 'nivel', [['facil', 'Fácil'], ['medio', 'Médio'], ['dificil', 'Difícil']], 'medio')}</div>
<h2>Como aparecem na tela inicial</h2><p class="sub">Tudo chega sozinho. O da semana vem no domingo; o segundo só vem se o Coruja perceber uma queda; o lendário aparece quando a data dele abre.</p>
<div class="painel"><div class="linha dest"><div class="mini">${svgLendario({ icone: L0[0], cor: L0[1], nome: L0[2], ano: L0[3] })}</div><div class="corpo"><span class="sobre">Lendário · termina em 23 de janeiro e não volta</span><h3>${L0[2]}</h3><p class="meta">4 de 10 dias · 8h de 20h</p><div class="prog"><i></i></div></div></div>${semana(N1, 'Segundo desafio da semana · o Coruja viu uma queda')}</div>
<h2>Lendários de 2027</h2><p class="sub">Uma data no ano, uma meta só, igual para todo nível. Passou a data, o brevê nunca mais pode ser ganho. A arte é outra: escudo, asas e ouro, com o ano gravado.</p><div class="grade tres">${LEND.map(cardLend).join('')}</div>
<h2>Desafios novos</h2><p class="sub">O Coruja só oferece quando o motivo existe nos seus registros. Troque o nível no alto para ver a meta e as estrelas mudarem.</p><div class="grade">${NOVOS.map(cardNovo).join('')}</div>
<h2>Em Conquistas</h2><p class="sub">Os lendários ganham uma fileira própria. O perdido fica apagado, com “encerrado”.</p>
<div class="painel"><div class="album" style="padding:18px 20px;margin:0">${LEND.map((l, i) => `<figure>${svgLendario({ icone: l[0], cor: l[1], nome: l[2], ano: l[3], apagado: i > 0 })}<figcaption>${l[2]}<span>${i === 0 ? 'ganho em 21/01/2027' : i === 1 ? 'encerrado' : 'ainda não abriu'}</span></figcaption></figure>`).join('')}</div></div>
<h2>Regras propostas</h2><ul class="regras"><li><strong>No máximo 2 por semana.</strong> O primeiro no domingo, como hoje. O segundo só quando surge uma queda (os marcados “Queda”).</li><li><strong>Repetição.</strong> O mesmo desafio só volta depois de 4 semanas; nos de matéria, vale para a mesma matéria.</li><li><strong>Modo Atraso.</strong> Continua sem desafio, com uma exceção: Rota de volta, porque quem ficou parado quase sempre está em atraso.</li><li><strong>Lendário não gasta a cota</strong> dos 2 por semana, não precisa ser aceito e conta sozinho desde o primeiro dia da data.</li><li><strong>Sem punição.</strong> Recusar ou não cumprir não tira nada, como hoje.</li></ul>
</main><script>document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{document.documentElement.dataset[b.dataset.a]=b.dataset.v;b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))})</script></body></html>`
mkdirSync(`${repo}/docs/design/previas/desafios-novos`, { recursive: true })
writeFileSync(`${repo}/docs/design/previas/desafios-novos/index.html`, html)
console.log('ok', Math.round(html.length / 1024) + ' KB')
