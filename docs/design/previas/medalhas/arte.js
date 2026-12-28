// Prévia: medalhas (insígnias), brevês (desafios), graduações (patentes) e bichos novos. SVG em texto, todo nosso.
let serie = 0
const uid = (p) => `${p}${++serie}`
const rad = (g) => (g * Math.PI) / 180
const n1 = (x) => Math.round(x * 10) / 10

// ───────── relevo: a mesma forma três vezes (sombra, luz, metal) ─────────
const relevo = (forma, m, f = 1) =>
  `<g transform="translate(${1.1 * f} ${1.4 * f})" fill="${m.escuro}" stroke="${m.escuro}">${forma}</g><g transform="translate(${-0.8 * f} ${-0.9 * f})" fill="${m.brilho}" stroke="${m.brilho}">${forma}</g><g fill="${m.meio}" stroke="${m.meio}">${forma}</g>`
const espelho = (s, l) => `${s}<g transform="matrix(-1 0 0 1 ${l} 0)">${s}</g>`

// ───────── ícones das trilhas e dos desafios (traço, 24×24) ─────────
const IC = {
  constancia: '<path d="M8 2v3M16 2v3M3 9h18"/><rect x="3" y="3.5" width="18" height="17.5" rx="2"/><path d="m8.5 15 2.5 2.5 4.5-5"/>',
  horas: '<circle cx="12" cy="13" r="8"/><path d="M12 13l3-3.5M10 2h4M12 2v3"/>',
  questoes: '<path d="M13 5h8M13 12h8M13 19h8"/><path d="m3 17 2 2 4-4M3 7l2 2 4-4"/>',
  pontaria: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/>',
  edital: '<path d="M6 2h8l5 5v15H6zM14 2v5h5M9 12h7M9 16h7"/>',
  reforcos: '<path d="M12 2l8 3v7c0 5-3.500 8-8 10-4.500-2-8-5-8-10V5zM12 8v8M8 12h8"/>',
  arena: '<path d="M12 2 2.500 7 12 12l9.500-5zM2.500 12 12 17l9.500-5M2.500 17 12 22l9.500-5"/>',
  simulados: '<path d="M9 2h6v4H9zM15 4h4v18H5V4h4M9 12h6M9 16h4"/>',
  olho: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  sol: '<path d="M12 3v5M4.500 10.500l2 2M19.500 10.500l-2 2M2 18h20M6 18a6 6 0 0 1 12 0M8 22h8"/>',
  bandeira: '<path d="M5 22V3M5 4c5-3 9 3 14 0v10c-5 3-9-3-14 0"/>'
}

// ───────── medalhas ─────────
/** nível 0 = ainda não ganhou */
const METAIS = [
  { nome: 'a conquistar', brilho: '#a9a7a2', claro: '#8f8d88', meio: '#7d7b77', fundo: '#6b6966', escuro: '#4d4b49' },
  { nome: 'ferro', brilho: '#a8a49d', claro: '#85817a', meio: '#6c6862', fundo: '#4c4945', escuro: '#262422' },
  { nome: 'aço', brilho: '#e3eaf0', claro: '#a9b4be', meio: '#84909b', fundo: '#5b6670', escuro: '#2e363d' },
  { nome: 'bronze', brilho: '#f0c79a', claro: '#c08a56', meio: '#9a6638', fundo: '#6b4323', escuro: '#371f0d' },
  { nome: 'prata', brilho: '#ffffff', claro: '#dfe3e6', meio: '#b4babf', fundo: '#868d93', escuro: '#474d52' },
  { nome: 'ouro', brilho: '#fff0b8', claro: '#e9bf5c', meio: '#c4923a', fundo: '#8d6220', escuro: '#4b310b' }
]
/** cada trilha tem a sua fita: [cor, listra] */
const FITAS = {
  constancia: ['#a5272d', '#d8b45c'], horas: ['#1f3a5f', '#d9dee4'], questoes: ['#2f5a45', '#d8cfa9'], pontaria: ['#22252a', '#b83a34'],
  edital: ['#6b4a2a', '#e2cda4'], reforcos: ['#7a5a1c', '#1d1a14'], arena: ['#4a2f5c', '#d3c3dd'], simulados: ['#8a8f95', '#1f3a5f']
}
const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V']

