/* Cena 1: COT da Polícia Federal no estande de tiro, no cerrado, à noite. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, F5, mancha, noite, tema, ceuDia, espelhar, copo, vapor, mesinha, sombraNoChao, gole, falando, respira } = PX;

  const NOITE = noite(0.42, 0.4, 0.42, 0.46);
  const REFLETOR = noite(0.5, 0.62, 0.62, 0.6);

  /* Multicam em quatro cores, cada uma com cinco tons, do escuro ao claro. */
  const MC = {
    areia: ['#25241d', '#38362b', '#4e4a3a', '#656049', '#7f7960'],
    oliva: ['#1b2017', '#272e20', '#363f2c', '#475139', '#5b6649'],
    terra: ['#1a1511', '#271f18', '#372c23', '#493b2f', '#5e4d3e'],
    creme: ['#33312a', '#4a473a', '#646050', '#7f7a65', '#98927a'],
  };
  function CAMO(i, a, b) {
    const n = mancha(a * 0.24 + 40, b * 0.38 + 40);
    const m = mancha(a * 0.45 + 90, b * 0.6 + 13);
    const c = n > 0.62 ? MC.oliva : n < 0.36 ? MC.terra : m > 0.68 ? MC.creme : MC.areia;
    return c[i];
  }
  const COIOTE = ['#1b1710', '#2b241a', '#3e3526', '#544834', '#6d5f46'];
  const CAMISA = ['#24221b', '#353228', '#484436', '#5c5747', '#736d5a'];
  const PRETO = ['#07080a', '#101214', '#1b1e21', '#292d31', '#40464b'];
  const ARMA = ['#060708', '#121416', '#1f2225', '#33373b', '#565c61'];
  const PELE = ['#3a281f', '#573c2e', '#77553f', '#947053'];
  const BOTA = ['#1b1610', '#2b231a', '#3f3427', '#564837'];
  const AREIA = '#8f8262';
  const CONT = '#050608';
  const JUNTA = '#0f0f0c';
  const SOL = '#7b7d6d';

  const PERIODO = 74;
  const TIROS = [12, 21, 31, 40, 51]; /* cinco disparos e o carregador esvazia */

  /* ---------- cenário parado ---------- */
  function arvore(t, x, y, h, semente, r) {
    const s = sorteio(semente);
    let px = x;
    let py = y;
    for (let i = 0; i < 4; i++) {
      const nx = px + (s() - 0.5) * h * 0.17;
      const ny = py - (h * 0.6) / 4;
      t.linha(px, py, nx, ny, r[0], h > 60 ? 4 - (i >> 1) : h > 26 ? 3 : 1);
      if (h > 26) t.linha(px + 1, py, nx + 1, ny, '#6a4c34');
      px = nx;
      py = ny;
    }
    if (h > 26) {
      t.linha(px, py + h * 0.2, px - h * 0.3, py - h * 0.1, r[0], 2);
      t.linha(px, py + h * 0.2, px + h * 0.3, py - h * 0.12, r[0], 2);
    }
    const n = h > 26 ? 13 : 7;
    const copas = [];
    for (let i = 0; i < n; i++) copas.push([px + (s() - 0.5) * h * (h > 26 ? 1.05 : 0.85), y - h * (0.58 + s() * 0.36), h * (0.13 + s() * 0.09)]);
    for (const [cx, cy, q] of copas)
      t.elipse(cx, cy, q * 1.55, q, (i, j) => {
        const v = (i - cx) / (q * 1.55) * 0.5 - (j - cy) / q + (ruido(i, j) - 0.5) * 1.1;
        const bx = Math.hypot((i - cx) / (q * 1.55), (j - cy) / q);
        if (bx > 0.8 && ruido(i + 7, j) > 0.55) return 0;
        return v > 0.65 ? r[4] : v > 0.1 ? r[3] : v > -0.5 ? r[2] : r[1];
      });
  }

  function cenario() {
    const t = new Tela(W, H);
    const ceu = new Tela(W, H);
    const s = sorteio(21);
    if (tema.dia) ceuDia(ceu, 124, 21);
    else {
    ceu.degrade(0, 124, ['#090c11', '#0d1218', '#131a21', '#1b242b', '#262e32', '#363833', '#4c4638']);
    for (let i = 0; i < 46; i++) ceu.px(ruido(i, 50) * W, ruido(i, 51) * 56, ruido(i, 52) > 0.75 ? '#7d8790' : '#39434c');

    /* nuvens compridas */
    for (const [cx, cy, l] of [[70, 34, 60], [330, 26, 46], [208, 70, 70], [420, 74, 66], [40, 84, 60], [306, 94, 54]]) {
      for (let i = 0; i < 6; i++) {
        const w = l * (0.35 + s() * 0.6);
        const x = cx + (s() - 0.5) * l;
        const y = cy + (i - 3) * 2;
        const claro = y < 50 ? '#1a222a' : '#3b3d38';
        const meio = y < 50 ? '#121920' : '#2a2f30';
        ceu.elipse(x, y, w / 2, 2.2, (a, b) => (b < y ? claro : meio));
      }
    }
    }

    /* chapadas ao fundo */
    const morro = (base, amp, f, c1, c2, sem) => {
      for (let x = 0; x < W; x++) {
        const topo = base - amp * (0.5 + 0.5 * Math.sin(x * f + sem)) - amp * 0.4 * Math.sin(x * f * 2.7 + sem * 2) - ruido(x >> 2, sem) * 1.6;
        for (let y = Math.floor(topo); y < 132; y++) t.px(x, y, y < topo + 2 ? c2 : c1);
      }
    };
    morro(117, 9, 0.013, '#8a8f93', '#b5aa98', 1);
    morro(122, 6, 0.021, '#66756f', '#8f927c', 4);

    /* mata de cerrado */
    const verdeL = ['#3a3428', '#37452f', '#4a5a37', '#65713e', '#93914c'];
    for (let i = 0; i < 34; i++) arvore(t, i * 15 + s() * 8, 131, 12 + s() * 10, 100 + i, verdeL);

    /* chão do estande: raias que fogem para a direita */
    const PFX = 566;
    const PFY = 119;
    const lanes = [-1.2, 0.052, 0.128, 0.148, 0.262, 0.296, 0.49, 0.545, 0.95, 1.06, 2.2, 9];
    const grama = ['#7f8443', '#8f8f4a', '#6f7a3d'];
    const terra = ['#b2683c', '#c27a48', '#9c5631'];
    for (let y = 129; y < 208; y++)
      for (let x = 0; x < W; x++) {
        const m = (y - PFY) / (PFX - x);
        let k = 0;
        while (k < lanes.length - 1 && m > lanes[k + 1]) k++;
        const p = k % 2 === 0 ? terra : grama;
        const esc = Math.max(1, Math.floor((y - PFY) / 14));
        const n = ruido(Math.floor(x / (esc + 2)), Math.floor(y / esc));
        t.px(x, y, n > 0.86 ? p[1] : n < 0.13 ? p[2] : p[0]);
      }

    /* barranco de terra vermelha no fim da raia */
    for (let x = 318; x < W; x++) {
      const topo = 107 + 5 * Math.sin(x * 0.045) + ruido(x >> 1, 9) * 2 - Math.min(0, (x - 345) * -0.0) + Math.max(0, (350 - x) * 0.6);
      const pe = 136 - (x - 318) * 0.035;
      for (let y = Math.floor(topo); y < pe; y++) {
        const v = (y - topo) / (pe - topo) + (ruido(x >> 1, y) - 0.5) * 0.5;
        t.px(x, y, v < 0.14 ? '#8c8a48' : v < 0.42 ? '#cf8450' : v < 0.75 ? '#b2683c' : '#8d4c2d');
      }
    }

    /* alvos de papel, com placa de raia */
    alvos.forEach(([x, y, e], i) => {
      const w = Math.round(9 * e);
      const h = Math.round(13 * e);
      t.linha(x - w / 2 + 1, y, x - w / 2 + 1, y - h - 3, '#5b3a26');
      t.linha(x + w / 2 - 1, y, x + w / 2 - 1, y - h - 3, '#5b3a26');
      t.ret(x - w / 2, y - h - 4, w, h, '#efe3c6');
      t.ret(x - w / 2, y - h - 4, w, 1, '#fff6de');
      t.elipse(x, y - h / 2 - 3, 2.4 * e, 3.6 * e, '#23262b');
      t.elipse(x, y - h - 1.4, 1.4 * e, 1.6 * e, '#23262b');
      t.ret(x - 2, y + 1, 5, 7, '#2a2d33');
      t.texto(String(i + 1), x - 1, y + 2, '#f3e7c4');
    });
    /* placas de distância à beira da raia */
    for (const [x, y, s1] of [[262, 168, '100'], [302, 153, '200']]) {
      t.linha(x + 8, y, x + 8, y + 12, '#4a3324', 2);
      t.ret(x, y - 9, 18, 10, '#2c4a35');
      t.ret(x, y - 9, 18, 1, '#547558');
      t.texto(s1, x + 4, y - 7, '#f3ead0');
    }

    arvore(t, 206, 170, 84, 516, ['#33241a', '#2f3b26', '#40502d', '#5d6a36', '#8c8b45']);
    /* muro do treinamento */
    const mx = 74;
    const mw = 152;
    const mt = 101;
    const mb = 176;
    for (let y = mt; y < mb; y++)
      for (let x = mx; x < mx + mw; x++) {
        const n = ruido(x >> 1, y >> 1);
        let c = n > 0.9 ? '#b4aa98' : n < 0.1 ? '#8f887c' : '#a39b8c';
        if (y > mb - 12 - ruido(x >> 2, 3) * 8) c = bayer(x, y) < 0.6 ? '#a5744f' : '#94806a';
        if (y < mt + 3) c = '#d8ccb1';
        if (y === mt + 3) c = '#77705f';
        if ((x - mx) % 38 === 0 && y > mt + 3) c = '#8a8274';
        t.px(x, y, c);
      }
    /* mancha de chuva e trinca */
    for (const x of [96, 133, 171, 205]) t.reticula(x, mt + 4, 4, 14 + (x % 9), '#8a8274', 0.45);
    let ty = mt + 4;
    let tx = 214;
    while (ty < mt + 34) {
      t.px(tx, ty, '#5f594e');
      tx += ruido(tx, ty) > 0.55 ? 1 : ruido(ty, tx) > 0.6 ? -1 : 0;
      ty++;
    }
    ['DETERMINAÇÃO', 'DISCIPLINA', 'UNIÃO'].forEach((p, i) => {
      const l = t.largura(p, F5);
      t.texto(p, mx + mw / 2 - l / 2 + 26, mt + 13 + i * 13, '#f4efe2', F5);
    });
    /* sombra do muro no chão */
    t.poli([[mx - 8, mb], [mx + mw, mb], [mx + mw - 20, mb + 5], [mx - 34, mb + 5]], (x, y) => (bayer(x, y) < 0.7 ? '#6a5a34' : 0));

    /* árvores próximas, enquadrando a esquerda */
    const verdeP = ['#33241a', '#2f3b26', '#40502d', '#5d6a36', '#8c8b45'];
    arvore(t, 20, 176, 70, 501, verdeP);

    /* laje de tiro em primeiro plano */
    for (let y = 200; y < H; y++)
      for (let x = 0; x < W; x++) {
        const borda = 203 + (ruido(x >> 1, 77) > 0.8 ? 1 : 0);
        if (y < borda) continue;
        const n = ruido(x >> 1, y);
        let c = n > 0.93 ? '#c9bca2' : n < 0.07 ? '#998d79' : '#b3a68d';
        if (y > 236) c = n > 0.93 ? '#b8ab93' : n < 0.07 ? '#8b806d' : '#a3977f';
        if (y < borda + 2) c = '#ded0b1';
        t.px(x, y, c);
      }
    /* juntas da laje e faixa amarela de segurança */
    for (let y = 205; y < 256; y++) for (const x0 of [96, 236, 392]) t.px(x0 - Math.floor((y - 203) * 0.7), y, '#8b806d');
    for (let x = 0; x < W; x++) for (let y = 207; y < 210; y++) if ((x + y - 207) % 20 < 13) t.px(x, y, ruido(x >> 1, y) > 0.9 ? '#c79a45' : y === 209 ? '#b9831f' : '#dba632');
    /* borda da frente e terra */
    for (let x = 0; x < W; x++) {
      t.px(x, 256, '#d2c4a7');
      t.px(x, 257, '#7a6f5e');
      t.px(x, 258, '#6b6152');
      t.px(x, 259, '#5d5447');
      for (let y = 260; y < H; y++) {
        const n = ruido(x >> 1, y);
        t.px(x, y, n > 0.85 ? '#8f5232' : n < 0.2 ? '#5f3320' : '#75422a');
      }
      if (ruido(x, 31) > 0.72) {
        const h = 2 + Math.floor(ruido(x, 32) * 6);
        for (let k = 0; k < h; k++) t.px(x + (k > 3 ? 1 : 0), 263 - k, k > h - 2 ? '#a7a354' : '#5d6a36');
      }
    }

    /* caixa de munição, mochila e garrafa */
    peca(t, CONT, (b) => {
      b.ret(402, 224, 26, 15, '#4b5636');
      b.ret(402, 224, 26, 3, '#66734a');
      b.ret(402, 236, 26, 3, '#38412a');
      b.ret(412, 227, 5, 4, '#2d3522');
      b.ret(409, 221, 11, 2, '#2d3522');
      b.texto('.308', 408, 231, '#d8cf9f');
    });
    peca(t, CONT, (b) => {
      b.poli([[434, 239], [432, 220], [437, 212], [452, 212], [458, 221], [457, 239]], (x, y) => (x > 452 ? '#3f4753' : y < 217 ? '#39414d' : x < 437 ? '#171b22' : '#262d37'));
      b.ret(437, 226, 15, 10, '#1b2028');
      b.ret(437, 226, 15, 2, '#39414d');
      b.linha(440, 214, 440, 225, '#12151a');
      b.linha(450, 214, 450, 225, '#12151a');
      b.ret(441, 219, 9, 5, '#0f1217');
      b.texto('PF', 442, 219, '#d9b34a');
    });
    t.poli([[398, 240], [460, 240], [452, 243], [390, 243]], (x, y) => (bayer(x, y) < 0.75 ? '#82775f' : 0));

    /* tapete do atirador */
    peca(t, '#1d2118', (b) => {
      b.poli([[164, 249], [178, 237], [352, 237], [344, 249]], (x, y) => (ruido(x >> 1, y >> 1) > 0.8 ? '#565f41' : '#4a5338'));
      b.linha(178, 237, 351, 237, '#6b7552');
      b.linha(226, 249, 236, 237, '#3b432d');
      b.linha(290, 249, 300, 237, '#3b432d');
    });
    t.graduar(NOITE);
    /* refletor sobre os alvos e luz da linha de tiro */
    t.acender(404, 124, 92, 30, 1.5, [1, 0.95, 0.75]);
    t.acender(404, 160, 150, 34, 0.45, [1, 0.95, 0.75]);
    t.acender(236, 238, 250, 50, 0.95, [1, 0.96, 0.84]);
    t.acender(166, 124, 96, 44, 0.6, [1, 0.96, 0.84]);
    ceu.colar(t, 0, 0);
    /* poste do refletor */
    ceu.linha(330, 78, 330, 146, '#1b1f22', 2);
    ceu.linha(329, 78, 329, 146, '#3a4043');
    ceu.ret(325, 74, 14, 2, '#24292c');
    for (const x of [326, 334]) {
      ceu.ret(x, 76, 5, 4, '#2e3437');
      ceu.ret(x + 3, 77, 2, 3, '#f1e9c8');
    }
    ceu.halo(337, 79, 22, 15, '#d8cfa6', 0.55);
    return ceu;
  }

  const alvos = [
    [352, 133, 0.8],
    [386, 131, 0.8],
    [420, 130, 0.8],
    [454, 129, 0.8],
  ];

  /* ---------- armas ---------- */
  function eixo(ox, oy, ang) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    return (x, y) => [ox + x * c + y * s, oy + x * s - y * c];
  }

  /** AR-15 com mira holográfica e supressor; (ox, oy) é a soleira, x cresce para o cano. */
  function ar15(b, ox, oy, ang) {
    const P = eixo(ox, oy, ang);
    const pol = (l, c) => b.poli(l.map(([x, y]) => P(x, y)), c);
    const lin = (x0, y0, x1, y1, c, g) => b.linha(...P(x0, y0), ...P(x1, y1), c, g);
    pol([[0, 2.4], [0, -6], [3.5, -6], [11, -2], [12, 2.4]], ARMA[1]);
    lin(1, 2, 11, 2, ARMA[3]);
    lin(11, 0.6, 17, 0.6, ARMA[2], 2);
    pol([[16, 3.4], [16, -3.6], [30, -3.6], [30, 3.4]], ARMA[1]);
    lin(17, 3, 30, 3, ARMA[3]);
    lin(23, 0.4, 26, 0.4, ARMA[4]);
    pol([[18, -3], [22, -3], [19.6, -11], [15.8, -10]], ARMA[1]);
    pol([[25, -3], [29.4, -3], [32, -13], [27.6, -14.4]], ARMA[2]);
    lin(26.4, -4, 28.6, -13, ARMA[3]);
    pol([[30, 3], [30, -2.6], [47, -2], [47, 2.6]], ARMA[1]);
    lin(30, 2.6, 47, 2.4, ARMA[3]);
    for (let i = 32; i < 46; i += 3) lin(i, -0.4, i + 1, -0.4, ARMA[0]);
    lin(47, 0.3, 51, 0.3, ARMA[2], 2);
    lin(51, 0.4, 63, 0.4, ARMA[1], 3);
    lin(51, 1.6, 63, 1.6, ARMA[3]);
    /* holográfica e ampliador */
    pol([[24, 8.4], [24, 3.6], [30, 3.6], [30, 8.4]], ARMA[1]);
    lin(24, 8, 30, 8, ARMA[4]);
    pol([[17, 7.4], [17, 4], [23, 4], [23, 7.4]], ARMA[2]);
    lin(30, 6, 30.6, 6, '#6f8f92', 2);
  }

  /** Fuzil de precisão de ferrolho; `f` de 0 a 1 é o recuo do ferrolho, `al` a alavanca erguida. */
  function carregador(b, x, y) {
    b.poli([[x, y], [x + 7, y], [x + 8, y + 9], [x + 1, y + 9]], ARMA[2]);
    b.ret(x + 1, y + 1, 1, 8, ARMA[4]);
    b.ret(x + 1, y + 8, 8, 2, ARMA[1]);
    b.ret(x + 1, y, 5, 1, '#d19a34');
  }
  function ferrolho(b, x, y, f, al, pente) {
    const tan = COIOTE;
    b.poli([[x, y - 3], [x, y + 7], [x + 6, y + 7], [x + 15, y + 4], [x + 24, y + 4], [x + 24, y - 1], [x + 15, y - 1], [x + 13, y - 4], [x + 3, y - 4]], tan[2]);
    b.ret(x, y - 3, 2, 10, '#0d0d0d');
    b.linha(x + 3, y - 4, x + 13, y - 4, tan[4]);
    b.linha(x + 4, y + 6, x + 14, y + 4, tan[1]);
    b.poli([[x + 16, y + 3], [x + 21, y + 3], [x + 19, y + 11], [x + 14, y + 11]], tan[2]);
    b.poli([[x + 20, y - 1], [x + 20, y + 4], [x + 58, y + 3], [x + 58, y - 1]], tan[2]);
    b.linha(x + 22, y - 1, x + 57, y - 1, tan[4]);
    b.linha(x + 22, y + 3, x + 57, y + 3, tan[1]);
    for (let i = 42; i < 56; i += 4) b.ret(x + i, y + 1, 2, 1, tan[0]);
    if (pente) b.ret(x + 28, y + 4, 7, 6, ARMA[1]), b.ret(x + 28, y + 4, 1, 6, ARMA[3]), b.ret(x + 28, y + 9, 8, 1, ARMA[0]);
    else b.ret(x + 28, y + 3, 7, 1, '#050505');
    b.ret(x + 19, y - 3, 25, 3, ARMA[1]);
    b.ret(x + 19, y - 3, 25, 1, ARMA[3]);
    if (f > 0.05) {
      b.ret(x + 30, y - 2, 8, 1, '#050505');
      b.ret(x + 19 - f * 9, y - 2, f * 9 + 1, 2, '#8b929a');
    } else b.ret(x + 30, y - 2, 8, 1, '#8b929a');
    const bx = x + 26 - f * 9;
    if (al) b.linha(bx, y - 2, bx + 1, y - 6, '#8b929a'), b.ret(bx, y - 8, 3, 3, ARMA[2]);
    else b.linha(bx, y - 1, bx + 1, y + 3, '#8b929a'), b.ret(bx, y + 3, 3, 3, ARMA[2]);
    b.ret(x + 44, y - 3, 30, 2, ARMA[2]);
    b.ret(x + 44, y - 3, 30, 1, ARMA[4]);
    b.ret(x + 74, y - 4, 17, 4, ARMA[1]);
    b.ret(x + 74, y - 4, 17, 1, ARMA[3]);
    b.ret(x + 24, y - 6, 2, 3, ARMA[1]);
    b.ret(x + 38, y - 6, 2, 3, ARMA[1]);
    b.ret(x + 18, y - 9, 28, 3, ARMA[1]);
    b.ret(x + 18, y - 9, 28, 1, ARMA[4]);
    b.poli([[x + 42, y - 9], [x + 51, y - 11], [x + 51, y - 5], [x + 42, y - 6]], ARMA[1]);
    b.linha(x + 43, y - 10, x + 50, y - 11, ARMA[4]);
    b.ret(x + 51, y - 10, 1, 4, '#6f8f92');
    b.ret(x + 15, y - 10, 4, 5, ARMA[1]);
    b.ret(x + 31, y - 12, 3, 3, ARMA[2]);
  }

  /* ---------- pessoas ---------- */
  /** Capacete em perfil: casco camuflado, trilho e abafador pretos; `nvg` põe a visão noturna erguida. */
  function capacete(p, cx, cy, nvg, rosto, fala) {
    p.poli([[cx - 6, cy + 8], [cx - 6.5, cy - 2], [cx + 6.4, cy - 2], [cx + 7.4, cy + 2], [cx + 6, cy + 7.4], [cx, cy + 8.6]], (i) => PRETO[i > cx + 4 ? 3 : i > cx - 1 ? 2 : 1]);
    /* no descanso a balaclava desce e o rosto aparece */
    if (rosto) {
      p.poli([[cx - 1, cy - 2], [cx + 6.4, cy - 2], [cx + 8.4, cy + 2.2], [cx + 6.6, cy + 3.4], [cx + 6.2, cy + 7], [cx + 1, cy + 8]], (i) => PELE[i > cx + 4 ? 3 : 2]);
      p.ret(cx + 5, cy + 5, 2, fala ? 2 : 1, PELE[0]);
    }
    /* faixa dos olhos com os óculos */
    p.ret(cx + 1, cy - 2, 6, 4, PELE[2]);
    p.ret(cx + 1, cy + 1, 6, 1, PELE[1]);
    p.ret(cx + 3, cy - 1, 5, 2, '#8f8a55');
    p.ret(cx + 4, cy - 1, 2, 1, '#c5c08a');
    /* casco */
    p.poli([[cx - 9, cy + 3], [cx - 9.4, cy - 4], [cx - 6, cy - 9], [cx, cy - 11], [cx + 5, cy - 9.4], [cx + 8, cy - 5], [cx + 8, cy - 2.4], [cx + 2, cy - 2], [cx - 2, cy + 1]], (i, j) => {
      const v = (i - cx) / 8 - (j - cy + 3) / 7;
      return CAMO(v > 0.9 ? 4 : v > 0.2 ? 3 : v > -0.6 ? 2 : 1, i - cx + 40, j - cy + 20);
    });
    /* trilho lateral e abafador */
    p.linha(cx - 7, cy - 1, cx - 2, cy - 5, PRETO[1], 2);
    p.linha(cx - 2, cy - 5, cx + 6, cy - 4, PRETO[1], 2);
    p.ret(cx - 5, cy - 2, 6, 7, PRETO[2]);
    p.ret(cx - 5, cy - 2, 6, 1, PRETO[4]);
    p.ret(cx - 4, cy, 4, 3, PRETO[1]);
    p.linha(cx + 1, cy + 4, cx + 6, cy + 5, PRETO[0]);
    /* suporte da visão noturna */
    p.ret(cx + 6, cy - 8, 3, 4, PRETO[1]);
    if (nvg) {
      p.ret(cx + 6, cy - 11, 3, 4, PRETO[2]);
      p.ret(cx + 4, cy - 15, 8, 4, PRETO[1]);
      p.ret(cx + 4, cy - 15, 8, 1, PRETO[4]);
      p.ret(cx + 11, cy - 14, 1, 2, '#4d6a5c');
    }
  }

  /** Emblema redondo do COT no braço e bandeira apagada, como na farda. */
  function insignia(p, x, y) {
    p.elipse(x, y, 2.6, 2.6, PRETO[1]);
    p.px(x - 1, y - 1, '#8a8d8c');
    p.px(x, y - 1, '#8a8d8c');
    p.px(x - 1, y, '#5d605f');
    p.px(x, y, '#8a8d8c');
  }
  function placaCot(p, x, y) {
    p.ret(x, y, 15, 9, '#14130f');
    p.ret(x + 1, y + 1, 13, 7, AREIA);
    p.texto('COT', x + 2, y + 2, '#14130f');
  }

  /** Observador de pé, em perfil, sem fuzil; `bin` leva o binóculo do peito (0) aos olhos (1). */
  function dePe(t, x, y, resp, cab, bin, cafe) {
    const mx = (a, b) => a + (b - a) * bin;
    peca(t, CONT, (b) => {
      const Y = (v) => y - v;
      const perna = (q, j, p) => peca(b, JUNTA, (k) => {
        k.membro(p, Y(4), 3.7, p + 9, Y(2.6), 2.9, BOTA);
        k.membro(p, Y(12), 4.3, p, Y(5), 3.9, BOTA);
        k.membro(q, Y(58), 8.4, j, Y(33), 6.4, CAMO, 0.5);
        k.membro(j, Y(33), 6.4, p, Y(13), 4.9, CAMO, 0.7);
        k.bola(j + 2.4, Y(32), 4.2, 5.2, COIOTE);
      });
      perna(x + 2, x + 8, x + 8);
      /* braço de lá: aparece à frente do peito */
      const hx = cafe ? x + 14 : mx(x + 16, x + 21);
      const hy = cafe ? Y(79 + resp) : Y(mx(77, 103) + resp);
      if (cafe) peca(b, JUNTA, (k) => {
        k.membro(x + 4, Y(92 + resp), 4.4, x + 6, Y(74), 3.8, CAMO, 0.6);
        k.membro(x + 6, Y(74), 3.8, x + 11, Y(60), 3, CAMO, 0.6);
        k.bola(x + 12, Y(57), 3, 3, COIOTE);
      });
      else peca(b, JUNTA, (k) => {
        const ex = mx(x + 8, x + 15);
        const ey = Y(mx(74, 83) + resp);
        k.membro(x + 4, Y(92 + resp), 4.4, ex, ey, 3.8, CAMO, 0.6);
        k.membro(ex, ey, 3.8, hx + 3, hy + 1, 3, CAMO, 0.6);
        k.bola(hx + 5, hy, 3, 2.8, COIOTE);
      });
      perna(x - 1, x, x - 6);
      /* coldre na coxa */
      peca(b, JUNTA, (p) => {
        p.poli([[x - 5, Y(56)], [x + 2, Y(56)], [x + 1, Y(42)], [x - 4, Y(42)]], PRETO[2]);
        p.linha(x - 5, Y(55), x + 2, Y(55), PRETO[4]);
        p.ret(x - 4, Y(61), 4, 6, ARMA[2]);
      });
      b.linha(x - 7, Y(47), x + 6, Y(47), PRETO[1], 2);
      /* camisa lisa, colete e mochila com a placa */
      peca(b, JUNTA, (p) => p.poli([[x - 9, Y(89 + resp)], [x - 3, Y(97 + resp)], [x + 5, Y(97 + resp)], [x + 10, Y(89 + resp)], [x + 9.4, Y(72)], [x + 8, Y(58)], [x - 9, Y(58)], [x - 10, Y(72)]], (i) => CAMISA[i < x - 6 ? 1 : i > x + 5 ? 3 : 2]));
      peca(b, CONT, (p) => {
        p.poli([[x - 10, Y(90 + resp)], [x - 5, Y(96 + resp)], [x + 6, Y(95 + resp)], [x + 12, Y(89 + resp)], [x + 12, Y(71)], [x - 10, Y(70)]], (i, j) => COIOTE[i > x + 8 ? 4 : i < x - 7 ? 1 : j < Y(93 + resp) ? 4 : 3]);
        for (const i of [4, 9]) {
          p.ret(x + i, Y(82), 5, 11, COIOTE[2]);
          p.ret(x + i, Y(82), 5, 1, COIOTE[4]);
          p.linha(x + i, Y(81), x + i, Y(72), COIOTE[1]);
        }
        p.poli([[x - 9, Y(94 + resp)], [x - 20, Y(94 + resp)], [x - 24, Y(89 + resp)], [x - 24, Y(71)], [x - 21, Y(68)], [x - 9, Y(68)]], (i, j) => CAMO(i < x - 21 ? 2 : j < Y(91 + resp) ? 4 : 3, i - x + 70, j - y - resp));
        p.linha(x - 9, Y(93 + resp), x - 9, Y(69), COIOTE[1]);
        p.linha(x - 23, Y(74), x - 10, Y(74), COIOTE[1]);
        p.ret(x - 24, Y(88 + resp), 15, 9, '#14130f');
        p.ret(x - 23, Y(87 + resp), 13, 7, AREIA);
        p.texto('COT', x - 22, Y(86 + resp), '#14130f');
        /* cinto */
        p.ret(x - 10, Y(64), 20, 4, COIOTE[2]);
        p.ret(x - 10, Y(64), 20, 1, COIOTE[4]);
        p.ret(x - 10, Y(62), 5, 8, COIOTE[2]);
        p.ret(x - 10, Y(62), 5, 1, COIOTE[4]);
      });
      /* cabeça: mesma direção dos companheiros */
      const cx = x + 5 + bin;
      const cy = Y(107 + resp) + cab;
      b.membro(x, Y(97 + resp), 4.7, cx - 2, cy + 6, 4.1, PRETO);
      peca(b, CONT, (p) => capacete(p, cx, cy, false, cafe, cafe && cafe.fala));
      /* binóculo, preso ao pescoço por uma fita */
      const gx = Math.round(hx - 1);
      const gy = Math.round(hy - 5 - bin);
      if (cafe) {
        /* cotovelo dobrado, copo do peito à boca */
        const g = cafe.gole;
        const cxo = x + 17 - 1.5 * g;
        const cyo = Y(82 + resp + 15 * g);
        peca(b, CONT, (p) => copo(p, cxo + 1, cyo - 3));
        peca(b, JUNTA, (p) => {
          const ex = x + 1 + 6 * g;
          const ey = Y(74 + resp + 5 * g);
          p.membro(x - 2, Y(91 + resp), 5.4, ex, ey, 4.5, CAMO, 0.6);
          p.membro(ex, ey, 4.5, cxo - 2, cyo + 1, 3.2, CAMO, 0.6);
          p.bola(cxo - 1, cyo, 3.3, 3, COIOTE);
          insignia(p, x - 2, Y(86 + resp));
        });
        return;
      }
      if (bin < 0.5) b.linha(x + 5, Y(96 + resp), gx + 2, gy, PRETO[1]);
      peca(b, CONT, (p) => {
        const c = Math.round(bin * 6); /* erguido, encosta nos óculos */
        p.ret(gx - c, gy, 5, 4, PRETO[1]);
        p.ret(gx - c, gy, 5, 1, PRETO[3]);
        p.poli([[gx + 4 - c, gy - 1], [gx + 13 - c, gy - 2], [gx + 13 - c, gy + 5], [gx + 4 - c, gy + 4]], PRETO[2]);
        p.linha(gx + 4 - c, gy - 1, gx + 12 - c, gy - 2, PRETO[4]);
        p.ret(gx + 13 - c, gy - 1, 1, 5, '#6f8f92');
      });
      /* braço de cá: ombro, cotovelo e mão sempre definidos */
      peca(b, JUNTA, (p) => {
        const ex = mx(x - 3, x + 8);
        const ey = Y(mx(73, 80) + resp);
        const mox = hx - Math.round(bin * 2);
        p.membro(x - 2, Y(91 + resp), 5.4, ex, ey, 4.5, CAMO, 0.6);
        p.membro(ex, ey, 4.5, mox, hy + 1, 3.2, CAMO, 0.6);
        p.bola(mox + 1, hy, 3.3, 3, COIOTE);
        insignia(p, mx(x - 3, x), Y(86 + resp));
      });
    }, SOL);
  }

  /** Observador de joelho, em perfil; `mira` de 0 (arma baixa) a 1 (olho na mira). */
  function deJoelho(t, x, y, resp, mira) {
    peca(t, CONT, (b) => {
      const Y = (v) => y - v;
      const omb = [x + 17 + mira * 1.5, Y(63 + resp)];
      const ang = 0.55 - mira * 0.55;
      const sol = [x + 21 + mira * 1.5, Y(60 + resp + mira * 6)];
      const P = eixo(sol[0], sol[1], ang);
      /* pé no chão, joelheira coiote */
      peca(b, JUNTA, (p) => {
        p.membro(x + 41, Y(4), 3.6, x + 50, Y(2.6), 2.8, BOTA);
        p.membro(x + 41, Y(12), 4.2, x + 41, Y(5), 3.8, BOTA);
        p.membro(x + 13, Y(31), 8, x + 40, Y(33), 6, CAMO, 0.5);
        p.membro(x + 40, Y(33), 6, x + 41, Y(13), 4.8, CAMO, 0.7);
        p.bola(x + 43, Y(32), 4.6, 5.4, COIOTE);
      });
      const ap = P(38, -3);
      const me = [(omb[0] + ap[0]) / 2 + 2, (omb[1] + ap[1]) / 2 + 8];
      peca(b, JUNTA, (p) => {
        p.membro(omb[0] + 3, omb[1] + 2, 4.4, me[0], me[1], 3.8, CAMO, 0.6);
        p.membro(me[0], me[1], 3.8, ap[0], ap[1] + 1, 3, CAMO, 0.6);
      });
      /* joelho no chão */
      peca(b, JUNTA, (p) => {
        p.membro(x - 13, Y(6), 3.4, x - 14, Y(2), 2.8, BOTA);
        p.membro(x - 6, Y(6), 4.2, x - 13, Y(6), 3.6, BOTA);
        p.membro(x + 18, Y(7), 6, x - 6, Y(6.4), 4.7, CAMO, 0.7);
        p.membro(x + 11, Y(32), 8.4, x + 19, Y(8), 6.4, CAMO, 0.5);
        p.bola(x + 22, Y(6), 4.6, 5.6, COIOTE);
      });
      peca(b, JUNTA, (p) => {
        p.poli([[x + 9, Y(31)], [x + 15, Y(30)], [x + 18, Y(18)], [x + 13, Y(17)]], PRETO[2]);
        p.linha(x + 10, Y(31), x + 14, Y(30), PRETO[4]);
        p.poli([[x + 10, Y(36)], [x + 14, Y(36)], [x + 14, Y(31)], [x + 10, Y(31)]], ARMA[2]);
      });
      /* camisa lisa e colete coiote */
      peca(b, JUNTA, (p) => {
        p.poli([[x + 6, Y(62 + resp)], [x + 12, Y(68 + resp)], [x + 21, Y(68 + resp)], [x + 26, Y(60 + resp)], [x + 24, Y(42)], [x + 21, Y(33)], [x + 5, Y(33)], [x + 4, Y(44)]], (i) => CAMISA[i < x + 8 ? 1 : i > x + 20 ? 3 : 2]);
      });
      peca(b, CONT, (p) => {
        p.poli([[x + 4, Y(62 + resp)], [x + 10, Y(67 + resp)], [x + 21, Y(66 + resp)], [x + 27, Y(60 + resp)], [x + 27, Y(44)], [x + 4, Y(43)], [x + 3, Y(50)]], (i, j) => COIOTE[i > x + 22 ? 4 : i < x + 6 ? 1 : j < Y(64 + resp) ? 4 : 3]);
        for (const i of [20, 25]) {
          p.ret(x + i, Y(55), 5, 11, COIOTE[2]);
          p.ret(x + i, Y(55), 5, 1, COIOTE[4]);
          p.linha(x + i, Y(54), x + i, Y(45), COIOTE[1]);
        }
        /* mochila curta nas costas */
        p.poli([[x + 4, Y(63 + resp)], [x - 2, Y(61 + resp)], [x - 4, Y(55 + resp)], [x - 3, Y(43)], [x + 4, Y(42)]], (i, j) => CAMO(i < x - 1 ? 2 : 3, i - x + 9, j - y));
        p.linha(x + 4, Y(62 + resp), x + 4, Y(43), COIOTE[1]);
        /* cinto */
        p.ret(x + 4, Y(38), 21, 4, COIOTE[2]);
        p.ret(x + 4, Y(38), 21, 1, COIOTE[4]);
      });
      /* cabeça */
      const cx = x + 23 + mira * 3;
      const cy = Y(79 + resp - mira * 2);
      b.membro(x + 16, Y(68 + resp), 4.6, cx - 2, cy + 6, 4, PRETO);
      peca(b, CONT, (p) => capacete(p, cx, cy, true));
      /* fuzil e braço do gatilho */
      peca(b, CONT, (p) => ar15(p, sol[0], sol[1], ang));
      b.bola(ap[0], ap[1] + 1, 3.6, 2.8, COIOTE);
      const pu = P(18.5, -6);
      const cot = [(omb[0] + pu[0]) / 2 - 5, Math.max(omb[1], pu[1]) + 9 - mira * 3];
      peca(b, JUNTA, (p) => {
        p.membro(omb[0] - 3, omb[1] + 1, 5.2, cot[0], cot[1], 4.3, CAMO, 0.6);
        p.membro(cot[0], cot[1], 4.3, pu[0], pu[1] + 1, 3, CAMO, 0.6);
        p.bola(pu[0] + 1, pu[1], 3, 3, COIOTE);
        insignia(p, omb[0] - 4, omb[1] + 4);
      });
    }, SOL);
  }

  /** Atirador deitado com o fuzil de ferrolho; `rec` é o recuo em pontos. */
  function deitado(t, x, y, resp, rec, mao, f, al, pente, leva) {
    peca(t, CONT, (b) => {
      const Y = (v) => y - v;
      const r = rec;
      peca(b, JUNTA, (p) => {
        p.membro(x + 100, Y(16), 5, x + 121, Y(4), 4, CAMO, 0.6);
        p.membro(x + 121, Y(4), 4, x + 113 - r, Y(9), 3.2, CAMO);
      });
      const fx = x + 104 - r;
      const fy = Y(21);
      b.linha(fx + 51, fy + 3, fx + 56 + r, Y(0), ARMA[3]);
      b.linha(fx + 50, fy + 3, fx + 47 + r, Y(0), ARMA[2]);
      b.ret(fx + 55 + r, Y(1), 4, 1, ARMA[1]);
      b.ret(fx + 45 + r, Y(1), 4, 1, ARMA[1]);
      peca(b, CONT, (p) => ferrolho(p, fx, fy, f, al, pente));
      /* pernas estendidas, botas no tapete */
      peca(b, JUNTA, (p) => {
        p.membro(x + 7, Y(11), 3.4, x - 1, Y(8), 2.6, BOTA);
        p.membro(x + 14, Y(11), 3.7, x + 7, Y(11), 3.4, BOTA);
        p.membro(x + 64, Y(12), 7, x + 38, Y(11), 5.2, CAMO, 0.5);
        p.membro(x + 38, Y(11), 5.2, x + 13, Y(11), 4, CAMO, 0.7);
      });
      peca(b, JUNTA, (p) => {
        p.membro(x + 4, Y(3), 3.6, x - 5, Y(0), 2.7, BOTA);
        p.membro(x + 11, Y(3), 4, x + 4, Y(3), 3.6, BOTA);
        p.bola(x + 63, Y(12), 9, 8.4, CAMO);
        p.membro(x + 63, Y(9), 8, x + 36, Y(4), 5.4, CAMO, 0.5);
        p.membro(x + 36, Y(4), 5.4, x + 10, Y(3), 4.1, CAMO, 0.7);
      });
      /* camisa lisa */
      peca(b, JUNTA, (p) => {
        p.poli([[x + 60, Y(18)], [x + 70, Y(16 + resp)], [x + 90, Y(25 + resp)], [x + 102, Y(26 + resp)], [x + 105, Y(16)], [x + 97, Y(7)], [x + 82, Y(3)], [x + 62, Y(2)]], (i, j) => {
          const v = (y - j) / 26;
          return CAMISA[v > 0.66 ? 4 : v > 0.3 ? 3 : 1];
        });
        p.linha(x + 64, Y(4), x + 68, Y(13), CAMISA[1]);
      });
      /* colete coiote com a placa do COT de lado */
      peca(b, CONT, (p) => {
        p.poli([[x + 71, Y(17 + resp)], [x + 90, Y(27 + resp)], [x + 100, Y(27 + resp)], [x + 101, Y(20)], [x + 93, Y(8)], [x + 76, Y(3)], [x + 70, Y(5)]], (i, j) => {
          const v = (y - j - (i - x - 70) * 0.35) / 19;
          return COIOTE[v > 0.8 ? 4 : v > 0.55 ? 3 : v > 0.15 ? 2 : 1];
        });
        p.linha(x + 70, Y(17), x + 74, Y(3), COIOTE[1], 3);
        p.linha(x + 70, Y(18), x + 72, Y(18), COIOTE[4]);
        placaCot(p, x + 76, Y(16));
      });
      /* cabeça */
      const cx = x + 112 - r * 0.6;
      const cy = Y(31 + resp * 0.5);
      b.membro(x + 99, Y(22 + resp), 5.4, cx - 3, cy + 4, 4.4, PRETO);
      peca(b, CONT, (p) => capacete(p, Math.round(cx), Math.round(cy), false));
      /* braço da frente: cotovelo no tapete, mão no punho ou no ferrolho */
      const [hx, hy] = mao;
      peca(b, JUNTA, (p) => {
        const ex = x + 110 + (hx - 121) * 0.2;
        p.membro(x + 96, Y(19 + resp), 6, ex, Y(6), 4.6, CAMO, 0.6);
        p.membro(ex, Y(6), 4.6, x + hx - r, Y(hy), 3.2, CAMO, 0.6);
        if (leva) carregador(p, Math.round(x + hx - 3), Math.round(Y(hy + 5)));
        p.bola(x + hx + 1 - r, Y(hy + (leva ? -2 : 1)), 3.2, 3, COIOTE);
        insignia(p, x + 97, Y(20 + resp));
      });
    }, SOL);
  }

  /* ---------- quadro da luneta ---------- */
  /* onde pega cada disparo, em pontos do alvo: a série muda a cada volta do ciclo */
  const SERIES = [
    [[0, 1], [-5, 5], [1, -13], [6, 9], [-2, 14]],
    [[5, 1], [-1, -10], [-6, 9], [2, 6], [1, -5]],
    [[-3, 10], [6, 4], [0, -2], [-1, -14], [-6, 1]],
  ];
  function luneta(t, cx, cy, tempo, desdeTiro, abertura, n, furos) {
    const R = 33;
    const tremor = desdeTiro < -1.2 ? 2.2 : 0.8;
    let ox = Math.sin(tempo * 1.3) * tremor;
    let oy = Math.sin(tempo * 0.9 + 1) * tremor;
    /* a mira vai do ponto anterior ao próximo e para nele antes do tiro */
    const k0 = Math.max(0, Math.min(1, (desdeTiro + 2.6) / 1.4));
    const kk = k0 * k0 * (3 - 2 * k0);
    const de = n ? furos[n - 1] : [0, -1];
    ox += de[0] + (furos[n][0] - de[0]) * kk;
    oy += de[1] + (furos[n][1] - de[1]) * kk;
    if (desdeTiro >= 0 && desdeTiro < 0.7) {
      const k = 1 - desdeTiro / 0.7;
      ox -= 5 * k;
      oy += 14 * k * k;
    }
    ox = Math.round(ox);
    oy = Math.round(oy);
    const b = new Tela(R * 2 + 1, R * 2 + 1);
    tema.clarear = false; /* a luneta tem gradação própria */
    const hit = desdeTiro - 0.55;
    for (let y = 0; y <= R * 2; y++)
      for (let x = 0; x <= R * 2; x++) {
        const d = Math.hypot(x - R, y - R);
        if (d > R + 0.4) continue;
        if (bayer(x, y) > abertura) continue;
        if (d > R - 3) {
          b.px(x, y, d > R - 1 ? '#0a0b0d' : (x - R) - (y - R) > 20 && d < R - 1.5 ? '#59616c' : '#1a1d22');
          continue;
        }
        const u = x - R + ox;
        const v = y - R + oy;
        const m = ruido((u + 200) >> 1, (v + 200) >> 1);
        let c = v > 24 ? (m > 0.6 ? '#93954f' : '#7f8443') : m > 0.85 ? '#cf8450' : m < 0.15 ? '#9c5631' : '#b2683c';
        if (Math.abs(u) <= 14 && v >= -23 && v <= 20) {
          c = Math.abs(u) === 14 || v === -23 || v === 20 ? '#cdbf9e' : '#efe3c6';
          const corpo = Math.hypot(u / 10, (v - 6) / 13) < 1 || Math.hypot(u / 4.6, (v + 12) / 5.6) < 1 || (Math.abs(u) < 3 && v > -9 && v < 0);
          if (corpo) c = '#2b2f35';
          const a = Math.hypot(u, v - 2);
          if (corpo && (Math.abs(a - 3) < 0.5 || Math.abs(a - 7) < 0.5)) c = '#c8bda0';
          if (corpo && a < 1) c = '#c8bda0';
        } else if (Math.abs(Math.abs(u) - 11) < 1.2 && v > 20 && v < 30) c = '#5b3a26';
        const qtd = hit > 0 ? n + 1 : n;
        for (let i = 0; i < qtd; i++) {
          const a = Math.abs(u - furos[i][0]) + Math.abs(v - furos[i][1]);
          if (a < 1.2) c = '#f7f0da';
          else if (a < 2.2) c = '#8f8a7c';
        }
        if (hit > 0 && hit < 0.9) {
          const p = Math.hypot(u - furos[n][0] - 2 - hit * 6, v - furos[n][1] - 4 + hit * 8);
          if (p < 5 + hit * 9 && ruido(x, y + Math.floor(hit * 12)) > 0.45 + hit * 0.5) c = '#d9a071';
        }
        if (d > R - 7 && bayer(x, y) < (d - R + 7) / 5) c = '#1a1d22';
        b.px(x, y, c);
      }
    b.graduar(REFLETOR);
    tema.clarear = true;
    /* retículo fixo */
    if (abertura > 0.9)
      for (let i = 4; i < R - 3; i++) {
        const c = '#0a0b0d';
        b.px(R - i, R, c), b.px(R + i, R, c), b.px(R, R - i, c), b.px(R, R + i, c);
        if (i > 18) b.px(R - i, R + 1, c), b.px(R + i, R + 1, c), b.px(R + 1, R + i, c);
        else if (i % 5 === 0) b.px(R - i, R - 1, c), b.px(R + i, R - 1, c), b.px(R - 1, R + i, c), b.px(R - 1, R - i, c);
      }
    if (abertura > 0.9) b.px(R, R, '#c02d20');
    t.colar(b, cx - R, cy - R);
  }

  /* ---------- movimento do ambiente ---------- */
  const BAND = noite(0.6, 0.5, 0.5, 0.52);
  function bandeira(t, x, y, tempo) {
    t.linha(x, y, x, y + 74, '#5c5f5c');
    t.linha(x + 1, y, x + 1, y + 74, '#2c2f30');
    t.px(x, y - 1, '#8d7a45');
    const w = 34;
    const h = 23;
    for (let i = 0; i < w; i++) {
      const d = Math.round(Math.sin(i * 0.26 - tempo * 4) * 2.2 * (i / w));
      const luz = Math.cos(i * 0.26 - tempo * 4);
      for (let j = 0; j < h; j++) {
        const u = Math.abs(i - w / 2 + 0.5) / 14.5 + Math.abs(j - h / 2 + 0.5) / 9.4;
        const r = Math.hypot(i - w / 2 + 0.5, j - h / 2 + 0.5);
        let c = luz > 0.3 ? '#2f9a55' : luz < -0.5 ? '#1c6a39' : '#26834a';
        if (u < 1) c = luz < -0.5 ? '#d3a326' : '#f2c83a';
        if (r < 5.2) c = luz < -0.5 ? '#1d3268' : '#27438a';
        if (r < 5 && Math.abs(j - h / 2 + 0.5 - (i - w / 2) * 0.16 + 0.6) < 0.8) c = '#eef0ea';
        t.px(x + 2 + i, y + 1 + j + d, BAND.hex(c));
      }
    }
  }

  function biruta(t, x, y, tempo) {
    t.linha(x, y, x, y + 24, '#5c5f5c');
    for (let i = 0; i < 13; i++) {
      const cy = y + 2 + i * 0.35 + Math.sin(tempo * 3 - i * 0.5) * (i * 0.12);
      const m = 2.4 - i * 0.1;
      for (let j = -m; j <= m; j++) t.px(x + 1 + i, cy + j, BAND.hex(Math.floor(i / 3) % 2 ? '#f0e4c8' : j > 0 ? '#b2401f' : '#dd5a2c'));
    }
  }

  function gaviao(t, tempo) {
    const p = (tempo * 7) % 620;
    const x = p - 60;
    const y = 52 + Math.sin(tempo * 0.35) * 9;
    const a = Math.sin(tempo * 0.8) > 0.55 ? Math.round(Math.sin(tempo * 9) * 2) : -1;
    const c = '#05070a';
    for (let i = 1; i < 7; i++) {
      t.px(x - i, y + (i > 2 ? (a * (i - 2)) / 3 : 0), c);
      t.px(x + i, y + (i > 2 ? (a * (i - 2)) / 3 : 0), c);
    }
    t.ret(x - 1, y, 3, 2, c);
  }

  let fundo;
  const cena = {
    nome: 'COT no estande',
    detalhe: 'Polícia Federal · treinamento de tiro de precisão',
    relogio: { x: 240, y: 13, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#94907d' },
    foco: [110, 350, 134], /* em pé: de onde a onde a vista passeia e onde para no café */
    evento: { nome: 'Ver a recarga', em: TIROS[4] - 2, periodo: PERIODO },
    iniciar() {
      fundo = cenario();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const passo = Math.floor((tempo + (s || 0)) * 12) / 12;
      const c = passo % PERIODO;
      const n = Math.floor(passo / PERIODO);
      let vez = 0; /* qual dos cinco disparos está em curso */
      while (vez < 4 && c >= TIROS[vez + 1] - 3.6) vez++;
      const dt = c - TIROS[vez];
      t.d.set(fundo.d);
      t.x0 = 0;
      t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;

      gaviao(t, passo);
      bandeira(t, 41, 78, passo);
      biruta(t, 284, 124, passo);

      /* poeira que o vento leva pela raia */
      for (let i = 0; i < 16; i++) {
        const vx = 5 + ruido(i, 1) * 9;
        const x = (ruido(i, 2) * W + passo * vx) % W;
        const y = 140 + ruido(i, 3) * 58 + Math.sin(passo + i) * 2;
        if (ruido(i, Math.floor(passo * 2)) > 0.3) t.brilho(x, y, '#a39d86', 0.6);
      }
      if (cafe) {
        /* armas em segurança sobre o tapete; os três se juntam em volta da garrafa */
        peca(t, CONT, (b) => {
          b.linha(289 + 51, 226, 289 + 56, 243, ARMA[3]);
          b.linha(289 + 50, 226, 289 + 47, 243, ARMA[2]);
          b.membro(292, 240, 5, 306, 240, 5, COIOTE);
          ferrolho(b, 289, 226, 1, 1, false);
        });
        peca(t, CONT, (b) => ar15(b, 214, 243, 0));
        const S = Math.floor(s * 12) / 12;
        const quem = (i) => ({ gole: gole(S, i), fala: falando(S, i) && Math.floor(S * 6) % 2 === 0 });
        const copoQuente = (x, y, lado, i) => gole(S, i) < 0.2 && vapor(t, x + 18 * lado, y - 89, S);
        sombraNoChao(t, 206, 230, 19);
        espelhar(t, 206, (b) => dePe(b, 206, 229, respira(S, 2), 0, 0, quem(2)));
        copoQuente(206, 229, -1, 2);
        mesinha(t, 112, 236, S);
        sombraNoChao(t, 62, 239, 20);
        dePe(t, 62, 238, respira(S, 0), 0, 0, quem(0));
        copoQuente(62, 238, 1, 0);
        sombraNoChao(t, 150, 244, 20);
        espelhar(t, 150, (b) => dePe(b, 150, 243, respira(S, 1), S % 17 > 14 ? 1 : 0, 0, quem(1)));
        copoQuente(150, 243, -1, 1);
        return;
      }
      /* impacto no barranco, lá longe */
      if (dt > 0.55 && dt < 2) {
        const k = dt - 0.55;
        for (let i = 0; i < 26; i++) {
          const x = alvos[(n + 1) % 4][0] + (ruido(i, 5) - 0.4) * 14 * (0.4 + k) + k * 5;
          const y = 124 - ruido(i, 6) * 13 * Math.min(1, k * 2) + k * 3;
          if (ruido(i, 7) > k * 0.7) t.px(x, y, ruido(i, 8) > 0.5 ? '#b89a7c' : '#8a6b52');
        }
      }

      /* sombras compridas no chão: o sol vem da direita */
      const sombra = (x0, x1, y, h, inc) => {
        for (let j = 0; j < h; j++)
          for (let x = x0; x < x1; x++) {
            const X = x - j * inc;
            const borda = x - x0 < 5 ? 0.35 : 0.85;
            t.brilho(X, y + j, '#0a0b0c', bayer(X, y + j) < borda ? 0.7 : 0);
          }
      };
      sombra(4, 76, 231, 6, 3);
      sombra(88, 172, 226, 5, 2);
      sombra(168, 330, 243, 4, 2);

      const resp = Math.sin(passo * 1.7) > 0 ? 1 : 0;
      const resp2 = Math.sin(passo * 1.5 + 2) > 0 ? 1 : 0;
      const seg = dt > -4 && dt < 0.2;

      const suave = (a, b, v) => {
        const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
        return k * k * (3 - 2 * k);
      };
      const mira = suave(4, 4.7, c) - suave(16, 16.8, c) + suave(19, 19.7, c) - suave(35.5, 36.3, c) + suave(38, 38.7, c) - suave(54, 54.8, c);
      /* depois de cada disparo o observador de pé confere o alvo pelo binóculo */
      const bin = suave(0.6, 1.5, dt) - suave(5.6, 6.5, dt);

      dePe(t, 50, 235, resp2, bin < 0.2 && c % 9 > 7.4 ? 1 : 0, bin);
      deJoelho(t, 122, 229, resp, mira);

      /* disparo, recuo e ciclo do ferrolho */
      const rec = dt >= 0 && dt < 0.5 ? [4, 5, 3, 2, 1, 1][Math.floor(dt * 12)] : 0;
      let f = 0;
      let al = false;
      let mao = [121, 13];
      let pente = true;
      let leva = false;
      let noTapete = false;
      const q = dt - 1.4;
      /* instante, mão (x, altura), recuo do ferrolho, alavanca erguida, carregador na arma, na mão, no tapete */
      const cam = vez < 4
        ? [[0, 121, 13, 0, 0, 1], [0.25, 131, 15, 0, 0, 1], [0.5, 131, 27, 0, 1, 1], [0.9, 122, 27, 1, 1, 1], [1.2, 122, 27, 1, 1, 1], [1.6, 131, 27, 0, 1, 1], [1.8, 131, 15, 0, 0, 1], [2.1, 121, 13, 0, 0, 1], [99, 121, 13, 0, 0, 1]]
        : [[0, 121, 13, 0, 0, 1], [0.25, 131, 15, 0, 0, 1], [0.5, 131, 27, 0, 1, 1], [0.9, 122, 27, 1, 1, 1], [1.6, 122, 27, 1, 1, 1],
          /* tira o carregador vazio e deixa no tapete */
          [2.4, 135, 11, 1, 1, 1], [3, 135, 11, 1, 1, 0, 1], [3.6, 137, 5, 1, 1, 0, 1], [4.4, 146, 3, 1, 1, 0, 0, 1], [4.8, 146, 3, 1, 1, 0, 0, 1],
          /* pega o cheio no colete e encaixa, com um tapa embaixo */
          [6, 99, 9, 1, 1, 0, 0, 1], [6.6, 99, 9, 1, 1, 0, 1, 1], [7.8, 134, 4, 1, 1, 0, 1, 1], [8.4, 135, 10, 1, 1, 1, 0, 1], [8.7, 135, 5, 1, 1, 1, 0, 1], [8.9, 135, 9, 1, 1, 1, 0, 1], [9.3, 135, 8, 1, 1, 1, 0, 1],
          /* fecha o ferrolho */
          [10, 122, 27, 1, 1, 1, 0, 1], [10.3, 122, 27, 1, 1, 1, 0, 1], [10.7, 131, 27, 0, 1, 1, 0, 1], [10.9, 131, 15, 0, 0, 1, 0, 1],
          /* guarda o vazio */
          [11.8, 146, 3, 0, 0, 1, 1], [13.2, 99, 9, 0, 0, 1], [13.6, 99, 9, 0, 0, 1], [14.5, 121, 13, 0, 0, 1], [99, 121, 13, 0, 0, 1]];
      if (q > 0) {
        let i = 0;
        while (q >= cam[i + 1][0]) i++;
        const a = cam[i];
        const z = cam[i + 1];
        const k = (q - a[0]) / (z[0] - a[0]);
        mao = [a[1] + (z[1] - a[1]) * k, a[2] + (z[2] - a[2]) * k];
        f = a[3] + (z[3] - a[3]) * k;
        al = Boolean(a[4]);
        pente = Boolean(a[5]);
        leva = Boolean(a[6]);
        noTapete = Boolean(a[7]);
      }
      if (dt >= 0 && dt < 0.17) t.acender(384, 224, 60, 34, 1.1, [1, 0.8, 0.45]);
      deitado(t, 182, 244, seg ? 0 : resp, rec, mao, f, al, pente, leva);
      if (noTapete) peca(t, CONT, (b) => {
        b.poli([[325, 240], [335, 239], [336, 245], [326, 246]], ARMA[2]);
        b.linha(325, 240, 334, 239, ARMA[4]);
      });

      /* estojos no tapete e o que acabou de saltar */
      const feitos = n * 5 + vez + (dt > 3 ? 1 : 0);
      for (let i = 0; i < 5; i++) {
        /* ficam os cinco últimos: o novo ocupa o lugar do mais antigo */
        if (i >= feitos || (dt > 2.4 && dt < 3 && i === vez)) continue;
        const x = 318 + ((i * 11) % 23);
        const y = 245 + (i % 3);
        t.px(x, y, '#f0c65c'), t.px(x + 1, y, '#d19a34'), t.px(x + 2, y, '#8f6420');
      }
      const e = dt - 2.4;
      if (e > 0 && e < 0.62) {
        const x = 312 + e * 26;
        const y = 218 - e * 62 + e * e * 170;
        t.px(x, y, '#ffe08a'), t.px(x + 1, y + (Math.floor(e * 24) % 2), '#d19a34'), t.px(x + 2, y + (Math.floor(e * 24) % 2), '#8f6420');
      }
      /* clarão e poeira do disparo */
      if (dt >= 0 && dt < 0.17) {
        const bx = 372;
        const by = 221;
        t.poli([[bx, by - 1], [bx + 11, by], [bx, by + 2]], '#e8c987');
        t.poli([[bx + 1, by], [bx + 5, by - 4], [bx + 6, by]], '#b98440');
        t.poli([[bx + 1, by], [bx + 5, by + 5], [bx + 6, by + 1]], '#b98440');
      }
      if (dt > 0 && dt < 1.9) {
        for (let i = 0; i < 46; i++) {
          const vx = 14 + ruido(i, 41) * 34;
          const x = 362 + ruido(i, 42) * 12 + vx * Math.sqrt(dt) * 0.8;
          const y = 243 - ruido(i, 43) * 17 * Math.min(1, dt * 1.8) - (i % 4 === 0 ? 10 : 0);
          if (ruido(i, 44) > dt * 0.55) t.brilho(x, y, '#a9a08a', 0.8), t.brilho(x + 1, y, '#8b8370', 0.7);
        }
      }

      const ab = suave(-3, -2.2, dt) - suave(3.6, 4.4, dt);
      if (ab > 0.03) luneta(t, 424, 52, passo, dt, ab, vez, SERIES[n % 3]);
    },
  };
  return cena;
})();
