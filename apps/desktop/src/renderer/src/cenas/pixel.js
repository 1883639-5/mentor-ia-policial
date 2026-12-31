/* Motor de pixel art da prévia: tudo é desenhado ponto a ponto numa tela de 480 x 270. */
export default (function () {
  const W = 480;
  const H = 270;

  /* Tema: `dia` troca a gradação do cenário; `clarear` levanta as tintas escuras do primeiro plano. */
  const tema = { dia: false, clarear: false };
  const cacheDia = new Map();
  function levantar(r, g, b) {
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    const f = (v) => 262 * (Math.max(0, l + (v - l) * 1.12) / 255) ** 0.74;
    return rgb(Math.round(f(r)), Math.round(f(g)), Math.round(f(b)));
  }

  const cache = new Map();
  /** '#rrggbb' vira um inteiro ABGR, a ordem que o ImageData usa. */
  function cor(c) {
    if (typeof c === 'number') return c;
    if (tema.dia && tema.clarear) {
      let d = cacheDia.get(c);
      if (d === undefined) {
        const n = parseInt(c.slice(1), 16);
        d = levantar(n >> 16, (n >> 8) & 255, n & 255);
        cacheDia.set(c, d);
      }
      return d;
    }
    let v = cache.get(c);
    if (v === undefined) {
      const n = parseInt(c.slice(1), 16);
      v = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
      cache.set(c, v);
    }
    return v;
  }
  const rgb = (r, g, b) =>
    ((255 << 24) | (Math.max(0, Math.min(255, b)) << 16) | (Math.max(0, Math.min(255, g)) << 8) | Math.max(0, Math.min(255, r))) >>> 0;

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const bayer = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];

  /** Sorteio com semente: a cena sai sempre igual. */
  function sorteio(semente) {
    let s = semente >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ruido = (x, y) => {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };

  const LUZ = [0.5, -0.66, 0.56];

  class Tela {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.d = new Uint32Array(w * h);
      this.zerarCaixa();
    }
    zerarCaixa() {
      this.x0 = this.w;
      this.y0 = this.h;
      this.x1 = -1;
      this.y1 = -1;
    }
    limpar() {
      for (let y = Math.max(0, this.y0); y <= this.y1; y++) this.d.fill(0, y * this.w + this.x0, y * this.w + this.x1 + 1);
      this.zerarCaixa();
    }
    px(x, y, c) {
      x |= 0;
      y |= 0;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      this.d[y * this.w + x] = cor(c);
      if (x < this.x0) this.x0 = x;
      if (x > this.x1) this.x1 = x;
      if (y < this.y0) this.y0 = y;
      if (y > this.y1) this.y1 = y;
    }
    ler(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
      return this.d[y * this.w + x];
    }
    ret(x, y, w, h, c) {
      x = Math.round(x);
      y = Math.round(y);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
    }
    /** Retângulo reticulado: `n` de 0 a 1 é a parte pintada. */
    reticula(x, y, w, h, c, n) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (bayer(x + i, y + j) < n) this.px(x + i, y + j, c);
    }
    linha(x0, y0, x1, y1, c, g = 1) {
      x0 = Math.round(x0);
      y0 = Math.round(y0);
      x1 = Math.round(x1);
      y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0);
      const dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let e = dx + dy;
      for (;;) {
        if (g === 1) this.px(x0, y0, c);
        else this.ret(x0 - ((g - 1) >> 1), y0 - ((g - 1) >> 1), g, g, c);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * e;
        if (e2 >= dy) {
          e += dy;
          x0 += sx;
        }
        if (e2 <= dx) {
          e += dx;
          y0 += sy;
        }
      }
    }
    /** Polígono cheio; `c` pode ser uma cor ou uma função (x, y) => cor ou nulo. */
    poli(pts, c) {
      let mn = Infinity;
      let mx = -Infinity;
      for (const p of pts) {
        mn = Math.min(mn, p[1]);
        mx = Math.max(mx, p[1]);
      }
      for (let y = Math.max(0, Math.floor(mn)); y <= Math.min(this.h - 1, Math.ceil(mx)); y++) {
        const yc = y + 0.5;
        const xs = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          if (a[1] <= yc !== b[1] <= yc) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2)
          for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x <= Math.min(this.w - 1, Math.floor(xs[k + 1] - 0.5)); x++) {
            const v = typeof c === 'function' ? c(x, y) : c;
            if (v) this.px(x, y, v);
          }
      }
    }
    elipse(cx, cy, rx, ry, c) {
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
        for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
          const u = (x + 0.5 - cx) / rx;
          const v = (y + 0.5 - cy) / ry;
          if (u * u + v * v <= 1) {
            const k = typeof c === 'function' ? c(x, y) : c;
            if (k) this.px(x, y, k);
          }
        }
    }
    /** Bola sombreada em degraus, do tom escuro ao claro da rampa. */
    bola(cx, cy, rx, ry, rampa, luz = LUZ) {
      const f = typeof rampa === 'function';
      const n = f ? 5 : rampa.length;
      this.elipse(cx, cy, rx, ry, (x, y) => {
        const u = (x + 0.5 - cx) / rx;
        const v = (y + 0.5 - cy) / ry;
        const z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
        const l = u * luz[0] + v * luz[1] + z * luz[2];
        const i = Math.max(0, Math.min(n - 1, Math.floor((l * 0.5 + 0.5) * n)));
        return f ? rampa(i, x - cx, y - cy) : rampa[i];
      });
    }
    /** Membro: cilindro que afina, com luz e dobras do tecido. */
    membro(x0, y0, r0, x1, y1, r1, rampa, dobra = 0) {
      const f = typeof rampa === 'function';
      const n = f ? 5 : rampa.length;
      const sem = Math.round(r0 * 31 + r1 * 17);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const L = dx * dx + dy * dy || 1;
      const R = Math.max(r0, r1) + 1;
      const comp = Math.sqrt(L);
      for (let y = Math.floor(Math.min(y0, y1) - R); y <= Math.max(y0, y1) + R; y++)
        for (let x = Math.floor(Math.min(x0, x1) - R); x <= Math.max(x0, x1) + R; x++) {
          const px = x + 0.5 - x0;
          const py = y + 0.5 - y0;
          const t = Math.max(0, Math.min(1, (px * dx + py * dy) / L));
          const r = r0 + (r1 - r0) * t;
          const ex = px - dx * t;
          const ey = py - dy * t;
          const d2 = ex * ex + ey * ey;
          if (d2 > r * r) continue;
          const u = ex / r;
          const v = ey / r;
          const z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
          let l = u * LUZ[0] + v * LUZ[1] + z * LUZ[2];
          if (dobra) {
            const lado = (px * -dy + py * dx) / comp;
            /* dobras só perto das juntas, onde o tecido amassa */
            const junta = Math.max(0, 1 - Math.min(t, 1 - t) * 3.4);
            const onda = Math.sin((t * comp + lado * 1.1) * (dobra + 0.35) + Math.sin(lado * 0.8 + x0) * 0.9);
            if (junta > 0.25 && onda > 1.05 - junta * 0.4) l -= 0.45;
            else if (junta > 0.25 && onda < -0.93) l += 0.3;
          }
          const i = Math.max(0, Math.min(n - 1, Math.floor((l * 0.5 + 0.5) * n)));
          this.px(x, y, f ? rampa(i, (px * -dy + py * dx) / comp + sem, t * comp) : rampa[i]);
        }
    }
    /** Contorno de um ponto por fora do que está pintado. */
    contorno(c) {
      const k = cor(c);
      const fora = [];
      const { x0, y0, x1, y1 } = this;
      for (let y = y0 - 1; y <= y1 + 1; y++)
        for (let x = x0 - 1; x <= x1 + 1; x++) {
          if (this.ler(x, y)) continue;
          if (this.ler(x - 1, y) || this.ler(x + 1, y) || this.ler(x, y - 1) || this.ler(x, y + 1)) fora.push(x, y);
        }
      for (let i = 0; i < fora.length; i += 2) this.px(fora[i], fora[i + 1], k);
    }
    /** Filete de sol na borda voltada para a luz (direita e cima). */
    filete(c, prob = 1) {
      const k = cor(c);
      const l = [];
      for (let y = this.y0; y <= this.y1; y++)
        for (let x = this.x0; x <= this.x1; x++)
          if (this.ler(x, y) && (!this.ler(x + 1, y) || !this.ler(x, y - 1)) && ruido(x >> 1, y >> 1) < prob) l.push(x, y);
      for (let i = 0; i < l.length; i += 2) this.px(l[i], l[i + 1], k);
    }
    colar(o, dx, dy) {
      dx = Math.round(dx);
      dy = Math.round(dy);
      const ax = Math.max(0, o.x0, -dx);
      const bx = Math.min(o.x1, this.w - 1 - dx);
      const by = Math.min(o.y1, this.h - 1 - dy);
      if (ax > bx) return;
      for (let y = Math.max(0, o.y0, -dy); y <= by; y++) {
        let i = y * o.w + ax;
        let j = (y + dy) * this.w + ax + dx;
        for (let x = ax; x <= bx; x++, i++, j++) if (o.d[i]) this.d[j] = o.d[i];
      }
      this.x0 = Math.min(this.x0, ax + dx);
      this.x1 = Math.max(this.x1, bx + dx);
      this.y0 = Math.min(this.y0, Math.max(0, o.y0 + dy));
      this.y1 = Math.max(this.y1, by + dy);
    }
    /** Cola uma faixa que se repete na horizontal. */
    faixa(o, rolagem, dy = 0) {
      const s = ((Math.floor(rolagem) % o.w) + o.w) % o.w;
      for (let y = Math.max(0, -dy); y < Math.min(o.h, this.h - dy); y++) {
        let j = (y + dy) * this.w;
        let i = s;
        const base = y * o.w;
        for (let x = 0; x < this.w; x++, j++) {
          const v = o.d[base + i];
          if (v) this.d[j] = v;
          if (++i === o.w) i = 0;
        }
      }
    }
    /** Mistura uma cor sobre o que já existe, em degraus reticulados. */
    brilho(x, y, c, a) {
      x |= 0;
      y |= 0;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
      const i = y * this.w + x;
      const f = this.d[i];
      if (!f) return;
      const k = cor(c);
      const s = Math.min(1, Math.floor(a * 6 + bayer(x, y)) / 6);
      const m = (d) => {
        const p = (f >> d) & 255;
        return Math.round(p + (((k >> d) & 255) - p) * s);
      };
      this.d[i] = ((255 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)) >>> 0;
    }
    halo(cx, cy, rx, ry, c, forca) {
      if (tema.dia) return; /* de dia a luz artificial some */
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
        for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
          const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
          if (d < 1) this.brilho(x, y, c, (1 - d) * (1 - d * 0.4) * forca);
        }
    }
    /** Acende o que já está pintado: revela a cor em vez de cobri-la. */
    acender(cx, cy, rx, ry, k, tom = [1, 1, 1]) {
      if (tema.dia) return;
      for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(this.h - 1, cy + ry); y++)
        for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(this.w - 1, cx + rx); x++) {
          const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
          const i = y * this.w + x;
          const v = this.d[i];
          if (d >= 1 || !v) continue;
          const q = (Math.floor((1 - d) * 6 + bayer(x, y)) / 6) * k;
          this.d[i] = rgb(Math.round((v & 255) * (1 + q * tom[0])), Math.round(((v >> 8) & 255) * (1 + q * tom[1])), Math.round(((v >> 16) & 255) * (1 + q * tom[2])));
        }
    }
    /** Reestiliza as cores de uma camada (luz do entardecer, distância). */
    graduar(f) {
      const { d, w } = this;
      const m = new Map();
      for (let i = 0; i < d.length; i++) {
        const v = d[i];
        if (!v) continue;
        let r = m.get(v);
        if (r === undefined) {
          r = f(v & 255, (v >> 8) & 255, (v >> 16) & 255);
          m.set(v, r);
        }
        d[i] = r;
      }
      this.x0 = 0;
      this.y0 = 0;
      this.x1 = w - 1;
      this.y1 = this.h - 1;
    }
    /** Céu em faixas com retícula entre um tom e outro. */
    degrade(y0, y1, tons) {
      const n = tons.length - 1;
      for (let y = y0; y < y1; y++) {
        const p = ((y - y0) / (y1 - y0)) * n;
        const i = Math.min(n - 1, Math.floor(p));
        const f = p - i;
        for (let x = 0; x < this.w; x++) this.px(x, y, f > 0.2 + bayer(x, y) * 0.6 ? tons[i + 1] : tons[i]);
      }
    }
    texto(s, x, y, c, fonte = F3, esp = 1) {
      x = Math.round(x);
      if (espelhando && !virada) {
        /* a figura vai ser espelhada: escreve ao contrário para sair legível */
        const fim = 2 * x + this.largura(s, fonte, esp) - 1;
        const px = this.px;
        virada = true;
        this.px = (i, j, k) => px.call(this, fim - i, j, k);
        this.texto(s, x, y, c, fonte, esp);
        delete this.px;
        virada = false;
        return;
      }
      for (const ch0 of s) {
        if (ch0 === ' ') {
          x += fonte.w === 3 ? 2 + esp : 3 + esp;
          continue;
        }
        const nf = ch0.normalize('NFD');
        const g = fonte.g[nf[0]];
        if (!g) continue;
        const { w, l } = g;
        for (let j = 0; j < l.length; j++) for (let i = 0; i < w; i++) if ((l[j] >> (w - 1 - i)) & 1) this.px(x + i, y + j, c);
        const m = w >> 1;
        if (nf[1] === '\u0301') this.px(x + m + (w > 3 ? 1 : 0), y - 2, c), w > 3 && this.px(x + m, y - 2, c);
        if (nf[1] === '\u0303' && w > 5) for (const [i, j] of [[0, 2], [1, 3], [2, 3], [3, 2], [4, 3]]) this.px(x + i + (w > 6 ? 1 : 0), y - j, c);
        else if (nf[1] === '\u0303') this.px(x + m - 1, y - 2, c), this.px(x + m, y - 3 + (w === 3 ? 1 : 0), c), this.px(x + m + 1, y - 2, c);
        if (nf[1] === '\u0302') this.px(x + m - 1, y - 2, c), this.px(x + m, y - 3, c), this.px(x + m + 1, y - 2, c);
        if (nf[1] === '\u0327') this.px(x + m, y + l.length, c), w > 3 && this.px(x + m - 1, y + l.length + 1, c);
        x += w + esp;
      }
      return x - esp;
    }
    largura(s, fonte = F3, esp = 1) {
      let x = 0;
      for (const ch of s) {
        if (ch === ' ') x += fonte.w === 3 ? 2 + esp : 3 + esp;
        else {
          const g = fonte.g[ch.normalize('NFD')[0]];
          if (g) x += g.w + esp;
        }
      }
      return x - esp;
    }
  }

  let espelhando = false;
  let virada = false;
  /* Pilha de telas auxiliares para desenhar uma peça e contorná-la antes de colar. */
  const pilha = [];
  let nivel = 0;
  function peca(alvo, contorno, desenhar, filete, prob) {
    const t = pilha[nivel] || (pilha[nivel] = new Tela(W, H));
    nivel++;
    t.limpar();
    desenhar(t);
    if (filete) t.filete(filete, prob);
    if (contorno) t.contorno(contorno);
    alvo.colar(t, 0, 0);
    nivel--;
  }

  /** Desenha uma figura espelhada em volta de `eixo`; os letreiros continuam legíveis. */
  function espelhar(alvo, eixo, desenhar) {
    const t = pilha[nivel] || (pilha[nivel] = new Tela(W, H));
    nivel++;
    t.limpar();
    espelhando = !espelhando;
    desenhar(t);
    espelhando = !espelhando;
    for (let y = Math.max(0, t.y0); y <= t.y1; y++) for (let x = Math.max(0, t.x0); x <= t.x1; x++) {
      const v = t.d[y * W + x];
      if (v) alvo.px(2 * eixo - x, y, v);
    }
    nivel--;
  }

  /* Letras de 3 x 5, para placas e identificação. */
  const F3 = { w: 3, g: {} };
  const g3 =
    'A25755 B65656 C34443 D65556 E74647 F74644 G34553 H55755 J11152 K55655 L44447 M57755 N65555 O75557 P75744 Q75573 R65655 S34216 T72222 U55557 V55552 W55775 X55255 Y55222 Z71247 075557 126227 261247 361216 455711 574616 634757 771122 875757 975716 -00700 ';
  for (const p of g3.trim().split(' ')) F3.g[p[0]] = { w: 3, l: [...p.slice(1)].map(Number) };
  F3.g.I = { w: 1, l: [1, 1, 1, 1, 1] };
  F3.g['.'] = { w: 1, l: [0, 0, 0, 0, 1] };
  F3.g['·'] = { w: 1, l: [0, 0, 1, 0, 0] };
  F3.g[':'] = { w: 1, l: [0, 1, 0, 1, 0] };

  /* Letras de 5 x 7, para o que precisa ser lido de longe. */
  const F5 = { w: 5, g: {} };
  const g5 = {
    A: '0E11111F111111', B: '1E11111E11111E', C: '0E11101010110E', D: '1E11111111111E', E: '1F10101E10101F', F: '1F10101E101010',
    G: '0E11101711110E', H: '1111111F111111', J: '0702020202120C', K: '11121418141211', L: '1010101010101F', M: '111B1515111111',
    N: '11191513111111', O: '0E11111111110E', P: '1E11111E101010', Q: '0E11111115120D', R: '1E11111E141211', S: '0F10100E01011E',
    T: '1F040404040404', U: '1111111111110E', V: '11111111110A04', W: '11111115151B11', X: '11110A040A1111',
    Y: '11110A04040404', Z: '1F01020408101F', 0: '0E11131519110E', 1: '040C040404040E', 2: '0E11010608101F', 3: '1E01010E01011E',
    4: '02060A121F0202', 5: '1F101E0101110E', 6: '0608101E11110E', 7: '1F010204080808', 8: '0E11110E11110E', 9: '0E11110F01020C',
    '-': '0000001F000000',
  };
  for (const k of Object.keys(g5)) F5.g[k] = { w: 5, l: g5[k].match(/../g).map((h) => parseInt(h, 16)) };
  F5.g.I = { w: 3, l: [7, 2, 2, 2, 2, 2, 7] };
  F5.g['·'] = { w: 2, l: [0, 0, 0, 3, 3, 0, 0] };
  F5.g[':'] = { w: 2, l: [0, 3, 3, 0, 3, 3, 0] };
  F5.g['+'] = { w: 5, l: [0, 4, 4, 31, 4, 4, 0] };
  F5.g[','] = { w: 2, l: [0, 0, 0, 0, 1, 1, 2] };

  F5.g['.'] = { w: 2, l: [0, 0, 0, 0, 0, 3, 3] };

  /* As letras do cronômetro saem das de 5 x 7, esticadas: F7 (6 x 9) e FM, a da matéria (7 x 11, traço dobrado). */
  const esticar = (linhas, grossa) => {
    const g = {};
    for (const [k, { w, l }] of Object.entries(F5.g)) {
      const cols = w === 5 ? [0, 1, 2, 2, 3, 4] : [...Array(w).keys()];
      const n = cols.length;
      g[k] = {
        w: grossa ? n + 1 : n,
        l: linhas.map((y) => {
          const v = cols.reduce((s, x) => (s << 1) | ((l[y] >> (w - 1 - x)) & 1), 0);
          return grossa ? (v << 1) | v : v;
        }),
      };
    }
    return { w: grossa ? 7 : 6, g };
  };
  const F7 = esticar([0, 1, 1, 2, 3, 4, 5, 5, 6]);
  const FM = esticar([0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6], true);

  /* Algarismos do cronômetro: 20 x 34, traço de 5, cantos chanfrados. */
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  function algarismo(t, n, x, y, c) {
    const s = SEG[n];
    if (n === '1') {
      t.ret(x + 8, y, 5, 34, c);
      t.ret(x + 4, y + 2, 4, 5, c);
      return;
    }
    const partes = { a: [0, 0, 20, 5], g: [0, 14, 20, 5], d: [0, 29, 20, 5], f: [0, 0, 5, 19], b: [15, 0, 5, 19], e: [0, 14, 5, 20], c: [15, 14, 5, 20] };
    for (const k of s) t.ret(x + partes[k][0], y + partes[k][1], partes[k][2], partes[k][3], c);
    const furo = (i, j) => (t.d[(y + j) * t.w + x + i] = 0);
    if (s.includes('a')) furo(0, 0), furo(19, 0);
    if (s.includes('d')) furo(0, 33), furo(19, 33);
  }

  /** Quebra o texto em até `max` linhas de `larg` pontos; o que sobra vira reticências. */
  function quebrar(t, texto, larg, max, fonte, sep = ' ') {
    const linhas = [''];
    for (const p of texto.split(sep)) {
      const junto = linhas.at(-1) ? linhas.at(-1) + sep + p : p;
      if (linhas.at(-1) === '' || t.largura(junto, fonte) <= larg) linhas[linhas.length - 1] = junto;
      else linhas.push(p);
    }
    const corta = (l, fim) => {
      if (t.largura(l + fim, fonte) <= larg) return l + fim;
      while (l && t.largura(l + '...', fonte) > larg) l = l.slice(0, -1).trimEnd();
      return l + '...';
    };
    return linhas.slice(0, max).map((l, i) => corta(l, i === max - 1 && linhas.length > max ? '...' : ''));
  }

  /** Acalma o fundo atrás do cronômetro, com as bordas se desfazendo, para o texto se ler sobre qualquer cena. */
  function veu(t, cx, meia, fim, tom, forca) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(tom.slice(i, i + 2), 16));
    const y1 = Math.min(t.h, fim + 18);
    const x1 = Math.min(t.w, cx + meia + 46);
    for (let y = 0; y < y1; y++) {
      const ky = y <= fim ? 1 : 1 - (y - fim) / 18;
      for (let x = Math.max(0, cx - meia - 46); x < x1; x++) {
        const kx = Math.min(1, 1 - (Math.abs(x - cx) - meia) / 46);
        const k = Math.round(kx * ky * 8 + bayer(x, y) - 0.5) / 8 * forca;
        if (k <= 0) continue;
        const i = y * t.w + x;
        const v = t.d[i];
        const m = (s, a) => Math.round(((v >> s) & 255) * (1 - k) + a * k);
        t.d[i] = ((255 << 24) | (m(16, b) << 16) | (m(8, g) << 8) | m(0, r)) >>> 0;
      }
    }
  }

  /** Cronômetro no céu da cena: o tempo, a matéria e as baterias, nessa ordem. */
  function relogio(t, seg, estudo, op) {
    const cores = tema.dia
      ? { cor: '#1d2630', sombra: '#e6ebec', baterias: '#6b3f08' }
      : { cor: op.cor, sombra: op.sombra, baterias: '#e0b45a' };
    const emPe = t.w < 400;
    const larg = emPe ? t.w - 14 : 456;
    const y = emPe ? op.y : 7;
    let base = y + 43;
    const blocos = [
      [estudo.materia, cores.cor, FM, emPe ? 2 : 1, 14, ' '],
      [op.pausado ? ['PAUSADO', estudo.baterias].filter(Boolean).join(' · ') : estudo.baterias, cores.baterias, F7, emPe ? 2 : 1, 13, ' · '],
    ];
    const linhas = [];
    for (const [texto, cor, fonte, max, passo, sep] of blocos) {
      if (!texto) continue;
      for (const l of quebrar(t, texto, larg, max, fonte, sep)) linhas.push({ l, cor, fonte, y: base, w: t.largura(l, fonte) }), (base += passo);
      base += 3;
    }
    veu(t, op.x, Math.max(82, ...linhas.map((l) => l.w / 2 + 14)) | 0, base - 4, tema.dia ? '#dfe6e8' : '#07090d', tema.dia ? 0.78 : 0.66);
    const dois = (n) => String(Math.floor(n)).padStart(2, '0');
    let x = Math.round(op.x - 82);
    if (!(op.pausado && Math.floor(op.t * 1.5) % 2)) {
      /* pisca devagar enquanto está pausado */
      peca(t, cores.sombra, (b) => {
        for (const [i, par] of [dois(seg / 3600), dois((seg / 60) % 60), dois(seg % 60)].entries()) {
          algarismo(b, par[0], x, y, cores.cor);
          algarismo(b, par[1], x + 24, y, cores.cor);
          x += 44;
          if (i < 2) {
            b.ret(x + 5, y + 8, 5, 5, cores.cor);
            b.ret(x + 5, y + 21, 5, 5, cores.cor);
            x += 16;
          }
        }
      });
    }
    /* sobre o véu, o contorno só empastaria a letra */
    for (const { l, cor, fonte, y: ly, w } of linhas) t.texto(l, op.x - w / 2, ly, cor, fonte);
  }

  /** Ruído suave, para manchas de camuflado e de parede. */
  function mancha(x, y) {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = x - i;
    const v = y - j;
    const a = ruido(i, j) * (1 - u) + ruido(i + 1, j) * u;
    const b = ruido(i, j + 1) * (1 - u) + ruido(i + 1, j + 1) * u;
    return a * (1 - v) + b * v;
  }
  /** Cor da noite: menos saturada, mais escura e puxada para o azul. De dia, só tira um pouco da cor. */
  function noite(sat, r, g, b, dia) {
    const [ds, dk, da] = dia || (sat < 0.41 ? [0.5, 0.68, 58] : [0.7, 0.93, 8]);
    const f = (R, G, B) => {
      const l = 0.3 * R + 0.59 * G + 0.11 * B;
      if (tema.dia) return rgb(Math.round((l + (R - l) * ds) * dk + da * 0.88), Math.round((l + (G - l) * ds) * dk + da), Math.round((l + (B - l) * ds) * dk + da * 1.12));
      return rgb(Math.round((l + (R - l) * sat) * r + 3), Math.round((l + (G - l) * sat) * g + 4), Math.round((l + (B - l) * sat) * b + 7));
    };
    f.hex = (h) => {
      const v = cor(h);
      return f(v & 255, (v >> 8) & 255, (v >> 16) & 255);
    };
    return f;
  }

  /** Céu do dia: azul lavado, com nuvens claras de base cinza. */
  function ceuDia(t, y1, semente) {
    t.degrade(0, y1, ['#8fb0c6', '#9bb9cc', '#a8c3d1', '#b6ccd6', '#c4d4d9', '#d1dbdb', '#dbdfda']);
    const s = sorteio(semente);
    for (let n = 0; n < 7; n++) {
      const cx = (n + 0.2 + s() * 0.6) * (W / 7);
      const cy = 16 + s() * (y1 * 0.5);
      const l = 26 + s() * 34;
      for (let i = 0; i < 11; i++) {
        const x = cx + (s() - 0.5) * l * 1.5;
        const r = 4 + s() * 8 * (1 - Math.abs(x - cx) / l);
        t.elipse(x, cy - r * 0.55, r * 1.7, r, (a, b) => {
          if (b > cy + 1) return 0;
          const v = (b - cy + r * 1.4) / (r * 1.5) + (bayer(a, b) - 0.5) * 0.4;
          return v < 0.35 ? '#eef1ee' : v < 0.8 ? '#e0e6e5' : '#c5d0d4';
        });
      }
    }
  }

  /** Monta a cena no tema pedido. */
  function preparar(cena, dia) {
    tema.dia = Boolean(dia);
    tema.clarear = false;
    cena.iniciar();
  }
  /* ---------- a pausa: café (ou a tropa parada em forma) ---------- */
  const misto = (a, b, k) => a + (b - a) * k;
  const suave = (a, b, v) => {
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  /** O descanso dura 64 segundos até repetir, com goles e conversa fora de compasso entre as pessoas. */
  const CAFE = 64;
  const GOLES = [[3, 11.5, 21, 30, 41, 50.5, 59], [7, 16.5, 25, 36.5, 46, 56], [1.6, 13.6, 27.4, 33, 44, 53.4], [9, 18.6, 31.6, 39, 48.6, 60.4]];
  /** 0 com o copo na altura do peito, 1 na boca. */
  const gole = (s, quem) => {
    const l = s % CAFE;
    return GOLES[quem % 4].reduce((a, g) => a + suave(g, g + 0.8, l) - suave(g + 1.9, g + 2.8, l), 0);
  };
  /** Vez de falar: o copo desce e a boca mexe. */
  const FALAS = [[5.8, 10.6, 0], [14, 16.4, 1], [19.6, 24.6, 1], [28.4, 29.8, 0], [32.8, 36, 0], [39.8, 43.6, 1], [49, 50.3, 1], [53.3, 55.6, 0], [58, 58.9, 0]];
  const falando = (s, quem) => FALAS.some(([a, b, n]) => n === quem % 2 && s % CAFE > a && s % CAFE < b) && gole(s, quem) < 0.1;
  const respira = (s, quem) => (Math.sin(s * 1.5 + quem * 1.9) > 0 ? 1 : 0);

  /** Copo de papel com luva parda; (x, y) é o meio do copo, na mão. */
  function copo(b, x, y) {
    x = Math.round(x);
    y = Math.round(y);
    b.poli([[x - 3, y - 5], [x + 3, y - 5], [x + 2.4, y + 4], [x - 2.4, y + 4]], (i) => (i > x ? '#d8d5ca' : '#aba89e'));
    b.ret(x - 2, y - 2, 5, 4, '#7d5a3a');
    b.ret(x - 3, y - 6, 7, 1, '#e6e3d8');
  }
  function vapor(t, x, y, s) {
    for (let k = 0; k < 9; k++) {
      const p = (s * 0.42 + k / 9) % 1;
      t.brilho(Math.round(x + Math.sin(p * 7 + k) * 1.8), Math.round(y - 3 - p * 13), tema.dia ? '#ffffff' : '#9aa4aa', 0.62 * (1 - p));
    }
  }
  function sombraNoChao(t, x, y, l) {
    for (let i = -l; i <= l; i++) for (let j = -3; j <= 3; j++) t.brilho(Math.round(x) + i, y + j, '#050506', 0.85 * (1 - Math.hypot(i / (l + 1), j / 4)));
  }
  /** Mesinha dobrável com a garrafa térmica, copos e pão de queijo; `h` é a altura do tampo. */
  function mesinha(t, x, y, s, h = 38) {
    sombraNoChao(t, x, y, 24);
    peca(t, '#07080a', (b) => {
      const c = ['#23272b', '#3b4146', '#596066'];
      b.linha(x - 15, y - h + 2, x + 12, y - 1, c[0], 2);
      b.linha(x + 15, y - h + 2, x - 12, y - 1, c[1], 2);
      b.ret(x - 21, y - h, 43, 3, c[2]);
      b.ret(x - 21, y - h, 43, 1, '#7d858a');
    });
    peca(t, '#07080a', (b) => {
      /* garrafa térmica */
      b.ret(x - 14, y - h - 19, 9, 19, '#6d3029');
      b.ret(x - 14, y - h - 19, 2, 19, '#4a1f1b');
      b.ret(x - 7, y - h - 19, 1, 19, '#955045');
      b.ret(x - 14, y - h - 22, 9, 3, '#24282c');
      b.ret(x - 12, y - h - 25, 5, 3, '#363c41');
      b.ret(x - 5, y - h - 21, 3, 2, '#24282c');
      b.linha(x - 15, y - h - 16, x - 17, y - h - 12, '#24282c', 2);
      b.linha(x - 17, y - h - 12, x - 15, y - h - 6, '#24282c', 2);
      /* prato de pão de queijo */
      b.ret(x + 1, y - h - 2, 18, 2, '#a9a79d');
      for (const [i, j] of [[3, 2], [8, 2], [13, 2], [6, 5], [11, 5]]) b.bola(x + i + 2, y - h - 2 - j, 2.9, 2.5, ['#7d5426', '#a87a3c', '#cda25c', '#e2c287']);
    });
    peca(t, '#07080a', (b) => copo(b, x - 2, y - h - 5));
    vapor(t, x - 2, y - h - 10, s);
  }

  function dobra(x0, y0, x1, y1, a, b, s) {
    const d = Math.max(Math.abs(a - b) + 0.1, Math.min(a + b - 0.05, Math.hypot(x1 - x0, y1 - y0)));
    const th = Math.atan2(y1 - y0, x1 - x0) + s * Math.acos((a * a + d * d - b * b) / (2 * a * d));
    return [x0 + a * Math.cos(th), y0 + a * Math.sin(th)];
  }
  /** Policial de pé, de perfil, com o copo na mão. `e` é a escala (124 pontos de altura em 1); `o` traz a farda. */
  const lateral = new Tela(150, 150);
  function emPe(t, X, Y, lado, e, o) {
    const x = 70;
    const y = 144;
    const J = '#090b0d';
    lateral.limpar();
    if (lado < 0) espelhando = !espelhando;
    peca(lateral, '#060708', (b) => {
      const hy = y - 55.4 * e;
      const sx = x + e;
      const sy = hy - 45 * e - o.resp * 0.6;
      const perna = (dx, r, br) => {
        const ax = x + dx * e;
        const ay = y - 4.6 * e;
        const [jx, jy] = dobra(x, hy, ax, ay, 27 * e, 25 * e, -1);
        const alto = o.cano || 0.2;
        peca(b, J, (k) => {
          k.membro(ax - 2 * e, ay + 2.2 * e, 2.7 * e, ax + 7 * e, ay + 2.8 * e, 2.2 * e, br);
          k.membro(misto(ax, jx, alto), misto(ay, jy, alto), 4 * e, ax, ay, 3.5 * e, br);
        });
        peca(b, J, (k) => {
          k.membro(x, hy, 7.8 * e, jx, jy, 5.9 * e, r, 0.5);
          k.membro(jx, jy, 5.9 * e, misto(ax, jx, alto), misto(ay, jy, alto), 4.6 * e, r, 0.6);
          if (o.joelheira) k.bola(jx + 2 * e, jy, 4.4 * e, 5.2 * e, o.joelheira);
        });
      };
      const braco = (ox, mx, my, r, pele, perto) => {
        const px = sx + ox * e;
        const py = sy + 2 * e;
        const [ex, ey] = dobra(px, py, mx, my, 21 * e, 22 * e, 1);
        peca(b, J, (k) => k.bola(mx, my, 3.1 * e, 2.9 * e, pele));
        peca(b, J, (k) => {
          k.membro(ex, ey, 4.4 * e, misto(ex, mx, 0.86), misto(ey, my, 0.86), 3 * e, r, 0.4);
          k.membro(px, py, 5.7 * e, ex, ey, 4.6 * e, r, 0.4);
          if (perto && o.manga) o.manga(k, misto(px, ex, 0.5), misto(py, ey, 0.5), e);
        });
      };
      const escuro = (r) => r.map((_, i) => r[Math.max(0, i - 1)]);
      braco(3, x + 7 * e, y - 60 * e, escuro(o.camisa), escuro(o.pele), false);
      perna(6, escuro(o.calca), o.bota);
      perna(-3, o.calca, o.bota);
      peca(b, J, (k) => {
        k.poli([[sx - 5 * e, sy - 5 * e], [sx + 4 * e, sy - 4 * e], [sx + 8.5 * e, sy + 6 * e], [sx + 9 * e, sy + 18 * e], [x + 8 * e, hy + e], [x - 8 * e, hy + e], [x - 7.6 * e, hy - 12 * e], [sx - 9 * e, sy + 6 * e]], (i) => o.camisa[i > sx + 5 * e ? 3 : i < sx - 4 * e ? 1 : 2]);
        k.ret(x - 8 * e, hy - 3 * e, 16 * e, 3, o.cinto || '#17191c');
        k.poli([[x - 5 * e, hy - 2 * e], [x + e, hy - 2 * e], [x, hy + 11 * e], [x - 4 * e, hy + 11 * e]], '#17191c');
        k.ret(x - 6 * e, hy - 7 * e, 4, 5, '#30353a');
      });
      peca(b, J, (k) => {
        const m = (sx + x) / 2;
        k.poli([[sx - 6 * e, sy - 3 * e], [sx + 4 * e, sy - 2 * e], [sx + 10 * e, sy + 7 * e], [sx + 10.6 * e, sy + 20 * e], [m + 9.4 * e, hy - 9 * e], [m - 9 * e, hy - 9 * e], [sx - 11 * e, sy + 16 * e], [sx - 10 * e, sy + 4 * e]], (i) => o.colete[i > sx + 6 * e ? 3 : i > sx - 5 * e ? 2 : 1]);
        k.ret(m + 3 * e, sy + 20 * e, 7 * e, 9 * e, o.colete[1]);
        k.ret(m + 3 * e, sy + 20 * e, 7 * e, 1, o.colete[4]);
        if (o.peito) o.peito(k, sx, sy, e);
      });
      const h = sx + 3 * e;
      const j = sy - 17 * e;
      peca(b, J, (k) => {
        const g = (l) => l.map(([u, v]) => [h + u * e, j + v * e]);
        k.membro(h - 1.5 * e, j + 6 * e, 4 * e, sx - 0.5, sy - 3 * e, 4.6 * e, o.pele);
        k.poli(g([[-6, -5], [5, -5], [5.8, -2], [8, 1.8], [6.2, 2.8], [5.8, 4.6], [5, 7], [2.6, 8.2], [-1.6, 6.6], [-5, 2.6]]), (i) => o.pele[i > h + 3 * e ? 3 : i > h - 2 * e ? 2 : 1]);
        k.poli(g([[-6.6, 1], [-7.6, -3], [-5.8, -7.2], [-1, -9.2], [4, -8.6], [6.4, -5.4], [5, -4], [0.6, -4.4], [-1, -1], [-1.4, 1.6], [-4, 4]]), (i, v) => o.cabelo[v < j - 6 * e ? 2 : 1]);
        k.ret(h - 2 * e, j, 2, 2, o.pele[1]);
        k.ret(h + 3 * e, j - 1.4 * e, 2, 1, '#0d0b0a');
        k.ret(h + 4 * e, j + 4.6 * e, 2, o.fala ? 2 : 1, o.pele[0]);
        if (o.chapeu) o.chapeu(k, g, h, j, e);
      });
      const mx = sx + misto(15, 12.4, o.gole) * e;
      const my = sy + misto(16, -5.5, o.gole) * e;
      peca(b, J, (k) => copo(k, mx + 1, my - 3));
      braco(-3, mx, my, o.camisa, o.pele, true);
    });
    if (lado < 0) espelhando = !espelhando;
    for (let j = Math.max(0, lateral.y0); j <= lateral.y1; j++) for (let i = Math.max(0, lateral.x0); i <= lateral.x1; i++) {
      const c = lateral.ler(i, j);
      if (c) t.px(Math.round(X) + (i - x) * lado, Math.round(Y) + j - y, c);
    }
    if (o.gole < 0.2) vapor(t, X + 17 * e * lado, Y - 91 * e, o.s);
  }

  /* ---------- gente articulada, para as cenas em que as pessoas andam e pegam coisas ---------- */
  const tomDe = (r, i, x, y) => (typeof r === 'function' ? r(i, x, y) : r[Math.min(i, r.length - 1)]);
  const escurece = (r) => (typeof r === 'function' ? (i, x, y) => r(Math.max(0, i - 1), x, y) : r.map((_, i) => r[Math.max(0, i - 1)]));
  /** Pés de quem anda: `f` de 0 a 1 é a passada; devolve [frente, altura] dos dois pés e a altura do quadril. */
  const PASSADA = 54;
  function andando(f) {
    const pe = (q) => {
      q = ((q % 1) + 1) % 1;
      const m = PASSADA / 4;
      if (q < 0.5) return [m - PASSADA * q, 4.6 + Math.max(0, (q - 0.38) / 0.12) * 3];
      const s = (q - 0.5) * 2;
      return [misto(-m, m, s * s * (3 - 2 * s)), 4.6 + 3 * (1 - s) ** 2 + 5 * Math.sin(Math.PI * s)];
    };
    const b = Math.cos(f * 2 * Math.PI);
    return { pes: [pe(f), pe(f + 0.5)], quadril: 54.4 + 0.9 * Math.cos(f * 4 * Math.PI + Math.PI), perto: [2 - 11 * b, 57 + 2 * Math.abs(b)], longe: [2 + 11 * b, 57 + 2 * Math.abs(b)] };
  }
  const oficina = new Tela(190, 190);
  /** Cola a figura pronta, virada para `lado`, só onde `dentro` deixar. */
  function soltar(t, X, Y, lado, x, y, dentro) {
    for (let j = Math.max(0, oficina.y0); j <= oficina.y1; j++) for (let i = Math.max(0, oficina.x0); i <= oficina.x1; i++) {
      const c = oficina.ler(i, j);
      if (!c) continue;
      const a = Math.round(X) + (i - x) * lado;
      const b = Math.round(Y) + j - y;
      if (!dentro || dentro(a, b)) t.px(a, b, c);
    }
  }
  /** Pessoa de perfil. `r` é a roupa; `o` a pose, em pontos de uma figura de 124: mãos e pés como [à frente, altura]. */
  function pessoa(t, X, Y, lado, e, r, o) {
    const x = 90;
    const y = 180;
    const J = '#090b0d';
    const larg = r.fem ? 0.9 : 1;
    oficina.limpar();
    if (lado < 0) espelhando = !espelhando;
    peca(oficina, '#060708', (b) => {
      const hx = x;
      const hy = y - (o.quadril ?? 55.4) * e;
      const inc = (o.inclina || 0) * e;
      const sx = hx + e + inc;
      const sy = hy - Math.sqrt(Math.max(100 * e * e, (45 * e) ** 2 - inc * inc)) - (o.resp || 0) * 0.6;
      const pende = Math.max(0, inc / (45 * e));
      const perna = ([dx, h], pal, br) => {
        const ax = x + dx * e;
        const ay = y - h * e;
        const [jx, jy] = dobra(hx, hy, ax, ay, 27 * e, 25 * e, -1);
        const alto = r.cano || 0.18;
        peca(b, J, (k) => {
          k.membro(ax - 2 * e, ay + 2.2 * e, 2.7 * e, ax + 7 * e, ay + 2.8 * e, 2.2 * e, br);
          k.membro(misto(ax, jx, alto), misto(ay, jy, alto), 4 * e, ax, ay, 3.5 * e, br);
        });
        peca(b, J, (k) => {
          k.membro(hx, hy, 7.8 * e, jx, jy, 5.8 * e, pal, 0.5);
          k.membro(jx, jy, 5.8 * e, misto(ax, jx, alto), misto(ay, jy, alto), 4.6 * e, pal, 0.6);
          if (r.joelheira) k.bola(jx + 2 * e, jy, 4.2 * e, 5 * e, r.joelheira);
        });
      };
      const maos = [];
      const braco = (ox, [mu, mv], perto, item) => {
        const px = sx + ox * e;
        const py = sy + 2 * e;
        let mx = x + mu * e;
        let my = y - mv * e;
        const d = Math.hypot(mx - px, my - py);
        const est = (perto && o.estica) || 1; /* braço da arma esticado à frente: o ombro avança junto */
        const max = (43 + (est - 1) * 50) * e;
        if (d > max) (mx = px + ((mx - px) * max) / d), (my = py + ((my - py) * max) / d);
        const [ex, ey] = dobra(px, py, mx, my, 21 * e * est, 23 * e * est, 1);
        const pele = perto ? r.pele : escurece(r.pele);
        const pano = perto ? r.camisa : escurece(r.camisa);
        const ate = r.curta ? 0.62 : 1;
        if (item) item(b, Math.round(mx), Math.round(my), e);
        peca(b, J, (k) => {
          if (r.curta) k.membro(misto(px, ex, 0.5), misto(py, ey, 0.5), 4.2 * e, ex, ey, 3.8 * e, pele);
          k.membro(ex, ey, (r.curta ? 3.8 : 4.4) * e, misto(ex, mx, 0.86), misto(ey, my, 0.86), 2.8 * e, r.curta ? pele : pano, 0.3);
          k.bola(mx, my, 3.1 * e, 2.9 * e, r.luva ? (perto ? r.luva : escurece(r.luva)) : pele);
        });
        peca(b, J, (k) => {
          k.membro(px, py, 5.7 * e * larg, misto(px, ex, ate), misto(py, ey, ate), (r.curta ? 5.1 : 4.6) * e, pano, 0.4);
          if (perto && r.manga) r.manga(k, misto(px, ex, 0.42), misto(py, ey, 0.42), e);
        });
        maos.push([mx, my]);
      };
      if (o.longe) braco(3, o.longe, false, o.itemLonge);
      const pes = o.pes || [[-3, 4.6], [6, 4.6]];
      perna(pes[1], escurece(r.calca), r.bota);
      perna(pes[0], r.calca, r.bota);
      const eixo = Math.atan2(inc, hy - sy);
      const P = (u, v) => [misto(sx, hx, v / 45) + u * e * larg * Math.cos(eixo), sy + v * e * Math.cos(eixo) + u * e * Math.sin(eixo)];
      peca(b, J, (k) => {
        k.poli([P(-5, -5), P(4, -4), P(8.5, 6), P(9, 18), P(8, 45), P(-8, 45), P(-7.6, 33), P(-9, 6)], (i, j) => tomDe(r.camisa, i > sx + 5 * e - pende * (j - sy) ? 3 : i < sx - 4 * e - pende * (j - sy) ? 1 : 2, i, j));
        k.linha(...P(-8, 43), ...P(8, 43), r.cinto || '#17191c', 3);
      });
      if (r.colete) peca(b, J, (k) => {
        k.poli([P(-6, -3), P(4, -2), P(10, 7), P(10.6, 20), P(9.4, 35), P(-9, 35), P(-11, 16), P(-10, 4)], (i, j) => tomDe(r.colete, i > sx + 6 * e - pende * (j - sy) ? 3 : i > sx - 5 * e - pende * (j - sy) ? 2 : 1, i, j));
        k.poli([P(4, 20), P(11, 20), P(11, 29), P(4, 29)], tomDe(r.colete, 1, 5, 5));
        k.linha(...P(4, 20), ...P(11, 20), tomDe(r.colete, 4, 5, 5));
        if (r.peito) r.peito(k, P, e);
      });
      if (r.coldre) peca(b, J, (k) => {
        k.poli([[hx - 5 * e, hy - 2 * e], [hx + 1.4 * e, hy - 2 * e], [hx + 0.6 * e, hy + 11 * e], [hx - 4 * e, hy + 11 * e]], '#17191c');
        k.ret(hx - 4 * e, hy + 3 * e, 4 * e, 1, '#33383d');
        if (!o.semArma) k.poli([[hx - 7 * e, hy - 8 * e], [hx - 3 * e, hy - 8.6 * e], [hx - 1 * e, hy - 2 * e], [hx - 4.6 * e, hy - 1.6 * e]], '#33383e');
      });
      if (r.tronco) r.tronco(b, P, e);
      const h = sx + 3 * e + inc * 0.16;
      const j = sy - 17 * e + Math.max(-0.5, o.cabeca || 0) * 1.6 + pende * 5 * e;
      const giro = (o.cabeca || 0) * 0.16 + pende * 0.5;
      const g = (l) => l.map(([u, v]) => [h + (u * Math.cos(giro) - v * Math.sin(giro)) * e, j + (u * Math.sin(giro) + v * Math.cos(giro)) * e]);
      peca(b, J, (k) => {
        if (r.rabo) r.rabo(k, g, e);
        k.membro(h - 1.5 * e, j + 6 * e, (r.fem ? 3.5 : 4) * e, sx - 0.5, sy - 3 * e, (r.fem ? 4 : 4.6) * e, r.pele);
        k.poli(g([[-6, -5], [5, -5], [5.8, -2], [8, 1.8], [6.2, 2.8], [5.8, 4.6], [5, 7], [2.6, 8.2], [-1.6, 6.6], [-5, 2.6]]), (i) => tomDe(r.pele, i > h + 3 * e ? 3 : i > h - 2 * e ? 2 : 1));
        k.poli(g([[-6.6, 1], [-7.6, -3], [-5.8, -7.2], [-1, -9.2], [4, -8.6], [6.4, -5.4], [5, -4], [0.6, -4.4], [-1, -1], [-1.4, 1.6], [-4, 4]]), (i, v) => r.cabelo[v < j - 6 * e ? 2 : 1]);
        const [[ox, oy]] = g([[-1.4, 0.6]]);
        k.ret(ox - 1, oy - 1, 2, 2, tomDe(r.pele, 1));
        const [[zx, zy]] = g([[3.6, -1.2]]);
        k.ret(zx, zy, 2, 1, '#0d0b0a');
        const [[bx, by]] = g([[4.2, 4.8]]);
        k.ret(bx, by, 2, o.fala ? 2 : 1, tomDe(r.pele, 0));
        if (r.barba) k.poli(g([[-1, 3], [2, 5], [5.6, 4.6], [5, 7.2], [2.6, 8.4], [-1.4, 6.8]]), r.cabelo[1]);
        if (r.cabeca) r.cabeca(k, g, e, o);
      });
      if (o.perto) braco(-3, o.perto, true, o.itemPerto);
      if (o.porCima) o.porCima(b, maos, e);
    });
    if (lado < 0) espelhando = !espelhando;
    soltar(t, X, Y, lado, x, y, o.dentro);
  }
  /** Pessoa de frente ou de costas (`o.costas`); mãos como [para fora, altura]; `passo` ergue um pé de cada vez. */
  function defronte(t, X, Y, e, r, o) {
    const x = 90;
    const y = 180;
    const J = '#090b0d';
    const l = r.fem ? 0.9 : 1;
    const A = (u) => x + u * e;
    const B = (v) => y - v * e;
    oficina.limpar();
    peca(oficina, '#060708', (b) => {
      const p = o.passo === undefined ? 0 : Math.sin(o.passo * 2 * Math.PI);
      for (const s of [-1, 1]) {
        const sobe = Math.max(0, p * s) * 7;
        peca(b, J, (k) => {
          k.membro(A(6.2 * s), B(6 + sobe), 3.6 * e, A(7 * s), B(3 + sobe), 3.6 * e, r.bota);
          k.membro(A(4.6 * s), B(54), 7.4 * e, A(5.6 * s), B(30 + sobe * 0.7), 5.7 * e, r.calca, 0.5);
          k.membro(A(5.6 * s), B(30 + sobe * 0.7), 5.7 * e, A(6.2 * s), B(9 + sobe), 4.5 * e, r.calca, 0.6);
        });
      }
      const braco = (s) => {
        const [mu, mv] = (o.maos && o.maos[s < 0 ? 0 : 1]) || [16.5, 52 + p * 3 * s];
        const [px, py, mx, my] = [A(13.4 * s * l), B(97), A(mu * s), B(mv)];
        const [ex, ey] = dobra(px, py, mx, my, 21 * e, 23 * e, s);
        peca(b, J, (k) => {
          k.membro(ex, ey, 4 * e, mx, my, 2.8 * e, r.curta ? r.pele : r.camisa);
          k.bola(mx, my, 3 * e, 3.2 * e, r.luva || r.pele);
          k.membro(px, py, 5.6 * e, misto(px, ex, r.curta ? 0.62 : 1), misto(py, ey, r.curta ? 0.62 : 1), 4.6 * e, r.camisa, 0.4);
        });
      };
      if (!o.costas || !o.presas) braco(-1), braco(1);
      peca(b, J, (k) => k.poli([[-5, 104], [5, 104], [15 * l, 99], [15.6 * l, 90], [11.6 * l, 72], [11 * l, 53], [-11 * l, 53], [-11.6 * l, 72], [-15.6 * l, 90], [-15 * l, 99]].map(([u, v]) => [A(u), B(v)]), (i, j) => tomDe(r.camisa, i > A(8) ? 3 : i < A(-8) ? 1 : 2, i, j)));
      b.ret(A(-11 * l), B(56), 22 * e * l, 3, r.cinto || '#17191c');
      if (r.colete) peca(b, J, (k) => {
        k.poli([[-8, 101], [8, 101], [12, 92], [12.4, 64], [-12.4, 64], [-12, 92]].map(([u, v]) => [A(u * l), B(v)]), (i, j) => tomDe(r.colete, i > A(7) ? 3 : i < A(-7) ? 1 : 2, i, j));
        if (r.letreiro) k.texto(r.letreiro, x - k.largura(r.letreiro) / 2, B(90), r.corLetreiro || '#c9a33a');
        if (!o.costas) for (const u of [-10, -3, 4]) k.ret(A(u), B(76), 6 * e, 8 * e, tomDe(r.colete, 1, u, 3)), k.ret(A(u), B(76), 6 * e, 1, tomDe(r.colete, 4, u, 3));
      });
      if (o.costas && o.presas) braco(-1), braco(1);
      const cx = A(0);
      const cy = B(116);
      peca(b, J, (k) => {
        k.membro(cx, cy + 8 * e, 4 * e, cx, B(101), 4.4 * e, r.pele);
        if (o.costas) k.elipse(cx, cy, 7.2 * e, 8.8 * e, (i, j) => (j > cy + 5 * e ? tomDe(r.pele, 2) : r.cabelo[i > cx + 2 ? 2 : 1]));
        else {
          k.elipse(cx, cy, 6.8 * e, 8.8 * e, (i) => tomDe(r.pele, i > cx + 2 * e ? 3 : i < cx - 4 * e ? 1 : 2));
          k.poli([[-7, 0], [-7.2, -6], [-3, -10], [4, -10], [7.4, -5], [7, 0], [5.4, -4], [-5.4, -4]].map(([u, v]) => [cx + u * e, cy + v * e]), r.cabelo[1]);
          k.ret(cx - 3 * e - 1, cy - e, 2, 1, '#0d0b0a'), k.ret(cx + 3 * e - 1, cy - e, 2, 1, '#0d0b0a');
          k.ret(cx - 1, cy + 4.6 * e, 3, 1, tomDe(r.pele, 0));
        }
        if (r.cabecaDefronte) r.cabecaDefronte(k, cx, cy, e, o);
      });
    });
    soltar(t, X, Y, 1, x, y, o.dentro);
  }

  /** Desenha um quadro: o primeiro plano clareia de dia, o cronômetro tem cor própria.
      `pausa` leva os segundos de descanso (s) e o quanto ele já tomou a cena (k, de 0 a 1). */
  let outra;
  function pintar(t, cena, tempo, pausa) {
    tema.clarear = true;
    const k = pausa ? Math.max(0, Math.min(1, pausa.k)) : 0;
    if (k >= 1) cena.desenhar(t, tempo, pausa.s);
    else {
      cena.desenhar(t, tempo);
      if (k > 0) {
        if (!outra) outra = new Tela(W, H);
        tema.clarear = true;
        cena.desenhar(outra, tempo, pausa.s);
        for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (ruido(x >> 1, y >> 1) < k) t.d[i] = outra.d[i];
      }
    }
    tema.clarear = false;
  }

  /** Onde a cena está: `t` segundos de cena, `s` de descanso e `k` de 0 (cena) a 1 (descanso). */
  const PASSAGEM = 0.9;
  const ponto = (agora, descansando) => ({ t: 0, s: 0, k: descansando ? 1 : 0, em: agora });
  /** Leva o ponto até `agora` (segundos). No descanso a cena espera; ao voltar, segue de onde estava. */
  function andar(p, agora, descansando) {
    const d = Math.max(0, agora - p.em);
    p.em = agora;
    if (descansando) {
      p.s += d;
      p.k = Math.min(1, p.k + d / PASSAGEM);
    } else {
      p.t += d;
      p.k = Math.max(0, p.k - d / PASSAGEM);
      p.s = p.k > 0 ? p.s + d : 0;
    }
    return p;
  }

  /** Medidas da cena numa tela em pé, em pontos: recorta os lados para as pessoas ficarem grandes. */
  function emRetrato(largura, altura) {
    const r = altura / largura;
    if (!(r > 1)) return null;
    const w = Math.max(200, Math.round(340 / r));
    return { w, h: Math.round(w * r) };
  }
  /** Borda esquerda do recorte: passeia devagar entre os lados da cena; no descanso, para em quem toma o café. */
  function janela(cena, p, w) {
    const [de, ate, cafe] = cena.foco;
    const vai = Math.max(-1, Math.min(1, 1.3 * Math.sin(((p.t + p.s) * 2 * Math.PI) / 56 - Math.PI / 2)));
    const passeio = (de + ate) / 2 + ((ate - de) / 2) * vai;
    const x = cafe === undefined ? passeio : passeio + (cafe - passeio) * p.k * p.k * (3 - 2 * p.k);
    return Math.max(0, Math.min(W - w, Math.round(x - w / 2)));
  }
  /** Copia o recorte para a tela em pé, com o céu (ou a parede) subindo até o alto. */
  function enquadrar(alvo, t, x0) {
    const alto = alvo.h - H;
    const s = [0, 0, 0];
    for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) s[c] += (t.d[x] >> (8 * c)) & 255;
    const [r, g, b] = s.map((v) => Math.round(v / W));
    const fundo = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    for (let y = 0; y < alvo.h; y++) {
      const o = y * alvo.w;
      if (y >= alto) alvo.d.set(t.d.subarray((y - alto) * W + x0, (y - alto) * W + x0 + alvo.w), o);
      else {
        const some = (alto - y) / 26;
        /* estrela ou fio de um ponto só não vira risco: vale o que se repete no vizinho */
        for (let x = 0; x < alvo.w; x++) {
          const i = x0 + x;
          const so = i > 0 && i < W - 1 && t.d[i - 1] === t.d[i + 1];
          alvo.d[o + x] = bayer(x, y) >= some ? t.d[so ? i - 1 : i] : fundo;
        }
      }
    }
  }
  /** Altura do relógio na tela em pé: no meio do céu, sem encostar nos botões do alto. */
  const alturaDoRelogio = (alvo) => Math.max(14, Math.round((alvo.h - H - 96) / 2));

  return {
    ponto, andar, emRetrato, janela, enquadrar, alturaDoRelogio,
    tema, ceuDia, preparar, pintar, mancha,
    noite, W, H, Tela, cor, rgb, bayer, sorteio, ruido, peca, F3, F5, relogio,
    espelhar, copo, vapor, mesinha, sombraNoChao, emPe, pessoa, defronte, andando, dobra, misto, suave, gole, falando, respira, CAFE };
})();
