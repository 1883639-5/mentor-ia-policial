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
        if (nf[1] === '\u0303') this.px(x + m - 1, y - 2, c), this.px(x + m, y - 3 + (w === 3 ? 1 : 0), c), this.px(x + m + 1, y - 2, c);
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

  /* Algarismos do cronômetro: 15 x 26, traço de 4, cantos chanfrados. */
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  function algarismo(t, n, x, y, c) {
    const s = SEG[n];
    const tem = (k) => s.includes(k);
    if (n === '1') {
      t.ret(x + 6, y, 4, 26, c);
      t.ret(x + 3, y + 2, 3, 4, c);
      return;
    }
    if (tem('a')) t.ret(x, y, 15, 4, c);
    if (tem('g')) t.ret(x, y + 11, 15, 4, c);
    if (tem('d')) t.ret(x, y + 22, 15, 4, c);
    if (tem('f')) t.ret(x, y, 4, 15, c);
    if (tem('b')) t.ret(x + 11, y, 4, 15, c);
    if (tem('e')) t.ret(x, y + 11, 4, 15, c);
    if (tem('c')) t.ret(x + 11, y + 11, 4, 15, c);
    const furo = (i, j) => {
      const k = (y + j) * t.w + x + i;
      t.d[k] = 0;
    };
    if (tem('a')) furo(tem('f') || n === '7' || n === '2' || n === '3' ? 0 : 0, 0), furo(14, 0);
    if (tem('d')) furo(0, 25), furo(14, 25);
  }

  /** Cronômetro no céu da cena, com contorno para ler sobre qualquer fundo. */
  function relogio(t, seg, rotulo, op) {
    if (tema.dia) op = { ...op, cor: '#1d2630', sombra: '#e6ebec', rotulo: '#35414c' };
    const h = String(Math.floor(seg / 3600)).padStart(2, '0');
    const m = String(Math.floor(seg / 60) % 60).padStart(2, '0');
    const s = String(Math.floor(seg) % 60).padStart(2, '0');
    const larg = 6 * 15 + 3 * 3 + 2 * 12;
    let x = Math.round(op.x - larg / 2);
    const y = op.y;
    if (op.pausado && Math.floor(op.t * 1.5) % 2) {
      /* pisca devagar enquanto está pausado */
    } else {
      peca(t, op.sombra, (b) => {
        for (const [i, par] of [h, m, s].entries()) {
          algarismo(b, par[0], x, y, op.cor);
          algarismo(b, par[1], x + 18, y, op.cor);
          x += 33;
          if (i < 2) {
            b.ret(x + 4, y + 6, 4, 4, op.cor);
            b.ret(x + 4, y + 16, 4, 4, op.cor);
            x += 12;
          }
        }
      });
    }
    const r = op.pausado ? 'PAUSADO' : rotulo;
    const lr = t.largura(r, F5);
    peca(t, op.sombra, (b) => b.texto(r, op.x - lr / 2, y + 33, op.rotulo, F5));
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
  /** Desenha um quadro: o primeiro plano clareia de dia, o cronômetro tem cor própria. */
  function pintar(t, cena, tempo) {
    tema.clarear = true;
    cena.desenhar(t, tempo);
    tema.clarear = false;
  }

  return {
    tema, ceuDia, preparar, pintar, mancha,
    noite, W, H, Tela, cor, rgb, bayer, sorteio, ruido, peca, F3, F5, relogio };
})();