function asas(m) {
  // penas da ponta para o corpo, em três fileiras
  const pena = (x, y, ang, l, w) => `<path stroke="none" d="M0 ${-w} C${l * 0.5} ${-w * 1.5} ${l * 0.9} ${-w * 0.9} ${l} 0 C${l * 0.85} ${w * 0.9} ${l * 0.4} ${w} 0 ${w}Z" transform="translate(${x} ${y}) rotate(${ang})"/>`
  let s = ''
  for (let i = 0; i < 7; i++) s += relevo(pena(67 - i * 0.5, 148 - i * 3.800, 160 + i * 12.200, 41 - Math.abs(i - 3.500) * 1.500, 4.300), m, 0.8)
  for (let i = 0; i < 5; i++) s += relevo(pena(69 - i * 0.4, 145 - i * 4, 168 + i * 13.500, 23, 4), m, 0.75)
  return espelho(s, 160)
}
function louros(m, cx, cy, rx, ry, de, ate, n, t, l) {
  let s = ''
  for (let i = 0; i < n; i++) {
    const a = de + ((ate - de) * i) / (n - 1)
    const x = cx + rx * Math.cos(rad(a)), y = cy + ry * Math.sin(rad(a))
    const tang = (Math.atan2(ry * Math.cos(rad(a)), -rx * Math.sin(rad(a))) * 180) / Math.PI
    const folha = `M0 0 C${2.500 * t} ${-3 * t} ${7 * t} ${-3 * t} ${10 * t} 0 C${7 * t} ${2.200 * t} ${2.500 * t} ${2.200 * t} 0 0Z`
    for (const d of [-34, 34]) s += relevo(`<path stroke="none" d="${folha}" transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(tang + d)})"/>`, m, 0.5 * t)
  }
  return espelho(s, l)
}
const estrela = (cx, cy, r, pontas = 5, miolo = 0.42) =>
  `M${Array.from({ length: pontas * 2 }, (_, i) => { const q = i % 2 ? r * miolo : r, a = -90 + (180 / pontas) * i; return `${n1(cx + q * Math.cos(rad(a)))} ${n1(cy + q * Math.sin(rad(a)))}` }).join('L')}Z`

