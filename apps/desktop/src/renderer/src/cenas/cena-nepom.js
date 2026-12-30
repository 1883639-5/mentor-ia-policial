/* Equipe do NEPOM da Polícia Federal patrulhando o Rio Paraná, em Foz do Iguaçu: passa sob a Ponte da Amizade e pela Ponte da Integração. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, noite, tema, ceuDia, vapor, copo, pessoa, misto, suave, gole, falando, respira, F5 } = PX;
  const NOITE = noite(0.42, 0.32, 0.37, 0.48);
  const CONT = '#050607';
  const CASCO = ['#0c0e10', '#15181b', '#1f2327', '#2c3136', '#40474d', '#5b646b'];
  /* mundo: X ao longo do rio, altura sobre a água e escala s = 1 na linha do barco */
  const L = 6000;
  const VEL = 50;
  const PERIODO = L / VEL;
  const HOR = 128;
  const OLHO = 104;
  const AMIZADE = 1750;
  const RODA = 3960;
  const TORRES = [[4560, 0.25], [5300, 0.2]];
  const py = (alt, s) => HOR + (OLHO - alt) * s;
  const rel = (X, cam) => ((((X - cam + L / 2) % L) + L) % L) - L / 2;

  /* ---------- farda ---------- */
  const TONS = [['#29251c', '#3b3527', '#50482f'], ['#443d2b', '#5c5339', '#756a4a'], ['#5f563d', '#7b7050', '#958864'], ['#7a6f50', '#958862', '#ada07a'], ['#8f8361', '#a99b74', '#c0b28b']];
  const camuflado = (i, x, y) => {
    const n = ruido(Math.round(x / 3), Math.round(y / 3)) * 0.6 + ruido(Math.round(x / 5) + 40, Math.round(y / 4)) * 0.4;
    return TONS[Math.min(4, Math.max(0, i))][n > 0.62 ? 0 : n > 0.36 ? 1 : 2];
  };
  const COLETE = ['#38321f', '#4d452d', '#635a3d', '#7a7050', '#918663'];
  const capacete = (k, g, e, o) => {
    if (o.descanso) {
      /* sem o capacete: boné da equipe */
      k.poli(g([[-7, -3], [-6.6, -8], [-1, -10.4], [5, -9], [6.4, -5.4], [11.4, -4], [11.2, -2.8], [5, -3.6]]), '#24282b');
      return;
    }
    k.poli(g([[-8, 2.4], [-8.6, -4], [-6, -9.4], [0, -11.8], [5.4, -9.8], [7.4, -5], [7, -3.4], [2, -3.6], [0.4, 1.4], [-3, 3.4]]), (i, j) => (j < g([[0, -8]])[0][1] ? '#8a7f5d' : i > g([[3, 0]])[0][0] ? '#7a7050' : '#5d5439'));
    const [[a, b], [c, d]] = g([[-3, -0.4], [6, -7]]);
    k.bola(a, b, 2.8 * e, 3.2 * e, ['#15181a', '#262b2e', '#3b4246']);
    k.ret(c, d, 2, 2, '#1a1d1f');
    const [[f, h]] = g([[-7.6, 0]]);
    k.linha(f, h, ...g([[2, 7]])[0], '#2a2718');
  };
  const FARDA = {
    calca: camuflado, camisa: camuflado, colete: COLETE, bota: ['#2f2718', '#473b26', '#5f5135', '#7a6a48'], luva: ['#1b1e1c', '#2c312e', '#3f4641'], pele: ['#3f2a1e', '#694936', '#8e654b', '#aa8061'],
    cabelo: ['#0d0a08', '#1a1410', '#2a201a'], cinto: '#3a331f', coldre: true, cabeca: capacete,
    manga: (k, x, y) => (k.ret(x - 2, y - 1, 4, 3, '#357a4e'), k.ret(x - 1, y, 2, 1, '#d5b545')),
  };
  const GENTE = [FARDA, { ...FARDA, pele: ['#2c1d14', '#4a3224', '#684936', '#83604a'] }, { ...FARDA, pele: ['#523829', '#80594a', '#a87c62', '#c2977a'], barba: true, cabelo: ['#1a120c', '#33241a', '#4a3627'] }];

  function fuzil(b, x, y, e, ang) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const G = (l) => l.map(([u, v]) => [x + (u * c - v * s) * e, y + (u * s + v * c) * e]);
    peca(b, CONT, (k) => {
      k.poli(G([[-19, -5], [-7, -5], [-7, -1], [-12, -0.6], [-19, 4]]), '#1b1e21');
      k.poli(G([[-8, -6], [9, -6], [9, -1.4], [-8, -1]]), '#2b3034');
      k.poli(G([[9, -5.6], [22, -5.2], [22, -2], [9, -1.8]]), '#1f2326');
      k.linha(...G([[22, -4]])[0], ...G([[33, -4]])[0], '#3a4045', 2);
      k.poli(G([[2, -1], [6, -1], [8, 8], [4, 8.6]]), '#23272a');
      k.poli(G([[-3, -9.4], [5, -9.4], [5, -6], [-3, -6]]), '#14171a');
      k.linha(...G([[-8, -6]])[0], ...G([[20, -5.6]])[0], '#50585e');
    });
  }

  /* ---------- fundo que rola ---------- */
  let ceu, longe, margem, agua, K;
  function montar() {
    const n = (h) => NOITE.hex(h);
    K = { concreto: n('#c3c2b8'), sombra: n('#8d8d85'), escuro: n('#5d605d'), cabo: n('#d2b54c'), ferro: n('#e4e7e6'), ferro2: n('#a9b2b5'), mata: [n('#2c4329'), n('#3e5a37'), n('#567346')] };
    ceu = new Tela(W, H);
    if (tema.dia) ceuDia(ceu, HOR + 14, 71);
    else {
      ceu.degrade(0, HOR + 14, ['#05070b', '#070a10', '#0a0e15', '#0e131c', '#141a23', '#1b222b']);
      for (let i = 0; i < 100; i++) ceu.px(ruido(i, 11) * W, ruido(i, 12) * 108, ruido(i, 13) > 0.78 ? '#aab0b2' : '#454e57');
      ceu.elipse(404, 34, 8, 8, '#cfcdbd');
      ceu.elipse(407, 32, 7, 7, '#0a0e15');
    }
    ceu.ret(0, HOR + 14, W, H - HOR - 14, tema.dia ? '#8f948b' : '#10161c');
    /* margem distante, para onde o rio abre */
    longe = new Tela(480, H);
    const onda = (x, w, f) => Math.sin((x / w) * 2 * Math.PI * f);
    for (let x = 0; x < 480; x++) {
      const y0 = Math.round(133 - 3 * onda(x, 480, 2) - 2 * onda(x + 40, 480, 5));
      for (let y = y0; y < 142; y++) longe.px(x, y, y < y0 + 2 ? '#7f9682' : ruido(x >> 1, y >> 1) > 0.6 ? '#73897a' : '#6a8072');
    }
    longe.graduar(NOITE);
    /* margem de perto: mata, com os prédios das duas cidades junto da Ponte da Amizade */
    const M = L * 0.2;
    margem = new Tela(M, H);
    const s = sorteio(77);
    const aberto = (x) => x > 872 && x < 1072;
    const pred = new Tela(M, H);
    for (let i = 0; i < 34; i++) {
      const x = 180 + s() * 330;
      const w = 6 + s() * 10;
      const h = 14 + s() * 26;
      if (Math.abs(x - 350) < 16) continue;
      pred.ret(x, 140 - h, w, h, ['#a9aca6', '#979a96', '#b5b0a2'][i % 3]);
      pred.ret(x + w - 3, 140 - h, 3, h, '#81857f');
      for (let a = 142 - h; a < 134; a += 4) for (let b = 1; b < w - 3; b += 3) pred.ret(x + b, a, 1, 2, '#59626a');
    }
    margem.colar(pred, 0, 0);
    for (let i = 0; i < 620; i++) {
      const x = s() * M;
      const perto = Math.min(Math.abs(x - 872), Math.abs(x - 1072));
      if (aberto(x)) continue;
      const alto = Math.min(1, 0.35 + perto / 60);
      const r = (3 + s() * 6) * alto;
      const y = 145 - s() * 11 * alto;
      for (const d of [0, -M, M]) margem.elipse(x + d, y, r * 1.35, r, (a, b) => {
        const v = ruido((a + M) % M >> 1, b >> 1) + ((y - b) / r) * 0.32;
        return v > 0.9 ? '#6d8a57' : v > 0.45 ? '#4e6c44' : '#385234';
      });
    }
    for (let x = 0; x < M; x++) if (!aberto(x)) {
      margem.ret(x, 145, 1, 3, '#33472e');
      margem.px(x, 148, ruido(x >> 2, 3) > 0.35 ? '#8d6a4c' : '#5c4c38');
    }
    margem.graduar(NOITE);
    if (!tema.dia) {
      for (let y = 90; y < 138; y++) for (let x = 0; x < M; x++) if (pred.ler(x, y) && y % 4 === 0 && ruido(x, y) > 0.8) margem.px(x, y, ruido(y, x) > 0.4 ? '#c9a45c' : '#a9b3b0');
      for (let i = 0; i < 60; i++) margem.px(s() * 860, 136 + s() * 10, i % 3 ? '#b48a4a' : '#c4c6bc');
    }
    /* água barrenta do Paraná; cada linha rola na sua velocidade */
    agua = new Tela(960, H);
    const tons = tema.dia ? ['#5e6158', '#6d6f63', '#7c7d6f', '#8f9082', '#a8aa9c'] : ['#0a0e13', '#0e141a', '#131a21', '#1a232b', '#26313a'];
    for (let y = 140; y < H; y++) {
      const z = 1 + (y - 140) / 22;
      for (let x = 0; x < 960; x++) {
        const lin = (f, k) => {
          const u = x / (f * z);
          const n0 = Math.max(1, Math.round(960 / (f * z)));
          const i = Math.floor(u);
          const p = u - i;
          return misto(ruido(i % n0, k), ruido((i + 1) % n0, k), p * p * (3 - 2 * p));
        };
        const v = lin(9, y) * 0.5 + lin(17, (y / (0.7 + z * 0.35)) | 0) * 0.5 + (bayer(x, y) - 0.5) * 0.1;
        agua.px(x, y, tons[v > 0.78 ? 4 : v > 0.62 ? 3 : v > 0.42 ? 2 : v > 0.24 ? 1 : 0]);
      }
    }
  }

  function rio(t, cam, T, y0) {
    for (let y = y0; y < H; y++) {
      const s = (y - HOR) / OLHO;
      const r = (((Math.floor(cam * s * 1.5 + T * 5 * s + Math.sin(T * 1.3 + y * 0.6) * 1.6) % 960) + 960) % 960);
      const i = y * 960;
      const n = Math.min(W, 960 - r);
      t.d.set(agua.d.subarray(i + r, i + r + n), y * W);
      if (n < W) t.d.set(agua.d.subarray(i, i + W - n), y * W + n);
    }
  }
  /** Luz refletida na água: risco vertical que treme. */
  function reflexo(t, x, y, h, c, f, T) {
    if (tema.dia) return;
    for (let j = 0; j < h; j++) {
      const d = Math.round(Math.sin(j * 0.9 + T * 2.6 + x) * (1 + j * 0.05));
      if ((j + Math.floor(T * 3)) % 4 !== 3) for (let i = -1; i < 2; i++) t.brilho(x + d + i, y + j, c, f * (1 - j / h) * (i ? 0.5 : 1));
    }
  }

  /* ---------- Ponte da Amizade: o arco de concreto cruza por cima do barco ---------- */
  function amizade(t, cam, T) {
    const X = rel(AMIZADE, cam);
    if (Math.abs(X) > 1700) return null;
    const P = (dx, alt, z) => [240 + (X + dx) / z, py(alt, 1 / z)];
    const arco = (z) => 385 * (1 - ((z - 1) / 4.1) ** 2);
    const TAB = 420;
    const cam2 = X > 0 ? -48 : 48; /* a face virada para nós */
    for (let i = 24; i > 0; i--) {
      /* do fundo para perto */
      const z1 = 0.42 + (4.6 * i) / 24;
      const z0 = 0.42 + (4.6 * (i - 1)) / 24;
      for (const dx of [-cam2 * 0.7, cam2 * 0.7]) {
        t.poli([P(dx, arco(z1), z1), P(dx, arco(z0), z0), P(dx, arco(z0) - 26, z0), P(dx, arco(z1) - 26, z1)], dx === cam2 * 0.7 ? K.concreto : K.escuro);
        if (i % 2 === 0) {
          const [a, b] = P(dx, TAB, z1);
          t.ret(a, b, Math.max(1, Math.round(9 / z1)), Math.max(0, Math.round(P(dx, arco(z1), z1)[1] - b)), dx === cam2 * 0.7 ? K.sombra : K.escuro);
        }
      }
      /* fundo do tabuleiro e a viga lateral */
      t.poli([P(-52, TAB, z1), P(52, TAB, z1), P(52, TAB, z0), P(-52, TAB, z0)], K.escuro);
      t.poli([P(cam2 * 1.1, TAB, z1), P(cam2 * 1.1, TAB + 24, z1), P(cam2 * 1.1, TAB + 24, z0), P(cam2 * 1.1, TAB, z0)], K.concreto);
      if (i % 3 === 0) {
        const [a, b] = P(cam2, TAB + 24, z1);
        const [, c] = P(cam2, TAB + 70, z1);
        t.linha(a, b, a, c, K.sombra);
        if (!tema.dia) t.ret(a - 1, c, 3, 1, '#f0dca0'), t.halo(a, c, 34 / z1, 26 / z1, '#e8c884', 0.8), reflexo(t, Math.round(a), 151, 26, '#c9a45c', 0.35, T);
      }
    }
    /* encontro na margem */
    const [a, b] = P(0, TAB, 5.02);
    t.ret(a - 11, b, 22, 149 - b, K.sombra);
    t.ret(a + 5, b, 6, 149 - b, K.escuro);
    /* caminhões e carros atravessando a fronteira */
    for (let i = 0; i < 4; i++) {
      const z = 1.4 + ((T * 0.13 + i * 0.95) % 3.6);
      const [u, v] = P(cam2, TAB + 24, z);
      const l = 34 / z;
      t.ret(u - l / 2, v - (i % 2 ? 26 : 13) / z, Math.max(2, Math.round(l)), Math.max(1, Math.round((i % 2 ? 24 : 12) / z)), i % 2 ? K.ferro2 : K.escuro);
      if (!tema.dia) t.px(u, v - 2, '#f6e9bf');
    }
    return X;
  }

  /** De dia, a sombra do tabuleiro corre pela água e pelo barco. */
  function sombraDaPonte(t, cam) {
    const X = rel(AMIZADE, cam);
    if (!tema.dia || Math.abs(X) > 330) return;
    for (let y = 134; y < H; y++) {
      const m = 240 + X + (y - 200) * 0.3;
      for (let x = Math.max(0, Math.round(m - 58)); x < Math.min(W, m + 58); x++) t.brilho(x, y, '#1c211f', 0.4 * Math.min(1, (58 - Math.abs(x - m)) / 10));
    }
  }

  /* ---------- roda-gigante e Ponte da Integração ---------- */
  function roda(t, cam, T) {
    const x = 240 + rel(RODA, cam) * 0.2;
    if (x < -40 || x > W + 40) return;
    const y = 101;
    const R = 29;
    const a0 = T * 0.045;
    const cor = (a) => {
      if (tema.dia) return K.ferro;
      const v = Math.sin(a * 2 + T * 0.5);
      return v > 0.35 ? '#37c98a' : v > -0.35 ? '#2f9ec4' : '#3a63d8';
    };
    for (const d of [-13, 13]) t.linha(x, y, x + d, 146, tema.dia ? K.ferro2 : '#2d5fb0', 2);
    for (let i = 0; i < 16; i++) {
      const a = a0 + (i * Math.PI) / 8;
      t.linha(x, y, x + Math.cos(a) * R, y + Math.sin(a) * R, tema.dia ? K.ferro2 : cor(a));
    }
    for (const r of [R, R - 4]) for (let i = 0; i < 190; i++) {
      const a = (i * Math.PI) / 95;
      t.px(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), cor(a));
    }
    for (let i = 0; i < 24; i++) {
      const a = a0 + (i * Math.PI) / 12;
      t.ret(x + Math.cos(a) * (R + 2) - 1, y + Math.sin(a) * (R + 2), 2, 3, tema.dia ? '#6f98a6' : '#8fe0c4');
    }
    t.elipse(x, y, 3, 3, tema.dia ? K.ferro : '#c4f0e0');
    t.halo(x, y, 46, 44, '#2fae9a', 0.34);
    for (const d of [-16, 0, 15]) reflexo(t, Math.round(x + d), 150, 30, d ? '#2f8fc0' : '#37c98a', 0.55, T);
  }
  function integracao(t, cam, T) {
    const p = TORRES.map(([X, s]) => [240 + rel(X, cam) * s, s]);
    if (p[1][0] < -200 || p[0][0] > W + 240 || rel(4900, cam) > 2300 || rel(4900, cam) < -2300) return;
    const [[xa, sa], [xb, sb]] = p;
    const TAB = 74;
    const noEixo = (k) => [misto(xa, xb, k), py(TAB, misto(sa, sb, k))];
    const [e0, e1] = [-0.52, 1.5];
    /* tabuleiro e pilares de acesso */
    for (const k of [-0.42, -0.28, 1.2, 1.36]) {
      const [x, y] = noEixo(k);
      t.ret(x, y, 3, 152 - y, K.sombra);
    }
    const [x0, y0] = noEixo(e0 + 0.05);
    const [x1, y1] = noEixo(e1 - 0.08);
    const torre = (x, s, c) => {
      const topo = py(400, s);
      const meio = py(190, s);
      const base = py(0, s);
      const f = s / 0.25;
      const lado = (i, j) => {
        if (tema.dia) return i > x ? K.sombra : K.concreto;
        const v = (j - topo) / (base - topo) + (bayer(i, j) - 0.5) * 0.2;
        return c[v < 0.3 ? 0 : v < 0.62 ? 1 : 2];
      };
      t.poli([[x - 2.4 * f, topo], [x + 2.4 * f, topo], [x + 3.6 * f, meio], [x - 3.6 * f, meio]], lado);
      for (const d of [-1, 1]) t.poli([[x + d * 0.5, meio - 2], [x + d * 3.8 * f, meio - 2], [x + d * 13 * f, base], [x + d * 8.6 * f, base]], lado);
      t.ret(x - 9 * f, py(TAB - 16, s), 18 * f, 2, tema.dia ? K.sombra : c[1]);
      t.ret(x - 14 * f, base - 1, 28 * f, 3, K.sombra);
      return topo;
    };
    const V = ['#e23b3b', '#b82a33', '#6e2140'];
    const G = ['#3ddc62', '#2aa858', '#22707a'];
    const cabos = (x, s, topo, lados, c) => {
      for (const [d, ate] of lados) for (let i = 1; i <= 9; i++) {
        const [a, b] = noEixo((x === xa ? 0 : 1) + d * ate * (0.16 + (0.84 * i) / 9));
        const h = topo + (10 - i) * 3.4 * (s / 0.25);
        const n = Math.max(6, Math.round(Math.abs(a - x)));
        for (let q = 0; q <= n; q++) t.brilho(Math.round(misto(x, a, q / n)), Math.round(misto(h, b, q / n)), c, tema.dia ? 0.72 : 0.5);
      }
    };
    cabos(xb, sb, py(400, sb), [[-1, 0.47], [1, 0.46]], tema.dia ? K.cabo : '#3aa86a');
    torre(xb, sb, G);
    t.linha(x0, y0 + 2, x1, y1 + 2, K.escuro, 3);
    t.linha(x0, y0, x1, y1, tema.dia ? K.concreto : '#d9dcd6', 2);
    cabos(xa, sa, py(400, sa), [[-1, 0.5], [1, 0.48]], tema.dia ? K.cabo : '#b03a44');
    torre(xa, sa, V);
    if (!tema.dia) {
      t.halo(xa, py(330, sa), 22, 44, '#d8323a', 0.5);
      t.halo(xb, py(330, sb), 18, 36, '#34c862', 0.5);
      for (let k = e0; k < e1; k += 0.052) {
        const [a, b] = noEixo(k);
        t.px(a, b - 2, '#fff4d6');
        if (k > 0 && k < 1) reflexo(t, Math.round(a), 153, 13, '#aeb4ac', 0.3, T);
      }
      for (const d of [-9, 0, 9]) reflexo(t, Math.round(xa + d), 156, 40, '#c8303c', 0.75, T), reflexo(t, Math.round(xb + d * 0.8), 151, 30, '#2cb85c', 0.7, T);
      if (Math.floor(T) % 2) for (const [x, s] of p) t.ret(x - 1, py(400, s) - 2, 2, 2, '#ff5a4a');
    }
    /* as pontas somem na mata das duas margens */
    for (const [x, y] of [[x0, 148], [x1, 146]]) for (let i = 0; i < 30; i++) t.elipse(x + (i < 8 ? i * 5 - 17 : (ruido(i, 5) - 0.5) * 62), y - (i < 8 ? 5 : ruido(i, 6) * 13), 6 + ruido(i, 7) * 5, 5 + ruido(i, 8) * 3, (a, b) => K.mata[ruido(Math.round(a - x) >> 1, b >> 1) > 0.7 ? 2 : ruido(Math.round(a - x) >> 1, b >> 1) > 0.3 ? 1 : 0]);
  }

  /** Pescador numa canoa a motor, no meio do rio. */
  function canoa(t, cam, T) {
    const s = 0.42;
    const x = 240 + (rel(3050, cam) + 0) * s;
    if (x < -40 || x > W + 40) return;
    const y = Math.round(py(0, s) + Math.sin(T * 1.7) * 0.9);
    const c = (h) => NOITE.hex(h);
    t.poli([[x - 24, y - 5], [x + 27, y - 7], [x + 20, y + 1], [x - 22, y + 1]], c('#7a4f35'));
    t.linha(x - 24, y - 5, x + 27, y - 7, c('#b98a5c'));
    t.ret(x - 9, y - 16, 6, 11, c('#8c8f86'));
    t.elipse(x - 6, y - 19, 3, 3.4, c('#7f5d45'));
    t.ret(x - 11, y - 21, 10, 1, c('#c9b27c')), t.ret(x - 8, y - 23, 5, 2, c('#c9b27c'));
    t.linha(x - 4, y - 12, x + 18, y - 27, c('#3b3a34'));
    t.linha(x + 18, y - 27, x + 23, y, c('#7c7f7a'));
    if (!tema.dia) t.ret(x + 8, y - 11, 2, 3, '#f4d58c'), t.halo(x + 9, y - 10, 26, 18, '#e0ac5a', 0.8), reflexo(t, Math.round(x + 9), y + 2, 18, '#d8a050', 0.7, T);
  }

  /* ---------- a lancha ---------- */
  const camada = new Tela(W, H);
  const CONVES = 211;
  function lancha(t, T, l, cafe, q) {
    const b = camada;
    b.limpar();
    const movimento = cafe ? 0 : 1;
    /* convés e a borda de lá */
    b.poli([[112, 197], [368, 188], [360, 212], [114, 212]], CASCO[0]);
    /* mastro, bandeira e antenas atrás da cabine */
    peca(b, CONT, (k) => {
      k.linha(214, 150, 208, 112, CASCO[3], 1);
      k.linha(284, 146, 292, 116, CASCO[3], 1);
      k.linha(120, 196, 120, 150, CASCO[4], 2);
    });
    const vento = movimento ? 1 : 0.45;
    for (let i = 0; i < 19; i++) {
      const o = Math.round(Math.sin(i * 0.55 + T * (movimento ? 9 : 2.4)) * (i / 19) * 2.4 * vento + (1 - vento) * i * 0.35);
      for (let j = 0; j < 13; j++) {
        const u = Math.abs(i - 9) / 8 + Math.abs(j - 6) / 5.4;
        const c = Math.hypot(i - 9, j - 6) < 3 ? '#2a4a80' : u < 1 ? '#cfae3a' : '#2f7a48';
        b.px(119 - i, 151 + j + o, c);
      }
    }
    const E = 0.63;
    const dentro = (x, y) => y < 206;
    const olha = (n) => Math.sin(l * 0.42 + n * 2.1) * 0.7 + Math.sin(l * 0.17 + n) * 0.4;
    const pontes = suave(28, 31, l) - suave(39, 42, l); /* a Ponte da Amizade passa por cima */
    const homem = (n, x, lado, o) => pessoa(b, x, CONVES, lado, E, GENTE[n], { dentro, resp: respira(T, n), ...o });
    const tomaCafe = (n, x, lado) => {
      const g = gole(q, n);
      homem(n, x, lado, {
        descanso: true, semArma: false, fala: falando(q, n) && Math.floor(q * 6) % 2 === 0, longe: [7, 60], perto: [misto(17, 13.4, g), misto(82, 104, g)],
        itemPerto: (k, a, c) => peca(k, CONT, (z) => copo(z, a + 1, c - 3)),
      });
      return g < 0.2 ? [x + 18 * E * lado, CONVES - 91 * E] : null;
    };
    const vapores = [];
    if (cafe) {
      vapores.push(tomaCafe(0, 143, 1), tomaCafe(1, 184, -1), tomaCafe(2, 316, 1));
    } else {
      const guarda = (n, x, lado, ang, o) => homem(n, x, lado, {
        inclina: 2, quadril: 54, pes: [[-8, 4.6], [9, 4.6]], perto: [12, 80], longe: [27, 74], cabeca: olha(n), itemPerto: (k, a, c, e) => fuzil(k, a, c, e, ang), ...o,
      });
      /* popa: vigia o que ficou para trás; de tempos em tempos vira para a frente */
      const vira = (l > 34 && l < 50) || (l > 74 && l < 100);
      guarda(0, 143, vira ? 1 : -1, 0.42, { cabeca: olha(0) - 3.4 * pontes });
      /* meio do barco: usa o binóculo e fala no rádio */
      const bino = Math.max(suave(12, 13.4, l) - suave(22, 23.4, l), suave(62, 63.4, l) - suave(71, 72.4, l), suave(84, 85.4, l) - suave(97, 98.4, l));
      const radio = suave(46, 47, l) - suave(55, 56, l);
      if (bino > 0 || radio > 0) {
        const v = Math.max(bino, radio);
        homem(1, 184, 1, {
          inclina: 2, pes: [[-7, 4.6], [8, 4.6]], fala: radio > 0.9 && Math.floor(l * 5) % 3 !== 0 && l % 3 < 2,
          longe: bino > 0 ? [misto(27, 14, v), misto(74, 105, v)] : [24, 74], perto: [misto(12, 13, v), misto(80, bino > 0 ? 105 : 100, v)],
          itemPerto: (k, a, c, e) => (v > 0.4 ? peca(k, CONT, (z) => (bino > 0 ? (z.ret(a - 1, c - 4, 7, 4, '#24282b'), z.ret(a + 5, c - 4, 2, 4, '#5a7480')) : (z.ret(a - 1, c - 5, 3, 7, '#1c2023'), z.ret(a, c - 10, 1, 5, '#1c2023')))) : void e),
          porCima: (k) => fuzil(k, 90 + 1, 180 - 72 * E, E, 1.15),
        });
      } else guarda(1, 184, 1, 0.36, { cabeca: olha(1) - 3 * pontes });
      guarda(2, 318, 1, 0.3 - 0.06 * Math.sin(l * 0.3), { cabeca: olha(2) * 0.7 - 2.4 * pontes });
    }
    /* cabine blindada */
    peca(b, CONT, (k) => {
      k.poli([[206, 207], [207, 152], [214, 146], [266, 146], [292, 174], [298, 207]], (i, j) => (j < 149 ? CASCO[4] : i > 266 + (j - 146) * 0.9 - 3 ? CASCO[3] : ruido(i >> 2, j >> 2) > 0.8 ? CASCO[3] : CASCO[2]));
      const v = tema.dia ? ['#4e6671', '#6d8a94', '#93acb1'] : ['#152229', '#1f3a3e', '#2f5a58'];
      const vidro = (i, j) => v[(i + j) % 17 < 3 ? 2 : (i + j) % 17 < 6 ? 1 : 0];
      k.poli([[270, 155], [286, 172], [289, 180], [262, 180], [262, 155]], vidro);
      k.poli([[236, 155], [256, 155], [256, 180], [236, 180]], vidro);
      /* piloto na sombra */
      k.elipse(270, 168, 4, 5, '#0b1012'), k.poli([[262, 180], [264, 174], [275, 174], [277, 180]], '#0b1012');
      k.linha(259, 155, 259, 181, CASCO[1], 2);
      k.ret(213, 156, 17, 45, CASCO[1]), k.ret(214, 157, 15, 43, CASCO[2]), k.ret(226, 178, 2, 4, CASCO[5]);
      k.texto('NEPOM', 238, 187, '#c9ccc6', F5);
    });
    /* teto: radar, giroflex e farol de busca */
    peca(b, CONT, (k) => {
      k.linha(222, 146, 228, 128, CASCO[3], 2), k.linha(240, 146, 234, 128, CASCO[3], 2);
      k.ret(221, 125, 21, 4, CASCO[4]);
      const r = Math.abs(Math.cos(T * 1.4)) * 11 + 3;
      k.ret(231 - r, 119, r * 2, 4, '#b9bdb8');
      k.ret(229, 122, 5, 4, CASCO[3]);
      k.ret(248, 142, 13, 4, '#1b3e86');
      k.bola(268, 142, 4, 4, CASCO);
      k.ret(271, 139, 2, 6, tema.dia ? '#aeb6b4' : '#fff6d8');
    });
    if (!tema.dia && !cafe) {
      const az = Math.floor(T * 5) % 4;
      if (az < 2) b.ret(az ? 255 : 248, 142, 6, 3, '#6fa4ff');
    }
    /* motores e popa */
    peca(b, CONT, (k) => {
      for (const x of [99, 104]) k.poli([[x - 4, 194], [x + 8, 194], [x + 9, 207], [x + 5, 224], [x, 232], [x - 3, 210]], CASCO[x === 99 ? 2 : 3]);
      k.ret(96, 196, 11, 2, '#8d9290');
    });
    /* casco com a defensa em volta */
    peca(b, CONT, (k) => {
      k.poli([[108, 199], [220, 200], [310, 195], [378, 184], [384, 188], [374, 206], [350, 232], [330, 241], [110, 241]], (i, j) => {
        const v = j < 206 ? 3 : j < 224 ? 2 : 1;
        return CASCO[v + (ruido(i >> 3, j >> 1) > 0.88 ? 1 : 0)];
      });
      k.poli([[107, 199], [220, 200], [310, 195], [378, 183], [386, 188], [378, 193], [310, 203], [220, 207], [107, 206]], (i, j) => {
        const base = i < 220 ? 199.5 : i < 310 ? 200 - (i - 220) * 0.055 : 195 - (i - 310) * 0.17;
        return CASCO[j < base + 2 ? 5 : j < base + 5 ? 4 : 2];
      });
      k.linha(112, 226, 345, 225, CASCO[3]);
      k.texto('POLÍCIA FEDERAL', 150, 213, '#d9dcd6', F5);
      k.texto('NEPOM', 264, 213, '#b99b3c', F5);
    });
    /* guarda-corpo da popa */
    peca(b, CONT, (k) => {
      k.linha(112, 188, 200, 188, CASCO[4], 1);
      for (const x of [112, 134, 156, 178, 200]) k.linha(x, 188, x, 199, CASCO[4], 1);
    });
    if (cafe) peca(b, CONT, (k) => {
      /* garrafa térmica e copos em cima da borda, junto da cabine */
      k.ret(160, 184, 8, 15, '#6d3029'), k.ret(166, 184, 1, 15, '#955045'), k.ret(160, 181, 8, 3, '#24282c');
      k.ret(171, 195, 14, 3, '#a9a79d');
      for (const x of [174, 178, 182]) k.bola(x, 194, 2.4, 2, ['#7d5426', '#a87a3c', '#cda25c']);
    });

    /* cola balançando: a proa sobe e desce com o banzeiro */
    const bal = movimento ? Math.sin(T * 1.9) * 1.6 + Math.sin(T * 3.1) * 0.8 : Math.sin(q * 1.1) * 1.3;
    const inc = movimento ? 0.014 + Math.sin(T * 1.6 + 1) * 0.008 : Math.sin(q * 0.9) * 0.004;
    const desce = (x) => Math.round(bal - (x - 200) * inc);
    /* sombra na água */
    for (let x = 96; x < 384; x++) for (let j = 0; j < 14; j++) t.brilho(x, 236 + j, '#040608', 0.75 * (1 - j / 14) * Math.min(1, (384 - x) / 40, (x - 90) / 20));
    const pos = (x) => 236 + bal * 0.3 - Math.max(0, x - 300) * (movimento ? 0.13 : 0.04) + Math.sin(x * 0.12 + T * 3) * 0.8;
    for (let x = Math.max(0, b.x0); x <= b.x1; x++) {
      const d = desce(x);
      const fim = pos(x);
      for (let y = Math.max(0, b.y0); y <= b.y1; y++) {
        const c = b.d[y * W + x];
        if (c && y + d < fim) t.px(x, y + d, c);
      }
    }
    for (const v of vapores) if (v) vapor(t, v[0], v[1] + desce(v[0]), q);
    /* espuma: bigode na proa, rastro na popa */
    const alva = tema.dia ? ['#f0f1ea', '#d3d6cc', '#b4b8ac'] : ['#a4b0b6', '#74828b', '#48555f'];
    if (movimento) {
      for (let x = 92; x < 346; x++) {
        const k = (x - 92) / 254;
        const n = ruido((x + Math.floor(T * 60)) >> 1, 3);
        const h = 1 + n * (3 + 6 * Math.max(0, 1 - Math.abs(k - 0.86) * 5));
        for (let j = 0; j < h; j++) if (bayer(x, j) < 0.8) t.px(x, pos(x) - j + 1, alva[j > h - 2 ? 0 : 1]);
      }
      for (let i = 0; i < 110; i++) {
        const p = (T * (0.9 + ruido(i, 2) * 0.6) + ruido(i, 1)) % 1;
        const x = 338 - p * (60 + ruido(i, 3) * 70);
        const y = pos(338) + 2 - Math.sin(p * 3.1) * (5 + ruido(i, 4) * 14) + p * 8;
        if (ruido(i, 9) > p * 0.6) t.ret(x, y, p < 0.5 ? 2 : 1, 1, alva[i % 3]);
      }
      for (let i = 0; i < 240; i++) {
        const p = (T * (0.35 + ruido(i, 12) * 0.25) + ruido(i, 11)) % 1;
        const x = 100 - p * 130;
        const y = 236 + (ruido(i, 13) - 0.42) * (7 + p * 26) - Math.sin(Math.min(1, p * 4) * 3.1) * ruido(i, 14) * 8;
        if (ruido(i, 15) > p * 0.7) t.ret(x, y, 2 + (i % 2), 1, alva[p < 0.25 ? 0 : p < 0.6 ? 1 : 2]);
      }
      /* marolas que se abrem para o nosso lado */
      for (let x = 0; x < 330; x++) {
        const y = 241 + (330 - x) * 0.085 + Math.sin(x * 0.11 + T * 5) * 1.2;
        if (ruido((x + Math.floor(T * 55)) >> 2, 8) > 0.34) t.px(x, y, alva[1]), t.brilho(x, y + 1, alva[2], 0.8);
      }
    } else for (let x = 104; x < 352; x++) if (ruido((x + Math.floor(q * 3)) >> 2, 21) > 0.5) t.px(x, pos(x) + 1, alva[2]);
    /* facho do farol de busca */
    if (!tema.dia) {
      const a = -0.02 + Math.sin(T * 0.22) * 0.1;
      const ox = 273;
      const oy = 142 + desce(273);
      for (let i = 0; i < 207; i++) for (let j = -2 - i * 0.09; j <= 2 + i * 0.09; j++) t.brilho(ox + i, oy + i * a + j, '#cfd6cc', 0.24 * (1 - i / 210) * (1 - Math.abs(j) / (3 + i * 0.09)));
      t.halo(ox, oy, 12, 10, '#fff2cc', 0.9);
    }
  }

  const cena = {
    nome: 'NEPOM no Rio Paraná',
    detalhe: 'Polícia Federal · patrulha em Foz do Iguaçu, na fronteira',
    relogio: { x: 240, y: 9, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#a19d8c' },
    foco: [170, 300, 184],
    evento: { nome: 'Ver a Ponte da Integração', em: 88, periodo: PERIODO },
    iniciar() {
      montar();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const q = cafe ? Math.floor(s * 12) / 12 : 0;
      const T = Math.floor(tempo * 24) / 24;
      const cam = T * VEL;
      const l = ((T % PERIODO) + PERIODO) % PERIODO;
      const vivo = T + q * 0.45;
      t.d.set(ceu.d);
      t.x0 = t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      t.faixa(longe, cam * 0.08);
      rio(t, cam, vivo, 142);
      t.faixa(margem, cam * 0.2 - 240);
      roda(t, cam, vivo);
      integracao(t, cam, vivo);
      amizade(t, cam, vivo);
      canoa(t, cam, vivo);
      lancha(t, vivo, l, cafe, q);
      sombraDaPonte(t, cam);
    },
  };
  return cena;
})();
