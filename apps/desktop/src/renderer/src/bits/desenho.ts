// SPEC 6.47: o desenho do cronômetro em bits (prévia docs/design/previas/relogio-em-bits, alternativa Vigília).
// Medidas num quadro lógico: 1080 de altura deitado, 1080 de largura em pé. As cores são as da arte, não as do tema do app.
import { partesDoRelogio } from '../cronometro'
import { brasaoEmPontos, type BateriaEmPontos, type EstudoEmBits } from './estudo'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-600.css'

const MONO = "'JetBrains Mono',Consolas,monospace"
/** O espaço que o painel de botões da tela cheia ocupa embaixo, em pixels da tela. */
const PAINEL = 158
/** Em tela estreita, os dois botões ficam um sob o outro. */
const PAINEL_ESTREITO = 212
/** O menor texto que se lê, em pixels da tela. */
const MENOR_TEXTO = 12.5
const RAIO = [0, 1.3, 1.8, 2.3, 2.8, 3.2] // para passo de 8, como na arte original

type Tema = { fundo: string; grade: string; chuva: string; brilho: string; enfeite: string; canto: [string, string]; faixa: string; tons: string[]; acesos: string[]; relogio: string; vago: string; forte: string; texto: string; fraco: string }
const NOITE: Tema = {
  fundo: '#050505', grade: '#121212', chuva: '#1b1b1b', brilho: '#2f2f2f', enfeite: '#333333', canto: ['rgba(0,0,0,0)', 'rgba(0,0,0,.85)'], faixa: '255,255,255',
  tons: ['', '#161616', '#1d1d1d', '#252525', '#2e2e2e', '#383838'],
  acesos: ['', '#2b2b2b', '#3b3b3b', '#4f4f4f', '#686868', '#868686'],
  relogio: '#c2c2c2', vago: '#151515', forte: '#c4c4c4', texto: '#9a9a9a', fraco: '#808080'
}
const DIA: Tema = {
  fundo: '#eae8e3', grade: '#d9d6ce', chuva: '#d3cfc6', brilho: '#b5b0a5', enfeite: '#b3aea3', canto: ['rgba(190,186,176,0)', 'rgba(190,186,176,.45)'], faixa: '0,0,0',
  tons: ['', '#6f695d', '#827c70', '#969084', '#aaa498', '#b5b0a5'],
  acesos: ['', '#3b372f', '#555046', '#716b60', '#8d877b', '#a39d91'],
  relogio: '#25221c', vago: '#dcd8d0', forte: '#2b2822', texto: '#514c43', fraco: '#5f594f'
}

export type QuadroEmBits = {
  concurso: string
  dia: boolean
  cheia: boolean
  /** do mostrador, em segundos */
  seg: number
  materia: string
  estudo: EstudoEmBits
  pausado: boolean
  /** segundos desde que a última bateria entrou */
  desdeBateria: number
  /** relógio da animação: para na pausa */
  anda: number
  /** tempo real, para o cursor */
  agora: number
  dt: number
}

const acaso = (n: number): number => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return s - Math.floor(s)
}
const entre = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v))
const novaTela = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d', { willReadFrequently: true })!]
}

/** Sem as fontes prontas, os algarismos sairiam na letra de reserva e ficariam guardados assim. */
export const fontesProntas = (): Promise<unknown> => Promise.allSettled([document.fonts.load("600 40px 'Saira'", '0'), document.fonts.load("400 20px 'JetBrains Mono'", '0'), document.fonts.load("600 20px 'JetBrains Mono'", '0')])