function medalha(trilha, nivel, rotulo = '') {
  const m = METAIS[nivel], g = uid('m'), [cor, listra] = nivel ? FITAS[trilha] : ['#8b8986', '#a5a39f']
  const disco = { x: 80, y: 148 }
  const passadores = Array.from({ length: nivel }, (_, i) => relevo(`<rect stroke="none" x="57" y="${8 + i * 9.500}" width="46" height="4.600" rx="1"/>`, m, 0.6)).join('')
  return `<svg class="medalha${nivel ? '' : ' apagada'}" viewBox="0 0 160 216" role="img" aria-label="${rotulo || trilha}, ${nivel ? `nível ${nivel} de 5, ${m.nome}` : 'a conquistar'}">
<defs>
<linearGradient id="${g}f" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset=".18" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".36"/></linearGradient>
<pattern id="${g}t" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 3 3 0" stroke="#000" stroke-opacity=".17" stroke-width=".8"/></pattern>
<linearGradient id="${g}b" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="${m.brilho}"/><stop offset=".35" stop-color="${m.claro}"/><stop offset=".62" stop-color="${m.fundo}"/><stop offset=".85" stop-color="${m.meio}"/><stop offset="1" stop-color="${m.claro}"/></linearGradient>
<radialGradient id="${g}c" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="${m.claro}"/><stop offset=".5" stop-color="${m.meio}"/><stop offset="1" stop-color="${m.fundo}"/></radialGradient>
</defs>
<path d="M52 0H108V56L93 76H67L52 56Z" fill="${cor}"/><path d="M70 0H90V76H70Z" fill="${listra}"/><path d="M75 0H85V76H75Z" fill="${cor}"/>
<path d="M52 0H108V56L93 76H67L52 56Z" fill="url(#${g}t)"/><path d="M52 0H108V56L93 76H67L52 56Z" fill="url(#${g}f)"/><path d="M52 56L67 76M108 56L93 76" stroke="#000" stroke-opacity=".28"/>
${passadores}
<path d="M66 72H94" stroke="${m.escuro}" stroke-width="7" stroke-linecap="round"/><path d="M66 71H94" stroke="url(#${g}b)" stroke-width="5" stroke-linecap="round"/>
<circle cx="80" cy="82" r="8" fill="none" stroke="${m.escuro}" stroke-width="5"/><circle cx="79.500" cy="81.400" r="8" fill="none" stroke="${m.claro}" stroke-width="2.800"/>
<circle cx="81" cy="150" r="65" fill="${m.escuro}"/><circle cx="80" cy="148" r="65" fill="url(#${g}b)"/>
<circle cx="80" cy="148" r="59" fill="${m.escuro}"/><circle cx="80.600" cy="148.800" r="58" fill="${m.claro}"/><circle cx="80" cy="148" r="57.500" fill="url(#${g}c)"/>
<circle cx="80" cy="148" r="54" fill="none" stroke="${m.escuro}" stroke-opacity=".55" stroke-width="1"/><circle cx="80" cy="148" r="54.900" fill="none" stroke="${m.brilho}" stroke-opacity=".5" stroke-width=".7"/>
${asas(m)}
${louros(m, disco.x, 146, 45, 45, 172, 112, 8, 1, 160)}
${relevo(`<path stroke="none" d="${estrela(80, 108, 9)}"/>`, m, 0.8)}
${relevo('<path stroke="none" d="M80 119 L101 124 V146 C101 160 91 169 80 174 C69 169 59 160 59 146 V124Z"/>', m, 1.500)}
<path d="M80 123 L97.500 127.300 V146 C97.500 157.500 89 165.500 80 169.800 C71 165.500 62.500 157.500 62.500 146 V127.300Z" fill="${m.fundo}" stroke="${m.escuro}" stroke-width=".8"/>
<g fill="none" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(66.700 131.500) scale(1.160)" stroke="${m.escuro}">${IC[trilha]}</g><g transform="translate(65.800 130.400) scale(1.160)" stroke="${m.brilho}">${IC[trilha]}</g></g>
${relevo('<path stroke="none" d="M64 182 H96 L100 189 L96 196 H64 L60 189Z"/>', m, 1)}
<text x="80" y="193.600" text-anchor="middle" font-family="Saira, sans-serif" font-weight="700" font-size="12.500" letter-spacing=".8" fill="${m.escuro}">${nivel ? ROMANO[nivel] : '–'}</text>
</svg>`
}

