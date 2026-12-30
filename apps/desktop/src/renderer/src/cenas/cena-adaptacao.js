/* Período de adaptação dos cadetes da Polícia Militar do Paraná: a turma corre na mata, de mochila e mosquefal, com dois instrutores. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, mancha, noite, tema, ceuDia, vapor, mesinha, sombraNoChao, copo, andando, dobra, misto, suave, gole, falando, respira } = PX;
  const NOITE = noite(0.42, 0.32, 0.36, 0.45);
  const CONT = '#060708';
  const PRETO = ['#0b0c0e', '#14161a', '#1e2126', '#2b2f35', '#40464d'];
  const E = 0.62;
  const MAIS = 22; /* segundos a mais de flexão, no meio do roteiro */
  const PERIODO = 150 + MAIS;
  /** Tempo do roteiro: para nos 30 s enquanto a flexão continua. */
  const roteiro = (l) => (l < 30 ? l : Math.max(30, l - MAIS));

  /* ---------- roupa ---------- */
  const JEANS = ['#141d2c', '#1f2c40', '#2d3d56', '#3f526f'];
  const BEGE = ['#443a2a', '#5c4f3a', '#75664c', '#8c7b5d', '#a29070'];
  const COTURNO = ['#0b0c0e', '#15171a', '#22262a', '#363b40'];
  /** Rosto pintado de verde e preto por cima da pele. */
  const pintado = (pele, n) => (i, x, y) => {
    const v = ruido(Math.floor(x / 3) + n * 7, Math.floor(y / 3) + n);
    return v > 0.66 ? ['#182014', '#212b1a', '#2b3822', '#36462b'][Math.min(3, i)] : v > 0.3 ? ['#26361f', '#354a2b', '#465f38', '#587546'][Math.min(3, i)] : pele[Math.min(3, i)];
  };
  const tomDe = (r, i, x, y) => (typeof r === 'function' ? r(i, x, y) : r[Math.min(i, r.length - 1)]);
  const escuro = (r) => (typeof r === 'function' ? (i, x, y) => r(Math.max(0, i - 1), x, y) : r.map((_, i) => r[Math.max(0, i - 1)]));
  const bone = (k, g) => {
    k.poli(g([[-7.2, -2.4], [-7.4, -7], [-3, -10.6], [3.4, -10], [6.6, -5.4], [12.4, -3.8], [12.2, -2.4], [5, -3.2]]), (i, j) => (j < g([[0, -7.4]])[0][1] ? PRETO[3] : PRETO[2]));
    const [[a, b]] = g([[4.2, -7.2]]);
    k.ret(a - 1, b - 1, 3, 3, '#c9a13a');
  };
  const chapeu = (k, g) => {
    k.poli(g([[-6.6, -3], [-6.2, -9], [-3, -11.6], [3.4, -11.4], [6, -8.6], [6.4, -3]]), (i) => (i > g([[2, 0]])[0][0] ? PRETO[3] : PRETO[2]));
    k.poli(g([[-12, -1.4], [-7, -4.4], [6.6, -4.4], [12, -1.8], [11.6, -0.6], [6, -2.6], [-6, -2.6], [-11.6, -0.2]]), PRETO[3]);
    k.linha(...g([[2, -2]])[0], ...g([[3.4, 7.6]])[0], PRETO[1]);
  };
  const coque = (k, g, e) => k.bola(...g([[-8, 1.4]])[0], 3.4 * e, 3.2 * e, ['#120c08', '#231610', '#352319']);
  const CADETE = { calca: JEANS, camisa: PRETO, bota: COTURNO, cabelo: ['#0a0807', '#14100e', '#201a16'], cobertura: bone };
  const PELES = [['#46301f', '#74513a', '#9a7052', '#b78b69'], ['#573b2b', '#875f47', '#b08263', '#ca9d7d'], ['#2e1f16', '#4d3526', '#6b4c38', '#86644d'], ['#4d3326', '#7a543f', '#a2745a', '#bf9074']];
  const TURMA = [
    { ...CADETE, pele: pintado(PELES[0], 1), numero: '1207' },
    { ...CADETE, pele: pintado(PELES[1], 2), numero: '1213', fem: true, extra: coque },
    { ...CADETE, pele: pintado(PELES[2], 3), numero: '1222', rolo: true },
    { ...CADETE, pele: pintado(PELES[3], 4), numero: '1230' },
  ];
  const FARDA = { calca: BEGE, camisa: BEGE, bota: COTURNO, cano: 0.4, cinto: true, cobertura: chapeu, bandeira: true, cabelo: CADETE.cabelo };
  const INSTRUTORES = [{ ...FARDA, pele: PELES[1] }, { ...FARDA, pele: PELES[0], barba: true }];

  /* ---------- mosquefal: (x, y) é o punho; `a` 0 aponta para a frente ---------- */
  function mosquefal(b, x, y, a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const G = (l) => l.map(([u, v]) => [x + (u * c - v * s) * E, y + (u * s + v * c) * E]);
    const M = ['#3a2415', '#5a3a22', '#7a5132', '#956742'];
    peca(b, CONT, (k) => {
      k.linha(...G([[30, -1.6]])[0], ...G([[52, -1.6]])[0], '#4a5056', 2);
      k.poli(G([[-27, -1], [-27, 8.6], [-8, 3.4], [2, 3], [39, 1.6], [39, -2.8], [-2, -3], [-9, -1.6]]), (i, j) => M[ruido(i >> 1, j) > 0.72 ? 1 : 2]);
      k.linha(...G([[-26, -0.6]])[0], ...G([[-8, -1.4]])[0], M[3]);
      k.linha(...G([[0, -3.4]])[0], ...G([[39, -2.8]])[0], '#3a3f45');
      k.poli(G([[-4, -5], [7, -5], [7, -2.6], [-4, -2.6]]), '#565d64');
      k.linha(...G([[0, -4]])[0], ...G([[-1.4, 1]])[0], '#7a8289');
      for (const u of [19, 36]) k.linha(...G([[u, -3]])[0], ...G([[u, 2]])[0], '#30353a');
      /* etiqueta branca com o número, na coronha */
      k.poli(G([[-25, 0.4], [-25, 6.4], [-15, 3.8], [-15, -0.2]]), '#cfccc0');
    });
  }

  /* ---------- corpo articulado: a mesma figura corre, deita, rasteja e ajoelha ---------- */
  /* pose: q quadril [x, altura]; a inclinação do tronco; pes; m mãos (de cá, de lá); c cabeça; b bico do pé; w arma [x, altura, ângulo] */
  const mistura = (p, q, k) => {
    if (k <= 0) return p;
    if (k >= 1) return q;
    const f = (a, b) => (Array.isArray(a) ? a.map((v, i) => f(v, b[i])) : misto(a, b, k));
    return Object.fromEntries(Object.keys(p).map((n) => [n, f(p[n], q[n] ?? p[n])]));
  };
  const quadro = new Tela(230, 200);
  function corpo(t, X, Y, lado, r, p, o = {}) {
    const x = 105;
    const y = 180;
    const J = '#090b0d';
    const e = E;
    const A = (u) => x + u * e;
    const B = (v) => y - v * e;
    quadro.limpar();
    peca(quadro, CONT, (b) => {
      const [hx, hy] = [A(p.q[0]), B(p.q[1])];
      const [sn, cs] = [Math.sin(p.a), Math.cos(p.a)];
      const [sx, sy] = [hx + 45 * e * sn, hy - 45 * e * cs];
      const larg = r.fem ? 0.9 : 1;
      /* ponto do tronco: u à frente do peito, v do ombro para o quadril */
      const P = (u, v) => [sx - v * e * sn + u * e * larg * cs, sy + v * e * cs + u * e * larg * sn];
      const perna = ([dx, h], pal, br) => {
        let [ax, ay] = [A(dx), B(h)];
        const d = Math.hypot(ax - hx, ay - hy);
        if (d > 51.6 * e) (ax = hx + ((ax - hx) * 51.6 * e) / d), (ay = hy + ((ay - hy) * 51.6 * e) / d);
        const [jx, jy] = dobra(hx, hy, ax, ay, 27 * e, 25 * e, -1);
        const alto = r.cano || 0.2;
        const R = (u, v) => [ax + (u * Math.cos(p.b) - v * Math.sin(p.b)) * e, ay + (u * Math.sin(p.b) + v * Math.cos(p.b)) * e];
        peca(b, J, (k) => {
          k.membro(...R(-2, 2.2), 2.7 * e, ...R(7, 2.8), 2.2 * e, br);
          k.membro(misto(ax, jx, alto), misto(ay, jy, alto), 4 * e, ax, ay, 3.5 * e, br);
        });
        peca(b, J, (k) => {
          k.membro(hx, hy, 7.6 * e, jx, jy, 5.8 * e, pal, 0.5);
          k.membro(jx, jy, 5.8 * e, misto(ax, jx, alto), misto(ay, jy, alto), 4.6 * e, pal, 0.6);
        });
      };
      const braco = (u0, [mu, mv], perto) => {
        const [px, py] = P(u0, 3);
        let [mx, my] = [A(mu), B(mv)];
        const d = Math.hypot(mx - px, my - py);
        if (d > 43.6 * e) (mx = px + ((mx - px) * 43.6 * e) / d), (my = py + ((my - py) * 43.6 * e) / d);
        const [ex, ey] = dobra(px, py, mx, my, 21 * e, 23 * e, 1);
        const pano = perto ? r.camisa : escuro(r.camisa);
        const mao = r.numero ? PELES[TURMA.indexOf(r) & 3] : r.pele;
        if (perto && o.copo) peca(b, CONT, (k) => copo(k, mx + 1, my - 3));
        peca(b, J, (k) => {
          k.membro(ex, ey, 4.4 * e, misto(ex, mx, 0.86), misto(ey, my, 0.86), 2.9 * e, pano, 0.3);
          k.bola(mx, my, 3.1 * e, 2.9 * e, perto ? mao : escuro(mao));
        });
        peca(b, J, (k) => {
          k.membro(px, py, 5.7 * e * larg, ex, ey, 4.6 * e, pano, 0.4);
          if (perto && r.bandeira) {
            const [i, j] = [misto(px, ex, 0.42), misto(py, ey, 0.42)];
            k.ret(i - 2, j - 1, 4, 4, '#c3c8c1'), k.ret(i - 2, j - 1, 2, 2, '#2f6a45'), k.ret(i, j + 1, 2, 2, '#2f6a45');
          }
        });
      };
      braco(3, p.m[1], false);
      perna(p.pes[1], escuro(r.calca), r.bota);
      perna(p.pes[0], r.calca, r.bota);
      if (r.numero && !o.semMochila) peca(b, J, (k) => {
        /* mochila com a etiqueta do número; um leva o saco de dormir */
        k.poli([P(-6, 0), P(-15, 1), P(-21, 7), P(-22, 27), P(-19, 35), P(-7, 34)], (i, j) => PRETO[ruido(i >> 1, j >> 1) > 0.7 ? 3 : 2]);
        k.poli([P(-20, 14), P(-25, 16), P(-25, 29), P(-20, 31)], PRETO[3]);
        k.linha(...P(-9, 4), ...P(-20, 9), PRETO[4]), k.linha(...P(-8, 22), ...P(-21, 22), PRETO[1]);
        const [i, j] = P(-15, 14);
        k.ret(i - 2, j - 1, 5, 3, '#cfccc0');
        if (r.rolo) k.membro(...P(-9, -4), 4.4 * e, ...P(-20, -1), 4.4 * e, ['#77797a', '#a2a4a3', '#c4c6c2']);
      });
      peca(b, J, (k) => {
        k.poli([P(-5, -5), P(4, -4), P(8.5, 6), P(9.2, 18), P(8, 45), P(-8, 45), P(-8, 33), P(-9.4, 6)], (i, j) => {
          const u = ((i - sx) * cs + (j - sy) * sn) / e;
          return tomDe(r.camisa, u > 5 ? 3 : u < -4 ? 1 : 2, i, j);
        });
        k.linha(...P(-7.6, 43), ...P(7.6, 43), '#17191c', 2);
        if (r.numero) {
          if (!o.semMochila) k.linha(...P(-3, -4), ...P(5.6, 9), PRETO[0], 2), k.linha(...P(5.6, 9), ...P(-6, 26), PRETO[0], 2);
          const [i, j] = P(6.6, 15);
          k.ret(i - 1, j - 1, 3, 2, '#8fb0a2');
        } else {
          k.linha(...P(1, 13), ...P(8, 13), BEGE[1]), k.linha(...P(-7, 12), ...P(-7, 30), BEGE[1]);
          const [i, j] = P(6.6, 11);
          k.ret(i - 1, j, 2, 2, '#2b2f35');
        }
      });
      if (r.cinto) peca(b, J, (k) => {
        k.linha(...P(-8, 44), ...P(8, 44), PRETO[2], 3);
        k.poli([[hx - 5 * e, hy - 2 * e], [hx + 1.4 * e, hy - 2 * e], [hx + 0.6 * e, hy + 11 * e], [hx - 4 * e, hy + 11 * e]], PRETO[2]);
        k.poli([[hx - 7 * e, hy - 8 * e], [hx - 3 * e, hy - 8.6 * e], [hx - 1 * e, hy - 2 * e], [hx - 4.6 * e, hy - 1.6 * e]], PRETO[4]);
      });
      /* cabeça: presa ao ombro, com inclinação própria */
      const na = p.a * 0.62;
      const [cx, cy] = [sx + (3 * Math.cos(na) + 17 * Math.sin(na)) * e, sy + (3 * Math.sin(na) - 17 * Math.cos(na)) * e];
      const g = (l) => l.map(([u, v]) => [cx + (u * Math.cos(p.c) - v * Math.sin(p.c)) * e, cy + (u * Math.sin(p.c) + v * Math.cos(p.c)) * e]);
      peca(b, J, (k) => {
        const [[nx, ny]] = g([[-1.5, 6]]);
        k.membro(nx, ny, (r.fem ? 3.5 : 4) * e, ...P(-0.5, -2.6), 4.4 * e, r.pele);
        if (r.extra) r.extra(k, g, e);
        k.poli(g([[-6, -5], [5, -5], [5.8, -2], [8, 1.8], [6.2, 2.8], [5.8, 4.6], [5, 7], [2.6, 8.2], [-1.6, 6.6], [-5, 2.6]]), (i, j) => tomDe(r.pele, i > cx + 3 * e ? 3 : i > cx - 2 * e ? 2 : 1, i - Math.round(cx) + 40, j - Math.round(cy) + 40));
        k.poli(g([[-6.6, 1], [-7.6, -3], [-5.8, -7.2], [-1, -9.2], [4, -8.6], [6.4, -5.4], [5, -4], [0.6, -4.4], [-1, -1], [-1.4, 1.6], [-4, 4]]), r.cabelo[1]);
        const [[i, j], [u, v], [q, w]] = g([[-1.4, 0.8], [3.6, -1], [4.2, 4.8]]);
        k.ret(i - 1, j - 1, 2, 2, tomDe(r.pele, 1, 40, 40));
        k.ret(u, v, 2, 1, r.numero ? '#d9d4c4' : '#0d0b0a'), k.px(u + 1, v, '#0d0b0a');
        k.ret(q, w, 2, o.fala ? 2 : 1, '#2a1712');
        if (r.barba) k.poli(g([[-1, 3], [2, 5], [5.6, 4.6], [5, 7.2], [2.6, 8.4], [-1.4, 6.8]]), r.cabelo[1]);
        r.cobertura(k, g, e);
      });
      if (r.numero && !o.semArma) mosquefal(b, A(p.w[0]), B(p.w[1]), p.w[2]);
      braco(-3, p.m[0], true);
    });
    const [dx, dy] = [Math.round(X), Math.round(Y)];
    for (let j = Math.max(0, quadro.y0); j <= quadro.y1; j++) for (let i = Math.max(0, quadro.x0); i <= quadro.x1; i++) {
      const c = quadro.ler(i, j);
      if (c && (o.ate === undefined || dy + j - y < o.ate)) t.px(dx + (i - x) * lado, dy + j - y, c);
    }
  }

  /* ---------- poses ---------- */
  const PASSADA = 105;
  function correndo(f, arma) {
    const pe = (q) => {
      q = ((q % 1) + 1) % 1;
      if (q < 0.38) return [17 - (PASSADA * q), 4.6 + Math.max(0, (q - 0.3) / 0.08) * 3];
      const s = (q - 0.38) / 0.62;
      return [misto(-23, 17, s * s * (3 - 2 * s)), 4.6 + 3 * (1 - s) ** 2 + 27 * Math.sin(Math.PI * s ** 0.8)];
    };
    const sobe = Math.abs(Math.sin(f * 2 * Math.PI + 0.5));
    const g = Math.sin(f * 2 * Math.PI);
    const q = 51 + 3.4 * sobe;
    const base = { q: [0, q], a: 0.19, pes: [pe(f), pe(f + 0.5)], c: 0.06, b: 0.05 };
    if (arma) return { ...base, m: [[13 + g, q + 17 + sobe], [29 + g, q + 38 + sobe]], w: [14 + g, q + 18 + sobe, -0.94 + g * 0.05] };
    return { ...base, /* cotovelo em ângulo reto, junto ao corpo: a mão só balança um pouco */
      m: [[27 - 5 * g, q + 24 - 2 * g], [27 + 5 * g, q + 24 + 2 * g]], w: [0, 0, 0] };
  }
  function passo(f, arma) {
    const p = andando(f);
    const base = { q: [0, p.quadril], a: 0.04, pes: p.pes, c: 0.03, b: 0 };
    return arma ? { ...base, m: [[13, 73], [27, 94]], w: [14, 74, -0.96] } : { ...base, m: [p.perto, p.longe], w: [0, 0, 0] };
  }
  const EM_PE = { q: [0, 55.4], a: 0.02, pes: [[-3, 4.6], [5, 4.6]], m: [[13, 73], [27, 94]], c: 0, b: 0, w: [14, 74, -0.96] };
  const AGACHA = { q: [-8, 31], a: 0.86, pes: [[-10, 4.6], [4, 4.6]], m: [[34, 12], [40, 12]], c: 0.3, b: 0.1, w: [44, 7, -0.05] };
  const PRANCHA = [
    { q: [-14, 29], a: 1.33, pes: [[-64, 6], [-62, 6]], m: [[33, 3], [36, 3]], c: 0.5, b: 1.25, w: [62, 4, 0] },
    { q: [-14, 13], a: 1.5, pes: [[-64, 6], [-62, 6]], m: [[33, 3], [36, 3]], c: 0.34, b: 1.25, w: [62, 4, 0] },
  ];
  const rasteja = (f) => {
    const g = Math.sin(f * 2 * Math.PI);
    return { q: [-14, 9 + Math.abs(g)], a: 1.4 + g * 0.03, pes: [[-52 + 11 * g, 5], [-52 - 11 * g, 5]], m: [[46 + 9 * g, 9 + 3 * Math.max(0, g)], [50 - 9 * g, 9 + 3 * Math.max(0, -g)]], c: 0.1, b: 1.2, w: [44, 12, -0.12] };
  };
  const JOELHO = { q: [-5, 29], a: 0.12, pes: [[-29, 6], [19, 4.6]], m: [[25, 78], [44, 78]], c: 0.1, b: 0.25, w: [24, 80, 0] };
  const DEITADO = { q: [-14, 9], a: 1.36, pes: [[-62, 5], [-54, 5]], m: [[50, 20], [66, 20]], c: 0.02, b: 1.25, w: [49, 22, 0] };
  /* sentado no chão, joelhos dobrados e mãos sobre eles */
  const SENTADO = { q: [-10, 8], a: 0.16, pes: [[21, 4.6], [17, 4.6]], m: [[17, 27], [20, 27]], c: 0.06, b: 0, w: [0, 0, 0] };
  const ARMA_ALTA = { m: [[4, 137], [24, 137]], w: [6, 139, -0.03] };
  const DESCANSAR = { ...EM_PE, m: [[15, 66], [3, 57]], w: [18, 27, -1.55] };
  const MAOS_ATRAS = { ...EM_PE, m: [[-8, 57], [-6, 57]], w: [0, 0, 0] };

  /* ---------- percurso: a velocidade da turma ao longo do ciclo; a câmera vai junto ---------- */
  const RITMO = [[0, 78], [12.6, 78], [14.6, 0], [36.4, 0], [38, 78], [44, 78], [46, 36], [60, 36], [61.4, 78], [65.4, 78], [67.2, 0], [69.6, 0], [70.4, 17], [83, 17], [83.8, 0], [86, 0], [87.4, 78], [91, 78], [92.8, 0], [110, 0], [111.6, 78], [117.4, 78], [120, 0], [137, 0], [139, 78], [150, 78]];
  const QPS = 24;
  const veloz = (l) => {
    const i = RITMO.findIndex(([a], n) => n && l <= a);
    const [[a, x], [b, y]] = [RITMO[i - 1], RITMO[i]];
    return misto(x, y, suave(a, b, l));
  };
  const ANDOU = [0];
  for (let i = 1; i <= PERIODO * QPS; i++) ANDOU.push(ANDOU[i - 1] + veloz(roteiro(i / QPS)) / QPS);
  const L = ANDOU[PERIODO * QPS];
  const camera = (l) => ANDOU[Math.max(0, Math.min(PERIODO * QPS, Math.round(l * QPS)))];
  const rel = (X, cam) => ((((X - cam + L / 2) % L) + L) % L) - L / 2;
  /* lugares da volta, na posição do meio da tela */
  const CLAREIRA = camera(25);
  const RIACHO = camera(53 + MAIS);
  const LARG = 76; /* meia largura do riacho */
  const LAMA = camera(77 + MAIS);
  const LETRAS = camera(128 + MAIS);
  const TOCHAS = [...Array(Math.round(L / 172)).keys()].map((i) => (i * L) / Math.round(L / 172)).filter((x) => Math.abs(rel(x, LETRAS)) > 150 && Math.abs(rel(x, RIACHO)) > LARG + 26);

  /* ---------- a mata ---------- */
  let ceu, serra, fundo, meio, chao, frente, cascata;
  const TILE = 960;
  const volta = (x) => ((x % TILE) + TILE) % TILE;
  function montar() {
    ceu = new Tela(W, H);
    if (tema.dia) ceuDia(ceu, 150, 19);
    else {
      ceu.degrade(0, 150, ['#05080b', '#070b0f', '#0a0f14', '#0d141a', '#121a20', '#162026']);
      for (let i = 0; i < 90; i++) {
        const [x, y] = [ruido(i, 51) * W, ruido(i, 52) * 120];
        if (y < 58 && x > 160 && x < 320) continue; /* longe do relógio e do rótulo */
        ceu.px(x, y, ruido(i, 53) > 0.76 ? '#a7adb0' : '#454d56');
      }
    }
    ceu.ret(0, 150, W, H - 150, tema.dia ? '#7d8f78' : '#0d1413');
    const s = sorteio(91);
    /* Serra do Mar ao longe */
    serra = new Tela(TILE, H);
    for (const [y0, a, n, c] of [[92, 15, 3, ['#8fa5a5', '#879d9d']], [112, 10, 5, ['#6f8a80', '#688277']]]) for (let x = 0; x < TILE; x++) {
      const k = (x / TILE) * 2 * Math.PI;
      const y = Math.round(y0 - a * Math.sin(k * n + y0) - a * 0.45 * Math.sin(k * (n * 2 + 1)) - 2 * Math.sin(k * 17));
      for (let j = y; j < 170; j++) serra.px(x, j, c[ruido(x >> 2, j >> 2) > 0.6 ? 0 : 1]);
    }
    serra.graduar(NOITE);
    const copa = (g, x, y, r, tons) => {
      for (const d of [-TILE, 0, TILE]) g.elipse(x + d, y, r * 1.25, r, (i, j) => {
        const v = ruido(volta(i) >> 1, j >> 1) + ((y - j) / r) * 0.34 + (i - x - d) / r * 0.08;
        return v > 0.95 ? tons[3] : v > 0.6 ? tons[2] : v > 0.28 ? tons[1] : tons[0];
      });
    };
    const tronco = (g, x, y0, y1, w, c) => {
      for (let y = y0; y < y1; y++) for (let i = 0; i < w; i++) g.px(volta(x + i + Math.round(Math.sin(y * 0.035 + x) * 1.4)), y, i === 0 ? c[0] : i > w - 2 ? c[2] : ruido(i + x, y >> 2) > 0.7 ? c[0] : c[1]);
    };
    /* parede de mata */
    fundo = new Tela(TILE, H);
    const F = ['#2f4531', '#3c553a', '#4c6845', '#607d52'];
    for (let x = 0; x < TILE; x++) for (let y = 172 - Math.round(5 * Math.sin((x / TILE) * 16 * Math.PI) + 3 * Math.sin((x / TILE) * 44 * Math.PI)); y < 212; y++) fundo.px(x, y, ruido(x >> 1, y >> 1) > 0.6 ? '#2f4531' : '#273b2b');
    for (let i = 0; i < 90; i++) copa(fundo, s() * TILE, 142 + s() * 44, 11 + s() * 13, F);
    for (let i = 0; i < 9; i++) {
      const x = i * 106 + s() * 50;
      const h = 70 + s() * 34;
      tronco(fundo, x, Math.round(176 - h), 180, 3, ['#4b4334', '#5f5542', '#756a53']);
      if (i % 3 === 0) for (const [dy, l] of [[0, 18], [6, 24], [13, 19]]) for (let k = -l; k <= l; k++) {
        const y = 176 - h + dy - Math.round((Math.abs(k) / l) ** 2 * 7);
        for (let q = 0; q < (Math.abs(k) > l * 0.55 ? 5 : 2); q++) fundo.px(volta(x + 1 + k), y + q, F[ruido(k, q + x) > 0.5 ? 2 : 1]);
      }
      else for (let k = 0; k < 6; k++) copa(fundo, x + (s() - 0.5) * 34, 176 - h + s() * 18, 8 + s() * 7, F);
    }
    fundo.graduar(NOITE);
    /* árvores de perto, palmeiras e samambaias na beira da trilha */
    meio = new Tela(TILE, H);
    const M = ['#24371f', '#304828', '#416035', '#567a45'];
    for (let i = 0; i < 8; i++) {
      const x = 40 + i * 120 + s() * 44;
      const topo = 62 + s() * 26;
      if (i % 4 === 2) {
        tronco(meio, x, topo + 14, 206, 4, ['#4f4939', '#6a624e', '#857c65']);
        for (let f = 0; f < 9; f++) {
          const a = -0.3 - f * 0.32;
          for (let k = 0; k < 34; k++) {
            const px = x + 2 + Math.cos(a) * k;
            const py = topo + 14 + Math.sin(a) * k * 0.7 + k * k * 0.019;
            for (let q = 0; q < 5 - k / 9; q++) meio.px(volta(px), Math.round(py + q), M[q < 1 ? 3 : q < 3 ? 2 : 1]);
          }
        }
        continue;
      }
      tronco(meio, x, topo, 208, 7, ['#352c20', '#4b3f2e', '#64563f']);
      for (let k = 0; k < 11; k++) copa(meio, x + 3 + (s() - 0.5) * 66, topo + (s() - 0.5) * 36, 9 + s() * 10, M);
      /* cipó */
      for (let y = topo; y < 170; y++) meio.px(volta(x + 16 + Math.sin(y * 0.06 + i) * 4), y, '#3a4a2b');
    }
    for (let i = 0; i < 70; i++) {
      const x = s() * TILE;
      const y = 207 + s() * 3;
      for (let f = 0; f < 7; f++) {
        const d = (f - 3) / 3;
        const c = 9 + s() * 9;
        for (let k = 0; k < c; k++) {
          const px = x + d * k * 1.1;
          const py = y - k * (1.1 - Math.abs(d) * 0.5) + k * k * 0.03 * Math.abs(d) * 2;
          meio.px(volta(px), Math.round(py), M[f % 2 ? 3 : 2]), meio.px(volta(px), Math.round(py) + 1, M[1]);
        }
      }
    }
    for (let i = 0; i < 40; i++) copa(meio, s() * TILE, 208, 5 + s() * 6, M);
    meio.graduar(NOITE);
    /* trilha de terra, com capim na beira */
    chao = new Tela(TILE, H);
    for (let y = 204; y < H; y++) for (let x = 0; x < TILE; x++) {
      const lin = (f, k) => {
        const u = x / f;
        const n = TILE / f;
        const i = Math.floor(u);
        const p = u - i;
        return misto(ruido(i % n, k), ruido((i + 1) % n, k), p * p * (3 - 2 * p));
      };
      const n = lin(24, y >> 1) * 0.35 + lin(8, y >> 1) * 0.3 + ruido(x, y) * 0.35;
      const beira = 216 + lin(32, 5) * 5;
      if (y < beira) chao.px(x, y, n > 0.62 ? '#6c8248' : n > 0.4 ? '#596e3d' : '#475a33');
      else chao.px(x, y, n > 0.68 ? '#9a7352' : n > 0.46 ? '#866345' : n > 0.3 ? '#75563c' : '#624832');
    }
    for (let i = 0; i < 130; i++) {
      const x = s() * TILE;
      const y = 222 + s() * 46;
      chao.px(x, y, '#4c3826'), chao.px(volta(x + 1), y, i % 3 ? '#a98263' : '#7f8a52');
      if (i % 5 === 0) for (let k = 0; k < 7; k++) chao.px(volta(x + k), y - (k >> 2), '#5a4430');
    }
    for (let i = 0; i < 210; i++) {
      const x = s() * TILE;
      const y = 213 + s() * 7;
      for (let k = 0; k < 6; k++) chao.px(volta(x + (k * (i % 3 - 1)) / 3), y - k, k > 3 ? '#8a9d58' : '#5d7340');
    }
    chao.graduar(NOITE);
    /* folhagem escura rente à câmera */
    frente = new Tela(TILE, H);
    for (let i = 0; i < 22; i++) {
      const x = s() * TILE;
      for (let f = 0; f < 9; f++) {
        const d = (f - 4) / 4;
        const c = 10 + s() * 7;
        for (let k = 0; k < c; k++) for (let q = 0; q < 2; q++) frente.px(volta(x + d * k * 1.3), Math.round(H + 1 - k * (1.1 - Math.abs(d) * 0.55) + q), q ? '#15200f' : '#22321a');
      }
    }
    frente.graduar(NOITE);
    /* cascata que alimenta o riacho */
    cascata = new Tela(120, H);
    for (let i = 0; i < 26; i++) {
      const x = 14 + s() * 92;
      const y = 152 + s() * 58;
      cascata.bola(x, y, 8 + s() * 9, 6 + s() * 6, ['#3d423c', '#565c52', '#727869', '#8d9382']);
      cascata.elipse(x - 1, y - 5, 6, 2.4, (a, b) => (ruido(a, b) > 0.4 ? '#5f7a43' : 0));
    }
    cascata.graduar(NOITE);
  }

  /* ---------- fogo ---------- */
  const FOGO = ['#fff6cf', '#ffd980', '#f7a63e', '#d9651f', '#8f2f12'];
  /** Labareda numa base horizontal de x0 a x1. */
  function chama(t, x0, x1, y, alt, T, n) {
    for (let x = Math.round(x0); x <= x1; x++) {
      const v = ruido((x + n) >> 1, Math.floor(T * 12)) * 0.5 + ruido((x + n) >> 2, Math.floor(T * 7) + 40) * 0.5;
      const ponta = Math.min(1, (x - x0 + 1) / 3, (x1 - x + 1) / 3);
      const h = alt * (0.35 + v * 0.9) * ponta;
      for (let j = 0; j < h; j++) {
        const p = j / h;
        if (p > 0.72 && bayer(x, y - j) > 0.6) continue;
        t.px(x + Math.round(Math.sin(T * 9 + j * 0.5 + x) * p * 1.4), y - j, FOGO[p < 0.3 ? 0 : p < 0.55 ? 1 : p < 0.76 ? 2 : p < 0.92 ? 3 : 4]);
      }
    }
  }
  const LT = [[[0, 0, 7, 58], [0, 0, 34, 7], [0, 51, 34, 7]], [[0, 0, 7, 58], [0, 0, 34, 7], [0, 25, 34, 7], [27, 0, 7, 32]], [[0, 0, 7, 58], [0, 0, 36, 7], [0, 51, 36, 7], [29, 0, 7, 58]]];
  LT[1] = [[0, 0, 7, 58], [0, 0, 33, 7], [0, 24, 27, 7]];
  function letras(t, cam, T) {
    const x = Math.round(240 + rel(LETRAS, cam));
    if (x < -200 || x > W + 200) return;
    const y0 = 104;
    const pos = [x - 70, x - 19, x + 32];
    t.halo(x, y0 + 26, 150, 84, '#e0662a', 0.62);
    t.acender(x, 226, 210, 46, 1.5, [1.2, 0.7, 0.3]);
    for (const [i, l] of LT.entries()) {
      for (const u of [3, 25]) {
        const a = i === 1 && u > 9 ? 30 : 56;
        t.ret(pos[i] + u, y0 + a, 2, 110 - a, '#1c1512'), t.ret(pos[i] + u + 1, y0 + a, 1, 110 - a, '#4a2f1c');
      }
      for (const [a, b, w, h] of l) t.ret(pos[i] + a, y0 + b, w, h, '#2a1a10');
    }
    for (const [i, l] of LT.entries()) for (const [a, b, w, h] of l) {
      const x0 = pos[i] + a;
      if (h > w) {
        /* haste: o fogo lambe a madeira inteira e escapa para o lado */
        for (let j = 0; j < h; j++) {
          const v = ruido(Math.floor((j + T * 34) / 3), i + a) * 5;
          for (let k = -1; k < w + v - 1; k++) {
            const c = ruido(k + 9, Math.floor((j + T * 40) / 2) + i * 9);
            t.px(x0 + k, y0 + b + j, FOGO[k >= w ? (k > w + v - 3 ? 3 : 2) : c > 0.6 ? 0 : c > 0.25 ? 1 : c > 0.1 ? 2 : 3]);
          }
        }
        chama(t, x0 - 1, x0 + w, y0 + b + 2, 15, T, i * 31);
      } else {
        t.ret(x0, y0 + b + 2, w, h - 3, FOGO[1]);
        for (let k = 0; k < w; k++) if (ruido(k, Math.floor(T * 9) + b) > 0.5) t.ret(x0 + k, y0 + b + 2 + Math.floor(ruido(k, b) * 4), 1, 2, FOGO[ruido(k, Math.floor(T * 9)) > 0.75 ? 3 : 0]);
        chama(t, x0, x0 + w - 1, y0 + b + 4, b ? 15 : 22, T, i * 57 + b);
      }
    }
    /* fagulhas e fumaça */
    for (let i = 0; i < 34; i++) {
      const p = (T * (0.22 + ruido(i, 2) * 0.2) + ruido(i, 1)) % 1;
      const fx = x - 74 + ruido(i, 3) * 148 + Math.sin(p * 9 + i) * 5;
      if (ruido(i, 5) > p * 0.7) t.px(fx, y0 + 40 - p * 96, p < 0.5 ? FOGO[1] : FOGO[3]);
    }
    for (let i = 0; i < 12; i++) {
      const p = (T * 0.09 + i / 12) % 1;
      const r = 6 + p * 16;
      const fx = x - 60 + ruido(i, 8) * 120 + p * 20;
      const fy = y0 - 6 - p * 70;
      for (let a = -r; a < r; a++) for (let b = -r * 0.6; b < r * 0.6; b++) t.brilho(Math.round(fx + a), Math.round(fy + b), tema.dia ? '#8f918c' : '#3a2a22', 0.32 * (1 - p) * (1 - Math.hypot(a / r, b / (r * 0.6))));
    }
  }
  function tochas(t, cam, T) {
    for (const [i, X] of TOCHAS.entries()) {
      const x = Math.round(240 + rel(X, cam));
      if (x < -60 || x > W + 60) continue;
      if (!tema.dia) t.halo(x, 172, 44, 40, '#d9772e', 0.7 + 0.12 * Math.sin(T * 11 + i)), t.acender(x, 226, 86, 34, 1.15, [1.15, 0.75, 0.36]);
      t.ret(x - 1, 178, 3, 38, '#3b2a1b'), t.ret(x + 1, 178, 1, 38, '#5b432c');
      t.ret(x - 3, 173, 7, 7, '#2a2019');
      if (tema.dia) chama(t, x - 2, x + 2, 174, 6, T, i * 13);
      else chama(t, x - 3, x + 3, 175, 15, T, i * 13);
    }
  }

  /* ---------- riacho e lama ---------- */
  const margem = (y) => (y - 236) * 0.34;
  function riacho(t, cam, T) {
    const x = 240 + rel(RIACHO, cam);
    if (x < -190 || x > W + 190) return;
    const c = tema.dia ? ['#4c6660', '#5f7c74', '#78958a', '#a9bfb4'] : ['#0e181b', '#152327', '#203338', '#3c565b'];
    t.colar(cascata, x - 74, 0);
    for (let y = 158; y < 214; y++) for (let i = -9; i < 11; i++) {
      const k = i + Math.round(Math.sin(y * 0.2) * 1.5);
      const v = ruido(i + 20, Math.floor((y - T * 46) / 4));
      t.px(x - 14 + k + (y > 184 ? 6 : 0), y, v > 0.7 ? (tema.dia ? '#e4ece8' : '#93a8ad') : v > 0.35 ? (tema.dia ? '#b9ccc8' : '#4c6268') : c[2]);
    }
    for (let y = 210; y < H; y++) {
      const m = margem(y);
      const a = Math.round(x - LARG + m + Math.sin(y * 0.5) * 2);
      const b = Math.round(x + LARG + m + Math.sin(y * 0.4 + 2) * 2);
      for (let i = Math.max(0, a); i < Math.min(W, b); i++) {
        const v = ruido(Math.floor((i - x + T * 9 + Math.sin(y) * 5) / 7), y >> 1) * 0.7 + ruido(i - Math.round(x), y) * 0.3;
        t.px(i, y, i - a < 2 || b - i < 3 ? (tema.dia ? '#5a4631' : '#1a1512') : c[v > 0.84 ? 3 : v > 0.62 ? 2 : v > 0.3 ? 1 : 0]);
      }
    }
    for (const [u, y, r] of [[-60, 222, 6], [52, 218, 7], [66, 256, 8], [-46, 262, 7]]) peca(t, CONT, (b) => b.bola(x + u + margem(y), y, r * 1.5, r, ['#3d423c', '#565c52', '#727869', '#8d9382'].map((h) => NOITE.hex(h))));
  }
  function lama(t, cam) {
    const x = 240 + rel(LAMA, cam);
    if (x < -420 || x > W + 420) return;
    const c = ['#4a3826', '#5a452f', '#6d563c', '#8a7a66'].map((h) => NOITE.hex(h));
    for (let y = 224; y < H; y++) for (let i = Math.max(0, Math.round(x - 330)); i < Math.min(W, x + 330); i++) {
      const u = Math.round(i - x);
      const v = mancha(u / 22 + 40, y / 7) + Math.min(0, (330 - Math.abs(u)) / 60 - 1) * 0.6 - Math.max(0, 230 - y) * 0.04;
      if (v > 0.4) t.px(i, y, v > 0.72 && y % 3 ? c[3] : c[ruido(u >> 2, y) > 0.6 ? 2 : v > 0.56 ? 0 : 1]);
    }
  }

  /* ---------- roteiro ---------- */
  const LUGAR = [[322, 240], [250, 254], [178, 240], [106, 254]];
  const entre = (a, b, l, s = 1) => suave(a, a + s, l) - suave(b - s, b, l);
  const flexao = (l) => (l < 17.4 || l > 55.2 ? 0 : 0.5 - 0.5 * Math.cos(((l - 17.4) / 1.4) * 2 * Math.PI)) /* 27 repetições */;

  /** Marcha: mistura a corrida com o passo conforme a velocidade. */
  function marcha(l, cam, n, arma) {
    const v = veloz(l);
    const corre = correndo(cam / (PASSADA * E) + n * 0.5, arma);
    if (v > 76) return corre;
    const anda = passo(cam / (54 * E) + n * 0.5, arma);
    const parado = arma ? EM_PE : MAOS_ATRAS;
    return v > 36 ? mistura(anda, corre, (v - 36) / 40) : mistura(parado, anda, Math.min(1, v / 26));
  }

  function cadete(t, n, hora, cam, T) {
    const l = roteiro(hora);
    const [x, y] = LUGAR[n];
    const at = n * 0.12; /* cada um reage um tiquinho depois */
    const q = l - at;
    let p = marcha(l, cam, n, true);
    const o = {};
    let dy = 0;
    /* flexão, com o mosquefal no chão à frente */
    const desce = entre(14.8, 36.4, q, 1.2);
    if (desce > 0) {
      const chao = entre(15.8, 35.4, q, 1.3);
      p = mistura(mistura(p, AGACHA, desce), mistura(PRANCHA[0], PRANCHA[1], flexao(hora - at)), chao);
      o.fala = flexao(hora - at) > 0.8;
    }
    /* riacho: água na coxa e a arma acima da cabeça */
    const longe = Math.abs(rel(RIACHO + margem(y), cam) + 240 - x);
    const agua = suave(LARG + 6, LARG - 16, longe);
    const ergue = suave(LARG + 40, LARG + 8, longe) * entre(44.5, 61.5, l, 1);
    if (ergue > 0) p = mistura(p, { ...p, ...ARMA_ALTA }, ergue);
    if (agua > 0) (dy = 16 * agua), (o.ate = y + 1);
    /* rastejo na lama */
    const rst = entre(67, 86, q, 1.2);
    if (rst > 0) p = mistura(mistura(p, AGACHA, rst), rasteja(cam / 19 + n * 0.4), entre(68, 85, q, 1.4));
    /* defesa em círculo: dois ajoelham, dois deitam, cada par para um lado da trilha */
    const mira = entre(92.6, 107.6, q, 1.3);
    if (mira > 0) p = n % 2 ? mistura(mistura(p, AGACHA, mira), DEITADO, entre(93.6, 106.6, q, 1.3)) : mistura(p, JOELHO, mira);
    if (mira > 0.9) p = { ...p, a: p.a + 0.012 * respira(l, n) };
    /* em forma diante das letras em chamas, com o brado da turma */
    const forma = entre(120, 137.4, q, 1.2);
    if (forma > 0) (p = mistura(p, DESCANSAR, forma)), (o.fala = [124.6, 127.6, 130.6].some((a) => l > a && l < a + 1.5 && Math.floor(l * 7) % 3 !== 0));
    if (forma < 0.1 && agua < 0.1 && veloz(l) > 60) o.fala = Math.floor(l / 3.2) % 2 === 0 && Math.floor(l * 5) % 2 === 0; /* canção na corrida */
    if (agua < 0.4) sombraNoChao(t, x - (desce + rst > 1 ? 8 : 0), y, desce + rst + (n % 2 ? mira : 0) > 0.8 ? 36 : 15);
    corpo(t, x, y + dy, n > 1 && q > 93.4 && q < 106.8 ? -1 : 1, TURMA[n], p, o);
    if (agua > 0.3) for (let i = -13; i < 14; i++) if (ruido((i + Math.floor(T * 9)) >> 1, n) > 0.35) t.px(x + i, y + 1 + (Math.abs(i) > 9 ? 1 : 0), tema.dia ? '#dfe8e2' : '#8199a0');
  }

  /** Instrutores: um puxa a turma, o outro fecha; nas paradas, andam por trás da fila. */
  const PONTOS = [
    [[0, 412], [14, 412], [17, 408], [20, 360], [25, 360], [28.6, 288], [36, 288], [39.6, 360], [46, 360], [49.6, 288], [54, 288], [58, 400], [60, 412], [114.4, 412], [117.8, 296], [127.8, 296], [131.8, 412], [142, 412], [144, 398], [159, 398], [160.6, 412], [172, 412]],
    [[0, 40], [14.6, 40], [18, 60], [21, 142], [26, 142], [30, 214], [36, 214], [40, 142], [47, 142], [51, 214], [55, 214], [59.6, 40], [91, 40], [114.2, 40], [118.2, 204], [127.6, 204], [132.6, 40], [142, 40], [144.4, 56], [159, 56], [160.6, 40], [172, 40]],
  ];
  function instrutor(t, n, hora, cam, T) {
    const l = roteiro(hora);
    const ks = PONTOS[n];
    const i = ks.findIndex(([a], k) => k && hora <= a);
    const [[a, x0], [b, x1]] = [ks[i - 1], ks[i]];
    const x = misto(x0, x1, (hora - a) / (b - a));
    const anda = Math.abs(x1 - x0) > 6 && veloz(l) < 30;
    let y = n ? 229 : 228;
    let p = marcha(l, cam, n + 0.3, false);
    let lado = 1;
    if (anda) {
      lado = x1 < x0 ? -1 : 1;
      p = passo(Math.abs(x - x0) / (54 * E), false);
    } else if (veloz(l) < 8 || (l > 69 && l < 84)) lado = n ? 1 : -1;
    if (!anda && l > 95 && l < 106) lado = n ? -1 : 1; /* atrás de quem mira, nunca na frente do cano */
    const o = {};
    const parado = veloz(l) < 4 && !anda;
    if (parado) o.fala = (n ? hora % 5 < 1.6 : (hora + 2.5) % 5 < 1.6) && Math.floor(hora * 6) % 2 === 0;
    /* na lama, acompanham andando de lado a lado */
    if (l > 69.6 && l < 83.8) (lado = 1), (p = passo(cam / (54 * E * 0.55), false)), (o.fala = Math.floor(l * 5) % 3 === 0 && (l + n * 3) % 6 < 2);
    /* inclina-se para cobrar a flexão e, depois, para corrigir a mira */
    const corrige = n ? entre(41.4, 45.8, hora, 0.9) + entre(101.6, 105, l, 0.9) : entre(30, 34.8, hora, 0.9) + entre(97, 101.4, l, 0.9);
    if (corrige > 0) p = mistura(p, { ...MAOS_ATRAS, q: [0, 50], a: 0.5, m: [[34, 74], [6, 56]], c: 0.2 }, corrige);
    const longe = Math.abs(rel(RIACHO + margem(y), cam) + 240 - x);
    const agua = suave(LARG + 6, LARG - 16, longe);
    if (agua > 0) o.ate = y + 1;
    else sombraNoChao(t, x, y, 14);
    corpo(t, x, y + 16 * agua, lado, INSTRUTORES[n], p, o);
    if (agua > 0.3) for (let k = -12; k < 13; k++) if (ruido((k + Math.floor(T * 9)) >> 1, n + 6) > 0.35) t.px(x + k, y + 1, tema.dia ? '#dfe8e2' : '#8199a0');
  }

  /** Pausa na clareira: só os instrutores tomam café, a turma descansa sentada; mochilas no chão, armas em sarilho e fogueira. */
  function descanso(t, q) {
    const fila = [];
    const dose = (x, y, lado, r, i) => fila.push([y, () => {
      const g = gole(q, i);
      sombraNoChao(t, x, y, 15);
      corpo(t, x, y, lado, r, { ...EM_PE, q: [0, 55.4 + respira(q, i) * 0.5], m: [[misto(17, 13.6, g), misto(82, 104, g)], [6, 58]] }, { copo: true, semMochila: true, semArma: true, fala: falando(q, i) && Math.floor(q * 6) % 2 === 0 });
      if (g < 0.2) vapor(t, x + 18 * E * lado, y - 91 * E, q);
    }]);
    const senta = (x, y, lado, r, i) => fila.push([y, () => {
      sombraNoChao(t, x, y, 20);
      const sobe = respira(q, i) * 0.012;
      corpo(t, x, y, lado, r, { ...SENTADO, a: SENTADO.a + sobe, c: SENTADO.c + 0.05 * Math.sin(q * 0.5 + i * 2) }, { semMochila: true, semArma: true, fala: falando(q, i) && Math.floor(q * 6) % 2 === 0 });
    }]);
    dose(236, 240, 1, INSTRUTORES[0], 0);
    dose(300, 240, -1, INSTRUTORES[1], 1);
    fila.push([243, () => mesinha(t, 268, 243, q, 31)]);
    senta(204, 257, 1, TURMA[0], 2);
    senta(164, 251, 1, TURMA[1], 3);
    senta(332, 257, -1, TURMA[2], 1);
    senta(372, 251, -1, TURMA[3], 0);
    fila.push([230, () => {
      for (const [i, x] of [92, 116, 398, 422].entries()) {
        const y = 232 + (i % 2) * 4;
        sombraNoChao(t, x, y, 13);
        peca(t, CONT, (b) => {
          b.poli([[x - 9, y], [x - 10, y - 15], [x - 5, y - 22], [x + 6, y - 22], [x + 10, y - 14], [x + 9, y]], (a, c) => PRETO[ruido(a >> 1, c >> 1) > 0.7 ? 3 : 2]);
          b.ret(x - 6, y - 10, 12, 8, PRETO[3]), b.ret(x - 6, y - 10, 12, 1, PRETO[4]), b.ret(x - 3, y - 17, 7, 3, '#cfccc0');
          if (i === 2) b.membro(x - 8, y - 24, 3, x + 8, y - 24, 3, ['#77797a', '#a2a4a3', '#c4c6c2']);
        });
      }
      /* sarilho de mosquefais */
      for (const [x, a] of [[42, -1.24], [70, -1.9], [56, -1.55]]) mosquefal(t, x, 216, a);
    }]);
    fila.sort((a, b) => a[0] - b[0]);
    for (const [, f] of fila) f();
  }

  const cena = {
    nome: 'Adaptação dos cadetes',
    detalhe: 'Polícia Militar do Paraná · cadetes na mata, no período de adaptação',
    relogio: { x: 240, y: 9, cor: '#dcd9cd', sombra: '#05070a', rotulo: '#a8a594' },
    foco: [150, 340, 268],
    evento: { nome: 'Ver as letras em chamas', em: 124 + MAIS, periodo: PERIODO },
    iniciar() {
      montar();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const q = cafe ? Math.floor(s * 12) / 12 : 0;
      const T = Math.floor(tempo * QPS) / QPS + q;
      const v = Math.floor(tempo / PERIODO);
      const l = Math.floor((((tempo % PERIODO) + PERIODO) % PERIODO) * QPS) / QPS;
      const cam = cafe ? CLAREIRA : camera(l) + v * L;
      t.d.set(ceu.d);
      t.x0 = t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      t.faixa(serra, cam * 0.05);
      t.faixa(fundo, cam * 0.28);
      t.faixa(meio, cam * 0.62);
      t.faixa(chao, cam);
      lama(t, cam);
      riacho(t, cam, T);
      tochas(t, cam, T);
      letras(t, cam, T);
      if (cafe) descanso(t, q);
      else {
        for (const n of [1, 0]) instrutor(t, n, l, cam, T);
        for (const n of [0, 2, 1, 3]) cadete(t, n, l, cam, T);
      }
      t.faixa(frente, cam * 1.3);
    },
  };
  return cena;
})();
