// Insígnias (metal fosco, divisas = nível), brasões de desafio (bordado) e avatares. SVG em texto, todo nosso.
import type { Tecido } from '@pf/core-engine'

export type IdAvatar = 'pastor' | 'onca' | 'lobo' | 'harpia' | 'capivara'

export const ICONES: Record<string, string> = {
 "briefing": "<path d=\"M12 3v6\"/><path d=\"M16 17a4 4 0 0 0-8 0\"/><path d=\"m19.07 9.93-1.41 1.41\"/><path d=\"M2 17h2\"/><path d=\"M20 17h2\"/><path d=\"M22 21H2\"/><path d=\"m4.93 9.93 1.41 1.41\"/><path d=\"m9 6 3-3 3 3\"/>",
 "semana": "<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M8 13h.01\"/><path d=\"M12 13h.01\"/><path d=\"M16 13h.01\"/><path d=\"M8 17h.01\"/><path d=\"M12 17h.01\"/><path d=\"M16 17h.01\"/>",
 "foco": "<line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\"/><line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\"/><circle cx=\"12\" cy=\"14\" r=\"8\"/>",
 "arena": "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>",
 "paineis": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/><path d=\"M18 17V9\"/><path d=\"M13 17V5\"/><path d=\"M8 17v-3\"/>",
 "materiais": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><circle cx=\"11.5\" cy=\"14.5\" r=\"2.5\"/><path d=\"M13.3 16.3 15 18\"/>",
 "historico": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/><path d=\"M12 7v5l4 2\"/>",
 "bateria": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"m9 14 2 2 4-4\"/>",
 "erros": "<path d=\"M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4\"/><path d=\"M2 6h4\"/><path d=\"M2 10h4\"/><path d=\"M2 14h4\"/><path d=\"M2 18h4\"/><path d=\"M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z\"/>",
 "simulados": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>",
 "concurso": "<path d=\"M10 18v-7\"/><path d=\"M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z\"/><path d=\"M14 18v-7\"/><path d=\"M18 18v-7\"/><path d=\"M3 22h18\"/><path d=\"M6 18v-7\"/>",
 "edital": "<path d=\"M11 5h10\"/><path d=\"M11 12h10\"/><path d=\"M11 19h10\"/><path d=\"M4 4h1v5\"/><path d=\"M4 9h2\"/><path d=\"M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02\"/>",
 "config": "<path d=\"M10 5H3\"/><path d=\"M12 19H3\"/><path d=\"M14 3v4\"/><path d=\"M16 17v4\"/><path d=\"M21 12h-9\"/><path d=\"M21 19h-5\"/><path d=\"M21 5h-7\"/><path d=\"M8 10v4\"/><path d=\"M8 12H3\"/>",
 "atualizacoes": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>",
 "ajuda": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5\"/><path d=\"M12 17h.01\"/>",
 "check": "<path d=\"M20 6 9 17l-5-5\"/>",
 "play": "<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"/>",
 "pause": "<rect x=\"14\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/><rect x=\"5\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/>",
 "seta": "<path d=\"m9 18 6-6-6-6\"/>",
 "baixo": "<path d=\"m6 9 6 6 6-6\"/>",
 "sol": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/>",
 "lua": "<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\"/>",
 "busca": "<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>",
 "alerta": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/>",
 "desfazer": "<path d=\"M9 14 4 9l5-5\"/><path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11\"/>",
 "menu": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18\"/>",
 "teoria": "<path d=\"M12 5v16\"/><path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\"/>",
 "questoes": "<path d=\"M13 5h8\"/><path d=\"M13 12h8\"/><path d=\"M13 19h8\"/><path d=\"m3 17 2 2 4-4\"/><path d=\"m3 7 2 2 4-4\"/>",
 "mapeamento": "<path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\"/><path d=\"M15 5.764v15\"/><path d=\"M9 3.236v15\"/>",
 "lei": "<path d=\"M12 3v18\"/><path d=\"m19 8 3 8a5 5 0 0 1-6 0zV7\"/><path d=\"M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1\"/><path d=\"m5 8 3 8a5 5 0 0 1-6 0zV7\"/><path d=\"M7 21h10\"/>",
 "revisao": "<path d=\"m17 2 4 4-4 4\"/><path d=\"M3 11v-1a4 4 0 0 1 4-4h14\"/><path d=\"m7 22-4-4 4-4\"/><path d=\"M21 13v1a4 4 0 0 1-4 4H3\"/>",
 "reforco": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"M12 8v4\"/><path d=\"M12 16h.01\"/>"
}

