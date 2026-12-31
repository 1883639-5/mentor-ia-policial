/* Tropa de Choque da Polícia Militar do Paraná: linha de escudos avança, dispersa vândalos com gás e munição de borracha e apaga a barricada. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, noite, tema, ceuDia, vapor, mesinha, sombraNoChao, copo, andando, dobra, misto, suave, gole, falando, respira, F5 } = PX;
  const NOITE = noite(0.42, 0.32, 0.36, 0.45);
  const CONT = '#050607';
  const J = '#08090b';
  const PRETO = ['#0b0c0e', '#15181b', '#22262b', '#31373d', '#4a525a'];
  const E = 0.62;
  const PERIODO = 130;
  const QPS = 24;

  /* ---------- roupa ---------- */
  /** Camuflado urbano da tropa: cinzas e preto. */
  const CAMUFLA = (i, x, y) => {
    const v = ruido((x >> 1) + (y >> 2), y >> 1);
    return (v > 0.74 ? ['#15181b', '#1f2327', '#2a2f34', '#373d43'] : v > 0.4 ? ['#33383d', '#474d53', '#5d646b', '#747c83'] : ['#4a5056', '#646b72', '#828a90', '#9aa1a6'])[Math.min(3, i)];
  };
  const tomDe = (r, i, x, y) => (typeof r === 'function' ? r(i, x, y) : r[Math.min(i, r.length - 1)]);
  const escuro = (r) => (typeof r === 'function' ? (i, x, y) => r(Math.max(0, i - 1), x, y) : r.map((_, i) => r[Math.max(0, i - 1)]));
  const PELES = [['#46301f', '#74513a', '#9a7052', '#b78b69'], ['#573b2b', '#875f47', '#b08263', '#ca9d7d'], ['#2e1f16', '#4d3526', '#6b4c38', '#86644d'], ['#4d3326', '#7a543f', '#a2745a', '#bf9074']];
  const CABELO = ['#0a0807', '#14100e', '#201a16'];
  const COTURNO = ['#0b0c0e', '#15171a', '#22262a', '#363b40'];

  /** Capacete com viseira: abaixada sobre a máscara de gás na ação, erguida no café. */
  const capacete = (k, g, e, o) => {
    if (!o.semMascara) {
      k.poli(g([[1, 0], [7.4, -1], [8.4, 3], [7, 8.6], [2.4, 9.6], [-0.6, 5]]), '#1b1e21');
      k.bola(...g([[6.4, 7.6]])[0], 3 * e, 2.8 * e, ['#0e1012', '#24282c', '#3d4349']);
      k.ret(...g([[4, 0.4]])[0], 3, 2, '#6f8791');
    }
    k.poli(g([[-8.6, 4.4], [-9.8, -2], [-8.4, -8], [-3.6, -12], [3, -12], [7.6, -8.6], [9, -3.6], [1.6, -3.2], [-1.4, 1], [-3, 5.4]]), (i, j) => {
      const [[a, b]] = g([[0, -8]]);
      return j < b ? (i > a ? PRETO[4] : PRETO[3]) : i > a + 1 ? PRETO[3] : PRETO[2];
    });
    if (o.semMascara) k.poli(g([[2, -9], [10, -11], [12.4, -8], [8.6, -4]]), '#8fa3ab');
    else {
      k.linha(...g([[8.8, -4]])[0], ...g([[11, 2]])[0], '#a9bcc3'), k.linha(...g([[11, 2]])[0], ...g([[9.4, 7.4]])[0], '#7d9098');
      k.linha(...g([[2, -3.6]])[0], ...g([[9, -4]])[0], '#59656b');
    }
  };
  const TROPA = PELES.map((pele, i) => ({ policia: true, calca: CAMUFLA, camisa: CAMUFLA, bota: COTURNO, cano: 0.3, pele, cabelo: CABELO, cobertura: capacete, fem: i === 1 }));

  /* vândalos: camisa amarrada no rosto, capuz ou boné */
  const pano = (c) => (k, g) => k.poli(g([[-6.4, 1.4], [2, 1.2], [8.4, 1.4], [6.6, 8.4], [2.4, 10], [-3, 9], [-7, 6]]), (i, j) => c[ruido(i >> 1, j >> 1) > 0.6 ? 2 : 1]);
  const capuz = (c) => (k, g) => k.poli(g([[-9, 7], [-9.8, -3], [-6.6, -10], [0, -12], [5.6, -9.6], [6.8, -5], [2.6, -5], [-0.4, -1], [-0.6, 5], [-3, 9]]), (i, j) => c[ruido(i >> 2, j >> 1) > 0.65 ? 1 : 2]);
  const boneTras = (c) => (k, g) => k.poli(g([[-11.4, -2], [-7.4, -3], [-7.2, -7.4], [-2.6, -10.6], [3.6, -9.8], [6.4, -5], [-2, -3.6], [-7, -1.6]]), c[2]);
  const junta = (...fs) => (k, g, e, o) => fs.forEach((f) => f(k, g, e, o));
  const T = {
    vinho: ['#2c1013', '#43191d', '#5c262a', '#753438'], verde: ['#1b261c', '#29392a', '#3a4f3a', '#4d654c'], claro: ['#6f6d66', '#929087', '#b3b0a5', '#cbc8bc'],
    azul: ['#151d2b', '#212d42', '#30405b', '#435676'], cinza: ['#1c1e21', '#2c2f33', '#3f4348', '#555a60'], ocre: ['#46351a', '#644d28', '#83683a', '#a0834e'],
    caqui: ['#3a3325', '#554b37', '#71654b', '#8b7e61'],
  };
  const TENIS = ['#3a3c3e', '#6b6d6e', '#96989a', '#b9bbbc'];
  const VANDALOS = [
    { calca: T.azul, camisa: T.cinza, pele: PELES[1], cobertura: junta(pano(T.vinho), capuz(T.cinza)) },
    { calca: T.caqui, camisa: T.claro, pele: PELES[3], curta: true, cobertura: junta(pano(T.claro), boneTras(T.vinho)) },
    { calca: T.cinza, camisa: T.vinho, pele: PELES[0], cobertura: junta(pano(T.cinza), capuz(T.vinho)) },
    { calca: T.azul, camisa: T.verde, pele: PELES[2], curta: true, cobertura: pano(T.ocre) },
    { calca: T.cinza, camisa: T.ocre, pele: PELES[1], cobertura: junta(pano(T.azul), capuz(T.ocre)) },
    { calca: T.azul, camisa: T.azul, pele: PELES[3], curta: true, cobertura: junta(pano(T.verde), boneTras(T.cinza)) },
  ].map((r) => ({ bota: TENIS, cabelo: CABELO, cano: 0.08, ...r }));

  /* ---------- armas: (x, y) é o punho; `a` 0 aponta para a frente ---------- */
  const giro = (x, y, a) => (l) => l.map(([u, v]) => [x + (u * Math.cos(a) - v * Math.sin(a)) * E, y + (u * Math.sin(a) + v * Math.cos(a)) * E]);
  function arma(b, tipo, x, y, a) {
    const G = giro(x, y, a);
    peca(b, CONT, (k) => {
      if (tipo === 'calibre12') {
        k.linha(...G([[6, -3]])[0], ...G([[50, -3]])[0], '#4a5056', 2);
        k.poli(G([[-22, -1], [-22, 7], [-7, 3], [1, 5], [3, 1], [12, 0], [12, -5], [-6, -5]]), (i, j) => PRETO[ruido(i, j) > 0.8 ? 3 : 2]);
        k.poli(G([[18, -3], [34, -3], [34, 2], [18, 2]]), '#b06a2c'); /* telha laranja: munição menos letal */
      } else {
        /* lançador de granadas de gás */
        k.poli(G([[4, -6], [36, -6], [36, 1.6], [4, 1.6]]), (i, j) => (j < G([[20, -3]])[0][1] ? '#59616a' : '#343a40'));
        k.poli(G([[-20, -2], [-20, 6], [-6, 2], [1, 5], [4, 0], [4, -5], [-6, -4]]), PRETO[2]);
        k.linha(...G([[14, 2]])[0], ...G([[13, 9]])[0], PRETO[3], 2);
      }
    });
  }

  /* ---------- corpo articulado ---------- */
  /* pose: q quadril [x, altura]; a inclinação do tronco; pes; m mãos (de cá, de lá); c cabeça; b bico do pé; w arma [x, altura, ângulo] */
  const mistura = (p, q, k) => {
    if (k <= 0) return p;
    if (k >= 1) return q;
    const f = (a, b) => (Array.isArray(a) ? a.map((v, i) => f(v, b[i])) : misto(a, b, k));
    return Object.fromEntries(Object.keys(p).map((n) => [n, f(p[n], q[n] ?? p[n])]));
  };
  const quadro = new Tela(210, 200);
  function corpo(t, X, Y, lado, r, p, o = {}) {
    const x = 105;
    const y = 180;
    const e = E;
    const A = (u) => x + u * e;
    const B = (v) => y - v * e;
    quadro.limpar();
    peca(quadro, CONT, (b) => {
      const [hx, hy] = [A(p.q[0]), B(p.q[1])];
      const [sn, cs] = [Math.sin(p.a), Math.cos(p.a)];
      const [sx, sy] = [hx + 45 * e * sn, hy - 45 * e * cs];
      const larg = r.fem ? 0.92 : 1;
      const P = (u, v) => [sx - v * e * sn + u * e * larg * cs, sy + v * e * cs + u * e * larg * sn];
      const perna = ([dx, h], pal, br) => {
        let [ax, ay] = [A(dx), B(h)];
        const d = Math.hypot(ax - hx, ay - hy);
        if (d > 51.6 * e) (ax = hx + ((ax - hx) * 51.6 * e) / d), (ay = hy + ((ay - hy) * 51.6 * e) / d);
        const [jx, jy] = dobra(hx, hy, ax, ay, 27 * e, 25 * e, -1);
        const alto = r.cano;
        const R = (u, v) => [ax + (u * Math.cos(p.b) - v * Math.sin(p.b)) * e, ay + (u * Math.sin(p.b) + v * Math.cos(p.b)) * e];
        peca(b, J, (k) => {
          k.membro(...R(-2, 2.2), 2.7 * e, ...R(7, 2.8), 2.2 * e, br);
          k.membro(misto(ax, jx, alto), misto(ay, jy, alto), 4 * e, ax, ay, 3.5 * e, br);
        });
        peca(b, J, (k) => {
          k.membro(hx, hy, 7.6 * e, jx, jy, 5.8 * e, pal, 0.5);
          k.membro(jx, jy, 5.8 * e, misto(ax, jx, alto), misto(ay, jy, alto), 4.6 * e, pal, 0.6);
        });
        if (r.policia) peca(b, J, (k) => {
          /* caneleira e joelheira */
          k.membro(misto(jx, ax, 0.24) + 1, misto(jy, ay, 0.24), 4.6 * e, misto(jx, ax, 0.84) + 1, misto(jy, ay, 0.84), 3.6 * e, PRETO, 0.4);
          k.bola(jx + 1, jy, 5.6 * e, 5.2 * e, PRETO);
        });
      };
      const braco = (u0, [mu, mv], perto) => {
        const [px, py] = P(u0, 3);
        let [mx, my] = [A(mu), B(mv)];
        const d = Math.hypot(mx - px, my - py);
        if (d > 43.6 * e) (mx = px + ((mx - px) * 43.6 * e) / d), (my = py + ((my - py) * 43.6 * e) / d);
        const [ex, ey] = dobra(px, py, mx, my, 21 * e, 23 * e, 1);
        const pano = perto ? r.camisa : escuro(r.camisa);
        const pele = perto ? r.pele : escuro(r.pele);
        if (perto && o.copo) peca(b, CONT, (k) => copo(k, mx + 1, my - 3));
        if (perto && o.pedra) peca(b, CONT, (k) => projetil(k, mx + 1, my - 2, o.pedra, 0));
        peca(b, J, (k) => {
          k.membro(ex, ey, 4.4 * e, misto(ex, mx, 0.86), misto(ey, my, 0.86), 2.9 * e, r.curta ? pele : pano, 0.3);
          k.bola(mx, my, 3.1 * e, 2.9 * e, r.policia && !o.copo ? PRETO : pele);
        });
        peca(b, J, (k) => {
          k.membro(px, py, 5.7 * e * larg, ex, ey, 4.6 * e, pano, 0.4);
          if (r.policia) {
            k.bola(px, py, 6.2 * e, 5 * e, PRETO), k.bola(ex, ey, 4.4 * e, 4.2 * e, PRETO);
            if (perto) {
              const [i, j] = [misto(px, ex, 0.55), misto(py, ey, 0.55)];
              k.ret(i - 2, j - 1, 4, 3, '#b3b9b2'), k.ret(i - 2, j - 1, 2, 1, '#2f6a45'), k.ret(i, j + 1, 2, 1, '#2f6a45');
            }
          }
        });
      };
      braco(3, p.m[1], false);
      perna(p.pes[1], escuro(r.calca), r.bota);
      perna(p.pes[0], r.calca, r.bota);
      if (o.extintor) peca(b, J, (k) => {
        k.membro(...P(-14, 4), 5.6 * e, ...P(-14, 32), 5.6 * e, ['#4a1512', '#7a221c', '#a13328', '#bb5140']);
        k.ret(P(-14, -4)[0] - 1, P(-14, -4)[1], 3, 3, '#8c9297');
      });
      peca(b, J, (k) => {
        k.poli([P(-5, -5), P(4, -4), P(8.5, 6), P(9.2, 18), P(8, 45), P(-8, 45), P(-8, 33), P(-9.4, 6)], (i, j) => {
          const u = ((i - sx) * cs + (j - sy) * sn) / e;
          return tomDe(r.camisa, u > 5 ? 3 : u < -4 ? 1 : 2, i, j);
        });
        if (r.policia) {
          /* colete com porta-carregadores e o letreiro das costas visto de quina */
          k.poli([P(-6, -2), P(5, -1), P(10, 7), P(10.6, 20), P(9.4, 40), P(-9.4, 40), P(-10.4, 8)], (i, j) => {
            const u = ((i - sx) * cs + (j - sy) * sn) / e;
            return PRETO[u > 6 ? 3 : u < -5 ? 1 : 2];
          });
          k.linha(...P(1, 24), ...P(9, 24), PRETO[4]), k.linha(...P(4, 25), ...P(4, 34), PRETO[1]);
          const [i, j] = P(-9, 13);
          k.ret(i - 1, j - 1, 2, 4, '#b9bfc3');
          k.linha(...P(-8, 44), ...P(8, 44), PRETO[1], 3);
        } else k.linha(...P(-8, 44), ...P(8, 44), tomDe(r.camisa, 0, 0, 0));
      });
      if (r.policia) peca(b, J, (k) => k.poli([[hx - 5 * e, hy - 3 * e], [hx + 2 * e, hy - 3 * e], [hx + 1 * e, hy + 11 * e], [hx - 4 * e, hy + 11 * e]], PRETO[2]));
      const na = p.a * 0.62;
      const [cx, cy] = [sx + (3 * Math.cos(na) + 17 * Math.sin(na)) * e, sy + (3 * Math.sin(na) - 17 * Math.cos(na)) * e];
      const g = (l) => l.map(([u, v]) => [cx + (u * Math.cos(p.c) - v * Math.sin(p.c)) * e, cy + (u * Math.sin(p.c) + v * Math.cos(p.c)) * e]);
      peca(b, J, (k) => {
        k.membro(...g([[-1.5, 6]])[0], 4 * e, ...P(-0.5, -2.6), 4.4 * e, r.pele);
        k.poli(g([[-6, -5], [5, -5], [5.8, -2], [8, 1.8], [6.2, 2.8], [5.8, 4.6], [5, 7], [2.6, 8.2], [-1.6, 6.6], [-5, 2.6]]), (i) => tomDe(r.pele, i > cx + 3 * e ? 3 : i > cx - 2 * e ? 2 : 1, 0, 0));
        k.poli(g([[-6.6, 1], [-7.6, -3], [-5.8, -7.2], [-1, -9.2], [4, -8.6], [6.4, -5.4], [5, -4], [0.6, -4.4], [-1, -1], [-1.4, 1.6], [-4, 4]]), r.cabelo[1]);
        const [[u, v], [q, w]] = g([[3.6, -1], [4.2, 4.8]]);
        k.ret(u, v, 2, 1, '#0d0b0a'), k.ret(q, w, 2, o.fala ? 2 : 1, '#2a1712');
        r.cobertura(k, g, e, o);
      });
      if (o.arma) arma(b, o.arma, A(p.w[0]), B(p.w[1]), p.w[2]);
      braco(-3, p.m[0], true);
    });
    const [dx, dy] = [Math.round(X), Math.round(Y)];
    for (let j = Math.max(0, quadro.y0); j <= quadro.y1; j++) for (let i = Math.max(0, quadro.x0); i <= quadro.x1; i++) {
      const c = quadro.ler(i, j);
      if (c) t.px(dx + (i - x) * lado, dy + j - y, c);
    }
  }

  /* ---------- poses ---------- */
  const PASSADA = 105;
  function correndo(f) {
    const pe = (q) => {
      q = ((q % 1) + 1) % 1;
      if (q < 0.38) return [17 - PASSADA * q, 4.6 + Math.max(0, (q - 0.3) / 0.08) * 3];
      const s = (q - 0.38) / 0.62;
      return [misto(-23, 17, s * s * (3 - 2 * s)), 4.6 + 3 * (1 - s) ** 2 + 27 * Math.sin(Math.PI * s ** 0.8)];
    };
    const sobe = Math.abs(Math.sin(f * 2 * Math.PI + 0.5));
    const g = Math.sin(f * 2 * Math.PI);
    const q = 51 + 3.4 * sobe;
    return { q: [0, q], a: 0.24, pes: [pe(f), pe(f + 0.5)], c: 0.06, b: 0.05, m: [[27 - 5 * g, q + 24 - 2 * g], [27 + 5 * g, q + 24 + 2 * g]], w: [0, 0, 0] };
  }
  const passo = (f) => {
    const p = andando(f);
    return { q: [0, p.quadril], a: 0.05, pes: p.pes, c: 0.03, b: 0, m: [p.perto, p.longe], w: [0, 0, 0] };
  };
  const EM_PE = { q: [0, 55.4], a: 0.03, pes: [[-4, 4.6], [6, 4.6]], m: [[4, 56], [6, 57]], c: 0, b: 0, w: [0, 0, 0] };
  const BASE = { ...EM_PE, q: [-2, 51], a: 0.12, pes: [[-15, 4.6], [13, 4.6]] }; /* pés afastados, joelhos soltos */
  const NO_ESCUDO = { m: [[22, 74], [20, 88]], w: [0, 0, 0] };
  const PORTE = { m: [[9, 70], [25, 84]], w: [9, 72, -0.7] };
  const MIRA = { ...BASE, a: 0.1, m: [[22, 94], [38, 89]], w: [20, 97, 0.26], c: 0.1 };
  const JOELHO = { q: [-5, 29], a: 0.12, pes: [[-29, 6], [19, 4.6]], m: [[24, 73], [40, 69]], c: 0.14, b: 0.25, w: [22, 76, 0.22] };
  const ALTO = { ...BASE, a: -0.02, m: [[18, 84], [30, 101]], w: [16, 87, -0.72], c: -0.12 };
  const ARMA_BRACO = { ...BASE, a: -0.12, m: [[-15, 116], [22, 92]], c: -0.02 };
  const LANCA = { ...BASE, q: [2, 50], a: 0.34, m: [[38, 104], [-4, 70]], c: 0.05 };
  const APANHA = { q: [-8, 36], a: 1.02, pes: [[-13, 4.6], [6, 4.6]], m: [[30, 9], [16, 32]], c: 0.2, b: 0.05, w: [0, 0, 0] };
  const TOSSE = { q: [-3, 52], a: 0.52, pes: [[-10, 4.6], [9, 4.6]], m: [[31, 97], [27, 91]], c: 0.3, b: 0, w: [0, 0, 0] };
  const ENCOLHE = { q: [-4, 45], a: 0.5, pes: [[-13, 4.6], [10, 4.6]], m: [[25, 103], [29, 98]], c: 0.35, b: 0, w: [0, 0, 0] };
  const PROVOCA = { ...EM_PE, a: -0.04, m: [[16, 122], [20, 118]], c: -0.05 };

  /* ---------- percurso: a câmera acompanha a tropa ---------- */
  const RITMO = [[0, 26], [13, 26], [15, 0], [84, 0], [85.5, 13], [86.8, 13], [88.3, 0], [105.5, 0], [107.5, 26], [130, 26]];
  const veloz = (l) => {
    const i = RITMO.findIndex(([a], n) => n && l <= a);
    const [[a, x], [b, y]] = [RITMO[i - 1], RITMO[i]];
    return misto(x, y, suave(a, b, l));
  };
  const ANDOU = [0];
  for (let i = 1; i <= PERIODO * QPS; i++) ANDOU.push(ANDOU[i - 1] + veloz(i / QPS) / QPS);
  const L = ANDOU[PERIODO * QPS];
  const camera = (l) => ANDOU[Math.max(0, Math.min(PERIODO * QPS, Math.round(l * QPS)))];
  const rel = (X, cam) => ((((X - cam + L / 2) % L) + L) % L) - L / 2;
  const PARADA = camera(15);
  const BARRICADA = PARADA + 366; /* posição no mundo: x da tela + câmera */
  const naTela = (X, cam) => 240 + rel(X - 240, cam);

  const entre = (a, b, l, s = 1) => suave(a, a + s, l) - suave(b - s, b, l);

  /* ---------- a rua ---------- */
  const TILE = 960;
  const volta = (x) => ((x % TILE) + TILE) % TILE;
  let ceu, longe, rua, chao, blindado;
  const PROPAGANDA = '#cfccc0';
  function montar() {
    ceu = new Tela(W, H);
    if (tema.dia) ceuDia(ceu, 150, 27);
    else {
      ceu.degrade(0, 150, ['#06080c', '#080b10', '#0b0f15', '#10151c', '#171c23', '#1f242a']);
      for (let i = 0; i < 60; i++) {
        const [x, y] = [ruido(i, 61) * W, ruido(i, 62) * 90];
        if (y < 58 && x > 160 && x < 320) continue;
        ceu.px(x, y, ruido(i, 63) > 0.8 ? '#9aa0a4' : '#3f464e');
      }
    }
    ceu.ret(0, 150, W, H - 150, tema.dia ? '#8f979a' : '#14181d');
    const s = sorteio(58);
    /* prédios ao longe */
    longe = new Tela(TILE, H);
    const acesas = [];
    for (let x = 0; x < TILE; ) {
      const w = Math.min(TILE - x, 26 + Math.floor(s() * 34));
      const topo = 62 + Math.floor(s() * 62);
      const c = [['#87939a', '#78848b'], ['#949a9b', '#848a8c'], ['#7d8a93', '#6e7b84']][Math.floor(s() * 3)];
      longe.ret(x, topo, w, 200 - topo, c[0]), longe.ret(x + w - 4, topo, 4, 200 - topo, c[1]);
      for (let y = topo + 5; y < 190; y += 6) for (let i = x + 3; i < x + w - 6; i += 5) {
        longe.ret(i, y, 3, 3, c[1]);
        if (s() > 0.9) acesas.push([i, y]);
      }
      x += w;
    }
    longe.graduar(NOITE);
    if (!tema.dia) for (const [x, y] of acesas) longe.ret(x, y, 3, 3, s() > 0.4 ? '#7d6a42' : '#5c6a72');
    /* fachadas do centro */
    rua = new Tela(TILE, H);
    const BASE_Y = 200;
    const luzes = [];
    const janela = (x, y, w, h, arco) => {
      rua.ret(x - 1, y - 1, w + 2, h + 2, '#d3cdbd');
      if (arco) rua.elipse(x + w / 2 - 0.5, y, w / 2 + 1, 4, '#d3cdbd'), rua.elipse(x + w / 2 - 0.5, y, w / 2, 3, '#3c484e');
      rua.ret(x, y, w, h, '#3c484e'), rua.ret(x, y, w, 2, '#566469'), rua.ret(x + (w >> 1), y, 1, h, '#c0baab'), rua.ret(x, y + (h >> 1), w, 1, '#c0baab');
      if (s() > 0.78) luzes.push([x, y, w, h]);
    };
    const porta = (x, w, c, txt) => {
      /* porta de aço baixada, com pichação */
      rua.ret(x - 2, 156, w + 4, 44, '#4d5154');
      for (let y = 158; y < BASE_Y; y++) rua.ret(x, y, w, 1, y % 3 === 0 ? '#74797c' : c);
      const cor = ['#3a3f58', '#6b2f2c', '#2d2f31'][Math.floor(s() * 3)];
      let [a, b] = [x + 4, 176 + s() * 8];
      while (a < x + w - 8) {
        const [c1, d1] = [a + 3 + s() * 5, 168 + s() * 20];
        rua.linha(a, b, c1, d1, cor), ([a, b] = [c1, d1]);
      }
      rua.ret(x - 4, 143, w + 8, 12, '#2e4a4c'), rua.ret(x - 4, 154, w + 8, 1, '#1f3335');
      rua.texto(txt, x + w / 2 - rua.largura(txt, F5) / 2, 146, PROPAGANDA, F5);
    };
    const sobrado = (x, w, topo, c, arco, lojas) => {
      for (let y = topo; y < BASE_Y; y++) for (let i = 0; i < w; i++) rua.px(x + i, y, ruido((x + i) >> 1, y >> 1) > 0.86 || ruido((x + i) >> 3, y >> 4) > 0.86 ? c[1] : c[0]);
      rua.ret(x - 1, topo - 4, w + 2, 5, c[2]), rua.ret(x - 1, topo + 1, w + 2, 1, c[1]), rua.ret(x, 137, w, 3, c[2]), rua.ret(x, 140, w, 1, c[1]);
      rua.ret(x + w - 2, topo, 2, BASE_Y - topo, c[1]);
      for (let y = topo + 12; y < 124; y += 28) for (let i = x + 12; i < x + w - 16; i += 24) janela(i, y, 11, 17, arco), rua.ret(i - 3, y + 19, 17, 2, c[2]);
      lojas.forEach(([u, lw, txt]) => porta(x + u, lw, '#8b9093', txt));
    };
    const moderno = (x, w, topo, txt) => {
      rua.ret(x, topo, w, BASE_Y - topo, '#8d8f8c'), rua.ret(x + w - 3, topo, 3, BASE_Y - topo, '#747673');
      for (let y = topo + 6; y < 136; y += 13) {
        rua.ret(x + 4, y, w - 10, 7, '#46545b'), rua.ret(x + 4, y, w - 10, 1, '#61717a');
        for (let i = x + 4; i < x + w - 8; i += 12) rua.ret(i, y, 1, 7, '#9fa19d'), s() > 0.86 && luzes.push([i + 1, y, 11, 7]);
      }
      rua.ret(x, 138, w, 16, '#3a3f43');
      rua.texto(txt, x + w / 2 - rua.largura(txt, F5) / 2, 143, PROPAGANDA, F5);
      for (let i = x + 6; i < x + w - 20; i += 26) {
        /* tapumes nas vitrines */
        for (let u = 0; u < 22; u++) for (let y = 157; y < BASE_Y; y++) rua.px(i + u, y, u === 0 || u === 11 || u === 21 ? '#6a5236' : ruido(u + i, y >> 3) > 0.6 ? '#97794f' : '#8a6d46');
      }
    };
    sobrado(0, 148, 84, ['#b39a68', '#9c8557', '#d0c4a4'], true, [[12, 52, 'PADARIA'], [82, 52, 'SAPATARIA']]);
    moderno(148, 132, 58, 'GALERIA');
    sobrado(280, 124, 92, ['#a0705a', '#89604d', '#cbbba4'], true, [[10, 44, 'LIVRARIA'], [68, 44, 'BAR']]);
    sobrado(404, 160, 76, ['#9aa58f', '#85907b', '#cdcfc0'], false, [[12, 60, 'FARMÁCIA'], [92, 56, 'CALÇADOS']]);
    moderno(564, 120, 66, '');
    sobrado(684, 132, 88, ['#a9a294', '#928b7e', '#d5d0c2'], true, [[10, 48, 'ÓTICA'], [74, 48, 'LANCHES']]);
    moderno(816, 144, 72, 'MERCADO DO CENTRO');
    /* estação-tubo na calçada */
    const ex = 12;
    const tubo = new Tela(140, H);
    peca(tubo, '#23282b', (b) => {
      b.elipse(ex, 173, 9, 22, '#7c8a90'), b.elipse(ex + 84, 173, 9, 22, '#7c8a90');
      b.ret(ex, 151, 84, 45, '#93a3a9');
      for (let y = 151; y < 196; y++) b.ret(ex, y, 84, 1, y < 155 ? '#b9c4c8' : y < 168 ? '#93a3a9' : y < 186 ? '#7b8b92' : '#5b666b');
      for (let i = 0; i <= 84; i += 14) b.ret(ex + i, 150, 2, 46, '#c3c9cb');
      b.ret(ex + 28, 158, 28, 38, '#3f4a4f'), b.ret(ex - 8, 196, 100, 5, '#6c7173');
      b.ret(ex + 20, 142, 44, 9, '#a03a2c'), b.texto('CENTRO', ex + 42 - b.largura('CENTRO') / 2, 144, '#e0dccf');
    });
    rua.colar(tubo, 584, 0);
    /* postes */
    for (const x of [60, 300, 540, 780]) {
      rua.ret(x, 100, 3, 104, '#3d4346'), rua.ret(x + 2, 100, 1, 104, '#5d6568'), rua.ret(x - 2, 198, 7, 6, '#3d4346');
      rua.ret(x - 12, 99, 28, 2, '#3d4346'), rua.ret(x - 14, 98, 9, 4, '#565e61'), rua.ret(x + 9, 98, 9, 4, '#565e61');
    }
    rua.graduar(NOITE);
    if (!tema.dia) {
      for (const [x, y, w, h] of luzes) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) rua.px(x + i, y + j, i === w >> 1 || j === h >> 1 ? '#3d3424' : j < 3 ? '#8a7344' : '#a58a52');
      for (const x of [60, 300, 540, 780]) for (const u of [-14, 9]) rua.ret(x + u, 101, 9, 2, '#eadba6');
    }
    /* calçada em petit-pavé, meio-fio e asfalto */
    chao = new Tela(TILE, H);
    for (let y = 200; y < H; y++) for (let x = 0; x < TILE; x++) {
      if (y < 212) {
        const onda = Math.sin((x / TILE) * 2 * Math.PI * 24) * 2.4 + 206;
        const n = ruido(x >> 1, y);
        chao.px(x, y, Math.abs(y - onda) < 2 ? (n > 0.5 ? '#3f4244' : '#4b4e50') : n > 0.6 ? '#a9a79e' : n > 0.3 ? '#99978e' : '#87857d');
      } else if (y < 215) chao.px(x, y, y === 212 ? '#b5b3aa' : '#75746f');
      else {
        const n = ruido(x, y) * 0.6 + ruido(x >> 3, y >> 2) * 0.4;
        const faixa = y >= 262 && y < 265 && x % 60 < 34;
        chao.px(x, y, faixa && n > 0.2 ? '#a9a48e' : n > 0.7 ? '#5d6062' : n > 0.35 ? '#515456' : '#46494b');
      }
    }
    for (let i = 0; i < 120; i++) {
      /* papéis, cacos e pedras espalhados */
      const [x, y] = [s() * TILE, 204 + s() * 64];
      chao.ret(volta(x), y, 1 + (i % 3), 1, ['#8f8d85', '#b9b6a8', '#6d5f4c'][i % 3]), chao.px(volta(x), y + 1, '#333638');
    }
    chao.graduar(NOITE);
    montarBlindado();
  }

  /* ---------- o blindado: frente para a direita ---------- */
  const BW = 236;
  const RODAS = [46, 86, 196];
  function montarBlindado() {
    blindado = new Tela(BW + 8, 112);
    const N = ['#0f1113', '#181b1e', '#23272b', '#30353a', '#434a50'];
    const casco = [[3, 20], [170, 16], [206, 44], [230, 50], [232, 80], [226, 90], [6, 90], [2, 74]];
    peca(blindado, CONT, (b) => {
      b.poli(casco, (x, y) => (y < 22 ? N[4] : y < 26 ? N[3] : y > 82 ? N[1] : ruido(x >> 2, y >> 2) > 0.86 ? N[3] : N[2]));
      /* faixas cinza da pintura */
      const listra = (x0, w) => {
        for (let y = 24; y < 82; y++) for (let i = 0; i < w; i++) {
          const x = Math.round(x0 + (y - 24) * 0.62) + i;
          if (b.ler(x, y)) b.px(x, y, ruido(x >> 1, y) > 0.8 ? '#6d757b' : '#7f878d');
        }
      };
      listra(14, 9), listra(28, 5), listra(150, 12);
      /* seteiras com vidro */
      for (let i = 0; i < 6; i++) b.ret(40 + i * 17, 30, 13, 8, N[0]), b.ret(42 + i * 17, 32, 9, 4, '#7c8f97'), b.ret(42 + i * 17, 32, 9, 1, '#a5b5bb');
      /* porta e cabine */
      b.ret(140, 28, 1, 56, N[0]), b.ret(118, 42, 1, 42, N[0]), b.ret(118, 42, 22, 1, N[0]), b.ret(135, 60, 3, 2, '#7f878d');
      b.poli([[170, 28], [178, 26], [194, 42], [194, 54], [170, 54]], N[0]), b.poli([[172, 30], [178, 28], [192, 43], [192, 52], [172, 52]], '#5f737c');
      b.linha(174, 48, 186, 38, '#8fa3ab');
      b.linha(174, 17, 206, 44, N[4], 2);
      b.poli([[180, 21], [203, 42], [207, 42], [186, 19]], '#738790');
      b.ret(226, 58, 6, 9, '#d8d3b8'), b.ret(208, 60, 14, 1, N[0]), b.ret(222, 82, 12, 6, N[3]);
      for (let y = 64; y < 80; y += 3) b.ret(209, y, 13, 1, N[0]);
      /* capacete espartano na traseira */
      b.poli([[8, 52], [12, 46], [18, 45], [21, 50], [20, 60], [17, 66], [16, 58], [13, 66], [9, 62]], '#b9bfc3');
      b.ret(14, 53, 5, 2, N[0]), b.poli([[7, 48], [12, 41], [20, 41], [12, 46]], '#8c2f28');
      b.texto('POLÍCIA MILITAR', 56, 48, '#c9ced1', F5);
      b.texto('CHOQUE', 64, 64, '#c9ced1', F5);
    });
    peca(blindado, CONT, (b) => {
      b.ret(20, 14, 120, 3, N[3]);
      for (let x = 24; x < 140; x += 14) b.ret(x, 11, 1, 4, N[4]);
      b.ret(20, 10, 120, 1, N[4]);
      b.ret(144, 8, 22, 6, '#3a1512'), b.ret(166, 8, 0, 6, N[0]);
    });
    /* caixas de roda */
    for (const x of RODAS) for (let y = 70; y < 91; y++) for (let i = -17; i <= 17; i++) if (Math.hypot(i, y - 90) < 17.4) blindado.px(x + i, y, '#0a0b0c');
    blindado.graduar((r, g, b) => (tema.dia ? (255 << 24 | b << 16 | g << 8 | r) >>> 0 : (255 << 24 | Math.round(b * 0.86) << 16 | Math.round(g * 0.8) << 8 | Math.round(r * 0.8)) >>> 0));
  }
  function desenharBlindado(t, x, y, cam, T, ligado) {
    for (let i = -8; i < BW + 6; i++) for (let j = -4; j < 6; j++) t.brilho(x + i, y + j, '#050607', 0.8 * (1 - Math.abs(j) / 6));
    const balanco = ligado ? Math.round(Math.sin(cam * 0.16) * 0.6) : 0;
    t.colar(blindado, x, y - 104 + balanco);
    for (const u of RODAS) peca(t, CONT, (b) => {
      const [cx, cy] = [x + u, y - 14];
      b.elipse(cx, cy, 14, 14, (i, j) => (Math.hypot(i - cx, j - cy) > 8 ? (ruido(i, j) > 0.8 ? '#24282b' : '#181a1c') : '#3a4045'));
      for (let k = 0; k < 6; k++) b.bola(cx + Math.cos(cam / 14 + (k * Math.PI) / 3) * 5, cy + Math.sin(cam / 14 + (k * Math.PI) / 3) * 5, 1.6, 1.6, ['#15181a', '#15181a', '#5d656b']);
      b.ret(cx - 1, cy - 1, 3, 3, '#6c757b');
    });
    /* giroflex vermelho e branco */
    const f = Math.floor(T * 1.6) % 4;
    const gx = x + 144;
    const gy = y - 96 + balanco;
    if (f === 0 || f === 2) {
      const u = f === 0 ? 1 : 12;
      t.ret(gx + u, gy + 1, 9, 4, '#c03a2a'), t.ret(gx + u + 2, gy + 2, 5, 1, '#eaa08a');
      t.halo(gx + u + 4, gy + 2, 34, 22, '#a02a1e', 0.62), t.acender(gx + u, gy + 60, 150, 70, 0.3, [1, 0.1, 0.05]);
    }
    if (!tema.dia) t.halo(x + 232, y - 42, 20, 14, '#e6dcb2', 0.7), t.acender(x + 285, y + 8, 78, 20, 0.8, [1, 0.92, 0.7]);
  }

  /* ---------- escudos ---------- */
  const [EW, EH] = [29, 50];
  function escudo(t, x, y, n, tranco) {
    peca(t, CONT, (b) => {
      const X = Math.round(x) - (tranco ? 1 : 0);
      const Y = Math.round(y);
      b.poli([[X + 1, Y], [X + EW - 2, Y], [X + EW, Y + 2], [X + EW, Y + EH - 3], [X + EW - 3, Y + EH], [X + 2, Y + EH], [X, Y + EH - 2], [X, Y + 2]], (i, j) => {
        const r = ruido((i - X + n * 40) >> 1, (j - Y) >> 1);
        return i - X < 2 ? '#41484e' : i > X + EW - 4 ? '#181b1e' : r > 0.9 ? '#3a4046' : j - Y < 12 ? '#2c3136' : '#24282c';
      });
      b.ret(X + 6, Y + 6, 17, 7, '#0c0e10'), b.ret(X + 7, Y + 7, 15, 5, '#6b7d85'), b.linha(X + 9, Y + 11, X + 14, Y + 7, '#a3b3b9');
      b.texto('CHOQUE', X + 4, Y + 22, '#d5d9db');
      b.ret(X + 3, Y + 32, EW - 6, 1, '#1a1d20');
      for (const [u, v] of [[3, 3], [EW - 4, 3], [3, EH - 5], [EW - 4, EH - 5]]) b.px(X + u, Y + v, '#7a8288');
    });
  }

  /* ---------- fogo, fumaça e gás ---------- */
  const FOGO = ['#fff6cf', '#ffd980', '#f7a63e', '#d9651f', '#8f2f12'];
  function chama(t, x0, x1, y, alt, T, n) {
    for (let x = Math.round(x0); x <= x1; x++) {
      const v = ruido((x + n) >> 1, Math.floor(T * 12)) * 0.5 + ruido((x + n) >> 2, Math.floor(T * 7) + 40) * 0.5;
      const ponta = Math.min(1, (x - x0 + 1) / 4, (x1 - x + 1) / 4);
      const h = alt * (0.35 + v * 0.9) * ponta;
      for (let j = 0; j < h; j++) {
        const p = j / h;
        if (p > 0.72 && bayer(x, y - j) > 0.6) continue;
        t.px(x + Math.round(Math.sin(T * 9 + j * 0.5 + x) * p * 1.4), y - j, FOGO[p < 0.3 ? 0 : p < 0.55 ? 1 : p < 0.76 ? 2 : p < 0.92 ? 3 : 4]);
      }
    }
  }
  function nuvem(t, x, y, r, c, a) {
    if (x < -r * 1.4 || x > W + r * 1.4 || a <= 0.03) return;
    const rx = r * 1.3;
    for (let j = Math.floor(-r); j <= r; j++) for (let i = Math.floor(-rx); i <= rx; i++) {
      const d = (i / rx) ** 2 + (j / r) ** 2;
      if (d < 1) t.brilho(Math.round(x) + i, Math.round(y) + j, c, a * (1 - d));
    }
  }
  /** Fumaça de um ponto que solta nuvens do instante `de` ao `ate`; vai com o vento, para longe da tropa. */
  function fumaca(t, l, de, ate, X, y, cam, c, o) {
    const { cada = 0.6, vida = 9, r0 = 5, cresce = 3.2, sobe = 3.6, vento = 4.5, forca = 0.6 } = o;
    const k0 = Math.max(0, Math.ceil((l - vida - de) / cada));
    for (let k = k0; ; k++) {
      const nasce = de + k * cada;
      if (nasce > l || nasce > ate) break;
      const i = l - nasce;
      const n = ruido(k, Math.round(X) & 255) - 0.5;
      const r = r0 + i * cresce;
      nuvem(t, naTela(X, cam) + i * (vento + n * 5), y - i * sobe - r * 0.4 + (ruido(k, 7) - 0.5) * 12, r * (0.8 + ruido(k, 9) * 0.5), c, forca * Math.min(1, i / 0.5) * (1 - i / vida));
    }
  }

  const apagando = (l) => 1 - suave(94.5, 102, l);
  function barricada(t, l, cam, T, frente) {
    const x = Math.round(naTela(BARRICADA, cam));
    if (x < -90 || x > W + 90) return;
    const f = apagando(l);
    const ch = (h) => NOITE.hex(h);
    if (!frente) {
      if (f > 0.05) t.halo(x, 200, 110, 62, '#d9702c', 0.7 * f), t.acender(x, 232, 150, 40, 1.4 * f, [1.2, 0.72, 0.32]);
      /* caçamba de lixo tombada */
      peca(t, CONT, (b) => {
        b.poli([[x - 6, 196], [x + 40, 192], [x + 46, 218], [x, 224]], (i, j) => ch(j < 200 ? '#5c7a5a' : ruido(i >> 1, j >> 2) > 0.7 ? '#3f5a3f' : '#4a684a'));
        b.poli([[x + 40, 192], [x + 52, 196], [x + 55, 214], [x + 46, 218]], ch('#2f452f'));
        b.elipse(x + 8, 224, 4, 4, ch('#2a2c2e')), b.elipse(x + 40, 220, 4, 4, ch('#2a2c2e'));
      });
      if (f > 0.03) chama(t, x + 2, x + 42, 197, 26 * f, T, 7);
      return;
    }
    /* pneus, tábuas e grade */
    peca(t, CONT, (b) => {
      b.linha(x - 34, 238, x + 4, 214, ch('#6b5236'), 3), b.linha(x - 18, 212, x + 18, 238, ch('#7b6040'), 3);
      for (const [u, y] of [[-32, 236], [-14, 240], [6, 238], [24, 234], [-22, 229], [-2, 230], [16, 228]]) {
        b.elipse(x + u, y, 11, 6, (i, j) => ch(j < y - 3 ? '#54585b' : j < y ? '#3a3e41' : '#25282a')), b.elipse(x + u, y - 2, 5, 2, ch('#141617'));
      }
    });
    if (f > 0.03) chama(t, x - 38, x + 4, 234, 24 * f, T, 31), chama(t, x - 8, x + 30, 232, 30 * f, T, 63);
    else for (let i = 0; i < 40; i++) t.px(x - 34 + ruido(i, 3) * 62, 226 + ruido(i, 4) * 14, i % 3 ? '#c9c9c3' : '#a4a6a3'); /* pó do extintor */
  }

  /* ---------- pedras, garrafas e pedaços de pau ---------- */
  function projetil(k, x, y, tipo, a) {
    if (tipo === 1) k.bola(x, y, 2.2, 2, ['#4b4843', '#77726a', '#9c978c']);
    else {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      k.linha(x - c * 3, y - s * 3, x + c * 2, y + s * 2, tipo === 2 ? '#4f7a58' : '#8a6a42', 2);
      k.px(x + c * 4, y + s * 4, tipo === 2 ? '#86a98b' : '#8a6a42');
    }
  }
  /* quem joga: [quando solta, vândalo, tipo, escudo atingido] */
  const ARREMESSOS = [[16.6, 0, 1, 3], [19.2, 5, 2, 2], [21.4, 1, 1, 3], [23.6, 3, 3, 1], [25.8, 2, 1, 2], [28.4, 0, 2, 3], [30.2, 4, 1, 0], [32.2, 5, 1, 2], [34.6, 1, 2, 3], [37, 3, 1, 1], [39, 2, 3, 3], [41.2, 0, 1, 2], [43.4, 5, 1, 3], [51.4, 2, 1, 3], [56.2, 4, 2, 2], [60.4, 5, 1, 3]];
  const VOO = 0.95;

  /* ---------- a tropa ---------- */
  const LINHA = [[185, 260], [212, 253], [239, 246], [266, 239]];
  const PEITO = LINHA.map(([x, y]) => [x + 8, y - 72]); /* canto do escudo */
  /* ação da retaguarda, em segundos do ciclo */
  const GAS = [[44.6, 34], [50.2, 86], [57.4, 4]]; /* disparo e onde a granada cai, a partir da barricada */
  const QUEDA = 1.5;
  const BOMBA = 66.4;
  const ESTOURO = BOMBA + 1.35;
  const BORRACHA = [[70, 0], [71.3, 1], [72.8, 0], [74.2, 1], [75.8, 0], [77.2, 1]]; /* quem atira */
  const trajeto = (ks, l) => {
    const i = ks.findIndex(([a], n) => n && l <= a);
    const [[a, x0, y0], [b, x1, y1]] = [ks[i - 1], ks[i]];
    const k = (l - a) / (b - a);
    return { x: misto(x0, x1, k), y: misto(y0, y1, k), vai: Math.sign(x1 - x0), v: Math.abs(x1 - x0) / (b - a) };
  };
  const ATIRADOR = [
    [[0, 160, 240], [61.4, 160, 240], [65.2, 304, 232], [79.4, 304, 232], [83.6, 160, 240], [130, 160, 240]],
    [[0, 136, 234], [61.8, 136, 234], [66.6, 276, 227], [79.8, 276, 227], [83.8, 136, 234], [130, 136, 234]],
  ];
  const BOMBEIRO = [[0, 80, 246], [90, 80, 246], [94.2, 286, 236], [103, 286, 236], [106.4, 180, 233], [107.4, 160, 233], [116, 80, 246], [130, 80, 246]];

  /** Anda com a câmera ou por conta própria. */
  function marcha(l, cam, n, extra, x, v) {
    const vv = veloz(l);
    const parado = { ...BASE, q: [-2, 51 + 0.5 * respira(l, n)] };
    const total = Math.max(vv, Math.min(1, v || 0) * 30);
    const p = mistura(parado, passo((cam + x) / (54 * E) + n * 0.37), Math.min(1, total / 14));
    return { ...p, ...extra };
  }
  const recuo = (l, ts) => ts.reduce((s, a) => s + (l > a && l < a + 0.45 ? 1 - (l - a) / 0.45 : 0), 0);

  function pessoasDaTropa(t, l, cam) {
    const fila = [];
    LINHA.forEach(([x, y], n) => fila.push([y, () => {
      const p = marcha(l, cam, n, NO_ESCUDO, 0);
      const bate = ARREMESSOS.some(([a, , , e]) => e === n && l > a + VOO && l < a + VOO + 0.18);
      sombraNoChao(t, x, y, 18);
      corpo(t, x, y, 1, TROPA[n], p);
      const [ex, ey] = PEITO[n];
      escudo(t, ex, ey + Math.round(52 - p.q[1]) * 0.5 + 6, n, bate);
    }]));
    ATIRADOR.forEach((ks, n) => {
      const { x, y, vai, v } = trajeto(ks, l);
      fila.push([y - 0.1, () => {
        const meus = BORRACHA.filter(([, q]) => q === n).map(([a]) => a);
        let p = marcha(l, cam, n + 5, PORTE, x, v);
        const o = { arma: 'calibre12' };
        if (n === 0) {
          /* a bomba de efeito moral sai da mão do primeiro */
          const arma = entre(65.3, 67.6, l, 0.6);
          if (arma > 0) (p = mistura(p, mistura(ARMA_BRACO, LANCA, suave(BOMBA - 0.25, BOMBA + 0.1, l)), arma)), (o.arma = arma > 0.4 ? undefined : o.arma);
          p = mistura(p, { ...JOELHO, a: JOELHO.a - 0.06 * recuo(l, meus) }, entre(67.8, 79.2, l, 0.9));
        } else {
          const r = recuo(l, meus);
          p = mistura(p, { ...MIRA, a: MIRA.a - 0.07 * r, w: [20 - 3 * r, 97, 0.26 - 0.06 * r] }, entre(67, 79.2, l, 0.8));
        }
        sombraNoChao(t, x, y, 16);
        corpo(t, x, y, vai < 0 && v > 5 ? -1 : 1, TROPA[n + 1], p, o);
      }]);
    });
    /* lançador de gás: mira para o alto, por cima da linha */
    fila.push([252, () => {
      const tiros = GAS.map(([a]) => a);
      const r = recuo(l, tiros);
      const k = tiros.reduce((s, a) => Math.max(s, entre(a - 1.8, a + 1.6, l, 0.8)), 0);
      const p = mistura(marcha(l, cam, 8, PORTE, 0), { ...ALTO, a: ALTO.a - 0.07 * r }, k);
      sombraNoChao(t, 118, 252, 16);
      corpo(t, 118, 252, 1, TROPA[3], p, { arma: 'lancador' });
    }]);
    /* comandante: aponta a direção quando dá a ordem */
    fila.push([262, () => {
      const manda = Math.max(entre(41.8, 44.2, l, 0.6), entre(61, 63.4, l, 0.6), entre(83, 85.6, l, 0.6), entre(104.4, 107, l, 0.6));
      const p = mistura(marcha(l, cam, 11, {}, 0), { ...BASE, m: [[37, 104], [5, 62]] }, manda);
      sombraNoChao(t, 152, 262, 16);
      corpo(t, 152, 262, 1, TROPA[0], p);
    }]);
    /* o do extintor fecha a formação e apaga a barricada */
    {
      const { x, y, vai, v } = trajeto(BOMBEIRO, l);
      fila.push([y, () => {
        const usa = entre(94, 103, l, 0.8);
        const p = mistura(marcha(l, cam, 13, {}, x, v), { ...BASE, a: 0.22, m: [[27, 70], [19, 62]], c: 0.16 }, usa);
        sombraNoChao(t, x, y, 16);
        corpo(t, x, y, vai < 0 && v > 5 && l < 107.6 ? -1 : 1, TROPA[2], p, { extintor: true });
        if (l > 94.8 && l < 102.4) {
          peca(t, CONT, (b) => b.linha(x + 16, y - 44, x + 25, y - 38, '#2a2e32', 2));
          for (let i = 0; i < 16; i++) {
            const u = (l * 1.9 + i / 16) % 1;
            nuvem(t, x + 26 + u * 40, y - 38 + u * 24 + Math.sin(l * 2 + i) * 4 * u, 3 + u * 9, tema.dia ? '#eceeea' : '#b9bfc0', 0.85 * (1 - u * 0.7));
          }
        }
      }]);
    }
    return fila;
  }

  /* ---------- os vândalos ---------- */
  /* distância da barricada, linha do chão, quando sente o gás, quando foge */
  const TURBA = [[-16, 256, 53, 65.8], [62, 226, 46.4, 64.4], [22, 250, 58.6, 68.6], [88, 238, 52, 62.6], [44, 243, 59.6, 68.2], [26, 260, 62, 77.4]];
  const FUGA = 74;
  const ALVEJADO = 5; /* leva a borracha na perna e sai mancando */
  function lugarDoVandalo(n, l) {
    const [u, , tosse, foge] = TURBA[n];
    const recua = l > tosse ? Math.min(l, foge) - tosse : 0;
    let X = BARRICADA + u + recua * 3.2;
    if (l > foge) {
      const d = l - foge;
      X += n === ALVEJADO ? d * 30 : d < 0.8 ? (FUGA * d * d) / 1.6 : FUGA * (d - 0.4);
    }
    return X;
  }
  function vandalo(t, n, l, cam) {
    const [, y, tosse, foge] = TURBA[n];
    const X = lugarDoVandalo(n, l);
    const x = X - cam; /* sem dar a volta: quem foge some pela direita */
    if (l > 92 || x > W + 40 || x < -40) return;
    const o = {};
    let lado = -1;
    let p = { ...BASE, q: [-1, 52 + 0.8 * respira(l * 1.5, n)], m: [[12, 66], [14, 74]] };
    /* provoca de braço erguido entre um arremesso e outro */
    const g = (l * 0.21 + n * 0.37) % 1;
    p = mistura(p, { ...PROVOCA, m: [[16, 121 + 4 * Math.sin(l * 3 + n)], [12, 64]] }, l < tosse ? suave(0.05, 0.15, g) - suave(0.3, 0.4, g) : 0);
    const prox = ARREMESSOS.find(([a, v]) => v === n && l > a - 2.7 && l < a + 0.8);
    if (prox) {
      const [a, , tipo] = prox;
      const d = l - a;
      const abaixa = entre(-2.7, -1.1, d, 0.6);
      p = mistura(p, APANHA, abaixa);
      const ergue = entre(-1.1, 0.8, d, 0.5);
      p = mistura(p, mistura(ARMA_BRACO, LANCA, suave(-0.22, 0.06, d)), ergue);
      if (d > -1.9 && d < 0) o.pedra = tipo;
    } else if (l > tosse && l < foge) {
      /* tosse, protege o rosto e recua */
      const s = Math.sin(l * 5 + n * 2) * Math.max(0, Math.sin(l * 1.3 + n));
      const anda = passo(-(l - tosse) * 0.16 + n);
      p = mistura(p, { ...TOSSE, pes: anda.pes, a: TOSSE.a + 0.07 * s, c: TOSSE.c + 0.08 * s }, suave(tosse, tosse + 0.8, l));
    }
    const susto = entre(ESTOURO, ESTOURO + 1.5, l, 0.25);
    if (l < foge + 0.2) p = mistura(p, ENCOLHE, susto);
    if (l >= foge) {
      lado = 1;
      const d = l - foge;
      if (n === ALVEJADO) {
        const f = d * 0.95;
        const manco = passo(f);
        const s = Math.max(0, Math.sin(f * 2 * Math.PI));
        p = mistura(p, { ...manco, q: [0, manco.q[1] - 3 * s], a: 0.3 + 0.08 * s, m: [[10, 40], [22, 84]], c: 0.05 }, suave(0, 0.5, d));
      } else p = mistura(p, correndo((X - BARRICADA) / (PASSADA * E) + n * 0.3), suave(0, 0.5, d));
    }
    sombraNoChao(t, x, y, 14);
    corpo(t, x, y, lado, VANDALOS[n], p, o);
  }

  /* ---------- tudo o que voa ---------- */
  function arremessos(t, l, cam) {
    for (const [a, n, tipo, e] of ARREMESSOS) {
      const d = l - a;
      if (d < 0) continue;
      const x0 = naTela(lugarDoVandalo(n, a), PARADA) - 24;
      const y0 = TURBA[n][1] - 66;
      const x1 = PEITO[e][0] + EW + 1;
      const y1 = PEITO[e][1] + 14 + ((n * 7) % 22);
      const chao = LINHA[e][1] + ((a * 5 + n * 3) % 9);
      let x, y, g;
      if (d < VOO) {
        const k = d / VOO;
        (x = misto(x0, x1, k)), (y = misto(y0, y1, k) - 26 * 4 * k * (1 - k)), (g = d * 11);
      } else {
        const k = Math.min(1, (d - VOO) / 0.5);
        (x = x1 + (5 + ((a * 7 + n * 5) % 19)) * k), (y = misto(y1, chao, k * k) - 7 * 4 * k * (1 - k)), (g = k * 4 + n);
        if (d < VOO + 0.14) for (let i = 0; i < 5; i++) t.px(x1 + 1 + ruido(i, n) * 5, y1 - 4 + ruido(i, n + 9) * 8, '#c9ccc9');
      }
      x -= cam - PARADA;
      if (x > -8) peca(t, CONT, (b) => projetil(b, x, y, tipo, g));
    }
  }
  function granadas(t, l, cam) {
    for (const [a, u] of GAS) {
      const d = l - a;
      const [mx, my] = [150, 183]; /* boca do lançador */
      const alvo = BARRICADA + u;
      if (d > 0 && d < 0.09) t.ret(mx, my - 3, 5, 4, '#ffe2a0'), t.halo(mx + 3, my, 26, 20, '#e0a050', 0.8);
      if (d > 0 && d < 2) for (let i = 0; i < 4; i++) nuvem(t, mx + 4 + d * (8 + i * 4), my - 3 - d * (6 + i * 3), 3 + d * 6, tema.dia ? '#d5d8d6' : '#8d9496', 0.55 * (1 - d / 2));
      if (d > 0 && d < QUEDA) {
        const k = d / QUEDA;
        const em = (q) => [misto(mx, naTela(alvo, cam), q), misto(my, 236, q) - 68 * 4 * q * (1 - q)];
        for (let i = 1; i < 9; i++) if (k - i * 0.03 > 0) nuvem(t, ...em(k - i * 0.03), 1.6 + i * 0.35, tema.dia ? '#e6e8e5' : '#a9b0b1', 0.7 - i * 0.07);
        const [x, y] = em(k);
        t.ret(x - 1, y - 1, 4, 3, '#1c1f22'), t.ret(x, y - 1, 2, 1, '#8c9499');
      } else if (d >= QUEDA) {
        const x = naTela(alvo, cam);
        if (x > -10 && x < W) t.ret(x - 2, 235, 5, 3, '#1c1f22'), t.ret(x - 1, 235, 3, 1, '#8c9499');
      }
    }
    /* bomba de efeito moral */
    const b = l - BOMBA;
    const X = BARRICADA + 58;
    if (b > 0 && l < ESTOURO) {
      const k = b / (ESTOURO - BOMBA);
      const x = misto(330, naTela(X, cam), k);
      const y = misto(166, 238, k) - 34 * 4 * k * (1 - k);
      t.ret(x - 1, y - 1, 3, 4, '#23272b'), t.px(x, y - 2, '#b9651f');
    }
    const s = l - ESTOURO;
    if (s >= 0 && s < 0.5) {
      const x = naTela(X, cam);
      const f = 1 - s / 0.5;
      nuvem(t, x, 230, 10 + s * 40, '#fff1c4', 1.1 * f);
      if (!tema.dia) t.halo(x, 226, 90, 58, '#f0d9a0', 0.75 * f);
      for (let i = 0; i < 26; i++) {
        const a = ruido(i, 81) * Math.PI;
        const r = (18 + ruido(i, 82) * 34) * (s * 2.2);
        t.px(x + Math.cos(a) * r, 234 - Math.sin(a) * r * 0.8, i % 2 ? '#ffd980' : '#f7a63e');
      }
    }
  }
  function borracha(t, l, cam) {
    BORRACHA.forEach(([a, n], i) => {
      const d = l - a;
      if (d < 0 || d > 1.6) return;
      const [mx, my] = n ? [318, 173] : [348, 190]; /* boca do cano */
      if (d < 0.09) t.ret(mx, my - 1, 6, 3, '#ffe9b0'), t.ret(mx + 5, my, 4, 1, '#f7a63e'), t.halo(mx + 3, my, 28, 20, '#e0a050', 0.8);
      if (d < 0.22) {
        /* sempre para baixo, na altura das pernas */
        const k = d / 0.22;
        const alvo = i === 5 ? naTela(lugarDoVandalo(ALVEJADO, a), cam) : W + 20;
        for (let q = 0; q < 3; q++) t.ret(misto(mx, alvo, Math.max(0, k - q * 0.07)), misto(my, 232, Math.max(0, k - q * 0.07)), 2, 1, q ? '#8a8f92' : '#1a1c1e');
      }
      for (let q = 0; q < 4; q++) nuvem(t, mx + 5 + d * (12 + q * 6), my - 1 - d * (4 + q * 2), 2.5 + d * 6, tema.dia ? '#e2e4e1' : '#a0a7a8', 0.7 * (1 - d / 1.6));
      /* cartucho ejetado */
      if (d < 0.7) t.ret(mx - 34 - d * 16, my + 2 - 22 * d + 78 * d * d, 3, 2, '#b06a2c');
    });
  }

  /* ---------- pausa: a rua calma, café ao lado do blindado e escudos encostados ---------- */
  const CALMA = camera(2);
  function descanso(t, q) {
    const fila = [];
    const toma = (x, y, lado, r, i) => fila.push([y, () => {
      const g = gole(q, i);
      sombraNoChao(t, x, y, 15);
      corpo(t, x, y, lado, TROPA[r], { ...EM_PE, q: [0, 55.4 + respira(q, i) * 0.5], m: [[misto(17, 13.6, g), misto(82, 104, g)], [6, 58]] }, { copo: true, semMascara: true, fala: falando(q, i) && Math.floor(q * 6) % 2 === 0 });
      if (g < 0.2) vapor(t, x + 18 * E * lado, y - 91 * E, q);
    }]);
    toma(226, 240, 1, 0, 0), toma(292, 240, -1, 1, 1);
    toma(196, 254, 1, 2, 2), toma(328, 254, -1, 3, 3);
    fila.push([243, () => mesinha(t, 259, 244, q, 31)]);
    fila.push([228, () => {
      for (let i = 0; i < 4; i++) escudo(t, 30 + i * 31, 182 + (i % 2), i, false);
    }]);
    /* capacetes de reserva e lançador sobre a caixa */
    fila.push([246, () => {
      sombraNoChao(t, 380, 246, 20);
      peca(t, CONT, (b) => {
        b.ret(362, 230, 36, 15, '#2c3136'), b.ret(362, 230, 36, 2, '#454c52'), b.ret(376, 236, 8, 3, '#7f878d');
        b.bola(371, 226, 6, 5, PRETO), b.bola(386, 226, 6, 5, PRETO);
      });
    }]);
    fila.sort((a, b) => a[0] - b[0]);
    for (const [, f] of fila) f();
  }

  const cena = {
    nome: 'Choque da PMPR',
    detalhe: 'Polícia Militar do Paraná · Batalhão de Choque dispersa vândalos no centro',
    relogio: { x: 240, y: 9, cor: '#dcd9cd', sombra: '#05070a', rotulo: '#a8a594' },
    foco: [190, 350, 262],
    evento: { nome: 'Ver a dispersão', em: 65, periodo: PERIODO },
    iniciar() {
      montar();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const q = cafe ? Math.floor(s * 12) / 12 : 0;
      const T = Math.floor(tempo * QPS) / QPS + q;
      const v = Math.floor(tempo / PERIODO);
      const l = Math.floor((((tempo % PERIODO) + PERIODO) % PERIODO) * QPS) / QPS;
      const cam = cafe ? CALMA : camera(l) + v * L;
      const c = cafe ? CALMA : camera(l);
      t.d.set(ceu.d);
      t.x0 = t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      t.faixa(longe, cam * 0.3);
      t.faixa(rua, cam);
      t.faixa(chao, cam);
      if (!tema.dia) for (const px of [60, 300, 540, 780]) {
        const x = px - volta(cam);
        for (const u of [x, x + TILE]) if (u > -90 && u < W + 90) t.halo(u + 1, 104, 30, 20, '#d8c78e', 0.6), t.acender(u, 214, 84, 44, 0.75, [1, 0.88, 0.6]);
      }
      if (cafe) {
        desenharBlindado(t, -52, 222, cam, T, false);
        descanso(t, q);
        return;
      }
      const GASC = tema.dia ? '#dfe2dd' : '#8f979a';
      barricada(t, l, c, T, false);
      const f = apagando(l);
      if (l > 5 && f > 0.3) fumaca(t, l, -10, 98, BARRICADA + 14, 186, c, tema.dia ? '#3e4143' : '#17191b', { sobe: 9, vento: 5, forca: 0.6 });
      desenharBlindado(t, -52, 222, c, T, true);
      const fila = pessoasDaTropa(t, l, c);
      TURBA.forEach(([, y], n) => fila.push([y, () => vandalo(t, n, l, c)]));
      fila.push([241, () => barricada(t, l, c, T, true)]);
      fila.push([243, () => {
        /* gás no meio da turba: parte passa atrás, parte na frente das pessoas */
        for (const [a, u] of GAS) if (l > a + QUEDA) fumaca(t, l, a + QUEDA, a + 27, BARRICADA + u, 234, c, GASC, {});
      }]);
      fila.sort((a, b) => a[0] - b[0]);
      for (const [, g] of fila) g();
      for (const [a, u] of GAS) if (l > a + QUEDA) fumaca(t, l, a + QUEDA + 0.3, a + 25, BARRICADA + u + 8, 252, c, GASC, { cada: 1.1, forca: 0.42 });
      if (l > ESTOURO) fumaca(t, l, ESTOURO, ESTOURO + 1.2, BARRICADA + 58, 238, c, GASC, { cada: 0.2, vida: 6, forca: 0.6 });
      arremessos(t, l, c);
      granadas(t, l, c);
      borracha(t, l, c);
    },
  };
  return cena;
})();