// ───────── brevês emborrachados ─────────
/** [fundo, borda e letras, sombra da borda] */
const BORRACHA = {
  grafite: ['#26282c', '#b9bec4', '#74797f'], petroleo: ['#1d3a45', '#b7cdd4', '#6d8992'], musgo: ['#3b4027', '#cfcda2', '#84835c'],
  vinho: ['#4a2030', '#ddbac6', '#96707d'], areia: ['#5f4a2d', '#ecd9b2', '#a08c66'], tijolo: ['#632b22', '#ecc7b8', '#a37a6c'], marinho: ['#1b2c4a', '#bccbe0', '#6f81a0']
}
function breve({ nome, icone, cor, texto, dificuldade = 0 }) {
  const [f, l, s] = dificuldade ? BORRACHA[cor] : ['#6d6b68', '#a19f9b', '#7f7d79'], g = uid('b')
  const m = { escuro: '#00000088', brilho: '#ffffff66', meio: l }
  const duro = (p, k = 1) => `<g transform="translate(${0.9 * k} ${1.300 * k})" fill="#000" stroke="#000" opacity=".5">${p}</g><g fill="${l}" stroke="${l}">${p}</g><g transform="translate(${-0.35 * k} ${-0.45 * k})" fill="#fff" stroke="#fff" opacity=".22">${p}</g>`
  let folhas = ''
  for (let i = 0; i < 9; i++) {
    const a = 128 + i * 12.500, x = 120 + 45 * Math.cos(rad(a)), y = 60 + 36 * Math.sin(rad(a))
    const t = (Math.atan2(36 * Math.cos(rad(a)), -45 * Math.sin(rad(a))) * 180) / Math.PI
    for (const d of [-32, 30]) folhas += `<path stroke="none" d="M0 0C3 -3.600 8 -3.200 11 0 8 2.600 3 2.600 0 0Z" transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(t + d)})"/>`
  }
  const estrelas = Array.from({ length: dificuldade }, (_, i) => `<path stroke="none" d="${estrela(120 + (i - (dificuldade - 1) / 2) * 12, 20, 5)}"/>`).join('')
  return `<svg class="breve${dificuldade ? '' : ' apagada'}" viewBox="0 0 240 144" role="img" aria-label="Brevê ${nome}, ${dificuldade ? ['', 'Fácil', 'Médio', 'Difícil'][dificuldade] : 'a conquistar'}">
<defs><linearGradient id="${g}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>
<path id="${g}a" d="M26 66 A94 54 0 0 0 214 66"/></defs>
<ellipse cx="121" cy="75" rx="117" ry="68" fill="#000" opacity=".35"/>
<ellipse cx="120" cy="72" rx="117" ry="69" fill="${s}"/><ellipse cx="120" cy="71" rx="116" ry="67.500" fill="${l}"/><ellipse cx="120" cy="71" rx="116" ry="67.500" fill="url(#${g}l)"/>
<ellipse cx="120" cy="71" rx="110" ry="62" fill="#000" opacity=".55"/><ellipse cx="120" cy="72" rx="109.500" ry="61" fill="${f}"/>
<ellipse cx="120" cy="71.500" rx="105.500" ry="57.500" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="2.400"/><ellipse cx="120" cy="70.700" rx="105.500" ry="57.500" fill="none" stroke="${l}" stroke-width="1.500"/>
${duro(espelho(folhas, 240), 0.7)}
${duro(estrelas, 0.7)}
${duro('<path stroke-width="1" stroke-linejoin="round" d="M120 27 C128 31 137 32 145 31 V57 C145 74 133 84 120 90 C107 84 95 74 95 57 V31 C103 32 112 31 120 27Z"/>', 1.300)}
<path d="M120 31.500 C127 34.700 134 35.600 141 35.200 V57 C141 71 131 80 120 85.200 C109 80 99 71 99 57 V35.200 C106 35.600 113 34.700 120 31.500Z" fill="${f}"/>
<g transform="translate(103.800 41) scale(1.350)" fill="none" stroke="${l}" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round">${IC[icone]}</g>
${duro('<path stroke="none" d="M62 85 L74 82 V96 L62 99 L66 92Z M178 85 L166 82 V96 L178 99 L174 92Z"/><path stroke="none" d="M71 80 C104 87 136 87 169 80 V94.500 C136 101.500 104 101.500 71 94.500Z"/>', 1)}
<text x="120" y="96" text-anchor="middle" font-family="Saira, sans-serif" font-weight="700" font-size="11" letter-spacing=".3" fill="${f}">${texto}</text>
<text font-family="Saira, sans-serif" font-weight="700" font-size="12" letter-spacing="${nome.length > 14 ? 0.5 : 1.2}" fill="${l}"><textPath href="#${g}a" startOffset="50%" text-anchor="middle">${nome.toUpperCase()}</textPath></text>
</svg>`
}

