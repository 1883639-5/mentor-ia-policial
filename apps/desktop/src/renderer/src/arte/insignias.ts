// SPEC 4.15 — medalhas das trilhas, brevês dos desafios e luvas das graduações. SVG em texto, todo nosso.
import type { IdLendario, IdTrilha, TipoDesafio } from '@pf/core-engine'

let serie = 0
const uid = (p: string) => `${p}${++serie}`
const rad = (g: number) => (g * Math.PI) / 180
const n1 = (x: number) => Math.round(x * 10) / 10

// ───────── relevo: a mesma forma três vezes (sombra, luz, metal) ─────────
type Metal = { brilho: string; claro: string; meio: string; fundo: string; escuro: string }
const relevo = (forma: string, m: Metal, f = 1) =>
  `<g transform="translate(${1.1 * f} ${1.4 * f})" fill="${m.escuro}" stroke="${m.escuro}">${forma}</g><g transform="translate(${-0.8 * f} ${-0.9 * f})" fill="${m.brilho}" stroke="${m.brilho}">${forma}</g><g fill="${m.meio}" stroke="${m.meio}">${forma}</g>`
const espelho = (s: string, l: number) => `${s}<g transform="matrix(-1 0 0 1 ${l} 0)">${s}</g>`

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
  volta: '<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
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
  bandeira: '<path d="M5 22V3M5 4c5-3 9 3 14 0v10c-5 3-9-3-14 0"/>'
}

// ───────── medalhas ─────────
/** nível 0 = ainda não ganhou */
const METAIS: (Metal & { nome: string })[] = [
  { nome: 'a conquistar', brilho: '#a9a7a2', claro: '#8f8d88', meio: '#7d7b77', fundo: '#6b6966', escuro: '#4d4b49' },
  { nome: 'ferro', brilho: '#a8a49d', claro: '#85817a', meio: '#6c6862', fundo: '#4c4945', escuro: '#262422' },
  { nome: 'aço', brilho: '#e3eaf0', claro: '#a9b4be', meio: '#84909b', fundo: '#5b6670', escuro: '#2e363d' },
  { nome: 'bronze', brilho: '#f0c79a', claro: '#c08a56', meio: '#9a6638', fundo: '#6b4323', escuro: '#371f0d' },
  { nome: 'prata', brilho: '#ffffff', claro: '#dfe3e6', meio: '#b4babf', fundo: '#868d93', escuro: '#474d52' },
  { nome: 'ouro', brilho: '#fff0b8', claro: '#e9bf5c', meio: '#c4923a', fundo: '#8d6220', escuro: '#4b310b' }
]
/** cada trilha tem a sua fita: [cor, listra] */
const FITAS: Record<IdTrilha, [string, string]> = {
  constancia: ['#a5272d', '#d8b45c'], horas: ['#1f3a5f', '#d9dee4'], questoes: ['#2f5a45', '#d8cfa9'], pontaria: ['#22252a', '#b83a34'],
  edital: ['#6b4a2a', '#e2cda4'], reforcos: ['#7a5a1c', '#1d1a14'], arena: ['#4a2f5c', '#d3c3dd'], simulados: ['#8a8f95', '#1f3a5f']
}
const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V']