/* ---------- algarismos ---------- */
type Grade = { w: number; h: number; p: Float32Array }
const LINHAS = 22
const glifos = new Map<string, Grade>()
/** O caractere com 22 pontos de altura: quanto de cada ponto a letra cobre, de 0 a 1. */
function glifo(c: string): Grade {
  const pronto = glifos.get(c)
  if (pronto) return pronto
  const E = 8
  const h = LINHAS
  const w = Math.round(h * (c === ':' ? 0.34 : 0.68))
  const [, g] = novaTela(w * E, h * E)
  g.font = `600 ${(h * E) / 0.7}px 'Saira'`
  g.textAlign = 'center'
  // mais estreito que a fonte: sobra um vão entre um algarismo e outro
  g.translate((w * E) / 2, 0)
  g.scale(0.8, 1)
  g.fillText(c, 0, h * E * (c === ':' ? 0.9 : 0.995))
  const d = g.getImageData(0, 0, w * E, h * E).data
  const p = new Float32Array(w * h)
  for (let y = 0; y < h * E; y++) for (let x = 0; x < w * E; x++) p[Math.floor(y / E) * w + Math.floor(x / E)]! += d[(y * w * E + x) * 4 + 3]! / (E * E * 255)
  const r = { w, h, p }
  glifos.set(c, r)
  return r
}
function grade(texto: string): Grade {
  const gs = [...texto].map(glifo)
  const w = gs.reduce((a, q) => a + q.w, 0)
  const p = new Float32Array(w * LINHAS)
  let x0 = 0
  for (const q of gs) {
    for (let y = 0; y < LINHAS; y++) p.set(q.p.subarray(y * q.w, (y + 1) * q.w), y * w + x0)
    x0 += q.w
  }
  return { w, h: LINHAS, p }
}
/** HH:MM:SS, sempre com as horas: o desenho não muda de largura ao passar de uma hora. */
const relogio = (seg: number): string => {
  const p = partesDoRelogio(seg)
  return (p.length < 3 ? ['00', ...p] : p.map((n) => n.padStart(2, '0'))).join(':')
}

const circulo = (c: Path2D, x: number, y: number, r: number): void => {
  c.moveTo(x + r, y)
  c.arc(x, y, r, 0, 7)
}

