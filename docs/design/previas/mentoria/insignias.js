// Insígnias (metal fosco, divisas = nível), brasões de desafio (bordado) e avatares. Tudo em SVG próprio.
Object.assign(ICONES, {
  conquistas: '<path d="m5 9 7-5 7 5"/><path d="m5 14 7-5 7 5"/><path d="m5 19 7-5 7 5"/>',
  alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  trocar: '<path d="M4 9h14l-4-4"/><path d="M20 15H6l4 4"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  foto: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.2"/>', mentor: '<path d="M5 4l3 3h8l3-3v9a7 7 0 0 1-14 0z"/><circle cx="9" cy="11" r="1.6"/><circle cx="15" cy="11" r="1.6"/><path d="M11 15l1 1 1-1"/>',
  bandeira: '<path d="M6 21V4h12l-3 4 3 4H6"/>'
})
// metal por nível: [placa, sombra, divisa, gravação]
const METAL = [
  null,
  ['#6f6a63', '#57534d', '#c9c3b9', '#f1ede6'], // ferro
  ['#7d8791', '#626b74', '#dde2e7', '#ffffff'], // aço
  ['#95613a', '#774c2c', '#e8bd94', '#fff1e4'], // bronze
  ['#a9adb1', '#8b9095', '#31363b', '#1d2125'], // prata
  ['#c08a33', '#9c6d22', '#2b1f0a', '#1d1506'] // ouro velho
]
const PLACA = 'M16 4 H104 L116 16 V88 L60 136 L4 88 V16Z'
/** nivel 0 = bloqueada. nova = anima a última divisa entrando. */
function insignia(icone, nivel, nova = false, rotulo = '') {
  const m = METAL[nivel]
  const v = [0, 1, 2, 3, 4].map((i) => {
    const y = 60 + i * 11, on = i < nivel
    // cada divisa acompanha a ponta da placa e encurta conforme desce
    const c = Math.max(0, y + 8 - 84) * 1.17, a = 14 + c, b = 106 - c
    const pts = `M${a} ${y} L60 ${y + (60 - a) * 0.62} L${b} ${y} V${y + 5} L60 ${y + 5 + (60 - a) * 0.62} L${a} ${y + 5}Z`
    return `<path class="in-d ${on ? 'on' : ''} ${nova && i === nivel - 1 ? 'nova' : ''}" d="${pts}" ${m && on ? `fill="${m[2]}"` : ''}/>`
  }).join('')
  return `<svg class="insignia ${m ? '' : 'bloq'}" viewBox="0 0 120 140" role="img" aria-label="${rotulo || 'Insígnia'}, ${nivel ? `nível ${nivel} de 5` : 'bloqueada'}">
    <path class="in-p" d="${PLACA}" ${m ? `fill="${m[0]}"` : ''}/>${m ? `<path d="M60 4 H104 L116 16 V88 L60 136Z" fill="${m[1]}"/>` : ''}
    <g transform="translate(39 12) scale(1.75)" fill="none" stroke="${m ? m[3] : 'currentColor'}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONES[icone]}</g>${v}</svg>`
}
// brasão de desafio: remendo bordado. Cores de tecido, foscas.
const TECIDO = { tijolo: ['#7c3a30', '#e9c9b8'], petroleo: ['#2c4a55', '#c9dbe0'], musgo: ['#555233', '#e3dfbd'], vinho: ['#5b2d3f', '#e6c8d3'], areia: ['#8b6f47', '#f7ead2'], grafite: ['#3b3d42', '#d9dbe0'] }
const remendo = (icone, tec, texto, rot = '') => {
  const [f, l] = TECIDO[tec]
  return `<svg class="remendo" viewBox="0 0 120 120" role="img" aria-label="Brasão ${rot}"><path d="M38 4 H82 L116 38 V82 L82 116 H38 L4 82 V38Z" fill="${f}"/><path d="M41 11 H79 L109 41 V79 L79 109 H41 L11 79 V41Z" fill="none" stroke="${l}" stroke-width="2.2" stroke-dasharray="5 3.4"/><g transform="translate(37 20) scale(1.92)" fill="none" stroke="${l}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONES[icone]}</g><path d="M14 76 H106 V94 H14Z" fill="${l}"/><text x="60" y="90" text-anchor="middle" font-family="Saira" font-weight="700" font-size="14.5" fill="${f}">${texto}</text></svg>`
}
// avatares do aluno: bichos brasileiros e o cão policial, mesma geometria das corujas
const par = (s) => `${s}<g transform="matrix(-1 0 0 1 120 0)">${s}</g>`
const meia = (d, c) => `<path d="${d}" fill="${c}"/>`
const AVATAR = {
  pastor: ['Pastor-alemão', '#39434c', `${par('<path d="M34 50 L24 10 L52 32Z" fill="#3a2a1e"/><path d="M36 44 L30 20 L46 34Z" fill="#b07a4a"/>')}<path d="M60 26 L92 42 L92 68 L76 92 L60 104 L44 92 L28 68 L28 42Z" fill="#b5804b"/>${meia('M60 26 L92 42 L92 68 L76 92 L60 104Z', '#9a6938')}<path d="M60 26 L84 38 L70 58 L72 90 L60 104 L48 90 L50 58 L36 38Z" fill="#33261c"/>${par('<path d="M36 54 L50 58 L46 64 L38 61Z" fill="#17120e"/>')}<path d="M51 80 H69 L60 90Z" fill="#0f0c09"/>`],
  onca: ['Onça-pintada', '#4a3f2c', `${par('<path d="M28 40 L26 20 L46 24Z" fill="#8b5d22"/><path d="M31 36 L31 26 L41 28Z" fill="#2a1d10"/>')}<path d="M60 22 L90 34 L96 64 L80 94 L60 102 L40 94 L24 64 L30 34Z" fill="#d09a45"/>${meia('M60 22 L90 34 L96 64 L80 94 L60 102Z', '#b78234')}<path d="M60 66 L80 76 L76 92 L60 101 L44 92 L40 76Z" fill="#f2e6d2"/>${par('<path d="M34 54 L52 60 L46 67 L37 64Z" fill="#1c140b"/><path d="M41 58 L47 60 L44 64Z" fill="#d7d07a"/><path d="M42 34 l6 -3 3 5 -6 4Z M33 44 l5 -3 2 5 -5 2Z M28 60 l5 2 -1 6 -4 -3Z M33 74 l5 1 1 6 -5 -2Z M53 42 l4 3 -1 6 -4 -3Z" fill="#3a2613"/>')}<path d="M50 70 H70 L60 80Z" fill="#7a3b2e"/><path d="M60 80 V88 L52 92 M60 88 L68 92" stroke="#3a2613" stroke-width="2.4" fill="none"/>`],
  lobo: ['Lobo-guará', '#3d4a44', `${par('<path d="M40 48 L18 4 L54 34Z" fill="#8f4a26"/><path d="M40 42 L27 15 L48 34Z" fill="#f0e2d0"/>')}<path d="M60 30 L86 46 L84 64 L66 104 H54 L36 64 L34 46Z" fill="#c26a34"/>${meia('M60 30 L86 46 L84 64 L66 104 H60Z', '#a65627')}${par('<path d="M36 62 L50 72 L54 100 L46 84Z" fill="#f0e2d0"/><path d="M40 54 L54 60 L50 65 L43 62Z" fill="#1c120c"/>')}<path d="M54 74 H66 L68 98 L60 106 L52 98Z" fill="#2a1b13"/>`],
  harpia: ['Harpia', '#46434b', `${par('<path d="M44 42 L24 8 L50 20 L58 36Z" fill="#54565b"/>')}<path d="M60 24 L88 40 L92 70 L76 98 H44 L28 70 L32 40Z" fill="#b9bbbf"/>${meia('M60 24 L88 40 L92 70 L76 98 H60Z', '#9c9fa4')}<path d="M44 98 H76 L88 120 H32Z" fill="#2f3136"/>${par('<path d="M30 48 L54 60 L50 64 L32 54Z" fill="#34363b"/><circle cx="43" cy="63" r="6" fill="#17181a"/><circle cx="43" cy="63" r="3" fill="#d5a63a"/>')}<path d="M50 62 H70 L68 80 L60 96 L54 80Z" fill="#33353a"/><path d="M50 62 H70 L69 70 H51Z" fill="#70737a"/>`],
  capivara: ['Capivara', '#4b4a3a', `${par('<path d="M34 34 L28 20 L44 24Z" fill="#5f3f26"/>')}<path d="M42 24 H78 L92 44 L90 84 L78 102 H42 L30 84 L28 44Z" fill="#a0703f"/>${meia('M60 24 H78 L92 44 L90 84 L78 102 H60Z', '#875a2f')}<path d="M40 66 H80 L84 86 L74 100 H46 L36 86Z" fill="#6b4526"/>${par('<path d="M34 46 H47 L45 52 H36Z" fill="#1b120b"/><path d="M47 74 L54 76 L52 82Z" fill="#2a190d"/>')}<path d="M60 84 V92 M52 94 H68" stroke="#2a190d" stroke-width="2.6"/>`]
}
const avatar = (id, t = 40) => `<svg class="avatar" width="${t}" height="${t}" viewBox="0 0 120 120" role="img" aria-label="${AVATAR[id][0]}"><path d="M0 0H120V120H0Z" fill="${AVATAR[id][1]}"/>${AVATAR[id][2]}</svg>`
const iconeApp = (t, op = 'a') => {
  const [f, d, v] = op === 'a' ? ['#211f1c', '#f1eee9', '#d6963a'] : ['#c68d35', '#1a1509', '#1a1509']
  return `<svg width="${t}" height="${t}" viewBox="0 0 512 512" role="img" aria-label="Ícone novo, opção ${op.toUpperCase()}"><rect width="512" height="512" rx="72" fill="${f}"/><path d="M140 104 H256 A152 152 0 0 1 256 408 H140 Z" fill="none" stroke="${d}" stroke-width="46"/><path d="M202 260 L248 304 L328 206" fill="none" stroke="${v}" stroke-width="46"/></svg>`
}
