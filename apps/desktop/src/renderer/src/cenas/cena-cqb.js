/* COT treinando CQB na casa de tiro: aríete, granada de efeito moral, entrada, varredura, alvo e nova formação. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, F5, mancha, noite, tema, copo, vapor, mesinha, sombraNoChao, gole, falando, respira } = PX;

  const NOITE = noite(0.5, 0.42, 0.42, 0.45);
  const CONT = '#050608';
  const JUNTA = '#0f0f0c';
  const MC = {
    areia: ['#25241d', '#38362b', '#4e4a3a', '#656049', '#7f7960'],
    oliva: ['#1b2017', '#272e20', '#363f2c', '#475139', '#5b6649'],
    terra: ['#1a1511', '#271f18', '#372c23', '#493b2f', '#5e4d3e'],
    creme: ['#33312a', '#4a473a', '#646050', '#7f7a65', '#98927a'],
  };
  function CAMO(i, a, b) {
    const n = mancha(a * 0.27 + 40, b * 0.42 + 40);
    const m = mancha(a * 0.5 + 90, b * 0.66 + 13);
    const c = n > 0.62 ? MC.oliva : n < 0.36 ? MC.terra : m > 0.68 ? MC.creme : MC.areia;
    return c[i];
  }
  const LONGE = (i, a, b) => CAMO(Math.max(0, i - 1), a + 31, b);
  const COIOTE = ['#1b1710', '#2b241a', '#3e3526', '#544834', '#6d5f46'];
  const PRETO = ['#07080a', '#101214', '#1b1e21', '#292d31', '#40464b'];
  const PELE = ['#3a281f', '#573c2e', '#77553f', '#947053'];
  const BOTA = ['#1b1610', '#2b231a', '#3f3427', '#564837'];
  const AREIA = '#8f8262';

  const misto = (a, b, k) => a + (b - a) * k;
  const suave = (a, b, v) => {
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  const pulso = (a, b, v, r = 0.35) => suave(a, a + r, v) - suave(b - r, b, v);
  const TAU = Math.PI * 2;

  /* ---------- a casa de treino, sem teto ---------- */
  const PF = 178; /* pé da parede do fundo */
  const FUNDURA = 80;
  const DESVIO = 44; /* quanto a divisória anda para a direita ao vir para a frente */
  const ALT = 118;
  const VAO = [0.3, 0.76, 102]; /* vão da porta: começo, fim e altura */
  const X1 = 110;
  const X2 = 268;
  let fundo;
  let paredes;

  const osb = (x, y) => {
    /* lascas deitadas e inclinadas, em tons próximos */
    const a = ruido((x + y) >> 2, y);
    const b = ruido((x - y + 600) >> 2, (y >> 1) + 90);
    return a > 0.86 ? '#bd9459' : a < 0.12 ? '#99713c' : b > 0.84 ? '#b88e52' : b < 0.14 ? '#a27a43' : '#ad844a';
  };

  function montarFundo() {
    const d = tema.dia;
    const t = new Tela(W, H);
    /* galpão: telhado, treliças e luminárias */
    t.degrade(0, 70, d ? ['#aebbc2', '#b9c5ca', '#c3ccce'] : ['#090b0e', '#0d1013', '#12161a']);
    for (let x = 0; x < W; x += 60) for (let y = 0; y < 60; y++) t.px(x, y, d ? '#9caab1' : '#14181c');
    const ferro = d ? '#8896a0' : '#1b2025';
    t.ret(0, 4, W, 2, ferro);
    t.ret(0, 54, W, 3, ferro);
    for (let x = -10; x < W; x += 40) if (x < 130 || x > 330) t.linha(x, 54, x + 20, 6, ferro), t.linha(x + 20, 6, x + 40, 54, ferro);
    const c = new Tela(W, H);
    /* parede do fundo: lado de fora em bloco, cômodo 1 em madeira, cômodo 2 em borracha balística */
    for (let y = PF - ALT; y < PF; y++) for (let x = 0; x < W; x++) {
      const h = PF - y;
      let q;
      if (x < X1) {
        const f = Math.floor(y / 9);
        q = y % 9 === 0 || (x + (f % 2) * 10) % 20 === 0 ? '#6c6f70' : ruido(Math.floor((x + (f % 2) * 10) / 20), f) > 0.7 ? '#8f9293' : '#838687';
        if (h < 26) q = h === 25 ? '#5a5d5e' : '#5f6a5c';
      } else if (x < X2) {
        q = (x - X1) % 52 === 0 ? '#6b4c28' : osb(x, y);
        if ((x - X1) % 52 > 0 && (x - X1) % 52 < 5) q = (x - X1) % 52 === 1 ? '#d9bd8a' : '#c3a26a';
      } else {
        q = (x - X2) % 36 === 0 || h % 30 === 0 ? '#2a2d2f' : ruido(x >> 1, y >> 1) > 0.86 ? '#4d5153' : '#42464a';
      }
      if (h > ALT - 4) q = h > ALT - 1 ? '#e0c896' : '#c9a86c';
      c.px(x, y, q);
    }
    const letra = (s, x, y, cor) => {
      const m = new Tela(90, 14);
      m.texto(s, 0, 4, '#ffffff', F5);
      for (let j = 0; j < 14; j++) for (let i = 0; i < 90; i++) if (m.ler(i, j)) c.ret(x + i * 2, y + (j - 4) * 2, 2, 2, cor);
    };
    letra('CQB', 14, 78, '#d5d2c4');
    c.texto('CASA DE TIRO', 14, 97, '#d5d2c4', F5);
    c.texto('SALA 1', 171, 72, '#4a3319', F5);
    c.texto('SALA 2', 380, 72, '#b9b6a8', F5);
    /* marcas de tiro na borracha */
    for (let i = 0; i < 26; i++) c.elipse(420 + ruido(i, 3) * 54, 92 + ruido(i, 4) * 60, 1.2, 1.2, '#1f2224');
    /* piso de concreto */
    for (let y = PF; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (y - PF) / FUNDURA;
      const n = ruido(x >> 1, y);
      const m = mancha(x * 0.05, y * 0.12);
      let q = n > 0.92 ? '#a5a297' : n < 0.07 ? '#77756d' : m > 0.68 ? '#8a877e' : '#939086';
      if (y === PF) q = '#4b4a46';
      if (Math.abs((x - DESVIO * u) % 118) < 1 || y === 214) q = '#7b7971';
      c.px(x, y, q);
    }
    for (let i = 0; i < 26; i++) {
      const x = ruido(i, 21) * W;
      const y = 196 + ruido(i, 22) * 64;
      c.ret(x, y, 2, 1, '#c2a04a');
    }
    /* faixa amarela onde a equipe forma */
    for (let x = 4; x < 122; x++) if (x % 14 < 9) c.ret(x, 231, 1, 2, '#b8973a');

    /* móveis do cômodo 1: mesa de madeira, pneus e o alvo de refém */
    peca(c, CONT, (b) => {
      b.poli([[214, 164], [262, 164], [256, 172], [208, 172]], '#c9a86c');
      b.poli([[208, 172], [256, 172], [256, 190], [208, 190]], (x, y) => osb(x, y));
      b.poli([[256, 172], [262, 164], [262, 181], [256, 190]], '#7d5a2f');
      for (let i = 0; i < 3; i++) b.elipse(134, 188 - i * 7, 13, 5, (x, y) => (y < 187 - i * 7 ? '#3f4244' : '#1d1f20')), b.elipse(134, 186 - i * 7, 5, 1.8, '#0c0d0d');
    });
    papel(c, 178, 186, false);
    /* cômodo 2: caixote e tambor */
    peca(c, CONT, (b) => {
      b.ret(388, 160, 30, 30, '#8a6a40');
      b.ret(388, 160, 30, 3, '#b08d5a');
      b.linha(389, 188, 416, 164, '#6b4f2c', 2);
      b.poli([[424, 156], [444, 156], [444, 192], [424, 192]], (x) => (x < 428 ? '#2c4a5c' : x > 439 ? '#4f7488' : '#3d6074'));
      for (const y of [156, 168, 180]) b.ret(424, y, 20, 1, '#22394a');
      b.elipse(434, 156, 10, 3, '#557b8e');
    });
    c.graduar(NOITE);
    /* luminárias pendentes sobre cada área */
    for (const [x, k] of [[52, 0.95], [196, 1], [396, 0.9]]) {
      c.acender(x, 140, 84, 80, k * 0.75, [1, 0.9, 0.7]);
      c.acender(x, 226, 92, 34, k, [1, 0.9, 0.7]);
    }
    t.colar(c, 0, 0);
    for (const x of [52, 196, 396]) {
      t.linha(x, 0, x, 56, d ? '#6d7a82' : '#23282c');
      t.poli([[x - 3, 55], [x + 3, 55], [x + 10, 61], [x - 10, 61]], d ? '#59646a' : '#2c3135');
      t.ret(x - 7, 61, 15, 1, d ? '#e9ead8' : '#ffe9b4');
      t.halo(x, 63, 18, 11, '#b0935e', 0.6);
    }
    return t;
  }

  /** Alvo de papel num cavalete. `agressor` = silhueta escura; o outro é o refém, em que não se atira. */
  function papel(c, x, y, agressor) {
    peca(c, CONT, (b) => {
      b.linha(x - 9, y, x - 7, y - 26, '#8a6a40', 2);
      b.linha(x + 9, y, x + 7, y - 26, '#8a6a40', 2);
      b.ret(x - 14, y - 70, 28, 46, '#d6cfb8');
    });
    const s = agressor ? '#2b2f35' : '#4a6f94';
    c.elipse(x, y - 60, 5, 6, s);
    c.poli([[x - 9, y - 50], [x + 9, y - 50], [x + 10, y - 27], [x - 10, y - 27]], s);
    /* mãos erguidas */
    c.linha(x - 9, y - 48, x - 11, y - 62, s, 3);
    c.linha(x + 9, y - 48, x + 10, y - 62, s, 3);
    c.texto('NÃO', x - 6, y - 41, '#e6e0cc');
  }

  /** Divisória que vem do fundo para a frente; devolve a parte de trás e a da frente (com a verga). */
  function montarDivisoria(xb) {
    const atras = new Tela(W, H);
    const frente = new Tela(W, H);
    for (let i = 0; i <= DESVIO; i++) {
      const u = i / DESVIO;
      const pe = Math.round(PF + FUNDURA * u);
      const vao = u > VAO[0] && u < VAO[1];
      for (let h = 0; h < ALT; h++) {
        if (vao && h < VAO[2]) continue;
        const x = xb + i;
        const y = pe - h;
        const moldura = (h < VAO[2] + 4 && Math.abs(u - VAO[0]) < 0.07) || (h < VAO[2] + 4 && Math.abs(u - VAO[1]) < 0.07) || (vao && h < VAO[2] + 4);
        let q = moldura ? '#d2b27a' : i % 15 === 0 ? '#7d5a2f' : osb(x + 300, y - i);
        if (h < 3) q = '#5e4322';
        if (h > ALT - 5) q = h > ALT - 2 ? '#ead3a4' : '#cfae74';
        (u > VAO[0] && !(u < VAO[0] + 0.001) && (vao || u >= VAO[1]) ? frente : atras).px(x, y, q);
      }
    }
    /* topo da parede: a espessura da madeira */
    for (let i = 0; i <= DESVIO; i++) {
      const y = Math.round(PF + FUNDURA * (i / DESVIO)) - ALT;
      for (let k = 1; k < 5; k++) for (const j of [0, 1]) (i / DESVIO > VAO[0] ? frente : atras).px(xb + i + k, y + j, k === 4 ? '#a5854f' : '#dcc18c');
    }
    /* a face da ponta, voltada para quem olha */
    frente.ret(xb + DESVIO, PF + FUNDURA - ALT, 5, ALT, '#c3a26a');
    frente.ret(xb + DESVIO + 4, PF + FUNDURA - ALT, 1, ALT, '#8f713f');
    frente.ret(xb + DESVIO, PF + FUNDURA - 60, 5, 5, '#9c3a2e');
    for (const p of [atras, frente]) {
      p.graduar(NOITE);
      p.acender(xb + 6, 190, 60, 80, 0.6, [1, 0.9, 0.7]);
    }
    return [atras, frente];
  }

  /** Folha da porta: `k` de 0 (fechada) a 1 (escancarada para dentro). */
  function porta(t, k, treme) {
    const hx = X1 + DESVIO * VAO[0];
    const hy = PF + FUNDURA * VAO[0];
    const a = k * 1.68;
    const vx = Math.cos(a) * DESVIO * (VAO[1] - VAO[0]) + Math.sin(a) * 47;
    const vy = Math.cos(a) * FUNDURA * (VAO[1] - VAO[0]);
    const g = noite(0.5, 0.44, 0.44, 0.47).hex;
    const n = Math.max(1, Math.round(Math.abs(vx)));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = Math.round(hx + vx * u + treme * u);
      const y = Math.round(hy + vy * u);
      for (let h = 1; h < VAO[2]; h++) {
        let q = h < 3 || h > VAO[2] - 3 || i === 0 || i === n ? '#7d7c74' : ruido(x >> 1, h >> 2) > 0.85 ? '#a9a79b' : '#b9b7ab';
        if (u > 0.8 && u < 0.94 && h > 44 && h < 50) q = '#3b3e40';
        /* marcas de outras pancadas perto da fechadura */
        if (u > 0.68 && u < 0.8 && h > 38 && h < 46) q = '#8f8d82';
        if (u > 0.3 && u < 0.62 && h > 66 && h < 82) q = h === 67 || h === 81 || u < 0.34 || u > 0.58 ? '#1d1f20' : Math.abs(u - 0.46) < 0.07 && h > 69 && h < 79 ? '#33373a' : '#d5d1c0';
        t.px(x, y - h, g(q));
      }
    }
  }

  /* ---------- o alvo do segundo cômodo, visto de lado ---------- */
  const AX = 452;
  const AY = 226;
  const FUROS = [[0.45, 52], [0.56, 49], [0.4, 46], [0.52, 44], [0.6, 53], [0.47, 57], [0.5, 63], [0.55, 60]];
  function alvo(t, furos, tapados, balanca) {
    const g = noite(0.5, 0.5, 0.5, 0.5).hex;
    for (const [dx, dy] of [[1, 2], [15, 26]]) t.linha(AX + dx, AY + dy, AX + dx, AY + dy - 30, g('#6b4f2c'), 2);
    for (let i = 0; i < 17; i++) {
      const u = i / 16;
      const pe = AY + Math.round(u * 28);
      const x = AX + i + Math.round(balanca * Math.sin(u * 3));
      for (let h = 24; h < 78; h++) {
        const v = (u - 0.5) * 2;
        let q = i === 0 || i === 16 || h === 24 || h === 77 ? '#a49c84' : '#d6cfb8';
        if (Math.hypot(v / 0.36, (h - 67) / 6.5) < 1 || (h > 29 && h < 60 && Math.abs(v) < (h > 54 ? 0.55 + (60 - h) * 0.04 : 0.74))) q = '#2b2f35';
        if (Math.abs(Math.hypot(v / 0.42, (h - 49) / 8) - 1) < 0.13) q = '#8c8674';
        t.px(x, pe - h, g(q));
      }
    }
    for (let i = tapados; i < furos; i++) {
      const [u, h] = FUROS[i];
      t.ret(AX + Math.round(u * 16), AY + Math.round(u * 28) - h, 2, 2, '#efe8d2');
    }
  }

  /* ---------- os operadores (figura de 124 pontos, reduzida) ---------- */
  const COXA = 27;
  const CANELA = 25;
  const PASSADA = 50;
  const E = 0.8;
  const OX = 80;
  const OY = 136;
  const folha = new Tela(180, 150);
  const letras = new Tela(14, 6);

  function dobra(x0, y0, x1, y1, a, b, s) {
    const d = Math.max(Math.abs(a - b) + 0.1, Math.min(a + b - 0.05, Math.hypot(x1 - x0, y1 - y0)));
    const th = Math.atan2(y1 - y0, x1 - x0) + s * Math.acos((a * a + d * d - b * b) / (2 * a * d));
    return [x0 + a * Math.cos(th), y0 + a * Math.sin(th)];
  }
  function pe(f) {
    const m = PASSADA / 4;
    if (f < 0.5) return [m - PASSADA * f, 4.6 + Math.max(0, (f - 0.38) / 0.12) * 3];
    const s = (f - 0.5) * 2;
    return [misto(-m, m, s * s * (3 - 2 * s)), 4.6 + 3 * (1 - s) ** 2 + 4 * Math.sin(Math.PI * s)];
  }

  /** Fuzil curto com supressor, mira e lanterna; (ox, oy) é a coronha. */
  const eixo = (ox, oy, ang) => (u, v) => [ox + (u * Math.cos(ang) + v * Math.sin(ang)) * E, oy + (u * Math.sin(ang) - v * Math.cos(ang)) * E];
  function fuzil(b, ox, oy, ang) {
    const P = eixo(ox, oy, ang);
    const q = (l, c) => b.poli(l.map(([u, v]) => P(u, v)), c);
    q([[0, 3], [0, -5], [4, -5], [12, -1], [12, 3]], PRETO[2]);
    q([[11, 3.4], [30, 3.4], [30, -2.6], [11, -2.6]], PRETO[2]);
    q([[14, -2], [18, -2], [15.5, -9], [12, -9]], PRETO[1]);
    q([[21, -2], [26.4, -2], [28.6, -13], [23.6, -13.6]], COIOTE[2]);
    q([[30, 3], [45, 2.6], [45, -1.6], [30, -2]], COIOTE[3]);
    q([[45, 1.8], [62, 1.8], [62, -1], [45, -1]], PRETO[1]);
    q([[18, 8], [27, 8], [27, 3.4], [18, 3.4]], PRETO[1]);
    b.linha(...P(12, 3.2), ...P(30, 3.2), PRETO[4]);
    b.linha(...P(46, 1.6), ...P(61, 1.6), PRETO[4]);
    b.linha(...P(18, 7.8), ...P(26, 7.8), PRETO[4]);
    const [lx, ly] = P(43, -3);
    b.ret(lx - 1, ly - 1, 3, 2, PRETO[3]);
    return P;
  }

  function ariete(b, cx, cy, inc) {
    const c = Math.cos(inc);
    const s = Math.sin(inc);
    const P = (u, v) => [cx + u * c - v * s, cy + u * s + v * c];
    b.poli([P(-19, -4), P(16, -4), P(16, 4), P(-19, 4)], (x, y) => (y < cy - 1 ? PRETO[4] : y > cy + 2 ? PRETO[1] : PRETO[2]));
    b.poli([P(16, -5), P(21, -5), P(21, 5), P(16, 5)], PRETO[3]);
    for (const u of [-13, 7]) b.linha(...P(u, -4), ...P(u, -8), PRETO[3], 2), b.linha(...P(u, -8), ...P(u + 6, -8), PRETO[3], 2), b.linha(...P(u + 6, -8), ...P(u + 6, -4), PRETO[3], 2);
    b.ret(cx - 4, cy - 1, 8, 2, '#a5852f');
  }

  function granada(b, x, y) {
    b.ret(x - 1, y - 3, 4, 6, '#3f474b');
    b.ret(x - 1, y - 1, 4, 1, '#8f9aa0');
    b.ret(x, y - 5, 2, 2, '#1b1e21');
  }

  function operador(t, X0, Y0, lado, o) {
    const e = E;
    const x = OX;
    const y = OY;
    let boca = null;
    folha.limpar();
    peca(folha, CONT, (b) => {
      const hx = x;
      const hy = y - o.quadril * e;
      const inc = o.inclina * e;
      const sx = hx + inc;
      const sy = hy - Math.sqrt((44 * e) ** 2 - inc * inc);
      const perna = ([dx, h], r) => {
        const ax = x + dx * e;
        const ay = y - h * e;
        const [jx, jy] = dobra(hx, hy, ax, ay, COXA * e, CANELA * e, -1);
        peca(b, JUNTA, (k) => {
          k.membro(ax - 2 * e, ay + 2.2 * e, 2.7 * e, ax + 7 * e, ay + 2.8 * e, 2.2 * e, BOTA);
          k.membro(misto(ax, jx, 0.24), misto(ay, jy, 0.24), 3.9 * e, ax, ay, 3.5 * e, BOTA);
        });
        peca(b, JUNTA, (k) => {
          k.membro(hx, hy, 8 * e, jx, jy, 6 * e, r, 0.5);
          k.membro(jx, jy, 6 * e, misto(ax, jx, 0.2), misto(ay, jy, 0.2), 4.8 * e, r, 0.6);
          k.bola(jx + 2 * e, jy, 4.2 * e, 5 * e, COIOTE);
        });
      };
      const omb = [sx + 1 * e, sy + 2 * e];
      const braco = (m, perto) => {
        let [mx, my] = m;
        const px = omb[0] + (perto ? -3 : 3) * e;
        const py = omb[1];
        const d = Math.hypot(mx - px, my - py);
        if (d > 42 * e) (mx = px + ((mx - px) * 42 * e) / d), (my = py + ((my - py) * 42 * e) / d);
        const [ex, ey] = dobra(px, py, mx, my, 21 * e, 22 * e, 1);
        const r = perto ? CAMO : LONGE;
        peca(b, JUNTA, (k) => {
          k.membro(px, py, 5.6 * e, ex, ey, 4.6 * e, r, 0.6);
          k.membro(ex, ey, 4.5 * e, mx, my, 3.2 * e, r, 0.6);
          k.bola(mx, my, 3.4 * e, 3.2 * e, PRETO);
          if (perto) {
            k.ret(px - 2, py + 3, 4, 3, '#2f6b45');
            k.ret(px - 1, py + 4, 2, 1, '#b99a3a');
          }
        });
      };

      /* arma no ombro, pronta para cima, baixa ou pendurada na bandoleira */
      const pend = o.modo !== 'fuzil';
      const cor = pend ? [sx + 5 * e, sy + 4 * e] : [sx + 5 * e, sy + misto(5, -2, o.mira) * e];
      const ang = pend ? 1.3 : o.ang;
      const P = eixo(cor[0], cor[1], ang);
      let perto = P(15.5, -6);
      let longe = P(37, -2);
      if (o.maos) (perto = o.maos[0]), (longe = o.maos[1]);
      if (o.toque > 0) {
        const alvoT = [x + 30 * e, sy - 1];
        longe = [misto(longe[0], alvoT[0], o.toque), misto(longe[1], alvoT[1], o.toque)];
      }
      if (o.modo === 'ariete') {
        const rx = x + (13 + o.golpe) * e;
        const ry = y - o.altura * e;
        perto = [rx - 8, ry - 7];
        longe = [rx + 10, ry - 7];
        o.ram = [rx, ry];
      }
      if (o.modo !== 'fuzil' || o.toque > 0) braco(longe, false);
      perna(o.pes[1], LONGE);
      perna(o.pes[0], CAMO);
      /* tronco, colete coiote, porta-carregadores e mochila curta */
      peca(b, JUNTA, (k) => k.poli([[sx - 6 * e, sy - 4 * e], [sx + 5 * e, sy - 4 * e], [sx + 9 * e, sy + 6 * e], [hx + 8 * e, hy - 6 * e], [hx + 8 * e, hy + 2], [hx - 8 * e, hy + 2], [hx - 8 * e, hy - 10 * e], [sx - 9 * e, sy + 4 * e]], (i, j) => CAMO(i > hx + 3 ? 3 : 2, i - x + 60, j - y)));
      peca(b, JUNTA, (k) => {
        k.poli([[sx - 7 * e, sy + 2 * e], [sx - 15 * e, sy + 3 * e], [sx - 17 * e, sy + 10 * e], [misto(sx, hx, 0.6) - 16 * e, sy + 25 * e], [misto(sx, hx, 0.6) - 8 * e, sy + 26 * e]], (i, j) => CAMO(j < sy + 6 ? 4 : i < sx - 13 * e ? 1 : 3, i - sx + 9, j - sy));
      });
      peca(b, CONT, (k) => {
        const cx = misto(sx, hx, 0.6);
        k.poli([[sx - 7 * e, sy - 2 * e], [sx + 5 * e, sy - 2 * e], [sx + 11 * e, sy + 6 * e], [cx + 11 * e, sy + 27 * e], [cx - 9 * e, sy + 27 * e], [sx - 9 * e, sy + 5 * e]], (i, j) => COIOTE[i > sx + 7 * e ? 4 : i < sx - 6 * e ? 1 : j < sy + 2 ? 4 : 3]);
        k.ret(cx + 5 * e, sy + 15 * e, 7, 9, COIOTE[2]);
        k.ret(cx + 5 * e, sy + 15 * e, 7, 1, COIOTE[4]);
        k.ret(cx + 9 * e, sy + 16 * e, 1, 8, COIOTE[1]);
        /* placa COT de lado; espelhada quando a figura olha para a esquerda, para sair legível */
        const qx = Math.round(cx - 9 * e);
        const qy = Math.round(sy + 19 * e);
        k.ret(qx, qy, 13, 8, '#14130f');
        k.ret(qx + 1, qy + 1, 11, 6, AREIA);
        letras.limpar();
        letras.texto('COT', 0, 0, '#14130f');
        for (let j = 0; j < 5; j++) for (let i = 0; i < 11; i++) if (letras.ler(i, j)) k.px(qx + 1 + (lado < 0 ? 10 - i : i), qy + 1 + j, letras.ler(i, j));
      });
      peca(b, JUNTA, (k) => {
        k.ret(hx - 8 * e, hy - 4 * e, 14, 3, COIOTE[2]);
        k.ret(hx - 8 * e, hy - 4 * e, 14, 1, COIOTE[4]);
        k.poli([[hx - 4 * e, hy], [hx + 2 * e, hy], [hx + 1 * e, hy + 13 * e], [hx - 3 * e, hy + 13 * e]], PRETO[2]);
        k.ret(hx - 4 * e, hy - 4, 4, 4, PRETO[3]);
      });

      /* cabeça: capacete camuflado, abafador, óculos e visão noturna erguida */
      const cx = sx + (4 + 2 * o.mira) * e;
      const cy = sy - (17 - 3 * o.mira) * e + (o.baixa || 0) * 4;
      b.membro(sx, sy, 4.6 * e, cx - 1, cy + 6 * e, 4.2 * e, PRETO);
      peca(b, CONT, (k) => {
        const g = (l) => l.map(([u, v]) => [cx + u * e, cy + v * e]);
        k.poli(g([[-6, 8], [-6.5, -2], [6.4, -2], [7.4, 2], [6, 7.4], [0, 8.6]]), (i) => PRETO[i > cx + 3 ? 3 : i > cx - 1 ? 2 : 1]);
        if (o.cafe) {
          /* balaclava abaixada no descanso */
          k.poli(g([[-1, -2], [6.4, -2], [9, 2.2], [6.8, 3.4], [6.4, 7], [1, 8]]), (i) => PELE[i > cx + 3 ? 3 : 2]);
          k.ret(cx + 4, cy + 4, 2, o.cafe.fala ? 2 : 1, PELE[0]);
        }
        k.ret(cx + 1, cy - 2, 5, 3, PELE[2]);
        k.ret(cx + 2, cy - 1, 5, 2, '#8f8a55');
        k.px(cx + 4, cy - 1, '#c5c08a');
        k.poli(g([[-9, 3], [-9.4, -4], [-6, -9], [0, -11], [5, -9.4], [8, -5], [8, -2.4], [2, -2], [-2, 1]]), (i, j) => {
          const v = (i - cx) / 7 - (j - cy + 3) / 6;
          return CAMO(v > 0.9 ? 4 : v > 0.2 ? 3 : v > -0.6 ? 2 : 1, i - cx + 40, j - cy + 20);
        });
        k.linha(cx - 5, cy - 2, cx + 4, cy - 3, PRETO[1]);
        k.ret(cx - 4, cy - 2, 5, 6, PRETO[2]);
        k.ret(cx - 4, cy - 2, 5, 1, PRETO[4]);
        k.ret(cx + 5, cy - 8, 2, 4, PRETO[1]);
        k.ret(cx + 3, cy - 12, 7, 3, PRETO[1]);
        k.ret(cx + 3, cy - 12, 7, 1, PRETO[4]);
      });
      if (!pend && !(o.toque > 0)) braco(longe, false);
      peca(b, CONT, (k) => fuzil(k, cor[0], cor[1], ang));
      if (o.modo === 'ariete') peca(b, CONT, (k) => ariete(k, o.ram[0], o.ram[1], 0));
      if (o.modo === 'fuzil') {
        const [mx, my] = longe;
        if (!(o.toque > 0)) b.bola(mx, my, 3, 2.6, PRETO);
        const m = P(63, 0.4);
        boca = [X0 + (m[0] - x) * lado, Y0 + m[1] - y, ang];
      }
      if (o.cafe) peca(b, CONT, (k) => copo(k, perto[0] + 1, perto[1] - 3));
      braco(perto, true);
      if (o.granada) granada(b, Math.round(perto[0] + 1), Math.round(perto[1] - 3));
    });
    for (let j = Math.max(0, folha.y0); j <= folha.y1; j++) for (let i = Math.max(0, folha.x0); i <= folha.x1; i++) {
      const c = folha.ler(i, j);
      if (c) t.px(Math.round(X0) + (i - x) * lado, Math.round(Y0) + j - y, c);
    }
    return boca;
  }

  /* ---------- roteiro ---------- */
  const PERIODO = 66;
  const GOLPES = [5, 6.6];
  const BANG = 12;
  const PORTA1 = X1 + DESVIO * 0.52;
  const PORTA2 = X2 + DESVIO * 0.52;
  const Yp = 220;
  /* 0 = arrombador, 1 = granadeiro (primeiro a entrar), 2 e 3 = os que seguem */
  const ROTA = [
    [[0, 108, Yp], [7.3, 108, Yp], [8.5, 88, 246], [16.6, 88, 246], [18, PORTA1, 222], [19.4, 172, 214], [24, 172, 214], [25.4, 190, Yp], [29.8, 190, Yp], [31.8, 258, 226], [43, 258, 226], [45.8, PORTA1, 221], [47.2, 90, 246], [57, 90, 246], [58.2, 108, Yp], [99, 108, Yp]],
    [[0, 82, Yp], [8.4, 82, Yp], [9.2, 104, Yp], [12.9, 104, Yp], [13.7, PORTA1, 221], [16, 234, 242], [23.2, 234, 242], [24.4, 268, 221], [27.2, 268, 221], [27.8, PORTA2, 221], [29.8, 364, 242], [36.4, 364, 242], [37.8, 420, 240], [45.8, 420, 240], [48.6, PORTA2, 221], [52, PORTA1, 221], [52.6, 114, 221], [54.8, 114, 221], [55.8, 82, Yp], [99, 82, Yp]],
    [[0, 56, Yp], [13.5, 56, Yp], [15.1, PORTA1, 221], [16.8, 212, 200], [23.4, 212, 200], [24.8, 242, Yp], [27.9, 242, Yp], [29, PORTA2, 221], [30.4, 344, 202], [44.6, 344, 202], [46.2, PORTA2, 221], [49.6, PORTA1, 221], [51.6, 56, Yp], [99, 56, Yp]],
    [[0, 30, Yp], [14.2, 30, Yp], [16.6, PORTA1, 221], [18.2, 190, 250], [23.6, 190, 250], [25, 216, Yp], [28.8, 216, Yp], [30.4, PORTA2, 221], [31.8, 334, 252], [43.2, 334, 252], [44.6, PORTA2, 221], [48, PORTA1, 221], [50.2, 30, Yp], [99, 30, Yp]],
  ];
  /* para onde cada um olha enquanto está parado: [de, até, lado] */
  const OLHA = [
    [[19.4, 22.4, -1], [31.8, 43, -1]],
    [[20.4, 21.6, -1]],
    [[17.6, 20, -1], [34.6, 37, -1]],
    [[19.2, 21.6, -1], [35, 38.6, -1]],
  ];
  const ENTRA = [16.6, 12.9, 13.5, 14.2];
  const SAI = [43, 45.8, 44.6, 43.2];
  const FORMA = [58, 56, 52, 50.6];
  /* instante, quem atira */
  const TIROS = [[30.6, 1], [30.9, 1], [31.6, 2], [31.9, 2], [32.8, 1], [33.1, 1], [33.8, 2], [34.1, 2]];

  function onde(rota, l) {
    let i = 0;
    while (i < rota.length - 2 && l >= rota[i + 1][0]) i++;
    const [ta, xa, ya] = rota[i];
    const [tb, xb, yb] = rota[i + 1];
    const k = Math.max(0, Math.min(1, (l - ta) / (tb - ta)));
    let d = 0;
    for (let n = 0; n <= i; n++) d += Math.hypot(rota[n + 1][1] - rota[n][1], rota[n + 1][2] - rota[n][2]) * (n < i ? 1 : k);
    return { x: xa + (xb - xa) * k, y: ya + (yb - ya) * k, para: xa === xb && ya === yb, lado: xb < xa ? -1 : 1, f: (d / (PASSADA * E)) % 1 };
  }

  function agente(t, n, l, tempo) {
    const p = onde(ROTA[n], l);
    let lado = p.para ? 1 : p.lado;
    /* o arrombador abre espaço de costas, sem dar as costas para a porta */
    if (n === 0 && l > 7.3 && l < 8.5) lado = 1;
    if (n === 1 && l > 45.8 && l < 52.6) lado = -1;
    for (const [a, b, s] of OLHA[n]) if (l >= a && l < b) lado = s;
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    for (let i = -17; i <= 17; i++) for (let j = -2; j <= 3; j++) t.brilho(x + i, y + j, '#060708', 0.85 * (1 - Math.hypot(i / 18, j / 3.4)));

    const resp = Math.sin(tempo * 1.7 + n * 1.3) > 0 ? 1 : 0;
    /* na fila da segunda porta só o primeiro aponta; os outros sobem o cano */
    const passa = [31, 0, 28.5, 29.9][n];
    const fila2 = passa ? suave(23.2, 24.2, l) - suave(passa, passa + 0.6, l) : 0;
    const dentro0 = suave(ENTRA[n], ENTRA[n] + 0.7, l) - suave(SAI[n] - 0.8, SAI[n], l) - fila2;
    const pronto = 1 - suave(ENTRA[n], ENTRA[n] + 0.7, l) + suave(FORMA[n], FORMA[n] + 0.8, l) + fila2;
    /* conferindo o alvo, os outros baixam as armas */
    const baixo = n === 2 || n === 3 ? suave(35.6, 36.3, l) - suave(SAI[n] - 0.8, SAI[n], l) : 0;
    const dentro = Math.max(0, dentro0 - baixo);
    const o = {
      modo: 'fuzil',
      mira: dentro,
      /* em forma, cano para o alto; dentro, arma apontada; na saída, cano baixo */
      ang: 0.85 * (1 - dentro - pronto) + -1.12 * pronto + dentro * (p.para ? Math.sin(tempo * 0.9 + n * 2) * 0.09 : 0.05),
      quadril: 50 - 0.8 * resp,
      inclina: 5 + 3 * dentro,
      pes: [[-10, 4.6], [11, 4.6]],
      toque: 0,
      baixa: 0,
    };
    if (!p.para) {
      const f = n === 0 && l > 7.3 && l < 8.5 ? 1 - p.f : p.f;
      o.pes = [pe(f), pe((f + 0.5) % 1)];
      o.quadril = 51 - Math.cos(f * TAU * 2) * 0.7;
    }
    /* todos baixam a cabeça na hora do estouro */
    const abaixa = pulso(BANG - 0.8, BANG + 0.7, l, 0.3);
    if (l < 14) o.baixa = abaixa, o.inclina += 5 * abaixa;

    const X = OX;
    const alto = (h) => OY - h * E;
    if (n === 0) {
      const larga = suave(8.5, 9.1, l) - suave(9.5, 10.1, l);
      const pega = suave(48, 48.7, l) - suave(49.2, 50, l);
      const agacha = larga + pega;
      if (l < 9.1 || l > 48.7) {
        let g = 0;
        for (const h of GOLPES) g += -13 * (suave(h - 1, h - 0.35, l) - suave(h - 0.25, h, l)) + 11 * (suave(h - 0.25, h, l) - suave(h + 0.25, h + 0.8, l));
        o.modo = 'ariete';
        o.golpe = g;
        o.altura = 44 + 4 * suave(3.6, 4.2, l) - 4 * suave(7, 7.4, l) - 30 * agacha;
        o.inclina = 5 + g * 0.35;
        if (p.para && Math.abs(g) > 0.5) o.pes = [[-12, 4.6], [12 + Math.max(0, g) * 0.3, 4.6]];
      } else if (agacha > 0.02) {
        o.modo = 'mao';
        o.maos = [[X + 12 * E, alto(misto(58, 16, agacha))], [X + 20 * E, alto(misto(58, 16, agacha))]];
      }
      o.quadril -= 17 * agacha;
      o.inclina += 14 * agacha;
    }
    if (n === 1) {
      if (l > 9.1 && l < 10.9) {
        /* tira o pino, leva a mão para trás e lança por baixo */
        const tras = suave(9.75, 10, l);
        const lanca = suave(10.02, 10.25, l);
        const volta = suave(10.5, 10.9, l);
        const hx = misto(misto(misto(13, -12, tras), 27, lanca), 13, volta);
        const hy = misto(misto(misto(82, 58, tras), 78, lanca), 74, volta);
        o.modo = 'mao';
        o.maos = [[X + hx * E, alto(hy)], [X + misto(19, 14, tras) * E, alto(misto(84, 70, tras))]];
        o.granada = l < 10.2;
        o.inclina += 4 * lanca * (1 - volta);
      }
      const obreia = pulso(37.9, 45.6, l, 0.6);
      if (obreia > 0.02) {
        /* cola as obreias sobre os furos, uma a uma */
        const vai = Math.abs(Math.sin((l - 38) * 2.05));
        o.modo = 'mao';
        o.maos = [[X + misto(14, misto(15, 38, vai), obreia) * E, alto(misto(66, misto(70, 78 + 6 * Math.sin(l * 1.3), vai), obreia))], [X + 15 * E, alto(68)]];
        o.mira = 0;
        o.inclina = 5;
        o.quadril = 53;
      }
      const fecha = pulso(52.7, 54.7, l, 0.4);
      if (fecha > 0.02) {
        lado = 1;
        o.modo = 'mao';
        o.maos = [[X + misto(10, misto(38, 24, suave(53, 54.2, l)), fecha) * E, alto(misto(62, 70, fecha))], [X + 13 * E, alto(64)]];
        o.quadril = 53;
      }
    }
    /* o tapa no ombro corre do último ao primeiro: equipe pronta */
    const vez = [0, 62.4, 61.1, 59.8][n];
    if (vez) o.toque = pulso(vez, vez + 1.2, l, 0.35);
    const rec = TIROS.reduce((a, [h, q]) => (q === n && l >= h && l < h + 0.17 ? 1 : a), 0);
    o.inclina -= rec * 2;
    if (rec) o.ang -= 0.05;

    const boca = operador(t, x, y, lado, o);
    /* lanterna da arma varre a sala, só à noite */
    if (boca && !tema.dia && dentro > 0.6) {
      const [bx, by, ang] = boca;
      for (let i = 2; i < 120; i++) {
        const c = by + Math.tan(ang) * i;
        const a = 2 + i * 0.17;
        const px = Math.round(bx + i * lado);
        if (px < 0 || px >= W) break;
        for (let j = Math.floor(c - a); j <= c + a; j++) t.brilho(px, j, '#a9a58c', (1 - Math.abs(j - c) / a) * (1 - i / 120) * 0.3);
      }
      t.halo(bx, by, 7, 5, '#d8d3b4', 0.6);
    }
    if (rec && boca) {
      const [bx, by] = boca;
      t.acender(bx, by, 46, 34, 0.8, [1, 0.8, 0.45]);
      t.poli([[bx, by - 2], [bx + 11 * lado, by], [bx, by + 2]], '#e8c987');
      t.poli([[bx, by], [bx + 5 * lado, by - 4], [bx + 6 * lado, by], [bx + 5 * lado, by + 4]], '#b98440');
    }
  }

  function poeira(t, l) {
    for (const h of GOLPES) {
      const d = l - h;
      if (d < 0 || d > 1.3) continue;
      for (let i = 0; i < 26; i++) {
        const s = i % 3 ? 1 : -0.6;
        const x = PORTA1 + s * (3 + ruido(i, 31) * 34 * Math.sqrt(d));
        const y = 176 - ruido(i, 32) * 16 + d * d * (24 + ruido(i, 33) * 34);
        if (ruido(i, 34) > d * 0.6) t.px(x, y, i % 4 ? '#8d8574' : '#c3a26a');
      }
    }
  }

  /** Granada no ar e no chão, o estouro e a fumaça. */
  function estouro(t, l) {
    const gx = 208;
    const gy = 236;
    const v = l - 10.2;
    if (v > 0 && l < BANG) {
      const k = Math.min(1, v / 0.75);
      let x = misto(130, gx - 26, k);
      let y = misto(158, gy, k) - Math.sin(k * Math.PI) * 26;
      if (k === 1) {
        const q = Math.min(1, (v - 0.75) / 0.7);
        x = misto(gx - 26, gx, q);
        y = gy - Math.abs(Math.sin(q * Math.PI * 2)) * 7 * (1 - q);
      }
      granada(t, Math.round(x), Math.round(y - 3));
    }
    const d = l - BANG;
    if (d >= 0 && d < 0.7) {
      /* clarão único, que some aos poucos: nada de piscar */
      const f = (1 - d / 0.7) ** 2;
      t.acender(gx, gy - 24, 150, 120, 2.2 * f, [1, 0.96, 0.86]);
      for (let y = 120; y < 262; y++) for (let x = 130; x < 290; x++) {
        const r = Math.hypot((x - gx) / 74, (y - gy + 22) / 62);
        if (r < 1) t.brilho(x, y, '#fffaf0', (1 - r) * f * 1.1);
      }
    }
    if (d > 0.3 && d < 13) {
      for (let i = 0; i < 24; i++) {
        const vida = 5 + ruido(i, 71) * 8;
        if (d > vida) continue;
        const cresce = Math.min(1, (d - 0.3) * 1.3);
        const x = gx + (ruido(i, 72) - 0.5) * 118 * cresce + d * (ruido(i, 73) - 0.35) * 5;
        const y = gy - 8 - ruido(i, 74) * 52 * cresce - d * 3.2;
        const r = 7 + ruido(i, 75) * 11 + d * 1.1;
        const a = 0.56 * (1 - d / vida) * cresce;
        for (let j = -Math.ceil(r * 0.7); j <= r * 0.7; j++) for (let k = -Math.ceil(r); k <= r; k++) {
          const q = Math.hypot(k / r, j / (r * 0.7));
          if (q < 1) t.brilho(Math.round(x) + k, Math.round(y) + j, tema.dia ? '#e4e4dd' : '#85867f', a * 1.25 * (1 - q));
        }
      }
    }
  }

  function capsulas(t, l) {
    TIROS.forEach(([h, n], i) => {
      const d = l - h;
      if (d < 0 || d > 15) return;
      const x0 = n === 1 ? 382 : 362;
      const chao = n === 1 ? 246 : 208;
      const q = Math.min(d, 0.7);
      const x = x0 - q * (18 + ruido(i, 81) * 26);
      const y = d < 0.7 ? chao - 60 - q * 60 + q * q * 208 : chao + ruido(i, 82) * 4;
      t.px(x, Math.min(y, chao + 4), '#d6a94a');
      t.px(x + 1, Math.min(y, chao + 4), '#8f6a2a');
    });
  }

  const cena = {
    nome: 'COT em CQB',
    detalhe: 'Polícia Federal · COT treina entrada em ambiente confinado',
    relogio: { x: 240, y: 9, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#94907d' },
    foco: [110, 370, 378], /* em pé: de onde a onde a vista passeia e onde para no café */
    evento: { nome: 'Ver a entrada', em: 3.4, periodo: PERIODO },
    iniciar() {
      fundo = montarFundo();
      paredes = [montarDivisoria(X1), montarDivisoria(X2)];
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const passo = Math.floor(tempo * 12) / 12;
      /* no descanso a casa está limpa e com a porta aberta */
      const l = cafe ? 51 : ((passo % PERIODO) + PERIODO) % PERIODO;
      t.d.set(fundo.d);
      t.x0 = 0;
      t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      const aberta = suave(GOLPES[1], GOLPES[1] + 0.4, l) + 0.06 * Math.sin((l - 7) * 9) * pulso(7, 7.9, l, 0.3) - suave(53, 54.3, l);
      const treme = l >= GOLPES[0] && l < GOLPES[0] + 0.3 ? (Math.floor(l * 12) % 2 ? 2 : -1) : 0;
      const furos = TIROS.filter(([h]) => l >= h + 0.05).length;
      const tapados = Math.max(0, Math.min(8, Math.floor((l - 38.4) / 0.85)));
      const ult = TIROS.reduce((a, [h]) => (l >= h ? l - h : a), 9);

      const fila = [];
      paredes.forEach(([a, f], i) => {
        fila.push([199, () => t.colar(a, 0, 0)], [i ? 239 : 239.5, () => t.colar(f, 0, 0)]);
      });
      fila.push([200 + (1 - aberta) * 12, () => porta(t, Math.max(0, aberta), treme)]);
      fila.push([232, () => alvo(t, l > 47 ? 0 : furos, tapados, ult < 0.6 ? Math.sin(ult * 30) * 1.5 * (1 - ult / 0.6) : 0)]);
      if (cafe || (l >= 9.1 && l <= 48.7)) fila.push([251, () => peca(t, CONT, (b) => ariete(b, cafe ? 64 : 106, cafe ? 254 : 249, 0))]);
      if (cafe) {
        const q = Math.floor(s * 12) / 12;
        const alto = (h) => OY - h * E;
        [[338, 238, 1], [418, 242, -1], [26, 240, 1], [84, 238, -1]].forEach(([x, y, lado], n) => {
          const g = gole(q, n);
          fila.push([y, () => {
            sombraNoChao(t, x, y, 17);
            operador(t, x, y, lado, {
              modo: 'mao', mira: 0, ang: 0, quadril: 53 - 0.6 * respira(q, n), inclina: 1, pes: [[-5, 4.6], [6, 4.6]], toque: 0, baixa: 0,
              maos: [[OX + misto(17, 13.5, g) * E, alto(misto(80, 100, g))], [OX + 9 * E, alto(60)]],
              cafe: { fala: falando(q, n) && Math.floor(q * 6) % 2 === 0 },
            });
            if (g < 0.2) vapor(t, x + 18 * E * lado, y - 88 * E, q);
          }]);
        });
        fila.push([236, () => mesinha(t, 378, 236, q, 32)]);
      } else for (const n of [0, 1, 2, 3]) fila.push([onde(ROTA[n], l).y + n * 0.01, () => agente(t, n, l, passo)]);
      fila.sort((a, b) => a[0] - b[0]);
      for (const [, f] of fila) f();
      if (cafe) return;
      capsulas(t, l);
      poeira(t, l);
      estouro(t, l);
    },
  };
  return cena;
})();