function asas(m: Metal): string {
  // penas da ponta para o corpo, em três fileiras
  const pena = (x: number, y: number, ang: number, l: number, w: number) => `<path stroke="none" d="M0 ${-w} C${l * 0.5} ${-w * 1.5} ${l * 0.9} ${-w * 0.9} ${l} 0 C${l * 0.85} ${w * 0.9} ${l * 0.4} ${w} 0 ${w}Z" transform="translate(${x} ${y}) rotate(${ang})"/>`
  let s = ''
  for (let i = 0; i < 7; i++) s += relevo(pena(67 - i * 0.5, 148 - i * 3.800, 160 + i * 12.200, 41 - Math.abs(i - 3.500) * 1.500, 4.300), m, 0.8)
  for (let i = 0; i < 5; i++) s += relevo(pena(69 - i * 0.4, 145 - i * 4, 168 + i * 13.500, 23, 4), m, 0.75)
  return espelho(s, 160)
}
function louros(m: Metal, cx: number, cy: number, rx: number, ry: number, de: number, ate: number, n: number, t: number, l: number): string {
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
const estrela = (cx: number, cy: number, r: number, pontas = 5, miolo = 0.42) =>
  `M${Array.from({ length: pontas * 2 }, (_, i) => { const q = i % 2 ? r * miolo : r, a = -90 + (180 / pontas) * i; return `${n1(cx + q * Math.cos(rad(a)))} ${n1(cy + q * Math.sin(rad(a)))}` }).join('L')}Z`

/** nivel 0 = ainda não ganhou. nova = anima o último passador entrando na fita. */
export function svgMedalha(trilha: IdTrilha, nivel: number, nova = false, rotulo = ''): string {
  const m = METAIS[nivel]!, g = uid('m'), [cor, listra] = nivel ? FITAS[trilha] : ['#8b8986', '#a5a39f']
  const disco = { x: 80, y: 148 }
  const passadores = Array.from({ length: nivel }, (_, i) => `<g${nova && i === nivel - 1 ? ' class="passador-novo"' : ''}>${relevo(`<rect stroke="none" x="57" y="${8 + i * 9.500}" width="46" height="4.600" rx="1"/>`, m, 0.6)}</g>`).join('')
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
  vinho: ['#4a2030', '#ddbac6', '#96707d'], areia: ['#5f4a2d', '#ecd9b2', '#a08c66'], tijolo: ['#632b22', '#ecc7b8', '#a37a6c'], marinho: ['#1b2c4a', '#bccbe0', '#6f81a0'],
  cobre: ['#5a3218', '#f0cfae', '#a8805c'], gelo: ['#36434e', '#d3dfe8', '#8494a1'], ameixa: ['#35234a', '#cfc0e2', '#85749b']
} satisfies Record<string, [string, string, string]>
/** O desenho sai do tipo do desafio; o lendário tem o seu (svgLendario). */
type TipoSemanal = Exclude<TipoDesafio, 'lendario'>
const BREVES: Record<TipoSemanal, { icone: keyof typeof IC; cor: keyof typeof BORRACHA }> = {
  questoes: { icone: 'questoes', cor: 'tijolo' },
  atencao: { icone: 'olho', cor: 'petroleo' },
  manha: { icone: 'sol', cor: 'areia' },
  reforcos: { icone: 'reforcos', cor: 'marinho' },
  semana: { icone: 'constancia', cor: 'musgo' },
  arena: { icone: 'arena', cor: 'vinho' },
  terreno: { icone: 'bandeira', cor: 'grafite' },
  retorno: { icone: 'volta', cor: 'cobre' },
  mira: { icone: 'pontaria', cor: 'grafite' },
  marcha: { icone: 'marcha', cor: 'musgo' },
  ordem: { icone: 'ordem', cor: 'musgo' },
  pontocego: { icone: 'cego', cor: 'vinho' },
  volume: { icone: 'fogo', cor: 'tijolo' },
  varredura: { icone: 'bussola', cor: 'petroleo' },
  ronda: { icone: 'ronda', cor: 'ameixa' },
  memoria: { icone: 'raio', cor: 'ameixa' },
  prova: { icone: 'simulados', cor: 'gelo' },
  leitura: { icone: 'livro', cor: 'areia' },
  bandeira: { icone: 'fincada', cor: 'marinho' }
}
/** dificuldade 0 = ainda não ganhou: apagado e sem estrelas */
export function svgBreve({ tipo, nome, texto, dificuldade }: { tipo: TipoSemanal; nome: string; texto: string; dificuldade: 0 | 1 | 2 | 3 }): string {
  const { icone, cor } = BREVES[tipo]
  const [f, l, s] = dificuldade ? BORRACHA[cor] : ['#6d6b68', '#a19f9b', '#7f7d79'], g = uid('b')
  const duro = (p: string, k = 1) => `<g transform="translate(${0.9 * k} ${1.300 * k})" fill="#000" stroke="#000" opacity=".5">${p}</g><g fill="${l}" stroke="${l}">${p}</g><g transform="translate(${-0.35 * k} ${-0.45 * k})" fill="#fff" stroke="#fff" opacity=".22">${p}</g>`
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
const divisa = (y: number) => `<path stroke="none" d="M26 ${y + 17} L50 ${y} L74 ${y + 17} V${y + 25} L50 ${y + 8.500} L26 ${y + 25}Z"/>`
const estrelaG = (y: number, r = 12, x = 50) => `<path stroke="none" d="${estrela(x, y, r)}"/>`
const PRATA = METAIS[4]!, OURO = METAIS[5]!
const arco = '<path fill="none" stroke-width="5" d="M27 113 Q50 128 73 113"/>'
/** Na ordem de PATENTES (6.24). */
const GRADUACOES: { nome: string; simbolo: string; arte: () => string }[] = [
  { nome: 'Novato', simbolo: 'uma divisa', arte: () => relevo(divisa(66), PRATA, 1) },
  { nome: 'Vigia', simbolo: 'duas divisas', arte: () => relevo(divisa(54) + divisa(72), PRATA, 1) },
  { nome: 'Sentinela', simbolo: 'três divisas e o arco', arte: () => relevo(divisa(38) + divisa(56) + divisa(74), PRATA, 1) + relevoTraco(arco, PRATA) },
  { nome: 'Batedor', simbolo: 'losango', arte: () => relevo('<path stroke="none" fill-rule="evenodd" d="M50 34 L74 78 L50 122 L26 78Z M50 51 L35 78 L50 105 L65 78Z"/>', PRATA, 1.100) },
  { nome: 'Rastreador', simbolo: 'uma estrela', arte: () => relevo(estrelaG(78, 19), PRATA, 1.100) },
  { nome: 'Veterano', simbolo: 'três estrelas', arte: () => relevo(estrelaG(45, 14) + estrelaG(78, 14) + estrelaG(111, 14), PRATA, 1) },
  { nome: 'Guardião', simbolo: 'sol com escudo e três estrelas, em ouro', arte: () => sol() + relevo(estrelaG(108, 9.500, 28) + estrelaG(118, 9.500, 50) + estrelaG(108, 9.500, 72), OURO, 0.9) }
]
function relevoTraco(p: string, m: Metal): string {
  return `<g fill="none"><g transform="translate(1.100 1.400)" stroke="${m.escuro}">${p}</g><g transform="translate(-.8 -.9)" stroke="${m.brilho}">${p}</g><g stroke="${m.meio}">${p}</g></g>`
}
function sol(): string {
  const raios = `<path stroke="none" d="${estrela(50, 62, 30, 16, 0.72)}"/>`
  return relevo(raios, OURO, 1) + `<circle cx="50" cy="62" r="18" fill="${OURO.fundo}"/>` + relevo('<path stroke="none" d="M50 47 L62 51 V63 C62 71 56 75 50 78 C44 75 38 71 38 63 V51Z"/>', OURO, 0.9) + `<path d="${estrela(50, 62, 7)}" fill="${OURO.escuro}"/>`
}
export function svgGraduacao(i: number, apagada = false): string {
  const p = GRADUACOES[i]!, g = uid('g')
  return `<svg class="graduacao${apagada ? ' apagada' : ''}" viewBox="0 0 100 156" role="img" aria-label="${p.nome}: ${p.simbolo}">
<defs><linearGradient id="${g}p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2d4152"/><stop offset=".5" stop-color="#1c2b38"/><stop offset="1" stop-color="#121d27"/></linearGradient>
<pattern id="${g}t" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0L4 4M4 0L0 4" stroke="#fff" stroke-opacity=".045" stroke-width=".8"/></pattern></defs>
<path d="M7 5H93V151H7Z" fill="#0b1218"/><path d="M5 3H91V149H5Z" fill="${i === 6 ? OURO.meio : '#9aa5ae'}"/><path d="M7.500 5.500H88.500V146.500H7.500Z" fill="url(#${g}p)"/><path d="M7.500 5.500H88.500V146.500H7.500Z" fill="url(#${g}t)"/>
<g transform="translate(-2 -2)">${p.arte()}</g></svg>`
}

// ───────── lendários: escudo, asas e ouro, com o ano ─────────
const LENDARIOS_ARTE: Record<IdLendario, { icone: keyof typeof IC; cor: string; nome: string; ano: number }> = {
  'alvorada-2027': { icone: 'sol', cor: '#6a3a12', nome: 'Alvorada', ano: 2027 },
  'folia-2027': { icone: 'mascara', cor: '#4a1f4d', nome: 'Plantão da folia', ano: 2027 },
  'tiradentes-2027': { icone: 'triangulo', cor: '#6b1d22', nome: 'Tiradentes', ano: 2027 },
  'inverno-2027': { icone: 'neve', cor: '#23445c', nome: 'Campanha de inverno', ano: 2027 },
  'setembro-2027': { icone: 'espada', cor: '#2b2f36', nome: 'Sete de setembro', ano: 2027 },
  'guarda-2027': { icone: 'ampulheta', cor: '#1b2c4a', nome: 'Última guarda', ano: 2027 }
}
export function svgLendario({ id, apagado = false }: { id: IdLendario; apagado?: boolean }): string {
  const { icone, cor, nome, ano } = LENDARIOS_ARTE[id]
  const O = apagado ? METAIS[0]! : OURO, g = uid('l'), f = apagado ? '#5d5b58' : cor
  const escudo = 'M120 26 C132 33 146 35 160 34 V82 C160 108 142 124 120 134 C98 124 80 108 80 82 V34 C94 35 108 33 120 26Z'
  const dentro = 'M120 35 C131 41 142 43 152 42.500 V82 C152 102 138 116 120 125 C102 116 88 102 88 82 V42.500 C98 43 109 41 120 35Z'
  const larg = Math.max(120, nome.length * 9.200 + 26), a = 120 - larg / 2, b = 120 + larg / 2
  return `<svg class="lendario${apagado ? ' apagada' : ''}" viewBox="0 0 240 182" role="img" aria-label="Brevê lendário ${nome}, ${ano}">
<defs><radialGradient id="${g}r" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient></defs>
<g transform="translate(-8 -126) scale(1.600)">${asas(O)}</g>
${relevo(`<path stroke="none" d="${escudo}"/>`, O, 1.600)}
<path d="${dentro}" fill="${f}" stroke="${O.escuro}" stroke-width="1.200"/><path d="${dentro}" fill="url(#${g}r)"/>
${relevo(`<path stroke="none" d="${estrela(120, 16, 11)}"/>`, O, 1)}
<g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(97.300 53.500) scale(1.950)" stroke="#000" stroke-opacity=".55">${IC[icone]}</g><g transform="translate(96.600 52) scale(1.950)" stroke="${O.brilho}">${IC[icone]}</g></g>
${relevo(`<path stroke="none" d="M${a} 126 H${b} L${b + 9} 137 L${b} 148 H${a} L${a - 9} 137Z"/>`, O, 1.200)}
<text x="120" y="141.500" text-anchor="middle" font-family="Saira, sans-serif" font-weight="700" font-size="12.500" letter-spacing="1" fill="${O.escuro}">${nome.toUpperCase()}</text>
${relevo('<path stroke="none" d="M96 153 H144 L149 162 L144 171 H96 L91 162Z"/>', O, 1)}
<text x="120" y="166.500" text-anchor="middle" font-family="Saira, sans-serif" font-weight="700" font-size="13" letter-spacing="2" fill="${O.escuro}">${ano}</text>
</svg>`
}
