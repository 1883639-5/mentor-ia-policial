// Mentor Coruja: três espécies, quatro expressões (prévia aprovada em docs/design/previas/mentoria). SVG em texto, todo nosso.
import type { Especie, Expressao } from '@pf/core-engine'

let _olho = 0
type Par = [number, number]
type Expr = { e: Par; d: Par; baixo: number; pup: number }
const EXPR: Record<Expressao, Expr> = {
  // pálpebra de cada olho: [borda de fora, borda de dentro] em fração do raio (-1 aberto, 1 fechado); baixo = pálpebra de baixo
  neutro: { e: [-0.5, -0.35], d: [-0.5, -0.35], baixo: 0, pup: 1 },
  satisfeito: { e: [-0.95, -1.15], d: [-0.95, -1.15], baixo: 0.62, pup: 1.1 },
  cobrando: { e: [-1.25, -0.95], d: [-0.2, 0.12], baixo: 0, pup: 1 },
  bravo: { e: [-0.95, 0.3], d: [-0.95, 0.3], baixo: 0.2, pup: 0.72 }
}
type Rosto = { nome: string; olho: [number, number, number]; iris: string; pup: string; palp: string; cenho: string; grossura: number }
const ESPECIE: Record<Especie, Rosto> = {
  suindara: { nome: 'Suindara', olho: [27, 92, 13.5], iris: '#17120e', pup: '#17120e', palp: '#eadfce', cenho: '#a66f32', grossura: 6 },
  gaviao: { nome: 'Coruja-gavião', olho: [26, 93, 15], iris: '#dfb02c', pup: '#15110d', palp: '#8d8071', cenho: '#1b1612', grossura: 8 },
  orelhudo: { nome: 'Corujão-orelhudo', olho: [29, 91, 17.5], iris: '#dd9f1f', pup: '#15100b', palp: '#4a3728', cenho: '#241a12', grossura: 11 }
}
const espelho = (s: string): string => `${s}<g transform="matrix(-1 0 0 1 240 0)">${s}</g>`

function olhos(esp: Especie, ex: Expressao): string {
  const { olho: [dx, y, r], iris, pup, palp, cenho, grossura } = ESPECIE[esp]
  const X: Expr = esp === 'suindara' && ex === 'neutro' ? { ...EXPR.neutro, e: [-0.75, -0.85] as Par, d: [-0.75, -0.85] as Par } : EXPR[ex]
  return ([['e', -1], ['d', 1]] as const).map(([k, s]) => {
    const cx = 120 + s * dx, id = `ol${++_olho}`
    const [fo, de]: Par = X[k]
    const xf = cx + s * (r + 3), xd = cx - s * (r + 3)
    const yf = y + fo * r, yd = y + de * r
    const b = y + r - X.baixo * r * 1.1
    // o cenho segue a pálpebra e passa um pouco do olho dos dois lados
    const inc = (yd - yf) / (2 * (r + 3))
    const pf = [cx + s * (r + 9), yf - inc * 6 - 2], pd = [cx - s * (r + 5), yd + inc * 2]
    return `<clipPath id="${id}"><circle cx="${cx}" cy="${y}" r="${r + 2.8}"/></clipPath><g clip-path="url(#${id})"><circle cx="${cx}" cy="${y}" r="${r + 2.8}" fill="#17120e"/><circle cx="${cx}" cy="${y}" r="${r}" fill="${iris}"/><circle cx="${cx - s * 1.5}" cy="${y + 0.5}" r="${r * 0.52 * X.pup}" fill="${pup}"/><circle cx="${cx - 4}" cy="${y - r * 0.12}" r="${r * 0.19}" fill="#fff"/><path d="M${xf} ${y - r * 2} L${xf} ${yf} L${xd} ${yd} L${xd} ${y - r * 2}Z" fill="${palp}"/>${X.baixo ? `<path d="M${xf} ${y + r + 4} L${xf} ${b + 9} Q${cx} ${b - 11} ${xd} ${b + 9} L${xd} ${y + r + 4}Z" fill="${palp}"/>` : ''}</g><path d="M${pf[0]!} ${pf[1]!} L${cx} ${(yf + yd) / 2 - grossura * 0.75} L${pd[0]!} ${pd[1]! - grossura * 0.55} L${pd[0]!} ${pd[1]! + grossura * 0.4} L${cx} ${(yf + yd) / 2 + grossura * 0.12}Z" fill="${cenho}"/>`
  }).join('')
}

