/* Polícia Federal no Rio Amazonas: o barco patrulha a costa ribeirinha, atraca junto da mata, um policial fica de guarda e os outros entram e voltam. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, noite, tema, ceuDia, vapor, copo, pessoa, andando, misto, suave, gole, falando, respira, F5 } = PX;
  const NOITE = noite(0.42, 0.34, 0.4, 0.46);
  const CONT = '#050607';
  const FERRO = ['#0b0d0f', '#15181a', '#202427', '#2f3538', '#464d51', '#626b6f'];
  const cinzas = () => (tema.dia ? ['#33393c', '#555c5f', '#747c7e', '#8f9796'] : ['#22272a', '#393f42', '#52595b', '#6b7273']);
  let CINZA;

  /* a volta: 64 s navegando, 64 s atracado */
  const NAV = 64;
  const PERIODO = 128;
  const L = 2400;
  const V = L / (NAV - 7);
  const INICIO = 27;
  const andado = (u) => (u >= NAV ? L : u < 6 ? (V * u * u) / 12 : u < NAV - 8 ? V * (u - 3) : L - (V * (NAV - u) ** 2) / 16);
  const RECUO = 52; /* atracado, a câmera abre espaço para a trilha */
  const MARGEM = 206;

  /* ---------- farda ---------- */
  const TONS = [['#25241a', '#363424', '#4a4830'], ['#3e3c29', '#565338', '#6f6a4a'], ['#57533a', '#736d4d', '#8e8763'], ['#706a4b', '#8c8560', '#a79f79'], ['#857d5b', '#a09871', '#bab28b']];
  const camuflado = (i, x, y) => {
    const n = ruido(Math.round(x / 3), Math.round(y / 3)) * 0.6 + ruido(Math.round(x / 5) + 40, Math.round(y / 4)) * 0.4;
    return TONS[Math.min(4, Math.max(0, i))][n > 0.62 ? 0 : n > 0.36 ? 1 : 2];
  };
  const capacete = (k, g, e, o) => {
    if (o.descanso) return k.poli(g([[-7, -3], [-6.6, -8], [-1, -10.4], [5, -9], [6.4, -5.4], [11.4, -4], [11.2, -2.8], [5, -3.6]]), '#24282b');
    k.poli(g([[-8, 2.4], [-8.6, -4], [-6, -9.4], [0, -11.8], [5.4, -9.8], [7.4, -5], [7, -3.4], [2, -3.6], [0.4, 1.4], [-3, 3.4]]), (i, j) => camuflado(j < g([[0, -7]])[0][1] ? 3 : i > g([[3, 0]])[0][0] ? 2 : 1, i, j));
    const [[a, b], [c, d]] = g([[-3, -0.4], [6, -7]]);
    k.bola(a, b, 2.8 * e, 3.2 * e, ['#15181a', '#262b2e', '#3b4246']);
    k.ret(c, d, 2, 2, '#1a1d1f');
    const [[f, h]] = g([[-7.6, 0]]);
    k.linha(f, h, ...g([[2, 7]])[0], '#2a2718');
  };
  /** Chapéu de selva, de aba curta. */
  const chapeu = (k, g) => {
    k.poli(g([[-7, -3], [-6.4, -9.4], [-1, -11.4], [5, -10], [6, -4]]), (i, j) => camuflado(2, i, j));
    k.poli(g([[-11, -1.6], [-7, -4.6], [6, -5], [11, -2.4], [10, -1.2], [5, -3], [-7, -2.6], [-10.6, -0.2]]), (i, j) => camuflado(1, i, j));
  };
  const FARDA = {
    calca: camuflado, camisa: camuflado, colete: ['#302d1f', '#45412d', '#5a5540', '#706a50', '#878063'], bota: ['#2b2418', '#423724', '#5a4c33', '#746446'], luva: ['#1b1e1c', '#2c312e', '#3f4641'],
    pele: ['#3f2a1e', '#694936', '#8e654b', '#aa8061'], cabelo: ['#0d0a08', '#1a1410', '#2a201a'], cinto: '#332f1e', coldre: true, cabeca: capacete,
    manga: (k, x, y) => (k.ret(x - 2, y - 1, 4, 3, '#357a4e'), k.ret(x - 1, y, 2, 1, '#d5b545')),
  };
  /* 0 pilota e depois guarda o barco; 1 vai na popa, 2 no meio, 3 na proa */
  const GENTE = [
    { ...FARDA, cabeca: chapeu, pele: ['#523829', '#80594a', '#a87c62', '#c2977a'], barba: true, cabelo: ['#1a120c', '#33241a', '#4a3627'] },
    FARDA,
    { ...FARDA, pele: ['#2c1d14', '#4a3224', '#684936', '#83604a'] },
    { ...FARDA, pele: ['#4a3022', '#75503a', '#9a7054', '#b58a6b'] },
  ];
  const RIBEIRINHO = { calca: ['#1f2a33', '#2c3a45', '#3d4d59', '#506270'], camisa: ['#5b6763', '#7c8a84', '#9aa7a0', '#b3beb6'], curta: true, bota: ['#3a2a1e', '#5a4130', '#7a5a43', '#8f6d53'], pele: ['#3a261a', '#5f4130', '#805a43', '#9b7257'], cabelo: ['#0d0a08', '#17110d', '#261c15'] };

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
    });
  }

  /* ---------- mata ---------- */
  const VERDES = [['#1c2b1a', '#2a3f25', '#3a5630', '#50703e', '#6d8c52'], ['#1a2a1f', '#264032', '#34563f', '#4a7050', '#658a62'], ['#262c18', '#3a4222', '#525c2e', '#6d783d', '#8a9450']];
  /** Tufo de folhas: borda rasgada, luz de cima. */
  function tufo(t, M, cx, cy, rx, ry, cores, claro = 0) {
    for (const d of cx < rx * 1.3 ? [0, M] : cx > M - rx * 1.3 ? [0, -M] : [0]) t.elipse(cx + d, cy, rx, ry, (a, b) => {
      const u = (a - cx - d) / rx;
      const v = (b - cy) / ry;
      const n = ruido(((a + M) % M) >> 1, b >> 1);
      const m = ruido(((a + M) % M) >> 2, (b >> 2) + 9);
      if (u * u + v * v > 0.62 + n * 0.4) return 0;
      const k = 1.7 - v * 1.5 - u * 0.4 + (n - 0.5) * 1.7 + (m - 0.5) * 1.6 + claro;
      return cores[k > 3.2 ? 4 : k > 2.3 ? 3 : k > 1.4 ? 2 : k > 0.5 ? 1 : 0];
    });
  }
  /** Palmeira de açaí: tronco fino e folhas em arco. */
  function acai(t, x, base, alt, s) {
    const top = base - alt;
    const pende = (s() - 0.5) * 10;
    for (let i = 0; i <= alt; i++) t.ret(Math.round(x + pende * (i / alt) ** 2), base - i, 2, 1, i % 6 ? '#7d7460' : '#575040');
    for (let f = 0; f < 9; f++) {
      const a = -Math.PI * (0.02 + (0.96 * f) / 8);
      const l = 17 + s() * 7;
      for (let i = 0; i < l; i++) {
        const p = i / l;
        const X = x + pende + Math.cos(a) * i;
        const Y = top + Math.sin(a) * i * 0.8 + p * p * 15;
        t.px(X, Y, '#6d8c52');
        for (let q = 1; q < 6 * Math.sin(Math.min(1, p * 1.25) * 3.1); q++) t.px(X - Math.cos(a) * q * 0.4, Y + q, q % 2 ? '#3a5630' : '#50703e');
      }
    }
  }
  let ceu, longe, meio, margem, frente, agua;
  const PISO = 180;
  function palafita(t, x, l, cor) {
    const alt = 60;
    for (const d of [2, l * 0.34, l * 0.67, l - 5]) t.ret(x + d, PISO, 4, MARGEM - PISO + 3, '#4a3b2c'), t.ret(x + d, PISO, 1, MARGEM - PISO + 3, '#6d5842');
    t.linha(x + 4, MARGEM - 2, x + l * 0.34, PISO + 4, '#3d3124', 2);
    t.ret(x - 34, PISO, l + 44, 4, '#84694d'), t.ret(x - 34, PISO + 4, l + 44, 2, '#3b2e22');
    t.ret(x - 32, PISO, 3, MARGEM - PISO + 3, '#5a4836');
    for (let j = 0; j < alt; j++) for (let i = 0; i < l; i++) t.px(x + i, PISO - alt + j, j % 8 === 7 ? cor[0] : ruido((x + i) >> 4, (j / 8) | 0) > 0.55 ? cor[2] : cor[1]);
    /* janela com tramela e porta */
    t.ret(x + l - 44, PISO - 46, 25, 22, '#1b1613'), t.ret(x + l - 46, PISO - 48, 29, 2, '#a08663'), t.ret(x + l - 46, PISO - 24, 29, 2, '#a08663');
    t.ret(x + 16, PISO - 52, 23, 52, '#241c17'), t.ret(x + 14, PISO - 54, 27, 2, '#a08663');
    /* telhado de zinco, com a varanda do lado esquerdo */
    t.poli([[x - 38, PISO - alt + 6], [x + 14, PISO - alt - 27], [x + l - 12, PISO - alt - 27], [x + l + 14, PISO - alt + 6]], (i, j) => (i % 6 === 0 ? '#625e56' : j < PISO - alt - 24 ? '#a7a294' : ruido(i >> 3, j >> 2) > 0.66 ? '#8d6a50' : '#8b877b'));
    t.ret(x - 38, PISO - alt + 5, l + 52, 2, '#4f4a42');
    t.ret(x - 32, PISO - alt + 7, 3, alt - 7, '#6d5842');
    t.linha(x - 32, PISO - 20, x - 1, PISO - 20, '#6d5842', 2);
    /* varal */
    t.linha(x + l + 10, PISO - 40, x + l + 62, PISO - 43, '#8d8a80');
    for (const [d, w, h] of [[14, 11, 16], [29, 9, 13], [42, 12, 18]]) t.ret(x + l + d, PISO - 40 - d * 0.05, w, h, d === 29 ? '#8d4f45' : d === 14 ? '#a9b0ad' : '#6b8494');
    t.ret(x + l + 62, PISO - 46, 3, 74, '#5a4836');
  }
  function montar() {
    const s = sorteio(141);
    CINZA = cinzas();
    ceu = new Tela(W, H);
    if (tema.dia) ceuDia(ceu, 150, 33);
    else {
      ceu.degrade(0, 150, ['#05070b', '#070a10', '#0a0f15', '#0f151b', '#151c22', '#1c2428']);
      for (let i = 0; i < 90; i++) ceu.px(ruido(i, 21) * W, ruido(i, 22) * 96, ruido(i, 23) > 0.78 ? '#aab0b2' : '#454e57');
      ceu.elipse(78, 30, 8, 8, '#cfcdbd');
      ceu.elipse(81, 28, 7, 7, '#070a10');
    }
    ceu.ret(0, 150, W, H - 150, tema.dia ? '#5d6a58' : '#0c1210');
    /* três planos de mata: o mais distante é claro e azulado */
    const plano = (M, topo, n, r, cores, claro) => {
      const t = new Tela(M, H);
      for (let i = 0; i < n; i++) {
        const x = s() * M;
        const o = Math.sin((x / M) * 6.283 * 2) * 5 + Math.sin((x / M) * 6.283 * 5) * 4;
        const k = i / n;
        tufo(t, M, x, topo + o + k * (150 - topo) + s() * 10, r * (0.7 + s() * 0.8), r * (0.5 + s() * 0.4), cores, claro - k * 0.5);
      }
      t.ret(0, 146, M, 44, cores[0]);
      return t;
    };
    longe = plano(600, 108, 190, 15, ['#50695a', '#5b7563', '#67826d', '#758f79', '#869f88'], 0.2);
    longe.graduar(NOITE);
    meio = plano(1200, 96, 340, 19, ['#28402c', '#345038', '#426143', '#557551', '#6d8b63'], 0.1);
    meio.graduar(NOITE);
    /* a margem: interior escuro, troncos, cipós, copas e barranco */
    margem = new Tela(L, H);
    const casa = (x) => (x > 1165 && x < 1435) || (x > 1500 && x < 1735);
    const trilha = (x) => x > 392 && x < 470;
    for (let x = 0; x < L; x++) {
      const topo = Math.round((casa(x) ? 150 : 118) - 9 * ruido(x >> 3, 5) - 5 * ruido(x >> 1, 6));
      for (let y = topo; y < MARGEM - 8; y++) margem.px(x, y, ruido(x >> 1, y >> 2) * 0.5 + ruido(x >> 3, y >> 4) * 0.5 + (bayer(x, y) - 0.5) * 0.2 > 0.6 ? '#1d2919' : '#11180f');
    }
    for (let i = 0; i < 150; i++) {
      const x = s() * L;
      if (trilha(x) && i % 3) continue;
      const w = 2 + s() * 4;
      const c = ['#5d5443', '#746a55', '#4a4335'][i % 3];
      const topo = casa(x) ? 146 : 96;
      for (let y = topo; y < 199; y++) {
        const X = Math.round(x + Math.sin(y * 0.03 + i) * 2);
        margem.ret(X, y, w, 1, c), margem.ret(X, y, 1, 1, '#8d8268');
        if (ruido(X, y >> 2) > 0.75) margem.px(X + 1, y, '#3c4a2c');
      }
    }
    /* samaúmas, de raiz em lâmina */
    for (const x of [140, 760, 1960]) {
      for (let y = 72; y < 200; y++) {
        const w = 8 + Math.max(0, y - 158) ** 1.5 * 0.085;
        for (let i = -w; i <= w; i++) margem.px(x + i, y, y > 172 && Math.abs(Math.sin(i * 0.5)) < 0.3 ? '#3c3629' : i < -w * 0.45 ? '#a39a82' : i < w * 0.3 ? '#827962' : '#5b5342');
      }
      for (let i = 0; i < 46; i++) tufo(margem, L, x + (s() - 0.5) * 150, 66 + s() * 24, 13 + s() * 12, 7 + s() * 5, VERDES[1], 0.3);
    }
    for (let i = 0; i < 560; i++) {
      const x = s() * L;
      const k = i / 560;
      const alto = casa(x) ? 126 : trilha(x) ? 82 : 90;
      tufo(margem, L, x, alto + k * (trilha(x) ? 26 : 42) + Math.sin(x * 0.021) * 8 + s() * 8, 11 + s() * 14, 7 + s() * 8, VERDES[(s() * 3) | 0], 0.25 - k * 0.5);
    }
    for (let i = 0; i < 24; i++) {
      const x = (i + s() * 0.8) * (L / 24);
      if (!trilha(x)) acai(margem, x, 196, 82 + s() * 34, s);
    }
    for (let i = 0; i < 60; i++) {
      const x = s() * L;
      const y = 112 + s() * 20;
      if (!casa(x)) margem.linha(x, y, x + (s() - 0.5) * 12, y + 26 + s() * 40, '#4c5a35');
    }
    /* folhas soltas no escuro da trilha */
    for (let i = 0; i < 46; i++) tufo(margem, L, 392 + s() * 90, 104 + s() * 26, 7 + s() * 9, 4 + s() * 6, VERDES[(s() * 3) | 0], -0.5);
    for (let i = 0; i < 16; i++) tufo(margem, L, 396 + s() * 80, 178 + s() * 14, 5 + s() * 7, 3 + s() * 4, VERDES[1], -0.9);
    /* vegetação baixa e barranco de terra */
    for (let i = 0; i < 520; i++) {
      const x = s() * L;
      if (trilha(x) || (casa(x) && i % 2)) continue;
      tufo(margem, L, x, 198 - s() * (casa(x) ? 8 : 22), 6 + s() * 10, 4 + s() * 6, VERDES[(s() * 3) | 0], 0.1);
    }
    for (let x = 0; x < L; x++) {
      const o = Math.sin((x / L) * 6.283 * 9) * 1.6 + ruido(x >> 3, 4) * 2;
      for (let y = Math.round(196 + o); y < MARGEM + 1; y++) margem.px(x, y, y > MARGEM - 2 ? '#3d2e21' : ruido(x >> 1, y) > 0.72 ? '#a07a56' : ruido(x >> 2, y >> 1) > 0.4 ? '#80603f' : '#684c33');
      if (!trilha(x) && ruido(x, 7) > 0.45) margem.ret(x, 196 + o - ruido(x, 8) * 6, 1, 3 + ruido(x, 8) * 7, ruido(x, 9) > 0.5 ? '#5d7a42' : '#3f5a30');
    }
    palafita(margem, 1215, 146, ['#5b4735', '#7d644a', '#8f7556']);
    palafita(margem, 1556, 112, ['#3f5a5c', '#5a7c7c', '#6d8f8c']);
    margem.graduar(NOITE);
    if (!tema.dia) for (const [x, l] of [[1215, 146], [1556, 112]]) {
      margem.ret(x + l - 43, PISO - 45, 23, 20, '#c99a55'), margem.ret(x + l - 32, PISO - 45, 1, 20, '#6d5230');
      margem.halo(x + l - 32, PISO - 35, 46, 32, '#d89a4a', 0.5);
      margem.halo(x + 27, PISO - 24, 26, 30, '#d89a4a', 0.35);
    }
    /* folhagem na frente da trilha: é atrás dela que a equipe some */
    frente = new Tela(L, H);
    for (let i = 0; i < 120; i++) {
      const k = i / 120;
      const x = 474 + s() * 120;
      tufo(frente, L, x, 122 + k * 76, 10 + s() * 9, 7 + s() * 6, VERDES[(s() * 3) | 0], 0.3 - k * 0.3);
    }
    for (let i = 0; i < 26; i++) tufo(frente, L, 448 + s() * 40, 186 + s() * 14, 6 + s() * 6, 5 + s() * 4, VERDES[(s() * 3) | 0], 0.3);
    frente.ret(462, 200, 132, 5, '#3f3524');
    frente.graduar(NOITE);
    /* água barrenta */
    agua = new Tela(960, H);
    const tons = tema.dia ? ['#5c4f3c', '#6b5d47', '#7b6b52', '#8f7e63', '#aa9a7e'] : ['#0c0e0e', '#111413', '#181b18', '#21241e', '#302f27'];
    for (let y = 200; y < H; y++) {
      const z = 1 + (y - 200) / 26;
      for (let x = 0; x < 960; x++) {
        const lin = (f, k) => {
          const n0 = Math.max(1, Math.round(960 / (f * z)));
          const u = (x / 960) * n0;
          const i = Math.floor(u);
          const p = u - i;
          return misto(ruido(i % n0, k), ruido((i + 1) % n0, k), p * p * (3 - 2 * p));
        };
        const v = lin(9, y) * 0.5 + lin(17, (y / (0.7 + z * 0.35)) | 0) * 0.5 + (bayer(x, y) - 0.5) * 0.1;
        agua.px(x, y, tons[v > 0.78 ? 4 : v > 0.62 ? 3 : v > 0.42 ? 2 : v > 0.24 ? 1 : 0]);
      }
    }
  }
  function rio(t, cam, T) {
    for (let y = 202; y < H; y++) {
      const s = 1 + (y - MARGEM) * 0.005;
      const r = (((Math.floor(cam * s + T * 6 * s + Math.sin(T * 1.2 + y * 0.6) * 1.5) % 960) + 960) % 960);
      const n = Math.min(W, 960 - r);
      t.d.set(agua.d.subarray(y * 960 + r, y * 960 + r + n), y * W);
      if (n < W) t.d.set(agua.d.subarray(y * 960, y * 960 + W - n), y * W + n);
    }
    /* a mata espelhada na água, junto da margem */
    for (let y = MARGEM; y < 236; y++) for (let x = 0; x < W; x++) t.brilho(x, y, tema.dia ? '#232c1c' : '#040706', 0.62 * (1 - (y - MARGEM) / 30) * (0.75 + 0.25 * ruido((x + Math.floor(cam)) >> 3, (y + Math.floor(T * 3)) >> 1)));
  }
  const naTela = (X, cam) => ((((X - cam + 200) % L) + L) % L) - 200;

  function costa(t, cam, T) {
    /* fumaça ao longe, atrás da mata */
    const fx = 330 - (((cam * 0.12) % 288) + 288) % 288 + 60;
    for (let i = 0; i < 90; i++) {
      const p = (T * 0.018 + ruido(i, 31)) % 1;
      const r = 3 + p * 13;
      const x = fx + p * p * 60 + (ruido(i, 32) - 0.5) * r * 1.6;
      const y = 104 - p * 78 + (ruido(i, 33) - 0.5) * r;
      for (let a = -2; a <= 2; a++) for (let b = -1; b <= 1; b++) t.brilho(Math.round(x) + a, Math.round(y) + b, tema.dia ? '#8b9192' : '#2a3033', 0.24 * (1 - p));
    }
    t.faixa(longe, cam * 0.25);
    t.faixa(meio, cam * 0.5);
  }
  /** Canoa amarrada, gente na varanda e luz na água. */
  function vila(t, cam, T) {
    const x = naTela(1215, cam);
    if (x > -290 && x < W + 60) {
      pessoa(t, x - 13, PISO, -1, 0.52, RIBEIRINHO, { resp: respira(T, 5), pes: [[-3, 4.6], [6, 4.6]], perto: [9, 72], longe: [13, 74], cabeca: Math.sin(T * 0.4) * 0.5 });
      canoa(t, x + 176, MARGEM + 4 + Math.sin(T * 1.6) * 0.8);
      if (!tema.dia) reflexo(t, Math.round(x + 114), MARGEM + 2, 24, T);
    }
    const z = naTela(1556, cam);
    if (z > -190 && z < W + 60) {
      canoa(t, z - 40, MARGEM + 4 + Math.sin(T * 1.4 + 1) * 0.8);
      if (!tema.dia) reflexo(t, Math.round(z + 80), MARGEM + 2, 20, T);
    }
  }
  function canoa(t, x, y) {
    const c = (h) => NOITE.hex(h);
    y = Math.round(y);
    t.poli([[x - 31, y - 7], [x + 31, y - 7], [x + 22, y + 3], [x - 22, y + 3]], c('#6b4a33'));
    t.linha(x - 31, y - 7, x + 31, y - 7, c('#b98a5c'));
    t.linha(x - 8, y - 9, x + 20, y - 11, c('#a89272'));
  }
  function reflexo(t, x, y, h, T) {
    for (let j = 0; j < h; j++) {
      const d = Math.round(Math.sin(j * 0.9 + T * 2.6) * 1.5);
      if ((j + Math.floor(T * 3)) % 4 !== 3) for (let i = -3; i < 4; i++) t.brilho(x + d + i, y + j, '#d89a4a', 0.5 * (1 - j / h) * (Math.abs(i) > 1 ? 0.5 : 1));
    }
  }
  /** Boto-cor-de-rosa: o dorso sobe e some. */
  function boto(t, x, y, k) {
    if (k <= 0 || k >= 1) return;
    const sobe = Math.sin(k * Math.PI) * 9;
    const c = tema.dia ? ['#7d5a5c', '#a87b7a', '#c79a96'] : ['#3a2c30', '#5a4448', '#7a5f61'];
    for (let i = -15; i <= 15; i++) {
      const alt = sobe * (1 - (i / 16) ** 2) - 1 + (Math.abs(i + 2) < 3 ? sobe * 0.3 : 0);
      for (let j = 0; j < alt; j++) t.px(x + i + k * 14, y - j, c[j > alt - 2 ? 2 : j > alt - 5 ? 1 : 0]);
    }
    for (let i = -20; i < 21; i++) if (ruido(i, Math.floor(k * 12)) > 0.4) t.px(x + i + k * 14, y + 1, tema.dia ? '#cfc6b2' : '#57564c');
  }
  /** Casal de araras cruza o rio (de dia); à noite, vaga-lumes na mata. */
  function bichos(t, a, u, cam, T) {
    if (tema.dia) {
      for (const [ini, y0] of [[a, 118], [u - 18 + 21, 96]]) {
        const k = (ini - 21) / 10;
        if (k > 0 && k < 1) for (const d of [0, 1]) {
          const x = Math.round(500 - k * 560 + d * 17);
          const y = Math.round(y0 - Math.sin(k * 2.6) * 26 + d * 7);
          const asa = Math.round(Math.sin(T * 11 + d * 2) * 3);
          t.linha(x, y, x + 8, y + 1, '#a8352c'), t.linha(x + 7, y + 1, x + 13, y + 2, '#2f5f9a'), t.px(x - 1, y, '#d8d2c0');
          t.linha(x + 3, y, x + 6, y - asa, '#c98f2e'), t.linha(x + 6, y - asa, x + 8, y - asa * 1.5, '#2f5f9a');
        }
      }
    } else for (let i = 0; i < 46; i++) {
      const x = naTela(ruido(i, 41) * L + Math.sin(T * 0.4 + i) * 6, cam);
      const f = Math.sin(T * (0.8 + ruido(i, 42)) + i * 2);
      if (x > 0 && x < W && f > 0.55) t.brilho(Math.round(x), Math.round(140 + ruido(i, 43) * 54 + Math.sin(T * 0.7 + i) * 3), '#d3dc7a', (f - 0.4) * 1.3);
    }
  }

  /* ---------- quem anda ---------- */
  const E = 0.6;
  const CONVES = 200;
  const LUGAR = [182, 106, 262, 322];
  const SOME = 500; /* atrás da folhagem */
  const PASSO = 25;
  const SAIDA = [0, 3, 4.5, 2.4];
  const VOLTA = [0, 43.6, 41.4, 39];
  /** Onde está cada um, com o barco parado há `a` segundos: { x, lado, f }. `f` só existe andando. */
  function onde(n, a) {
    const x0 = LUGAR[n];
    if (n === 0) {
      const p = 268;
      if (a > 14 && a < 58) {
        const vai = x0 + (a - 14) * 22;
        const vem = p - (a - 54) * 22;
        if (vai < p) return { x: vai, lado: 1, f: (a * 22) / 32.4 };
        if (a > 54 && vem > x0) return { x: vem, lado: -1, f: (a * 22) / 32.4 };
        if (a <= 54) return { x: p, lado: Math.sin((a - 14) * 0.29) > -0.25 ? 1 : -1, guarda: true };
      }
      return { x: x0, lado: 1, leme: true };
    }
    const fim = SAIDA[n] + (SOME - x0) / PASSO;
    if (a <= SAIDA[n]) return { x: x0, lado: n === 1 ? -1 : 1 };
    if (a < fim) return { x: x0 + (a - SAIDA[n]) * PASSO, lado: 1, f: ((a - SAIDA[n]) * PASSO) / 32.4 };
    if (a < VOLTA[n]) return null;
    const x = SOME - (a - VOLTA[n]) * PASSO;
    if (x > x0) return { x, lado: -1, f: ((a - VOLTA[n]) * PASSO) / 32.4 };
    return { x: x0, lado: n === 1 ? -1 : 1 };
  }
  const BORDA = 352;
  function policial(t, n, w, x, y, T) {
    const olha = Math.sin(T * 0.42 + n * 2.1) * 0.7 + Math.sin(T * 0.17 + n) * 0.4;
    const base = { resp: respira(T, n), itemPerto: (k, a, c, e) => fuzil(k, a, c, e, 0.42) };
    if (w.f !== undefined) {
      const p = andando(w.f);
      return pessoa(t, x, y, w.lado, E, GENTE[n], { ...base, inclina: 4, quadril: p.quadril, pes: p.pes, perto: [13, 79], longe: [28, 73], cabeca: olha * 0.4 });
    }
    if (w.leme) return pessoa(t, x, y, w.lado, E, GENTE[n], { resp: base.resp, inclina: 3, perto: [21, 73], longe: [23, 75], cabeca: olha * 0.6 });
    pessoa(t, x, y, w.lado, E, GENTE[n], { ...base, inclina: 2, quadril: 54, pes: [[-8, 4.6], [9, 4.6]], perto: [12, 80], longe: [27, 74], cabeca: olha });
  }

  /* ---------- o barco ---------- */
  const camada = new Tela(W, H);
  /** Camuflado digital cinza do casco; `claro` deixa a faixa do letreiro sem os tons escuros. */
  const digital = (i, j, claro) => {
    const n = ruido(i >> 2, j >> 1) * 0.55 + ruido((i >> 3) + 50, j >> 2) * 0.45;
    return CINZA[claro ? (n > 0.5 ? 3 : 2) : n > 0.66 ? 3 : n > 0.46 ? 2 : n > 0.28 ? 1 : 0];
  };
  function barco(t, T, a, cafe, q, ox, dy, vel) {
    const b = camada;
    b.limpar();
    const vapores = [];
    /* mastro com a bandeira e a cobertura (a parte de trás) */
    peca(b, CONT, (k) => {
      k.linha(94, 198, 94, 128, FERRO[4], 2);
      for (const x of [136, 232]) k.linha(x + 6, 197, x + 6, 122, FERRO[2], 2);
      k.ret(134, 172, 100, 2, FERRO[2]);
    });
    const vento = 0.4 + 0.6 * vel;
    for (let i = 0; i < 21; i++) {
      const o = Math.round(Math.sin(i * 0.5 + T * (2.4 + 6 * vel)) * (i / 21) * 2.4 * vento + (1 - vento) * i * 0.6);
      for (let j = 0; j < 14; j++) {
        const u = Math.abs(i - 10) / 9 + Math.abs(j - 6.5) / 5.8;
        b.px(93 - i, 129 + j + o, Math.hypot(i - 10, j - 6.5) < 3.2 ? '#2a4a80' : u < 1 ? '#cfae3a' : '#2f7a48');
      }
    }
    /* painel do piloto, com para-brisa */
    peca(b, CONT, (k) => {
      k.poli([[196, 200], [196, 171], [204, 166], [216, 172], [220, 200]], (i) => (i > 211 ? FERRO[3] : FERRO[2]));
      k.poli([[205, 167], [214, 152], [217, 152], [216, 172]], tema.dia ? '#7d99a1' : '#1f3a3e');
      k.linha(196, 172, 190, 166, FERRO[4], 2);
      if (!tema.dia) k.ret(198, 170, 5, 2, '#5fc2a0');
    });
    /* caixas e mochilas no convés */
    peca(b, CONT, (k) => {
      k.poli([[142, 200], [143, 187], [166, 187], [167, 200]], (i, j) => (j < 190 ? '#5d6048' : '#474a37'));
      k.ret(150, 192, 8, 2, '#7d7f63');
    });
    if (cafe) {
      const dose = (n, x, lado) => {
        const g = gole(q, n);
        pessoa(b, x, CONVES, lado, E, GENTE[n], {
          resp: respira(q, n), descanso: true, fala: falando(q, n) && Math.floor(q * 6) % 2 === 0, longe: [7, 60], perto: [misto(17, 13.4, g), misto(82, 104, g)],
          itemPerto: (k, i, j) => peca(k, CONT, (z) => copo(z, i + 1, j - 3)),
        });
        if (g < 0.2) vapores.push([x + 18 * E * lado, CONVES - 91 * E]);
      };
      dose(1, 112, 1), dose(0, 178, -1), dose(2, 262, 1), dose(3, 312, -1);
      peca(b, CONT, (k) => {
        /* caixa térmica com a garrafa e o pão de queijo, entre os dois da proa */
        k.ret(276, 185, 24, 15, '#39505a'), k.ret(275, 182, 26, 4, '#8b9698'), k.ret(276, 190, 24, 1, '#506a74');
        k.ret(279, 167, 7, 15, '#6d3029'), k.ret(285, 167, 1, 15, '#955045'), k.ret(279, 164, 7, 3, '#24282c');
        for (const x of [290, 294, 298]) k.bola(x, 180, 2.4, 2, ['#7d5426', '#a87a3c', '#cda25c']);
      });
    } else for (const n of [0, 3, 2, 1]) {
      const w = onde(n, a);
      if (w && w.x < BORDA) policial(b, n, w, w.x, CONVES, T);
    }
    /* cobertura: teto, colunas da frente, antenas e painel solar */
    peca(b, CONT, (k) => {
      for (const x of [134, 230]) k.linha(x, 199, x, 121, FERRO[3], 2);
      k.poli([[124, 121], [128, 115], [240, 115], [246, 121], [244, 124], [126, 124]], (i, j) => FERRO[j < 117 ? 4 : j < 121 ? 2 : 1]);
    });
    peca(b, CONT, (k) => {
      k.linha(142, 115, 138, 80, FERRO[4], 1), k.linha(224, 115, 230, 86, FERRO[4], 1);
      k.poli([[158, 111], [184, 106], [188, 108], [162, 113]], tema.dia ? '#4e6272' : '#22303a');
      k.linha(172, 115, 172, 110, FERRO[3], 2);
      k.bola(206, 111, 6, 5, ['#6d7472', '#949b98', '#b7bcb6', '#d2d5cd']);
      k.ret(216, 111, 8, 4, FERRO[4]);
      k.ret(223, 111, 2, 4, tema.dia ? '#aeb6b4' : '#fff6d8');
    });
    /* três motores e o suporte da popa */
    peca(b, CONT, (k) => {
      for (const [x, n] of [[56, 0], [64, 1], [72, 2]]) {
        k.poli([[x, 203], [x + 9, 203], [x + 7, 232], [x + 2, 236]], FERRO[2]);
        k.poli([[x - 3, 188], [x + 1, 182], [x + 11, 182], [x + 13, 190], [x + 11, 206], [x - 1, 206]], (i, j) => (j < 185 ? CINZA[3] : digital(i + n * 9, j)));
        k.linha(x + 13, 186, x + 12, 205, FERRO[1]);
      }
      k.linha(54, 198, 88, 194, FERRO[2], 3);
    });
    /* casco */
    peca(b, CONT, (k) => {
      k.poli([[80, 200], [270, 201], [336, 197], [390, 184], [383, 204], [358, 228], [338, 241], [84, 241]], (i, j) => (j > 233 ? FERRO[2] : digital(i, j, i > 150 && i < 262 && j > 208 && j < 223)));
      k.poli([[79, 199], [270, 200], [336, 196], [390, 182], [394, 187], [384, 193], [338, 203], [270, 206], [79, 206]], (i, j) => FERRO[j < 199 + (i > 336 ? (336 - i) * 0.26 : 0) + 2 ? 5 : 3]);
      k.linha(86, 229, 354, 229, FERRO[3]);
      const w = k.largura('POLÍCIA FEDERAL', F5);
      k.texto('POLÍCIA FEDERAL', 206 - w / 2, 211, '#0a0c0d', F5);
    });
    /* guarda-corpo da proa */
    peca(b, CONT, (k) => {
      k.linha(352, 181, 382, 173, FERRO[4], 1);
      for (const [x, y0, y1] of [[352, 181, 193], [367, 177, 190], [382, 173, 186]]) k.linha(x, y0, x, y1, FERRO[4], 1);
    });

    const bal = Math.sin(T * 1.5) * 1.1 * (0.6 + vel) + Math.sin(T * 2.7) * 0.7 * vel;
    const inc = vel * (0.012 + Math.sin(T * 1.6 + 1) * 0.006);
    const desce = (x) => Math.round(dy + bal * (vel > 0.02 ? 1 : 0.7) - (x - 200) * inc);
    const pos = (x) => 236 + dy + bal * 0.3 - Math.max(0, x - 306) * (0.05 + 0.08 * vel) + Math.sin(x * 0.12 + T * 2.6) * 0.8;
    for (let x = 50; x < 392; x++) for (let j = 0; j < 13; j++) t.brilho(x + ox, 236 + dy + j, '#050605', 0.72 * (1 - j / 13) * Math.min(1, (392 - x) / 40, (x - 46) / 20));
    for (let x = Math.max(0, b.x0); x <= b.x1; x++) {
      const d = desce(x);
      const fim = pos(x);
      if (x + ox < 0 || x + ox >= W) continue;
      for (let y = Math.max(0, b.y0); y <= b.y1; y++) {
        const c = b.d[y * W + x];
        if (c && y + d < fim) t.px(x + ox, y + d, c);
      }
    }
    for (const v of vapores) vapor(t, v[0] + ox, v[1] + desce(v[0]), q);
    /* espuma */
    const alva = tema.dia ? ['#efe9da', '#d3c8b0', '#b3a68a'] : ['#a3a498', '#76776c', '#4b4c44'];
    if (vel > 0.05) {
      for (let x = 50; x < 352; x++) {
        const k = (x - 50) / 302;
        const h = (1 + ruido((x + Math.floor(T * 55)) >> 1, 3) * (3 + 6 * Math.max(0, 1 - Math.abs(k - 0.88) * 5))) * vel;
        for (let j = 0; j < h; j++) if (bayer(x, j) < 0.8) t.px(x + ox, pos(x) - j + 1, alva[j > h - 2 ? 0 : 1]);
      }
      for (let i = 0; i < 90; i++) {
        const p = (T * (0.8 + ruido(i, 2) * 0.5) + ruido(i, 1)) % 1;
        if (ruido(i, 9) > p * 0.6 + (1 - vel)) t.ret(346 + ox - p * (50 + ruido(i, 3) * 60), pos(346) + 2 - Math.sin(p * 3.1) * (3 + ruido(i, 4) * 10) + p * 7, p < 0.5 ? 2 : 1, 1, alva[i % 3]);
      }
      for (let i = 0; i < 200; i++) {
        const p = (T * (0.35 + ruido(i, 12) * 0.25) + ruido(i, 11)) % 1;
        if (ruido(i, 15) > p * 0.7 + (1 - vel)) t.ret(56 + ox - p * 110, 237 + dy + (ruido(i, 13) - 0.42) * (6 + p * 18), 2 + (i % 2), 1, alva[p < 0.25 ? 0 : p < 0.6 ? 1 : 2]);
      }
      for (let x = 0; x < 330; x++) if (ruido((x + Math.floor(T * 45)) >> 2, 8) > 1 - 0.62 * vel) t.px(x + ox, 240 + dy + (330 - x) * 0.05 + Math.sin(x * 0.11 + T * 4) * 1.1, alva[1]);
    } else for (let x = 52; x < 356; x++) if (ruido((x + Math.floor(T * 3)) >> 2, 21) > 0.55) t.px(x + ox, pos(x) + 1, alva[2]);
    /* farol do teto varre a margem à noite */
    if (!tema.dia && !cafe) {
      const an = -0.02 + Math.sin(T * 0.2) * 0.12;
      const fy = 113 + desce(224);
      for (let i = 0; i < 200; i++) for (let j = -2 - i * 0.1; j <= 2 + i * 0.1; j++) t.brilho(225 + ox + i, Math.round(fy + i * (an + 0.24) + j), '#cfd6cc', 0.2 * (1 - i / 205) * (1 - Math.abs(j) / (3 + i * 0.1)));
      t.halo(224 + ox, fy, 11, 9, '#fff2cc', 0.85);
    }
    return desce;
  }

  const cena = {
    nome: 'PF no Rio Amazonas',
    detalhe: 'Polícia Federal · patrulha ribeirinha e entrada na mata',
    relogio: { x: 240, y: 9, cor: '#d9d6ca', sombra: '#05070a' },
    foco: [200, 340, 272],
    evento: { nome: 'Ver o desembarque', em: NAV - INICIO, periodo: PERIODO },
    iniciar() {
      montar();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const q = cafe ? Math.floor(s * 12) / 12 : 0;
      const T = Math.floor(tempo * 24) / 24;
      const u = (((T + INICIO) % PERIODO) + PERIODO) % PERIODO;
      const a = u - NAV;
      const p = u < NAV ? suave(NAV - 12, NAV - 1, u) + 1 - suave(0, 9, u) : 1; /* 1 = encostado */
      const vel = cafe ? 0 : u >= NAV ? 0 : Math.min(1, u / 6, (NAV - u) / 8);
      const ox = -Math.round(RECUO * p);
      const dy = 16 * (1 - p);
      const cam = andado(u) - ox;
      const vivo = T + q * 0.45;
      t.d.set(ceu.d);
      t.x0 = t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      costa(t, cam, vivo);
      rio(t, cam, vivo);
      t.faixa(margem, cam);
      vila(t, cam, vivo);
      /* lanternas entre os troncos, enquanto a equipe está lá dentro */
      if (!tema.dia && !cafe && a > 19 && a < 41) for (const n of [0, 1, 2]) {
        const k = suave(19, 21, a) - suave(39, 41, a);
        t.halo(Math.round(395 - 95 * Math.sin(((a - 19) / 22) * Math.PI) * (1 - n * 0.22) + Math.sin(a * 0.9 + n * 2) * 7), 160 + n * 7 + Math.sin(a * 1.3 + n) * 4, 20, 13, '#e6e2c4', 0.42 * k);
      }
      /* quem já pisou em terra passa por trás da proa e some na folhagem */
      if (!cafe && a > 0) for (const n of [2, 1, 3]) {
        const w = onde(n, a);
        if (w && w.x >= BORDA) policial(t, n, w, w.x + ox, CONVES - 2 * suave(BORDA, BORDA + 24, w.x), vivo);
      }
      t.faixa(frente, cam);
      bichos(t, a, u, cam, vivo);
      const desce = barco(t, vivo, a, cafe, q, ox, dy, vel);
      /* cabo amarrado no tronco */
      if (a > 1.5 && a < 62) {
        const k = suave(1.5, 3, a) - suave(60.5, 62, a);
        for (let i = 0; i <= 40 * k; i++) t.px(384 + ox + i * 0.9, 186 + desce(384) - i * 0.1 + Math.sin((i / 40) * Math.PI) * 6, '#a89a78');
      }
      boto(t, 330, 254, (a - 25) / 2.6), boto(t, 372, 256, (a - 28.4) / 2.6), boto(t, 432, 226, (u - 34) / 2.6);
    },
  };
  return cena;
})();
