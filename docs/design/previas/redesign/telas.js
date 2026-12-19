// Telas restantes da Divisa. Conteúdo e campos seguem as telas atuais do app; dados de exemplo.
const CORES = [['amarelo', 'Amarelo queimado'], ['azul', 'Azul escuro']]
const T = { c: 14, e: 4, b: 2, causas: [2, 1, 0, 0, 1, 0], resp: '', regua: 60, reguaMe: 70, seg: {} }
const n1 = (x) => x.toFixed(1).replace('.', ',').replace(',0', '')

const cab = (t, sub = '', acoes = '') => `<div class="cab"><div><h1>${t}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${acoes ? `<div class="acoes">${acoes}</div>` : ''}</div>`
const painel = (t, c, extra = '') => `<section class="painel"><div class="tit"><h2>${t}</h2>${extra}</div>${c}</section>`
const bt = (t, i = '', cls = '') => `<button class="bt ${cls}" data-nada="1">${i ? ic(i, 16) : ''}${t}</button>`
const campo = (r, c) => `<label class="campo"><span>${r}</span>${c}</label>`
const inp = (v, tp = 'text', ex = '') => `<input class="inp" type="${tp}" value="${v}" ${ex}>`
const sel = (l) => `<select class="inp">${l.map((x) => `<option>${x}</option>`).join('')}</select>`
/** Escolha entre poucas opções; a escolhida fica guardada em T.seg pelo rótulo. */
const seg = (nome, l, ini) => `<div class="seg" role="group" aria-label="${nome}">${l.map((x) => `<button data-x="seg" data-v="${nome}|${x}" aria-pressed="${(T.seg[nome] ?? ini) === x}">${x}</button>`).join('')}</div>`
const num = (l) => `<div class="pan">${l.map(([r, v, n, al]) => `<div class="cel"><span class="pan-r">${r}</span><span class="pan-v"><b class="${al ? 'urg' : ''}">${v}</b></span><small>${n}</small></div>`).join('')}</div>`
const linhas = (l) => `<dl class="lin">${l.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`
const passo = (k, r, v, cls = '') => `<div class="passo ${cls}"><span>${r}</span><div><button data-x="soma" data-v="${k}|-1" aria-label="Diminuir ${r}">−</button><output>${v}</output><button data-x="soma" data-v="${k}|1" aria-label="Aumentar ${r}">+</button></div></div>`
const range = (k, r) => `<label class="campo"><span>${r}</span><span class="faixa-r"><input type="range" min="40" max="85" step="5" value="${T[k]}" data-range="${k}" style="--v:${((T[k] - 40) / 45) * 100}%"><output>${T[k]}%</output></span></label>`

/** Divisas do cronômetro: cada uma vale um quarto do alvo. */
function divisasTempo(alvo = 3600) {
  return `<svg class="divisas" viewBox="0 0 260 236" aria-hidden="true">${[0, 1, 2, 3].map((i) => {
    const y = 126 - i * 40
    const pts = `4,${y + 76} 130,${y + 6} 256,${y + 76} 256,${y + 104} 130,${y + 34} 4,${y + 104}`
    return `<polygon class="dv-f" points="${pts}"/><polygon class="dv-t" data-dv="${i}" style="--f:${Math.min(1, Math.max(0, E.seg / (alvo / 4) - i))}" points="${pts}"/>`
  }).join('')}</svg>`
}
setInterval(() => document.querySelectorAll('[data-dv]').forEach((p) => p.style.setProperty('--f', Math.min(1, Math.max(0, E.seg / 900 - p.dataset.dv)))), 1000)

const dlg = (c) => `<div class="cor-m" data-d="divisa" data-tom="${c}" data-tema="${E.tema}" aria-hidden="true"><i></i><div><b></b><p></p><svg viewBox="0 0 260 130"><polygon points="4,126 130,56 256,126 256,98 130,28 4,98"/></svg></div></div>`