// ───────── graduações: luvas de ombro ─────────
const divisa = (y) => `<path stroke="none" d="M26 ${y + 17} L50 ${y} L74 ${y + 17} V${y + 25} L50 ${y + 8.500} L26 ${y + 25}Z"/>`
const estrelaG = (y, r = 12, x = 50) => `<path stroke="none" d="${estrela(x, y, r)}"/>`
const PRATA = METAIS[4], OURO = METAIS[5]
const arco = '<path fill="none" stroke-width="5" d="M27 113 Q50 128 73 113"/>'
const GRADUACOES = [
  { nome: 'Novato', divisas: 0, simbolo: 'uma divisa', arte: () => relevo(divisa(66), PRATA, 1) },
  { nome: 'Vigia', divisas: 3, simbolo: 'duas divisas', arte: () => relevo(divisa(54) + divisa(72), PRATA, 1) },
  { nome: 'Sentinela', divisas: 7, simbolo: 'três divisas e o arco', arte: () => relevo(divisa(38) + divisa(56) + divisa(74), PRATA, 1) + relevoTraco(arco, PRATA) },
  { nome: 'Batedor', divisas: 11, simbolo: 'losango', arte: () => relevo('<path stroke="none" fill-rule="evenodd" d="M50 34 L74 78 L50 122 L26 78Z M50 51 L35 78 L50 105 L65 78Z"/>', PRATA, 1.100) },
  { nome: 'Rastreador', divisas: 18, simbolo: 'uma estrela', arte: () => relevo(estrelaG(78, 19), PRATA, 1.100) },
  { nome: 'Veterano', divisas: 26, simbolo: 'três estrelas', arte: () => relevo(estrelaG(45, 14) + estrelaG(78, 14) + estrelaG(111, 14), PRATA, 1) },
  { nome: 'Guardião', divisas: 35, simbolo: 'sol com escudo e três estrelas, em ouro', arte: () => sol() + relevo(estrelaG(108, 9.500, 28) + estrelaG(118, 9.500, 50) + estrelaG(108, 9.500, 72), OURO, 0.9) }
]
function relevoTraco(p, m) {
  return `<g fill="none"><g transform="translate(1.100 1.400)" stroke="${m.escuro}">${p}</g><g transform="translate(-.8 -.9)" stroke="${m.brilho}">${p}</g><g stroke="${m.meio}">${p}</g></g>`
}
function sol() {
  const raios = `<path stroke="none" d="${estrela(50, 62, 30, 16, 0.72)}"/>`
  return relevo(raios, OURO, 1) + `<circle cx="50" cy="62" r="18" fill="${OURO.fundo}"/>` + relevo('<path stroke="none" d="M50 47 L62 51 V63 C62 71 56 75 50 78 C44 75 38 71 38 63 V51Z"/>', OURO, 0.9) + `<path d="${estrela(50, 62, 7)}" fill="${OURO.escuro}"/>`
}
function graduacao(i, apagada = false) {
  const p = GRADUACOES[i], g = uid('g')
  return `<svg class="graduacao${apagada ? ' apagada' : ''}" viewBox="0 0 100 156" role="img" aria-label="${p.nome}: ${p.simbolo}">
<defs><linearGradient id="${g}p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2d4152"/><stop offset=".5" stop-color="#1c2b38"/><stop offset="1" stop-color="#121d27"/></linearGradient>
<pattern id="${g}t" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0L4 4M4 0L0 4" stroke="#fff" stroke-opacity=".045" stroke-width=".8"/></pattern></defs>
<path d="M7 5H93V151H7Z" fill="#0b1218"/><path d="M5 3H91V149H5Z" fill="${i === 6 ? OURO.meio : '#9aa5ae'}"/><path d="M7.500 5.500H88.500V146.500H7.500Z" fill="url(#${g}p)"/><path d="M7.500 5.500H88.500V146.500H7.500Z" fill="url(#${g}t)"/>
<g transform="translate(-2 -2)">${p.arte()}</g></svg>`
}

