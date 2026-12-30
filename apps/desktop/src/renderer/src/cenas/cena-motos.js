/* Duas motos da PRF em patrulha pela rodovia, vistas de lado, com a estrada correndo ao fundo. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, F5, noite, tema, ceuDia, mancha, mesinha, sombraNoChao, emPe, gole, falando, respira } = PX;

  const NOITE = noite(0.5, 0.4, 0.41, 0.47);
  const LONGE = noite(0.35, 0.22, 0.24, 0.3);
  const MEIO = noite(0.4, 0.3, 0.31, 0.37, [0.6, 0.82, 26]);
  const CONT = '#06070a';
  const JUNTA = '#090b0f';
  const AZUL = ['#0d1422', '#142036', '#1d2d49', '#2a3e60', '#3d5478'];
  const PRETO = ['#0b0c0e', '#14161a', '#1f2327', '#2d3237', '#41484e'];
  const ACO = ['#33383c', '#565c60', '#7d8385', '#a5a9a7', '#c9cbc5'];
  const CAQUI = ['#3d3527', '#5a4f3a', '#786b50', '#948668', '#aea080'];
  const COIOTE = ['#37291b', '#523f2a', '#6f573b', '#8c7150', '#a68a66'];
  const AMARELO = '#d9b233';
  const PELES = [['#3a281f', '#5a3f30', '#7c5a43', '#9a7557'], ['#2c1d16', '#452f23', '#614433', '#7d5a45']];
  const CABELOS = [['#0c0908', '#17110d', '#241a14'], ['#0a0908', '#120f0d', '#1d1815']];

  const VEL = 150;
  const LP = 3600; /* volta da pista */
  const LV = 1620; /* trecho da margem que fecha junto com a pista */
  const LM = LV * 3; /* volta da margem de lá: três trechos, cada um com a sua construção */
  const CICLO = 72;
  const LG = VEL * CICLO; /* volta das placas */
  const FM = 0.45;
  const LC = 1440;
  const FC = 0.16;
  const LS = 960;
  const FS = 0.04;
  const POSTO = 900;
  const BOMBAS = 2480;
  const SILOS = 3960;
  const POSTES = [150, 450, 750, 1050, 1350, 1650, 1950, 2250, 2550, 2850, 3150, 3450];

  const misto = (a, b, k) => a + (b - a) * k;
  const suave = (a, b, v) => {
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  let ceu;
  let serra;
  let campo;
  let margem;
  let pista;

  /* ---------- paisagem ---------- */
  function montarCeu() {
    const t = new Tela(W, H);
    if (tema.dia) {
      ceuDia(t, 160, 53);
      t.ret(0, 160, W, 30, '#dbdfda');
      return t;
    }
    t.degrade(0, 165, ['#080a0f', '#0b0f15', '#10161d', '#171e26', '#1f262d', '#292d30', '#33322e']);
    t.ret(0, 165, W, 30, '#33322e');
    for (let i = 0; i < 60; i++) t.px(ruido(i, 160) * W, ruido(i, 161) * 90, ruido(i, 162) > 0.75 ? '#7b8690' : '#353f49');
    const s = sorteio(14);
    for (const [cx, cy, l] of [[70, 44, 70], [400, 34, 60], [310, 88, 80], [130, 104, 60]])
      for (let i = 0; i < 6; i++) {
        const y = cy + (i - 3) * 2;
        t.elipse(cx + (s() - 0.5) * l, y, l * (0.17 + s() * 0.3), 2.2, (a, b) => (b < y ? '#1b232b' : '#131a21'));
      }
    return t;
  }

  const TAU = Math.PI * 2;
  function montarSerra() {
    const t = new Tela(LS, H);
    const m = (x, a, b, c) => a - 13 * Math.sin((x / LS) * TAU * 2 + b) - 7 * Math.sin((x / LS) * TAU * 5 + c) - 3 * Math.sin((x / LS) * TAU * 13 + b);
    for (let x = 0; x < LS; x++) {
      for (let y = Math.floor(m(x, 122, 0.4, 2)); y < 185; y++) t.px(x, y, '#6f8291');
      for (let y = Math.floor(m(x, 139, 2.6, 0.5)); y < 185; y++) t.px(x, y, ruido(x >> 1, y >> 1) > 0.7 ? '#5d7470' : '#546a69');
    }
    t.graduar(LONGE);
    return t;
  }

  /** Araucária: tronco limpo e copa em taça, com os tufos fechados na ponta dos galhos. */
  function araucaria(t, x, y, h) {
    t.ret(x - 1, y - h * 0.95, h > 45 ? 3 : 2, h * 0.95, '#4a3b30');
    for (let k = 0; k < 4; k++) {
      const r = h * (0.36 - k * 0.055);
      const by = y - h * (0.74 + k * 0.075);
      for (const l of [-1, 1]) for (let i = 0; i <= r; i += 2) {
        const q = i / r;
        const cy = by - q * q * h * 0.07;
        t.px(x + i * l, cy + 2, '#3c3128');
        const e = 0.55 + 0.6 * q + ruido(x + i * l, k) * 0.35;
        t.elipse(x + i * l, cy, h * 0.055 * e + 1, h * 0.036 * e + 0.8, (a, b) => (b < cy - 0.5 ? (ruido(a, b) > 0.4 ? '#4c6852' : '#3f5945') : ruido(a, b) > 0.75 ? '#38513f' : '#2a3e31'));
      }
    }
  }
  function copa(t, x, y, r, s) {
    t.ret(x - 1, y - r * 0.6, 3, r * 0.6, '#4a3b30');
    for (let i = 0; i < 9; i++) t.bola(x + (s() - 0.5) * r * 1.5, y - r * (0.9 + s() * 0.7), r * (0.35 + s() * 0.25), r * (0.3 + s() * 0.2), ['#26382a', '#324837', '#415b42', '#54704d']);
  }

  function montarCampo() {
    const t = new Tela(LC, H);
    const s = sorteio(77);
    const topo = (x) => 156 - 5 * Math.sin((x / LC) * TAU * 3) - 3 * Math.sin((x / LC) * TAU * 7 + 1);
    for (let x = 0; x < LC; x++) for (let y = Math.floor(topo(x)); y < 190; y++) {
      const n = ruido(x >> 2, y);
      t.px(x, y, n > 0.75 ? '#8b9159' : n < 0.2 ? '#69713f' : '#7a814b');
    }
    for (let x = 30; x < LC - 40; x += 26 + s() * 70) {
      const y = topo(x) + 3 + s() * 5;
      if (s() > 0.5) araucaria(t, Math.round(x), Math.round(y), Math.round(30 + s() * 22));
      else copa(t, x, y, 9 + s() * 8, s);
    }
    t.graduar(MEIO);
    return t;
  }

  /** Escudo dourado, simplificado. */
  function escudo(t, x, y, e) {
    t.poli([[x - 4 * e, y - 4 * e], [x, y - 5.4 * e], [x + 4 * e, y - 4 * e], [x + 4 * e, y + 1.6 * e], [x, y + 5.4 * e], [x - 4 * e, y + 1.6 * e]], '#c9a03a');
    t.ret(x - 1.6 * e, y - 1.6 * e, Math.round(3.2 * e), Math.round(3 * e), '#2f5a8c');
  }

  /* veículos de lado, 27 pontos por metro, virados para a esquerda */
  function rodaL(b, x, y, r) {
    b.elipse(x, y - r, r, r, '#101113');
    b.elipse(x, y - r, r * 0.6, r * 0.6, '#7d8385');
    b.elipse(x, y - r, r * 0.25, r * 0.25, '#2b2f32');
  }
  function caminhonete(t, x, y) {
    peca(t, '#0a0c10', (b) => {
      const P = (l) => l.map(([u, v]) => [x + u, y - v]);
      b.poli(P([[0, 12], [1, 24], [8, 29], [34, 31], [46, 46], [80, 47], [84, 45], [134, 45], [137, 30], [137, 12]]), (i, j) => {
        const v = y - j;
        if (v > 22 && v < 30) return '#c9a22e';
        return v > 42 ? AZUL[4] : v > 30 ? AZUL[3] : v > 17 ? AZUL[2] : AZUL[1];
      });
      b.poli(P([[37, 32], [48, 44], [60, 44], [60, 32]]), '#131a21');
      b.poli(P([[63, 32], [63, 44], [80, 44], [81, 32]]), '#131a21');
      b.poli(P([[86, 33], [86, 43], [130, 43], [132, 33]]), '#18212a');
      b.texto('PRF', x + 88, y - 21, AMARELO, F5);
      escudo(b, x + 53, y - 18, 1);
      b.ret(x + 33, y - 19, 7, 5, '#357a4e');
      b.ret(x + 35, y - 18, 3, 3, AMARELO);
      b.ret(x + 1, y - 27, 6, 3, '#d5d3c4');
      b.ret(x + 134, y - 30, 3, 6, '#8f2a20');
      b.ret(x + 55, y - 51, 24, 4, '#23282d');
      b.ret(x + 57, y - 50, 8, 2, '#8f2a20');
      b.ret(x + 69, y - 50, 8, 2, '#2f4f8f');
      b.ret(x + 0, y - 13, 137, 2, PRETO[2]);
      rodaL(b, x + 24, y, 10.5);
      rodaL(b, x + 110, y, 10.5);
    });
  }

  /** Posto de combustível: cobertura, bombas e a loja atrás. */
  function combustivel(t, x) {
    t.ret(x - 28, 168, 316, 8, '#8d8a82');
    t.ret(x + 168, 124, 112, 45, '#b9b3a2');
    t.ret(x + 164, 118, 120, 7, '#6b2f2a');
    t.ret(x + 164, 118, 120, 1, '#97544b');
    const luz = [];
    for (const [a, w] of [[174, 40], [234, 40]]) t.ret(x + a, 132, w, 24, '#dcd8c6'), t.ret(x + a + 1, 133, w - 2, 22, '#56666f'), luz.push([x + a + 1, w - 2]);
    t.ret(x + 217, 132, 14, 37, '#4d565b');
    t.texto('LOJA', x + 224 - t.largura('LOJA') / 2, 126, '#3a3c3e');
    t.ret(x - 4, 116, 3, 53, '#6f7476');
    t.ret(x - 10, 84, 15, 34, '#6b2f2a');
    t.ret(x - 8, 86, 11, 8, '#d8d4c4');
    for (let k = 0; k < 3; k++) t.ret(x - 7, 98 + k * 6, 9, 3, '#cfcab8');
    for (const a of [34, 118]) t.ret(x + a, 116, 5, 53, '#a8a69c'), t.ret(x + a, 116, 1, 53, '#d6d4c9');
    t.ret(x + 12, 104, 134, 12, '#c9c6b9');
    t.ret(x + 12, 108, 134, 4, '#7e3832');
    t.ret(x + 12, 104, 134, 1, '#e3e0d4');
    t.ret(x + 14, 116, 130, 1, '#f1eedf');
    for (const a of [24, 56, 104, 130]) {
      t.ret(x + a, 151, 9, 18, '#9b9a92');
      t.ret(x + a, 151, 9, 4, '#7e3832');
      t.ret(x + a + 2, 156, 5, 4, '#2b3236');
      t.linha(x + a + 9, 156, x + a + 10, 165, '#17191b');
    }
    return luz;
  }
  /** Silos de grãos e galpão. */
  function fazenda(t, x) {
    t.poli([[x + 150, 132], [x + 214, 112], [x + 278, 132]], '#7a4a3c');
    t.linha(x + 150, 132, x + 214, 112, '#a06a58');
    t.ret(x + 154, 132, 120, 38, '#a39a86');
    for (let i = 0; i < 120; i += 8) t.ret(x + 154 + i, 132, 1, 38, '#8a826f');
    t.ret(x + 196, 142, 36, 28, '#3a3631');
    for (const [a, w, h] of [[0, 40, 74], [44, 40, 74], [92, 34, 56]]) {
      const y0 = 170 - h;
      const m = x + a + w / 2;
      t.poli([[x + a, y0], [m, y0 - 14], [x + a + w, y0]], (i) => (i > m ? '#8d9293' : '#b4b8b6'));
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
        const u = i / w;
        t.px(x + a + i, y0 + j, j % 5 === 0 ? '#7b8182' : u < 0.15 ? '#8f9594' : u < 0.45 ? '#bfc2be' : u < 0.75 ? '#a0a5a4' : '#7d8384');
      }
    }
    t.linha(x + 20, 80, x + 64, 80, '#6d7274', 2);
    t.linha(x + 64, 80, x + 110, 98, '#6d7274', 2);
  }

  function montarMargem() {
    const t = new Tela(LM, H);
    const s = sorteio(19);
    /* capim até a pista de lá */
    for (let x = 0; x < LM; x++) for (let y = 166 - Math.round(ruido(x >> 1, 3) * 3); y < 176; y++) {
      const n = ruido(x >> 1, y);
      t.px(x, y, n > 0.7 ? '#8d8f55' : n < 0.25 ? '#5f6639' : '#767c46');
    }
    for (const x of [40, 210, 330, 560, 700, 1290, 1420, 1560]) {
      if (s() > 0.45) araucaria(t, x, 172, Math.round(58 + s() * 24));
      else copa(t, x, 172, 20 + s() * 8, s);
    }
    for (const x of [1700, 1790, 2010, 2130, 2330, 2860, 3010, 3180, 3260, 3490, 3640, 3790, 4360, 4480, 4700, 4790]) {
      if (s() > 0.5) araucaria(t, x, 172, Math.round(54 + s() * 28));
      else copa(t, x, 172, 18 + s() * 10, s);
    }
    /* cerca */
    const cerca = (x) => (x < POSTO - 40 || x > POSTO + 250) && (x < BOMBAS - 30 || x > BOMBAS + 290);
    for (let x = 0; x < LM; x += 30) if (cerca(x)) t.ret(x, 158, 2, 13, '#6d5c48');
    for (const y of [161, 165]) for (let x = 0; x < LM; x++) if (cerca(x)) t.px(x, y, '#8a857a');
    const janelas = combustivel(t, BOMBAS);
    fazenda(t, SILOS);
    /* posto da PRF, com a caminhonete na frente */
    const px = POSTO;
    t.ret(px - 38, 169, 286, 7, '#8d8a82');
    t.ret(px, 112, 212, 58, '#c4b27a');
    t.ret(px, 156, 212, 14, '#2d4173');
    t.ret(px - 8, 98, 228, 15, '#2a3d70');
    t.ret(px - 8, 97, 228, 1, '#8d93a0');
    t.ret(px - 8, 113, 228, 2, '#1c2949');
    t.texto('POLÍCIA RODOVIÁRIA FEDERAL', px + 212 / 2 - t.largura('POLÍCIA RODOVIÁRIA FEDERAL') / 2, 104, '#d9d6c6');
    const vidros = [];
    for (const [x, w] of [[12, 34], [56, 34], [128, 34], [170, 32]]) {
      t.ret(px + x, 122, w, 20, '#e0dcc8');
      t.ret(px + x + 1, 123, w - 2, 18, '#56666f');
      vidros.push([px + x + 1, w - 2]);
      for (let i = 9; i < w - 2; i += 9) t.ret(px + x + i, 122, 1, 20, '#e0dcc8');
    }
    t.ret(px + 100, 120, 18, 50, '#5c5f5c');
    t.ret(px + 102, 122, 14, 48, '#8d8a7c');
    for (const x of [-6, 96, 214]) t.ret(px + x, 114, 3, 56, '#2a3d70');
    t.ret(px + 232, 62, 1, 108, '#8d8f90');
    t.ret(px + 233, 63, 16, 11, '#357a4e');
    t.poli([[px + 235, 68], [px + 241, 65], [px + 247, 68], [px + 241, 72]], '#d0ae3d');
    t.ret(px + 240, 67, 3, 3, '#33558f');
    caminhonete(t, px + 34, 176);
    /* pista de lá */
    for (let x = 0; x < LM; x++) for (let y = 176; y < 190; y++) {
      const n = ruido(x >> 1, y + 400);
      t.px(x, y, y === 177 || y === 188 ? '#b9b6aa' : n > 0.85 ? '#6d6e6e' : n < 0.12 ? '#54565a' : '#616265');
    }
    t.graduar(MEIO);
    if (!tema.dia) {
      t.acender(px + 106, 120, 150, 34, 1.3, [1, 0.88, 0.62]);
      t.acender(px + 106, 172, 150, 14, 1.4, [1, 0.88, 0.62]);
      t.acender(px + 106, 160, 90, 30, 0.6, [1, 0.88, 0.62]);
      const b = BOMBAS;
      t.acender(b + 78, 146, 92, 40, 1.5, [1, 0.95, 0.8]);
      t.acender(b + 78, 172, 110, 12, 1.2, [1, 0.95, 0.8]);
      t.acender(b + 224, 146, 70, 30, 1, [1, 0.88, 0.62]);
      t.acender(b - 2, 100, 18, 26, 0.9, [1, 0.92, 0.74]);
      for (const [x, w] of janelas) for (let j = 0; j < 22; j++) for (let i = 0; i < w; i++) t.px(x + i, 133 + j, j > 13 && (i >> 2) % 2 ? '#5d5038' : j < 7 ? '#8f7f56' : '#756744');
      t.acender(SILOS + 214, 146, 60, 34, 1, [1, 0.86, 0.6]);
      for (const [x, w] of vidros) for (let j = 0; j < 18; j++) for (let i = 0; i < w; i++) if ((i + 1) % 9) t.px(x + i, 123 + j, j < 7 ? '#8f7f56' : '#756744');
    }
    return t;
  }

  function placa(t, x, l1, l2) {
    const w = Math.max(t.largura(l1, F5), t.largura(l2, F5)) + 14;
    for (const d of [10, w - 12]) t.ret(x + d, 148, 3, 52, '#6d7173');
    t.ret(x, 112, w, 36, '#d3d4ca');
    t.ret(x + 1, 113, w - 2, 34, '#2c6547');
    t.texto(l1, x + 7, 119, '#dfe0d6', F5);
    t.texto(l2, x + 7, 133, '#dfe0d6', F5);
  }

  /* placas soltas da pista: assim cada volta mostra outras */
  const SINAIS = [
    [480, 'BR-277', 'KM 118'],
    [800, '110'],
    [960, 'CURITIBA 42', 'PARANAGUÁ 130'],
    [3380, '110'],
    [4100, 'BR-277', 'KM 119'],
    [4640, 'COMBUSTÍVEL', '500 M'],
    [6720, '110'],
    [7300, 'CURITIBA 41', 'PARANAGUÁ 131'],
    [8180, 'BR-277', 'KM 120'],
    [9660, 'POLÍCIA', 'RODOVIÁRIA 2 KM'],
  ];
  let sinais;
  function montarSinais() {
    return SINAIS.map(([em, a, b]) => {
      const t = new Tela(120, 190);
      if (b) placa(t, 2, a, b);
      else {
        t.ret(13, 150, 3, 52, '#6d7173');
        t.elipse(14.5, 144, 12, 12, '#a8372c');
        t.elipse(14.5, 144, 9.4, 9.4, '#dcdad0');
        t.texto(a, 8, 142, '#1c1f23');
      }
      t.graduar(NOITE);
      return [em, t];
    });
  }

  function montarPista() {
    const t = new Tela(LP, H);
    /* canteiro central com defensa metálica */
    for (let x = 0; x < LP; x++) for (let y = 190 - Math.round(ruido(x >> 1, 8) * 2); y < 205; y++) {
      const n = ruido(x >> 1, y + 60);
      t.px(x, y, n > 0.75 ? '#8a8d52' : n < 0.25 ? '#566036' : '#6d7541');
    }
    for (let x = 0; x < LP; x += 40) t.ret(x + 6, 192, 3, 13, '#6f7576');
    t.ret(0, 190, LP, 1, '#c3c7c5');
    t.ret(0, 191, LP, 2, '#a3a9a8');
    t.ret(0, 193, LP, 1, '#747b7c');
    t.ret(0, 194, LP, 2, '#9aa09f');
    t.ret(0, 196, LP, 1, '#5e6465');
    for (let x = 26; x < LP; x += 80) t.ret(x, 192, 3, 2, '#d2a13a');
    /* asfalto */
    for (let x = 0; x < LP; x++) for (let y = 205; y < 259; y++) {
      const n = ruido(x >> 1, y);
      const m = ruido(x >> 5, y >> 3);
      t.px(x, y, n > 0.93 ? '#83837f' : n < 0.07 ? '#525457' : m > 0.82 ? '#626467' : m < 0.15 ? '#717272' : '#6a6b6d');
    }
    const s = sorteio(5);
    for (let i = 0; i < 16; i++) {
      let x = 40 + s() * (LP - 260);
      let y = 210 + s() * 44;
      for (let k = 0; k < 70; k++) t.px(x, y, '#4a4c4f'), (x += 1), s() > 0.75 && (y += s() > 0.5 ? 1 : -1), (y = Math.max(208, Math.min(253, y)));
    }
    t.ret(0, 207, LP, 2, '#c9c6b8');
    t.ret(0, 254, LP, 3, '#cfccbe');
    for (let x = 0; x < LP; x += 120) t.ret(x + 20, 232, 52, 2, '#cfccbe');
    for (let x = 60; x < LP; x += 120) t.ret(x, 208, 3, 1, '#d8b13f'), t.ret(x, 257, 4, 1, '#d8b13f');
    /* acostamento e capim de cá */
    for (let x = 0; x < LP; x++) for (let y = 259; y < H; y++) {
      const n = ruido(x >> 1, y);
      const b = 263 + Math.round(ruido(x >> 2, 9) * 3);
      t.px(x, y, y < b ? (n > 0.8 ? '#8d8573' : n < 0.2 ? '#665f51' : '#7a7262') : n > 0.7 ? '#858a4f' : n < 0.25 ? '#4f5932' : '#687040');
    }
    t.graduar(NOITE);
    for (const x of POSTES) {
      t.acender(x + 20, 226, 120, 44, 0.95, [1, 0.86, 0.6]);
      t.acender(x + 20, 168, 100, 60, 0.55, [1, 0.86, 0.6]);
      t.ret(x, 76, 3, 126, tema.dia ? '#767c7e' : '#202428');
      t.ret(x + 2, 76, 1, 126, tema.dia ? '#9da2a2' : '#343a3f');
      t.linha(x + 1, 76, x + 18, 70, tema.dia ? '#767c7e' : '#202428', 2);
      t.ret(x + 16, 69, 11, 3, tema.dia ? '#9da2a2' : '#2a2f34');
      t.ret(x + 17, 72, 9, 1, tema.dia ? '#d9d7c8' : '#ffe9b4');
    }
    return t;
  }

  /* ---------- trânsito na pista de lá ---------- */
  const TRANSITO = [
    { tipo: 'carro', c: ['#4b4f54', '#7a7f84', '#a4a8aa'], em: 0 },
    { tipo: 'carro', c: ['#4c1d1a', '#79302a', '#994239'], em: 520 },
    { tipo: 'bau', c: ['#1f3350', '#304c72', '#45658f'], em: 1180 },
    { tipo: 'carro', c: ['#23262a', '#363b40', '#4d5358'], em: 1720 },
  ];
  const VOLTA = 2300;
  function outro(t, x, y, v) {
    const [esc, med, cla] = v.c;
    const bau = v.tipo === 'bau';
    peca(t, CONT, (b) => {
      const P = (l) => l.map(([u, w]) => [x + u, y - w]);
      if (bau) {
        b.poli(P([[44, 14], [44, 76], [186, 76], [186, 14]]), (i, j) => (y - j > 73 ? '#8b8d8c' : (i - x) % 18 === 0 ? '#5c6061' : '#6f7374'));
        b.poli(P([[0, 10], [0, 34], [7, 56], [38, 58], [38, 10]]), (i, j) => (y - j > 53 ? cla : y - j > 26 ? med : esc));
        b.poli(P([[5, 36], [10, 52], [27, 52], [27, 36]]), '#141b22');
        b.ret(x, y - 14, 186, 4, PRETO[2]);
        for (const u of [20, 134, 160]) rodaL(b, x + u, y, 11);
      } else {
        b.poli(P([[0, 8], [1, 19], [8, 23], [32, 26], [46, 38], [78, 39], [94, 28], [111, 26], [114, 18], [114, 8]]), (i, j) => (y - j > 36 ? cla : y - j > 20 ? med : esc));
        b.poli(P([[36, 26], [48, 36], [60, 36], [60, 26]]), '#141b22');
        b.poli(P([[63, 26], [63, 36], [77, 36], [90, 27]]), '#141b22');
        b.linha(x + 61, y - 25, x + 61, y - 9, esc);
        for (const u of [23, 91]) rodaL(b, x + u, y, 8.5);
        b.ret(x + 112, y - 24, 3, 4, '#8f2a20');
      }
      b.ret(x, y - (bau ? 24 : 20), 3, 4, tema.dia ? '#c9c8bb' : '#fff3cf');
    });
    const fy = y - (bau ? 22 : 18);
    t.halo(x, fy, 15, 10, '#e6dcb4', 0.8);
    if (!tema.dia) for (let i = 0; i < 70; i++) for (let j = -2; j < 5; j++) t.brilho(x - i, y + j - 3, '#a89f7f', 0.45 * (1 - i / 70));
  }

  /** Sedã na mesma pista, no sentido das motos; (x, y) é o para-choque de trás no chão, 53 pontos por metro. */
  const PRATA = ['#2f3337', '#4b5055', '#6c7276', '#8f9597'];
  function seda(t, x, y) {
    const P = (l) => l.map(([u, w]) => [x + u, y - w]);
    for (let j = -3; j <= 4; j++) for (let i = -6; i < 240; i++) {
      const d = Math.hypot((i - 116) / 122, j / 4.5);
      if (d < 1) t.brilho(x + i, y + j, '#040506', d < 0.85 ? 0.85 : 0.45);
    }
    peca(t, CONT, (b) => {
      b.poli(P([[2, 16], [0, 30], [3, 46], [10, 52], [40, 54], [66, 73], [84, 77], [124, 76], [142, 71], [170, 50], [206, 44], [226, 36], [231, 26], [230, 13], [8, 12]]), (i, j) => {
        const v = y - j;
        return PRATA[v > 71 ? 3 : v > 46 ? 2 : v > 41 ? 3 : v > 24 ? 2 : v > 16 ? 1 : 0];
      });
      /* vidros, com motorista e reflexo */
      b.poli(P([[50, 53], [70, 70], [84, 73], [100, 73], [100, 52]]), '#141b22');
      b.poli(P([[105, 52], [105, 73], [122, 72], [138, 68], [158, 50]]), '#141b22');
      b.poli(P([[116, 52], [118, 62], [126, 62], [129, 52]]), '#232b32');
      b.bola(x + 123, y - 66, 3.8, 4.4, ['#1f1813', '#33271f', '#4a392d']);
      b.poli(P([[74, 54], [86, 71], [90, 71], [79, 54]]), '#27333d');
      b.poli(P([[139, 52], [130, 69], [134, 68], [145, 52]]), '#27333d');
      /* portas, maçanetas, vinco e retrovisor */
      b.linha(x + 102, y - 51, x + 102, y - 17, PRATA[0]);
      b.linha(x + 160, y - 48, x + 156, y - 17, PRATA[0]);
      b.linha(x + 60, y - 51, x + 56, y - 34, PRATA[0]);
      b.linha(x + 58, y - 18, x + 164, y - 18, PRATA[0], 2);
      for (const u of [64, 107]) b.ret(x + u, y - 44, 10, 2, PRATA[0]), b.ret(x + u, y - 44, 10, 1, PRATA[3]);
      b.poli(P([[150, 57], [159, 57], [161, 51], [151, 51]]), PRATA[1]);
      /* para-choques, lanterna e farol */
      b.ret(x + 1, y - 27, 10, 3, PRATA[1]);
      b.poli(P([[2, 45], [14, 47], [16, 39], [2, 37]]), '#8f2a20');
      b.poli(P([[208, 41], [226, 35], [227, 30], [210, 34]]), tema.dia ? '#d3d4c8' : '#fff6d6');
      b.ret(x + 214, y - 22, 14, 4, '#15181b');
      for (const u of [43, 187]) {
        b.elipse(x + u, y - 19, 21, 20, '#090a0c');
        rodaL(b, x + u, y, 17);
        for (let k = 0; k < 5; k++) b.linha(x + u, y - 17, x + u + Math.cos(k * 1.257 + x * -0.05) * 9, y - 17 + Math.sin(k * 1.257 + x * -0.05) * 9, '#474d51', 2);
      }
    });
    if (!tema.dia) {
      t.halo(x + 3, y - 42, 15, 11, '#a02c24', 0.8);
      t.halo(x + 224, y - 34, 20, 13, '#efe6c2', 0.85);
      t.acender(x + 300, y - 2, 80, 9, 0.7, [1, 0.94, 0.74]);
    }
  }

  /** Helicóptero da PRF ao longe, voando para a esquerda. */
  function helicoptero(t, x, y, tempo) {
    peca(t, CONT, (b) => {
      const P = (l) => l.map(([u, w]) => [x + u, y + w]);
      b.poli(P([[24, -3], [52, -5], [54, -12], [58, -12], [57, -1], [24, 3]]), (i) => (i > x + 44 && i < x + 50 ? AMARELO : AZUL[3]));
      b.poli(P([[0, 2], [3, -4], [10, -8], [24, -8], [29, -3], [28, 4], [20, 7], [5, 7]]), (i, j) => (j > y + 1 && j < y + 4 ? AMARELO : j < y - 4 ? AZUL[4] : j > y + 4 ? AZUL[1] : AZUL[3]));
      b.poli(P([[2, 1], [5, -4], [11, -6], [12, 1]]), '#17212a');
      b.ret(x + 15, y - 6, 6, 6, '#17212a');
      b.ret(x + 13, y - 11, 6, 3, PRETO[3]);
      b.linha(x + 2, y + 11, x + 25, y + 11, PRETO[4]);
      b.linha(x + 8, y + 7, x + 7, y + 11, PRETO[3]);
      b.linha(x + 20, y + 7, x + 21, y + 11, PRETO[3]);
    });
    const r = 14 + 12 * Math.abs(Math.cos(tempo * 9));
    t.linha(x + 16 - r, y - 13, x + 16 + r, y - 13, tema.dia ? '#6f787d' : '#4a545b');
    const g = tempo * 14;
    t.linha(x + 56 - Math.cos(g) * 4, y - 8 - Math.sin(g) * 4, x + 56 + Math.cos(g) * 4, y - 8 + Math.sin(g) * 4, '#6f787d');
    if (tempo % 1.2 < 0.16) t.halo(x + 14, y + 9, 8, 6, '#c23a2b', 0.9), t.ret(x + 13, y + 8, 2, 2, '#e0563f');
  }

  /* ---------- a moto e o policial ---------- */
  function dobra(x0, y0, x1, y1, a, b, s) {
    const d = Math.max(Math.abs(a - b) + 0.1, Math.min(a + b - 0.05, Math.hypot(x1 - x0, y1 - y0)));
    const th = Math.atan2(y1 - y0, x1 - x0) + s * Math.acos((a * a + d * d - b * b) / (2 * a * d));
    return [x0 + a * Math.cos(th), y0 + a * Math.sin(th)];
  }

  /** Origem no ponto em que o pneu de trás toca o chão; `e` é a escala (60 pontos por metro em 1). */
  function moto(t, x0, y0, e, ang, o) {
    const X = (u) => x0 + u * e;
    const Y = (v) => y0 - (v + (o.salto || 0)) * e;
    const P = (l) => l.map(([u, v]) => [X(u), Y(v)]);
    const g = Math.max(1, Math.round(2 * e));

    /* rodas raiadas: não sobem com a suspensão */
    const roda = (u, r, disco) => {
      const cx = X(u);
      const cy = y0 - r * e;
      const R = r * e;
      peca(t, CONT, (b) => {
        for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d > R || d < R * 0.74) continue;
          const a = Math.atan2(y - cy, x - cx) - ang;
          const cravo = d > R - 1.6 && Math.sin(a * 22) > 0.55;
          b.px(x, y, d < R * 0.8 ? '#4c5256' : cravo ? '#0c0d0f' : y < cy - R * 0.6 ? '#2b2f33' : '#1a1c1f');
        }
        for (let k = 0; k < 9; k++) {
          const a = ang + (k * TAU) / 9;
          for (const d of [-0.16, 0.16]) b.linha(cx + Math.cos(a) * 2, cy + Math.sin(a) * 2, cx + Math.cos(a + d) * R * 0.76, cy + Math.sin(a + d) * R * 0.76, d > 0 ? '#737a7c' : '#4d5356');
        }
        b.elipse(cx, cy, disco * e, disco * e, (x, y) => (Math.hypot(x - cx, y - cy) > disco * e * 0.62 ? (ruido(x, y) > 0.8 ? '#4a4f52' : '#8a8f8f') : 0));
        b.elipse(cx, cy, 3.4 * e, 3.4 * e, '#33383b');
        b.px(cx, cy, '#a5a9a7');
      });
    };

    /* sombra no asfalto */
    for (let j = -3; j <= 4; j++) for (let i = -28; i < 126 * e; i++) {
      const d = Math.hypot((i - 47 * e) / (76 * e), j / 4.5);
      if (d < 1) t.brilho(x0 + i, y0 + j, '#040506', d < 0.8 ? 0.85 : 0.45);
    }

    /* perna e braço de lá; estacionada, a moto fica no cavalete, sem ninguém */
    const quadril = [X(21), Y(56)];
    const om = [X(31 + (o.inclina || 0)), Y(88)];
    const punho = [X(60), Y(73.5)];
    if (!o.vazia) peca(t, CONT, (b) => {
      const [cx, cy] = dobra(om[0] + 3 * e, om[1], punho[0] + 5 * e, punho[1] - e, 19 * e, 20 * e, 1);
      b.membro(om[0] + 3 * e, om[1], 4.6 * e, cx, cy, 3.8 * e, PRETO);
      b.membro(cx, cy, 3.8 * e, punho[0] + 5 * e, punho[1] - e, 2.8 * e, PRETO);
    });

    roda(0, 20, 7.5);
    /* para-lama da frente e garfo */
    roda(95, 20.5, 11);
    peca(t, CONT, (b) => {
      b.membro(X(0), y0 - 20 * e, 2.6 * e, X(40), Y(27), 3 * e, ACO.slice(0, 4));
      b.elipse(X(0), y0 - 20 * e, 2.6 * e, 2.6 * e, ACO[1]);
      b.membro(X(80), Y(60), 2 * e, X(88), Y(39), 2 * e, ['#6f5a28', '#94793a', '#b79a52', '#cfb571']);
      b.membro(X(87), Y(41), 2.5 * e, X(95), y0 - 20.5 * e, 2.2 * e, PRETO);
      b.poli(P([[78, 40], [86, 45], [98, 44], [108, 38], [106, 36], [97, 41], [87, 42], [80, 37]]), PRETO[2]);
      b.elipse(X(95), y0 - 20.5 * e, 2 * e, 2 * e, ACO[2]);
    });

    /* motor, quadro e escapamento */
    peca(t, CONT, (b) => {
      b.poli(P([[30, 16], [36, 11], [64, 10], [73, 20], [74, 42], [58, 46], [34, 46], [28, 30]]), PRETO[1]);
      b.poli(P([[38, 10], [65, 9], [74, 19], [70, 20], [62, 13], [38, 14]]), ACO[2]);
      b.elipse(X(48), Y(23), 8 * e, 8 * e, (x, y) => (Math.hypot(x - X(48), y - Y(23)) > 6.2 * e ? PRETO[3] : PRETO[2]));
      b.elipse(X(48), Y(23), 2.6 * e, 2.6 * e, ACO[1]);
      for (let k = 0; k < 4; k++) b.linha(X(56), Y(29 + k * 3), X(69), Y(31 + k * 3), k % 2 ? ACO[1] : ACO[0]);
      b.linha(X(30), Y(45), X(40), Y(16), ACO[1], g);
      /* amortecedor traseiro */
      for (let k = 0; k < 6; k++) b.linha(X(23 + k * 1.2), Y(32 + k * 2.4), X(28 + k * 1.2), Y(31 + k * 2.4), k % 2 ? '#c9c7bd' : '#6d7173', 1);
      /* protetor de motor */
      const cano = [[60, 45], [77, 38], [79, 27], [72, 16], [58, 13]];
      for (let i = 0; i < 4; i++) b.linha(X(cano[i][0]), Y(cano[i][1]), X(cano[i + 1][0]), Y(cano[i + 1][1]), ACO[2], g);
    });
    peca(t, CONT, (b) => {
      b.membro(X(-15), Y(47), 3.8 * e, X(17), Y(36), 3.6 * e, ACO);
      b.elipse(X(-17), Y(47.6), 1.4 * e, 2.6 * e, '#15171a');
      b.linha(X(17), Y(36), X(34), Y(20), ACO[1], g);
    });

    /* rabeta, banco, baú e placa */
    peca(t, CONT, (b) => {
      b.poli(P([[-12, 46], [-24, 33], [-21, 32], [-6, 46]]), PRETO[1]);
      b.ret(X(-25), Y(38), Math.round(4 * e), Math.round(6 * e), '#a9a8a0');
      b.poli(P([[-17, 52], [-14, 56], [22, 54], [32, 46], [16, 43], [-6, 46]]), (x, y) => AZUL[y < Y(52) ? 3 : y < Y(47) ? 2 : 1]);
      b.ret(X(-6), Y(51), Math.round(12 * e), 1, AMARELO);
      b.poli(P([[-4, 58], [10, 59], [18, 55], [40, 52], [45, 56], [47, 50], [38, 48], [16, 50], [-4, 54]]), PRETO[2]);
      b.linha(X(-3), Y(58), X(10), Y(58.6), PRETO[4]);
      b.ret(X(-19), Y(54), Math.round(3 * e), Math.round(3 * e), '#b5281e');
    });
    if (o.bau) peca(t, CONT, (b) => {
      b.linha(X(-20), Y(58), X(0), Y(58), PRETO[3], g);
      b.poli(P([[-26, 60], [-27, 74], [-24, 77], [-5, 77], [-2, 73], [-3, 60]]), (x, y) => PRETO[y < Y(75) ? 4 : y < Y(69) ? 2 : 1]);
      b.linha(X(-26), Y(68.6), X(-3), Y(68.6), PRETO[0]);
      b.ret(X(-22), Y(73), Math.round(5 * e), 1, '#c9c7bd');
    });
    /* antena e luz de emergência na traseira */
    t.linha(X(-10), Y(58), X(-17), Y(92), '#15171a');
    const luz = Math.floor(o.tempo * 1.4 + (o.fase || 0)) % 4;
    t.ret(X(-13), Y(o.bau ? 80 : 63), Math.round(5 * e), Math.round(3 * e), luz === 0 ? '#c23a2b' : '#4a1814');
    if (luz === 0) t.halo(X(-11), Y(o.bau ? 79 : 62), 11, 8, '#8f2a20', 0.7);

    /* perna de cá: calça cáqui, joelheira e bota de cano alto */
    const pedal = [X(39), Y(25)];
    const [jx, jy] = dobra(quadril[0], quadril[1], pedal[0], pedal[1], 26 * e, 25 * e, -1);

    /* tanque e carenagem azuis, com a faixa amarela, o emblema e a bandeira */
    peca(t, CONT, (b) => {
      b.poli(P([[78, 58], [92, 57], [110, 51], [106, 48], [90, 47], [80, 48]]), (x, y) => AZUL[y < Y(54) ? 3 : 1]);
      b.poli(P([[42, 52], [45, 62], [54, 69], [66, 69], [78, 64], [86, 57], [84, 46], [77, 34], [70, 34], [64, 45], [50, 47]]), (x, y) => {
        const v = (y0 - y) / e;
        return AZUL[v > 65 ? 4 : v > 58 ? 3 : v > 45 ? 2 : 1];
      });
      b.poli(P([[46, 63], [54, 69], [66, 69], [70, 67], [56, 66]]), AMARELO);
      b.texto('PRF', X(58), Y(62.5), AMARELO);
      escudo(b, X(76.5), Y(51), 0.8 * e);
      b.ret(X(69), Y(45), Math.round(5 * e), Math.round(4 * e), '#357a4e');
      b.ret(X(70.5), Y(44), 2, 2, AMARELO);
    });
    /* farol, para-brisa, guidão, espelho e protetor de mão */
    peca(t, CONT, (b) => {
      b.poli(P([[82, 66], [90, 64], [92, 57], [84, 57]]), PRETO[2]);
      b.poli(P([[86, 64], [91, 63], [92, 58], [87, 58]]), tema.dia ? '#d3d4c8' : '#fff6d6');
      b.poli(P([[78, 66], [86, 66], [78, 86], [74, 87], [73, 84]]), (x, y) => (tema.dia ? (y < Y(80) ? '#8fa7b4' : '#6d8693') : y < Y(80) ? '#3a4a56' : '#27333d'));
      b.linha(X(79), Y(60), X(66), Y(74), PRETO[3], g);
    });
    t.linha(X(68), Y(74), X(70), Y(86), PRETO[2]);
    t.elipse(X(70), Y(88), 3.4 * e, 2.6 * e, PRETO[1]);
    t.elipse(X(69.4), Y(88), 1.8 * e, 1.6 * e, tema.dia ? '#9fb0b8' : '#46535c');

    if (o.vazia) {
      peca(t, CONT, (b) => {
        b.linha(X(36), Y(14), X(28), y0, ACO[1], g);
        b.membro(X(60), Y(74), 1.8 * e, X(69), Y(73), 1.8 * e, PRETO);
      });
      /* capacete pousado no banco */
      const hx = X(22);
      const hy = Y(66);
      peca(t, CONT, (b) => {
        b.poli([[-9.4, 1], [-9, -4], [-5.4, -8.6], [0, -10.2], [5.4, -8.6], [9, -4], [9.8, 1], [10.6, 5], [8, 9], [2, 9.8], [-5, 8], [-8.6, 5]].map(([a, c]) => [hx + a * e, hy + c * e]), (x, y) => {
          const v = (y - hy) / e;
          return v > 5.4 ? '#b8962c' : v > 3.2 ? AZUL[2] : v < -5 ? '#dcdcd5' : x < hx - 5 * e ? '#9d9e9a' : '#c4c5c0';
        });
        b.poli([[4.2, -4.6], [8.4, -4.6], [9.8, -0.6], [9.6, 3], [4.8, 3.4], [3.6, -0.4]].map(([a, c]) => [hx + a * e, hy + c * e]), '#0e1216');
        b.texto('PRF', hx - 8.4, hy - 3, '#1d2d49');
      });
    } else peca(t, CONT, (b) => {
      peca(b, JUNTA, (k) => {
        k.membro(pedal[0] - 2 * e, pedal[1] + 2 * e, 2.6 * e, pedal[0] + 8 * e, pedal[1] + 2.6 * e, 2.1 * e, COIOTE);
        k.membro(misto(jx, pedal[0], 0.34), misto(jy, pedal[1], 0.34), 4.7 * e, pedal[0], pedal[1], 3.5 * e, COIOTE);
        k.linha(misto(jx, pedal[0], 0.6) - 4 * e, misto(jy, pedal[1], 0.6), misto(jx, pedal[0], 0.6) + 4 * e, misto(jy, pedal[1], 0.6) + 1, COIOTE[0]);
      });
      peca(b, JUNTA, (k) => {
        k.membro(quadril[0], quadril[1], 7.4 * e, jx, jy, 5.6 * e, CAQUI, 0.5);
        k.membro(jx, jy, 5.4 * e, misto(jx, pedal[0], 0.32), misto(jy, pedal[1], 0.32), 4.8 * e, CAQUI);
        k.bola(jx + 1.6 * e, jy + 0.6 * e, 4.6 * e, 5 * e, PRETO);
      });
      /* coldre na coxa */
      peca(b, JUNTA, (k) => {
        const a = [misto(quadril[0], jx, 0.42), misto(quadril[1], jy, 0.42)];
        k.poli([[a[0] - 5 * e, a[1] - 5 * e], [a[0] + 3 * e, a[1] - 3 * e], [a[0] + 2 * e, a[1] + 5 * e], [a[0] - 4 * e, a[1] + 4 * e]], COIOTE[2]);
        k.ret(a[0] - 6 * e, a[1] - 6 * e, Math.round(4 * e), Math.round(3 * e), PRETO[2]);
      });
      /* jaqueta azul e colete preto */
      const [qx, qy] = quadril;
      const dx = om[0] - qx;
      const T = (u, v) => [qx + dx * v + u * e, misto(qy, om[1], v)];
      peca(b, JUNTA, (k) => {
        k.poli([T(-8, -0.06), T(-10, 0.5), T(-9.6, 0.86), T(-6, 1.1), T(3, 1.14), T(7.4, 0.94), T(9, 0.6), T(8.4, 0), T(5, -0.14)], (x) => {
          const q = (x - qx - dx * 0.5) / (9 * e);
          return AZUL[q > 0.6 ? 3 : q > -0.4 ? 2 : 1];
        });
      });
      peca(b, JUNTA, (k) => {
        k.poli([T(-10.4, 0.2), T(-11.4, 0.55), T(-10.6, 0.94), T(-4, 1.06), T(4, 1.04), T(9, 0.88), T(10.6, 0.55), T(9.6, 0.2)], (x) => {
          const q = (x - qx - dx * 0.6) / (10 * e);
          return PRETO[q > 0.6 ? 3 : q > -0.5 ? 2 : 1];
        });
        const a = T(4, 0.42);
        k.ret(a[0], a[1], Math.round(7 * e), Math.round(7 * e), PRETO[1]);
        k.ret(a[0], a[1], Math.round(7 * e), 1, PRETO[4]);
        const c = T(-10, 0.2);
        k.linha(c[0], c[1], ...T(9, 0.2), PRETO[0]);
      });
      /* capacete branco e amarelo, com viseira escura */
      const v = o.olha || 0;
      const hx = om[0] + 5.4 * e;
      const hy = om[1] - 14.4 * e;
      const C = (l) => l.map(([a, c]) => [hx + a * e, hy + c * e]);
      peca(b, JUNTA, (k) => {
        k.membro(hx - 2 * e, hy + 7 * e, 4 * e, om[0], om[1] - 2 * e, 4.4 * e, PRETO);
        k.poli(C([[-9.4, 1], [-9, -4], [-5.4, -8.6], [0, -10.2], [5.4, -8.6], [9, -4], [9.8, 1], [10.6, 5], [8, 9], [2, 9.8], [-5, 8], [-8.6, 5]]), (x, y) => {
          const b1 = (y - hy) / e;
          const a1 = (x - hx) / e;
          if (b1 > 5.4) return '#b8962c';
          if (b1 > 3.2 && a1 < 4) return AZUL[2];
          return a1 < -5.4 || b1 > 2 ? '#9d9e9a' : b1 < -5 ? '#dcdcd5' : '#c4c5c0';
        });
        if (v) {
          k.poli(C([[-5, -4.4], [6, -4.6], [8.4, -1], [7.8, 3.6], [-3.6, 3.8], [-6, 0]]), '#0e1216');
          k.linha(hx - 3 * e, hy - 3 * e, hx + 3 * e, hy - 3 * e, '#46535e');
        } else {
          k.poli(C([[4.2, -4.6], [8.4, -4.6], [9.8, -0.6], [9.6, 3], [4.8, 3.4], [3.6, -0.4]]), '#0e1216');
          k.linha(hx + 5 * e, hy - 3.2 * e, hx + 8 * e, hy - 3 * e, '#46535e');
          if (e > 0.95) k.texto('PRF', hx - 8.4, hy - 3, '#1d2d49');
          else k.linha(hx - 7 * e, hy - 2, hx + 2 * e, hy - 3, '#1d2d49', 2);
        }
      });
      /* braço de cá, com cotoveleira, faixa e luva */
      const [cx, cy] = dobra(om[0] - e, om[1] + e, punho[0], punho[1], 19 * e, 20 * e, 1);
      peca(b, JUNTA, (k) => {
        k.membro(punho[0] - 2.6 * e, punho[1] - e, 3 * e, punho[0] + 2 * e, punho[1], 3.2 * e, PRETO);
      });
      peca(b, JUNTA, (k) => {
        k.membro(om[0] - e, om[1] + e, 5.4 * e, cx, cy, 4.4 * e, AZUL, 0.5);
        k.membro(cx, cy, 4.4 * e, misto(cx, punho[0], 0.82), misto(cy, punho[1], 0.82), 3.2 * e, AZUL, 0.5);
        k.membro(misto(cx, punho[0], 0.1), misto(cy, punho[1], 0.1), 3.6 * e, misto(cx, punho[0], 0.6), misto(cy, punho[1], 0.6), 2.8 * e, PRETO);
        const a = [misto(om[0], cx, 0.5), misto(om[1], cy, 0.5)];
        k.ret(a[0] - 3 * e, a[1] - 1, Math.round(6 * e), 2, AMARELO);
      });
      b.poli(P([[60, 78], [66, 76], [68, 70], [64, 69]]), PRETO[1]);
    });

    if (!tema.dia && !o.vazia) {
      t.halo(X(90), Y(61), 17 * e, 12 * e, '#efe6c2', 0.85);
      t.halo(X(-18), Y(52), 10 * e, 8 * e, '#a02c24', 0.7);
    }
  }

  /** Facho do farol no asfalto, à frente da moto. */
  function facho(t, x, y, e) {
    if (tema.dia) return;
    for (let i = 0; i < 170 && x + i < W; i++) {
      const k = i / 170;
      const c = y - 60 * e + k * 58 * e;
      const a = (3 + k * 15) * e;
      for (let j = Math.floor(c - a); j < c + a; j++) t.brilho(x + i, j, '#b3a987', (1 - Math.abs(j - c) / a) * (1 - k) * (j > 205 ? 0.5 : 0.16));
    }
    t.acender(x + 90, y - 4, 90, 9 * e, 0.7, [1, 0.94, 0.74]);
  }

  /** Pátio do posto de combustível, onde as motos param para o café. */
  let patio;
  function montarPatio() {
    const t = new Tela(W, H);
    const topo = 206;
    const g = noite(0.5, 0.42, 0.43, 0.48).hex;
    /* canteiro entre a estrada e o pátio */
    for (let y = 187; y < topo; y++) for (let x = 0; x < W; x++) {
      const n = mancha(x / 9, y / 4) + (ruido(x, y) - 0.5) * 0.7;
      t.px(x, y, g(y < 190 ? '#7c7b73' : n > 0.66 ? '#8b8a5e' : n < 0.3 ? '#5d6442' : '#717650'));
    }
    for (let y = topo; y < H; y++) for (let x = 0; x < W; x++) {
      const junta = (y - topo) % 26 === 12 || Math.abs((x - 240) / (1 + (y - topo) / 60)) % 74 < 0.8;
      const n = mancha(x / 26, y / 9) + (ruido(x, y) - 0.5) * 0.4;
      t.px(x, y, g(y < topo + 2 ? '#c9c7bd' : y < topo + 4 ? '#5f605d' : junta ? '#64645f' : n > 0.72 ? '#8f8e87' : n < 0.28 ? '#74746e' : '#82817a'));
    }
    return t;
  }
  /* a farda dos motociclistas sem o capacete */
  const FARDA = {
    calca: CAQUI, bota: COIOTE, camisa: AZUL, colete: PRETO, cano: 0.44, joelheira: PRETO,
    manga: (k, x, y, e) => k.ret(x - 3 * e, y - 1, Math.round(6 * e), 2, AMARELO),
  };
  const NO_POSTO = (BOMBAS - 118) / FM; /* ponto da estrada em frente às bombas */

  const cena = {
    nome: 'Motos da PRF',
    detalhe: 'Polícia Rodoviária Federal · patrulha de moto na rodovia',
    relogio: { x: 240, y: 13, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#94907d' },
    foco: [130, 340, 238], /* em pé: de onde a onde a vista passeia e onde para no café */
    evento: { nome: 'Ver o posto', em: (POSTO - 400) / FM / VEL, periodo: CICLO },
    iniciar() {
      ceu = montarCeu();
      serra = montarSerra();
      campo = montarCampo();
      margem = montarMargem();
      pista = montarPista();
      sinais = montarSinais();
      patio = montarPatio();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const rol = cafe ? NO_POSTO : tempo * VEL;
      if (cafe) tempo += s;
      const passo = Math.floor(tempo * 12) / 12;
      const c = tempo % CICLO;
      t.d.set(ceu.d);
      t.x0 = 0;
      t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      t.faixa(serra, rol * FS);
      if (c > 53 && c < 70) helicoptero(t, Math.round(500 - (c - 53) * 34), Math.round(86 + 2 * Math.sin(tempo * 0.9)), tempo);
      t.faixa(campo, rol * FC);
      t.faixa(margem, rol * FM);
      for (const v of TRANSITO) {
        const x = VOLTA - 300 - ((((tempo * VEL * 0.98 + v.em) % VOLTA) + VOLTA) % VOLTA);
        if (x > -200 && x < W + 80) outro(t, Math.round(x), 187, v);
      }
      if (cafe) {
        t.colar(patio, 0, 0);
        const S = Math.floor(s * 12) / 12;
        const luz = { salto: 0, vazia: true, tempo: 0.8, olha: 0 };
        moto(t, 42, 250, 1, 0.3, { ...luz, bau: true });
        moto(t, 336, 246, 0.95, 0.9, { ...luz, bau: false });
        mesinha(t, 236, 247, S, 34);
        [[196, 250, 1], [280, 252, -1]].forEach(([x, y, lado], i) => {
          sombraNoChao(t, x, y, 19);
          emPe(t, x, y, lado, 0.86, { ...FARDA, pele: PELES[i], cabelo: CABELOS[i], s: S, resp: respira(S, i), gole: gole(S, i), fala: falando(S, i) && Math.floor(S * 6) % 2 === 0 });
        });
        if (!tema.dia) t.acender(236, 214, 190, 70, 0.25, [1, 0.9, 0.7]);
        return;
      }
      for (const [em, s] of sinais) {
        const x = ((((em - Math.floor(rol) + 200) % LG) + LG) % LG) - 200;
        if (x < W) t.colar(s, x, 0);
      }
      t.faixa(pista, rol);

      const naTela = (x) => ((((x - Math.floor(rol) + 200) % LP) + LP) % LP) - 200;
      for (const x of POSTES) {
        const p = naTela(x + 21);
        if (p > -30 && p < W + 30) t.halo(p, 73, 20, 12, '#b0935e', 0.75);
      }

      /* formação escalonada; aos 20 s a da frente troca de faixa para passar um carro; aos 41 s
         a de trás emparelha, assume a ponta e, no fim, as duas voltam às posições */
      const desvia = suave(19.5, 22.5, c) - suave(34.6, 37.6, c);
      const junto = suave(41, 46, c);
      const ponta = suave(51, 55, c);
      const volta = suave(62, 70, c);
      if (c > 21 && c < 35.5) seda(t, Math.round(520 - (c - 21) * 58), 229);
      const motos = [
        { x: 262 + 13 * Math.sin(tempo * 0.19 + 1) + 22 * desvia - 74 * junto - 88 * ponta + 162 * volta, y: Math.round(229 + 16 * desvia), e: 0.88 + 0.09 * desvia, bau: false, fase: 2, olha: (c > 10 && c < 12.4) || (c > 47 && c < 49.4) ? 1 : 0 },
        { x: 72 + 10 * Math.sin(tempo * 0.23) + 178 * junto + 34 * ponta - 212 * volta, y: 250, e: 1, bau: true, fase: 0, olha: (c > 15 && c < 17.4) || (c > 57 && c < 59.6) ? 1 : 0 },
      ];
      for (const m of motos) {
        const salto = Math.sin(passo * 5 + m.fase) > 0.6 || Math.sin(passo * 3.1 + m.fase * 2) > 0.9 ? 0.9 : 0;
        const x = Math.round(m.x);
        facho(t, x + 92 * m.e, m.y, m.e);
        moto(t, x, m.y, m.e, rol / (20 * m.e), { salto, bau: m.bau, fase: m.fase, olha: m.olha, tempo: passo });
      }
      /* sob o poste, moto e policial clareiam */
      for (const x of POSTES) {
        const p = naTela(x + 21);
        if (p > -70 && p < W + 70) t.acender(p, 196, 80, 74, 0.45, [1, 0.86, 0.6]);
      }
    },
  };
  return cena;
})();