Object.assign(DIVISA, {
  config: () => `${cab('Configurações')}
    ${painel('Aparência', `<div class="apar"><fieldset><legend>Cor da interface</legend><div class="cores">${CORES.map(([k, n]) => `<button data-tom="${k}" aria-pressed="${E.tom === k}">${dlg(k)}<span>${n}${E.tom === k ? ic('check', 18) : ''}</span></button>`).join('')}</div></fieldset><fieldset><legend>Tema</legend><div class="seg" role="group" aria-label="Tema">${['escuro', 'claro'].map((t) => `<button data-tema="${t}" aria-pressed="${E.tema === t}">${ic(t === 'escuro' ? 'lua' : 'sol', 16)}${t === 'escuro' ? 'Escuro' : 'Claro'}</button>`).join('')}</div><p class="mu">Cada cor funciona nos dois temas. A troca vale na hora para todo o app e para todos os concursos.</p></fieldset></div>`)}
    <div class="par"><div class="pilha">${painel('Réguas', `${range('regua', 'Régua de Certo ou Errado (aproveitamento líquido)')}${range('reguaMe', 'Régua da múltipla escolha (acerto)')}<p class="mu">Cada bateria usa a régua do seu formato. Na múltipla escolha o erro não desconta.</p>`)}
    ${painel('Pastas', ['Pasta de materiais|G:\\Meu Drive\\PF', 'Pasta de backup|D:\\Backup\\DelogoCon', 'Pasta dos flashcards (CSV)|A - EXTRA\\Flashcards, dentro dos materiais', 'Pasta dos PDFs exportados|G:\\Meu Drive\\PF\\Exportados'].map((x) => { const [r, v] = x.split('|'); return `<div class="campo"><span>${r}</span><span class="junto"><span class="inp cam">${v}</span>${bt('Trocar')}</span></div>` }).join(''))}</div>
    <div class="pilha">${painel('Tempo disponível por dia', `<div class="dias">${['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'].map((d, i) => `<label><span>${d}</span>${inp(i < 5 ? 135 : i === 5 ? 255 : 165, 'number', 'min="0" max="1440" step="15"')}<small>min</small></label>`).join('')}</div><div class="rod"><b>18h15 por semana</b>${bt('Salvar tempo', '', 'bt-p')}</div>`)}
    ${painel('Mentoria', `${campo('Fechar a primeira passada pelo edital até', inp('2027-12-31', 'date'))}${campo('Seu contexto (o Coruja leva em conta no tom)', '<textarea class="inp" rows="3" placeholder="Ex.: trabalho de dia e estudo à noite e no fim de semana."></textarea>')}`)}
    ${painel('Backup', `<p>Último backup: 18/12/2026, 22:40</p><p class="mu">Feito ao abrir o app quando o último tem mais de 24 h. As 14 cópias mais recentes ficam guardadas.</p>${bt('Fazer backup agora')}`)}</div></div>`,

  foco: () => `${cab('Cronômetro', 'Bloco avulso, alvo de 60 min')}
    <div class="par larga"><section class="painel crono"><div class="cr-c">${campo('Disciplina', sel(disciplinas.map((d) => d[0])))}${campo('Alvo (min)', inp(60, 'number'))}</div>${divisasTempo()}<output class="cr-t" data-relogio>${relogio()}</output><p class="mu">de 1:00:00, cada divisa vale 15 minutos</p><button class="bt bt-p" data-acao="iniciar">${ic(E.rodando ? 'pause' : 'play', 16)}${E.rodando ? 'Pausar' : 'Iniciar'}<kbd>Espaço</kbd></button><label class="chk"><input type="checkbox" checked> Ao concluir, abrir o registro de bateria</label></section>
    <div class="pilha">${painel('Material do bloco', `<p class="mu">Escolha o PDF que você vai estudar neste bloco para abri-lo daqui.</p>${bt('Escolher material', 'materiais')}`)}${painel('Sessão de hoje', `<ul class="ref">${[['Português', 'Bateria 14 C, 4 E, 2 B', '30 min'], ['Contabilidade', 'Bateria 9 C, 5 E, 6 B', '30 min'], ['Raciocínio Lógico', 'Estudo', '1h50']].map(([a, b, c]) => `<li><span><b>${a}</b><small>${b}</small></span><span class="n">${c}</span></li>`).join('')}</ul>${bt('Lançar estudo manual')}`)}</div></div>`,

  arena: () => {
    const r = T.resp; const b = (v) => `<button class="rsp ${r ? (v === 'Errado' ? 'certa' : r === v ? 'errada' : '') : ''}" data-x="resp" data-v="${v}" ${r ? 'disabled' : ''}>${r && v === 'Errado' ? ic('check', 20) : ''}<b>${v}</b>${r === v ? '<small>sua resposta</small>' : r && v === 'Errado' ? '<small>gabarito</small>' : `<kbd>${v[0]}</kbd>`}</button>`
    return `${cab('Revisão do dia', '4 de 12 cards, 8 de 20 min', seg('Arena', ['Revisar', 'Cards'], 'Revisar'))}${barra(4 / 12)}
    <div class="par larga"><section class="painel card"><p class="mu">Informática, Certo ou Errado, card novo</p><p class="enun">O protocolo HTTP criptografa por padrão o conteúdo trafegado entre o navegador e o servidor.</p><div class="rsps">${b('Certo')}${b('Errado')}</div>${r ? `<div class="res ${r === 'Errado' ? '' : 'er'}"><b>${r === 'Errado' ? 'Acertou. O gabarito é Errado.' : 'Errou. O gabarito é Errado.'}</b>${linhas([['Pegadinha', 'HTTP não cifra nada; quem cifra é o HTTPS (HTTP sobre TLS).'], ['Fundamento', 'RFC 9110 e RFC 8446.']])}</div><div class="acoes"><button class="bt bt-p" data-x="resp" data-v="">Próximo card<kbd>Enter</kbd></button>${bt('Editar card')}</div>` : '<p class="mu">Responda com o clique ou com as teclas C e E.</p>'}</section>
    <div class="pilha">${painel('Fila de hoje', `${linhas([['Revisões', 7], ['Novos', 5], ['Informática', 6], ['Contabilidade', 6]])}${bt('Encerrar sessão')}`)}${painel('Sessão de hoje', linhas([['Cards respondidos', 4], ['Acertos', '3 (75%)'], ['Novos vistos', '1 de 20'], ['Tempo', '8 min']]))}</div></div>`
  },

  materiais: () => `${cab('Materiais', '3 documentos, 4 páginas', bt('Reindexar', 'atualizacoes'))}${tabs(['Busca', 'Bizus', 'Cadernos .docx'], 'Busca')}
    <section class="painel filtro"><label class="busca">${ic('busca', 20)}<input class="inp" type="search" value="lavagem de dinheiro" aria-label="Buscar nos materiais"></label>${campo('Disciplina', sel(['Todas', ...disciplinas.map((d) => d[0])]))}</section><p class="mu">1 trecho em 1 documento</p>
    ${painel('Lavagem de dinheiro.pdf', '<p class="mu">Páginas 1 a 3, Direito Penal e Processual Penal</p><p class="trecho">A Lei 9.613 define a <mark>lavagem de dinheiro</mark> em três fases: colocação, ocultação e integração. Os sujeitos obrigados comunicam operações suspeitas ao COAF.</p>', bt('Abrir arquivo'))}
    ${painel('Precisam de você', '<p class="mu">Esses arquivos ficaram fora da busca. Sem texto, o app não encontra nada neles.</p><p><b>Atalho.gdoc</b>: exporte do Google Docs como .docx ou .pdf para a mesma pasta.</p>')}`,

  historico: () => `${cab('Histórico', 'Dezembro de 2026', bt('Exportar CSV') + bt('Registrar estudo manual', '', 'bt-p'))}
    <section class="painel filtro">${seg('Período', ['Semana', 'Mês', 'Ano', 'Intervalo'], 'Mês')}${seg('Registros', ['Tudo', 'Baterias', 'Estudo', 'Simulados'], 'Tudo')}<span class="esp"></span>${campo('Disciplina', sel(['Todas', ...disciplinas.map((d) => d[0])]))}</section>
    ${painel('Resumo', num([['Questões', '210', '108 C, 61 E, 41 B'], ['Acerto líquido', '22,4%', 'certas menos erradas', 1], ['Tempo', '2h25', '1 dia com registro'], ['Registros', '6', '5 baterias, 1 simulado']]))}
    ${painel('Sexta, 18 de dezembro', `<div class="rola"><table class="tab"><thead><tr><th>Hora</th><th>Registro</th><th>C</th><th>E</th><th>B</th><th>Líquido</th><th>Tempo</th><th></th></tr></thead><tbody>${[['22:15', 'Raciocínio Lógico', 'Bateria, gerou Reforço Intenso', 4, 14, 2, '-50%', '25 min', 1], ['22:10', 'Direito Constitucional', 'Bateria, mudou o nível (Falso Domínio)', 9, 5, 1, '26,7%', '30 min', 1], ['22:10', 'Contabilidade', 'Bateria, gerou Reforço Intenso', 9, 5, 6, '20%', '30 min', 1], ['21:30', 'Português', 'Bateria', 16, 2, 2, '70%', '30 min', 0], ['12:00', 'Todas as disciplinas', 'Simulado', 66, 28, 26, '31,7%', '4h00', 1]].map(([h, d, s, c, e, b, l, t, a]) => `<tr><td class="mu">${h}</td><td><b>${d}</b><small>${s}</small></td><td>${c}</td><td>${e}</td><td>${b}</td><td><b class="${a ? 'urg' : ''}">${l}</b></td><td>${t}</td><td><button class="lk" data-nada="1" aria-label="Editar ${d} das ${h}">Editar</button></td></tr>`).join('')}</tbody></table></div>`, '<span class="mu">210 questões</span>')}`,

  bateria: () => {
    const N = T.c + T.e + T.b, L = T.c - T.e, ap = N ? (L / N) * 100 : 0, cl = T.causas.reduce((a, b) => a + b, 0), ok = ap >= T.regua
    return `${cab('Registrar bateria', 'Sexta, 18 de dezembro, 22:40')}<div class="par larga"><section class="painel form"><div class="tres-c">${campo('Disciplina', sel(disciplinas.map((d) => d[0])))}${campo('Tópico (opcional)', sel(['Sem tópico']))}${campo('Duração (min)', inp(30, 'number'))}</div><div class="campo"><span>Formato das questões</span>${seg('Formato', ['Certo ou Errado', 'Múltipla escolha'], 'Certo ou Errado')}</div>
    <div class="tres-c">${passo('c', 'Certas', T.c, 'g')}${passo('e', 'Erradas', T.e, 'g')}${passo('b', 'Em branco', T.b, 'g')}</div>
    <div class="duplo"><div class="campo"><span>Revisei o conteúdo antes?</span>${seg('Revisei', ['Sim', 'Não'], 'Não')}</div><div class="campo"><span>Quando vi o gabarito?</span>${seg('Gabarito', ['Após cada questão', 'Ao final', 'Não consultei'], 'Ao final')}</div></div>
    <div class="tit"><h2>Por que você errou?</h2><span class="${cl === T.e ? 'mu' : 'urg'}">${cl} de ${T.e} classificadas</span></div><div class="dois-c">${['Desconhecimento', 'Esquecimento', 'Confusão conceitual', 'Interpretação', 'Falta de atenção', 'Falta de tempo'].map((x, i) => passo(i, x, T.causas[i])).join('')}</div></section>
    <div class="pilha">${painel('Calculadora Cebraspe', `<p class="nota"><b>${L}</b> líquidas de ${N} itens</p><div class="pilhab" aria-hidden="true"><i class="c" style="flex:${T.c}"></i><i class="e" style="flex:${T.e}"></i><i class="b" style="flex:${T.b}"></i></div>${linhas([['Aproveitamento líquido', `<span class="${ok ? '' : 'urg'}">${n1(ap)}%</span>`], ['Acerto nas respondidas', T.c + T.e ? `${n1((T.c / (T.c + T.e)) * 100)}%` : 'sem dados'], ['Agressividade', N ? ((T.c + T.e) / N).toFixed(2).replace('.', ',') : 'sem dados']])}<p class="${ok ? 'mu' : 'urg'}">${ok ? `Na régua de ${T.regua}%.` : `Abaixo da régua de ${T.regua}%. Ao salvar, o Mentor cria um reforço.`}</p>${bt('Salvar bateria', '', 'bt-p')}`)}</div></div>`
  },

  erros: () => `${cab('Caderno de erros', '3 erros, 2 nos últimos 7 dias', bt('Exportar PDF') + bt('Novo erro', 'erros', 'bt-p'))}
    <section class="painel filtro">${campo('Disciplina', sel(['Todas', ...disciplinas.map((d) => d[0])]))}${campo('Tópico', sel(['Todos']))}${campo('Motivo', sel(['Todos os motivos']))}${campo('Ordem', sel(['Mais recentes']))}</section>
    <div class="motivos">${[['Não sabia', 1], ['Confundi', 1], ['Li errado', 1], ['Falta de tempo', 0], ['Chute', 0]].map(([a, b]) => `<div><span>${a}</span><b class="n">${b}</b></div>`).join('')}</div>
    ${[['Direito Penal', 'Concurso de pessoas', 'Confundi', '18 dez', 'A cooperação dolosamente distinta é causa de aumento de pena.', 'Errado: é causa de diminuição.', 'Reler o art. 29.'], ['Informática', 'Conceito de internet e intranet', 'Não sabia', '17 dez', 'O protocolo HTTP criptografa por padrão o conteúdo trafegado.', 'Errado: quem cifra é o HTTPS.', ''], ['Português', 'Compreensão e interpretação de textos', 'Li errado', '10 dez', 'O texto defende que a medida é inócua.', 'Errado: o autor a considera insuficiente.', 'Grifar o verbo do comando.']].map(([d, t, m, q, e, r, a]) => `<article class="painel erro"><div class="tit"><h2>${d}</h2><span class="mu">${q}</span></div><p class="mu">${t}. Motivo: <b class="urg">${m.toLowerCase()}</b></p><p class="enun p">${e}</p>${linhas([['Resposta certa', r], ...(a ? [['Anotação', a]] : [])])}<div class="acoes">${bt('Editar')}${bt('Excluir')}</div></article>`).join('')}`,

  simulados: () => {
    const v = { Português: [7, 2, 1], 'Direito Administrativo': [3, 2, 0], 'Direito Constitucional': [2, 2, 1], 'Direito Penal e Processual Penal': [5, 4, 1], 'Legislação Especial': [5, 2, 1], 'Raciocínio Lógico': [6, 1, 1], Estatística: [5, 2, 1], Informática: [20, 10, 6], Contabilidade: [12, 8, 4] }
    const blocos = { I: 0, II: 0, III: 0 }; disciplinas.forEach(([d, b]) => { blocos[b] += v[d][0] - v[d][1] })
    return `${cab('Lançar placar do simulado', 'Guarda só o placar por disciplina', bt('Salvar simulado', '', 'bt-p'))}<section class="painel filtro">${campo('Título', inp('Simulado 4, Agente PF'))}${campo('Data', inp('2026-12-18', 'date'))}${campo('Duração (min, opcional)', inp('', 'number'))}<div class="campo"><span>Formato das questões</span>${seg('FormatoS', ['Certo ou Errado', 'Múltipla escolha'], 'Certo ou Errado')}</div></section>
    ${painel('Nota líquida', num([['Bloco I', blocos.I, 'de 60'], ['Bloco II', blocos.II, 'de 36'], ['Bloco III', blocos.III, 'de 24'], ['Total', blocos.I + blocos.II + blocos.III, 'de 120']]))}
    ${painel('Placar por disciplina', `<div class="rola"><table class="tab"><thead><tr><th>Disciplina</th><th>Bloco</th><th>Certas</th><th>Erradas</th><th>Em branco</th><th>Líquida</th><th>Aproveitamento</th></tr></thead><tbody>${disciplinas.map(([d, b]) => { const [c, e, z] = v[d], p = ((c - e) / (c + e + z)) * 100; return `<tr><td><b>${d}</b></td><td>${b}</td>${[c, e, z].map((x, i) => `<td><input class="inp mini" type="number" min="0" value="${x}" aria-label="${['Certas', 'Erradas', 'Em branco'][i]} em ${d}"></td>`).join('')}<td><b>${c - e}</b></td><td class="${p >= 60 ? '' : 'urg'}">${n1(p)}%</td></tr>` }).join('')}</tbody></table></div>`)}`
  },

  concurso: () => `${cab('Agente de Polícia Federal', 'Resumo do concurso aberto')}${painel('A prova', num([['Banca', 'Cebraspe', 'Certo ou Errado, erro anula acerto'], ['Prova objetiva', '120 itens', 'em 3 blocos'], ['Duração', '4h30', '2 min e 15 s por item'], ['Conteúdo', '10 matérias', '195 tópicos no edital']]))}
    <div class="par">${painel('Peso na prova', `${[['Bloco I, 60 itens', [['Português', 10], ['Direito Administrativo', 5], ['Direito Constitucional', 5], ['Direito Penal e Processual Penal', 10], ['Legislação Especial', 8], ['Direitos Humanos', 6], ['Raciocínio Lógico', 8], ['Estatística', 8]]], ['Bloco II, 36 itens', [['Informática', 36]]], ['Bloco III, 24 itens', [['Contabilidade', 24]]]].map(([g, l]) => `<h3>${g}</h3>${l.map(([d, q]) => `<div class="peso"><span>${d}</span>${barra(q / 36, 'ok')}<b class="n">${q}</b></div>`).join('')}`).join('')}<p class="mu">Itens por matéria estimados pelos dossiês; a distribuição de cada prova pode variar.</p>`)}
    ${painel('O que mais cai', `<p class="mu">Temas com mais tópicos de incidência alta nos dossiês.</p><div class="temas">${linhas([['Informática', 'Redes de Computadores e Protocolos, Banco de Dados e SQL, Segurança da Informação'], ['Contabilidade', 'Balanço Patrimonial, Escrituração e Partidas Dobradas, DRE'], ['Português', 'Concordância, Regência e Crase, Reescrita e Semântica'], ['Legislação Especial', 'Crimes Ambientais e ECA, Lei de Migração, Lei de Drogas'], ['Raciocínio Lógico', 'Proposições e Conectivos, Argumentação, Equivalências']])}</div>`)}</div>`,

  edital: () => `${cab('Edital', 'Agente PF 2025, 195 tópicos')}<section class="painel filtro">${seg('Edital', ['Todos', 'Mais cobrados', 'Não vistos'], 'Todos')}<span class="mu">Incidência alta: 100 tópicos. Média: 21. Baixa: 5.</span></section>
    <section class="painel acord">${disciplinas.map(([d], i) => `<details ${i === 2 ? 'open' : ''}><summary>${ic('seta', 18)}<b>${d}</b><small class="${i === 2 ? 'urg' : ''}">${i === 2 ? 'nível 2, declarado 3' : 'nível 3'}</small>${barra([0.42, 0.2, 0.3, 0.1, 0.05, 0.35, 0.5, 0.26, 0.18][i])}<span class="n">${[42, 20, 30, 10, 5, 35, 50, 26, 18][i]}%</span></summary><ul>${[['Direitos e garantias fundamentais', 80, 'Alta'], ['Direitos sociais, nacionalidade e cidadania', 40, 'Média'], ['Poder Executivo: forma e sistema de governo', 0, 'Média'], ['Defesa do Estado: segurança pública', 0, 'Alta']].slice(0, i === 2 ? 4 : 0).map(([t, p, n]) => `<li><span><b>${t}</b><small>${p >= 80 ? 'Estudo e bateria feitos, falta a revisão' : p ? 'Estudo feito, falta a bateria' : 'Não visto'}</small></span>${seg(t, ['Alta', 'Média', 'Baixa'], n)}<span class="n">${p}%</span></li>`).join('') || '<li class="mu">No app, os tópicos da disciplina aparecem aqui.</li>'}</ul></details>`).join('')}</section>`,

  atualizacoes: () => `${cab('O que há de novo', 'Você usa a 0.6.0, procurou hoje às 22:42')}<section class="painel pronta"><div><h2>Versão nova pronta para instalar</h2><p class="mu">Baixada em segundo plano. Antes de instalar, o Mentor faz um backup dos seus dados.</p></div><div class="acoes">${bt('Reiniciar e atualizar', '', 'bt-p')}${bt('Depois')}</div></section>
    <section class="painel vers">${[['0.5.0', '17 de dezembro', ['O app agora se chama DelogoCon e tem logo novo. Seus dados continuam como estavam.', 'Caderno de erros (Ctrl E): anote cada questão errada com a matéria, o tópico e o motivo.', 'Com o cronômetro correndo, um cartão mostra que ele está ativo quando você vai para outra página.']], ['0.4.0', '17 de dezembro', ['Nova página Concurso: resume a banca, a prova, a duração e o conteúdo.', 'Dá para escolher a PRF, o Cadete da PM-PR e o Delegado da PC-PR.']]].map(([v, d, l]) => `<div><div><h2>${v}</h2><small>${d}</small></div><ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</section>`,

  ajuda: () => `${cab('Ajuda')}<div class="ajuda"><nav class="painel" aria-label="Artigos"><label class="busca">${ic('busca', 18)}<input class="inp" type="search" placeholder="Buscar na ajuda" aria-label="Buscar na ajuda"></label>${[['Planejar', ['Cronograma ou Ciclo', 'Como o Mentor monta a semana', 'Reforços e prazos', 'Modo Atraso e bandeja']], ['Estudar e registrar', ['Cronômetro', 'Caderno de erros', 'As 6 causas de erro', 'Arena de flashcards']], ['Acompanhar', ['Avaliação quinzenal', 'Painéis']]].map(([g, l]) => `<h3>${g}</h3>${l.map((x) => `<button ${x.startsWith('Como') ? 'aria-current="true"' : 'data-nada="1"'}>${x}</button>`).join('')}`).join('')}</nav>
    <article class="painel texto"><h2>Como o Mentor monta a semana</h2><p>Toda segunda-feira, ou quando você pede <b>Regerar semana</b>, o Mentor calcula a semana sozinho, sem IA, seguindo sempre a mesma ordem.</p><h3>Tempo de cada dia</h3><p>A disponibilidade do dia, menos os 15 minutos da Arena.</p><h3>Reforços primeiro</h3><p>Reforços com prazo entram antes de vencer, do mais urgente ao mais folgado.</p><h3>Blocos</h3><p>O resto do dia vira blocos do tamanho escolhido no planejamento. Se sobrar 30 minutos ou mais, a sobra vira um bloco menor.</p><h3>Quanto cada matéria recebe</h3><p>A prioridade da matéria é o peso dela na prova vezes o fator do seu nível. Quanto mais cobrada e mais fraca a matéria, mais blocos.</p></article></div>`
})

const ACOES = {
  seg(v) { const [n, x] = v.split('|'); T.seg[n] = x; if (n === 'Arena' && x === 'Cards') { T.seg[n] = 'Revisar'; avisar('A lista de cards usa as mesmas tabelas do Histórico.') } },
  soma(v) { const [k, d] = v.split('|'); const o = isNaN(k) ? T : T.causas; o[k] = Math.max(0, o[k] + +d) },
  resp(v) { T.resp = v }
}
document.addEventListener('input', (e) => {
  const k = e.target.dataset.range
  if (!k) return
  T[k] = +e.target.value
  e.target.style.setProperty('--v', `${((T[k] - 40) / 45) * 100}%`)
  e.target.nextElementSibling.textContent = `${T[k]}%`
})
document.addEventListener('keydown', (e) => {
  if (E.tela === 'arena' && !T.resp && e.target === document.body && 'ce'.includes(e.key.toLowerCase())) { T.resp = e.key.toLowerCase() === 'c' ? 'Certo' : 'Errado'; desenhar() }
})
desenhar()