Object.assign(ICONES, {
  conquistas: '<path d="m5 9 7-5 7 5"/><path d="m5 14 7-5 7 5"/><path d="m5 19 7-5 7 5"/>',
  alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  trocar: '<path d="M4 9h14l-4-4"/><path d="M20 15H6l4 4"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  foto: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.2"/>', mentor: '<path d="M5 4l3 3h8l3-3v9a7 7 0 0 1-14 0z"/><circle cx="9" cy="11" r="1.6"/><circle cx="15" cy="11" r="1.6"/><path d="M11 15l1 1 1-1"/>',
  bandeira: '<path d="M6 21V4h12l-3 4 3 4H6"/>'
})
// metal por nível: [placa, sombra, divisa, gravação]
const METAL: (readonly [string, string, string, string] | null)[] = [
  null,
  ['#6f6a63', '#57534d', '#c9c3b9', '#f1ede6'], // ferro
  ['#7d8791', '#626b74', '#dde2e7', '#ffffff'], // aço
  ['#95613a', '#774c2c', '#e8bd94', '#fff1e4'], // bronze
  ['#a9adb1', '#8b9095', '#31363b', '#1d2125'], // prata
  ['#c08a33', '#9c6d22', '#2b1f0a', '#1d1506'] // ouro velho
]
const PLACA = 'M16 4 H104 L116 16 V88 L60 136 L4 88 V16Z'
/** nivel 0 = bloqueada. nova = anima a última divisa entrando. */
/** A trilha tem um nome, o desenho dela pode ter outro. */
const ICONE_DA_TRILHA: Record<string, string> = { constancia: 'semana', horas: 'foco', pontaria: 'alvo', reforcos: 'reforco' }

