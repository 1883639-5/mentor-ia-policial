/* Cena neutra: o quarto de um concurseiro, visto de costas para nós, estudando no computador. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, F5, mancha, noite, tema, ceuDia, vapor, gole } = PX;

  const NOITE = noite(0.62, 0.5, 0.5, 0.58);
  const CONT = '#06070a';
  const JUNTA = '#0a0c10';
  const PELE = ['#4a3226', '#6b4a38', '#8c654c', '#ab8062', '#c39a7a'];
  const CABELO = ['#0b0908', '#15110f', '#211b18', '#322a25', '#463b34'];
  const BLUSA = ['#141d22', '#1d2a30', '#283a41', '#344b53', '#456069'];
  const CALCA = ['#15181f', '#1f242e', '#2b323f', '#394253'];
  const PRETO = ['#0a0b0d', '#131518', '#1d2024', '#2a2e33', '#3d4349'];
  const CARAMELO = ['#4d3018', '#704823', '#966434', '#b57f48', '#cb9a62'];

  const PERIODO = 80;
  const X = 226; /* centro de quem estuda */
  const TAMPO = 178;
  const PISO = 226;
  const TX0 = 188;
  const TX1 = 312;
  const TY0 = 106;
  const TY1 = 166;

  const misto = (a, b, k) => a + (b - a) * k;
  const limita = (v, a, b) => Math.max(a, Math.min(b, v));
  const suave = (a, b, v) => {
    const k = limita((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const pulso = (a, b, v, r = 0.7) => suave(a, a + r, v) - suave(b - r, b, v);
  const tom = (r, v, i, j) => r[limita(Math.floor(v * (r.length - 1) + 0.25 + bayer(i, j) * 0.5), 0, r.length - 1)];
  function curva(p, n = 6) {
    const r = [];
    const L = p.length;
    for (let i = 0; i < L; i++) {
      const [a, b, c, d] = [p[(i + L - 1) % L], p[i], p[(i + 1) % L], p[(i + 2) % L]];
      for (let k = 0; k < n; k++) {
        const t = k / n;
        r.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t)));
      }
    }
    return r;
  }

  /* ---------- parede: anotações, calendário e quadro ---------- */
  const PAPEIS = ['#d8c65e', '#d99a57', '#8fb06a', '#7fa3bd', '#cf8791'];
  function postit(t, x, y, c, sem, texto) {
    const w = 17;
    const h = 16;
    const s = sorteio(sem * 97 + 5);
    const tor = Math.round((s() - 0.5) * 2);
    for (let j = 0; j < h; j++) {
      const d = Math.round((tor * j) / h);
      for (let i = 0; i < w; i++) t.px(x + i + d, y + j, c);
      if (j > 0) t.px(x + w + d, y + j, '#3a3833');
    }
    t.ret(x + 1 + tor, y + h, w, 1, '#3a3833');
    if (texto) t.texto(texto, x + 2, y + 2, '#2c2a26');
    for (let j = texto ? 9 : 3; j < h - 2; j += 3) t.ret(x + 2 + Math.round((tor * j) / h), y + j, 6 + Math.floor(s() * 8), 1, '#5b564a');
    /* ponta levantada */
    t.px(x + w - 1 + tor, y + h - 1, '#efe7c4');
  }
  const NOTAS = [
    [132, 62, 0, 'CF88'], [153, 60, 3, ''], [174, 64, 1, 'CP'], [195, 60, 0, ''], [216, 63, 2, 'ADM'], [238, 60, 4, ''], [260, 64, 0, 'CPP'], [282, 60, 3, 'RLM'], [304, 63, 1, ''],
    [136, 83, 2, ''], [157, 81, 0, 'LEI'], [178, 85, 4, ''], [199, 82, 3, 'INFO'], [221, 85, 0, ''], [243, 82, 1, 'PORT'], [265, 85, 2, ''], [287, 82, 0, ''], [309, 85, 4, 'REV'],
    [136, 105, 1, 'ART5'], [158, 103, 0, ''], [140, 127, 3, ''],
  ];
  const NOVO = [322, 107]; /* onde ele prende a anotação nova */

  function livros(t, x0, x1, y, sem, alto) {
    const s = sorteio(sem);
    const cs = ['#7a2f2a', '#2f4a68', '#3c5b43', '#8a6a34', '#50425f', '#8d8877', '#2a2f36', '#9a5a36'];
    let x = x0;
    while (x < x1 - 4) {
      const w = 4 + Math.floor(s() * 5);
      const h = alto - Math.floor(s() * 7);
      const c = cs[Math.floor(s() * cs.length)];
      const L = Math.min(w, x1 - x);
      if (s() > 0.9) {
        x += L;
        continue;
      }
      t.ret(x, y - h, L, h, c);
      t.ret(x, y - h, 1, h, '#1a1b1e');
      t.ret(x + 1, y - h + 3, L - 1, 1, '#c9b67a');
      t.ret(x + 1, y - 5, L - 1, 1, '#c9b67a');
      x += L;
    }
  }

  function janela(t) {
    /* vista: céu da hora, prédios e uma araucária */
    const [x0, y0, x1, y1] = [24, 66, 112, 164];
    const v = new Tela(W, H);
    if (tema.dia) ceuDia(v, 170, 31);
    else {
      v.degrade(0, 170, ['#0a0f1c', '#0d1424', '#121b2e', '#1a2438', '#263043', '#343a48']);
      for (let i = 0; i < 40; i++) v.px(x0 + ruido(i, 1) * 88, y0 + ruido(i, 2) * 60, ruido(i, 3) > 0.7 ? '#b8c0c8' : '#56616e');
      v.elipse(88, 84, 7, 7, '#d9d8c8');
      v.elipse(91, 82, 6, 6, '#16203a');
    }
    const s = sorteio(77);
    for (let x = x0 - 4; x < x1; ) {
      const w = 11 + Math.floor(s() * 9);
      const topo = 118 + Math.floor(s() * 26);
      v.ret(x, topo, w, 60, tema.dia ? '#8d9aa3' : '#141a24');
      v.ret(x, topo, 1, 60, tema.dia ? '#a9b4ba' : '#1d2531');
      for (let j = topo + 4; j < 166; j += 5) for (let i = x + 2; i < x + w - 2; i += 4) {
        const luz = s();
        v.ret(i, j, 2, 3, tema.dia ? '#6b7a85' : luz > 0.62 ? '#c79a4c' : '#0d121a');
      }
      x += w + 1;
    }
    const tronco = tema.dia ? '#4b4438' : '#07090d';
    const copa = tema.dia ? '#3f5840' : '#0a0e12';
    v.ret(43, 110, 2, 60, tronco);
    for (const [y, l] of [[108, 14], [113, 17], [119, 13]]) for (let i = -l; i <= l; i++) {
      const alt = y - Math.round((Math.abs(i) / l) ** 2 * 5);
      v.ret(43 + i, alt, 2, Math.abs(i) > l - 5 ? 4 : 2, copa);
    }
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) t.d[y * W + x] = v.d[y * W + x];
    const m = noite(0.6, 0.55, 0.56, 0.62).hex;
    const b = m('#c4bda9');
    const e = m('#8f8977');
    for (const [x, y, w, h] of [[x0 - 5, y0 - 5, 98, 5], [x0 - 5, y1, 98, 5], [x0 - 5, y0, 5, 98], [x1, y0, 5, 98], [66, y0, 4, 98]]) t.ret(x, y, w, h, b);
    t.ret(x0 - 8, y1 + 5, 104, 3, b);
    t.ret(x0 - 8, y1 + 8, 104, 1, e);
    t.ret(69, y0, 1, 98, e);
    t.ret(x0, y0, 88, 1, e);
    if (tema.dia) for (let k = 0; k < 34; k++) for (const w of [0, 1, 2, 8]) t.brilho(30 + k + w, 150 - k * 2, '#ffffff', 0.28);
    /* cortina aberta, presa dos lados */
    const pano = ['#3d4a5a', '#4b5a6c', '#5a6b7e', '#6c7e91'].map(m);
    t.ret(6, 56, 128, 3, m('#54422f'));
    for (const [a, w] of [[8, 20], [108, 18]]) for (let i = 0; i < w; i++) {
      const c = pano[limita(Math.floor(2 + Math.sin(i * 1.1) * 1.8), 0, 3)];
      t.ret(a + i, 59, 1, 122 + (i % 3 === 0 ? 1 : 0), c);
    }
  }

  let fundo;
  let frente; /* tampo da escrivaninha, para as mãos apoiarem por cima */
  function montar() {
    const t = new Tela(W, H);
    for (let y = 0; y < PISO; y++) for (let x = 0; x < W; x++) {
      const n = mancha(x / 40, y / 34) * 0.7 + bayer(x, y) * 0.3;
      t.px(x, y, n > 0.62 ? '#8f988f' : n > 0.36 ? '#878f87' : '#7f877f');
    }
    t.ret(0, PISO - 7, W, 7, '#a7a593');
    t.ret(0, PISO - 7, W, 1, '#bdbba8');
    /* assoalho de tacos */
    for (let y = PISO; y < H; y++) {
      const z = 1 + (y - PISO) / 34;
      const fila = Math.floor(Math.sqrt(y - PISO) * 1.6);
      for (let x = 0; x < W; x++) {
        const u = (x - W / 2) / z + fila * 37;
        const taco = Math.floor(u / 46);
        const n = ruido(taco, fila + 60);
        const borda = ((u % 46) + 46) % 46 < 0.9 || Math.floor(Math.sqrt(y + 1 - PISO) * 1.6) !== fila;
        t.px(x, y, borda ? '#4a3524' : ruido(Math.floor(u / 5), y) > 0.86 ? '#6d4e34' : n > 0.6 ? '#86633f' : n > 0.3 ? '#7b5a3a' : '#725336');
      }
    }
    /* tapete */
    for (let y = 240; y < H; y++) for (let x = 96; x < 366; x++) {
      const d = Math.hypot((x - 231) / 134, (y - 262) / 21);
      if (d < 1) t.px(x, y, d > 0.95 ? '#4a3f3c' : d > 0.86 ? '#a08e74' : (x + y) % 5 === 0 ? '#5c4a49' : '#665352');
    }

    /* anotações, em fileiras tortas */
    for (const [x, y, c, s] of NOTAS) postit(t, x, y, PAPEIS[c], x + y, s);
    /* calendário com os dias riscados até a prova */
    t.ret(348, 58, 36, 40, '#d6d2c4');
    t.ret(348, 58, 36, 9, '#8e3b33');
    t.texto('PROVA', 356, 60, '#eee6d2');
    for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) {
      const x = 351 + i * 5;
      const y = 70 + j * 5;
      const k = j * 6 + i;
      if (k < 17) t.px(x, y, '#a3463c'), t.px(x + 2, y, '#a3463c'), t.px(x + 1, y + 1, '#a3463c'), t.px(x, y + 2, '#a3463c'), t.px(x + 2, y + 2, '#a3463c');
      else t.ret(x, y, 3, 3, k === 26 ? '#d0a63a' : '#a9a698');
    }

    /* estante alta, à direita */
    const mad = ['#4a3626', '#5e4631', '#73573d', '#8a6a4b'];
    t.ret(396, 56, 80, 176, mad[1]);
    t.ret(400, 60, 72, 168, '#3a2a1e');
    for (const y of [92, 128, 164, 200]) t.ret(398, y, 76, 4, mad[2]), t.ret(398, y, 76, 1, mad[3]);
    t.ret(396, 56, 80, 4, mad[3]);
    t.ret(396, 56, 3, 176, mad[2]);
    t.ret(473, 56, 3, 176, mad[0]);
    livros(t, 402, 452, 92, 11, 27);
    livros(t, 402, 434, 128, 12, 28);
    livros(t, 418, 471, 164, 13, 28);
    livros(t, 402, 470, 200, 14, 29);
    /* rádio, troféu e caixas de resumos */
    t.ret(439, 110, 30, 18, '#5b3b2a');
    t.ret(439, 110, 30, 1, '#87644a');
    t.elipse(446, 120, 5, 5, '#2a2f33');
    t.elipse(446, 120, 2, 2, '#6d7478');
    t.ret(454, 113, 13, 4, '#c0ad78');
    t.ret(456, 120, 3, 3, '#1f2326'), t.ret(462, 120, 3, 3, '#1f2326');
    t.linha(464, 110, 470, 98, '#8d9295');
    t.ret(403, 146, 12, 18, '#8a7a4a');
    t.ret(405, 150, 8, 4, '#d6d2c4');
    for (const [x, c] of [[403, '#6d747a'], [426, '#7a6a55'], [449, '#6d747a']]) t.ret(x, 211, 20, 17, c), t.ret(x, 211, 20, 2, '#a19f94'), t.ret(x + 6, 217, 8, 4, '#d6d2c4');
    /* jiboia que desce do alto da estante */
    t.ret(455, 80, 14, 12, '#9a5f3f');
    t.ret(454, 79, 16, 3, '#b0724e');
    const fs = sorteio(5);
    for (let i = 0; i < 46; i++) {
      const x = 462 + (fs() - 0.5) * 24;
      const y = 77 - fs() * 12;
      t.elipse(x, y, 3, 2, fs() > 0.5 ? '#4f7a4c' : '#3b6140');
    }
    for (let i = 0; i < 15; i++) t.elipse(471 + Math.sin(i * 0.9) * 2, 82 + i * 4, 2.6, 2, i % 2 ? '#4f7a4c' : '#3b6140');

    /* escrivaninha: gaveteiro à direita, pé à esquerda */
    t.ret(134, TAMPO + 7, 8, 56, mad[1]);
    t.ret(134, TAMPO + 7, 2, 56, mad[3]);
    t.ret(140, TAMPO + 7, 180, 34, '#4b4a42');
    t.ret(140, TAMPO + 7, 180, 3, '#33322d');
    t.ret(318, TAMPO + 7, 64, 56, mad[1]);
    for (let k = 0; k < 3; k++) {
      t.ret(322, TAMPO + 11 + k * 17, 56, 15, mad[2]);
      t.ret(322, TAMPO + 11 + k * 17, 56, 1, mad[3]);
      t.ret(345, TAMPO + 17 + k * 17, 10, 2, '#2a2f33');
    }
    for (let i = 128; i < 392; i++) for (let j = 0; j < 6; j++) if (bayer(i, j) < 0.6 - j * 0.08) t.px(i, 234 + j, '#30241a');
    t.graduar(NOITE);
    janela(t);

    /* tampo e o que fica sobre ele */
    const m = new Tela(W, H);
    m.poli([[132, TAMPO - 8], [386, TAMPO - 8], [392, TAMPO + 2], [126, TAMPO + 2]], (x, y) => (ruido(x >> 3, y) > 0.8 ? '#8f6f4e' : '#99784f'));
    m.ret(126, TAMPO + 2, 266, 5, mad[1]);
    m.ret(126, TAMPO + 2, 266, 1, '#b08d63');
    m.graduar(NOITE);
    frente = m;
    if (tema.dia) {
      /* sol da janela no assoalho */
      for (let y = 230; y < H; y++) for (let x = 20; x < 170; x++) {
        const u = x - (y - 230) * 0.9;
        if (u > 24 && u < 112 && !(u > 64 && u < 70)) t.brilho(x, y, '#f0dcae', 0.42);
      }
    } else {
      /* luz do abajur na parede */
      for (const a of [t, m]) a.acender(160, 150, 150, 104, 0.75, [1.15, 0.86, 0.46]);
      t.acender(160, 176, 70, 60, 0.4, [1, 0.8, 0.45]);
    }
    fundo = t;
  }

  /* ---------- sobre a mesa ---------- */
  function abajur(t) {
    const aceso = !tema.dia;
    peca(t, CONT, (b) => {
      b.elipse(152, TAMPO - 3, 10, 3, PRETO[2]);
      b.linha(152, TAMPO - 5, 144, 152, PRETO[3], 2);
      b.linha(144, 152, 158, 138, PRETO[3], 2);
      b.elipse(144, 152, 2.4, 2.4, PRETO[4]);
      b.poli([[154, 132], [162, 134], [172, 148], [154, 152], [150, 140]], (x, y) => (y < 138 ? '#a8573a' : x > 163 ? '#c26d49' : '#8e452e'));
    });
    if (!aceso) return;
    t.poli([[155, 151], [171, 147], [169, 151], [158, 154]], '#fff0bf');
    /* cone de luz sobre a mesa */
    for (let y = 152; y < TAMPO + 2; y++) {
      const k = (y - 152) / (TAMPO - 150);
      for (let x = Math.floor(154 - k * 16); x < 172 + k * 26; x++) t.brilho(x, y, '#e9c37a', 0.3 * (1 - k * 0.45));
    }
    t.halo(163, 150, 26, 18, '#f0cf88', 0.7);
    t.halo(168, TAMPO - 1, 46, 8, '#e0b468', 0.55);
  }

  /** Questões na tela: ele lê, marca a alternativa e passa para a próxima. */
  const RESPONDE = [[0, 9.5, 2], [11, 19.5, 0], [21, 29, 4], [43, 50, 1], [52, 60, 3], [76, 200, 2]];
  function monitor(t, l, pausa) {
    peca(t, CONT, (b) => {
      b.ret(230, TY1, 40, 6, PRETO[1]);
      b.elipse(250, TAMPO - 5, 25, 3.4, PRETO[2]);
      b.ret(TX0, TY0, TX1 - TX0, TY1 - TY0 + 3, PRETO[2]);
      b.ret(TX0, TY0, TX1 - TX0, 1, PRETO[4]);
    });
    const [x0, y0, w, h] = [TX0 + 3, TY0 + 3, TX1 - TX0 - 6, TY1 - TY0 - 4];
    if (pausa) {
      /* protetor de tela: as horas passam devagar */
      t.ret(x0, y0, w, h, '#0f1a24');
      for (let i = 0; i < 34; i++) t.px(x0 + ruido(i, 51) * w, y0 + ((ruido(i, 52) * h + l * (1 + ruido(i, 53) * 2)) % h), i % 3 ? '#2a3f50' : '#5d7a8c');
      t.texto('PAUSA', x0 + w - 42, y0 + 10, '#7f9cab', F5);
    } else {
      let q = 0;
      while (q < RESPONDE.length - 1 && l >= RESPONDE[q + 1][0]) q++;
      const [ini, marca, certa] = RESPONDE[q];
      t.ret(x0, y0, w, h, '#a9b6b8');
      t.ret(x0, y0, w, 7, '#2c4358');
      t.texto('QUESTÃO ' + (41 + q), x0 + 3, y0 + 1, '#d5dde0');
      t.ret(x0 + w - 26, y0 + 2, Math.round(22 * limita((l - ini) / 9, 0, 1)), 3, '#c0a14c');
      const s = sorteio(q * 31 + 7);
      for (let j = 0; j < 4; j++) t.ret(x0 + 5, y0 + 11 + j * 4, 62 + s() * 46 - (j === 3 ? 40 : 0), 1, '#3b474f');
      for (let k = 0; k < 5; k++) {
        const y = y0 + 29 + k * 5;
        const sel = l > marca && k === certa;
        if (sel) t.ret(x0 + 3, y - 1, w - 6, 5, '#7fae86');
        t.ret(x0 + 5, y, 3, 3, sel ? '#22563a' : '#56656d');
        t.ret(x0 + 11, y + 1, 34 + s() * 56, 1, '#46535b');
      }
      /* seta do mouse a caminho da resposta */
      const vai = suave(marca - 2, marca - 0.3, l);
      const mx = Math.round(misto(x0 + 96, x0 + 8, vai) + Math.sin(l * 1.3) * 2 * (1 - vai));
      const my = Math.round(misto(y0 + 20, y0 + 30 + certa * 5, vai));
      if (l > marca - 4 && l < marca + 1.4) t.poli([[mx, my], [mx, my + 7], [mx + 5, my + 5]], '#101418');
    }
    t.halo(250, 140, 92, 52, '#3f6274', 0.32);
  }

  function objetos(t, l, caneca) {
    /* pilha de livros com post-its marcando as páginas */
    peca(t, CONT, (b) => {
      [['#6d2d28', 44, 0], ['#2f4a68', 40, 3], ['#8a6a34', 42, 1], ['#3c5b43', 36, 4]].forEach(([c, w, dx], k) => {
        const y = TAMPO - 6 - k * 6;
        b.ret(336 + dx, y - 5, w, 6, c);
        b.ret(336 + dx, y - 5, w, 1, '#8f8d80');
        b.ret(336 + dx + w - 2, y - 4, 2, 4, '#c9c3ae');
        b.ret(332 + dx + k * 2, y - 3, 5, 2, PAPEIS[(k + 1) % 5]);
      });
    });
    /* porta-lápis */
    peca(t, CONT, (b) => {
      b.ret(322, TAMPO - 15, 10, 12, '#3f5560');
      b.ret(322, TAMPO - 15, 10, 1, '#6e8792');
      for (const [i, c, a] of [[2, '#c49a3c', -1], [4, '#a5463c', 0], [6, '#5d86a5', 1], [8, '#d2cdbb', 2]]) b.linha(322 + i, TAMPO - 16, 322 + i + a, TAMPO - 25 + (i % 3), c);
    });
    /* caderno aberto, à direita do teclado */
    peca(t, CONT, (b) => {
      b.poli([[270, TAMPO - 6], [292, TAMPO - 6], [294, TAMPO + 1], [268, TAMPO + 1]], '#cfcab9');
      b.poli([[292, TAMPO - 6], [312, TAMPO - 6], [318, TAMPO + 1], [294, TAMPO + 1]], '#dad5c4');
      for (let j = 0; j < 3; j++) b.ret(272, TAMPO - 4 + j * 2, 17 - j * 3, 1, '#5b6a86'), b.ret(296, TAMPO - 4 + j * 2, 6 + ((j * 5) % 9), 1, '#5b6a86');
    });
    /* teclado, some atrás do corpo */
    peca(t, CONT, (b) => b.poli([[184, TAMPO - 5], [264, TAMPO - 5], [267, TAMPO + 1], [181, TAMPO + 1]], (x, y) => ((x + y) % 3 === 0 ? PRETO[1] : PRETO[3])));
    if (caneca) {
      peca(t, CONT, (b) => xicara(b, 176, TAMPO - 6, 0));
      if (l % 80 < 34) vapor(t, 176, TAMPO - 11, l);
    }
  }
  function xicara(b, x, y, inc) {
    x = Math.round(x);
    y = Math.round(y);
    b.ret(x - 4, y - 5, 9, 10, '#b7b1a0');
    b.ret(x - 4, y - 5, 2, 10, '#8b8678');
    b.ret(x - 4, y - 5, 9, 1, inc ? '#d8d2c0' : '#3a2417');
    b.ret(x - 1, y - 2, 4, 3, '#a5483c');
    b.linha(x - 6, y - 2, x - 6, y + 2, '#b7b1a0');
    b.px(x - 5, y - 3, '#b7b1a0');
    b.px(x - 5, y + 3, '#b7b1a0');
  }

  /* ---------- o estudante, de costas ---------- */
  /** `giro` de -1 (perfil para a janela) a 1; `sobe` 1 em pé; `e` e `d` são [cotovelo, mão] a partir do centro dos ombros. */
  function cabeca(b, cx, cy, giro, boca) {
    const s = giro < 0 ? -1 : 1;
    const a = Math.abs(giro);
    const q = (k, l, c) => k.poli(curva(l.map(([u, v]) => [cx + u * s, cy + v]), 5), c);
    peca(b, CONT, (k) => {
      const perfil = a > 0.6;
      const meio = a > 0.2;
      k.elipse(cx, cy, perfil ? 11 : 10.4, 13, (i, j) => tom(PELE, 0.45 + (i - cx) / 40 - (j - cy) / 60, i, j));
      if (perfil) {
        q(k, [[0, -8], [9.6, -7.4], [11, -2.4], [14.2, 2], [11.8, 3.8], [12.4, 6.6], [10, 11.4], [4, 13], [-2, 10]], (i, j) => tom(PELE, 0.62 - (j - cy) / 50, i, j));
        k.ret(cx + (s > 0 ? 7 : -9), cy - 1, 3, 2, '#17110e');
        k.ret(cx + (s > 0 ? 6 : -10), cy - 4, 5, 1, CABELO[1]);
        k.ret(cx + (s > 0 ? 9 : -11), cy + 6, 3, boca ? 2 : 1, PELE[0]);
      } else if (meio) q(k, [[6, -5], [10.6, -3], [11.8, 2], [10, 8], [5, 10.6]], PELE[2]);
      const cab = (i, j) => tom(CABELO, 0.45 + (ruido(i, j >> 1) - 0.5) * 0.45 - (j - cy) / 60 + (i - cx) / 60, i, j);
      if (perfil) q(k, [[-11.6, -3], [-9, -11], [0, -15.4], [9, -12.4], [12, -7], [8, -6.6], [4, -5], [1.4, 1], [-2, 4], [-5, 9], [-10, 5]], cab);
      else k.poli(curva([[-11.2, 1], [-11, -7], [-6, -14], [1, -15.8], [7, -13.6], [11, -7], [11.2, 1], [8, 8.6], [0, 10], [-8, 8.6]].map(([u, v]) => [cx + u, cy + v])), cab);
      if (!perfil) {
        if (!meio || s > 0) k.ret(cx - (meio ? 9 : 12), cy - 1, 2, 5, PELE[1]);
        if (!meio || s < 0) k.ret(cx + (meio ? 8 : 11), cy - 1, 2, 5, PELE[3]);
      } else k.elipse(cx - s, cy + 1, 2.2, 3.4, PELE[3]), k.px(cx - s, cy + 1, PELE[1]);
    });
  }

  function estudante(t, l, o) {
    const x = X + (o.x || 0);
    const r = o.resp;
    const S = Math.round(misto(196, 160, o.sobe)) - r; /* altura dos ombros */
    peca(t, CONT, (b) => {
      if (o.sobe > 0.02) {
        /* em pé: quadril e pernas atrás da cadeira */
        for (const s of [-1, 1]) peca(b, JUNTA, (k) => {
          k.membro(x + 9 * s, S + 62, 11, x + 10 * s, S + 88, 8.6, CALCA, 0.4);
          k.membro(x + 10 * s, S + 88, 8.6, x + 11 * s, 252, 6.4, CALCA, 0.4);
          k.membro(x + 11 * s, 254, 5, x + 12 * s, 257, 4.6, ['#6b6a64', '#8c8a82', '#aaa89e', '#c5c3b8']);
        });
      }
      const braco = (s, [ex, ey], [mx, my], caneta) => {
        const px = x + 25 * s;
        const py = S + 5;
        const [EX, EY, MX, MY] = [x + ex, S + ey, x + mx, S + my];
        peca(b, JUNTA, (k) => {
          k.membro(misto(EX, MX, 0.88), misto(EY, MY, 0.88), 4, MX, MY, 4.6, PELE);
          if (caneta) k.linha(MX - 1, MY + 3, MX + 4, MY - 8, '#b98b34', 2);
        });
        peca(b, JUNTA, (k) => {
          k.membro(EX, EY, 7, misto(EX, MX, 0.84), misto(EY, MY, 0.84), 5.4, BLUSA, 0.4);
          k.membro(px, py, 9.4, EX, EY, 7.4, BLUSA, 0.4);
        });
      };
      const depois = [];
      for (const [s, p] of [[-1, o.e], [1, o.d]]) {
        const f = () => {
          if (p.item === 'xicara') peca(b, CONT, (k) => xicara(k, x + p[1][0] + 5 * s, S + p[1][1] - 4, p.inc));
          if (p.item === 'nota') b.ret(x + p[1][0] - 2, S + p[1][1] - 15, 16, 14, PAPEIS[0]), b.ret(x + p[1][0], S + p[1][1] - 11, 10, 1, '#5b564a');
          braco(s, p[0], p[1], p.item === 'caneta');
        };
        if (p.cima) depois.push(f);
        else f();
      }
      /* pescoço e tronco de moletom, com o capuz caído nas costas */
      const inc = o.vai || 0;
      const cx = x + inc * 3 + o.giro * 1.4;
      const cy = S - 25 + (o.baixa || 0) * 4;
      b.membro(x + inc, S - 1, 7, cx, cy + 9, 6.4, PELE);
      peca(b, JUNTA, (k) => {
        k.poli(curva([[x - 9, S - 10], [x - 20, S - 5], [x - 31, S + 3], [x - 33, S + 16], [x - 29, S + 34], [x - 27, S + 62], [x + 27, S + 62], [x + 29, S + 34], [x + 33, S + 16], [x + 31, S + 3], [x + 20, S - 5], [x + 9, S - 10]]), (i, j) => {
          const u = (i - x) / 30;
          const v = j - S;
          let c = 0.5 + u * 0.24 - u * u * 0.16 + (v < 4 ? 0.14 : 0);
          c += Math.sin(v * 0.4 + u * 5) * 0.07 * suave(26, 44, v);
          c -= Math.exp(-(((u - 0.02) / 0.06) ** 2)) * 0.08;
          return tom(BLUSA, c, i, j);
        });
        /* capuz */
        k.poli(curva([[x - 14, S - 7], [x, S - 10], [x + 14, S - 7], [x + 17, S + 4], [x + 9, S + 17], [x, S + 21], [x - 9, S + 17], [x - 17, S + 4]]), (i, j) => tom(BLUSA, 0.62 + (i - x) / 60 - (j - S) / 46, i, j));
        k.linha(x - 15, S + 5, x - 8, S + 16, BLUSA[0]);
        k.linha(x - 8, S + 16, x, S + 20, BLUSA[0]);
        k.linha(x, S + 20, x + 8, S + 16, BLUSA[0]);
        k.linha(x + 8, S + 16, x + 15, S + 5, BLUSA[0]);
      });
      if (o.atras) for (const f of depois.splice(0)) f();
      cabeca(b, Math.round(cx), Math.round(cy), o.giro, o.boca);
      for (const f of depois) f();
    }, tema.dia ? '#c9c4b2' : '#a07c4e', 0.22);
  }

  function cadeira(t, dx) {
    const x = X + Math.round(dx);
    peca(t, CONT, (b) => {
      b.ret(x - 2, 244, 5, 14, PRETO[3]);
      for (const [a, y] of [[-24, 262], [24, 262], [-10, 266], [12, 266]]) b.linha(x, 256, x + a, y, PRETO[3], 3), b.elipse(x + a, y + 2, 3, 2.6, PRETO[1]);
      b.poli(curva([[x - 27, 214], [x - 20, 209], [x, 207], [x + 20, 209], [x + 27, 214], [x + 25, 236], [x + 18, 244], [x - 18, 244], [x - 25, 236]]), (i, j) => tom(PRETO, 0.5 + (i - x) / 90 - (j - 209) / 90 + (j < 212 ? 0.3 : 0), i, j));
      b.linha(x - 20, 226, x + 20, 226, PRETO[1]);
      b.linha(x - 20, 227, x + 20, 227, PRETO[3]);
      b.ret(x - 27, 244, 54, 5, PRETO[2]);
      b.ret(x - 27, 244, 54, 1, PRETO[4]);
    });
  }

  function mochila(t) {
    peca(t, CONT, (b) => {
      const c = ['#2c2632', '#3d3444', '#51465a', '#665a70'];
      b.poli(curva([[334, 262], [331, 240], [338, 226], [352, 222], [366, 226], [373, 240], [370, 262]]), (x, y) => tom(c, 0.55 + (x - 352) / 70 - (y - 240) / 90, x, y));
      b.poli([[338, 244], [366, 244], [365, 261], [339, 261]], c[1]);
      b.linha(338, 244, 366, 244, c[3]);
      b.ret(350, 246, 4, 3, '#b09a5a');
      b.linha(346, 223, 349, 217, c[2], 2), b.linha(349, 217, 355, 217, c[2], 2), b.linha(355, 217, 358, 223, c[2], 2);
    });
  }

  /** O caramelo: enroscado no tapete; ergue a cabeça e balança o rabo de vez em quando. No descanso, senta ao lado. */
  function cachorro(t, l, sentado) {
    const x = 126;
    const y = 262;
    for (let i = -30; i <= 30; i++) for (let j = -3; j <= 4; j++) t.brilho(x + i, y + j, '#050506', 0.7 * (1 - Math.hypot(i / 31, j / 4.6)));
    const resp = Math.sin(l * 1.7) > 0 ? 1 : 0;
    const cabecaDe = (b, cx, cy, olhos, orelha) => {
      peca(b, CONT, (k) => {
        k.poli([[cx - 6, cy - 4], [cx - 9, cy + 1 - orelha * 7], [cx - 5, cy + 5 - orelha * 5], [cx - 1, cy - 4]], CARAMELO[1]);
        k.elipse(cx, cy, 7, 6, (i, j) => tom(CARAMELO, 0.65 + (i - cx) / 40 - (j - cy) / 24, i, j));
        k.poli(curva([[cx + 3, cy - 2], [cx + 10, cy], [cx + 13, cy + 2.4], [cx + 10, cy + 5], [cx + 3, cy + 5]]), (i, j) => (j > cy + 3 ? CARAMELO[4] : CARAMELO[3]));
        k.ret(cx + 12, cy, 2, 2, '#0c0a09');
        if (olhos) k.ret(cx + 4, cy - 2, 2, 2, '#0c0a09');
        else k.ret(cx + 3, cy - 1, 3, 1, CARAMELO[0]);
      });
    };
    peca(t, CONT, (b) => {
      if (sentado) {
        const r = Math.round(Math.sin(l * 9) * 3 * (l % 12 < 7 ? 1 : 0.2));
        b.membro(x - 14, y - 4, 3, x - 26, y - 9 - r, 2, CARAMELO);
        peca(b, JUNTA, (k) => k.membro(x - 7, y - 10, 10, x + 6, y - 27 - resp, 8, CARAMELO));
        peca(b, JUNTA, (k) => {
          k.membro(x - 8, y - 6, 7, x + 2, y - 2, 3.4, CARAMELO);
          k.membro(x + 8, y - 24, 4.6, x + 9, y - 2, 2.6, CARAMELO);
          k.membro(x + 9, y - 1, 2.6, x + 13, y - 1, 2.2, CARAMELO);
        });
        b.poli([[x + 4, y - 30], [x + 13, y - 32], [x + 13, y - 28], [x + 5, y - 26]], '#8e3b33');
        cabecaDe(b, x + 11, y - 38 - resp, l % 4.7 > 0.2, l % 9 > 7.6 ? 0.8 : 0);
        return;
      }
      const ergue = pulso(27, 41, l, 1.2) + pulso(63, 74, l, 1.2); /* ouve a cadeira e olha */
      const rabo = Math.round(Math.sin(l * 8) * 2 * ergue);
      b.poli(curva([[x - 25, y - 3], [x - 23, y - 13], [x - 12, y - 19 - resp], [x + 4, y - 18 - resp], [x + 16, y - 12], [x + 20, y - 2], [x + 8, y + 2], [x - 16, y + 2]]), (i, j) => tom(CARAMELO, 0.62 + (i - x) / 90 - (j - y + 10) / 26, i, j));
      b.membro(x - 24, y - 2, 3, x - 4, y + 1 - rabo, 2.2, CARAMELO);
      b.linha(x - 10, y - 14, x - 4, y - 4, CARAMELO[1]);
      peca(b, JUNTA, (k) => k.membro(x + 8, y - 1, 2.8, x + 26, y + 1, 2.4, CARAMELO));
      if (ergue > 0.1) b.membro(x + 12, y - 9, 6, x + 16, y - 9 - 9 * ergue, 5, CARAMELO);
      cabecaDe(b, x + 17, y - 5 - 13 * ergue, ergue > 0.6 && l % 3.6 > 0.2, ergue > 0.6 && l % 5 > 4 ? 0.8 : 0);
    });
  }

  /* ---------- roteiro ---------- */
  const lerp = (a, b, k) => a.map((p, i) => p.map((v, j) => misto(v, b[i][j], k)));
  const DIGITA = [[-39, 20], [-22, -19]];
  const DIGITAD = [[39, 20], [22, -19]];
  const MOUSE = [[42, 18], [38, -19]];
  const ESCREVE = [[45, 14], [58, -18]];
  const ESPREGUICA = [[42, -22], [11, -34]];
  const COLA = [[46, -14], [88, -36]];
  const XICARA = [[-43, 22], [-38, -4]];
  const GOLE = [[-42, 14], [-15, -14]];

  function desenhar(t, tempo, s) {
    const pausa = s !== undefined;
    const l = Math.floor((((pausa ? s : tempo) % PERIODO) + PERIODO) % PERIODO * 12) / 12;
    t.d.set(fundo.d);
    t.x0 = 0;
    t.y0 = 0;
    t.x1 = W - 1;
    t.y1 = H - 1;
    /* na janela: avião de noite, passarinhos de dia */
    if (tema.dia) {
      const p = (l * 5) % 130;
      if (p < 86) for (const [dx, dy] of [[0, 0], [7, 4], [12, -1]]) {
        const bx = Math.round(26 + p + dx);
        if (bx > 25 && bx < 108 && (bx < 65 || bx > 70)) t.px(bx, 84 + dy, '#2f3a42'), t.px(bx - 1, 83 + dy - (Math.floor(l * 5 + dx) % 2), '#2f3a42'), t.px(bx + 1, 83 + dy - (Math.floor(l * 5 + dx) % 2), '#2f3a42');
      }
    } else {
      const p = 110 - ((l * 3) % 120);
      if (p > 25 && (p < 65 || p > 70)) t.px(p, 78, l % 1.6 < 0.3 ? '#e0563f' : '#9aa3a8');
      if (Math.floor(l / 7) % 2) t.ret(33, 141, 2, 3, '#c79a4c');
    }
    monitor(t, l, pausa);
    t.colar(frente, 0, 0);
    abajur(t);
    objetos(t, l, !pausa);
    mochila(t);

    const resp = Math.sin(l * 1.5) > 0 ? 1 : 0;
    const colado = !pausa && l > 35.6 && l < 69;
    if (colado) postit(t, NOVO[0], NOVO[1], PAPEIS[0], 9, 'OK');
    cachorro(t, l, pausa);

    if (pausa) {
      /* recosta na cadeira com a caneca, olhando a janela */
      const g = Math.min(1, gole(l % 64, 0));
      const c = l % 64;
      const olha = c > 14 && c < 19 ? -0.4 : c > 34 && c < 38 ? 0 : -0.85;
      const e = lerp(XICARA, GOLE, g);
      e.item = 'xicara';
      e.inc = g > 0.6;
      e.cima = true;
      e.atras = true;
      const nuca = pulso(24, 29.4, c) + pulso(53.5, 58.4, c);
      const d = lerp(DIGITAD, ESPREGUICA, nuca);
      if (nuca < 0.05) d[1] = [30, 28], d[0] = [38, 26];
      d.cima = nuca > 0.3;
      estudante(t, l, { resp, sobe: 0, e, d, giro: g > 0.15 ? -0.85 : olha, baixa: -0.3 * g, atras: false });
      if (g < 0.2) vapor(t, X - 43, 184 - resp, l);
      cadeira(t, 0);
      return;
    }

    /* estuda, marca, espreguiça, prende uma anotação, escreve no caderno e, com o tema vencido, tira a anotação */
    const pe1 = suave(31.6, 33, l) - suave(37, 38.6, l);
    const pe2 = suave(66, 67.4, l) - suave(70.6, 72.2, l);
    const pe = pe1 + pe2;
    const cola = pulso(33, 37.2, l, 0.9) + pulso(67.4, 70.6, l, 0.8);
    const mouse = RESPONDE.reduce((a, [, m]) => a + pulso(m - 2.6, m + 1.2, l, 0.5), 0);
    const escreve = pulso(38.8, 43.6, l) + pulso(60.8, 65.4, l);
    const alonga = pulso(22, 27, l, 0.9);
    const toca = [Math.round(ruido(Math.floor(l * 8), 3) * 2), Math.round(ruido(Math.floor(l * 8), 4) * 2)];
    const livre = mouse + escreve + alonga + pe < 0.1;
    let e = lerp(DIGITA, ESPREGUICA.map(([a, b]) => [-a, b]), alonga);
    let d = lerp(lerp(lerp(DIGITAD, MOUSE, mouse), ESCREVE, escreve), ESPREGUICA, alonga);
    if (livre && l % 6 < 4.6) (e[1][1] -= toca[0]), (d[1][1] -= toca[1]);
    if (mouse > 0.9) d[1][0] += Math.sin(l * 3) * 2;
    if (escreve > 0.9) (d[1][0] += (l * 6) % 7), (d[1][1] += Math.floor(l * 6) % 2);
    if (pe > 0) {
      e = lerp(e, [[-33, 28], [-24, 50]], pe);
      d = lerp(lerp(d, [[33, 28], [26, 46]], pe), COLA, cola);
      if ((l > 32 && l < 35.6) || (l > 69 && l < 70.6)) d.item = 'nota';
    }
    if (escreve > 0.4) d.item = 'caneta';
    e.cima = alonga > 0.3;
    d.cima = alonga > 0.3;
    const olhaJanela = pulso(12.6, 15.8, l) + pulso(54, 56.6, l);
    const giro = misto(misto(0, -0.8, olhaJanela), 0.5, Math.max(escreve, cola));
    estudante(t, l, { resp, sobe: pe, x: 14 * pe, vai: escreve, e, d, giro, baixa: escreve - 0.5 * alonga });
    cadeira(t, 0);
  }

  const cena = {
    nome: 'Quarto do concurseiro',
    detalhe: 'Cena neutra · estudando no quarto, com as anotações na parede',
    relogio: { x: 240, y: 9, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#a8a596' },
    foco: [120, 330, 206], /* em pé: de onde a onde a vista passeia e onde para no café */
    evento: { nome: 'Ver a anotação', em: 30.5, periodo: PERIODO },
    iniciar() {
      montar();
    },
    desenhar,
  };
  return cena;
})();
