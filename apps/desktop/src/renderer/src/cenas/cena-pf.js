/* Dupla da Polícia Federal: cruza a cidade de Mustang, leva os materiais apreendidos para a delegacia, volta e vai embora. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, F5, noite, tema, ceuDia, copo, vapor, mesinha, sombraNoChao, gole, falando, respira } = PX;

  const NOITE = noite(0.5, 0.4, 0.41, 0.47);
  const CONT = '#050608';
  const JUNTA = '#090a0d';
  const OURO = '#c9a13c';
  const COURO = ['#120e0b', '#1e1813', '#2c241c', '#3d3329'];
  /* tecido e lataria pretos: de dia os tons partem de mais baixo, para não virar cinza */
  let PRETO;
  let COLETE;
  let CARRO;
  function tingir() {
    const d = tema.dia;
    PRETO = d ? ['#030405', '#07090b', '#0c0f12', '#14181c', '#1f252a'] : ['#0c0e11', '#15181c', '#1e2227', '#2a2f35', '#3a4148'];
    COLETE = d ? ['#020303', '#050607', '#090b0d', '#0f1215', '#171b1f'] : ['#090a0c', '#101215', '#17191d', '#202428', '#2d3237'];
    CARRO = d ? ['#010202', '#030405', '#06080a', '#0d1115', '#2b3740'] : ['#07080a', '#0c0e12', '#13171c', '#1d232a', '#3a4650'];
  }
  const JEANS = ['#26344a', '#364862', '#4a5f7c', '#607795', '#7a90aa'];
  const PELES = [['#4f3224', '#6d4833', '#8a5f45', '#a37659'], ['#6e4733', '#8d5f45', '#ad7b5b', '#c69876']];
  const CABELOS = [['#0b0a09', '#14110f', '#221d19'], ['#1a120d', '#2a1d15', '#3d2c20']];

  const misto = (a, b, k) => a + (b - a) * k;
  const suave = (a, b, v) => {
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  const pulso = (a, b, v, r = 0.4) => suave(a, a + r, v) - suave(b - r, b, v);
  const TAU = Math.PI * 2;

  /* ---------- a delegacia ---------- */
  const PX0 = 48; /* vão da porta */
  const PX1 = 120;
  const PY0 = 94;
  const BASE = 203; /* pé da fachada */
  let ceu;
  let predios;
  let mundo;
  let saguao;
  const M = 3600; /* volta completa: a delegacia ocupa de 0 a 480, o resto é avenida */

  function dobro(t, s, x, y, c) {
    const m = new Tela(130, 14);
    m.texto(s, 0, 4, '#ffffff', F5);
    for (let j = 0; j < 14; j++) for (let i = 0; i < 130; i++) if (m.ler(i, j)) t.ret(x + i * 2, y + (j - 4) * 2, 2, 2, c);
  }
  /** Emblema dourado, simplificado. */
  function emblema(t, x, y, r) {
    for (let k = 0; k < 16; k++) t.linha(x, y, x + Math.cos((k * TAU) / 16) * r, y + Math.sin((k * TAU) / 16) * r, k % 2 ? '#8a6a24' : OURO, r > 6 ? 2 : 1);
    t.elipse(x + 0.5, y + 0.5, r * 0.72, r * 0.72, OURO);
    t.elipse(x + 0.5, y + 0.5, r * 0.52, r * 0.52, '#2c4f7c');
    t.ret(x, y - r * 0.3, Math.max(1, Math.round(r * 0.12)), Math.max(2, Math.round(r * 0.7)), '#d9d6c6');
    if (r > 8) t.ret(x - 2, y - 4, 5, 2, '#b5452f');
  }

  function montarCeu() {
    const t = new Tela(W, H);
    const s = sorteio(41);
    if (tema.dia) ceuDia(t, 150, 88);
    else {
      t.degrade(0, 150, ['#080a0f', '#0b0f15', '#11171e', '#182028', '#20272d', '#2a2c2c']);
      for (let i = 0; i < 46; i++) t.px(ruido(i, 260) * W, ruido(i, 261) * 60, ruido(i, 262) > 0.75 ? '#7b8690' : '#353f49');
      for (const [cx, cy, l] of [[60, 34, 60], [390, 26, 70]]) for (let i = 0; i < 6; i++) {
        const y = cy + (i - 3) * 2;
        t.elipse(cx + (s() - 0.5) * l, y, l * (0.17 + s() * 0.3), 2.2, (a, b) => (b < y ? '#1b232b' : '#131a21'));
      }
    }
    return t;
  }

  function montarDelegacia(t) {
    const s = sorteio(43);
    const c = new Tela(W, H);
    /* árvores no fundo, à direita */
    for (const [x, y, r] of [[432, 150, 24], [462, 138, 30], [484, 156, 26], [6, 152, 20]])
      for (let i = 0; i < 12; i++) c.bola(x + (s() - 0.5) * r * 1.4, y + (s() - 0.5) * r * 1.3, r * (0.35 + s() * 0.2), r * (0.3 + s() * 0.2), ['#24372a', '#304837', '#3f5b42', '#52704d']);
    c.ret(420, 160, 60, 43, '#3c4a38');
    c.ret(0, 160, 14, 43, '#3c4a38');
    /* corpo do prédio */
    for (let y = 64; y < BASE; y++) for (let x = 14; x < 420; x++) {
      const n = ruido(x >> 2, y >> 1);
      c.px(x, y, (x - 14) % 58 === 0 || (y - 64) % 46 === 0 ? '#827f77' : n > 0.88 ? '#a8a59b' : n < 0.1 ? '#97948b' : '#9f9c92');
    }
    c.ret(10, 60, 414, 5, '#5d6063');
    c.ret(10, 60, 414, 1, '#8b8f91');
    c.ret(14, 65, 406, 2, '#6f6c65');
    c.ret(14, 194, 406, 9, '#6b6963');
    /* pórtico escuro em volta da porta */
    c.ret(PX0 - 14, 66, PX1 - PX0 + 28, 137, '#3c4247');
    c.ret(PX0 - 14, 66, 2, 137, '#565d62');
    c.ret(PX1 + 12, 66, 2, 137, '#282d31');
    c.ret(PX0 - 18, 86, PX1 - PX0 + 36, 5, '#6c7377');
    c.ret(PX0 - 18, 91, PX1 - PX0 + 36, 1, '#24282b');
    c.texto('DELEGACIA', (PX0 + PX1) / 2 - c.largura('DELEGACIA', F5) / 2, 73, '#d6d3c5', F5);
    /* letreiro */
    emblema(c, 166, 85, 12);
    dobro(c, 'POLÍCIA FEDERAL', 187, 80, '#3a3224');
    dobro(c, 'POLÍCIA FEDERAL', 186, 79, OURO);
    /* janelas em fita */
    const janelas = [];
    for (let x = 152; x < 400; x += 32) {
      c.ret(x, 112, 30, 40, '#4c5256');
      c.ret(x + 1, 113, 28, 38, '#5c727f');
      for (let k = 0; k < 14; k++) c.linha(x + 4 + k, 150 - k * 2, x + 6 + k, 148 - k * 2, '#7a919d');
      c.ret(x + 1, 128, 28, 1, '#4c5256');
      janelas.push(x + 1);
    }
    c.ret(150, 152, 252, 3, '#c0bdb2');
    /* jardineira */
    c.ret(150, 190, 250, 13, '#7c7a73');
    c.ret(150, 190, 250, 2, '#a8a59b');
    for (let x = 152; x < 398; x += 6) c.bola(x + s() * 4, 188 - s() * 4, 5, 4.5, ['#2b4030', '#39523c', '#4b6749', '#5e7b57']);
    /* mastros: Brasil, Paraná e a corporação */
    for (const x of [430, 446, 462]) c.ret(x, 78, 1, 125, '#a9abaa');
    /* calçada, meio-fio e pátio de blocos */
    for (let y = BASE; y < H; y++) for (let x = 0; x < W; x++) {
      const n = ruido(x >> 1, y);
      if (y < 216) c.px(x, y, (x + (y - BASE) * 2) % 44 === 0 ? '#7f7c74' : n > 0.88 ? '#a6a399' : '#98958b');
      else if (y < 219) c.px(x, y, y === 216 ? '#bcb9ae' : '#77756e');
      else {
        const l = Math.floor((y - 219) / 4);
        const q = x + (l % 2) * 5;
        c.px(x, y, (y - 219) % 4 === 3 || q % 10 === 0 ? '#5c5b58' : ruido(Math.floor(q / 10), l) > 0.7 ? '#7c7b77' : ruido(Math.floor(q / 10), l) < 0.2 ? '#696865' : '#737270');
      }
    }
    /* batentes amarelos do estacionamento */
    for (const x of [150, 214, 278, 342, 406]) {
      c.poli([[x, 226], [x + 4, 219], [x + 34, 219], [x + 38, 226]], '#c9a532');
      c.ret(x + 4, 219, 30, 2, '#dcc05a');
      c.ret(x, 226, 38, 1, '#4b4a47');
    }
    c.graduar(NOITE);
    if (!tema.dia) {
      const v = [1, 4, 5];
      janelas.forEach((x, i) => {
        const aceso = v.includes(i);
        for (let y = 113; y < 151; y++) for (let k = 0; k < 28; k++) if (y !== 128) c.px(x + k, y, aceso ? (y < 128 ? '#7d704c' : k % 9 === 0 ? '#5c5238' : '#6d6142') : (k + y) % 40 < 3 ? '#1f2932' : '#161d24');
      });
      c.acender(84, 150, 96, 74, 1.1, [1, 0.88, 0.64]);
      c.acender(84, 214, 110, 34, 1.5, [1, 0.88, 0.64]);
      c.acender(276, 84, 150, 26, 0.9, [1, 0.88, 0.62]);
      c.acender(300, 236, 170, 44, 0.75, [1, 0.92, 0.76]);
      c.acender(446, 120, 34, 70, 0.4, [1, 0.92, 0.76]);
    }
    t.colar(c, 0, 0);
    /* o vão da porta fica por conta do saguão */
    if (!tema.dia) for (const x of [PX0 + 10, PX1 - 12]) t.ret(x, 91, 4, 1, '#ffe9b4'), t.halo(x + 2, 93, 14, 10, '#b0935e', 0.6);
  }

  /* ---------- a avenida ---------- */
  const POSTES = [560, 880, 1200, 1520, 1840, 2160, 2480, 2800, 3120, 3420];

  /** Torres ao longe, em duas camadas; correm devagar atrás dos prédios. */
  function montarPredios() {
    const w = 1100;
    const t = new Tela(w, H);
    const s = sorteio(64);
    const jan = [];
    for (const [topo, vao, cores] of [[74, 40, ['#7d858c', '#727a82']], [100, 34, ['#6a6f74', '#7a726a', '#626b6c']]]) {
      let x = 0;
      while (x < w - 14) {
        const lw = Math.min(w - x, 18 + Math.floor(s() * 26));
        const y = Math.round(topo + s() * vao);
        const cor = cores[Math.floor(s() * cores.length)];
        t.ret(x, y, lw, 204 - y, cor);
        t.ret(x + lw - 3, y, 3, 204 - y, '#50565c');
        if (s() > 0.5) t.ret(x + 5, y - 5, 8, 5, cor);
        if (s() > 0.7) t.linha(x + 8, y - 5, x + 8, y - 17, '#50565c');
        for (let j = y + 5; j < 200; j += 6) for (let i = 3; i < lw - 5; i += 5) t.ret(x + i, j, 3, 3, '#454c53'), s() > 0.9 && jan.push([x + i, j, s() > 0.3 ? '#6b5a38' : '#48565f']);
        x += lw + (s() > 0.7 ? Math.floor(s() * 10) : 0);
      }
    }
    t.graduar(noite(0.35, 0.24, 0.26, 0.33, [0.5, 0.62, 66]));
    if (!tema.dia) for (const [x, y, q] of jan) t.ret(x, y, 3, 3, q);
    return t;
  }

  /** Pedestre parado na calçada. */
  function civil(c, x, y, o) {
    const e = 0.72;
    const l = o.lado || 1;
    const v = (h) => y - h * e;
    peca(c, CONT, (b) => {
      for (const [p, q] of [[-4, 0], [4, 1]]) {
        b.membro(x + p, v(5), 2.4, x + p + 4 * l, v(3), 2, COURO);
        b.membro(x + p * 0.6, v(54), 5.4 * e, x + p, v(8), 4 * e, q ? o.calca : o.calca.map((k, i) => o.calca[Math.max(0, i - 1)]));
      }
      b.poli([[x - 7 * e, v(101)], [x + 7 * e, v(101)], [x + 9 * e, v(92)], [x + 8.6 * e, v(54)], [x - 8.6 * e, v(54)], [x - 9 * e, v(92)]], (i) => o.camisa[i > x + 3 ? 2 : i < x - 3 ? 0 : 1]);
      const m = o.celular ? [x + 9 * l * e, v(82)] : [x + 3 * l, v(56)];
      peca(b, JUNTA, (k) => {
        k.membro(x - 2 * l, v(96), 3.6, x - 1 * l, v(76), 3.1, o.camisa);
        k.membro(x - 1 * l, v(76), 2.5, m[0], m[1], 2, PELES[o.pele]);
      });
      if (o.celular) b.ret(m[0] + l, m[1] - 4, 2, 4, '#8fa6ad');
      if (o.bolsa) b.ret(m[0] - 3, m[1], 8, 10, '#5a4632');
      b.membro(x, v(102), 2.6, x, v(107), 2.6, PELES[o.pele]);
      b.bola(x + 0.6 * l, v(114), 4.7, 6, PELES[o.pele]);
      b.poli([[x - 5 * l, v(108)], [x - 5.6 * l, v(119)], [x, v(125)], [x + 4.6 * l, v(121)], [x + 4 * l, v(117.6)], [x - 1 * l, v(116)]], CABELOS[o.pele][1]);
      if (o.longo) b.membro(x - 3.4 * l, v(115), 2.6, x - 4 * l, v(98), 2.4, CABELOS[1]);
    });
  }

  /** Carro comum estacionado junto ao meio-fio. */
  function parado(c, x, y, r) {
    const P = (l) => l.map(([u, v]) => [x + u, y - v]);
    for (let i = -6; i < 214; i++) for (let j = -2; j < 4; j++) c.brilho(x + i, y + j, '#101214', 0.8);
    peca(c, CONT, (b) => {
      b.poli(P([[2, 10], [0, 26], [3, 42], [16, 47], [34, 68], [48, 73], [108, 73], [122, 68], [148, 47], [188, 42], [204, 34], [208, 24], [206, 10]]), (i, j) => r[y - j > 66 || (y - j > 41 && y - j < 44) ? 3 : y - j > 28 ? 2 : y - j > 16 ? 1 : 0]);
      b.poli(P([[24, 48], [38, 66], [50, 69], [74, 69], [74, 48]]), '#3f4d57');
      b.poli(P([[79, 48], [79, 69], [106, 69], [118, 65], [138, 48]]), '#4a5a65');
      b.linha(x + 76, y - 46, x + 76, y - 14, r[0]);
      b.linha(x + 132, y - 46, x + 128, y - 14, r[0]);
      for (const u of [64, 116]) b.ret(x + u, y - 39, 7, 2, r[3]);
      b.ret(x + 1, y - 38, 5, 8, '#8f231b');
      b.poli(P([[190, 40], [203, 34], [204, 29], [192, 32]]), '#b9bdb8');
      b.ret(x + 4, y - 14, 202, 4, '#24272a');
      for (const u of [38, 168]) {
        b.elipse(x + u, y - 15, 18, 18, '#0c0d0e');
        b.elipse(x + u, y - 14, 15, 15, '#1b1d1f');
        b.elipse(x + u, y - 14, 9, 9, '#777d80');
        b.elipse(x + u, y - 14, 3, 3, '#33373a');
      }
    });
  }

  function montarMundo() {
    const c = new Tela(M, H);
    const s = sorteio(77);
    const acesos = [];
    const luzes = [];
    const copa = (x, y, r) => {
      c.linha(x, BASE + 6, x, y, '#4a3a2c', 5);
      c.linha(x + 2, BASE + 6, x + 2, y, '#5d4a39');
      for (let i = 0; i < 15; i++) c.bola(x + (s() - 0.5) * r * 1.7, y + (s() - 0.5) * r * 1.1, r * (0.34 + s() * 0.2), r * (0.28 + s() * 0.18), ['#24372a', '#304837', '#3f5b42', '#52704d']);
    };
    const parede = (x, w, h, a, b) => {
      for (let j = BASE - h; j < BASE; j++) for (let i = x; i < x + w; i++) {
        const n = ruido(i >> 2, j >> 1);
        c.px(i, j, j > BASE - 9 || n < 0.1 ? b : a);
      }
      c.ret(x - 3, BASE - h - 4, w + 6, 4, '#8f8c84');
      c.ret(x - 3, BASE - h, w + 6, 1, '#4c4a46');
      c.ret(x + w - 2, BASE - h, 2, h, b);
    };
    /** Letreiro grande numa faixa, aceso à noite. */
    const letreiro = (x, y, w, s2, faixa, letra) => {
      const pinta = (k) => () => {
        c.ret(x, y, w, 20, k(faixa));
        c.ret(x, y, w, 1, k('#c9c5b8'));
        const m = new Tela(w, 14);
        m.texto(s2, 0, 4, '#ffffff', F5);
        const lw = m.largura(s2, F5);
        for (let j = 0; j < 14; j++) for (let i = 0; i < lw; i++) if (m.ler(i, j)) c.ret(Math.round(x + w / 2 - lw) + i * 2, y + 4 + (j - 4) * 2 + (/[ÁÃÇÉÍÓÔ]/.test(s2) ? 1 : 0), 2, 2, k(letra));
      };
      pinta((k) => k)();
      acesos.push(pinta(noite(0.55, 0.58, 0.55, 0.52).hex));
      luzes.push([x + w / 2, y + 12, w * 0.55, 22, 0.12]);
    };
    const vitrine = (x, w, h, dentro, itens) => {
      c.ret(x - 2, BASE - h - 2, w + 4, h + 2, '#50565a');
      c.ret(x, BASE - h, w, h - 6, '#4f626c');
      for (let k = 0; k < 10; k++) c.linha(x + 6 + k, BASE - 10, x + 6 + k + h * 0.6, BASE - h + 2, '#6c838e');
      for (let i = w / 3; i < w - 4; i += w / 3) c.ret(x + i, BASE - h, 2, h - 6, '#50565a');
      acesos.push(() => {
        if (tema.dia) return;
        const baixa = noite(0.5, 0.74, 0.7, 0.66).hex;
        c.ret(x, BASE - h, w, h - 6, baixa(dentro[0]));
        c.ret(x, BASE - h, w, (h * 0.35) | 0, baixa(dentro[1]));
        for (let i = 4; i < w - 8; i += 9) for (const j of [0.5, 0.75]) c.ret(x + i, BASE - Math.round(h * (1 - j)) - 9, 6, 8, baixa(itens[(i + Math.round(j * 4)) % itens.length]));
        for (let i = w / 3; i < w - 4; i += w / 3) c.ret(x + i, BASE - h, 2, h - 6, '#1d2124');
      });
      luzes.push([x + w / 2, BASE - 20, w * 0.7, 46, 0.12], [x + w / 2, BASE + 8, w * 0.7, 14, 0.8]);
    };
    const porta = (x, w, h, a, b) => {
      c.ret(x - 2, BASE - h - 2, w + 4, h + 2, '#b9b4a6');
      c.ret(x, BASE - h, w, h, a);
      c.ret(x + 4, BASE - h + 5, w - 8, h * 0.4, b);
      c.ret(x + 4, BASE - h * 0.48, w - 8, h * 0.4, b);
      c.ret(x + w - 6, BASE - 46, 2, 6, '#c9b06a');
    };
    const janela = (x, y, w, h, luz) => {
      c.ret(x - 2, y - 2, w + 4, h + 4, '#b9b4a6');
      c.ret(x, y, w, h, '#4f626c');
      c.linha(x + 3, y + h - 3, x + w - 4, y + 2, '#6c838e', 2);
      c.ret(x + w / 2 - 1, y, 2, h, '#b9b4a6');
      acesos.push(() => !tema.dia && (c.ret(x, y, w, h, luz ? '#6d6142' : '#161d24'), luz && c.ret(x, y, w, h / 2, '#7d704c'), c.ret(x + w / 2 - 1, y, 2, h, '#2b2d2e')));
    };
    const muro = (x, w, h, a, b) => {
      parede(x, w, h, a, b);
    };

    /* praça logo depois da delegacia */
    muro(480, 60, 44, '#8b8778', '#706c60');
    c.ret(540, BASE - 12, 300, 12, '#4d6139');
    for (let x = 540; x < 840; x++) c.linha(x, BASE - 12, x, BASE - 13 - ruido(x, 5) * 4, '#5d7344');
    for (const [x, y, q] of [[590, 122, 34], [672, 132, 26], [800, 118, 36]]) copa(x, y, q);
    c.ret(714, BASE - 40, 34, 40, '#8f8c84');
    c.ret(710, BASE - 44, 42, 5, '#a8a59b');
    c.membro(731, BASE - 46, 6, 731, BASE - 74, 8, ['#2f3a36', '#3d4a45', '#4f5e57']);
    c.bola(731, BASE - 87, 6, 7.4, ['#2f3a36', '#3d4a45', '#4f5e57']);
    for (const y of [28, 20]) c.ret(616, BASE - y, 46, 4, '#7a5c40');
    for (const x of [620, 655]) c.ret(x, BASE - 30, 3, 30, '#3a3d3f');

    parede(860, 214, 118, '#a5a396', '#85836f');
    letreiro(872, 92, 190, 'FARMÁCIA', '#2c5a48', '#e6e4d4');
    vitrine(880, 120, 72, ['#76817a', '#94a096'], ['#b9b6a4', '#6f8f86', '#a5644e']);
    porta(1024, 34, 78, '#5f7472', '#8ba09c');

    parede(1090, 190, 134, '#7f756c', '#665d55');
    for (const x of [1106, 1154, 1202, 1250]) janela(x - 4, 82, 26, 32, x === 1154 || x === 1250);
    c.ret(1140, 124, 92, 6, '#5c615f');
    c.texto('ED. ARAUCÁRIA', 1186 - c.largura('ED. ARAUCÁRIA', F5) / 2, 134, '#d6d3c5', F5);
    vitrine(1162, 48, 58, ['#7d704c', '#94865c'], ['#5b4a31']);
    for (const x of [1104, 1236]) c.ret(x, BASE - 16, 30, 16, '#6b6963'), c.bola(x + 9, BASE - 20, 9, 8, ['#2b4030', '#39523c', '#4b6749']), c.bola(x + 21, BASE - 20, 9, 8, ['#2b4030', '#39523c', '#4b6749']);

    parede(1296, 184, 112, '#a88f74', '#87715b');
    letreiro(1306, 98, 164, 'PADARIA', '#5f3420', '#ecd6a0');
    for (let i = 0; i < 116; i++) c.ret(1304 + i, 124, 1, 10 + (i % 12 > 5 ? 1 : 0), i % 12 > 5 ? '#c9c1ad' : '#8a4a30');
    vitrine(1308, 108, 64, ['#806a42', '#a08a58'], ['#b07a3c', '#8a5426', '#c9a565']);
    porta(1430, 34, 76, '#5b4632', '#7d6448');

    /* posto de gasolina */
    c.ret(1500, BASE - 34, 330, 34, '#8f8d84');
    parede(1700, 122, 82, '#a6a69c', '#85857b');
    vitrine(1712, 70, 58, ['#7e8a88', '#a5aea8'], ['#b0483c', '#c2a04a', '#4f7a8a']);
    porta(1790, 26, 66, '#54666c', '#7c9096');
    for (const x of [1548, 1660]) c.ret(x, 100, 10, BASE - 100, '#a9abaa'), c.ret(x + 7, 100, 3, BASE - 100, '#7c7f80');
    c.ret(1500, 84, 226, 18, '#b5b2a6');
    c.ret(1500, 92, 226, 6, '#a5542e');
    c.ret(1500, 102, 226, 2, '#5c5b56');
    letreiro(1566, 82, 88, 'POSTO', '#7d3a22', '#efe2bc');
    for (const x of [1576, 1624]) {
      c.ret(x, BASE - 52, 24, 52, '#a5542e');
      c.ret(x + 3, BASE - 47, 18, 12, '#2c3a40');
      c.ret(x + 5, BASE - 44, 10, 2, '#9fc0a8');
      c.ret(x, BASE - 30, 24, 3, '#d9d4c6');
      c.linha(x + 24, BASE - 40, x + 28, BASE - 12, '#1d1f21', 2);
    }
    luzes.push([1612, 130, 130, 80, 0.6], [1612, BASE + 8, 140, 18, 1.1]);

    parede(1850, 196, 126, '#8e959a', '#6f767b');
    letreiro(1862, 86, 172, 'BANCO', '#1f3550', '#dfe2de');
    for (const x of [1862, 1916, 1970, 2024]) c.ret(x, 112, 10, BASE - 112, '#b0b4b5'), c.ret(x + 7, 112, 3, BASE - 112, '#848a8d');
    vitrine(1876, 36, 78, ['#6f7f86', '#8d9da2'], ['#4b5f69']);
    vitrine(1930, 36, 78, ['#6f7f86', '#8d9da2'], ['#4b5f69']);
    vitrine(1984, 36, 78, ['#6f7f86', '#8d9da2'], ['#4b5f69']);

    /* muro com mural pintado e ponto de ônibus */
    copa(2080, 112, 30);
    copa(2290, 118, 28);
    muro(2060, 260, 62, '#8d887c', '#716d62');
    for (let x = 2078; x < 2306; x++) for (let y = BASE - 54; y < BASE - 12; y++) {
      const v = Math.sin(x * 0.045) * 9 + Math.sin(x * 0.11) * 4;
      const h = BASE - y;
      c.px(x, y, h > 36 + v ? '#a5764a' : h > 26 + v * 0.7 ? '#6d5a68' : h > 18 + v * 0.4 ? '#4a6a5c' : '#35504a');
    }
    c.elipse(2130, BASE - 42, 8, 8, '#d3b060');
    for (const x of [2168, 2196, 2262]) c.linha(x, BASE - 18, x, BASE - 44, '#2c3a30', 2), c.elipse(x, BASE - 45, 12, 3, '#2c3a30'), c.elipse(x, BASE - 40, 8, 2, '#2c3a30');
    c.ret(2176, 110, 104, 5, '#4b5357');
    c.ret(2176, 115, 104, 2, '#2f3437');
    for (const x of [2180, 2272]) c.ret(x, 115, 4, BASE + 2 - 115, '#5c6468');
    c.ret(2192, BASE - 26, 66, 4, '#7a5c40');
    for (const x of [2198, 2250]) c.ret(x, BASE - 22, 3, 22, '#3a3d3f');
    c.ret(2284, 104, 2, BASE + 4 - 104, '#7c8183');
    c.ret(2276, 98, 18, 18, '#2c4f7c');
    c.texto('BUS', 2279, 104, '#e6e4d8');

    parede(2334, 180, 108, '#8f5b46', '#734636');
    letreiro(2342, 102, 164, 'PASTELARIA', '#8a6a22', '#1c1810');
    vitrine(2348, 104, 66, ['#80663c', '#a58650'], ['#c08a44', '#8a4a2c', '#d0b070']);
    porta(2468, 32, 76, '#4a3a2c', '#6b5642');

    parede(2530, 176, 122, '#7d8a7c', '#626e62');
    letreiro(2540, 88, 156, 'LIVRARIA', '#26352c', '#e3dcc0');
    vitrine(2546, 104, 76, ['#75694a', '#94875f'], ['#6b2f2a', '#2f4a63', '#4b6044', '#a08a4a', '#5b3f58']);
    porta(2664, 32, 80, '#3f5144', '#5d7362');

    /* parque com gradil */
    c.ret(2716, BASE - 14, 276, 14, '#465a36');
    for (const [x, y, q] of [[2748, 116, 36], [2826, 128, 28], [2890, 110, 38], [2966, 124, 30]]) copa(x, y, q);
    for (let x = 2716; x < 2992; x += 7) c.ret(x, BASE - 50, 2, 50, '#33393c');
    c.ret(2716, BASE - 46, 276, 2, '#33393c');
    c.ret(2716, BASE - 8, 276, 2, '#33393c');
    for (const x of [2716, 2806, 2896, 2984]) c.ret(x, BASE - 58, 9, 58, '#8f8c84');

    parede(3006, 262, 128, '#9c988a', '#7b776a');
    letreiro(3020, 84, 234, 'SUPERMERCADO', '#8a3226', '#efe6c8');
    vitrine(3024, 168, 80, ['#808574', '#a3a793'], ['#a5442f', '#c2a04a', '#4f7a5a', '#d0ccb8']);
    porta(3210, 42, 82, '#5a6a6c', '#8fa3a3');

    parede(3284, 172, 114, '#77736a', '#5c5951');
    letreiro(3294, 96, 152, 'OFICINA', '#23272b', '#d8b050');
    for (let j = 0; j < 72; j++) c.ret(3300, BASE - 72 + j, 100, 1, j % 5 === 0 ? '#55595c' : j % 5 === 1 ? '#a0a4a5' : '#83878a');
    porta(3414, 30, 76, '#47525a', '#5f6d76');
    muro(3458, 142, 50, '#8b8778', '#706c60');
    copa(3500, 122, 30);
    copa(3566, 128, 26);

    /* calçada, meio-fio e asfalto da avenida */
    for (let y = BASE; y < H; y++) for (let x = 0; x < M; x++) {
      const n = ruido(x >> 1, y);
      if (y < 216) c.px(x, y, (x + (y - BASE) * 2) % 45 === 0 ? '#7f7c74' : n > 0.88 ? '#a6a399' : '#98958b');
      else if (y < 219) c.px(x, y, y === 216 ? '#bcb9ae' : '#77756e');
      else c.px(x, y, y > 260 && y < 264 && x % 72 < 40 ? '#b3b0a3' : n > 0.92 ? '#66676a' : n < 0.08 ? '#4a4b4f' : '#57585c');
    }
    /* `peca` trabalha numa folha do tamanho da tela: desenha nela e cola na avenida */
    const cola = (x, f) => {
      const q = new Tela(W, H);
      f(q);
      c.colar(q, x - 100, 0);
    };
    for (const [x, o] of [
      [640, { pele: 1, camisa: ['#4a5d50', '#5d7364', '#748a7a'], calca: ['#24262b', '#33363c', '#454950'], celular: true }],
      [1010, { pele: 0, camisa: ['#7a3f36', '#94534a', '#ab6c60'], calca: ['#2b3a55', '#3b4e70', '#4e6489'], longo: true, bolsa: true, lado: -1 }],
      [1420, { pele: 1, camisa: ['#8d8a80', '#b0ac9f', '#c9c5b8'], calca: ['#4a4234', '#5e5443', '#746956'] }],
      [2204, { pele: 0, camisa: ['#39506b', '#4c6785', '#64809e'], calca: ['#24262b', '#33363c', '#454950'], celular: true }],
      [2242, { pele: 1, camisa: ['#6d5f3a', '#87774b', '#a08f60'], calca: ['#2b3a55', '#3b4e70', '#4e6489'], longo: true, bolsa: true, lado: -1 }],
      [2650, { pele: 0, camisa: ['#4b3f55', '#61526d', '#786886'], calca: ['#24262b', '#33363c', '#454950'], bolsa: true }],
      [3270, { pele: 1, camisa: ['#8d8a80', '#b0ac9f', '#c9c5b8'], calca: ['#2b3a55', '#3b4e70', '#4e6489'], bolsa: true, lado: -1 }],
    ]) cola(x, (q) => civil(q, 100, 210, o));
    cola(1090, (q) => parado(q, 100, 229, ['#5a5e61', '#7a7f82', '#989d9f', '#b6babb']));
    cola(1870, (q) => parado(q, 100, 229, ['#4a1a17', '#6b2823', '#853a33', '#a2584f']));
    cola(3030, (q) => parado(q, 100, 229, ['#77766f', '#96958d', '#b1b0a7', '#cbcac0']));

    c.graduar(NOITE);
    for (const q of acesos) q();
    for (const [x, y, rx, ry, k] of luzes) c.acender(x, y, rx, ry, k, [1, 0.88, 0.64]);
    for (const x of POSTES) {
      c.acender(x + 34, 200, 130, 70, 0.9, [1, 0.86, 0.6]);
      c.acender(x + 34, 244, 130, 26, 0.9, [1, 0.86, 0.6]);
      const m = tema.dia ? ['#4c5255', '#6d7477'] : ['#181b1e', '#2c3134'];
      c.ret(x, 62, 4, 152, m[0]);
      c.ret(x + 3, 62, 1, 152, m[1]);
      c.ret(x - 2, 206, 8, 9, m[0]);
      c.linha(x + 2, 63, x + 30, 58, m[0], 2);
      c.ret(x + 26, 57, 15, 4, m[0]);
      c.ret(x + 28, 61, 11, 1, tema.dia ? '#d5d7d2' : '#ffe9b4');
    }
    /* a delegacia entra por cima, sem levar o céu dela */
    const d = new Tela(W, H);
    montarDelegacia(d);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.d[y * M + x] = d.d[y * W + x];
    /* guia de concreto entre o asfalto e o piso da delegacia */
    for (const x of [0, W - 4]) for (let y = 219; y < H; y++) c.ret(x + Math.round((y - 219) * (x ? 0.5 : -0.5)) + (x ? 0 : M), y, 4, 1, NOITE.hex('#a5a298')), x || c.ret(Math.max(0, 0), y, Math.max(0, 4 - Math.round((y - 219) * 0.5)), 1, NOITE.hex('#a5a298'));
    return c;
  }


  function montarSaguao() {
    const t = new Tela(W, H);
    const d = tema.dia;
    for (let y = PY0; y < BASE; y++) for (let x = PX0; x < PX1; x++) t.px(x, y, y > 178 ? ((x + (y - 178) * 2) % 16 === 0 ? '#6a6250' : '#80775f') : (x - PX0) % 24 === 0 ? '#8d8469' : '#a0967a');
    t.ret(PX0, PY0, PX1 - PX0, 8, '#6a6250');
    emblema(t, 84, 122, 9);
    t.texto('PF', 80, 137, '#3b3222');
    t.ret(66, 158, 36, 22, '#54432f');
    t.ret(64, 155, 40, 4, '#8a7355');
    t.graduar(noite(0.6, 0.66, 0.62, 0.52, [0.7, 0.62, 0]));
    if (!d) t.acender(84, 104, 40, 40, 0.4, [1, 0.9, 0.7]);
    return t;
  }

  /* ---------- o Mustang, de lado, virado para a direita ---------- */
  const ES = 1.11;
  const LARG = 278;
  let lataria;
  const cu = (u) => u * ES;
  function montarCarro() {
    const t = new Tela(300, 100);
    const X = (u) => 8 + cu(u);
    const Y = (v) => 92 - cu(v);
    const P = (l) => l.map(([u, v]) => [X(u), Y(v)]);
    const corpo = [[3, 13], [0, 22], [1, 34], [4, 44], [6, 51.5], [26, 53.5], [48, 61], [74, 68], [98, 71], [120, 71], [134, 68], [150, 60], [167, 51.5], [190, 50.6], [216, 49], [236, 46.5], [245, 43], [249, 35], [249, 22], [246, 13], [226, 10], [36, 10]];
    t.poli(P(corpo), (x, y) => {
      const u = (x - 8) / ES;
      const v = (92 - y) / ES;
      if (v > 69 || (u > 168 && v > 47 - (u - 168) * 0.05)) return CARRO[4];
      if (v > 45 && v < 47.5 && u > 6 && u < 214) return CARRO[4];
      if (v > 40 && v < 45 && bayer(x, y) < 0.4) return CARRO[3];
      if (v > 26 && v < 31) return bayer(x, y) < 0.6 ? CARRO[3] : CARRO[2];
      return v < 17 ? CARRO[0] : v < 26 ? CARRO[1] : CARRO[2];
    });
    /* saias, para-choques e entrada de ar */
    t.poli(P([[76, 9], [78, 14], [184, 14], [186, 9]]), CARRO[0]);
    t.linha(X(78), Y(14), X(184), Y(14), CARRO[4]);
    t.poli(P([[224, 9], [226, 15], [248, 17], [250, 12], [246, 9]]), CARRO[0]);
    t.poli(P([[238, 26], [248, 27], [248, 20], [240, 19]]), CARRO[0]);
    /* caixas de roda */
    for (const u of [60, 201]) t.elipse(X(u), Y(18), 23, 23, (x, y) => (y < Y(8) ? '#030405' : 0)), t.elipse(X(u), Y(18), 23, 23, (x, y) => (y < Y(16) && Math.hypot(x - X(u), y - Y(18)) > 21.6 ? CARRO[4] : 0));
    /* vidros */
    const vidro = tema.dia ? ['#1b262e', '#2d3b45', '#51636e'] : ['#0b1015', '#121a21', '#26333d'];
    t.poli(P([[29, 54], [49, 60.6], [74, 67], [92, 69.4], [78, 62], [58, 54]]), vidro[1]);
    t.poli(P([[72, 53], [88, 62], [102, 67.5], [104, 53]]), vidro[0]);
    t.poli(P([[107, 53], [107, 68], [120, 68], [131, 65.6], [144, 58.6], [152, 52.6]]), (x, y) => ((x + y * 1.3) % 60 < 6 ? vidro[2] : vidro[0]));
    t.poli(P([[124, 70], [136, 67], [152, 59], [165, 52], [158, 52], [145, 60], [133, 66.6]]), vidro[1]);
    /* recorte da porta e maçaneta */
    for (const l of [[[105, 52], [105, 24], [109, 15]], [[158, 51], [161, 34], [158, 15]]]) for (let i = 0; i < 2; i++) t.linha(X(l[i][0]), Y(l[i][1]), X(l[i + 1][0]), Y(l[i + 1][1]), '#020303');
    t.ret(X(109), Y(43), 9, 2, CARRO[4]);
    /* pintura dourada: filete na base, faixa que sobe e se desfaz em traços */
    t.poli(P([[158, 18.5], [158, 16.8], [104, 16.8], [84, 46], [92, 46], [109, 20], [110, 18.5]]), OURO);
    for (let k = 0; k < 7; k++) t.poli(P([[80 - k * 6, 46], [83 - k * 6, 46], [82 - k * 6 + k * 0.3, 40 + k * 0.7], [79 - k * 6 + k * 0.3, 40 + k * 0.7]]), OURO);
    t.texto('POLÍCIA', X(113), Y(37.5), OURO);
    t.texto('FEDERAL', X(113), Y(30), OURO, F5);
    emblema(t, X(173), Y(34), 6);
    t.linha(X(196), Y(50), X(234), Y(46.6), '#8a6a24', 2);
    /* aerofólio, lanterna em três barras, farol */
    t.linha(X(3), Y(55.5), X(17), Y(57), CARRO[3], 2);
    t.linha(X(12), Y(56), X(14), Y(52), CARRO[2], 2);
    for (let k = 0; k < 3; k++) t.ret(X(2 + k * 2.4), Y(42), 2, 7, '#8f231b');
    /* farol estreito com os três riscos, grade alta e reta */
    t.poli(P([[231, 42], [245, 40.5], [248, 36.5], [235, 37.5]]), '#59626a');
    for (let k = 0; k < 3; k++) t.linha(X(235 + k * 4), Y(41), X(237 + k * 4), Y(38), '#dfe0d6', 2);
    t.poli(P([[245, 35], [249, 35], [249, 27.5], [243, 28.5]]), CARRO[0]);
    t.linha(X(243), Y(28), X(249), Y(27), CARRO[4]);
    /* retrovisor */
    t.poli(P([[146, 57], [153, 57], [155, 52], [147, 51]]), CARRO[2]);
    t.linha(X(146), Y(57), X(153), Y(57), CARRO[4]);
    t.contorno(CONT);
    return t;
  }

  function roda(t, x, y, ang) {
    const r = 20;
    t.elipse(x, y - r, r, r, '#0b0c0d');
    t.elipse(x, y - r, r - 1.5, r - 1.5, '#17191b');
    t.elipse(x, y - r, 14.6, 14.6, '#3c4246');
    t.elipse(x, y - r, 13.4, 13.4, '#0b0c0e');
    t.elipse(x, y - r, 8, 8, '#2b3034');
    for (let k = 0; k < 5; k++) for (const d of [-0.24, 0.24]) {
      const a = ang + (k * TAU) / 5;
      t.linha(x + Math.cos(a) * 3, y - r + Math.sin(a) * 3, x + Math.cos(a + d) * 13, y - r + Math.sin(a + d) * 13, '#6d7478', 2);
    }
    t.elipse(x, y - r, 3, 3, '#8b9194');
  }

  /** `porta` e `mala` vão de 0 (fechada) a 1 (aberta). */
  function mustang(t, x, y, ang, porta, mala, freio, faroi, sentado) {
    for (let j = -5; j <= 5; j++) for (let i = -10; i < LARG + 12; i++) {
      const d = Math.hypot((i - LARG / 2) / (LARG / 2 + 10), j / 5.5);
      if (d < 1) t.brilho(x + i, y - 1 + j, '#030405', d < 0.85 ? 0.9 : 0.5);
    }
    const Q = (l) => l.map(([u, v]) => [x + cu(u), y - cu(v)]);
    if (mala > 0.02) {
      /* tampa do porta-malas, presa perto do vidro */
      const a = mala * 1.15;
      const g = (u, v) => [27 - (27 - u) * Math.cos(a) + (v - 53) * Math.sin(a), 53 + (27 - u) * Math.sin(a) + (v - 53) * Math.cos(a)];
      peca(t, CONT, (b) => {
        b.poli(Q([g(27, 54), g(5, 52), g(2, 56), g(5, 57), g(27, 57)]), CARRO[3]);
        b.linha(...Q([g(5, 57)])[0], ...Q([g(27, 57)])[0], CARRO[4]);
      });
    }
    t.colar(lataria, x - 8, y - 92);
    if (mala > 0.02) {
      t.poli(Q([[6, 51.5], [26, 53.5], [26, 49], [6, 47]]), '#020203');
      if (mala > 0.6) t.ret(x + cu(12), y - cu(50.5), 14, 1, tema.dia ? '#4a4d4c' : '#c9b987');
    }
    for (const u of [60, 201]) roda(t, x + cu(u), y, ang);
    if (freio) t.halo(x + 4, y - cu(38), 18, 13, '#a02c24', 0.85), t.ret(x + 2, y - cu(42), 7, 6, '#d0382b');
    if (faroi) {
      const fx = x + cu(243);
      const fy = y - cu(39);
      t.linha(fx - 6, fy - 2, fx + 2, fy, tema.dia ? '#e6e7dd' : '#fff6d6', 2);
      t.halo(fx, fy, 22, 15, '#efe6c2', 0.85);
      if (!tema.dia) for (let i = 0; i < 180 && fx + i < W; i++) {
        const k = i / 180;
        const c = fy + k * 44;
        const a = 3 + k * 17;
        for (let j = Math.floor(c - a); j < Math.min(H, c + a); j++) t.brilho(fx + i, j, '#b3a987', (1 - Math.abs(j - c) / a) * (1 - k) * (j > 219 ? 0.55 : 0.18));
      }
    }
    if (porta > 0.02) {
      /* vão escuro, banco e a porta girando para o lado de cá */
      t.poli(Q([[106, 52], [107, 68], [120, 68], [132, 65], [146, 57], [157, 51], [159, 34], [157, 17], [110, 17], [106, 26]]), '#040506');
      t.poli(Q([[108, 20], [112, 46], [118, 47], [119, 27], [138, 26], [138, 20]]), PRETO[3]);
      if (sentado) sentado();
      const w = 50 * Math.cos(porta * 1.2);
      const d = 7 * porta;
      peca(t, CONT, (b) => {
        b.poli(Q([[158, 51], [158 - w, 53 - d * 0.4], [158 - w, 16 - d], [158, 16]]), (i, j) => (j < y - cu(44) ? CARRO[4] : j > y - cu(20) ? CARRO[1] : CARRO[2]));
        b.poli(Q([[157, 51], [148, 59], [158 - w * 0.8, 67 - d * 0.3], [158 - w, 67 - d * 0.4], [158 - w, 53 - d * 0.4]]), tema.dia ? '#2d3b45' : '#121a21');
        b.linha(...Q([[157, 19]])[0], ...Q([[158 - w, 18 - d]])[0], OURO);
      });
      /* de porta aberta o letreiro não cabe de lado: fica a sigla, inteira */
      const meio = Math.round(x + cu(158 - w / 2));
      t.texto('PF', meio - Math.round(t.largura('PF', F5) / 2), Math.round(y - cu(37) + cu(d) * 0.3), OURO, F5);
    }
  }

  /* ---------- materiais apreendidos ---------- */
  const letra = new Tela(9, 6);
  const OBJ = {
    copo(b, x, y) {
      copo(b, x + 1, y - 3);
    },
    malote(b, x, y, lado = 1) {
      b.linha(x - 5, y + 9, x - 2, y, '#4a3d2c');
      b.linha(x + 5, y + 9, x + 2, y, '#4a3d2c');
      b.poli([[x - 9, y + 8], [x + 9, y + 8], [x + 10, y + 31], [x - 10, y + 31]], (i) => (i > x + 6 ? '#33383d' : i < x - 6 ? '#14171a' : '#22262a'));
      b.ret(x - 9, y + 8, 19, 2, '#8a5f38');
      b.ret(x - 5, y + 12, 10, 5, '#c9c6ba');
      b.ret(x - 4, y + 14, 7, 1, '#6d6b64');
      /* a figura que anda para a esquerda é espelhada: a letra vai ao contrário para sair direita */
      letra.limpar();
      letra.texto('PF', 0, 0, OURO);
      for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) if (letra.ler(i, j)) b.px(x - 3 + (lado < 0 ? 6 - i : i), y + 21 + j, letra.ler(i, j));
    },
    saco(b, x, y) {
      b.linha(x, y, x, y + 6, '#3b4046', 3);
      b.poli([[x - 2, y + 4], [x + 3, y + 4], [x + 10, y + 13], [x + 11, y + 25], [x + 6, y + 31], [x - 7, y + 31], [x - 11, y + 24], [x - 9, y + 12]], (i, j) => {
        const n = Math.sin((i - x) * 0.9 + (j - y) * 0.35) + Math.sin((i - x) * 0.3 - (j - y) * 0.5);
        return n > 1.1 ? '#6b737a' : n > 0.4 ? '#2f343a' : '#191c20';
      });
      b.ret(x - 4, y + 18, 8, 5, '#d8d5c8');
      b.ret(x - 3, y + 20, 5, 1, '#a5352a');
    },
    bolsa(b, x, y) {
      b.linha(x - 8, y + 11, x, y, '#2c4a3a');
      b.linha(x + 8, y + 11, x, y, '#2c4a3a');
      b.poli([[x - 13, y + 11], [x + 13, y + 11], [x + 16, y + 17], [x + 14, y + 24], [x - 14, y + 24], [x - 16, y + 17]], (i, j) => (j < y + 14 ? '#3f6d56' : j < y + 20 ? '#315743' : '#243f32'));
      b.linha(x - 11, y + 13, x + 11, y + 13, '#1a2c24');
    },
    envelope(b, x, y) {
      b.poli([[x - 5, y - 3], [x + 6, y - 5], [x + 8, y + 12], [x - 3, y + 14]], '#a98a5c');
      b.linha(x - 5, y - 3, x + 6, y - 5, '#c9ab7c');
      b.ret(x - 1, y + 3, 6, 3, '#d8d5c8');
    },
  };

  /* ---------- os agentes (medidas numa figura de 124 pontos, reduzida pela escala) ---------- */
  const COXA = 27;
  const CANELA = 25;
  const PASSADA = 58;
  const escala = (y) => 0.74 + (y - BASE) * 0.0018;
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

  function perfil(t, X0, Y0, lado, a, o) {
    const e = escala(Y0) * (a.alt || 1);
    const x = 70;
    const y = 130;
    lateral.limpar();
    peca(lateral, CONT, (b) => {
      const hx = x;
      const hy = y - o.quadril * e;
      const inc = (o.inclina || 0) * e;
      const sx = hx + inc;
      const sy = hy - Math.sqrt((45 * e) ** 2 - inc * inc);
      const perna = ([dx, h], r) => {
        const ax = x + dx * e;
        const ay = y - h * e;
        const [jx, jy] = dobra(hx, hy, ax, ay, COXA * e, CANELA * e, -1);
        peca(b, JUNTA, (k) => {
          k.membro(ax - 2 * e, ay + 2.2 * e, 2.6 * e, ax + 7 * e, ay + 2.8 * e, 2.1 * e, COURO);
          k.membro(misto(ax, jx, 0.2), misto(ay, jy, 0.2), 3.7 * e, ax, ay, 3.4 * e, COURO);
        });
        peca(b, JUNTA, (k) => {
          k.membro(hx, hy, 7.8 * e, jx, jy, 5.8 * e, r, 0.5);
          k.membro(jx, jy, 5.8 * e, misto(ax, jx, 0.14), misto(ay, jy, 0.14), 4.7 * e, r, 0.6);
        });
      };
      const braco = (ox, m, perto, obj) => {
        const px = sx + ox * e;
        const py = sy + 2 * e;
        let mx = x + m[0] * e;
        let my = y - m[1] * e;
        const d = Math.hypot(mx - px, my - py);
        if (d > 43 * e) (mx = px + ((mx - px) * 43 * e) / d), (my = py + ((my - py) * 43 * e) / d);
        const [ex, ey] = dobra(px, py, mx, my, 21 * e, 23 * e, 1);
        const pele = perto ? a.pele : a.pele.map((c, i) => a.pele[Math.max(0, i - 1)]);
        if (obj && obj !== 'envelope') OBJ[obj](b, Math.round(mx), Math.round(my), lado);
        peca(b, JUNTA, (k) => {
          k.membro(ex, ey, 3.5 * e, misto(ex, mx, 0.86), misto(ey, my, 0.86), 2.6 * e, pele);
          k.bola(mx, my, 3 * e, 2.9 * e, pele);
        });
        if (obj === 'envelope') OBJ[obj](b, Math.round(mx), Math.round(my));
        peca(b, JUNTA, (k) => {
          k.membro(px, py, 5.8 * e, misto(px, ex, 0.8), misto(py, ey, 0.8), 4.9 * e, PRETO, 0.4);
          if (perto) {
            const u = misto(px, ex, 0.45);
            const v = misto(py, ey, 0.45);
            k.ret(u - 2, v - 1, 4, 3, '#357a4e');
            k.ret(u - 1, v, 2, 1, '#d5b545');
          }
        });
      };
      braco(2, o.longe, false, o.cargaLonge);
      const calca = a.calca || PRETO;
      perna(o.pes[1], calca.map((c, i) => calca[Math.max(0, i - 1)]));
      perna(o.pes[0], calca);
      /* camiseta, colete com letreiro na lateral, cinto e coldre */
      peca(b, JUNTA, (k) => {
        k.poli([[sx - 5 * e, sy - 5 * e], [sx + 4 * e, sy - 4 * e], [sx + 8 * e, sy + 6 * e], [hx + 8 * e, hy - 8 * e], [hx + 7.6 * e, hy], [hx - 7.8 * e, hy], [hx - 7.4 * e, hy - 12 * e], [sx - 9 * e, sy + 4 * e]], PRETO[2]);
        k.linha(hx - 7 * e, hy, hx + 7 * e, hy, '#2b241c', 2);
      });
      peca(b, JUNTA, (k) => {
        k.poli([[sx - 5 * e, sy - 3 * e], [sx + 4 * e, sy - 2 * e], [sx + 10 * e, sy + 7 * e], [sx + 10.6 * e, sy + 20 * e], [misto(sx, hx, 0.7) + 9.4 * e, hy - 10 * e], [misto(sx, hx, 0.7) - 9 * e, hy - 10 * e], [sx - 11 * e, sy + 16 * e], [sx - 10 * e, sy + 4 * e]], (i) => {
          const q = (i - sx) / (10 * e);
          return COLETE[q > 0.6 ? 4 : q > 0.1 ? 3 : q > -0.6 ? 2 : 1];
        });
        /* pontas do letreiro dobrando pelo peito e pelas costas */
        k.ret(sx - 10 * e, sy + 9 * e, 2, 2, OURO);
        k.ret(sx - 10 * e, sy + 13 * e, 2, 2, OURO);
        k.ret(sx + 8 * e, sy + 9 * e, 2, 3, OURO);
      });
      peca(b, JUNTA, (k) => {
        k.poli([[hx - 5 * e, hy - 2 * e], [hx + 1 * e, hy - 2 * e], [hx, hy + 10 * e], [hx - 4 * e, hy + 10 * e]], '#17191c');
        k.ret(hx - 6 * e, hy - 6 * e, 4, 4, '#30353a');
      });
      /* cabeça */
      const h = sx + 3 * e + inc * 0.12;
      const j = sy - 17 * e + (o.cabeca || 0) * 1.6;
      peca(b, JUNTA, (k) => {
        const g = (l) => l.map(([u, v]) => [h + u * e, j + v * e]);
        k.membro(h - 1.5 * e, j + 6 * e, 4 * e, sx - 0.5, sy - 3 * e, 4.6 * e, a.pele);
        k.poli(g([[-6, -5], [5, -5], [5.8, -2], [8, 1.8], [6.2, 2.8], [5.8, 4.6], [5, 7], [2.6, 8.2], [-1.6, 6.6], [-5, 2.6]]), (i) => a.pele[i > h + 3 * e ? 3 : i > h - 2 * e ? 2 : 1]);
        k.poli(g([[-6.6, 1], [-7.6, -3], [-5.8, -7.2], [-1, -9.2], [4, -8.6], [6.4, -5.4], [5, -4], [0.6, -4.4], [-1, -1], [-1.4, 1.6], [-4, 4]]), (i, v) => a.cabelo[v < j - 6 * e ? 2 : 1]);
        k.ret(h - 2 * e, j, 2, 2, a.pele[1]);
        k.ret(h + 3 * e, j - 1.4 * e, 2, 1, '#0d0b0a');
        if (o.fala) k.ret(h + 3 * e, j + 4.6 * e, 2, 2, a.pele[0]);
        if (a.barba) k.poli(g([[-1, 3], [2, 5], [5.6, 4.6], [5, 7.2], [2.6, 8.4], [-1.4, 6.8]]), a.cabelo[1]);
      });
      braco(-3, o.perto, true, o.cargaPerto);
    });
    for (let j = lateral.y0; j <= lateral.y1; j++) for (let i = lateral.x0; i <= lateral.x1; i++) {
      const c = lateral.ler(i, j);
      if (c) t.px(Math.round(X0) + (i - x) * lado, Math.round(Y0) + j - y, c);
    }
  }

  /** De costas (subindo a calçada) ou de frente (voltando); `f` é a fase do passo. */
  function frontal(t, x, y, costas, a, f, cargaE, cargaD) {
    const e = escala(y) * (a.alt || 1);
    const sobe = Math.round(-Math.cos(f * TAU * 2) * 0.6);
    const v = (h) => y - h * e - sobe;
    const calca = a.calca || PRETO;
    peca(t, CONT, (b) => {
      const pernas = [-1, 1].map((s) => {
        const p = (f + (s > 0 ? 0.5 : 0)) % 1;
        const ergue = p > 0.5 ? Math.sin((p - 0.5) * TAU) * 7 : 0;
        const z = Math.cos(p * TAU) * 3 * (costas ? 1 : -1);
        return { s, h: ergue + z, ordem: costas ? -z : z };
      });
      pernas.sort((p, q) => q.h - p.h);
      for (const { s, h } of pernas) {
        const cx = x + 6.6 * s * e;
        const chao = (k) => y - (k + h) * e;
        peca(b, JUNTA, (k) => {
          k.membro(cx, chao(9), 3.8 * e, cx, chao(4), 3.6 * e, COURO);
          k.membro(cx, chao(4), 3.6 * e, cx + s * e, chao(costas ? 3.4 : 2), 3.4 * e, COURO);
        });
        peca(b, JUNTA, (k) => {
          k.membro(x + 5 * s * e, v(54), 7.4 * e, cx + 0.6 * s * e, misto(v(30), chao(30), 0.6), 5.8 * e, calca, 0.5);
          k.membro(cx + 0.6 * s * e, misto(v(30), chao(30), 0.6), 5.8 * e, cx, chao(9), 4.8 * e, calca, 0.6);
        });
      }
      const braco = (s, obj) => {
        const g = Math.sin(f * TAU) * s * (obj ? 1 : 3);
        const p = [x + 14.5 * s * e, v(98)];
        const c = [x + 18.5 * s * e, v(78 + g * 0.4)];
        const m = [x + (obj ? 20 : 18) * s * e, v(57 + g)];
        if (obj && obj !== 'envelope') OBJ[obj](b, Math.round(m[0]), Math.round(m[1]));
        peca(b, JUNTA, (k) => {
          k.membro(c[0], c[1], 3.6 * e, misto(c[0], m[0], 0.88), misto(c[1], m[1], 0.88), 2.7 * e, a.pele);
          k.bola(m[0], m[1], 3 * e, 3.2 * e, a.pele);
        });
        if (obj === 'envelope') OBJ[obj](b, Math.round(m[0]), Math.round(m[1]));
        peca(b, JUNTA, (k) => {
          k.membro(p[0], p[1], 5.8 * e, misto(p[0], c[0], 0.8), misto(p[1], c[1], 0.8), 5 * e, PRETO, 0.4);
          k.ret(misto(p[0], c[0], 0.4) - 1 + s, misto(p[1], c[1], 0.4) - 1, 3, 3, '#357a4e');
          k.ret(misto(p[0], c[0], 0.4) + s, misto(p[1], c[1], 0.4), 1, 1, '#d5b545');
        });
      };
      braco(-1, cargaE);
      braco(1, cargaD);
      peca(b, JUNTA, (k) => {
        k.poli([[-6, 104], [6, 104], [15, 101], [16, 94], [12.4, 66], [13, 53], [-13, 53], [-12.4, 66], [-16, 94], [-15, 101]].map(([u, h]) => [x + u * e, v(h)]), PRETO[2]);
        k.ret(x - 12 * e, v(54), Math.round(25 * e), 2, '#2b241c');
      });
      peca(b, JUNTA, (k) => {
        k.poli([[-9, 103], [9, 103], [13, 99], [17, 90], [16.6, 64], [-16.6, 64], [-17, 90], [-13, 99]].map(([u, h]) => [x + u * e, v(h)]), (i) => {
          const q = (i - x) / (16 * e);
          return COLETE[q > 0.8 ? 4 : q > 0.2 ? 3 : q > -0.7 ? 2 : 1];
        });
        if (!costas) {
          k.linha(x, v(99), x, v(65), COLETE[0]);
          for (const u of [-13, 3]) k.ret(x + u * e, v(76), Math.round(10 * e), Math.round(9 * e), COLETE[1]), k.ret(x + u * e, v(76), Math.round(10 * e), 1, COLETE[4]);
        }
      });
      if (costas) {
        b.texto('POLÍCIA', Math.round(x) - 12, v(93), OURO);
        b.texto('FEDERAL', Math.round(x) - 13, v(83.5), OURO);
      } else {
        b.texto('PF', x + 4 * e, v(91), OURO);
        /* distintivo no cinto */
        b.ret(x - 9 * e, v(55), 4, 5, OURO);
        b.ret(x - 9 * e + 1, v(55) + 1, 2, 2, '#2c4f7c');
      }
      const c = costas ? 11 : -16;
      peca(b, JUNTA, (k) => {
        k.ret(x + c * e, v(54), 4, 8, '#17191c');
        k.ret(x + c * e, v(58), 3, 3, '#30353a');
      });
      const j = v(115);
      peca(b, JUNTA, (k) => {
        const g = (l) => l.map(([p, q]) => [x + p * e, j + q * e]);
        k.membro(x, j + 6 * e, 4.5 * e, x, v(costas ? 106 : 103), 4.6 * e, a.pele);
        k.elipse(x, j, 6.7 * e, 8.7 * e, (i) => a.pele[i > x + 2.6 * e ? 3 : i < x - 3.4 * e ? 1 : 2]);
        for (const s of [-1, 1]) k.ret(x + 7 * s * e - (s < 0 ? 0 : 1), j - 1, 1, 3, a.pele[1]);
        if (costas) k.poli(g([[-6.9, 1], [-7, -4], [-4, -9], [4, -9], [7, -4], [6.9, 1], [4.4, 5.6], [-4.4, 5.6]]), (i, w) => a.cabelo[w < j - 4 * e ? 2 : 1]);
        else {
          k.poli(g([[-7.2, -1.4], [-6.8, -6], [-3.6, -9.8], [4, -9.8], [7.2, -6], [7.2, -1.4], [5.6, -5], [0, -5.6], [-5.6, -4.6]]), (i, w) => a.cabelo[w < j - 6 * e ? 2 : 1]);
          for (const u of [-4, 2]) k.ret(x + u * e, j - 1.4 * e, 2, 1, '#0d0b0a');
          k.ret(x, j + 1.4 * e, 1, 2, a.pele[1]);
          if (a.barba) k.poli(g([[-5.6, 2], [-3, 4], [3, 4], [5.6, 2], [4.6, 7], [0, 9], [-4.6, 7]]), a.cabelo[1]);
          k.ret(x - 1.6 * e, j + 5 * e, 3, 1, a.pele[0]);
        }
      });
    });
  }

  /* ---------- roteiro ---------- */
  const PARADO = 186;
  const CY = 250;
  const CHEGA = 5.2;
  /* Câmera: cruza a avenida, freia, fica parada na delegacia, arranca e fecha a volta sem corte. */
  const V = 190;
  const FREIA = 4;
  const TC = 12; /* segundos de avenida antes de frear */
  const S = TC + FREIA - CHEGA;
  const DENTRO = 7; /* segundos a mais dentro da delegacia */
  const TP = S + 40.4 + DENTRO;
  const PERIODO = TP + FREIA + (M - V * FREIA) / V - TC;
  function camera(T) {
    if (T < TC) return -V * (FREIA / 2 + TC - T);
    if (T < TC + FREIA) return (-V * FREIA * (1 - (T - TC) / FREIA) ** 2) / 2;
    if (T < TP) return 0;
    const u = T - TP;
    return u < FREIA ? (V * u * u) / (2 * FREIA) : V * (u - FREIA / 2);
  }
  /** Relógio do roteiro da delegacia: para em 24 enquanto os dois estão lá dentro. */
  const roteiro = (T) => {
    const l = T - S;
    return l < 24 ? l : l < 24 + DENTRO ? 24 : l - DENTRO;
  };
  const AG = [
    { pele: PELES[0], cabelo: CABELOS[0], alt: 1 },
    { pele: PELES[1], cabelo: CABELOS[1], barba: true, alt: 0.98, calca: JEANS },
  ];
  /* cada trecho: instante, x, y; o rumo do passo decide a vista */
  const ROTA = [
    [[8.3, 322, 257], [11.3, 178, 257], [15.7, 178, 257], [17.4, 98, 252], [19.8, 96, 205], [20.3, 94, 199], [21.4, 30, 199], [28.2, 30, 199], [29.3, 88, 199], [29.8, 88, 205], [32.2, 90, 253], [37, 322, 257]],
    [[8.6, 306, 234], [11.5, 158, 236], [11.9, 153, 246], [14.4, 153, 246], [16, 78, 243], [18, 76, 205], [18.5, 74, 199], [19.4, 30, 199], [26.2, 30, 199], [27.1, 74, 199], [27.6, 74, 205], [29.6, 76, 240], [31.6, 164, 236], [34.8, 306, 234]],
  ];
  function onde(rota, l) {
    let i = 0;
    while (i < rota.length - 2 && l >= rota[i + 1][0]) i++;
    const [ta, xa, ya] = rota[i];
    const [tb, xb, yb] = rota[i + 1];
    const k = Math.max(0, Math.min(1, (l - ta) / (tb - ta)));
    const dx = xb - xa;
    const dy = yb - ya;
    const vertical = Math.abs(dy) > Math.abs(dx);
    let d = 0;
    for (let n = 0; n <= i; n++) {
      const q = n < i ? 1 : k;
      d += Math.hypot(rota[n + 1][1] - rota[n][1], (rota[n + 1][2] - rota[n][2]) * 2.1) * q;
    }
    return { x: xa + dx * k, y: ya + dy * k, para: dx === 0 && dy === 0, vertical, sobe: dy < 0, lado: dx >= 0 ? 1 : -1, f: (d / (PASSADA * 0.82)) % 1 };
  }

  const sombra = (t, x, y) => {
    for (let i = -16; i <= 16; i++) for (let j = -2; j <= 2; j++) t.brilho(x + i, y + j, '#040506', 0.85 * (1 - Math.hypot(i / 17, j / 3)));
  };

  function agente(t, n, l, passo) {
    const a = AG[n];
    const p = onde(ROTA[n], l);
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const levando = l > (n ? 13 : 13.6) && l < 24;
    if (y > BASE + 1) sombra(t, x, y);
    if (p.para && l < 16) {
      /* retira os materiais do porta-malas */
      const ini = n ? 11.9 : 11.7;
      const pega = pulso(ini, n ? 13.7 : 14.1, l, 0.7);
      const fecha = n ? 0 : pulso(14.5, 15.6, l, 0.4);
      const h = n ? 62 : 60;
      perfil(t, x, y, 1, a, {
        quadril: 55.4, inclina: 1 + 15 * pega + 5 * fecha, pes: [[-3, 4.6], [6, 4.6]], cabeca: pega,
        perto: [misto(0, 34, pega), misto(57, h, pega)],
        longe: [misto(4, 38, Math.max(pega, fecha)), misto(57, misto(h, 88 - 24 * suave(14.9, 15.3, l), fecha > 0 ? 1 : 0), Math.max(pega, fecha))],
        cargaPerto: levando ? (n ? 'saco' : 'malote') : null,
        cargaLonge: levando && n ? 'bolsa' : null,
      });
      return;
    }
    if (p.vertical) {
      const c = levando ? (n ? ['bolsa', 'saco'] : ['malote', 'envelope']) : [null, null];
      frontal(t, x, y, p.sobe, a, p.para ? 0.25 : p.f, c[0], c[1]);
      return;
    }
    const b = Math.cos(p.f * TAU);
    const bal = levando ? 2 : 11;
    perfil(t, x, y, p.lado, a, {
      quadril: 54.5 - Math.round(Math.cos(p.f * TAU * 2)) * 0.6, inclina: 2.4, pes: [pe(p.f), pe((p.f + 0.5) % 1)],
      perto: [(levando ? 1 : -1) - b * bal, 57 + (levando ? 0 : Math.abs(b) * 2)],
      longe: [(levando ? 5 : 2) + b * bal, 57 + (levando ? 0 : Math.abs(b) * 2)],
      cargaPerto: levando ? (n ? 'saco' : 'malote') : null,
      cargaLonge: levando ? (n ? 'bolsa' : 'envelope') : null,
    });
  }

  function bandeiras(t, tempo, dx) {
    const B = [
      [430, 80, (u, v) => (Math.hypot((u - 6) / 2, v - 4) < 1.2 ? '#33558f' : Math.abs(u - 6) / 5 + Math.abs(v - 4) / 3.4 < 1 ? '#d0ae3d' : '#357a4e')],
      [446, 84, (u, v) => (Math.hypot(u - 6, v - 4) < 2 ? '#33558f' : Math.abs(u * 0.7 - v) < 3.4 ? '#cfd2c8' : '#357a4e')],
      [462, 80, (u, v) => (Math.hypot(u - 6, v - 4) < 2.4 ? OURO : '#34435f')],
    ];
    const g = noite(0.6, 0.55, 0.55, 0.56);
    const antes = tema.clarear;
    tema.clarear = false;
    for (const [x, y, f] of B) for (let u = 0; u < 13; u++) {
      const d = Math.round(Math.sin(tempo * 2.4 - u * 0.55 + x) * (u / 12) * 1.6);
      for (let v = 0; v < 9; v++) t.px(x + dx + 1 + u, y + v + d, g.hex(f(u, v)));
    }
    tema.clarear = antes;
  }

  /** Os dois vistos pela janela enquanto entregam o material lá dentro. */
  function vultos(t, v, dx) {
    const cor = tema.dia ? '#3c4b55' : '#2c2616';
    for (const [ini, fim, xa, xb, alt] of [[23.2, 31, 276, 299, 124], [24.6, 30.2, 276, 327, 126]]) {
      if (v < ini || v > fim) continue;
      const k = suave(ini, ini + 2, v) - suave(fim - 2, fim, v);
      const x = Math.round(misto(xa - 14, xb, k));
      const y = alt + (k > 0.02 && k < 0.98 && Math.floor(v * 4) % 2 ? 1 : 0);
      for (let j = y - 7; j < 151; j++) for (let i = x - 11; i <= x + 11; i++) {
        const vidro = (i >= 281 && i < 309) || (i >= 313 && i < 341);
        if (!vidro || j === 128) continue;
        const q = Math.hypot((i - x) / 4.6, (j - y) / 6) < 1 || (Math.abs(i - x) < 2.6 && j > y && j < y + 10) || (j > y + 7 && Math.abs(i - x) < Math.min(10, 4 + (j - y - 7) * 2.4));
        if (q) t.px(i + dx, j, cor);
      }
    }
  }

  const recorte = new Tela(W, H);
  const cena = {
    nome: 'Dupla da PF',
    detalhe: 'Polícia Federal · dupla entrega materiais apreendidos na delegacia',
    relogio: { x: 240, y: 9, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#94907d' },
    foco: [110, 340, 104], /* em pé: de onde a onde a vista passeia e onde para no café */
    evento: { nome: 'Ver a entrega', em: S + 10.8, periodo: PERIODO },
    iniciar() {
      tingir();
      ceu = montarCeu();
      predios = montarPredios();
      mundo = montarMundo();
      saguao = montarSaguao();
      tema.clarear = true;
      lataria = montarCarro();
      tema.clarear = false;
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const passo = Math.floor((tempo + (s || 0)) * 12) / 12;
      t.d.set(ceu.d);
      t.x0 = 0;
      t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      /* no descanso o carro está na vaga, fechado, e os dois do lado de fora */
      const T = cafe ? S + 10 : ((tempo % PERIODO) + PERIODO) % PERIODO;
      const Tp = cafe ? S + 10 : ((passo % PERIODO) + PERIODO) % PERIODO;
      const l = roteiro(T);
      const lp = roteiro(Tp);
      const cam = camera(T);
      const volta = Math.floor(tempo / PERIODO) * M;
      const ci = Math.floor(cam);
      t.faixa(predios, (volta + cam) * 0.22);
      t.faixa(mundo, ci);
      /* onde a delegacia está na tela */
      const dx = -(((((ci + M / 2) % M) + M) % M) - M / 2);
      const perto = Math.abs(dx) < W;
      if (perto) bandeiras(t, passo, dx), vultos(t, Tp - S, dx);

      /* saguão e quem já passou da porta, recortados pelo vão */
      recorte.d.set(saguao.d);
      recorte.x0 = PX0;
      recorte.x1 = PX1 - 1;
      recorte.y0 = PY0;
      recorte.y1 = BASE - 1;
      const pos = AG.map((_, n) => onde(ROTA[n], lp));
      const fora = AG.map((_, n) => !cafe && lp > ROTA[n][0][0] && lp < ROTA[n][ROTA[n].length - 1][0]);
      const dentro = AG.map((_, n) => fora[n] && pos[n].y < BASE);
      for (const n of [0, 1]) if (dentro[n] && pos[n].x > 31) agente(recorte, n, lp, passo);
      if (perto) {
      for (let y = PY0; y < BASE; y++) for (let x = PX0; x < PX1; x++) if (x + dx >= 0 && x + dx < W) t.d[y * W + x + dx] = recorte.d[y * W + x];
      /* folhas de vidro correm para os lados quando alguém chega */
      const abre = suave(17, 17.7, l) - suave(20.9, 21.7, l) + suave(26.2, 26.9, l) - suave(30.4, 31.2, l);
      const meio = (PX0 + PX1) / 2;
      const corre = abre * 30;
      for (let y = PY0; y < BASE; y++) for (let x = PX0; x < PX1; x++) {
        if (Math.abs(x + 0.5 - meio) < corre) continue;
        if (x + dx >= 0 && x + dx < W) t.brilho(x + dx, y, tema.dia ? '#4f6672' : '#1c2830', (x + y) % 46 < 5 ? 0.34 : 0.5);
      }
      const metal = tema.dia ? '#aeb4b5' : '#4b5357';
      for (const s of [-1, 1]) t.ret(meio + dx + s * corre - (s < 0 ? 2 : 0), PY0, 2, BASE - PY0, metal);
      t.ret(PX0 + dx - 1, PY0 - 1, PX1 - PX0 + 2, 1, metal);
      t.ret(PX0 + dx - 1, PY0, 1, BASE - PY0, metal);
      t.ret(PX1 + dx, PY0, 1, BASE - PY0, metal);
      }

      /* o que está atrás do carro, o carro e o que está na frente */
      const fila = [];
      for (const n of [0, 1]) if (fora[n] && !dentro[n]) fila.push([pos[n].y, () => agente(t, n, lp, passo)]);
      /* o motorista desce e entra pelo lado de lá: some atrás do teto */
      const some = 1 - suave(7.4, 8.5, lp) + suave(34.9, 36.1, lp);
      if (!cafe && !fora[1] && ((lp > 7.4 && lp < 9) || (lp > 34 && lp < 36.1))) fila.push([234, () => perfil(t, 306, 234, 1, AG[1], { quadril: misto(55.4, 26, some), inclina: 10 * some, pes: [[8 * some, 4.6], [14 * some, 4.6]], perto: [4, 57 - 20 * some], longe: [8, 57 - 20 * some] })]);
      {
        /* na avenida o carro vai mais à esquerda; ao frear, avança até a vaga */
        const x = 96 + (PARADO - 96) * (suave(TC - 1, TC + FREIA, T) - suave(TP, TP + 6.5, T));
        const rodou = cam + x;
        const porta = suave(6, 6.7, l) - suave(8.7, 9.2, l) + suave(36.6, 37.2, l) - suave(39, 39.5, l);
        const mala = suave(11.2, 12, l) - suave(15, 15.4, l);
        const freio = (l > 0.9 && l < 6) || (l > 39.6 && l < 40.4);
        const farois = l < 6 || l > 39.6;
        fila.push([249, () => {
          /* o passageiro sai e entra pelo lado de cá: sentado, a porta passa na frente dele */
          const q = 1 - suave(6.8, 8.1, lp) + suave(37.1, 38.4, lp);
          /* com a porta fechando, os pés já estão dentro do carro */
          const pes = 1 - suave(6.5, 7, lp) + suave(38.4, 38.9, lp);
          const corpo = () => perfil(t, 322, Math.round(misto(257, 251, q)), 1, AG[0], { quadril: misto(55.4, 19, q), inclina: 3 + 52 * q * (1 - q), pes: [[24 * q + 6 * pes, 4.6 + 4 * q + 10 * pes], [28 * q + 4 * (1 - q) + 6 * pes, 4.6 + 4 * q + 10 * pes]], perto: [misto(0, 22, q), misto(57, 38, q)], longe: [misto(4, 26, q), misto(57, 40, q)] });
          /* sentado, só as pernas para fora passam na frente da soleira */
          const sentado = () => {
            const y0 = Math.round(CY - cu(17)) + 1;
            const antes = t.d.slice(y0 * W);
            corpo();
            const ate = pes > 0.3 ? 380 : 323;
            for (let yy = y0; yy < H; yy++) for (let xx = 270; xx < ate; xx++) t.d[yy * W + xx] = antes[(yy - y0) * W + xx];
          };
          const ve = !cafe && !fora[0] && porta > 0.2;
          mustang(t, Math.round(x), CY, rodou / 20, porta, mala, freio, farois, ve && q > 0.35 ? sentado : null);
          if (ve && q <= 0.35) corpo();
        }]);
      }
      fila.sort((a, b) => a[0] - b[0]);
      for (const [, f] of fila) f();
      if (cafe) {
        const q = Math.floor(s * 12) / 12;
        mesinha(t, 104, 246, q, 32);
        [[62, 250, 1], [146, 254, -1]].forEach(([x, y, lado], n) => {
          const g = gole(q, n);
          const r = respira(q, n) * 0.5;
          sombra(t, x, y);
          perfil(t, x, y, lado, AG[n], {
            quadril: 55.4, inclina: 1, pes: [[-3, 4.6], [6, 4.6]], cabeca: 0, fala: falando(q, n) && Math.floor(q * 6) % 2 === 0,
            perto: [misto(17, 14, g), misto(82, 104, g) + r], longe: [8, 60], cargaPerto: 'copo', cargaLonge: null,
          });
          if (g < 0.2) vapor(t, x + 18 * escala(y) * lado, y - 91 * escala(y), q);
        });
      }
      if (!tema.dia) for (const p of POSTES) {
        const x = ((((p - ci) % M) + M + 60) % M) - 60;
        if (x < W + 20) t.halo(x + 34, 63, 18, 11, '#b0935e', 0.6);
      }
    },
  };
  return cena;
})();