// ───────── bichos ─────────
const par = (s) => espelho(s, 120)
const BICHOS = {
  caramelo: ['Vira-lata caramelo', '#3f4d43', `${par('<path d="M38 32 L18 40 L15 66 L27 78 L38 58Z" fill="#8c5826"/><path d="M36 38 L22 44 L20 62 L28 70Z" fill="#744619"/>')}<path d="M60 20 L82 28 L94 50 L88 76 L74 102 H46 L32 76 L26 50 L38 28Z" fill="#cf9047"/><path d="M60 20 L82 28 L94 50 L88 76 L74 102 H60Z" fill="#b67937"/><path d="M60 20 L66 46 L60 58 L54 46Z" fill="#e6bd84"/><path d="M60 56 L74 66 L78 88 L68 102 H52 L42 88 L46 66Z" fill="#efd3a4"/><path d="M60 56 L74 66 L78 88 L68 102 H60Z" fill="#dfbd88"/>${par('<circle cx="43.500" cy="54" r="6" fill="#1f1209"/><circle cx="41.800" cy="51.800" r="1.900" fill="#fff"/><path d="M36 43 L48 41" stroke="#93602a" stroke-width="3"/>')}<path d="M55 90 H65 V101 L60 106 L55 101Z" fill="#c8606a"/><path d="M60 78 V89 M48 86 L60 90 L72 86" stroke="#4a2c14" stroke-width="2.600" fill="none"/><path d="M50 66 H70 L67 75 L60 79 L53 75Z" fill="#1d120a"/><path d="M53 68 H60 V70 H54Z" fill="#5b4a3d"/>`],
  mico: ['Mico-leão-dourado', '#2f4636', `<path d="M60 8 L72 15 L88 17 L96 32 L108 46 L104 64 L107 82 L92 92 L82 108 L60 104 L38 108 L28 92 L13 82 L16 64 L12 46 L24 32 L32 17 L48 15Z" fill="#d97f24"/><path d="M60 8 L72 15 L88 17 L96 32 L108 46 L104 64 L107 82 L92 92 L82 108 L60 104Z" fill="#bd6616"/>${par('<path d="M48 15 L46 36 L32 17Z M24 32 L37 46 L12 46Z M16 64 L34 66 L13 82Z M28 92 L42 86 L38 108Z" fill="#f0a848"/>')}<path d="M60 34 L78 42 L84 60 L76 84 L60 94 L44 84 L36 60 L42 42Z" fill="#a4765c"/><path d="M60 34 L78 42 L84 60 L76 84 L60 94Z" fill="#8d6049"/><path d="M60 34 L70 40 L60 54 L50 40Z" fill="#d97f24"/>${par('<path d="M41 54 L54 55 L53 65 L44 66Z" fill="#20120a"/><circle cx="48.500" cy="60" r="3.600" fill="#c98a3a"/><circle cx="48.500" cy="60" r="1.800" fill="#0d0704"/><path d="M53 74 L58 74 L57 78Z" fill="#33190d"/>')}<path d="M50 84 L60 87 L70 84" stroke="#33190d" stroke-width="2.600" fill="none"/>`],
  tucano: ['Tucano-toco', '#2c4650', `<path d="M16 120 L18 84 L20 48 L34 26 L56 20 L74 32 L78 54 L70 88 L76 120Z" fill="#1a1c20"/><path d="M34 26 L56 20 L74 32 L76 44 L46 34Z" fill="#2c3036"/><path d="M54 62 L78 60 L73 88 L58 104 L42 92 L42 72Z" fill="#f5f1e6"/><path d="M78 60 L73 88 L58 104 L62 76Z" fill="#dcd6c6"/><path d="M70 34 L92 28 L108 36 L115 54 L112 76 L104 62 L90 58 L72 60Z" fill="#f29a22"/><path d="M72 60 L74 50 L98 50 L112 76 L104 62 L90 58Z" fill="#d1701a"/><path d="M108 36 L115 54 L112 76 L105 60 L103 44Z" fill="#17181b"/><path d="M70 34 L75 33 L76 60 L71 60Z" fill="#17181b"/><path d="M46 40 L56 36 L64 42 L64 52 L55 57 L46 51Z" fill="#e88420"/><circle cx="55" cy="46.500" r="6" fill="#2f6ea3"/><circle cx="55" cy="46.500" r="3.200" fill="#0c0d0f"/><circle cx="53.800" cy="45.200" r="1.100" fill="#fff"/>`],
  jacare: ['Jacaré-do-pantanal', '#4b4634', `${par('<path d="M24 46 L28 26 L42 20 L54 30 L54 46Z" fill="#6f8a4c"/><path d="M29 43 L31 31 L41 26 L49 34 L49 43Z" fill="#dcc34e"/><path d="M38 28 L42 28 L42 43 L38 43Z" fill="#14170c"/>')}<path d="M24 44 L52 38 H68 L96 44 L98 60 L86 74 L90 96 L78 110 H42 L30 96 L34 74 L22 60Z" fill="#647d44"/><path d="M60 38 H68 L96 44 L98 60 L86 74 L90 96 L78 110 H60Z" fill="#526937"/><path d="M52 44 H68 L72 58 L66 80 H54 L48 58Z" fill="#7c9857"/><path d="M60 44 H68 L72 58 L66 80 H60Z" fill="#6b8649"/>${par('<path d="M46 84 L55 82 L54 89 L47 90Z" fill="#1e2513"/><path d="M31 95 L36 95 L35 103Z M39 97 L45 97 L43 106Z M49 98 L55 98 L52 107Z" fill="#f4efdc"/><path d="M30 60 l7 -2 1 6 -5 1Z M37 70 l6 -2 1 6 -5 1Z M28 51 l6 -1 0 5 -5 0Z" fill="#46592e"/>')}<path d="M30 95 C44 98 76 98 90 95" stroke="#28331a" stroke-width="2.800" fill="none"/>`],
  preguica: ['Bicho-preguiça', '#40503a', `<path d="M60 14 L76 17 L92 28 L102 48 L100 74 L90 96 L76 110 H44 L30 96 L20 74 L18 48 L28 28 L44 17Z" fill="#8d7a5f"/><path d="M60 14 L76 17 L92 28 L102 48 L100 74 L90 96 L76 110 H60Z" fill="#766449"/>${par('<path d="M44 17 L42 34 L28 28Z M18 48 L30 52 L20 74Z M30 96 L38 90 L44 110Z" fill="#a4906f"/>')}<path d="M60 32 L78 37 L90 54 L86 78 L74 94 H46 L34 78 L30 54 L42 37Z" fill="#ead9b8"/><path d="M60 32 L78 37 L90 54 L86 78 L74 94 H60Z" fill="#d8c49e"/>${par('<path d="M55 52 L52 64 L34 77 L30 66 L38 54Z" fill="#5e4630"/><circle cx="45" cy="60" r="5" fill="#17100a"/><circle cx="43.600" cy="58.400" r="1.500" fill="#fff"/>')}<path d="M50 66 H70 L67 75 L60 78 L53 75Z" fill="#2b1d12"/><path d="M42 82 C50 90 70 90 78 82" stroke="#4a3522" stroke-width="2.800" fill="none" stroke-linecap="round"/>`]
}
const bicho = (id, t = 96) => `<svg class="bicho" width="${t}" height="${t}" viewBox="0 0 120 120" role="img" aria-label="${BICHOS[id][0]}"><path d="M0 0H120V120H0Z" fill="${BICHOS[id][1]}"/>${BICHOS[id][2]}</svg>`