/** Um desenhista por tela: guarda o fundo, os caminhos do brasão e o ponto em que cada bit do relógio está. */
export function criarDesenho(): (g: CanvasRenderingContext2D, larguraCss: number, alturaCss: number, q: QuadroEmBits) => void {
  let fundo: { chave: string; imagem: HTMLCanvasElement; colunas: { c: HTMLCanvasElement; x: number; v: number; d: number; a: number }[] } | null = null
  let brasao: { chave: string; faixas: Path2D[][] } | null = null
  let bits: Float32Array | null = null

  function texto(g: CanvasRenderingContext2D, s: string, x: number, y: number, tam: number, cor: string, lado: CanvasTextAlign = 'left', peso = 400, max = 0): number {
    g.textAlign = lado
    g.fillStyle = cor
    g.font = `${peso} ${tam}px ${MONO}`
    let w = g.measureText(s).width
    if (max && w > max) {
      g.font = `${peso} ${(tam * max) / w}px ${MONO}`
      w = max
    }
    g.fillText(s, x, y)
    return w
  }

  /** Nome comprido em pé: duas linhas, quebradas no espaço mais perto do meio. */
  function emLinhas(g: CanvasRenderingContext2D, s: string, tam: number, max: number): string[] {
    g.font = `600 ${tam}px ${MONO}`
    if (g.measureText(s).width <= max) return [s]
    const espacos = [...s.matchAll(/ /g)].map((m) => m.index)
    if (!espacos.length) return [s]
    const meio = espacos.reduce((a, b) => (Math.abs(b - s.length / 2) < Math.abs(a - s.length / 2) ? b : a))
    return [s.slice(0, meio), s.slice(meio + 1)]
  }

  function pintarFundo(g: CanvasRenderingContext2D, T: Tema, W: number, H: number, q: QuadroEmBits): void {
    const chave = [W, H, q.dia].join()
    if (fundo?.chave !== chave) {
      const [imagem, f] = novaTela(Math.ceil(W), Math.ceil(H))
      f.fillStyle = T.fundo
      f.fillRect(0, 0, W, H)
      f.fillStyle = T.grade
      for (let y = 5; y < H; y += 12) for (let x = 5; x < W; x += 12) f.fillRect(x, y, 1.5, 1.5)
      const luz = f.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2)
      luz.addColorStop(0.55, T.canto[0])
      luz.addColorStop(1, T.canto[1])
      f.fillStyle = luz
      f.fillRect(0, 0, W, H)
      const colunas = Array.from({ length: Math.floor((W - 40) / 46) }, (_, i) => i)
        .filter((i) => acaso(i + 3) > 0.45)
        .map((i) => {
          const [c, z] = novaTela(14, 960)
          z.font = `400 12px ${MONO}`
          z.fillStyle = T.chuva
          for (let j = 0; j < 60; j++) z.fillText(acaso(i * 97 + j) > 0.5 ? '1' : '0', 2, 12 + j * 16)
          return { c, x: 30 + i * 46, v: 1700 / (29 + acaso(i) * 24), d: acaso(i + 50) * 2100, a: 0.5 + acaso(i + 9) * 0.5 }
        })
      fundo = { chave, imagem, colunas }
    }
    g.drawImage(fundo.imagem, 0, 0)
    const volta = H + 1020
    for (const c of fundo.colunas) {
      g.globalAlpha = c.a
      g.drawImage(c.c, c.x, ((c.d + q.anda * c.v) % volta) - 980)
    }
    g.fillStyle = T.brilho
    for (let i = 0; i < 90; i++) {
      g.globalAlpha = Math.max(0, Math.sin(q.anda * (0.8 + acaso(i) * 0.7) + i))
      g.fillRect(Math.floor((acaso(i + 400) * W) / 12) * 12, Math.floor((acaso(i + 700) * H) / 12) * 12, 2, 2)
    }
    g.globalAlpha = 1
  }

  /** Em faixas diagonais que respiram. De dia o desenho se inverte: o escuro do brasão é que vira ponto grande. */
  function pintarBrasao(g: CanvasRenderingContext2D, T: Tema, cx: number, topo: number, passo: number, q: QuadroEmBits): void {
    const b = brasaoEmPontos(q.concurso)
    const chave = [b.id, cx, topo, passo, q.dia].join()
    if (brasao?.chave !== chave) {
      const faixas = Array.from({ length: 14 }, () => Array.from({ length: 6 }, () => new Path2D()))
      for (const p of b.pontos) {
        const faixa = faixas[Math.min(13, Math.floor(((p.x + p.y) / (b.largura + b.altura)) * 14))]!
        circulo(faixa[p.tom]!, cx + (p.x - b.largura / 2 + 0.5) * passo, topo + (p.y + 0.5) * passo, (RAIO[q.dia ? Math.max(2, 6 - p.tom) : p.tom]! * passo) / 8)
      }
      brasao = { chave, faixas }
    }
    const acende = Math.max(0, 1 - q.desdeBateria / 2.5)
    for (const [cores, forca] of [[T.tons, 1], [T.acesos, acende]] as const) {
      if (!forca) continue
      brasao.faixas.forEach((faixa, i) => {
        g.globalAlpha = forca * (0.78 + 0.22 * Math.sin(((q.anda - i * 0.32) / 4.6) * 6.283))
        for (let n = 1; n < 6; n++) {
          g.fillStyle = cores[n]!
          g.fill(faixa[n]!)
        }
      })
    }
    g.globalAlpha = 1
  }

  /** De um número ao outro, cada bit cresce ou some. */
  function pintarRelogio(g: CanvasRenderingContext2D, T: Tema, cx: number, y: number, passo: number, q: QuadroEmBits): void {
    const m = grade(relogio(q.seg))
    if (bits?.length !== m.p.length) bits = Float32Array.from(m.p)
    const x0 = cx - (m.w * passo) / 2
    const f = 1 - Math.exp(-q.dt * 16)
    const acesos = new Path2D()
    const vagos = new Path2D()
    for (let k = 0; k < bits.length; k++) {
      const v = (bits[k]! += (m.p[k]! - bits[k]!) * f)
      const x = x0 + ((k % m.w) + 0.5) * passo
      const yy = y + (Math.floor(k / m.w) + 0.5) * passo
      if (v > 0.1) circulo(acesos, x, yy, passo * (0.16 + 0.27 * Math.min(1, v)))
      else circulo(vagos, x, yy, passo * 0.13)
    }
    g.fillStyle = T.vago
    g.fill(vagos)
    g.fillStyle = q.pausado ? T.fraco : T.relogio
    g.fill(acesos)
  }

  /** Uma questão, um ponto: cheio é certa, anel é errada, miúdo é em branco. */
  function pintarQuestoes(g: CanvasRenderingContext2D, T: Tema, b: BateriaEmPontos, x: number, y: number, passo: number, max: number, visiveis: number): number {
    const total = b.certas + b.erradas + b.brancos
    const p = Math.min(passo, max / Math.max(1, total))
    const r = p * 0.34
    const cheios = new Path2D()
    const aneis = new Path2D()
    const miudos = new Path2D()
    for (let i = 0; i < Math.min(total, visiveis); i++) {
      const cx = x + (i + 0.5) * p
      if (i < b.certas) circulo(cheios, cx, y, r)
      else if (i < b.certas + b.erradas) circulo(aneis, cx, y, r * 0.84)
      else circulo(miudos, cx, y, r * 0.36)
    }
    g.fillStyle = T.forte
    g.fill(cheios)
    g.strokeStyle = T.texto
    g.lineWidth = r * 0.34
    g.stroke(aneis)
    g.fillStyle = T.texto
    g.fill(miudos)
    return total * p
  }

  /** As últimas baterias, uma por linha; a nova entra ponto a ponto e depois mostra o placar. */
  function pintarBaterias(g: CanvasRenderingContext2D, T: Tema, x: number, y: number, tam: number, max: number, q: QuadroEmBits): void {
    const { ultimas } = q.estudo
    const numero = tam * 2
    const placar = tam * 9.2
    ultimas.forEach((b, i) => {
      const yy = y + i * tam * 1.9
      const desde = i === ultimas.length - 1 ? q.desdeBateria : 99
      const total = b.certas + b.erradas + b.brancos
      texto(g, b.numero, x, yy, tam, T.texto)
      // até 1 s para entrar, com qualquer quantidade
      const w = pintarQuestoes(g, T, b, x + numero, yy - tam * 0.34, tam * 0.78, max - numero - placar, Math.ceil(desde * Math.max(24, total)) || 1)
      if (desde > 1) texto(g, b.placar, x + numero + w + tam * 0.9, yy, tam, T.texto)
    })
  }

  return (g, larguraCss, alturaCss, q) => {
    const T = q.dia ? DIA : NOITE
    const emPe = q.cheia && alturaCss > larguraCss
    const s = emPe ? larguraCss / 1080 : q.cheia ? Math.min(larguraCss / 1920, alturaCss / 1080) : larguraCss / 1920
    const W = Math.round(larguraCss / s)
    const H = Math.round(alturaCss / s)
    g.setTransform(g.canvas.width / W, 0, 0, g.canvas.height / H, 0, 0)
    g.textBaseline = 'alphabetic'
    pintarFundo(g, T, W, H, q)
    const cx = W / 2
    const b = brasaoEmPontos(q.concurso)
    const colunas = grade('00:00:00').w
    const menor = MENOR_TEXTO / s

    if (emPe) {
      const topo = 72 / s
      const fundoUtil = H - (larguraCss < 460 ? PAINEL_ESTREITO : PAINEL) / s
      const tMateria = Math.max(40, menor * 1.35)
      const linhas = emLinhas(g, q.materia, tMateria, W - 120)
      const passoRelogio = (W - 90) / colunas
      const altoRelogio = passoRelogio * LINHAS
      const altoLista = q.estudo.ultimas.length ? (q.estudo.ultimas.length + 1) * menor * 1.9 + menor : 0
      const abaixo = altoRelogio + 40 + linhas.length * tMateria * 1.25 + menor * 1.9 + altoLista
      const passo = entre((fundoUtil - topo - abaixo - 60) / b.altura, 2.5, (W - 260) / b.largura)
      // o que sobra vai metade para cima
      let y = topo + Math.max(0, (fundoUtil - topo - abaixo - 60 - b.altura * passo) / 2)
      pintarBrasao(g, T, cx, y, passo, q)
      y += b.altura * passo + 60
      pintarRelogio(g, T, cx, y, passoRelogio, q)
      y += altoRelogio + 40 + tMateria
      for (const l of linhas) {
        texto(g, l, cx, y, tMateria, T.forte, 'center', 600, W - 90)
        y += tMateria * 1.25
      }
      y += menor * 0.5
      texto(g, q.estudo.linha, cx, y, menor, T.texto, 'center', 400, W - 90)
      if (altoLista) {
        y += menor * 2.6
        pintarBaterias(g, T, 72, y, menor, W - 144, q)
        y += q.estudo.ultimas.length * menor * 1.9
        texto(g, q.estudo.total.join(' · '), 72, y, menor, T.fraco, 'left', 400, W - 144)
      }
    } else if (!q.cheia) {
      // no cartão, o texto só aparece se der para ler
      const le = s > 0.2
      const topo = le ? 60 : 110
      const passo = 6.4
      pintarBrasao(g, T, cx, topo + ((87 - b.altura) * passo) / 2, passo, q)
      pintarRelogio(g, T, cx, topo + 620, 9.4, q)
      if (le) {
        texto(g, q.materia, cx, 966, 46, T.forte, 'center', 600, 1700)
        texto(g, q.estudo.linha, cx, 1030, 38, T.texto, 'center', 400, 1700)
      }
    } else {
      // tudo acima do painel de botões, que fica embaixo no centro
      const dy = (H - 1080) / 2
      const apertado = s < 0.55
      const passo = apertado ? 5 : 5.9
      const topo = dy + (apertado ? 24 : 44)
      pintarBrasao(g, T, cx, topo + ((87 - b.altura) * passo) / 2, passo, q)
      const yRelogio = topo + 87 * passo + (apertado ? 16 : 36)
      pintarRelogio(g, T, cx, yRelogio, apertado ? 7.4 : 8, q)
      if (apertado) {
        // celular deitado: sem lugar para a lista, o total vai sob a matéria
        const y = yRelogio + 7.4 * LINHAS + 52
        texto(g, q.materia, cx, y, 42, T.forte, 'center', 600, W - 240)
        texto(g, [q.estudo.linha, ...q.estudo.total].join(' · '), cx, y + 46, menor, T.texto, 'center', 400, W - 240)
      } else {
        texto(g, q.materia, cx, yRelogio + 236, 38, T.forte, 'center', 600, 800)
        texto(g, q.estudo.linha, cx, yRelogio + 276, Math.max(20, menor), T.texto, 'center', 400, 700)
        const t = Math.max(18, menor)
        const { ultimas, total } = q.estudo
        const y0 = H - 38 - (ultimas.length + 1) * t * 1.9
        if (ultimas.length) texto(g, `// ${b.sistema}: baterias`, 72, y0, t, T.fraco)
        pintarBaterias(g, T, 72, y0 + t * 1.9, t, cx - 400 - 72 - 20, q)
        texto(g, '$', 72, H - 38, t, T.fraco)
        if (q.agora % 1.1 < 0.55) g.fillRect(72 + t * 1.1, H - 38 - t * 0.78, t * 0.5, t * 0.95)
        total.forEach((l, i) => texto(g, l, W - 72, H - 38 - (total.length - 1 - i) * t * 1.9, t, i ? T.texto : T.fraco, 'right'))
        ;[b.hex, `STATUS: ${q.pausado ? 'PAUSADO' : 'ONLINE'}`, b.onde].filter(Boolean).forEach((l, i) => texto(g, l, 72, 84 + i * 26, 15, T.enfeite))
      }
    }

    // a faixa de luz que desce a cada 9 s
    const y = ((q.anda % 9) / 9) * (H + 140) - 120
    const faixa = g.createLinearGradient(0, y, 0, y + 120)
    faixa.addColorStop(0, `rgba(${T.faixa},0)`)
    faixa.addColorStop(1, `rgba(${T.faixa},.03)`)
    g.fillStyle = faixa
    g.fillRect(0, y, W, 120)
  }
}
