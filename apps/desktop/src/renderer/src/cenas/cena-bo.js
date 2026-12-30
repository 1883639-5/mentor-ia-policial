/* Policial da Polícia Civil do Paraná ouve um declarante e digita o boletim de ocorrência. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, ruido, bayer, peca, F5, mancha, noite, tema, ceuDia, gole } = PX;

  const NOITE = noite(0.42, 0.29, 0.3, 0.345);
  const CONT = '#050608';
  const JUNTA = '#0b0c0f';
  const SOL = '#4d525a';
  const VERDE = ['#141917', '#1f2623', '#2d3631', '#3e4841', '#556058'];
  const PELE = ['#4a3328', '#6b4a3a', '#8c6650', '#a98068'];
  const PELE2 = ['#3a281f', '#573c2e', '#75543f', '#917050'];
  const PRETO = ['#07080a', '#101214', '#1a1d20', '#272b2f', '#3c4248'];
  const PAPEL = '#b9b8ae';

  const misto = (a, b, k) => a + (b - a) * k;
  const limita = (v, a, b) => Math.max(a, Math.min(b, v));
  const suave = (a, b, v) => {
    const k = limita((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const pulso = (a, b, v, r = 0.5) => suave(a, a + r, v) - suave(b - r, b, v);
  const entre = (l, js) => js.some(([a, b]) => l >= a && l < b);

  const PERIODO = 90;
  const MESA = 196; /* borda de trás do tampo */
  const FRENTE = 223; /* borda da frente */
  const VX = 350; /* o declarante */
  const VS = 164; /* ombros dele */
  const PORTA = [410, 66, 56, 132];
  let fundo;
  let mesa;

  /* ---------- a sala ---------- */
  function montarFundo() {
    const d = tema.dia;
    const c = new Tela(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const m = mancha(x * 0.03, y * 0.05);
      c.px(x, y, y > 150 ? (y < 153 ? '#6f7679' : m > 0.62 ? '#7e878b' : '#80898d') : m > 0.66 ? '#a5abab' : m < 0.3 ? '#a9afae' : '#a7adad');
    }
    /* letreiro */
    peca(c, '#3a4046', (b) => {
      b.ret(16, 62, 128, 44, '#1c232e');
      b.ret(16, 62, 128, 1, '#55606d');
      b.ret(16, 105, 128, 1, '#10151c');
      b.poli([[26, 70], [35, 67], [44, 70], [44, 86], [35, 98], [26, 86]], '#8f8a78');
      b.poli([[29, 73], [35, 71], [41, 73], [41, 85], [35, 93], [29, 85]], '#39465a');
      b.ret(33, 76, 5, 9, '#a5483c');
      b.texto('POLÍCIA CIVIL', 54, 73, '#d6d9d8', F5);
      b.texto('PARANÁ', 54, 88, '#9aa3aa', F5);
    });
    /* arquivo de aço com caixas em cima */
    peca(c, '#3a4046', (b) => {
      b.ret(0, 126, 52, 144, '#7d8890');
      b.ret(48, 126, 4, 144, '#66717a');
      for (let y = 130; y < 270; y += 34) {
        b.ret(4, y, 41, 30, '#87929a');
        b.ret(4, y + 29, 41, 1, '#5c666e');
        b.ret(16, y + 8, 17, 6, '#c9c8bd');
        b.ret(17, y + 18, 15, 3, '#4c555c');
      }
    });
    peca(c, '#3a4046', (b) => {
      b.ret(4, 112, 22, 14, '#8a6f4c');
      b.ret(3, 110, 24, 4, '#9b7f59');
      b.ret(10, 118, 10, 4, '#c9c8bd');
      for (const [x, k] of [[30, '#5a2f2c'], [35, '#33475a'], [40, '#4a4f3a']]) b.ret(x, 107, 4, 19, k), b.ret(x + 1, 111, 2, 4, '#c9c8bd');
    });
    /* quadro de avisos */
    peca(c, '#3a4046', (b) => {
      b.ret(306, 66, 84, 50, '#5d4a36');
      b.ret(308, 68, 80, 46, '#93795a');
      for (const [x, y, w, h, k] of [[312, 72, 16, 20, '#d0cfc4'], [332, 71, 20, 14, '#c3b98c'], [356, 73, 13, 18, '#d0cfc4'], [373, 72, 12, 14, '#a9b6bd'], [333, 90, 16, 20, '#d0cfc4'], [355, 96, 26, 14, '#c9b6a0'], [313, 97, 14, 12, '#a9b6bd']]) {
        b.ret(x, y, w, h, k);
        for (let j = 3; j < h - 2; j += 3) b.ret(x + 2, y + j, w - 4 - Math.floor(ruido(x, j) * 5), 1, '#7f807a');
        b.px(x + (w >> 1), y + 1, '#a5483c');
      }
    });
    c.graduar(NOITE);
    c.acender(240, 108, 260, 100, 0.55, [1, 0.94, 0.82]);
    c.acender(350, 140, 130, 90, 0.4, [1, 0.92, 0.78]);

    /* janela com a cidade */
    const v = new Tela(W, H);
    if (d) ceuDia(v, 124, 27);
    else v.degrade(58, 124, ['#080b10', '#0b0f15', '#10141a', '#191b1e']);
    const n = noite(0.45, 0.34, 0.37, 0.44);
    for (let i = 0, x = 176; x < 300; i++) {
      const l = 8 + Math.floor(ruido(i, 31) * 12);
      const a = 8 + Math.floor(ruido(i, 32) * 26);
      v.ret(x, 122 - a, l, a, n.hex(i % 2 ? '#8b9397' : '#9b9c95'));
      for (let y = 125 - a; y < 119; y += 3) for (let u = x + 1; u < x + l - 1; u += 3) if (ruido(u, y) > (d ? 0.4 : 0.66)) v.px(u, y, d ? '#77848c' : ruido(y, u) > 0.5 ? '#8a7447' : '#5a4e36');
      x += l + 1;
    }
    for (let y = 62; y < 122; y++) for (let x = 180; x < 292; x++) c.px(x, y, v.ler(x, y));
    const g = NOITE.hex;
    for (let y = 60; y < 84; y += 3) c.ret(180, y, 112, 2, g('#c3c5bf')), c.ret(180, y + 2, 112, 1, g('#7c8284'));
    c.ret(178, 58, 116, 3, g('#d0d1cb'));
    c.ret(178, 120, 116, 4, g('#c6c8c2'));
    c.ret(178, 58, 3, 66, g('#c6c8c2'));
    c.ret(291, 58, 3, 66, g('#b5b8b4'));
    c.ret(235, 84, 2, 37, g('#b5b8b4'));
    /* porta de vidro para o corredor */
    const [px, py, pw, ph] = PORTA;
    c.ret(px - 5, py - 5, pw + 10, ph + 10, g('#5e686e'));
    c.ret(px - 3, py - 3, pw + 6, ph + 6, g('#88939a'));
    for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) {
      const luz = 1 - Math.abs(y - py - 20) / ph;
      c.px(x, y, d ? (luz > 0.6 ? '#b9c3c4' : '#a5b0b2') : luz + ruido(x, y) * 0.1 > 0.72 ? '#33393c' : luz > 0.4 ? '#2b3033' : '#22272a');
    }
    c.ret(px, py + 14, pw, 2, d ? '#dfe5e2' : '#6f6a55');
    return c;
  }

  function montarMesa() {
    const c = new Tela(W, H);
    /* tampo */
    c.poli([[172, MESA], [W, MESA], [W, FRENTE], [150, FRENTE]], (x, y) => {
      const n = ruido(x >> 3, y);
      return y === MESA ? '#8a6d52' : n > 0.82 ? '#7a5b42' : n < 0.14 ? '#634831' : '#6e5139';
    });
    c.ret(150, FRENTE, W - 150, 4, '#4b3524');
    c.ret(150, FRENTE, W - 150, 1, '#94775a');
    /* toalha preta da corporação */
    for (let y = FRENTE + 4; y < H; y++) for (let x = 154; x < W; x++) {
      const o = Math.sin(x * 0.11 + Math.sin(x * 0.031) * 2);
      c.px(x, y, o > 0.8 ? '#333a45' : o < -0.82 ? '#171b22' : '#232933');
    }
    c.graduar(NOITE);
    c.acender(300, 206, 190, 26, 0.9, [1, 0.92, 0.78]);
    /* letras bordadas, no triplo do tamanho */
    const m = new Tela(40, 10);
    m.texto('PCPR', 0, 0, '#ffffff', F5);
    const g = NOITE.hex;
    for (let j = 0; j < 7; j++) for (let i = 0; i < 40; i++) if (m.ler(i, j)) c.ret(312 + i * 4, 233 + j * 4, 4, 4, g(j === 6 ? '#a8adb0' : '#d5d8d8'));
    return c;
  }

  /** Gente que passa no corredor, atrás do vidro. */
  const vidro = new Tela(W, H);
  function corredor(t, l) {
    const [px, py, pw, ph] = PORTA;
    for (const [ini, lado, civil] of [[12, 1, false], [49, -1, true], [70, 1, true]]) {
      const q = l - ini;
      if (q < 0 || q > 6) continue;
      const x = Math.round(px + pw / 2 + lado * (q - 3) * 17);
      const y = py + 30 + (Math.abs(Math.sin(q * 5)) > 0.6 ? 1 : 0);
      vidro.limpar();
      const r = civil ? ['#23282a', '#2f3638', '#3b4346'] : ['#0d1015', '#14181f', '#1d222b'];
      vidro.membro(x, y + 26, 12, x, y + 74, 11, r);
      vidro.membro(x - lado * 2, y + 30, 5, x - lado * (3 + 5 * Math.sin(q * 5)), y + 62, 4, r);
      vidro.elipse(x + lado, y + 5, 8, 10, '#6b4f3e');
      vidro.poli([[x - 9, y + 5], [x - 8, y - 4], [x, y - 8], [x + 8, y - 4], [x + 4 * lado, y], [x - 4 * lado, y + 8]], '#14100e');
      if (!civil) vidro.texto('PCPR', x - 7, y + 34, '#8d9294');
      for (let j = py + 16; j < py + ph; j++) for (let i = px; i < px + pw; i++) {
        const c = vidro.ler(i, j);
        if (c) {
          t.px(i, j, c);
          t.brilho(i, j, tema.dia ? '#b9c3c4' : '#2b3033', 0.42);
        }
      }
    }
    for (let k = 0; k < 26; k++) for (const w of [0, 1, 2, 9]) t.brilho(px + 14 + k + w, py + 78 - k * 2, tema.dia ? '#eef2f0' : '#4b5357', 0.35);
  }

  /* ---------- mãos ---------- */
  /** Mão com dedos; `dir` é o ângulo do antebraço. */
  function mao(k, x, y, tipo, dir, pal, lado) {
    {
      const dedo = (a, n, g) => {
        const ax = x + Math.cos(dir + a) * 4;
        const ay = y + Math.sin(dir + a) * 4;
        k.membro(ax, ay, g, ax + Math.cos(dir + a * 0.9) * n, ay + Math.sin(dir + a * 0.9) * n, g * 0.8, pal);
      };
      if (tipo === 'tecla') for (const a of [-0.3, 0, 0.3]) dedo(a + 0.25, 7, 1.4);
      else if (tipo === 'aberta') for (const a of [-0.62, -0.22, 0.18, 0.56]) dedo(a, 7.5, 1.5);
      else if (tipo === 'aponta') dedo(-0.1, 9.5, 1.7);
      if (tipo !== 'punho') dedo(lado * 1.35, 4.6, 1.7);
      k.membro(x - Math.cos(dir) * 3, y - Math.sin(dir) * 3, 4.6, x + Math.cos(dir) * 2, y + Math.sin(dir) * 2, 4.8, pal);
      if (tipo === 'aponta' || tipo === 'punho') for (let i = -1; i < 2; i++) k.px(x + Math.cos(dir) * 5 - Math.sin(dir) * i * 2.4, y + Math.sin(dir) * 5 + Math.cos(dir) * i * 2.4, pal[0]);
    }
  }

  /* ---------- o declarante, de frente ---------- */
  /** Poses das mãos, medidas a partir do centro do corpo e do tampo: [xE, yE, tipoE, xD, yD, tipoD]. */
  const POSES = {
    mesa: [-7, 4, 'punho', 6, 6, 'punho'],
    abre: [-62, -26, 'aberta', 62, -28, 'aberta'],
    explica: [-46, -34, 'aberta', 12, -33, 'aberta'],
    aponta: [-15, 0, 'punho', 60, -52, 'aponta'],
    cabeca: [-17, -76, 'aberta', 12, 1, 'punho'],
    peito: [-34, -14, 'aberta', 4, -27, 'aberta'],
    altura: [-54, -50, 'aberta', 14, 1, 'punho'],
    empurra: [-44, -42, 'aberta', 47, -44, 'aberta'],
    conta: [-10, -30, 'aberta', 10, -34, 'aponta'],
    ombros: [-52, -40, 'aberta', 52, -40, 'aberta'],
    vidro: [-31, 3, 'punho', 12, 2, 'punho'],
    bebe: [-8, -58, 'punho', 12, 2, 'punho'],
    pega: [-13, 2, 'punho', 59, -8, 'punho'],
    poe: [-13, 2, 'punho', 14, 4, 'punho'],
    entrega: [-52, 5, 'punho', 16, 2, 'punho'],
  };
  const GESTOS = [
    [0, 'mesa'], [0.8, 'explica'], [2.6, 'abre'], [4.4, 'aponta'], [6.4, 'explica'], [7.8, 'ombros'], [9.3, 'mesa'],
    [19.4, 'altura'], [21.3, 'empurra'], [23, 'cabeca'], [25, 'abre'], [26.6, 'aponta'], [28.2, 'peito'], [29.6, 'mesa'],
    [38.6, 'conta'], [41.6, 'explica'], [43, 'ombros'], [44.8, 'peito'], [46.4, 'mesa'],
    [48.6, 'vidro'], [49.6, 'bebe'], [51.8, 'vidro'], [52.8, 'mesa'],
    [55.6, 'explica'], [57, 'aponta'], [58.8, 'cabeca'], [60.4, 'abre'], [62, 'peito'], [63.6, 'mesa'],
    [77.2, 'pega'], [78.4, 'poe'], [84.6, 'entrega'], [86.6, 'mesa'],
  ];
  function gesto(l) {
    let i = 0;
    while (i < GESTOS.length - 1 && l >= GESTOS[i + 1][0]) i++;
    const b = POSES[GESTOS[i][1]];
    const a = POSES[GESTOS[(i + GESTOS.length - 1) % GESTOS.length][1]];
    const k = suave(0, 0.6, l - GESTOS[i][0]);
    const v = [0, 1, 3, 4].map((n) => misto(a[n], b[n], k));
    const q = k > 0.5 ? b : a;
    return { v, tE: q[2], tD: q[5], nome: GESTOS[i][1], k };
  }

  function rosto(b, x, y, o) {
    /* virado um pouco para a policial, à esquerda dele na tela */
    peca(b, CONT, (k) => {
      const g = o.giro;
      k.ret(x + 11 - g, y - 3, 3, 7, PELE2[1]);
      k.poli([[x - 11, y - 9], [x + 11, y - 9], [x + 12, y + 1], [x + 9, y + 10], [x + 3, y + 16], [x - 4, y + 16], [x - 9, y + 10], [x - 11, y + 1]], (i, j) => PELE2[i > x + 6 ? 1 : i < x - 7 && j > y ? 3 : j > y + 11 ? 1 : 2]);
      /* cabelo grisalho curto */
      k.poli([[x - 12, y - 3], [x - 12, y - 11], [x - 7, y - 17], [x + 2, y - 18], [x + 10, y - 14], [x + 13, y - 6], [x + 12, y + 1], [x + 9.4, y - 7], [x + 2, y - 11], [x - 8, y - 9]], (i, j) => (ruido(i, j >> 1) > 0.72 ? '#5b5652' : j < y - 13 ? '#3d3835' : '#2a2624'));
      /* barba rala */
      for (let j = y + 7; j < y + 17; j++) for (let i = x - 10; i < x + 11; i++) if (k.ler(i, j) && ruido(i, j) > 0.3 && (Math.abs(i - x + g) > 5 || j > y + 11)) k.px(i, j, i > x + 5 ? '#43322a' : '#594235');
      const cx = x - g;
      const sob = o.fala ? (Math.sin(o.l * 2.1) > 0.2 ? 1 : 0) : 0;
      for (const [u, w] of [[-7, 4], [3, 5]]) {
        k.ret(cx + u, y - 5 - sob, w, 1, '#1f1815');
        if (o.pisca) k.ret(cx + u, y - 2, w - 1, 1, PELE2[0]);
        else {
          k.ret(cx + u, y - 2, w - 1, 2, '#b5aca0');
          k.ret(cx + u + (o.olho < 0 ? 0 : 1), y - 2, 2, 2, '#17110e');
        }
      }
      k.linha(cx - 1, y - 2, cx - 2, y + 3, PELE2[1]);
      k.ret(cx - 3, y + 4, 4, 1, PELE2[0]);
      const boca = o.fala ? [1, 3, 2, 4, 1, 2][Math.floor(o.l * 7) % 6] : 1;
      k.ret(cx - 4, y + 8, 7, boca, boca > 1 ? '#2c1512' : '#4a2c24');
      if (boca > 2) k.ret(cx - 3, y + 8, 5, 1, '#a59c90');
    });
  }

  function declarante(t, l, fala, toma) {
    const g = toma === undefined ? gesto(l) : { v: [0, 1, 3, 4].map((n) => misto(POSES.vidro[n], POSES.bebe[n], toma)), tE: 'punho', tD: 'punho', nome: 'bebe', k: toma };
    const mexe = g.nome === 'mesa' || g.nome === 'vidro' || g.nome === 'bebe' || l > 70 ? 0 : 1;
    const inc = fala ? Math.round(Math.sin(l * 1.3) * 1.6) : 0;
    const resp = Math.sin(l * 1.6) > 0 ? 1 : 0;
    const assina = l > 80 && l < 84;
    const le = l > 78.8 && l < 84.6;
    /* escuta quem digita: assente de vez em quando */
    const aceno = !fala && l % 5.3 < 0.9 && !le ? Math.round(Math.sin((l % 5.3) * 7) * 1.5) : 0;
    const bebe = g.nome === 'bebe' ? g.k : 0;
    const x = VX + inc;
    const y = VS - resp;
    peca(t, CONT, (b) => {
      b.membro(x + 1, y - 2, 7, x, y - 16, 6.6, PELE2);
      peca(b, JUNTA, (k) => {
        k.poli([[x - 9, y - 7], [x + 11, y - 7], [x + 24, y - 1], [x + 31, y + 8], [x + 28, 216], [x - 27, 216], [x - 30, y + 8], [x - 23, y - 1]], (i, j) => {
          const u = i - x;
          let n = u > 16 ? 1 : u < -14 ? 3 : 2;
          if (Math.sin(u * 0.35 + j * 0.28) > 0.9 && mancha(u * 0.12 + 9, j * 0.12) > 0.58) n -= 1;
          return VERDE[limita(n, 0, 4)];
        });
        /* gola polo e abertura */
        k.poli([[x - 10, y - 8], [x - 1, y + 5], [x - 7, y + 7], [x - 14, y - 4]], VERDE[4]);
        k.poli([[x + 12, y - 8], [x, y + 5], [x + 6, y + 7], [x + 15, y - 4]], VERDE[3]);
        k.poli([[x - 6, y - 7], [x + 8, y - 7], [x, y + 4]], PELE2[1]);
        k.ret(x - 1, y + 5, 2, 14, VERDE[1]);
        k.px(x, y + 9, '#8d8f86');
        k.px(x, y + 15, '#8d8f86');
      });
      rosto(b, x + (fala ? 0 : -1), y - 33 + aceno + (le ? 3 : 0) - (bebe > 0.6 ? 1 : 0), {
        l, fala, giro: le ? 1 : 3, olho: le ? 0 : -1, pisca: l % 3.7 < 0.17 || le,
      });
    }, SOL, 0.35);
    return () => {
      /* braços por cima do tampo; o cotovelo acompanha a mão sem abrir demais */
      const lado = (s, hx, hy, tipo) => {
        const sx = x + s * 26;
        const sy = y + 7;
        const dx = hx - sx;
        const ex = sx + s * (8.5 - limita(dx * s, -10, 10) * 0.35) + dx * 0.2;
        const ey = limita(sy + 31 + (hy - sy - 34) * 0.35, sy + 12, 201);
        peca(t, CONT, (b) => {
          peca(b, JUNTA, (k) => {
            k.membro(sx, sy, 7.4, ex, ey, 5.4, PELE2);
            k.membro(ex, ey, 5.4, hx, hy, 3.9, PELE2);
            mao(k, hx, hy, tipo, Math.atan2(hy - ey, hx - ex), PELE2, -s);
          });
          peca(b, JUNTA, (k) => k.membro(sx, sy, 8.6, misto(sx, ex, 0.7), misto(sy, ey, 0.7), 7.4, VERDE, 0.3));
        }, SOL, 0.35);
      };
      const f = l * 6.2;
      let [ax, ay, bx, by] = g.v;
      ax += Math.sin(f) * 2.4 * mexe;
      ay += Math.sin(f * 0.8 + 1) * 2.6 * mexe;
      bx += Math.sin(f * 0.9 + 2) * 2.4 * mexe;
      by += Math.sin(f + 0.6) * 2.8 * mexe;
      if (assina) (bx = 6 + ((l * 7) % 9)), (by = 5 + (Math.floor(l * 12) % 2));
      /* folha do boletim: sai da impressora com ele, é assinada e entregue */
      const MX = 206;
      if (l > 77.8 && l < 86.6) {
        const k = suave(78.4, 79, l);
        const e = suave(84.6, 85.2, l);
        const fx = Math.round(VX + (e > 0 ? misto(4, -58, e) : misto(58, 4, k)));
        const fy = Math.round(e > 0 ? 212 : misto(200, 212, k));
        folha(t, fx, fy, l > 80 ? limita((l - 80) / 4, 0, 1) : 0);
      }
      lado(1, VX + bx, MX + by, g.tD);
      if (g.nome === 'bebe' || (g.nome === 'vidro' && l > 49)) copo(t, VX + ax - 2 - (toma === undefined ? 0 : 5 * (1 - toma)), MX + ay - 3 - (toma === undefined ? 0 : 3 * (1 - toma)));
      lado(-1, VX + ax, MX + ay, g.tE);
      if (assina) t.linha(VX + bx - 2, MX + by + 3, VX + bx + 5, MX + by - 9, '#1a2740', 2);
    };
  }

  function folha(t, x, y, ass) {
    peca(t, '#23262a', (b) => {
      b.poli([[x - 13, y - 5], [x + 13, y - 5], [x + 16, y + 6], [x - 16, y + 6]], PAPEL);
      for (let j = 0; j < 3; j++) b.ret(x - 11, y - 3 + j * 2, 20 - j * 3, 1, '#7a7b75');
      b.ret(x - 4, y + 4, 14, 1, '#8f8f88');
      if (ass > 0) for (let i = 0; i < 12 * ass; i++) b.px(x - 3 + i, y + 3 + (i % 3 === 1 ? -1 : 0), '#1f3158');
    });
  }
  function copo(t, x, y) {
    x = Math.round(x);
    y = Math.round(y);
    peca(t, '#2b3135', (b) => {
      b.poli([[x - 4, y - 7], [x + 4, y - 7], [x + 3, y + 5], [x - 3, y + 5]], '#7f8b90');
      b.poli([[x - 3, y - 3], [x + 3, y - 3], [x + 3, y + 4], [x - 3, y + 4]], '#5f7780');
      b.ret(x - 2, y - 6, 1, 9, '#a9b4b6');
    });
  }

  /* ---------- mesa de trabalho ---------- */
  const DIGITA = [[10, 19], [30.2, 38.2], [47, 55.2], [64, 73]];
  const TOTAL = DIGITA.reduce((a, [i, f]) => a + f - i, 0);
  function progresso(l) {
    let s = 0;
    for (const [i, f] of DIGITA) s += limita(l - i, 0, f - i);
    return l > 87.4 ? 0 : s / TOTAL;
  }
  function monitor(t, l) {
    const q = progresso(l);
    peca(t, CONT, (b) => {
      b.poli([[226, 208], [254, 206], [262, 210], [232, 213]], PRETO[2]);
      b.poli([[241, 186], [249, 186], [250, 208], [242, 208]], PRETO[1]);
      b.poli([[214, 144], [262, 137], [262, 192], [214, 187]], PRETO[2]);
      b.poli([[262, 137], [266, 138], [266, 190], [262, 192]], PRETO[3]);
      b.linha(214, 144, 262, 137, PRETO[4]);
    });
    /* tela em perspectiva: 44 colunas, linhas do boletim */
    const linhas = 11;
    const pos = q * linhas;
    for (let x = 217; x < 260; x++) {
      const k = (x - 214) / 48;
      const y0 = misto(147, 140.4, k);
      const y1 = misto(184, 188.6, k);
      for (let y = Math.ceil(y0); y < y1; y++) {
        const v = (y - y0) / (y1 - y0);
        let c = '#8fa0a8';
        if (v < 0.12) c = x < 226 ? '#8f8a78' : '#2c3f58';
        else {
          const f = (v - 0.17) * 1.22 * linhas;
          const n = Math.floor(f);
          const col = (x - 220) / 36;
          const comp = 0.6 + ruido(n, 77) * 0.4;
          if (n >= 0 && n < linhas && f - n < 0.55 && col > 0 && col < 1) {
            const cheio = n < Math.floor(pos) ? comp : n === Math.floor(pos) ? comp * (pos % 1) : 0;
            if (col < cheio && ruido(x, n) > 0.16) c = '#26323b';
            else if (n === Math.floor(pos) && Math.abs(col - cheio) < 0.04 && l % 1 < 0.6) c = '#101820';
          }
        }
        t.px(x, y, c);
      }
    }
    if (l > 73.4 && l < 77.6) {
      peca(t, '#1d2833', (b) => {
        b.ret(224, 158, 28, 13, '#b7bfc0');
        b.ret(224, 158, 28, 3, '#3a5a48');
        b.ret(227, 165, Math.round(22 * limita((l - 73.6) / 3.2, 0, 1)), 3, '#4d7a60');
      });
    }
    t.halo(212, 166, 34, 38, '#5d7684', 0.34);
  }

  function teclado(t) {
    peca(t, CONT, (b) => {
      b.poli([[186, 206], [222, 206], [224, 215], [181, 215]], PRETO[1]);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) b.ret(186 - j + i * 3 + (i * j) / 12, 207 + j * 2, 2, 1, PRETO[4]);
      b.ret(181, 215, 43, 1, PRETO[3]);
    });
  }

  function caneca(t, x, y, inc) {
    x = Math.round(x);
    y = Math.round(y);
    peca(t, CONT, (b) => {
      const c = Math.cos(inc);
      const s = Math.sin(inc);
      const P = (u, v) => [x + u * c + v * s, y - u * s + v * c];
      b.poli([P(-5, -6), P(5, -6), P(5, 6), P(-5, 6)], (i) => (i > x + 2 ? '#8d8f8b' : i < x - 3 ? '#5f625f' : '#787b77'));
      b.linha(...P(-5, -6), ...P(5, -6), '#2a1b12');
      b.linha(...P(-8, -3), ...P(-8, 3), '#6c6f6b', 2);
      b.linha(...P(-8, -3), ...P(-5, -4), '#6c6f6b');
      b.linha(...P(-8, 3), ...P(-5, 4), '#6c6f6b');
      if (inc < 0.1) b.ret(x - 1, y - 1, 3, 3, '#a5483c');
    });
  }

  function objetos(t, l) {
    /* bandeja de papéis, carimbos, porta-canetas e a impressora */
    peca(t, CONT, (b) => {
      b.poli([[274, 208], [306, 208], [309, 219], [271, 219]], '#262a2e');
      b.poli([[277, 206], [304, 206], [306, 216], [274, 216]], PAPEL);
      for (let j = 0; j < 4; j++) b.ret(279, 208 + j * 2, 22 - ((j * 5) % 7), 1, '#85867f');
    });
    peca(t, CONT, (b) => {
      b.ret(270, 192, 9, 11, '#34404a');
      b.ret(270, 192, 9, 1, '#5f6b74');
      for (const [x, c] of [[271, '#8f3d34'], [274, '#2f4468'], [277, '#a9a99f']]) b.linha(x, 191, x + (x === 274 ? 0 : x > 275 ? 2 : -1), 183, c);
    });
    peca(t, CONT, (b) => {
      b.ret(422, 183, 48, 22, '#3a3f44');
      b.ret(422, 183, 48, 2, '#666c71');
      b.poli([[426, 183], [429, 175], [463, 175], [466, 183]], '#2b2f33');
      b.poli([[431, 176], [434, 166], [459, 166], [461, 176]], PAPEL);
      b.ret(418, 196, 34, 3, '#15171a');
      b.ret(458, 189, 8, 3, '#1c2023');
      b.px(464, 194, l > 73.4 && l < 77.6 && l % 0.6 < 0.3 ? '#d6a94a' : '#3fae6a');
    });
    if (l > 74 && l < 77.8) {
      const k = suave(74, 77, l);
      peca(t, '#23262a', (b) => b.poli([[424, 197], [446, 197], [446 - 14 * k, 198 + 7 * k], [424 - 20 * k, 198 + 7 * k]], PAPEL));
    }
    if (!(l > 49 && l < 52.6)) copo(t, 317, 206);
  }

  /* ---------- a policial, de costas em três quartos ---------- */
  const PX0 = 114;
  const PY = 176;
  /** Curva fechada que passa pelos pontos: contorno de corpo, sem quina. */
  function curva(p, n = 7) {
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
  /** Tom da rampa com passagem reticulada entre um degrau e outro. */
  const tom = (rampa, v, i, j) => rampa[limita(Math.floor(v * (rampa.length - 1) + 0.25 + bayer(i, j) * 0.5), 0, rampa.length - 1)];
  const PANO = ['#0a0c11', '#0f1218', '#141820', '#1a1f29', '#212733', '#2a313e', '#363e4d'];
  const TEZ = ['#4f372b', '#66473a', '#7d5a48', '#936d58', '#a78069', '#b8917a'];
  const FIO = ['#070606', '#0d0b0a', '#141110', '#1e1917', '#2a2321', '#3b322e'];
  const monte = (f, m, s) => Math.exp(-(((f - m) / s) ** 2));

  /** Encosto da cadeira: passa na frente da lombar, porque a vemos por trás. */
  function cadeira(t) {
    peca(t, CONT, (b) => {
      b.linha(130, 247, 154, 243, PRETO[2], 5);
      b.linha(130, 245, 153, 241, PRETO[4], 2);
      b.poli(curva([[62, 246], [68, 234], [84, 230], [104, 230], [124, 233], [134, 240], [138, 252], [139, 290], [60, 290]]), (x, y) => {
        const v = 0.62 - (y - 230) * 0.013 + monte(y - 232 - Math.abs(x - 100) * 0.05, 0, 3) * 0.4 - (x < 70 ? 0.2 : 0);
        return tom(PRETO, v * 0.8, x, y);
      });
      for (const x of [84, 113]) b.linha(x, 232, x - 2, 270, PRETO[1]), b.linha(x + 1, 233, x - 1, 270, PRETO[3]);
      b.linha(66, 247, 134, 250, PRETO[1]);
    }, SOL, 0.4);
  }

  function policial(t, l, o) {
    const r = o.resp;
    const y = PY - r;
    const x = PX0;
    const inc = o.inc;
    const ombro = [x + 20, y + 9];
    const hx = x + 7 + inc * 3.4;
    const hy = y - 35 + inc * 2;
    peca(t, CONT, (b) => {
      /* antebraço de lá, só o que passa do corpo */
      peca(b, JUNTA, (k) => {
        k.membro(x + 28, y + 34, 5, o.longe[0], o.longe[1], 3.5, PELE);
        mao(k, o.longe[0] + 2, o.longe[1], 'tecla', 0.1, PELE, -1);
      });
      b.membro(x + 6, 250, 13, x + 60, 252, 12, PRETO);

      /* pescoço: nasce entre os ombros e sobe quase reto até a nuca */
      peca(b, JUNTA, (k) => k.poli(curva([[x - 7, y + 2], [hx - 9, y - 12], [hx - 9, hy + 8], [hx + 5, hy + 12], [hx + 5, y - 13], [x + 13, y - 3], [x + 10, y + 3]]), (i, j) => tom(TEZ, 0.28 + (i - x + 6) * 0.03 - monte(j, hy + 14, 4) * 0.25, i, j)));

      /* tronco em três quartos: trapézio, ombro caído, cintura e quadril */
      peca(b, PANO[0], (k) => {
        k.poli(curva([[x - 7, y - 7], [x - 16, y - 3], [x - 26, y + 1], [x - 33, y + 8], [x - 35, y + 20], [x - 32, y + 34], [x - 28, y + 48], [x - 28, y + 60], [x - 32, y + 76], [x - 30, y + 92], [x + 24, y + 92], [x + 26, y + 74], [x + 22, y + 58], [x + 22, y + 44], [x + 27, y + 28], [x + 28, y + 14], [x + 24, y + 3], [x + 15, y - 3], [x + 7, y - 6], [x, y - 4]]), '#ffffff');
        for (let j = Math.max(0, k.y0); j <= k.y1; j++) {
          let e = k.x0;
          let d = k.x1;
          while (e < d && !k.ler(e, j)) e++;
          while (d > e && !k.ler(d, j)) d--;
          const v = j - y;
          for (let i = e; i <= d; i++) {
            if (!k.ler(i, j)) continue;
            const u = (i - e) / (d - e || 1);
            let c = 0.2 + 0.42 * Math.sin(Math.PI * (0.12 + u * 0.62)) + u * 0.1;
            /* omoplatas, sulco da coluna e luz que cai sobre os ombros */
            c += 0.13 * monte(v, 15, 11) * (monte(u, 0.24, 0.12) + monte(u, 0.62, 0.13));
            c -= 0.13 * monte(u, 0.43 - v * 0.0006, 0.035) * suave(4, 14, v) * (1 - suave(56, 70, v));
            c += 0.2 * (1 - suave(-6, 6, v));
            /* pano repuxado na cintura e sob o braço */
            const dobra = Math.sin(v * 0.62 - u * 5.4 + Math.sin(u * 7) * 0.8);
            c += dobra * 0.085 * suave(44, 56, v) * (u > 0.5 ? 1 : 0.55);
            c -= 0.16 * monte(u, 0.98, 0.1) * suave(18, 30, v);
            k.px(i, j, tom(PANO, c, i, j));
          }
        }
        /* costura do ombro de lá e barra da manga */
        for (let v = 4; v < 34; v++) k.px(x - 28 + Math.sin(v * 0.1) * 3, y + v, PANO[1]);
      });
      /* gola careca, acompanhando o pescoço */
      for (let i = -8; i <= 13; i++) {
        const v = y - 6 + Math.round(3.4 * Math.sin(((i + 8) / 21) * Math.PI));
        b.px(x + i, v, PANO[6]);
        b.px(x + i, v + 1, PANO[4]);
        b.px(x + i, v + 2, PANO[1]);
      }

      /* cabeça de perfil */
      const an = inc * 0.2 - o.gole * 0.2;
      const c = Math.cos(an);
      const s = Math.sin(an);
      const G = (u, v) => [hx + u * c - v * s, hy + u * s + v * c];
      const q = (k, pts, cor) => k.poli(curva(pts.map(([u, v]) => G(u, v)), 5), cor);
      peca(b, CONT, (k) => {
        q(k, [[-5, -12], [5, -14], [10, -10.6], [11.2, -6], [10.9, -3.4], [12.6, 0], [14.2, 2.6], [12.2, 4], [12, 5.6], [12.9, 7], [12, 8.4], [12.6, 9.8], [11.4, 11], [11.6, 13], [9, 15.4], [4, 14.6], [-1, 11], [-5, 6]], (i, j) => tom(TEZ, 0.5 + (i - hx) * 0.03 - monte(j, hy + 15, 4.5) * 0.4 - (i < hx + 2 ? 0.12 : 0), i, j));
        const pt = (u, v, w, h, cor) => {
          const [a, d] = G(u, v);
          k.ret(a, d, w, h, cor);
        };
        pt(6.6, -6, 4, 1, '#2a1f1a');
        if (o.pisca || inc > 0.8) pt(7.2, -2, 4, 1, '#35241d');
        else pt(7, -3, 4, 1, '#2a1c17'), pt(7.6, -2, 3, 1, '#a99f94'), pt(9.4, -2, 1, 1, '#1a120f');
        pt(11, 3, 1, 1, TEZ[1]);
        pt(9.4, 6.6, 3, 1, '#8a4c45');
        pt(9, 7.6, 3, o.fala && Math.floor(l * 7) % 2 ? 2 : 1, '#5f302c');
        pt(9.6, 8.8, 2, 1, '#8f5850');
      });
      /* cabelo comprido e liso: contorna a orelha e assenta nas costas */
      peca(b, FIO[0], (k) => {
        q(k, [[8.4, -13.8], [2, -17.4], [-6, -17], [-12.6, -12], [-15.4, -4], [-15.6, 6], [-16.4, 18], [-19, 30], [-21, 42], [-17, 47], [-9, 47], [-3.6, 41], [-2.4, 30], [-3, 20], [-3.4, 11], [-3.8, 4], [-1.4, -3], [3.6, -7.4], [9.6, -9.8]], (i, j) => {
          const u = i - hx;
          const v = j - hy;
          /* fios: seguem a queda, com o brilho em faixa no alto e no meio */
          const f = Math.sin((u + v * 0.12) * 1.5 + Math.sin(v * 0.05) * 2);
          const w = 0.26 + f * 0.1 + 0.42 * monte(v + u * 0.45, -13, 5) + 0.24 * monte(v - u * 0.2, 16, 7) * (0.6 + f * 0.4);
          return tom(FIO, w - (u < -13 ? 0.12 : 0) - (v > 40 ? 0.12 : 0), i, j);
        });
      });
      const [a, d] = G(-1.4, 0.4);
      k3(b, a, d);

      /* identificação, abaixo da ponta do cabelo */
      const e = (txt, v, u, cor, f) => b.texto(txt, Math.round(x + u - b.largura(txt, f) / 2), y + v, cor, f);
      e('POLÍCIA', 22, -9, '#b9bdbf', F5);
      e('CIVIL', 33, -8, '#b9bdbf', F5);
      e('PARANÁ', 44, -7, '#8a9198');

      /* braço de cá */
      const [ex, ey] = o.cot;
      const [mx, my] = o.mao;
      if (o.mug && o.gole < 0.3) caneca(b, mx + 6, my - 1, 0);
      const dir = Math.atan2(my - ey, mx - ex);
      peca(b, JUNTA, (k) => {
        k.membro(ombro[0], ombro[1], 7.4, ex, ey, 5.6, TEZ);
        k.membro(ex, ey, 5.6, mx, my, 3.7, TEZ);
        mao(k, mx + 2, my, o.mug ? 'punho' : 'tecla', o.mug ? dir : dir + 0.15, PELE, -1);
      });
      const pul = [misto(mx, ex, 0.2), misto(my, ey, 0.2)];
      b.linha(pul[0] + Math.sin(dir) * 4, pul[1] - Math.cos(dir) * 4, pul[0] - Math.sin(dir) * 4, pul[1] + Math.cos(dir) * 4, '#a08a54');
      if (o.mug && o.gole >= 0.3) caneca(b, mx + 5, my - 4, -0.75 * suave(0.6, 1, o.gole));
      if (o.mug) b.membro(mx + 2, my - 3, 2, mx + 7, my - 3, 1.8, PELE), b.membro(mx + 2, my + 1, 2, mx + 7, my + 1, 1.8, PELE);
      /* manga: nasce no ombro, sem emenda, e abre um pouco na barra */
      peca(b, PANO[0], (k) => {
        const bx = misto(ombro[0], ex, 0.72);
        const by = misto(ombro[1], ey, 0.72);
        k.membro(ombro[0], ombro[1], 9.6, bx, by, 8.8, PANO);
        const nx = -(ey - ombro[1]);
        const ny = ex - ombro[0];
        const n = Math.hypot(nx, ny) || 1;
        const tx = (ex - ombro[0]) / n;
        const ty = (ey - ombro[1]) / n;
        for (let w = -8; w <= 8; w++) k.px(bx + (nx / n) * w + tx * 5, by + (ny / n) * w + ty * 5, PANO[1]);
      });
      /* some com a emenda no alto do ombro */
      for (let i = -7; i <= 3; i++) for (let j = -9; j <= -5; j++) if (b.ler(ombro[0] + i, ombro[1] + j)) b.px(ombro[0] + i, ombro[1] + j, tom(PANO, 0.68 + j * 0.01, ombro[0] + i, ombro[1] + j));
      const [px, py] = [Math.round(misto(ombro[0], ex, 0.5)), Math.round(misto(ombro[1], ey, 0.5))];
      b.texto('PCPR', px - 7, py - 2, '#a3a8ab');
    }, SOL, 0.4);
  }
  /** Orelha com brinco pequeno. */
  function k3(b, a, d) {
    b.elipse(a, d, 2.4, 3.6, TEZ[3]);
    b.elipse(a + 0.4, d, 1.1, 2, TEZ[1]);
    b.px(a, d + 4, '#c9c6b8');
  }

  /** Mão da caneca: do teclado à caneca, à boca, e de volta. [t, mx, my, ex, ey, gole] */
  const CAFE = [
    [39.4, 197, 209, 148, 214, 0], [40.3, 164, 217, 142, 212, 0], [40.7, 164, 216, 142, 212, 0], [41.7, 137, 153, 153, 195, 1], [43.3, 137, 152, 153, 194, 1],
    [44.3, 160, 184, 154, 208, 0], [45.1, 164, 218, 142, 212, 0], [45.6, 164, 218, 142, 212, 0], [46.5, 197, 209, 148, 214, 0],
  ];
  function quadro(ks, l) {
    if (l <= ks[0][0]) return ks[0].slice(1);
    for (let i = 0; i < ks.length - 1; i++) if (l < ks[i + 1][0]) {
      const k = suave(ks[i][0], ks[i + 1][0], l);
      return ks[i].slice(1).map((v, n) => misto(v, ks[i + 1][n + 1], k));
    }
    return ks[ks.length - 1].slice(1);
  }

  const cena = {
    nome: 'PCPR no plantão',
    detalhe: 'Polícia Civil do Paraná · registro de boletim de ocorrência',
    relogio: { x: 240, y: 9, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#94907d' },
    foco: [120, 350], /* em pé: de onde a onde a vista passeia */
    evento: { nome: 'Ver o café', em: 38, periodo: PERIODO },
    iniciar() {
      fundo = montarFundo();
      mesa = montarMesa();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const passo = Math.floor(tempo * 12) / 12;
      /* no descanso a tela fica como estava; os dois só tomam o café e conversam */
      const c = cafe ? (Math.floor(s * 12) / 12) % 64 : 0;
      const g0 = cafe ? Math.min(1, gole(c, 0)) : 0;
      const g1 = cafe ? Math.min(1, gole(c, 1)) : 0;
      const fixo = ((passo % PERIODO) + PERIODO) % PERIODO;
      const l = cafe ? c * 0.999 : fixo;
      t.d.set(fundo.d);
      t.x0 = 0;
      t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      const f = Math.floor(l * 12 + 0.01);
      const digita = !cafe && entre(l, DIGITA);
      const fala = cafe ? g1 < 0.1 && entre(l, [[14, 16.2], [19.8, 24.4], [39.8, 43.4], [48.8, 50.3]]) : entre(l, [[0.8, 9.3], [19.6, 29.6], [38.6, 46.4], [55.8, 63.6]]);
      /* ela faz perguntas curtas antes de ele falar */
      const pergunta = cafe ? g0 < 0.1 && entre(l, [[5.8, 10.6], [28.4, 29.6], [33, 36], [53.4, 55.6]]) : entre(l, [[18.9, 19.7], [55.2, 56], [73, 73.4], [79, 80.2], [87.2, 88.6]]);
      const olhaTela = cafe ? 0 : DIGITA.reduce((a, [i, e]) => a + pulso(i - 0.4, e + 0.3, l), 0) + pulso(73.2, 77.2, l);

      corredor(t, l);
      const bracos = declarante(t, l, fala, cafe ? g1 : undefined);
      t.colar(mesa, 0, 0);
      objetos(t, cafe ? 50 : l);
      bracos();
      monitor(t, fixo > 73.4 && cafe ? 73 : fixo);
      teclado(t);

      const caf = cafe ? CAFE[2].slice(1).map((v, n) => misto(v, CAFE[4][n + 1], g0)) : quadro(CAFE, l);
      const pausa = digita && l % 4.1 < 0.5; /* respira entre uma frase e outra */
      const bate = digita && !pausa ? [Math.round(ruido(f, 3) * 2.4), Math.round(ruido(f, 8) * 2.4), Math.round(ruido(f >> 2, 5) * 6 - 3), Math.round(ruido(f >> 2, 6) * 6 - 3)] : [0, 0, 0, 0];
      const comMug = cafe || (l >= 40.4 && l < 45.4);
      policial(t, l, {
        resp: Math.sin(l * 1.5) > 0 ? 1 : 0,
        inc: limita(0.15 + olhaTela * 0.6 + (!olhaTela && l % 6.1 < 0.8 ? Math.sin((l % 6.1) * 7.8) * 0.3 : 0) - caf[4] * 0.3, -0.3, 1),
        gole: caf[4],
        pisca: l % 4.3 < 0.17,
        fala: pergunta,
        digita,
        mug: comMug,
        mao: [caf[0] + bate[2], caf[1] - bate[0]],
        cot: [caf[2], caf[3]],
        longe: [211 + bate[3] - caf[4] * 22, 207 - bate[1] + caf[4] * 2],
      });
      cadeira(t);
      /* as pernas somem atrás da toalha */
      for (let y = FRENTE; y < H; y++) for (let x = 158; x < 200; x++) t.d[y * W + x] = mesa.d[y * W + x];
      if (!comMug) caneca(t, 170, 217, 0);
    },
  };
  return cena;
})();