export function svgInsignia(icone: string, nivel: number, nova = false, rotulo = ''): string {
  const m = METAL[nivel] ?? null
  const v = [0, 1, 2, 3, 4].map((i) => {
    const y = 60 + i * 11, on = i < nivel
    // cada divisa acompanha a ponta da placa e encurta conforme desce
    const c = Math.max(0, y + 8 - 84) * 1.17, a = 14 + c, b = 106 - c
    const pts = `M${a} ${y} L60 ${y + (60 - a) * 0.62} L${b} ${y} V${y + 5} L60 ${y + 5 + (60 - a) * 0.62} L${a} ${y + 5}Z`
    return `<path class="in-d ${on ? 'on' : ''} ${nova && i === nivel - 1 ? 'nova' : ''}" d="${pts}" ${m && on ? `fill="${m[2]}"` : ''}/>`
  }).join('')
  return `<svg class="insignia ${m ? '' : 'bloq'}" viewBox="0 0 120 140" role="img" aria-label="${rotulo || 'Insígnia'}, ${nivel ? `nível ${nivel} de 5` : 'bloqueada'}">
    <path class="in-p" d="${PLACA}" ${m ? `fill="${m[0]}"` : ''}/>${m ? `<path d="M60 4 H104 L116 16 V88 L60 136Z" fill="${m[1]}"/>` : ''}
    <g transform="translate(39 12) scale(1.75)" fill="none" stroke="${m ? m[3] : 'currentColor'}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONES[ICONE_DA_TRILHA[icone] ?? icone]}</g>${v}</svg>`
}
// brasão de desafio: remendo bordado. Cores de tecido, foscas.
const TECIDO: Record<Tecido, [string, string]> = { tijolo: ['#7c3a30', '#e9c9b8'], petroleo: ['#2c4a55', '#c9dbe0'], musgo: ['#555233', '#e3dfbd'], vinho: ['#5b2d3f', '#e6c8d3'], areia: ['#8b6f47', '#f7ead2'], grafite: ['#3b3d42', '#d9dbe0'] }
export const svgRemendo = (icone: string, tec: Tecido, texto: string, rot = ''): string => {
  const [f, l] = TECIDO[tec]
  return `<svg class="remendo" viewBox="0 0 120 120" role="img" aria-label="Brasão ${rot}"><path d="M38 4 H82 L116 38 V82 L82 116 H38 L4 82 V38Z" fill="${f}"/><path d="M41 11 H79 L109 41 V79 L79 109 H41 L11 79 V41Z" fill="none" stroke="${l}" stroke-width="2.2" stroke-dasharray="5 3.4"/><g transform="translate(37 20) scale(1.92)" fill="none" stroke="${l}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONES[icone]}</g><path d="M14 76 H106 V94 H14Z" fill="${l}"/><text x="60" y="90" text-anchor="middle" font-family="Saira" font-weight="700" font-size="14.5" fill="${f}">${texto}</text></svg>`
}
// avatares do aluno: bichos brasileiros e o cão policial, mesma geometria das corujas
const par = (s: string): string => `${s}<g transform="matrix(-1 0 0 1 120 0)">${s}</g>`
const meia = (d: string, c: string): string => `<path d="${d}" fill="${c}"/>`
export const AVATARES: Record<IdAvatar, [string, string, string]> = {
  pastor: ['Pastor-alemão', '#39434c', `${par('<path d="M34 50 L24 10 L52 32Z" fill="#3a2a1e"/><path d="M36 44 L30 20 L46 34Z" fill="#b07a4a"/>')}<path d="M60 26 L92 42 L92 68 L76 92 L60 104 L44 92 L28 68 L28 42Z" fill="#b5804b"/>${meia('M60 26 L92 42 L92 68 L76 92 L60 104Z', '#9a6938')}<path d="M60 26 L84 38 L70 58 L72 90 L60 104 L48 90 L50 58 L36 38Z" fill="#33261c"/>${par('<path d="M36 54 L50 58 L46 64 L38 61Z" fill="#17120e"/>')}<path d="M51 80 H69 L60 90Z" fill="#0f0c09"/>`],
  onca: ['Onça-pintada', '#4a3f2c', `${par('<path d="M28 40 L26 20 L46 24Z" fill="#8b5d22"/><path d="M31 36 L31 26 L41 28Z" fill="#2a1d10"/>')}<path d="M60 22 L90 34 L96 64 L80 94 L60 102 L40 94 L24 64 L30 34Z" fill="#d09a45"/>${meia('M60 22 L90 34 L96 64 L80 94 L60 102Z', '#b78234')}<path d="M60 66 L80 76 L76 92 L60 101 L44 92 L40 76Z" fill="#f2e6d2"/>${par('<path d="M34 54 L52 60 L46 67 L37 64Z" fill="#1c140b"/><path d="M41 58 L47 60 L44 64Z" fill="#d7d07a"/><path d="M42 34 l6 -3 3 5 -6 4Z M33 44 l5 -3 2 5 -5 2Z M28 60 l5 2 -1 6 -4 -3Z M33 74 l5 1 1 6 -5 -2Z M53 42 l4 3 -1 6 -4 -3Z" fill="#3a2613"/>')}<path d="M50 70 H70 L60 80Z" fill="#7a3b2e"/><path d="M60 80 V88 L52 92 M60 88 L68 92" stroke="#3a2613" stroke-width="2.4" fill="none"/>`],
  lobo: ['Lobo-guará', '#3d4a44', `${par('<path d="M40 48 L18 4 L54 34Z" fill="#8f4a26"/><path d="M40 42 L27 15 L48 34Z" fill="#f0e2d0"/>')}<path d="M60 30 L86 46 L84 64 L66 104 H54 L36 64 L34 46Z" fill="#c26a34"/>${meia('M60 30 L86 46 L84 64 L66 104 H60Z', '#a65627')}${par('<path d="M36 62 L50 72 L54 100 L46 84Z" fill="#f0e2d0"/><path d="M40 54 L54 60 L50 65 L43 62Z" fill="#1c120c"/>')}<path d="M54 74 H66 L68 98 L60 106 L52 98Z" fill="#2a1b13"/>`],
  harpia: ['Harpia', '#46434b', `${par('<path d="M44 42 L24 8 L50 20 L58 36Z" fill="#54565b"/>')}<path d="M60 24 L88 40 L92 70 L76 98 H44 L28 70 L32 40Z" fill="#b9bbbf"/>${meia('M60 24 L88 40 L92 70 L76 98 H60Z', '#9c9fa4')}<path d="M44 98 H76 L88 120 H32Z" fill="#2f3136"/>${par('<path d="M30 48 L54 60 L50 64 L32 54Z" fill="#34363b"/><circle cx="43" cy="63" r="6" fill="#17181a"/><circle cx="43" cy="63" r="3" fill="#d5a63a"/>')}<path d="M50 62 H70 L68 80 L60 96 L54 80Z" fill="#33353a"/><path d="M50 62 H70 L69 70 H51Z" fill="#70737a"/>`],
  capivara: ['Capivara', '#4b4a3a', `${par('<path d="M34 34 L28 20 L44 24Z" fill="#5f3f26"/>')}<path d="M42 24 H78 L92 44 L90 84 L78 102 H42 L30 84 L28 44Z" fill="#a0703f"/>${meia('M60 24 H78 L92 44 L90 84 L78 102 H60Z', '#875a2f')}<path d="M40 66 H80 L84 86 L74 100 H46 L36 86Z" fill="#6b4526"/>${par('<path d="M34 46 H47 L45 52 H36Z" fill="#1b120b"/><path d="M47 74 L54 76 L52 82Z" fill="#2a190d"/>')}<path d="M60 84 V92 M52 94 H68" stroke="#2a190d" stroke-width="2.6"/>`]
}
export const svgAvatar = (id: IdAvatar, t = 40): string => `<svg class="avatar" width="${t}" height="${t}" viewBox="0 0 120 120" role="img" aria-label="${AVATARES[id][0]}"><path d="M0 0H120V120H0Z" fill="${AVATARES[id][1]}"/>${AVATARES[id][2]}</svg>`
