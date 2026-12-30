/* Delegado da Polícia Civil do Paraná: trabalha no computador, analisa o mural do caso, toma um café e volta. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, F5, noite, tema, ceuDia, gole, sombraNoChao } = PX;

  const NOITE = noite(0.55, 0.36, 0.38, 0.45);
  const CONT = '#06070a';
  const JUNTA = '#0a0c0f';
  /* polo preta: de dia os tons partem de mais baixo, para não virar cinza */
  let POLO;
  let POLOL;
  function tingir() {
    POLO = tema.dia ? ['#030405', '#07090a', '#0c0e10', '#131619', '#1e2327'] : ['#0b0d0f', '#13161a', '#1b1f23', '#262b30', '#363d43'];
    POLOL = tema.dia ? ['#020303', '#050607', '#090a0c', '#0e1012', '#15181b'] : ['#08090b', '#0e1013', '#15181b', '#1c2024', '#272c31'];
  }
  const CALCA = ['#352f25', '#4a4233', '#5f5542', '#756a53', '#8a7e64'];
  const CALCAL = ['#28241c', '#383227', '#494132', '#5a503f', '#6a604b'];
  const BOTA = ['#14100c', '#211a14', '#30261d', '#413429'];
  const PELE = ['#6e4733', '#8d5f45', '#ad7b5b', '#c69876'];
  const CABELO = ['#0f0c0a', '#1a1512', '#2a221d'];

  const CHAO = 212; /* encontro da parede com o piso */
  const misto = (a, b, k) => a + (b - a) * k;
  const suave = (a, b, v) => {
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  const pulso = (a, b, v, r = 0.6) => suave(a, a + r, v) - suave(b - r, b, v);

  /* ---------- a sala ---------- */
  let sala;

  function onda(x, y, e) {
    const i = Math.floor(x / e);
    const j = Math.floor(y / e);
    const s = (v) => v * v * (3 - 2 * v);
    const u = s(x / e - i);
    const v = s(y / e - j);
    return misto(misto(ruido(i, j), ruido(i + 1, j), u), misto(ruido(i, j + 1), ruido(i + 1, j + 1), u), v);
  }

  /** Letras em dobro, para o letreiro. */
  function dobro(t, s, x, y, c) {
    const m = new Tela(60, 12);
    m.texto(s, 0, 0, '#ffffff', F5);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 60; i++) if (m.ler(i, j)) t.ret(x + i * 2, y + j * 2, 2, 2, c);
  }

  /** Escudo dourado da corporação, simplificado. */
  function escudo(t, x, y) {
    const f = [[x - 11, y - 12], [x - 5, y - 12], [x, y - 15], [x + 5, y - 12], [x + 11, y - 12], [x + 11, y + 4], [x + 7, y + 11], [x, y + 15], [x - 7, y + 11], [x - 11, y + 4]];
    t.poli(f, '#c9ae72');
    t.poli(f.map(([a, b]) => [x + (a - x) * 0.84, y + (b - y) * 0.84]), '#b3955a');
    t.ret(x - 9, y - 9, 18, 4, '#d9c390');
    t.ret(x - 7, y - 8, 14, 1, '#4b3d22');
    t.ret(x - 7, y + 7, 14, 3, '#d9c390');
    t.ret(x - 5, y + 8, 10, 1, '#4b3d22');
    t.ret(x - 6, y - 3, 1, 7, '#3f6b3c');
    t.ret(x + 5, y - 3, 1, 7, '#3f6b3c');
    t.ret(x - 3, y - 4, 7, 3, '#3f6da0');
    t.ret(x - 3, y - 1, 7, 4, '#a8382c');
    t.ret(x - 2, y + 3, 5, 1, '#a8382c');
    t.ret(x, y - 1, 1, 4, '#e3dccb');
  }

  /* contorno do estado, em longitude e latitude */
  const PARANA = [[54.6, 25.6], [54.3, 24.1], [53.6, 23.3], [53.1, 22.65], [52, 22.5], [51, 22.75], [50.2, 22.95], [49.7, 23.2], [49.55, 23.9], [49.2, 24.7], [48.6, 24.7], [48, 25.25], [48.5, 25.95], [49.5, 26.15], [50.4, 26.1], [51, 26.3], [51.4, 26.65], [52.5, 26.45], [53.6, 26.25], [53.8, 25.7], [54.2, 25.6]].map(([o, s]) => [(54.6 - o) / 6.6, (s - 22.5) / 4.2]);
  const sombraChao = (t, x, y, w, h) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) t.brilho(x + i, y + j, '#1a120c', 0.75 * (1 - Math.abs(j / h - 0.4) * 1.5) * Math.min(1, i / 6, (w - i) / 6));
  };
  const MX = 206;
  const MY = 76;
  const MW = 152;
  const MH = 82;

  function foto(t, x, y, w, h, tipo) {
    t.ret(x + 1, y + 1, w, h, '#6b5536');
    t.ret(x, y, w, h, '#dad6cc');
    t.ret(x + 1, y + 1, w - 2, h - 3, '#6e7376');
    const cx = x + w / 2;
    if (tipo === 'rosto') {
      t.elipse(cx, y + h * 0.4, w * 0.18, h * 0.2, '#b9b6ae');
      t.ret(cx - w * 0.18, y + h * 0.18, w * 0.36, 2, '#23262a');
      t.ret(cx - w * 0.3, y + h * 0.64, w * 0.6, h * 0.36 - 2, '#2c3034');
    } else if (tipo === 'carro') {
      t.ret(x + 3, y + h - 8, w - 6, 3, '#26292d');
      t.ret(x + 5, y + h - 10, w - 11, 2, '#3a3f44');
      t.ret(x + 4, y + h - 5, 2, 1, '#101214');
      t.ret(x + w - 6, y + h - 5, 2, 1, '#101214');
    } else {
      t.ret(x + 3, y + 4, 5, h - 7, '#3b4045');
      t.ret(x + 9, y + 6, w - 13, h - 9, '#4c5257');
      t.ret(x + 4, y + 6, 1, 1, '#c9c4b2');
    }
  }
  function bilhete(t, x, y, w, h, c, s) {
    t.ret(x + 1, y + 1, w, h, '#6b5536');
    t.ret(x, y, w, h, c);
    for (let j = 2; j < h - 1; j += 2) t.ret(x + 1, y + j, 2 + Math.floor(ruido(x + s, y + j) * (w - 3)), 1, '#5f5a4a');
  }

  function mural(t) {
    t.ret(MX - 4, MY - 4, MW + 8, MH + 8, '#4a3626');
    t.ret(MX - 4, MY - 4, MW + 8, 1, '#7c6048');
    t.ret(MX - 2, MY - 2, MW + 4, MH + 4, '#2c2018');
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) t.px(MX + x, MY + y, ruido(x, y) > 0.86 ? '#8a6a45' : ruido(x + 9, y) < 0.1 ? '#b8946a' : '#a27f57');
    /* mapa do Paraná */
    t.ret(MX + 41, MY + 14, 72, 52, '#7a6040');
    t.ret(MX + 40, MY + 13, 72, 52, '#d3cba9');
    const P = (u, v) => [MX + 44 + u * 64, MY + 17 + v * 43];
    t.poli(PARANA.map(([u, v]) => P(u, v)), (x, y) => (ruido(x >> 2, y >> 2) > 0.6 ? '#b3b274' : '#c2bd80'));
    for (let i = 0; i < PARANA.length; i++) t.linha(...P(...PARANA[i]), ...P(...PARANA[(i + 1) % PARANA.length]), '#6f6a45');
    t.linha(...P(0.04, 0.72), ...P(0.48, 0.69), '#8f8a5c');
    t.linha(...P(0.48, 0.69), ...P(0.96, 0.7), '#8f8a5c');
    t.linha(...P(0.52, 0.19), ...P(0.81, 0.7), '#8f8a5c');
    /* ficha do caso */
    t.ret(MX + 55, MY + 3, 42, 11, '#7a6040');
    t.ret(MX + 54, MY + 2, 42, 11, '#e6dfc9');
    t.texto('SIGILOSO', MX + 60, MY + 5, '#a52a20');
    foto(t, MX + 5, MY + 5, 17, 20, 'rosto');
    foto(t, MX + 5, MY + 33, 17, 20, 'rosto');
    foto(t, MX + 126, MY + 6, 17, 20, 'rosto');
    foto(t, MX + 120, MY + 34, 25, 17, 'carro');
    foto(t, MX + 8, MY + 60, 25, 17, 'casa');
    const am = '#d8bd62';
    const la = '#c9713f';
    const br = '#dcd8ca';
    for (const [i, [x, y, w, h, c]] of [[26, 8, 11, 12, am], [27, 25, 10, 11, la], [26, 41, 11, 13, br], [38, 68, 13, 11, am], [55, 68, 11, 11, la], [70, 69, 14, 10, br], [88, 68, 11, 11, am], [103, 67, 13, 12, br], [115, 7, 9, 12, am], [114, 22, 10, 10, la], [121, 57, 12, 12, am], [136, 56, 11, 14, br]].entries()) bilhete(t, MX + x, MY + y, w, h, c, i);
    /* linha vermelha ligando os pontos */
    const nos = { a: [MX + 13, MY + 6], b: [MX + 13, MY + 34], c: [MX + 134, MY + 7], d: [MX + 132, MY + 35], e: [MX + 20, MY + 61], m: P(0.81, 0.7), n: P(0.52, 0.19), o: P(0.05, 0.72), q: P(0.48, 0.69) };
    for (const [i, j] of ['an', 'bo', 'cm', 'dm', 'eq', 'nm', 'oq', 'qm', 'ab']) t.linha(...nos[i], ...nos[j], '#b02a20');
    for (const k of Object.keys(nos)) t.ret(nos[k][0] - 1, nos[k][1] - 1, 2, 2, '#e0503c');
  }

  const JX = 384;
  const JY = 74;
  const JW = 76;
  const JH = 58;
  function janela(t) {
    /* vista: prédios e uma araucária */
    const v = new Tela(W, H);
    const s = sorteio(61);
    if (tema.dia) ceuDia(v, 150, 12);
    else v.degrade(60, 134, ['#080b11', '#0b1017', '#11171f', '#1a2027', '#26292b']);
    for (let x = JX - 4; x < JX + JW; ) {
      const w = 9 + s() * 9;
      const h = 12 + s() * 24;
      v.ret(x, JY + JH - h, w, h, tema.dia ? ['#8b979d', '#9ca5a7', '#7e8b93'][Math.floor(s() * 3)] : '#0c1016');
      for (let j = 3; j < h - 2; j += 4) for (let i = 2; i < w - 2; i += 3) {
        const a = s();
        if (tema.dia) v.px(x + i, JY + JH - h + j, '#5f6d77');
        else if (a > 0.6) v.px(x + i, JY + JH - h + j, a > 0.9 ? '#8a9aa3' : '#8d7442');
      }
      x += Math.round(w);
    }
    const ax = JX + 52;
    const c = tema.dia ? ['#2f4436', '#425c46'] : ['#07090c', '#0b0f12'];
    v.ret(ax, JY + 22, 2, 40, tema.dia ? '#4a3b30' : '#07090c');
    for (let k = 0; k < 4; k++) for (let i = -15 + k * 3; i <= 15 - k * 3; i++) {
      const y = JY + 34 - k * 4 - Math.round((Math.abs(i) / 15) ** 2 * 5) + (k === 0 ? 0 : 1);
      v.px(ax + i, y, c[0]);
      if (Math.abs(i) > 5 - k) v.px(ax + i, y - 1, c[1]);
    }
    for (let y = JY; y < JY + JH; y++) for (let x = JX; x < JX + JW; x++) t.px(x, y, v.ler(x, y) || '#0b0f14');
    /* persiana recolhida até o meio e caixilho */
    const claro = tema.dia ? '#d6d2c6' : '#4d4f50';
    const escuro = tema.dia ? '#a9a598' : '#2b2e31';
    for (let y = 0; y < 14; y++) t.ret(JX, JY + y, JW, 1, y % 3 === 2 ? escuro : claro);
    t.ret(JX, JY + 14, JW, 2, escuro);
    t.ret(JX + JW - 6, JY + 14, 1, 22, escuro);
    const q = tema.dia ? ['#c9c5ba', '#8f8b80'] : ['#54565a', '#2c2f33'];
    t.ret(JX - 4, JY - 4, JW + 8, 4, q[0]);
    t.ret(JX - 4, JY + JH, JW + 8, 5, q[0]);
    t.ret(JX - 4, JY + JH + 5, JW + 8, 1, q[1]);
    t.ret(JX - 4, JY, 4, JH, q[0]);
    t.ret(JX + JW, JY, 4, JH, q[0]);
    t.ret(JX + 37, JY + 16, 2, JH - 16, q[1]);
  }

  /* mesa: tampo na altura do cotovelo de quem está sentado */
  const TAMPO = 191;
  function mesa(t) {
    sombraChao(t, 88, 235, 116, 13);
    t.ret(102, TAMPO + 6, 66, 38, '#5a4433');
    t.ret(98, TAMPO + 6, 4, 52, '#6d543f');
    t.ret(168, TAMPO + 6, 30, 51, '#7f644c');
    for (const y of [9, 24, 39]) {
      t.ret(170, TAMPO + y, 26, 13, '#8f7257');
      t.ret(170, TAMPO + y, 26, 1, '#a6886a');
      t.ret(179, TAMPO + y + 5, 8, 2, '#3f4346');
    }
    t.poli([[98, TAMPO - 4], [197, TAMPO - 4], [202, TAMPO + 2], [92, TAMPO + 2]], '#b59a7d');
    t.ret(92, TAMPO + 2, 110, 4, '#93775b');
    t.ret(92, TAMPO + 5, 110, 1, '#604937');
    /* inquéritos empilhados */
    const s = sorteio(5);
    for (let k = 0; k < 6; k++) {
      const x = 175 + Math.round(s() * 3);
      t.ret(x, TAMPO - 4 - k * 3, 21, 3, ['#c7b78e', '#a9bcc0', '#cfc7ae', '#b98f5d'][k % 4]);
      t.ret(x, TAMPO - 2 - k * 3, 21, 1, '#7a705a');
    }
    /* teclado, mouse e base do monitor */
    t.poli([[101, TAMPO - 3], [121, TAMPO - 3], [120, TAMPO], [98, TAMPO]], '#25282c');
    for (let x = 101; x < 119; x += 2) t.px(x, TAMPO - 2, '#555b61');
    t.poli([[144, TAMPO - 3], [166, TAMPO - 3], [169, TAMPO], [146, TAMPO]], '#2d3135');
    t.ret(155, TAMPO - 11, 4, 9, '#3a3f44');
  }

  /* aparador do café */
  const APX = 408;
  function aparador(t) {
    sombraChao(t, APX - 6, 228, 80, 11);
    t.ret(APX, 188, 68, 44, '#b3a892');
    t.ret(APX - 2, 185, 72, 4, '#d3c9b4');
    t.ret(APX - 2, 188, 72, 1, '#857b68');
    for (const x of [2, 35]) {
      t.ret(APX + x, 192, 31, 37, '#c4b9a3');
      t.ret(APX + x, 192, 31, 1, '#dbd2bf');
      t.ret(APX + x + (x === 2 ? 26 : 3), 206, 2, 8, '#54585b');
    }
    t.ret(APX, 231, 68, 3, '#5f584b');
    /* cafeteira */
    t.ret(APX + 5, 158, 20, 27, '#23272b');
    t.ret(APX + 5, 158, 20, 1, '#4c5358');
    t.ret(APX + 7, 160, 16, 6, '#343a3f');
    t.ret(APX + 6, 169, 13, 14, '#14171a');
    t.ret(APX + 10, 167, 4, 3, '#4c5358');
    t.ret(APX + 5, 183, 17, 2, '#4c5358');
    t.ret(APX + 20, 170, 3, 11, '#5d6f78');
    /* xícaras e açúcar */
    for (const x of [29, 35]) t.ret(APX + x, 181, 5, 4, '#d8d5ca'), t.ret(APX + x, 184, 5, 1, '#8f8c82');
    t.ret(APX + 42, 178, 5, 7, '#8f5b3a');
    /* bandeiras de mesa: Brasil e Paraná */
    t.ret(APX + 50, 183, 16, 2, '#4a3423');
    for (const [x, c, d] of [[53, '#2f7a4c', '#d5b545'], [61, '#dfe2da', '#2f7a4c']]) {
      t.ret(APX + x, 156, 1, 27, '#6d5a3a');
      t.poli([[APX + x + 1, 157], [APX + x + 7, 160], [APX + x + 6, 174], [APX + x + 1, 170]], c);
      t.poli([[APX + x + 1, 160], [APX + x + 6, 164], [APX + x + 4, 169], [APX + x + 1, 167]], d);
      t.ret(APX + x + 2, 163, 2, 3, '#33558f');
    }
  }

  function montarSala() {
    const t = new Tela(W, H);
    /* parede de cimento queimado */
    for (let y = 0; y < CHAO; y++) for (let x = 0; x < W; x++) {
      const v = onda(x, y * 1.4, 46) * 0.6 + onda(x + 300, y + 90, 15) * 0.4 + (bayer(x, y) - 0.5) * 0.12;
      t.px(x, y, v < 0.32 ? '#827b70' : v < 0.46 ? '#8b8478' : v < 0.62 ? '#938c80' : '#9c9589');
    }
    t.ret(0, CHAO - 7, W, 7, '#6a5f52');
    t.ret(0, CHAO - 7, W, 1, '#8b7f70');
    t.ret(0, CHAO - 1, W, 1, '#362d25');
    /* piso de tábua corrida */
    for (let y = CHAO; y < H; y++) for (let x = 0; x < W; x++) {
      const k = (y - CHAO + 60) / 60;
      const u = (x - 240) / k + 240;
      const n = Math.floor(u / 17);
      const tom = ruido(n, 7);
      let c = tom > 0.66 ? '#7d5b40' : tom > 0.33 ? '#725339' : '#684a33';
      if (u - n * 17 < 1.1 / k + 0.25) c = '#453021';
      else if (ruido(Math.floor(u * 1.3), y >> 3) > 0.86) c = '#5f432e';
      t.px(x, y, c);
    }
    /* arquivo de aço */
    sombraChao(t, 0, 225, 48, 10);
    t.ret(4, 136, 36, 94, '#7b8286');
    t.ret(4, 136, 36, 2, '#a1a8ab');
    t.ret(38, 136, 2, 94, '#575d61');
    for (let k = 0; k < 4; k++) {
      t.ret(6, 140 + k * 22, 31, 20, '#868d91');
      t.ret(6, 140 + k * 22, 31, 1, '#a1a8ab');
      t.ret(6, 159 + k * 22, 31, 1, '#575d61');
      t.ret(16, 150 + k * 22, 11, 2, '#3f4549');
      t.ret(17, 144 + k * 22, 9, 4, '#d5d0bf');
    }
    for (const [x, h, c] of [[7, 15, '#7d3a2e'], [12, 17, '#38506b'], [17, 14, '#4c5f45'], [22, 17, '#7d3a2e']]) {
      t.ret(x, 136 - h, 5, h, c);
      t.ret(x + 1, 139 - h, 3, 4, '#cfc9b8');
    }
    /* letreiro da corporação */
    t.ret(48, 72, 118, 44, '#d8d4c9');
    t.ret(48, 115, 118, 1, '#8f8b80');
    t.ret(52, 76, 110, 36, '#1c1f23');
    escudo(t, 70, 94);
    dobro(t, 'PCPR', 92, 87, '#cfd0ce');

    mural(t);
    aparador(t);
    mesa(t);
    t.graduar(NOITE);
    janela(t);

    if (!tema.dia) {
      /* luminária do mural, abajur e claridade da tela */
      t.acender(MX + MW / 2, MY + 26, 118, 76, 1.55, [1, 0.93, 0.76]);
      t.acender(MX + MW / 2, 226, 100, 22, 0.5, [1, 0.9, 0.7]);
      t.acender(176, 182, 62, 40, 1.2, [1, 0.82, 0.52]);
      t.acender(112, 172, 74, 60, 0.6, [0.6, 0.85, 1.1]);
      t.acender(107, 92, 78, 38, 0.5, [1, 0.9, 0.75]);
      t.acender(APX + 26, 178, 52, 42, 0.6, [1, 0.88, 0.68]);
    } else {
      /* sol da janela no piso e na parede */
      for (let y = CHAO; y < H; y++) for (let x = 300; x < 440; x++) {
        const u = x + (y - CHAO) * 0.9;
        if (u > 350 && u < 424 && Math.abs(u - 387) > 1.5) t.brilho(x, y, '#e8cf9f', 0.34);
      }
    }
    t.ret(MX + 34, 66, MW - 68, 4, tema.dia ? '#3a3f44' : '#1b1e22');
    t.ret(MX + 38, 70, MW - 76, 1, tema.dia ? '#b9bab4' : '#fff1cd');
    t.halo(MX + MW / 2, 72, 62, 9, '#d9c08a', 0.5);
    /* abajur */
    const f = tema.dia ? '#4b5157' : '#1d2024';
    t.ret(198, TAMPO - 5, 1, 1, f);
    t.linha(193, TAMPO - 22, 198, TAMPO - 38, f, 2);
    t.linha(198, TAMPO - 38, 187, TAMPO - 45, f, 2);
    t.ret(189, TAMPO - 23, 8, 2, f);
    t.poli([[180, TAMPO - 43], [189, TAMPO - 48], [192, TAMPO - 43], [185, TAMPO - 36]], f);
    if (!tema.dia) t.linha(181, TAMPO - 41, 185, TAMPO - 37, '#ffe2a0', 2);
    t.halo(181, TAMPO - 38, 16, 13, '#b8894a', 0.6);
    return t;
  }

  /* ---------- a tela do computador ---------- */
  function monitor(t, tempo) {
    const X0 = 137;
    const n = 36;
    const troca = Math.floor(tempo / 9) % 2;
    const d = tempo % 9;
    peca(t, CONT, (b) => b.poli([[X0 - 2, 146], [X0 + n + 2, 140], [X0 + n + 2, 184], [X0 - 2, 180]], '#23272b'));
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      const a = misto(148, 142.5, k);
      const z = misto(178, 181.5, k);
      for (let y = Math.round(a); y < z; y++) {
        const j = Math.floor(((y - a) / (z - a)) * 32);
        let c = '#15222e';
        if (j < 4) c = i < 3 ? '#b3955a' : i < 16 && j === 2 ? '#9fb2bd' : '#24435c';
        else if (troca === 0) {
          /* texto do inquérito sendo digitado */
          const l = Math.floor((j - 6) / 3);
          const w = 14 + ruido(l, 3) * 16;
          const feito = d * 26 - l * 26;
          if (j > 5 && (j - 6) % 3 === 0 && l < 8 && i > 2 && i < 3 + Math.min(w, feito) && ruido(i, l) > 0.16) c = l === 0 ? '#cfd8dc' : '#7f9cae';
          if (l < 8 && (j - 6) % 3 !== 2 && j > 5 && feito > 0 && feito < w && i === 3 + Math.floor(feito) && tempo % 0.8 < 0.5) c = '#d8e4ea';
        } else if (i < 15 && i > 2 && j > 6 && j < 25) {
          /* ficha com foto */
          c = Math.hypot((i - 8.5) / 3.4, (j - 13) / 4.4) < 1 ? '#8d9aa2' : j > 18 && Math.abs(i - 8.5) < 5.4 ? '#56646e' : '#2a3b48';
        } else if (i > 17 && i < 33 && j > 6 && (j - 7) % 4 === 0 && j < 28) c = i < 18 + 5 + ruido(j, 9) * 10 ? '#7f9cae' : '#15222e';
        else if (j > 26 && j < 29 && i > 2 && i < 15) c = '#8a3128';
        t.px(X0 + i, y, c);
      }
    }
    t.halo(X0 + 14, 163, 34, 30, '#3f6a86', 0.32);
  }

  /* ---------- objetos soltos ---------- */
  function caneca(b, x, y) {
    b.ret(x - 3, y - 6, 6, 7, '#b9b6ac');
    b.ret(x - 3, y - 6, 2, 7, '#8c8a82');
    b.ret(x - 3, y - 6, 6, 1, '#d9d6cb');
    b.ret(x - 1, y - 4, 3, 3, '#1c1f23');
    b.ret(x + 3, y - 5, 2, 1, '#b9b6ac');
    b.ret(x + 4, y - 4, 1, 3, '#b9b6ac');
    b.ret(x + 3, y - 1, 1, 1, '#b9b6ac');
  }
  function vapor(t, x, y, tempo) {
    for (let k = 0; k < 9; k++) {
      const p = (tempo * 0.45 + k / 9) % 1;
      t.brilho(x + Math.sin(p * 7 + k) * 1.8, y - 2 - p * 12, tema.dia ? '#ffffff' : '#8d98a0', 0.6 * (1 - p));
    }
  }
  /** Distintivo de delegado: couro preto, metal dourado e esmalte vermelho. */
  function distintivo(b, x, y, lado) {
    if (lado) {
      b.ret(x - 2, y, 5, 10, '#0a0b0d');
      b.ret(x - 1, y + 1, 4, 8, '#c39a3e');
      b.ret(x, y + 2, 3, 6, '#b5231b');
      b.ret(x + 1, y + 3, 1, 2, '#e8c867');
      return;
    }
    b.elipse(x + 0.5, y + 6, 5, 6.6, '#0a0b0d');
    b.poli([[x - 3, y + 1.6], [x + 4, y + 1.6], [x + 4, y + 7], [x + 0.5, y + 11], [x - 3, y + 7]], '#c39a3e');
    b.ret(x - 2, y + 3, 5, 5, '#b5231b');
    b.ret(x - 1, y + 8, 3, 1, '#b5231b');
    b.ret(x, y + 4, 1, 3, '#e8c867');
    b.ret(x - 1, y + 5, 3, 1, '#e8c867');
  }

  function cadeira(t, x, y) {
    peca(t, CONT, (b) => {
      const c = ['#101215', '#191c20', '#24282d', '#31363c'];
      b.ret(x - 1, y - 27, 3, 18, '#4a4f54');
      b.linha(x, y - 9, x - 13, y - 5, '#2c3034', 2);
      b.linha(x, y - 9, x + 13, y - 5, '#2c3034', 2);
      b.linha(x, y - 9, x + 3, y - 3, '#2c3034', 2);
      for (const i of [-13, 3, 13]) b.elipse(x + i, y - 2, 2.4, 2.4, '#15171a');
      b.poli([[x - 13, y - 33], [x + 15, y - 33], [x + 17, y - 30], [x + 15, y - 26], [x - 13, y - 26]], (i, j) => c[j < y - 31 ? 3 : 1]);
      b.poli([[x - 14, y - 30], [x - 20, y - 66], [x - 21, y - 92], [x - 18, y - 97], [x - 13, y - 96], [x - 12, y - 70], [x - 8, y - 32]], (i, j) => c[(j - y) % 11 === 0 ? 0 : i > x - 15 ? 2 : 1]);
    });
  }

  /* ---------- o delegado, de perfil ---------- */
  const COXA = 27;
  const CANELA = 25;
  const PASSADA = 58;
  function dobra(x0, y0, x1, y1, a, b, s) {
    const d = Math.max(Math.abs(a - b) + 0.1, Math.min(a + b - 0.05, Math.hypot(x1 - x0, y1 - y0)));
    const th = Math.atan2(y1 - y0, x1 - x0) + s * Math.acos((a * a + d * d - b * b) / (2 * a * d));
    return [x0 + a * Math.cos(th), y0 + a * Math.sin(th)];
  }
  function pe(f) {
    const m = PASSADA / 4;
    if (f < 0.5) return [m - PASSADA * f, 4.6 + Math.max(0, (f - 0.38) / 0.12) * 3];
    const s = (f - 0.5) * 2;
    return [misto(-m, m, s * s * (3 - 2 * s)), 4.6 + 3 * (1 - s) ** 2 + 5 * Math.sin(Math.PI * s)];
  }
  const lateral = new Tela(150, 150);
  /** Medidas a partir do chão e do quadril; `lado` 1 olha para a direita. */
  function perfil(t, X, Y, lado, o) {
    const x = 60;
    const y = 140;
    lateral.limpar();
    peca(lateral, CONT, (b) => {
      const hx = x;
      const hy = y - o.quadril;
      const inc = o.inclina || 0;
      const sx = hx + inc;
      const sy = hy - Math.sqrt(45 * 45 - inc * inc);
      const perna = ([dx, h], r, br) => {
        const ax = x + dx;
        const ay = y - h;
        const [jx, jy] = dobra(hx, hy, ax, ay, COXA, CANELA, -1);
        peca(b, JUNTA, (k) => {
          k.membro(ax - 2, ay + 2.2, 2.5, ax + 7, ay + 2.8, 2, br);
          k.membro(ax + (jx - ax) * 0.14, ay + (jy - ay) * 0.14, 3.4, ax, ay, 3.2, br);
        });
        peca(b, JUNTA, (k) => {
          k.membro(hx, hy, 7.6, jx, jy, 5.6, r, 0.5);
          k.membro(jx, jy, 5.6, ax + (jx - ax) * 0.12, ay + (jy - ay) * 0.12, 4.4, r, 0.6);
        });
      };
      const braco = (ox, m, r, pele, com) => {
        const px = sx + ox;
        const py = sy + 2;
        let mx = x + m[0];
        let my = y - m[1];
        const d = Math.hypot(mx - px, my - py);
        if (d > 43) (mx = px + ((mx - px) * 43) / d), (my = py + ((my - py) * 43) / d);
        const [ex, ey] = dobra(px, py, mx, my, 21, 23, 1);
        peca(b, JUNTA, (k) => {
          k.membro(ex, ey, 3.4, misto(ex, mx, 0.86), misto(ey, my, 0.86), 2.5, pele);
          k.bola(mx, my, 2.9, 2.7, pele);
          if (r === POLO) k.ret(misto(ex, mx, 0.76) - 1, misto(ey, my, 0.76) - 2, 3, 4, '#17191c');
        });
        peca(b, JUNTA, (k) => {
          k.membro(px, py, 5.6, misto(px, ex, 0.82), misto(py, ey, 0.82), 4.7, r, 0.4);
          /* bandeira do Paraná na manga */
          if (r === POLO) {
            const u = misto(px, ex, 0.45);
            const v = misto(py, ey, 0.45);
            k.ret(u - 2, v - 2, 5, 4, '#357a4e');
            k.ret(u - 1, v - 2, 3, 4, '#c9cdc6');
            k.ret(u, v - 1, 1, 2, '#33558f');
          }
        });
        if (com) caneca(b, mx + 3, my + 2);
      };
      braco(2, o.longe, POLOL, PELE.map((c, i) => PELE[Math.max(0, i - 1)]), o.caneca === 2);
      perna(o.pes[1], CALCAL, BOTA);
      perna(o.pes[0], CALCA, BOTA);
      /* tronco: polo preta por cima do cós, cinto e coldre */
      peca(b, JUNTA, (k) => {
        k.poli([[sx - 5, sy - 5], [sx + 4, sy - 4], [sx + 8.5, sy + 6], [sx + 9, sy + 18], [hx + 8, hy - 8], [hx + 7.6, hy], [hx - 7.8, hy], [hx - 7.4, hy - 12], [sx - 9.5, sy + 14], [sx - 9, sy + 3]], (i) => {
          const q = (i - (sx + hx) / 2 + 9) / 18;
          return POLO[q > 0.86 ? 4 : q > 0.6 ? 3 : q > 0.25 ? 2 : 1];
        });
        k.linha(hx - 7, hy, hx + 7, hy, '#3b2f22', 2);
        k.ret(hx + 5, hy, 2, 2, '#a99657');
      });
      peca(b, JUNTA, (k) => {
        k.poli([[hx - 5, hy - 2], [hx + 1, hy - 2], [hx, hy + 9], [hx - 4, hy + 9]], '#17191c');
        k.ret(hx - 6, hy - 6, 4, 5, '#2c3034');
      });
      /* corrente e distintivo vermelho no peito */
      b.linha(sx + 4, sy - 4, sx + 8, sy + 9, '#9a9c98');
      distintivo(b, sx + 8, sy + 9, true);
      /* cabeça */
      const q = o.cabeca || 0;
      const h = sx + 3 + q * 1.4 + inc * 0.12;
      const j = sy - 17 + Math.max(0, q) * 1.6;
      peca(b, JUNTA, (k) => {
        k.membro(h - 1.5, j + 6, 3.9, sx - 0.5, sy - 3, 4.4, PELE);
        k.poli([[sx - 5, sy - 6], [sx + 4, sy - 5], [sx + 5, sy - 2], [sx - 6, sy - 1]], POLO[3]);
        const g = (l) => l.map(([u, v]) => [h + u, j + v + u * q * 0.12]);
        k.poli(g([[-6, -5], [5, -5], [5.6, -2], [7.6, 1.6], [6, 2.6], [5.6, 4.4], [5, 6.6], [2.6, 8], [-1.6, 6.4], [-5, 2.6]]), (i) => PELE[i > h + 3 ? 3 : i > h - 2 ? 2 : 1]);
        k.poli(g([[-6.6, 1], [-7.4, -3], [-5.6, -7], [-1, -9], [4, -8.4], [6.2, -5.4], [5, -4], [0.6, -4.4], [-1, -1], [-1.4, 1.6], [-4, 4]]), (i, v) => CABELO[v < j - 6 ? 2 : 1]);
        k.ret(h - 2, j, 2, 3, PELE[1]);
        /* óculos de leitura */
        k.linha(h - 1, j - 1, h + 3, j - 1 + q * 0.4, '#1b1d20');
        k.ret(h + 3, j - 1 + q * 0.5, 3, 3, '#1b1d20');
        k.px(h + 4, j + q * 0.5, '#a9bcc6');
        k.ret(h + 4, j + 5 + q * 0.6, 2, 1, PELE[0]);
      });
      braco(-4, o.perto, POLO, PELE, o.caneca === 1);
    });
    for (let j = lateral.y0; j <= lateral.y1; j++) for (let i = lateral.x0; i <= lateral.x1; i++) {
      const c = lateral.ler(i, j);
      if (c) t.px(Math.round(X) + (i - x) * lado, Math.round(Y) + j - y, c);
    }
  }

  /** De frente ou de costas; braços por cotovelo e mão, medidos do centro e do chão. */
  function frontal(t, x, y, costas, esq, dir, o) {
    const r = o.resp || 0;
    const v = (h) => y - h;
    peca(t, CONT, (b) => {
      for (const s of [-1, 1]) {
        peca(b, JUNTA, (k) => {
          k.membro(x + 7.5 * s, v(4), 3.4, x + 9 * s, v(2.4), 3.2, BOTA);
          k.membro(x + 7.4 * s, v(9), 3.6, x + 7.5 * s, v(4), 3.4, BOTA);
        });
        peca(b, JUNTA, (k) => {
          k.membro(x + 5 * s, v(54), 7.2, x + 6.8 * s, v(30), 5.6, CALCA, 0.5);
          k.membro(x + 6.8 * s, v(30), 5.6, x + 7.5 * s, v(8), 4.5, CALCA, 0.6);
        });
      }
      const braco = (s, [ex, eh, mx, mh]) => {
        const p = [x + 14.5 * s, v(98 + r)];
        const e = [x + ex, v(eh)];
        const m = [x + mx, v(mh)];
        peca(b, JUNTA, (k) => {
          k.membro(e[0], e[1], 3.5, misto(e[0], m[0], 0.88), misto(e[1], m[1], 0.88), 2.6, PELE);
          k.bola(m[0], m[1], 2.9, 3, PELE);
          if (s === 1 && o.dedo) k.linha(m[0] + 1, m[1] - 2, m[0] + 3, m[1] - 6, PELE[2], 2);
        });
        peca(b, JUNTA, (k) => {
          k.membro(p[0], p[1], 5.6, misto(p[0], e[0], 0.8), misto(p[1], e[1], 0.8), 4.8, POLO, 0.4);
          const u = misto(p[0], e[0], 0.42);
          const w = misto(p[1], e[1], 0.42);
          const pr = (s === 1) !== Boolean(costas); /* Paraná no braço esquerdo dele, Brasil no direito */
          k.ret(u - 2 + s, w - 2, 4, 4, '#357a4e');
          k.ret(u - 1 + s, w - 1, 2, 2, pr ? '#c9cdc6' : '#c9a93f');
        });
      };
      if (costas) braco(-1, esq), braco(1, dir);
      peca(b, JUNTA, (k) => {
        k.poli([[x - 6, v(104 + r)], [x + 6, v(104 + r)], [x + 15, v(101 + r)], [x + 17, v(95 + r)], [x + 14, v(78)], [x + 12.4, v(66)], [x + 13, v(53)], [x - 13, v(53)], [x - 12.4, v(66)], [x - 14, v(78)], [x - 17, v(95 + r)], [x - 15, v(101 + r)]], (i, j) => {
          const q = (i - x) / 16;
          if (Math.abs(q) > 0.62 && j > v(80) && ruido(i >> 1, j >> 2) > 0.7) return POLO[1];
          return POLO[q > 0.8 ? 4 : q > 0.3 ? 3 : q > -0.55 ? 2 : 1];
        });
        k.ret(x - 12, v(54), 25, 2, '#3b2f22');
        if (!costas) k.ret(x - 2, v(54), 4, 2, '#a99657');
      });
      /* arma na cintura, do lado direito dele */
      const c = costas ? 11 : -14;
      peca(b, JUNTA, (k) => {
        k.ret(x + c, v(54), 5, 10, '#17191c');
        k.ret(x + c, v(58), 4, 4, '#2c3034');
      });
      if (costas) {
        b.texto('POLÍCIA', x - 12, v(95 + r), '#d5d8d6');
        b.texto('CIVIL', x - 7, v(87 + r), '#d5d8d6');
        b.texto('PARANÁ', x - 11, v(77 + r), '#8d9395');
      }
      const g = o.vira || 0;
      const h = x + g * 1.6;
      const j = v(115 + r);
      peca(b, JUNTA, (k) => {
        k.membro(x + g * 0.6, j + 6, 4.4, x, v((costas ? 106 : 102) + r), costas ? 4.4 : 5, PELE);
        if (costas) {
          k.poli([[x - 7, v(105 + r)], [x + 7, v(105 + r)], [x + 8, v(101 + r)], [x - 8, v(101 + r)]], POLO[3]);
          k.elipse(h, j, 6.4, 8.4, (i, w) => PELE[i > h + 2 ? 2 : 1]);
          k.poli([[h - 6.8, j + 1], [h - 6.8, j - 4], [h - 4, j - 8.6], [h + 4, j - 8.6], [h + 6.8, j - 4], [h + 6.8, j + 1], [h + 4.4, j + 5.4], [h - 4.4, j + 5.4]], (i, w) => CABELO[w < j - 5 ? 2 : w > j + 3 && bayer(i, w) < 0.5 ? 0 : 1]);
          for (const s of [-1, 1]) if (s * g > -0.5) k.ret(h + 7 * s - (s < 0 ? 0 : 1), j - 1, 2, 4, PELE[2]);
          if (g) {
            k.poli([[h + 4 * g, j - 3], [h + 7.6 * g, j - 2], [h + 7.8 * g, j + 4], [h + 5 * g, j + 6], [h + 3.4 * g, j + 4]], PELE[2]);
            k.linha(h + 4 * g, j - 1, h + 8 * g, j - 1, '#1b1d20');
          }
        } else {
          k.elipse(h, j, 6.6, 8.6, (i, w) => PELE[i > h + 2.6 ? 3 : i < h - 3.6 ? 1 : 2]);
          for (const s of [-1, 1]) k.ret(h + 7 * s - (s < 0 ? 0 : 1), j - 1, 1, 3, PELE[1]);
          k.poli([[h - 7, j - 2], [h - 6.6, j - 6], [h - 3.6, j - 9.4], [h + 4, j - 9.4], [h + 7, j - 6], [h + 7, j - 2], [h + 5.6, j - 5], [h, j - 5.6], [h - 5.6, j - 4.6]], (i, w) => CABELO[w < j - 7 ? 2 : 1]);
          for (const u of [-5, 1]) {
            k.ret(h + u, j - 2, 4, 3, '#1b1d20');
            k.ret(h + u + 1, j - 1, 2, 1, o.pisca ? PELE[1] : '#8fa0a8');
          }
          k.px(h, j - 1, '#1b1d20');
          k.ret(h, j + 1, 1, 2, PELE[1]);
          k.ret(h - 2, j + 5, 4, 1, PELE[0]);
        }
      });
      if (!costas) {
        /* gola, corrente, identificação, escudo bordado e o distintivo vermelho */
        b.poli([[x - 6, v(105 + r)], [x - 1, v(99 + r)], [x - 5, v(98 + r)], [x - 8, v(102 + r)]], POLO[4]);
        b.poli([[x + 6, v(105 + r)], [x + 1, v(99 + r)], [x + 5, v(98 + r)], [x + 8, v(102 + r)]], POLO[4]);
        b.linha(x - 6, v(101 + r), x - 1, v(85 + r), '#9a9c98');
        b.linha(x + 6, v(101 + r), x + 1, v(85 + r), '#9a9c98');
        b.ret(x - 12, v(93 + r), 6, 1, '#c9ccca');
        b.poli([[x + 7, v(95 + r)], [x + 12, v(95 + r)], [x + 12, v(91 + r)], [x + 9.5, v(88 + r)], [x + 7, v(91 + r)]], '#a9adad');
        b.ret(x + 8, v(93 + r), 3, 1, '#17191c');
        distintivo(b, x, v(86 + r), false);
        braco(-1, esq);
        braco(1, dir);
        if (o.caneca) caneca(b, x + esq[2] + 1, v(esq[3] - 1));
      }
    });
  }

  /* ---------- roteiro ---------- */
  const PERIODO = 72;
  const MESA = 72;
  const PE = 90;
  const CHAOP = 244;
  const DESCE = 9; /* passa pela frente da mesa */
  const andar = (l, a, b, x0, x1) => {
    const k = Math.max(0, Math.min(1, (l - a) / (b - a)));
    const s = k + 0.03 * Math.sin(k * Math.PI * 2) * -1;
    const x = misto(x0, x1, s);
    return [x, (Math.abs(x - x0) / PASSADA) % 1];
  };
  const naFrente = (x) => CHAOP - 4 + DESCE * (1 - suave(150, 215, x)) * suave(88, 104, x) + 4 * (1 - suave(88, 104, x));

  function caminhar(t, x, f, lado, y) {
    const sobe = Math.round(-Math.cos(f * Math.PI * 4));
    const b = Math.cos(f * Math.PI * 2);
    perfil(t, x, y, lado, { quadril: 54.5 + sobe * 0.6, inclina: 2, pes: [pe(f), pe((f + 0.5) % 1)], perto: [-1 - b * 11, 57 + Math.abs(b) * 2], longe: [19, 82 + sobe], caneca: 2, cabeca: 0 });
    return [x + 24 * lado, y - 88];
  }

  function sentado(t, l, passo) {
    /* k: 1 sentado, 0 de pé */
    const k = 1 - suave(21.4, 22.6, l) + suave(63.9, 65.1, l);
    const pega = pulso(20.6, 22, l, 0.5) + pulso(64.8, 66, l, 0.5);
    const naMao = l > 21.1 && l < 65.4;
    const pensa = pulso(6, 9.6, l) + pulso(68, 70.6, l);
    const mouse = pulso(14.6, 18, l, 0.5);
    const digita = pensa + mouse + pega < 0.1 && k > 0.99;
    const tec = (n) => (digita ? Math.round((ruido(Math.floor(passo * 8), n) - 0.4) * 3) : 0);
    cadeira(t, misto(56, 70, k), CHAOP);
    const X = misto(PE, MESA, k);
    const meio = 4 * k * (1 - k);
    const quadril = misto(55.6, 36, k);
    const inclina = misto(1, 7, k) + meio * 11 + pega * k * 7 + pensa * 2;
    const pes = misto(0, 26, k);
    const m = (x, h) => [x - X, h];
    let perto = m(107 + tec(1) * 0.7, 57 + Math.max(0, tec(2)));
    let longe = m(113 + tec(3) * 0.7, 57 + Math.max(0, tec(4)));
    const lerp = (a, b, q) => [misto(a[0], b[0], q), misto(a[1], b[1], q)];
    perto = lerp(perto, m(118 + Math.sin(passo * 2.4) * mouse, 56), mouse);
    longe = lerp(longe, [inclina + 13, quadril + 51], pensa);
    longe = lerp(longe, m(122, 58), Math.min(1, pega));
    perto = lerp([2, 60], perto, k);
    longe = lerp([19, 82], longe, Math.max(k, 0));
    if (!naMao) {
      peca(t, CONT, (b) => caneca(b, 126, TAMPO - 3));
      vapor(t, 126, TAMPO - 9, l > 60 ? passo : passo + 3);
    }
    perfil(t, X, CHAOP, 1, { quadril, inclina, pes: [[pes, 4.6], [pes + 5 * k + 4 * (1 - k), 4.6]], perto, longe, caneca: naMao ? 2 : 0, cabeca: pensa > 0.5 ? 0 : digita && passo % 7 < 1.6 ? 1 : 0.3 });
  }

  function noMural(t, x, y, l, passo, a, b) {
    const resp = Math.sin(passo * 1.5) > 0 ? 1 : 0;
    const aponta = pulso(a + (b - a) * 0.45, b - 0.7, l, 0.7);
    const vira = l < a + (b - a) * 0.2 ? 0 : Math.sin(l * 0.9 + a) > 0.35 ? 1 : Math.sin(l * 0.9 + a) < -0.45 ? -1 : 0;
    const q = Math.sin(passo * 2.2) * 2 * aponta;
    /* caneca na mão esquerda, à frente do corpo; a direita percorre as pistas */
    frontal(t, x, y, true, [-19, 78, -11, 74], [misto(18.5, 27, aponta), misto(78, 92, aponta), misto(17, 39 + q, aponta), misto(57, 110 + q, aponta)], { resp, dedo: aponta > 0.6, vira: aponta > 0.4 ? 1 : vira });
  }

  const cena = {
    nome: 'Delegado da PCPR',
    detalhe: 'Polícia Civil do Paraná · delegado analisando um caso',
    relogio: { x: 240, y: 9, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#a39f8d' },
    foco: [110, 370, 385], /* em pé: de onde a onde a vista passeia e onde para no café */
    evento: { nome: 'Ver o mural', em: 21, periodo: PERIODO },
    iniciar() {
      tingir();
      sala = montarSala();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      if (cafe) tempo += s;
      const passo = Math.floor(tempo * 12) / 12;
      t.d.set(sala.d);
      t.x0 = 0;
      t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      let l = ((passo % PERIODO) + PERIODO) % PERIODO;
      /* garoa na janela, só de noite */
      if (!tema.dia) for (let i = 0; i < 16; i++) {
        const p = (tempo * (0.9 + ruido(i, 4) * 0.5) + ruido(i, 5)) % 1;
        const x = JX + ruido(i, 6) * JW - p * 4;
        const y = JY + 17 + p * (JH - 21);
        if (x > JX + 1) t.brilho(x, y, '#5a6a76', 0.6), t.brilho(x, y + 1, '#5a6a76', 0.4);
      }
      monitor(t, passo);

      if (cafe) {
        /* serve o café, toma de frente para a sala e, no meio do descanso, serve mais um */
        const c = (Math.floor(s * 12) / 12) % 64;
        l = c < 4.8 ? 42.2 + c : c > 34 && c < 38.8 ? 8.2 + c : 48;
        if (l === 48) {
          cadeira(t, 56, CHAOP);
          sombraNoChao(t, 388, CHAOP - 4, 19);
          const g = c > 5.6 && !(c > 32.4 && c < 40) ? Math.min(1, gole(c, 1)) : 0;
          const olha = (c > 12 && c < 15.6) || (c > 27 && c < 30.6) || (c > 50 && c < 53) ? -1 : c > 19 && c < 22 ? 1 : 0;
          const bolso = suave(18.4, 19.4, c) - suave(31, 32, c) + suave(42, 43, c) - suave(60, 61, c);
          frontal(t, 388, CHAOP - 4, false, [misto(-20, -21, g), misto(78, 86, g), misto(-9, -3, g), misto(82, 108, g)], [misto(19.5, 21, bolso), misto(77, 76, bolso), misto(16, 12, bolso), misto(58, 60, bolso)], { resp: Math.sin(passo * 1.5) > 0 ? 1 : 0, caneca: true, vira: g < 0.1 ? olha : 0, pisca: passo % 3.7 < 0.16 });
          if (g < 0.3) vapor(t, 380, CHAOP - 94, passo);
          return;
        }
      }
      if (l < 22.6 || l >= 63.9) {
        sentado(t, l, passo);
        t.acender(104, 166, 44, 34, 0.35, [0.5, 0.9, 1.2]);
        return;
      }
      cadeira(t, 56, CHAOP);
      const anda = (a, b, x0, x1) => {
        const [x, f] = andar(l, a, b, x0, x1);
        const y = naFrente(x);
        for (let i = -20; i <= 20; i++) for (let j = -2; j <= 2; j++) t.brilho(x + i, y + j, '#050506', 0.8 * (1 - Math.hypot(i / 21, j / 3)));
        caminhar(t, x, f, x1 > x0 ? 1 : -1, y);
      };
      const sombra = (x, y) => {
        for (let i = -19; i <= 19; i++) for (let j = -2; j <= 2; j++) t.brilho(x + i, y + j, '#050506', 0.8 * (1 - Math.hypot(i / 20, j / 3)));
      };
      const y = CHAOP - 4;
      if (l < 25.8) anda(22.6, 25.8, PE, 236);
      else if (l < 32) sombra(236, y), noMural(t, 236, y, l, passo, 25.8, 32);
      else if (l < 33.4) anda(32, 33.4, 236, 298);
      else if (l < 40) sombra(298, y), noMural(t, 298, y, l, passo, 33.4, 40);
      else if (l < 42.2) anda(40, 42.2, 298, 392);
      else if (l < 47) {
        /* serve o café */
        const poe = suave(42.2, 42.9, l) - suave(46.1, 46.9, l);
        const larga = l > 42.9 && l < 46.1;
        const aperta = pulso(43, 44, l, 0.3);
        sombra(392, y);
        if (larga) {
          peca(t, CONT, (b) => caneca(b, APX + 12, 182));
          if (l > 43.5 && l < 45.6) t.ret(APX + 12, 170, 1, 7, '#4a2a18');
          if (l > 43.8) vapor(t, APX + 12, 176, passo);
        }
        perfil(t, 392, y, 1, { quadril: 55.6, inclina: 2 + poe * 5, pes: [[-3, 4.6], [5, 4.6]], perto: [misto(2, 24, aperta), misto(60, 76, aperta)], longe: [misto(19, 25, poe), misto(82, 61, poe)], caneca: larga ? 0 : 2, cabeca: poe > 0.5 ? 1 : 0 });
      } else if (l < 57.5) {
        /* toma o café de frente, olhando a sala */
        const gole = pulso(48.8, 51, l, 0.7) + pulso(53, 55.4, l, 0.7);
        const resp = Math.sin(passo * 1.5) > 0 ? 1 : 0;
        sombra(388, y);
        frontal(t, 388, y, false, [misto(-20, -21, gole), misto(78, 86, gole), misto(-9, -3, gole), misto(82, 108, gole)], [19.5, 77, 16, 58], { resp, caneca: true, vira: l > 51.2 && l < 53 ? -1 : 0, pisca: passo % 3.7 < 0.16 });
        if (gole < 0.3) vapor(t, 380, y - 90, passo);
      } else anda(57.5, 63.9, 388, PE);
    },
  };
  return cena;
})();