// penas da asa: fileiras de escamas retas, do ombro para a ponta
const asa = (base: string, sombra: string, marca: string): string => espelho(`<path d="M74 138 C40 158 28 214 58 278 L72 262 L84 270 C92 226 92 178 84 146Z" fill="${base}"/><path d="M50 176 L60 190 L70 178 L80 192 L88 180 L86 206 L78 196 L70 210 L60 198 L46 210Z" fill="${marca}"/><path d="M46 220 L58 232 L68 220 L78 234 L87 222 L84 254 L74 242 L64 256 L50 246Z" fill="${sombra}"/><path d="M58 278 L72 262 L84 270 L80 284 L70 276Z" fill="${sombra}"/>`)
const pes = (perna: string, garra: string): string => espelho(`<path d="M92 252 L114 252 L110 282 L96 282Z" fill="${perna}"/><path d="M90 280 L114 280 L116 288 L112 294 L108 287 L104 295 L100 287 L95 294 L88 288Z" fill="${garra}"/>`)
const peito = 'M78 136 C60 178 64 232 92 262 L148 262 C176 232 180 178 162 136Z'

const DESENHO: Record<Especie, (ex: Expressao) => string> = {
  suindara: (ex) => `
    <path d="M104 250 L136 250 L132 292 L108 292Z" fill="#8f6230"/>
    ${pes('#f1ebe1', '#8c7b66')}
    <path d="${peito}" fill="#f3eee5"/><path d="M120 136 L162 136 C180 178 176 232 148 262 L120 262Z" fill="#dfd5c6"/>
    <g fill="#6f604e">${[[98, 186], [112, 196], [136, 190], [149, 204], [92, 210], [106, 220], [124, 214], [140, 228], [116, 238], [98, 240], [130, 246]].map(([x, y]) => `<path d="M${x} ${y} l3 4 -3 4 -3 -4Z"/>`).join('')}</g>
    ${asa('#c08a45', '#8f6230', '#6d6760')}
    <path d="M120 20 C70 16 42 50 44 96 C46 136 82 162 120 172 C158 162 194 136 196 96 C198 50 170 16 120 20Z" fill="#b97f3a"/>
    <path d="M120 20 C92 18 70 28 57 46 L88 34 L106 44 L120 34 L134 44 L152 34 L183 46 C170 28 148 18 120 20Z" fill="#7a6a58"/>
    <path d="M120 54 C106 30 60 34 55 84 C52 124 86 150 120 163 C154 150 188 124 185 84 C180 34 134 30 120 54Z" fill="#f7f3ec" stroke="#8a5a26" stroke-width="3.5"/>
    <path d="M120 54 C134 30 180 34 185 84 C188 124 154 150 120 163Z" fill="#e6ddcf"/>
    <path d="M120 58 L131 104 L120 120 L109 104Z" fill="#d8c3a4"/>
    <path d="M100 88 L112 110 L104 112Z M140 88 L128 110 L136 112Z" fill="#c79a66"/>
    ${olhos('suindara', ex)}
    <path d="M111 106 L120 100 L129 106 L126 128 L120 141 L114 128Z" fill="#e3c084"/><path d="M120 100 L129 106 L126 128 L120 141Z" fill="#c29a58"/>${ex === 'bravo' ? '<path d="M114 128 L126 128 L123 146 L117 146Z" fill="#6b3a2c"/><path d="M111 106 L120 100 L129 106 L127 124 L120 135 L113 124Z" fill="#e3c084"/>' : ''}`,

  gaviao: (ex) => `
    <path d="M100 244 L140 244 L134 299 L106 299Z" fill="#40352b"/><path d="M103 270 H137 L136 276 H104Z M104 284 H136 L135 290 H105Z" fill="#cfc5b5"/>
    ${pes('#ddd3c3', '#7d6c58')}
    <clipPath id="pg${++_olho}"><path d="${peito}"/></clipPath><path d="${peito}" fill="#e9e2d6"/>
    <g clip-path="url(#pg${_olho})" stroke="#75583e" stroke-width="5" fill="none">${[176, 188, 200, 212, 224, 236, 248, 260].map((y, i) => `<path d="M56 ${y} l${i % 2 ? 12 : 18} 5 22 -5 22 5 22 -5 22 5 22 -5 22 5"/>`).join('')}</g>
    ${asa('#4a3c30', '#2f261e', '#d5cbbb')}
    <path d="M120 24 C78 20 48 40 46 88 C45 130 80 160 120 166 C160 160 195 130 194 88 C192 40 162 20 120 24Z" fill="#41362c"/>
    <g fill="#e2d9ca">${[[92, 34], [106, 30], [120, 33], [134, 30], [148, 34], [80, 44], [98, 45], [113, 44], [127, 44], [142, 45], [160, 44], [106, 56], [134, 56], [120, 58], [88, 55], [152, 55]].map(([x, y]) => `<path d="M${x} ${y} l3 3.4 -3 3.4 -3 -3.4Z"/>`).join('')}</g>
    <path d="M120 78 C106 56 70 58 66 92 C65 124 92 146 120 154 C148 146 175 124 174 92 C170 58 134 56 120 78Z" fill="#e8e2d7"/>
    <path d="M120 78 C134 56 170 58 174 92 C175 124 148 146 120 154Z" fill="#d3cabb"/>
    ${espelho('<path d="M70 62 C54 78 52 120 78 150 L90 148 C70 124 66 92 78 66Z" fill="#17120e"/><path d="M56 70 C48 92 50 116 62 134 L66 130 C56 110 55 90 62 72Z" fill="#e2d9ca"/>')}
    <path d="M100 146 C110 154 130 154 140 146 L132 164 L120 170 L108 164Z" fill="#2a211a"/>
    ${olhos('gaviao', ex)}
    <path d="M108 112 L96 124 L110 126Z M132 112 L144 124 L130 126Z" fill="#f7f3eb"/>
    <path d="M109 106 L120 98 L131 106 L127 126 L120 140 L113 126Z" fill="#dfb63d"/><path d="M120 98 L131 106 L127 126 L120 140Z" fill="#b98d22"/>${ex === 'bravo' ? '<path d="M113 126 L127 126 L123 146 L117 146Z" fill="#6b2f24"/><path d="M109 106 L120 98 L131 106 L128 122 L120 134 L112 122Z" fill="#dfb63d"/>' : ''}`,

  orelhudo: (ex) => {
    const t = ex === 'bravo' ? 'M64 66 L26 14 L58 22 L96 44Z' : ex === 'satisfeito' ? 'M62 66 L46 0 L72 18 L98 42Z' : 'M62 66 L38 2 L66 18 L98 42Z'
    const ti = ex === 'bravo' ? 'M66 56 L40 23 L60 29 L82 44Z' : ex === 'satisfeito' ? 'M66 54 L54 14 L70 27 L86 42Z' : 'M65 54 L47 14 L65 26 L84 42Z'
    return `
    <path d="M102 246 L138 246 L132 294 L108 294Z" fill="#3d2c20"/>
    ${pes('#e4d8c5', '#7a6250')}
    <clipPath id="po${++_olho}"><path d="${peito}"/></clipPath><path d="${peito}" fill="#b79c7a"/>
    <g clip-path="url(#po${_olho})" stroke="#4b3626" stroke-width="4" fill="none">${[186, 196, 206, 216, 226, 236, 246, 256].map((y, i) => `<path d="M56 ${y} l${i % 2 ? 10 : 15} 4 14 -4 14 4 14 -4 14 4 14 -4 14 4 14 -4 14 4"/>`).join('')}</g>
    ${asa('#5b4331', '#35261b', '#a88c69')}
    ${espelho(`<path d="${t}" fill="#46321f"/><path d="${ti}" fill="#a5713a"/>`)}
    <path d="M120 34 C76 26 42 50 40 94 C40 136 78 162 120 170 C162 162 200 136 200 94 C198 50 164 26 120 34Z" fill="#543d2c"/>
    <path d="M120 34 L98 28 L108 52 L120 78 L132 52 L142 28Z" fill="#33251a"/>
    <path d="M120 84 C106 58 64 58 60 94 C60 128 90 150 120 158 C150 150 180 128 180 94 C176 58 134 58 120 84Z" fill="#b08a5f"/>
    <path d="M120 84 C134 58 176 58 180 94 C180 128 150 150 120 158Z" fill="#97734c"/>
    ${espelho('<path d="M62 66 C46 84 46 126 78 152 L92 153 C64 126 58 96 70 70Z" fill="#1d150f"/>')}
    <path d="M120 112 L92 112 L86 128 L100 142 L120 150 L140 142 L154 128 L148 112Z" fill="#ece3d4"/>
    <path d="M84 156 C104 168 136 168 156 156 L148 184 L134 178 L120 196 L106 178 L92 184Z" fill="#f2ebdf"/>
    ${espelho('<path d="M118 88 L96 58 L56 46 L84 70 L108 90Z" fill="#e4d8c5"/>')}
    ${olhos('orelhudo', ex)}
    <path d="M108 106 L120 96 L132 106 L128 128 L120 144 L112 128Z" fill="#3a322c"/><path d="M120 96 L132 106 L128 128 L120 144Z" fill="#211b17"/>${ex === 'bravo' ? '<path d="M112 128 L128 128 L124 150 L116 150Z" fill="#7a3327"/><path d="M108 106 L120 96 L132 106 L129 124 L120 138 L111 124Z" fill="#3a322c"/>' : ''}`
  }
}
/** corte: 'busto' (avatar) ou 'corpo' (mascote de pé, os pés ficam na base). */
export const svgMentor = (esp: Especie, ex: Expressao = 'neutro', corte: 'busto' | 'corpo' = 'busto', cls = ''): string =>
  `<svg class="mentor m-${corte} ${cls}" viewBox="${corte === 'busto' ? '26 -2 188 188' : '20 -2 200 298'}" role="img" aria-label="${ESPECIE[esp].nome}, ${ex}">${DESENHO[esp](ex)}</svg>`
