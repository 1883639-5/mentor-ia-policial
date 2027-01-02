// Relógio em bits: quatro alternativas sobre a arte "Wallpaper Bits" do usuário.
// Tudo num canvas de 1920 x 1080. Nada aqui é do app ainda: é prévia.
const RB = (() => {
  const W = 1920, H = 1080
  const MONO = "'JetBrains Mono','Cascadia Mono',Consolas,monospace"
  const RAIO = [0, 1.3, 1.8, 2.3, 2.8, 3.2] // para passo de 8, como na arte original
  /** De dia o desenho se inverte: o escuro do brasão é que vira ponto grande. */
  const raio = (n, dia) => RAIO[dia ? Math.max(2, 6 - n) : n]
  const TEMA = {
    noite: {
      bg: '#050505', grade: '#121212', chuva: '#1b1b1b', brilho: '#2f2f2f', decor: '#333333', borda: [0, 0, 0, 0.85], faixa: '255,255,255',
      tons: ['', '#161616', '#1d1d1d', '#252525', '#2e2e2e', '#383838'],
      acesos: ['', '#2b2b2b', '#3b3b3b', '#4f4f4f', '#686868', '#868686'],
      relogio: '#c2c2c2', grande: '#8f8f8f', vago: '#151515', t1: '#c4c4c4', t2: '#9a9a9a', t3: '#808080'
    },
    dia: {
      bg: '#eae8e3', grade: '#d9d6ce', chuva: '#d3cfc6', brilho: '#b5b0a5', decor: '#b3aea3', borda: [190, 186, 176, 0.45], faixa: '0,0,0',
      tons: ['', '#6f695d', '#827c70', '#969084', '#aaa498', '#b5b0a5'],
      acesos: ['', '#3b372f', '#555046', '#716b60', '#8d877b', '#a39d91'],
      relogio: '#25221c', grande: '#5b554a', vago: '#dcd8d0', t1: '#2b2822', t2: '#514c43', t3: '#5f594f'
    }
  }
  const SIGLA = {
    pf: { nome: 'PF', hex: '0x50 0x46', onde: '15°47′S 47°52′W' },
    prf: { nome: 'PRF', hex: '0x50 0x52 0x46', onde: '15°47′S 47°52′W' },
    pmpr: { nome: 'PMPR', hex: '0x50 0x4D 0x50 0x52', onde: '25°25′S 49°16′W' },
    pcpr: { nome: 'PCPR', hex: '0x50 0x43 0x50 0x52', onde: '25°25′S 49°16′W' }
  }
  const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
  const suave = (v) => { v = lim(v); return v * v * (3 - 2 * v) }
  const acaso = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }
  const dois = (n) => String(n).padStart(2, '0')
  const partes = (s) => { s = Math.max(0, Math.floor(s)); return [dois(Math.floor(s / 3600)), dois(Math.floor(s / 60) % 60), dois(s % 60)] }

  /* ---------- texto ---------- */
  function tx(g, s, x, y, tam, cor, al = 'left', peso = 400, max = 0) {
    g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillStyle = cor
    g.font = `${peso} ${tam}px ${MONO}`
    if (max) while (tam > 14 && g.measureText(s).width > max) g.font = `${peso} ${--tam}px ${MONO}`
    g.fillText(s, x, y)
    return g.measureText(s).width
  }

  /* ---------- algarismos em matriz de pontos ---------- */
  const letras = new Map()
  /** O caractere desenhado com `h` pontos de altura: linhas de cobertura, de 0 a 1. */
  function glifo(c, h) {
    const k = c + h
    if (letras.has(k)) return letras.get(k)
    const E = 8, w = c === ':' ? Math.round(h * 0.34) : c === '/' ? Math.round(h * 0.5) : Math.round(h * 0.68)
    const cv = document.createElement('canvas'); cv.width = w * E; cv.height = h * E
    const g = cv.getContext('2d', { willReadFrequently: true })
    g.font = `600 ${(h * E) / 0.7}px 'Saira'`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'
    // mais estreito que a fonte: sobra um vão entre um algarismo e outro
    g.translate((w * E) / 2, 0); g.scale(c === ':' ? 0.8 : 0.8, 1)
    g.fillText(c, 0, c === ':' ? h * E * 0.9 : h * E * 0.995)
    const d = g.getImageData(0, 0, w * E, h * E).data, p = new Float32Array(w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0
      for (let j = 0; j < E; j++) for (let i = 0; i < E; i++) s += d[((y * E + j) * w * E + x * E + i) * 4 + 3]
      p[y * w + x] = s / (E * E * 255)
    }
    const r = { w, h, p }
    letras.set(k, r)
    return r
  }
  /** O texto inteiro numa grade só. */
  function grade(s, h) {
    const gs = [...s].map((c) => glifo(c, h)), w = gs.reduce((a, q) => a + q.w, 0), p = new Float32Array(w * h)
    let x0 = 0
    for (const q of gs) { for (let y = 0; y < h; y++) for (let x = 0; x < q.w; x++) p[y * w + x0 + x] = q.p[y * q.w + x]; x0 += q.w }
    return { w, h, p }
  }
  /** Mostrador que passa de um número ao outro ponto a ponto: cada bit cresce ou some. */
  function Mostrador() {
    let v = null, w = 0
    return (g, s, h, passo, x, y, al, cor, vago, dt) => {
      const m = grade(s, h)
      if (!v || v.length !== m.p.length || w !== m.w) { v = Float32Array.from(m.p); w = m.w }
      const X = al === 'center' ? x - (m.w * passo) / 2 : x
      const f = 1 - Math.exp(-dt * 11), cheio = new Path2D(), fraco = new Path2D()
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = j * w + i
        v[k] += (m.p[k] - v[k]) * f
        const cx = X + (i + 0.5) * passo, cy = y + (j + 0.5) * passo
        if (v[k] > 0.1) { const r = passo * (0.16 + 0.27 * lim(v[k])); cheio.moveTo(cx + r, cy); cheio.arc(cx, cy, r, 0, 7) }
        else { const r = passo * 0.13; fraco.moveTo(cx + r, cy); fraco.arc(cx, cy, r, 0, 7) }
      }
      g.fillStyle = vago; g.fill(fraco)
      g.fillStyle = cor; g.fill(cheio)
      return { x: X, w: m.w * passo, h: h * passo }
    }
  }

  /* ---------- brasão ---------- */
  const brasoes = {}
  function brasao(org) {
    if (brasoes[org]) return brasoes[org]
    const l = BRASOES[org], pts = []
    l.forEach((s, y) => { for (let x = 0; x < s.length; x++) if (+s[x]) pts.push({ x, y, n: +s[x] }) })
    return (brasoes[org] = { w: l[0].length, h: l.length, pts })
  }
  const caminhos = new Map()
  /** Brasão em faixas diagonais que respiram, como na arte original. */
  function desenharBrasao(g, org, cx, topo, passo, tons, t, forca = 1) {
    const dia = tons[5] > '#9', k = [org, cx, topo, passo, dia].join()
    if (!caminhos.has(k)) {
      if (caminhos.size > 12) caminhos.clear()
      const b = brasao(org), f = Array.from({ length: 14 }, () => Array.from({ length: 6 }, () => new Path2D()))
      for (const p of b.pts) {
        const x = cx + (p.x - b.w / 2 + 0.5) * passo, y = topo + (p.y + 0.5) * passo, r = (raio(p.n, dia) * passo) / 8
        const q = f[Math.min(13, Math.floor(((p.x + p.y) / (b.w + b.h)) * 14))][p.n]
        q.moveTo(x + r, y); q.arc(x, y, r, 0, 7)
      }
      caminhos.set(k, f)
    }
    caminhos.get(k).forEach((tom, i) => {
      g.globalAlpha = forca * (0.78 + 0.22 * Math.sin(((t - i * 0.32) / 4.6) * 6.283))
      for (let n = 1; n < 6; n++) { g.fillStyle = tons[n]; g.fill(tom[n]) }
    })
    g.globalAlpha = 1
  }

  /* ---------- fundo: grade, brilhos e chuva de bits ---------- */
  let fundos = {}
  function fundo(g, T, nome, t, semChuva) {
    if (!fundos[nome]) {
      const c = document.createElement('canvas'); c.width = W; c.height = H
      const q = c.getContext('2d')
      q.fillStyle = T.bg; q.fillRect(0, 0, W, H); q.fillStyle = T.grade
      for (let y = 5; y < H; y += 12) for (let x = 5; x < W; x += 12) q.fillRect(x, y, 1.5, 1.5)
      const cols = Array.from({ length: 40 }, (_, i) => i).filter((i) => acaso(i + 3) > 0.45).map((i) => {
        const r = document.createElement('canvas'); r.width = 14; r.height = 960
        const z = r.getContext('2d'); z.font = `400 12px ${MONO}`; z.fillStyle = T.chuva
        for (let j = 0; j < 60; j++) z.fillText(acaso(i * 97 + j) > 0.5 ? '1' : '0', 2, 12 + j * 16)
        return { r, x: 30 + i * 46, v: 1700 / (29 + acaso(i) * 24), d: acaso(i + 50) * 2100, a: 0.5 + acaso(i + 9) * 0.5 }
      })
      const v = q.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.58)
      const [a, b, d, o] = T.borda
      v.addColorStop(0.55, `rgba(${a},${b},${d},0)`); v.addColorStop(1, `rgba(${a},${b},${d},${o})`)
      q.fillStyle = v; q.fillRect(0, 0, W, H)
      fundos[nome] = { c, cols }
    }
    const f = fundos[nome]
    g.drawImage(f.c, 0, 0)
    if (!semChuva) for (const c of f.cols) { g.globalAlpha = c.a; g.drawImage(c.r, c.x, ((c.d + t * c.v) % 2100) - 980) }
    g.fillStyle = T.brilho
    for (let i = 0; i < 90; i++) {
      g.globalAlpha = Math.max(0, Math.sin(t * (0.8 + acaso(i) * 0.7) + i))
      g.fillRect(Math.floor(acaso(i + 400) * 160) * 12, Math.floor(acaso(i + 700) * 90) * 12, 2, 2)
    }
    g.globalAlpha = 1
  }
  function varredura(g, T, t) {
    const y = ((t % 9) / 9) * 1220 - 120, q = g.createLinearGradient(0, y, 0, y + 120)
    q.addColorStop(0, `rgba(${T.faixa},0)`); q.addColorStop(1, `rgba(${T.faixa},.03)`)
    g.fillStyle = q; g.fillRect(0, y, W, 120)
  }

  /* ---------- baterias: uma questão, um ponto ---------- */
  function questoes(g, T, b, x, y, passo, max, conta = 99) {
    const total = b.c + b.e + b.b, p = Math.min(passo, max / total), r = p * 0.34
    for (let i = 0; i < Math.min(total, conta); i++) {
      const cx = x + (i + 0.5) * p
      g.beginPath()
      if (i < b.c) { g.arc(cx, y, r, 0, 7); g.fillStyle = T.t1; g.fill() }
      else if (i < b.c + b.e) { g.arc(cx, y, r - 0.8, 0, 7); g.strokeStyle = T.t2; g.lineWidth = 1.7; g.stroke() }
      else { g.arc(cx, y, r * 0.36, 0, 7); g.fillStyle = T.t2; g.fill() }
    }
    return total * p
  }
  const placar = (b) => `${b.c} C  ${b.e} E${b.b ? `  ${b.b} B` : ''}`
  const soma = (bs) => bs.reduce((a, b) => ({ c: a.c + b.c, e: a.e + b.e, b: a.b + b.b }), { c: 0, e: 0, b: 0 })
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`
  const resumo = (bs) => { const s = soma(bs); return `${plural(bs.length, 'bateria', 'baterias')} · ${plural(s.c, 'certa', 'certas')} · ${plural(s.e, 'errada', 'erradas')}${s.b ? ` · ${s.b} em branco` : ''}` }
  const pisca = (t) => t % 1.1 < 0.55
  /** Há quantos segundos entrou a última bateria. */
  const desde = (e) => (e.bateriaEm == null ? 1e9 : e.agora - e.bateriaEm)

  /* ================= 1. VIGÍLIA ================= */
  const m1 = Mostrador()
  function vigilia(g, e, T, dt) {
    const S = SIGLA[e.org]
    fundo(g, T, e.tema, e.anda)
    const b = brasao(e.org), passo = 6.4
    const pulso = Math.max(0, 1 - desde(e) / 2.5)
    desenharBrasao(g, e.org, W / 2, 64 + (87 - b.h) * 3.2, passo, T.tons, e.anda)
    if (pulso) desenharBrasao(g, e.org, W / 2, 64 + (87 - b.h) * 3.2, passo, T.acesos, e.anda, pulso)
    const [h, m, s] = partes(e.seg)
    m1(g, `${h}:${m}:${s}`, 22, 8, W / 2, 672, 'center', e.pausado ? T.t3 : T.relogio, T.vago, dt)
    tx(g, e.materia, W / 2, 916, 38, T.t1, 'center', 600, 800)
    tx(g, e.pausado ? 'PAUSADO' : e.tipo, W / 2, 956, 20, T.t2, 'center')
    // terminal: as três últimas baterias
    const ult = e.baterias.slice(-3), y0 = 1008 - ult.length * 34
    tx(g, `// ${S.nome.toLowerCase()}.sys: baterias`, 72, y0 - 10, 17, T.t3)
    ult.forEach((q, i) => {
      const n = e.baterias.length - ult.length + i + 1, y = y0 + 24 + i * 34, novo = i === ult.length - 1 ? desde(e) : 99
      tx(g, dois(n), 72, y, 18, T.t2)
      const w = questoes(g, T, q, 108, y - 6, 14, 300, Math.floor(novo * 24) + 1)
      if (novo > 1) tx(g, placar(q), 108 + w + 16, y, 18, T.t2)
    })
    tx(g, '$', 72, 1042, 18, T.t3); if (pisca(e.agora)) { g.fillStyle = T.t3; g.fillRect(92, 1028, 9, 17) }
    if (e.baterias.length) {
      const q = soma(e.baterias)
      tx(g, plural(e.baterias.length, 'bateria', 'baterias'), W - 72, 974, 18, T.t3, 'right')
      tx(g, plural(q.c, 'certa', 'certas'), W - 72, 1008, 18, T.t2, 'right')
      tx(g, plural(q.e, 'errada', 'erradas') + (q.b ? ` · ${q.b} em branco` : ''), W - 72, 1042, 18, T.t2, 'right')
    }
    ;[S.hex, `STATUS: ${e.pausado ? 'PAUSADO' : 'ONLINE'}`, S.onde].forEach((l, i) => tx(g, l, 72, 84 + i * 26, 15, T.decor))
    varredura(g, T, e.anda)
  }

  /* ================= 2. MONTAGEM ================= */
  const m2 = Mostrador()
  const ordens = {}
  /** De baixo para cima, com um pouco de acaso: a ordem em que os bits se encaixam. */
  const ordem = (org) => (ordens[org] ??= [...brasao(org).pts].map((p, i) => ({ ...p, o: -p.y * 1 + acaso(i) * 7 })).sort((a, b) => a.o - b.o))
  let pronto = { k: '', n: -1, aceso: null, apagado: null }
  function montagem(g, e, T, dt) {
    const S = SIGLA[e.org]
    fundo(g, T, e.tema, e.anda, true)
    const b = brasao(e.org), pts = ordem(e.org), passo = 10.4, cx = 500, topo = H / 2 - (b.h * passo) / 2
    const parte = lim(e.seg / e.alvo), exato = parte * pts.length, n = Math.floor(exato)
    const lugar = (p) => [cx + (p.x - b.w / 2 + 0.5) * passo, topo + (p.y + 0.5) * passo]
    const dia = e.tema === 'dia', k = e.org + dia
    if (pronto.k !== k || pronto.n !== n) {
      const ac = Array.from({ length: 6 }, () => new Path2D()), ap = new Path2D()
      pts.forEach((p, i) => {
        const [x, y] = lugar(p), q = i < n ? ac[p.n] : ap, r = ((i < n ? raio(p.n, dia) : 1.15) * passo) / 8
        q.moveTo(x + r, y); q.arc(x, y, r, 0, 7)
      })
      pronto = { k, n, aceso: ac, apagado: ap }
    }
    g.fillStyle = T.tons[e.tema === 'dia' ? 5 : 4]; g.fill(pronto.apagado)
    const pulso = Math.max(0, 1 - desde(e) / 2)
    for (let q = 1; q < 6; q++) { g.fillStyle = T.acesos[q]; g.fill(pronto.aceso[q]) }
    if (pulso) { g.globalAlpha = pulso * 0.55; g.fillStyle = T.relogio; for (let q = 1; q < 6; q++) g.fill(pronto.aceso[q]); g.globalAlpha = 1 }
    // os próximos bits caindo: cada um chega na hora de acender
    if (parte < 1) {
      const taxa = pts.length / e.alvo, voo = 5
      for (let i = n; i < Math.min(pts.length, n + Math.ceil(voo * taxa) + 1, n + 60); i++) {
        const f = 1 - (i + 1 - exato) / taxa / voo
        if (f < 0 || f > 1) continue
        const [x, y] = lugar(pts[i]), yy = -20 + (y + 20) * f * f
        for (let j = 0; j < 4; j++) { g.globalAlpha = 1 - j * 0.27; tx(g, acaso(i + j) > 0.5 ? '1' : '0', x, yy + 5 - j * 17, 15, T.t2, 'center') }
      }
      g.globalAlpha = 1
    }
    const X = 1000, L = W - 72 - X
    tx(g, e.pausado ? 'PAUSADO' : e.tipo, X, 214, 20, T.t2)
    tx(g, e.materia, X, 268, 42, T.t1, 'left', 600, L)
    const [h, m, s] = partes(e.seg)
    m2(g, `${h}:${m}:${s}`, 24, 8, X - 8, 322, 'left', e.pausado ? T.t3 : T.relogio, T.vago, dt)
    const falta = Math.max(0, Math.ceil((e.alvo - e.seg) / 60))
    tx(g, parte >= 1 ? 'Brasão completo' : `${Math.floor(parte * 100)}% do brasão · faltam ${falta} min`, X, 572, 22, T.t2)
    const N = 50, pb = L / N
    for (let i = 0; i < N; i++) { g.fillStyle = i < parte * N ? T.t1 : T.vago; if (i >= parte * N && e.tema === 'noite') g.fillStyle = '#242424'; g.beginPath(); g.arc(X + (i + 0.5) * pb, 602, i < parte * N ? 4.4 : 3, 0, 7); g.fill() }
    const ult = e.baterias.slice(-6)
    tx(g, e.baterias.length ? resumo(e.baterias) : 'Nenhuma bateria ainda', X, 682, 20, T.t2, 'left', 400, L)
    ult.forEach((q, i) => {
      const nn = e.baterias.length - ult.length + i + 1, y = 730 + i * 42, novo = i === ult.length - 1 ? desde(e) : 99
      tx(g, dois(nn), X, y, 20, T.t3)
      questoes(g, T, q, X + 44, y - 7, 20, L - 250, Math.floor(novo * 24) + 1)
      if (novo > 1) tx(g, placar(q), W - 72, y, 20, T.t2, 'right')
    })
    tx(g, `${S.hex} · ${e.pausado ? 'PAUSADO' : 'ONLINE'}`, 72, 1030, 15, T.decor)
  }

  /* ================= 3. METAMORFOSE ================= */
  let forma = null
  const alvos = new Map()
  function pontosDe(chave, org, dia) {
    const k = org + dia + '|' + chave
    if (alvos.has(k)) return alvos.get(k)
    if (alvos.size > 40) alvos.clear()
    let r
    if (chave === 'brasao') {
      const b = brasao(org), p = 8.6
      r = b.pts.map((q) => ({ x: W / 2 + (q.x - b.w / 2 + 0.5) * p, y: 70 + (87 - b.h) * 4.3 + (q.y + 0.5) * p, r: (raio(q.n, dia) * p) / 8, n: q.n }))
    } else {
      let h = 38, p = 13
      const larg = (q) => grade(chave, q).w * p
      while (larg(h) > 1560) h--
      const m = grade(chave, h); r = []
      const x0 = W / 2 - (m.w * p) / 2, y0 = 440 - (h * p) / 2
      for (let y = 0; y < h; y++) for (let x = 0; x < m.w; x++) { const v = m.p[y * m.w + x]; if (v > 0.15) r.push({ x: x0 + (x + 0.5) * p, y: y0 + (y + 0.5) * p, r: p * (0.16 + 0.27 * v), n: 9 }) }
    }
    r.sort((a, b) => a.x - b.x || a.y - b.y)
    alvos.set(k, r)
    return r
  }
  function metamorfose(g, e, T, dt) {
    const S = SIGLA[e.org]
    fundo(g, T, e.tema, e.anda)
    const [h, m, s] = partes(e.seg), c = e.anda % 60, db = desde(e)
    const ult = e.baterias[e.baterias.length - 1]
    // 42 s de relógio e 18 s de brasão por minuto; bateria nova mostra o placar por 6 s
    const chave = ult && db < 6 ? `${ult.c}/${ult.c + ult.e + ult.b}` : c < 18 ? 'brasao' : `${h}:${m}`
    const k = e.org + e.tema + '|' + chave, N = brasao(e.org).pts.length
    if (!forma || forma.org !== e.org) forma = { org: e.org, k: null, p: null }
    if (forma.k !== k) {
      const alvo = pontosDe(chave, e.org, e.tema === 'dia'), antes = forma.p, salto = antes && forma.k.includes('brasao') !== k.includes('brasao') || (antes && db < 7)
      forma.p = Array.from({ length: N }, (_, i) => {
        const a = alvo[Math.floor((i * alvo.length) / N)], v = antes?.[i]
        return { x: v ? v.x : a.x, y: v ? v.y : a.y, r: v ? v.r : a.r, n: a.n, n0: v ? v.n : a.n, a, ox: v ? v.x : a.x, oy: v ? v.y : a.y, or: v ? v.r : a.r, d: salto ? acaso(i) * 0.9 : acaso(i) * 0.25 }
      })
      forma.k = k; forma.em = e.agora; forma.dura = salto ? 1.7 : 0.5; forma.arco = salto ? 1 : 0
    }
    const q = e.agora - forma.em, grupos = new Map()
    forma.p.forEach((p, i) => {
      const f = suave((q - p.d) / forma.dura), arco = Math.sin(f * 3.1416) * forma.arco
      p.x = p.ox + (p.a.x - p.ox) * f + arco * (acaso(i + 31) - 0.5) * 190
      p.y = p.oy + (p.a.y - p.oy) * f + arco * (acaso(i + 77) - 0.5) * 170
      p.r = p.or + (p.a.r - p.or) * f
      const n = f > 0.5 ? p.a.n : p.n0
      let t = grupos.get(n); if (!t) grupos.set(n, (t = new Path2D()))
      t.moveTo(p.x + p.r, p.y); t.arc(p.x, p.y, p.r, 0, 7)
    })
    for (const [n, t] of grupos) { g.fillStyle = n === 9 ? (e.pausado ? T.decor : T.grande) : T.acesos[n]; g.fill(t) }
    // a linha de baixo nunca some: tempo com segundos, matéria e baterias
    tx(g, e.materia, W / 2, 898, 40, T.t1, 'center', 600, 1200)
    tx(g, `${h}:${m}:${s}${e.pausado ? '  PAUSADO' : ''}`, W / 2, 950, 30, T.t1, 'center')
    tx(g, ult && db < 6 ? `bateria ${dois(e.baterias.length)}: ${plural(ult.c, 'certa', 'certas')} e ${plural(ult.e, 'errada', 'erradas')}${ult.b ? `, ${ult.b} em branco` : ''}` : e.baterias.length ? resumo(e.baterias) : e.tipo, W / 2, 1000, 21, T.t2, 'center')
    ;[S.hex, S.onde].forEach((l, i) => tx(g, l, 72, 84 + i * 26, 15, T.decor))
    varredura(g, T, e.anda)
  }

  /* ================= 4. CÓDIGO ================= */
  let folha = { k: '' }
  const virados = []
  let m4 = { v: null, w: 0 }
  function codigo(g, e, T, dt) {
    const S = SIGLA[e.org], b = brasao(e.org), P = 11.6, x0 = 1052 + (72 - b.w) * 5.8, y0 = H / 2 - (b.h * P) / 2
    fundo(g, T, e.tema, e.anda, true)
    const k = e.org + e.tema
    if (folha.k !== k) {
      const c = document.createElement('canvas'); c.width = W; c.height = H
      const q = c.getContext('2d'); q.textAlign = 'center'; q.font = `600 13px ${MONO}`
      const cor = e.tema === 'noite' ? ['', '#171717', '#1e1e1e', '#2b2b2b', '#464646', '#7c7c7c'] : ['', '#37332b', '#57524a', '#837d71', '#aea99d', '#cdc9c0']
      // um fundo da mesma cor atrás de cada bit dá corpo ao desenho
      b.pts.forEach((p, i) => { q.fillStyle = cor[p.n]; q.globalAlpha = 0.32; q.fillRect(x0 + p.x * P, y0 + p.y * P, P, P); q.globalAlpha = 1; q.fillText(acaso(i) > 0.5 ? '1' : '0', x0 + (p.x + 0.5) * P, y0 + (p.y + 0.85) * P) })
      folha = { k, c }
      virados.length = 0
    }
    const pulso = Math.max(0, 1 - desde(e) / 2)
    g.drawImage(folha.c, 0, 0)
    // bits que viram e acendem por um instante; bateria nova acende uma onda
    if (!e.pausado) for (let i = 0; i < (pulso ? 40 : 3); i++) virados.push({ p: b.pts[Math.floor(Math.random() * b.pts.length)], em: e.agora })
    while (virados.length && e.agora - virados[0].em > 1.4) virados.shift()
    g.font = `600 13px ${MONO}`; g.textAlign = 'center'
    for (const v of virados) { const f = 1 - (e.agora - v.em) / 1.4; g.globalAlpha = lim(f) * 0.9; g.fillStyle = T.t2; g.fillText(Math.floor((e.agora - v.em) * 5) % 2 ? '1' : '0', x0 + (v.p.x + 0.5) * P, y0 + (v.p.y + 0.85) * P) }
    g.globalAlpha = 1
    // relógio: cada ponto do algarismo é um 0 ou um 1
    const [h, m, s] = partes(e.seg), q = grade(`${h}:${m}:${s}`, 20), pp = 10.2, X = 72
    if (!m4.v || m4.v.length !== q.p.length) m4 = { v: Float32Array.from(q.p), w: q.w }
    g.font = `600 14px ${MONO}`; g.fillStyle = e.pausado ? T.t3 : T.relogio
    for (let i = 0; i < q.p.length; i++) {
      m4.v[i] += (q.p[i] - m4.v[i]) * (1 - Math.exp(-dt * 10))
      if (m4.v[i] < 0.3) continue
      g.globalAlpha = lim(0.25 + m4.v[i] * 0.85)
      g.fillText(acaso(i + Math.floor(e.anda / 2 + acaso(i) * 9) * 13) > 0.5 ? '1' : '0', X + 2 + ((i % q.w) + 0.5) * pp, 176 + Math.floor(i / q.w) * pp * 1.06)
    }
    g.globalAlpha = 1
    // o resto é um arquivo aberto
    const ult = e.baterias.slice(-7), tot = soma(e.baterias)
    const fala = (b) => `baterias.push({ certas: ${b.c}, erradas: ${b.e}${b.b ? `, brancos: ${b.b}` : ''} });`
    const linhas = [
      [['// ' + S.nome.toLowerCase() + '.sys: sessão de estudo', T.t3]],
      [['const ', T.t3], ['materia', T.t2], [' = ', T.t3], [`"${e.materia}"`, T.t1, 600], [';', T.t3]],
      [['const ', T.t3], ['tipo', T.t2], [' = ', T.t3], [`"${e.tipo}"`, T.t2], [';', T.t3]],
      [],
      ...ult.map((b) => [[fala(b), T.t2]]),
      ...(ult.length ? [[[`// ${resumo(e.baterias)}`, T.t1]], []] : []),
      e.pausado ? [['await ', T.t3], ['retomar', T.t1], ['();', T.t3]] : [['while ', T.t3], ['(servico.ativo) { ', T.t3], ['estudar', T.t2], ['(); }', T.t3]]
    ]
    linhas.forEach((l, i) => {
      const y = 480 + i * 38
      tx(g, String(i + 1), 104, y, 17, T.decor, 'right')
      let x = 130
      const nova = ult.length && i === 3 + ult.length
      const cabe = nova ? Math.floor(desde(e) * 45) : 1e9
      // matéria comprida encolhe a linha, não passa por cima do brasão
      const todo = l.map((p) => p[0]).join('')
      g.font = `600 22px ${MONO}`
      const tam = Math.min(22, Math.floor((22 * 890) / Math.max(890, g.measureText(todo).width)))
      for (const [txt, cor, peso] of l) x += tx(g, txt.slice(0, cabe), x, y, tam, cor, 'left', peso || 400)
      if (i === linhas.length - 1 && pisca(e.agora)) { g.fillStyle = T.t2; g.fillRect(x + 6, y - 17, 11, 21) }
    })
    varredura(g, T, e.anda)
  }

  const ALTERNATIVAS = [
    { id: 'vigilia', nome: 'Vigília', f: vigilia, texto: 'A mais próxima do seu wallpaper: brasão no centro respirando, relógio na mesma matriz de pontos e as últimas baterias no terminal.' },
    { id: 'montagem', nome: 'Montagem', f: montagem, texto: 'O brasão começa apagado e cada bit que cai acende um ponto. Quando você cumpre o tempo, ele está completo.' },
    { id: 'metamorfose', nome: 'Metamorfose', f: metamorfose, texto: 'Os mesmos pontos formam o brasão e depois viram o relógio, a cada minuto. Bateria lançada vira placar (certas/total) por 6 segundos.' },
    { id: 'codigo', nome: 'Código', f: codigo, texto: 'Brasão e relógio escritos com 0 e 1. A matéria e as baterias aparecem como linhas de código sendo digitadas.' }
  ]
  function pintar(g, alt, e, dt) { ALTERNATIVAS[alt].f(g, e, TEMA[e.tema], dt) }
  return { W, H, ALTERNATIVAS, pintar, TEMA }
})()
