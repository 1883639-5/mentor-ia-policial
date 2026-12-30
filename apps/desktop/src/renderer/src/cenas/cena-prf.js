/* Cena 4: bloqueio da Polícia Rodoviária Federal na rodovia, à noite. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, F5, mancha, noite, tema, ceuDia, copo, vapor, mesinha, sombraNoChao, gole, falando, respira } = PX;

  /* A estrada foge para (PX, HOR); na escala 1 (linha PE) uma pessoa tem 92 pontos. */
  const FUGA = 190;
  const HOR = 128;
  const PE = 246;
  const chaoY = (s) => HOR + (PE - HOR) * s;
  const FAIXA = -106; /* centro da pista que vem */
  const OPOSTA = -292; /* centro da pista que vai */

  const NOITE = noite(0.5, 0.42, 0.43, 0.48);
  const LONGE = noite(0.35, 0.26, 0.28, 0.34);

  const AZUL = ['#070a11', '#0d121e', '#141b2b', '#1d273c', '#303d57'];
  const COLETE = ['#05070b', '#0a0e16', '#101621', '#18202e', '#28334a'];
  const CAQUI = ['#2b251b', '#453c2c', '#645840', '#837556', '#9e8f6d'];
  const COIOTE = ['#1b1710', '#2f2719', '#4a3d29', '#665438', '#80694a'];
  const PRETO = ['#060709', '#0f1013', '#191b1f', '#272a2f', '#41464c'];
  const PELE = ['#3a281f', '#5a3f30', '#7c5a43', '#9a7557'];
  const PELE2 = ['#22160f', '#37251a', '#4f3727', '#694b36'];
  const AMARELO = '#c9a63c';
  const AMARELO2 = '#94782a';
  const LETRA = '#d8bd4c';
  const CONT = '#040507';
  const JUNTA = '#07080b';

  const misto = (a, b, k) => a + (b - a) * k;
  const suave = (a, b, v) => {
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };

  /* ---------- cenário parado ---------- */
  function copa(t, x, y, r, sem, c) {
    const s = sorteio(sem);
    const b = [[x, y, r]];
    for (let i = 0; i < 12; i++) {
      const a = s() * Math.PI * 2;
      b.push([x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.5, r * (0.28 + s() * 0.26)]);
    }
    b.sort((p, q) => q[1] - p[1]);
    for (const [cx, cy, q] of b)
      t.elipse(cx, cy, q * 1.25, q, (i, j) => {
        if (Math.hypot((i - cx) / (q * 1.25), (j - cy) / q) > 0.8 && ruido(i, j) > 0.5) return 0;
        const v = ((i - cx) / q) * 0.35 - (j - cy) / q + (ruido(i, j) - 0.5) * 0.8;
        return v > 0.65 ? c[4] : v > 0.05 ? c[3] : v > -0.6 ? c[2] : c[1];
      });
  }

  const POSTES = [
    [1.0, -470],
    [0.42, 60],
    [0.3, 60],
    [0.3, -430],
    [0.18, 60],
    [0.18, -430],
    [0.11, 60],
    [0.11, -430],
  ];

  function cenario() {
    const ceu = new Tela(W, H);
    const s = sorteio(31);
    if (tema.dia) ceuDia(ceu, 134, 31);
    else {
    ceu.degrade(0, 132, ['#07090d', '#0a0e14', '#0f141b', '#161d25', '#1f282f', '#2b3234', '#3a3a34']);
    for (let i = 0; i < 52; i++) ceu.px(ruido(i, 80) * W, ruido(i, 81) * 74, ruido(i, 82) > 0.75 ? '#7d8790' : '#39434c');
    for (const [cx, cy, l] of [[70, 40, 60], [404, 30, 60], [180, 78, 64], [40, 92, 60], [300, 70, 44]])
      for (let i = 0; i < 6; i++) {
        const y = cy + (i - 3) * 2;
        ceu.elipse(cx + (s() - 0.5) * l, y, l * (0.2 + s() * 0.3), 2.2, (a, b) => (b < y ? '#1b242c' : '#131a21'));
      }
    }

    /* serra e mata ao fundo */
    const f = new Tela(W, H);
    for (let x = 0; x < W; x++) {
      const y1 = 112 - 9 * Math.sin(x * 0.012 + 1) - 4 * Math.sin(x * 0.031) - ruido(x >> 2, 3) * 1.5;
      for (let y = Math.floor(y1); y < 134; y++) f.px(x, y, y < y1 + 2 ? '#77857c' : '#5d6d66');
    }
    for (let i = 0; i < 44; i++) copa(f, i * 11.5 + s() * 6, 127 - s() * 4, 5 + s() * 5, 400 + i, ['#28301f', '#33402a', '#42532f', '#566a3a', '#6d8048']);
    f.graduar(LONGE);
    ceu.colar(f, 0, 0);

    const t = new Tela(W, H);
    /* torre de comunicação do posto */
    for (const d of [-1, 1]) t.linha(446 + d * 5, 132, 446 + d, 58, '#8d7f78');
    for (let i = 0; i < 9; i++) {
      const y = 130 - i * 8;
      const l = 5 - i * 0.45;
      t.linha(446 - l, y, 446 + l, y - 8, i % 2 ? '#a4584a' : '#b9b5ac');
      t.linha(446 + l, y, 446 - l, y - 8, i % 2 ? '#a4584a' : '#b9b5ac');
    }
    t.linha(446, 58, 446, 48, '#8d7f78');

    /* chão: mato dos lados, asfalto e as faixas, em perspectiva */
    for (let y = HOR; y < H; y++) {
      const e = (y - HOR + 0.5) / (PE - HOR);
      for (let x = 0; x < W; x++) {
        const u = (x - FUGA) / e;
        const z = 1 / e;
        const n = ruido(Math.floor(u / 2.5), Math.floor(z * 60));
        const g = ruido(x >> 1, y);
        let c = g > 0.8 ? '#8a8451' : g < 0.2 ? '#4a4d2e' : '#686839';
        const patio = u > 0 && y > 158 - Math.max(0, (x - 330) * 0.06);
        if ((u > -412 && u < 26) || patio) {
          const m = mancha(u * 0.02, z * 5);
          c = n > 0.92 ? '#6d6e70' : n < 0.08 ? '#46484c' : '#56585b';
          if (m > 0.72) c = n > 0.85 ? '#525458' : '#494b50';
          if (patio && u > 26) c = n > 0.88 ? '#7f7c74' : n < 0.12 ? '#595650' : '#6b6862';
        }
        /* bordas brancas e faixa dupla amarela do eixo */
        if (u > -4 && u < 2) c = n > 0.08 ? '#c9c8be' : '#8c8b84';
        if (u > -404 && u < -398) c = '#c9c8be';
        if ((u > -204 && u < -200) || (u > -196 && u < -192)) c = n > 0.08 ? '#c49b34' : '#8c7430';
        /* trincas remendadas com piche */
        if (u > -190 && u < -10 && Math.abs(((z * 3.1 + Math.sin(u * 0.05) * 0.12) % 1) - 0.5) < 0.012) c = '#33353a';
        t.px(x, y, c);
      }
    }
    /* capim alto na beira esquerda */
    for (let x = 0; x < 120; x++) {
      const e = (FUGA - x) / 414;
      const y = chaoY(e);
      if (y < H && ruido(x, 71) > 0.3) for (let k = 0; k < 3 + ruido(x, 72) * 10 * e; k++) t.px(x + (k > 4 ? 1 : 0), y - k, k > 5 ? '#a09a5e' : '#5b6034');
    }
    /* mureta caiada entre o pátio e o mato */
    for (let i = 0; i < 26; i++) {
      const x = 316 + i * 6.6;
      const y = 157 - (x - 330) * 0.06;
      t.ret(x, y - 3, 5, 4, '#c9c8be');
      t.ret(x, y + 1, 5, 1, '#7d7c75');
    }

    /* posto da PRF: paredes amarelas, testeira azul com o nome */
    const bx = 312;
    t.ret(bx + 8, 100, W - bx, 46, '#c79f2c');
    for (let y = 100; y < 146; y++) for (let x = bx + 8; x < W; x++) if (mancha(x * 0.08, y * 0.1) < 0.28) t.px(x, y, '#b28d25');
    t.ret(bx + 8, 134, W - bx, 13, '#2c3f7c');
    t.ret(bx, 84, W - bx, 16, '#24387a');
    t.ret(bx, 84, W - bx, 1, '#5a6ea8');
    t.ret(bx, 99, W - bx, 1, '#101a3c');
    t.ret(bx - 3, 82, W - bx + 3, 2, '#9b9a94');
    for (const x of [bx + 2, bx + 60]) t.ret(x, 100, 4, 48, '#24387a'), t.ret(x + 3, 100, 1, 48, '#5a6ea8');
    for (const [x, w] of [[bx + 18, 34], [bx + 72, 26], [bx + 122, 40]]) {
      t.ret(x - 1, 107, w + 2, 21, '#5d5638');
      t.ret(x, 108, w, 19, tema.dia ? '#4a5a66' : '#d9c48c');
      t.ret(x, 108, w, 6, tema.dia ? '#6b7d8a' : '#efdda8');
      for (let k = 9; k < w; k += 9) t.ret(x + k, 108, 1, 19, '#5d5638');
    }
    t.ret(bx + 104, 106, 14, 41, '#39424a');
    t.ret(bx + 106, 108, 10, 38, '#c9b57e');

    /* árvore grande à esquerda */
    t.linha(18, 176, 24, 118, '#4a3a2a', 5);
    t.linha(22, 140, 44, 112, '#4a3a2a', 3);
    copa(t, 18, 98, 27, 611, ['#1a2114', '#26331d', '#374727', '#4d6236', '#677d48']);
    copa(t, 48, 108, 16, 612, ['#1a2114', '#26331d', '#374727', '#4d6236', '#677d48']);

    /* placa de obra/atenção na beira da pista */
    t.linha(244, 157, 244, 146, '#8d8b84');
    t.linha(256, 157, 256, 146, '#8d8b84');
    t.ret(241, 126, 19, 21, '#191a1c');
    t.poli([[250.5, 128], [258, 136], [250.5, 144], [243, 136]], '#d29a2a');
    t.ret(250, 132, 1, 5, '#191a1c');
    t.px(250, 139, '#191a1c');

    t.graduar(NOITE);
    t.acender(404, 112, 110, 40, 1.15, [1, 0.94, 0.7]);
    t.acender(404, 170, 130, 40, 0.6, [1, 0.95, 0.76]);
    t.acender(230, 236, 230, 56, 0.75, [1, 0.96, 0.82]);
    for (const [e, u] of POSTES) t.acender(FUGA + u * e, chaoY(e), 150 * e + 8, 26 * e + 5, 0.8, [1, 0.94, 0.76]);
    const nome = 'POLÍCIA RODOVIÁRIA FEDERAL';
    t.texto(nome, 398 - t.largura(nome, F5) / 2, 89, '#cfcdc2', F5);
    ceu.colar(t, 0, 0);

    /* postes de braço duplo */
    for (const [e, u] of [...POSTES].reverse()) {
      const x = FUGA + u * e;
      const y = chaoY(e);
      const h = 240 * e;
      if (x < -20) continue;
      const topo = Math.max(60, y - h);
      ceu.linha(x, y, x, topo, '#20252a', e > 0.4 ? 3 : 1);
      if (e > 0.4) ceu.linha(x + 1, y, x + 1, topo, '#3d444a');
      const b = Math.max(3, 40 * e);
      for (const d of [-1, 1]) {
        ceu.linha(x, topo + b * 0.3, x + d * b, topo, '#2b3136');
        ceu.ret(x + d * b - 1, topo, Math.max(1, 7 * e), Math.max(1, 2.4 * e), '#f1e9c8');
        ceu.halo(x + d * b, topo + 1, 6 + 24 * e, 4 + 16 * e, '#d8cfa6', 0.55);
      }
    }
    ceu.halo(446, 48, 5, 5, '#b03a2c', 0.9);
    ceu.px(446, 48, '#e0604c');
    return ceu;
  }

  /* ---------- sinalização ---------- */
  function cone(t, x, y, e) {
    const h = 38 * e;
    const w = 10 * e;
    if (e < 0.16) return t.ret(x, y - h, 1, Math.max(2, h), '#a4532a');
    const faz = (b) => {
      b.ret(x - w, y - Math.max(1, 3 * e), w * 2, Math.max(1, 3 * e), '#6d3216');
      b.poli([[x - w * 0.72, y - 2 * e], [x - w * 0.16, y - h], [x + w * 0.16, y - h], [x + w * 0.72, y - 2 * e]], (i, j) => {
        const v = (y - j) / h;
        const claro = i > x + w * 0.05;
        return (v > 0.32 && v < 0.5) || (v > 0.62 && v < 0.78) ? (claro ? '#c9c8be' : '#96958e') : claro ? '#c45a26' : '#8a3c1a';
      });
    };
    if (e > 0.4) peca(t, CONT, faz);
    else faz(t);
  }
  function barril(t, x, y, e) {
    const h = 54 * e;
    const w = 13 * e;
    if (e < 0.16) return t.ret(x, y - h, 2, h, '#a4532a');
    const faz = (b) => {
      b.ret(x - w * 1.35, y - 8 * e, w * 2.7, 8 * e, '#7d3717');
      b.poli([[x - w, y - 8 * e], [x - w * 0.8, y - h], [x + w * 0.8, y - h], [x + w, y - 8 * e]], (i, j) => {
        const v = (y - j) / h;
        const l = (i - x) / w;
        const k = l > 0.35 ? 2 : l > -0.45 ? 1 : 0;
        const br = (v > 0.36 && v < 0.5) || (v > 0.64 && v < 0.78);
        return br ? ['#7f7f7b', '#a9a8a0', '#d0cfc4'][k] : ['#6d2f14', '#9c4520', '#c45a26'][k];
      });
      b.ret(x - w * 0.8, y - h, w * 1.6, Math.max(1, 2 * e), '#d0703a');
    };
    if (e > 0.35) peca(t, CONT, faz);
    else faz(t);
  }

  /* ---------- trânsito, visto de frente ou de trás ---------- */
  const FROTA = [
    { tipo: 'carro', tinta: ['#3d4147', '#5a5f66', '#7b8188'] },
    { tipo: 'caminhao', tinta: ['#1d2d47', '#2b4166', '#3f5a86'] },
    { tipo: 'picape', tinta: ['#55585c', '#7d8083', '#a5a69f'] },
    { tipo: 'carro', tinta: ['#33100f', '#56201c', '#7c302a'] },
    { tipo: 'picape', tinta: ['#1f2a22', '#33443a', '#4e6355'] },
    { tipo: 'carro', tinta: ['#5d605f', '#878a87', '#b0b1aa'] },
  ];

  /**
   * Veículo em perspectiva: `U` é a posição na pista e `z` a distância da face mais próxima.
   * A câmera fica à direita dele, então aparecem a frente, o capô, o teto e o lado do motorista.
   */
  function veiculo(t, U, z, v, costas) {
    const q = (u, a, d) => {
      const e = 1 / (z + d);
      return [FUGA + (U + u) * e, chaoY(e) - a * e];
    };
    const e = 1 / z;
    const [esc, med, cla] = v.tinta;
    const grande = v.tipo === 'caminhao';
    const alto = v.tipo === 'picape' ? 8 : 0;
    const face = (b, l, k) => b.poli(l.map((p) => q(...p)), k);
    const chapa = (b, u, a, w, h, k) => face(b, [[u, a, 0], [u + w, a, 0], [u + w, a - h, 0], [u, a - h, 0]], k);
    const roda = (b, u, d, r) => {
      const l = [];
      for (let i = 0; i < 10; i++) l.push([u, r + Math.sin((i / 5) * Math.PI) * r, d + Math.cos((i / 5) * Math.PI) * r * 0.0028]);
      face(b, l, '#0b0c0e');
      if (e > 0.4) face(b, l.map(([a1, a2, a3]) => [a1, r + (a2 - r) * 0.55, d + (a3 - d) * 0.55]), '#5b6065');
    };
    const vidro = ['#0f151b', '#18212a', '#2a3641'];
    if (e < (tema.dia ? 0.055 : 0.13)) {
      const [x0, y0] = q(-44, grande ? 180 : 66 + alto, 0);
      const [x1, y1] = q(44, 6, 0);
      t.ret(x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0), tema.dia ? med : '#0d1014');
    } else {
      const faz = (b) => {
        if (grande) {
          /* baú e cabine */
          face(b, [[65, 206, 0.34], [65, 206, 1.4], [65, 34, 1.4], [65, 34, 0.34]], '#5a5c5d');
          for (const d of [0.6, 0.86, 1.12]) face(b, [[65, 204, d], [65, 204, d + 0.012], [65, 36, d + 0.012], [65, 36, d]], '#47494a');
          for (const d of [1.0, 1.2]) roda(b, 65, d, 25);
          face(b, [[-65, 206, 0.34], [65, 206, 0.34], [65, 34, 0.34], [-65, 34, 0.34]], '#717374');
          face(b, [[64, 150, 0.02], [64, 150, 0.3], [64, 24, 0.3], [64, 24, 0]], esc);
          face(b, [[64, 138, 0.04], [64, 138, 0.2], [64, 94, 0.2], [64, 94, 0.02]], vidro[1]);
          roda(b, 64, 0.13, 25);
          for (const u of [-60, 38]) chapa(b, u, 26, 22, 26, '#0b0c0e');
          face(b, [[-62, 150, 0], [62, 150, 0], [64, 22, 0], [-64, 22, 0]], med);
          face(b, [[-62, 150, 0], [62, 150, 0], [62, 145, 0], [-62, 145, 0]], cla);
          face(b, [[-56, 138, 0], [56, 138, 0], [58, 92, 0], [-58, 92, 0]], vidro[1]);
          face(b, [[4, 138, 0], [30, 138, 0], [14, 92, 0], [-12, 92, 0]], vidro[2]);
          chapa(b, -34, 82, 68, 34, '#15181c');
          for (let k = 0; k < 4; k++) chapa(b, -32, 78 - k * 8, 64, 2.4, '#4a4f54');
          chapa(b, -64, 34, 128, 14, '#25282c');
          chapa(b, -14, 31, 28, 8, '#a9a8a0');
          for (const u of [-74, 66]) chapa(b, u, 128, 8, 30, '#121417');
          return;
        }
        const w = 46;
        const f = 38 + alto; /* altura da frente */
        const c = 46 + alto; /* linha da cintura */
        const h = 73 + alto; /* teto */
        const [c0, c1, c2, c3, fim] = costas ? [0.07, 0.15, 0.36, 0.45, 0.62] : alto ? [0.17, 0.25, 0.4, 0.44, 0.74] : [0.17, 0.27, 0.48, 0.58, 0.62];
        /* lado do motorista: lataria, vincos, rodas e vidros */
        face(b, [[w, 13, 0.01], [w, f, 0.01], [w - 1, c, c0], [w - 1, c, fim - 0.02], [w, f, fim], [w, 13, fim]], esc);
        face(b, [[w, f - 6, 0.01], [w, f - 4, 0.01], [w, f - 2, fim], [w, f - 5, fim]], med);
        for (const d of [c0 + 0.02, (c0 + c3) / 2 + 0.02, c3 - 0.02]) face(b, [[w, c - 2, d], [w, c - 2, d + 0.006], [w, 16, d + 0.006], [w, 16, d]], '#0c0d0f');
        for (const d of [0.11, fim - 0.12]) roda(b, w, d, 16);
        face(b, [[w - 4, c, c0], [w - 13, h, c1], [w - 13, h, c2], [w - 4, c, c3]], esc);
        face(b, [[w - 5, c + 2, c0 + 0.045], [w - 12, h - 4, c1 + 0.02], [w - 12, h - 4, c2 - 0.02], [w - 5, c + 2, c3 - 0.04]], vidro[1]);
        face(b, [[w - 5, c + 2, 0.36], [w - 12, h - 4, 0.36], [w - 12, h - 4, 0.375], [w - 5, c + 2, 0.375]], esc);
        /* teto, para-brisa e capô */
        face(b, [[13 - w, h, c1], [w - 13, h, c1], [w - 13, h, c2], [13 - w, h, c2]], cla);
        face(b, [[6 - w, c, c0], [w - 6, c, c0], [w - 13, h, c1], [13 - w, h, c1]], esc);
        face(b, [[9 - w, c + 1, c0], [w - 9, c + 1, c0], [w - 16, h - 3, c1], [16 - w, h - 3, c1]], vidro[1]);
        if (!costas) {
          /* motorista: do lado esquerdo do carro, à direita de quem vê de frente */
          face(b, [[12, c + 1, c0], [27, c + 1, c0], [24, c + 12, c0 + 0.06], [14, c + 12, c0 + 0.06]], '#39424b');
          face(b, [[16, c + 11, c0 + 0.06], [23, c + 11, c0 + 0.06], [22, c + 20, c0 + 0.07], [16, c + 20, c0 + 0.07]], '#3f2d22');
        }
        face(b, [[-22, c + 1, c0], [-10, c + 1, c0], [2, h - 3, c1], [-9, h - 3, c1]], vidro[2]);
        face(b, [[2 - w, f, 0.01], [w - 2, f, 0.01], [w - 5, c, c0], [5 - w, c, c0]], cla);
        face(b, [[-1, f, 0.01], [1, f, 0.01], [1, c, c0], [-1, c, c0]], med);
        /* frente */
        for (const u of [-44, 31]) chapa(b, u, 16, 13, 16, '#0b0c0e');
        face(b, [[1 - w, 11, 0], [-w, f - 5, 0], [4 - w, f + 1, 0], [w - 4, f + 1, 0], [w, f - 5, 0], [w - 1, 11, 0]], med);
        if (!costas) {
          chapa(b, -24, f - 3, 48, alto ? 14 : 8, '#0e1114');
          chapa(b, -24, f - (alto ? 9 : 6), 48, 1.8, '#8d8f8e');
        }
        chapa(b, -43, 20, 86, 8, '#1d2024');
        chapa(b, -13, costas ? 34 : 21, 26, 8, '#a9a8a0');
        /* retrovisores */
        const m = q(w + 3, c + 7, c0 + 0.03);
        const n = q(-w - 3, c + 7, c0 + 0.03);
        for (const [x, y] of [m, n]) b.ret(x - 3 * e, y - 3 * e, Math.max(1, Math.round(6 * e)), Math.max(1, Math.round(6 * e)), esc);
      };
      if (e > 0.28) peca(t, CONT, faz);
      else faz(t);
    }
    /* luzes */
    const a = grande ? 46 : alto ? 40 : 32;
    const u = grande ? 48 : 36;
    for (const d of [-1, 1]) {
      const [lx, ly] = q(u * d, a, 0);
      if (costas) {
        t.elipse(lx, ly, Math.max(1, 6 * e), Math.max(1, 3.4 * e), '#a5322a');
        t.halo(lx, ly, 4 + 13 * e, 3 + 9 * e, '#a02c24', 0.7);
      } else {
        if (e < 1.6) t.halo(lx, ly, 7 + 40 * e, 5 + 28 * e, '#e6dcb4', 0.75);
        t.elipse(lx, ly, Math.max(1.1, 7 * e), Math.max(1, 4.2 * e), tema.dia ? '#b4b9b8' : '#fbf5dc');
        if (tema.dia && e > 0.3) t.elipse(lx, ly, 3.4 * e, 2.2 * e, '#e9e9df');
      }
    }
  }
  /** Clarão dos faróis no asfalto, à frente do carro. */
  function clarao(t, U, z) {
    const e = 1 / z;
    t.acender(FUGA + (U + 8) * e, chaoY(e) + 26 * e, Math.min(170, 100 * e + 8), 34 * e + 3, 1.15, [1, 0.95, 0.78]);
  }

  /* ---------- a viatura, de lado, com a frente para a pista ---------- */
  const VX = 292;
  const VY = 248;
  function viatura(t) {
    const x = VX;
    const y = VY;
    const P = (l) => l.map(([a, b]) => [x + a, y - b]);
    for (let j = -6; j <= 6; j++)
      for (let i = x - 8; i < W; i++) {
        const d = Math.hypot(Math.min(0, i - x - 40) / 48, j / 6.5);
        if (d < 1) t.brilho(i, y + j - 1, '#030406', (1 - d) * 1.6);
      }
    peca(t, CONT, (b) => {
      /* cabine e vidros */
      b.poli(P([[78, 62], [122, 93], [134, 98], [260, 99], [260, 62]]), (i, j) => (j < y - 95 ? AZUL[4] : AZUL[2]));
      b.poli(P([[92, 65], [126, 91], [153, 92], [153, 65]]), '#141b22');
      b.poli(P([[158, 65], [158, 92], [212, 92], [212, 65]]), '#0f141a');
      b.poli(P([[118, 66], [139, 90], [146, 90], [126, 66]]), '#25303a');
      b.poli(P([[172, 66], [190, 90], [194, 90], [177, 66]]), '#1e2830');
      /* volante e banco */
      b.linha(x + 116, y - 66, x + 121, y - 74, '#05070a', 2);
      b.poli(P([[136, 65], [139, 81], [147, 82], [149, 65]]), '#090c11');
      /* carroceria */
      b.poli(P([[2, 20], [0, 34], [2, 52], [8, 58], [40, 65], [80, 68], [260, 68], [260, 16], [6, 16]]), (i, j) => {
        const a = y - j;
        const u = i - x;
        const cap = u < 80 ? 58 + (u - 8) * 0.12 : 66;
        if (a > cap - 1) return AZUL[4];
        if (a > 48) return AZUL[3];
        if (a > 30) return AZUL[2];
        return AZUL[1];
      });
      /* faixa amarela com filete branco, subindo do farol para as portas */
      b.poli(P([[20, 49], [50, 57], [90, 61], [260, 63], [260, 51], [90, 49], [50, 46], [16, 42]]), (i, j) => (j > y - 50 ? AMARELO2 : AMARELO));
      b.poli(P([[12, 39], [50, 43.6], [90, 46.6], [260, 48.4], [260, 46.4], [90, 44.6], [50, 41.6], [10, 37]]), '#b9b9b2');
      b.linha(x + 90, y - 22, x + 200, y - 22, '#8a8b86');
      /* para-choque, farol e grade */
      b.poli(P([[1, 32], [0, 18], [8, 12], [28, 12], [26, 30]]), PRETO[2]);
      b.linha(x + 2, y - 31, x + 25, y - 30, PRETO[4]);
      b.poli(P([[2, 51], [7, 56], [26, 53], [18, 46], [4, 45]]), '#5b666e');
      b.poli(P([[3, 50], [8, 54], [17, 52], [12, 47]]), '#c8cdc6');
      b.ret(x + 4, y - 26, 6, 4, '#8f8a72');
      /* vincos das portas */
      for (const u of [90, 156, 214]) b.linha(x + u, y - 65, x + u, y - 20, AZUL[0]), b.linha(x + u + 1, y - 45, x + u + 1, y - 22, AZUL[3]);
      for (const u of [142, 200]) b.ret(x + u, y - 58, 10, 3, AZUL[1]), b.ret(x + u, y - 58, 10, 1, AZUL[4]);
      b.linha(x + 90, y - 20, x + 260, y - 20, AZUL[0]);
      b.ret(x + 86, y - 17, 100, 4, PRETO[2]);
      b.ret(x + 86, y - 17, 100, 1, PRETO[4]);
      /* retrovisor */
      b.poli(P([[88, 72], [98, 73], [99, 64], [90, 63]]), PRETO[2]);
      b.linha(x + 89, y - 72, x + 97, y - 73, PRETO[4]);
      /* rack do teto */
      b.linha(x + 134, y - 101, x + 260, y - 102, PRETO[3], 2);
    });
    /* rodas */
    for (const u of [51, 199]) {
      t.elipse(x + u, y - 21, 26, 25, (i, j) => (j < y - 14 ? '#050608' : 0));
      peca(t, CONT, (b) => {
        b.elipse(x + u, y - 19, 20, 20, (i, j) => (Math.hypot(i - x - u, j - y + 19) > 18 ? '#1b1d20' : '#0c0d0f'));
        b.elipse(x + u, y - 19, 13.4, 13.4, '#202428');
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + 0.3;
          b.linha(x + u, y - 19, x + u + Math.cos(a) * 12, y - 19 + Math.sin(a) * 12, Math.sin(a) < 0 ? '#777d82' : '#4d5358', 3);
        }
        b.elipse(x + u, y - 19, 3, 3, '#33383c');
        b.px(x + u, y - 19, '#9a9c98');
      });
    }
    /* escudo da PRF na porta */
    const ex = x + 122;
    const ey = y - 33;
    t.poli([[ex - 9, ey - 9], [ex - 4, ey - 9], [ex, ey - 11], [ex + 4, ey - 9], [ex + 9, ey - 9], [ex + 8, ey + 3], [ex + 5, ey + 7], [ex, ey + 10], [ex - 5, ey + 7], [ex - 8, ey + 3]], (i) => (i > ex + 3 ? '#d8b645' : AMARELO));
    t.ret(ex - 7, ey - 7, 14, 2, '#1a1a17');
    t.ret(ex - 6, ey + 3, 12, 2, '#1a1a17');
    t.elipse(ex, ey - 1, 3.6, 3.4, '#2c6a45');
    t.elipse(ex, ey - 1, 1.6, 1.6, '#2b4785');
    /* bandeira no para-lama e letras na porta de trás */
    t.ret(x + 76, y - 39, 12, 8, '#26754a');
    t.poli([[x + 77, y - 35], [x + 82, y - 38.4], [x + 87, y - 35], [x + 82, y - 31.6]], '#c9a63c');
    t.ret(x + 81, y - 36, 2, 2, '#27438a');
    t.texto('PRF', x + 166, y - 39, LETRA, F5);
  }
  /** Giroflex: vermelho e azul se revezam devagar. */
  function giroflex(t, tempo) {
    const x = VX + 146;
    const y = VY - 108;
    const f = Math.sin(tempo * Math.PI * 1.5);
    const v = Math.max(0, f);
    const a = Math.max(0, -f);
    peca(t, CONT, (b) => {
      b.ret(x, y, 44, 6, '#17191c');
      b.ret(x + 1, y, 19, 4, v > 0.4 ? '#d63a2e' : '#54191a');
      b.ret(x + 24, y, 19, 4, a > 0.4 ? '#3f6fd8' : '#18284f');
      b.ret(x + 3, y, 6, 2, v > 0.4 ? '#f08a78' : '#6d2a28');
      b.ret(x + 34, y, 6, 2, a > 0.4 ? '#93b2f0' : '#27396a');
    });
    t.halo(x + 10, y + 2, 40, 24, '#b8322a', v * 0.55);
    t.halo(x + 34, y + 2, 40, 24, '#3560c8', a * 0.55);
    const tom = v > 0 ? [1.5, 0.25, 0.2] : [0.2, 0.45, 1.6];
    t.acender(VX + 40, VY - 10, 170, 60, Math.max(v, a) * 0.28, tom);
  }

  /* ---------- policiais ---------- */
  function pernas(b, x, y) {
    const Y = (v) => y - v;
    for (const l of [-1, 1])
      peca(b, JUNTA, (p) => {
        p.membro(x + 7 * l, Y(3.6), 3.2, x + 9.5 * l, Y(2.6), 2.8, COIOTE);
        p.membro(x + 7 * l, Y(10), 3.7, x + 7.2 * l, Y(4.4), 3.3, COIOTE);
        p.membro(x + 4.4 * l, Y(47), 6.6, x + 6.2 * l, Y(27), 5.4, CAQUI, 0.5);
        p.membro(x + 6.2 * l, Y(27), 5.4, x + 7 * l, Y(10), 4.3, CAQUI, 0.7);
      });
  }
  /** Braço com dois ângulos, medidos a partir de "para baixo"; `l` é o lado. */
  function braco(b, sx, sy, l, a1, a2, mao) {
    const ex = sx + Math.sin(a1) * 15.5 * l;
    const ey = sy + Math.cos(a1) * 15.5;
    const mx = ex + Math.sin(a2) * 13.5 * l;
    const my = ey + Math.cos(a2) * 13.5;
    peca(b, JUNTA, (p) => {
      p.membro(mx, my, 2.3, mx + Math.sin(a2) * 3.4 * l, my + Math.cos(a2) * 3.4, 2, PELE);
      if (mao) p.linha(mx + Math.sin(a2) * 5 * l, my + Math.cos(a2) * 5, mx + Math.sin(a2) * 7 * l, my + Math.cos(a2) * 7, PELE[2], 2);
    });
    peca(b, JUNTA, (p) => {
      p.membro(sx, sy, 5, ex, ey, 4.1, AZUL, 0.5);
      p.membro(ex, ey, 4.1, mx, my, 3.1, AZUL, 0.6);
    });
    return [mx + Math.sin(a2) * 4 * l, my + Math.cos(a2) * 4];
  }

  /** De costas, olhando a pista; `olhar` 1 vira o rosto para o veículo que passa à esquerda. */
  function vigia(t, x, y, esq, dir, resp, olhar) {
    peca(t, CONT, (b) => {
      const Y = (v) => y - v;
      pernas(b, x, y);
      /* camisa por baixo, cinto e coldre de coxa */
      b.poli([[x - 11, Y(76)], [x + 11, Y(76)], [x + 10, Y(46)], [x - 10, Y(46)]], AZUL[2]);
      peca(b, JUNTA, (p) => {
        p.ret(x - 10, Y(50), 21, 5, COIOTE[2]);
        p.ret(x - 10, Y(50), 21, 1, COIOTE[4]);
        p.ret(x - 9, Y(51), 5, 7, COIOTE[3]);
        p.ret(x - 2, Y(51), 5, 6, PRETO[2]);
      });
      peca(b, JUNTA, (p) => {
        p.ret(x + 9, Y(47), 5, 12, COIOTE[2]);
        p.ret(x + 9, Y(47), 5, 1, COIOTE[4]);
        p.ret(x + 10, Y(51), 3, 5, PRETO[2]);
      });
      b.linha(x + 2, Y(38), x + 10, Y(37), COIOTE[1], 2);
      braco(b, x - 13, Y(74 + resp), -1, esq[0], esq[1], esq[1] > 1.5);
      braco(b, x + 13, Y(74 + resp), 1, dir[0], dir[1], false);
      /* colete com a placa amarela */
      peca(b, JUNTA, (p) => {
        p.poli([[x - 9, Y(80 + resp)], [x + 9, Y(80 + resp)], [x + 11.5, Y(72 + resp)], [x + 12, Y(52)], [x - 12, Y(52)], [x - 11.5, Y(72 + resp)]], (i) => COLETE[i > x + 8 ? 4 : i > x - 7 ? 3 : 2]);
        p.linha(x - 11, Y(63), x + 11, Y(63), COLETE[1]);
        p.linha(x - 11, Y(58), x + 11, Y(58), COLETE[1]);
        p.linha(x, Y(62), x, Y(53), COLETE[2]);
      });
      b.ret(x - 9, Y(77 + resp), 19, 10, COLETE[0]);
      b.texto('PRF', x - 8, Y(75 + resp), LETRA, F5);
      /* cabeça e boné, de costas */
      peca(b, JUNTA, (p) => {
        p.membro(x, Y(82 + resp), 3.4, x, Y(79 + resp), 3.8, PELE);
        p.poli([[x - 5, Y(91 + resp)], [x + 5, Y(91 + resp)], [x + 4.6, Y(83.4 + resp)], [x + 2, Y(81.6 + resp)], [x - 2, Y(81.6 + resp)], [x - 4.6, Y(83.4 + resp)]], (i, j) => (j < Y(83 + resp) ? (ruido(i, j) > 0.8 ? '#241b15' : '#15100d') : PELE[1]));
        /* gola da camisa */
        p.poli([[x - 5, Y(80 + resp)], [x - 4, Y(83 + resp)], [x + 4, Y(83 + resp)], [x + 5, Y(80 + resp)], [x + 5, Y(78 + resp)], [x - 5, Y(78 + resp)]], (i) => AZUL[i > x + 1 ? 3 : 2]);
        p.ret(x - 6, Y(88 + resp), 1, 3, PELE[1]);
        p.ret(x + 5, Y(88 + resp), 1, 3, PELE[2]);
        p.poli([[x - 5.6, Y(88.6 + resp)], [x - 5.6, Y(92 + resp)], [x - 3.4, Y(95.4 + resp)], [x + 3.4, Y(95.4 + resp)], [x + 5.8, Y(92 + resp)], [x + 5.8, Y(88.6 + resp)]], (i, j) => AZUL[j < Y(94 + resp) ? 4 : i > x + 2 ? 3 : 2]);
        p.ret(x - 2, Y(89.6 + resp), 5, 1, '#15100d');
        p.linha(x - 3 + olhar * 2, Y(92 + resp), x + 3, Y(92 + resp), '#8f938f');
        if (olhar) {
          /* rosto de três quartos: maçã do rosto, nariz e a aba do boné */
          p.poli([[x - 6, Y(88.6 + resp)], [x - 2, Y(88.6 + resp)], [x - 2, Y(83 + resp)], [x - 5, Y(82.4 + resp)], [x - 7, Y(85.6 + resp)]], (i) => PELE[i < x - 4 ? 2 : 1]);
          p.poli([[x - 10, Y(88.4 + resp)], [x - 5, Y(91 + resp)], [x - 1, Y(90 + resp)], [x - 2, Y(88 + resp)]], AZUL[1]);
          p.ret(x - 5, Y(87 + resp), 1, 1, '#0b0a09');
        }
      });
    });
  }

  /* ---------- o mesmo policial, de perfil ---------- */
  const COXA = 23;
  const CANELA = 21;
  function joelho(hx, hy, ax, ay) {
    const d = Math.min(COXA + CANELA - 0.05, Math.hypot(ax - hx, ay - hy));
    const a = Math.acos((COXA * COXA + d * d - CANELA * CANELA) / (2 * COXA * d));
    const th = Math.atan2(ay - hy, ax - hx) - a;
    return [hx + COXA * Math.cos(th), hy + COXA * Math.sin(th)];
  }
  const PASSADA = 50;
  function pe(f) {
    const m = PASSADA / 4;
    if (f < 0.5) return { x: m - PASSADA * f, h: 4.6 + Math.max(0, (f - 0.38) / 0.12) * 3 };
    const s = (f - 0.5) * 2;
    return { x: misto(-m, m, s * s * (3 - 2 * s)), h: 4.6 + 3 * (1 - s) ** 2 + 5 * Math.sin(Math.PI * s) };
  }
  const lateral = new Tela(110, 112);
  /** Leva a mão até (mx, my), com o cotovelo para baixo, e desenha o copo nela. */
  function segurar(b, sx, sy, mx, my, br) {
    const A = 15.5;
    const B = 17.5;
    const d = Math.min(A + B - 0.1, Math.hypot(mx - sx, my - sy));
    const th = Math.atan2(my - sy, mx - sx) + Math.acos((A * A + d * d - B * B) / (2 * A * d));
    const ex = sx + A * Math.cos(th);
    const ey = sy + A * Math.sin(th);
    peca(b, JUNTA, (k) => copo(k, mx + 1, my - 2));
    return br(sx, [Math.atan2(ex - sx, ey - sy), Math.atan2(mx - ex, my - ey)], false);
  }
  /** `f` é a fase do passo (nulo, parado); `perto` e `longe` são os ângulos dos braços; `lado` 1 olha para a direita. */
  function perfil(t, x0, y0, lado, f, perto, longe, doc, baixa, radio, cafe) {
    const x = 50;
    const y = 106;
    lateral.limpar();
    peca(lateral, CONT, (b) => {
      const sobe = f === null ? 0 : Math.round(-Math.cos(f * Math.PI * 4));
      const hy = y - 48 - sobe;
      const Y = (v) => hy + 48 - v;
      const perna = (fase, px, r, br) => {
        const p = f === null ? { x: px, h: 4.6 } : pe(fase);
        const ax = x + p.x;
        const ay = y - p.h;
        const [jx, jy] = joelho(x, hy, ax, ay);
        peca(b, JUNTA, (k) => {
          k.membro(ax - 2, ay + 2.4, 2.3, ax + 6, ay + 2.8, 1.9, br);
          k.membro(ax + (jx - ax) * 0.25, ay + (jy - ay) * 0.25, 3.8, ax, ay, 3.2, br);
        });
        peca(b, JUNTA, (k) => {
          k.membro(x, hy, 7.2, jx, jy, 5.4, r, 0.5);
          k.membro(jx, jy, 5.4, ax + (jx - ax) * 0.24, ay + (jy - ay) * 0.24, 4.3, r, 0.6);
        });
      };
      const br = (sx, a, escuro) => {
        const sy = Y(74);
        const ex = sx + Math.sin(a[0]) * 15.5;
        const ey = sy + Math.cos(a[0]) * 15.5;
        const mx = ex + Math.sin(a[1]) * 13.5;
        const my = ey + Math.cos(a[1]) * 13.5;
        const r = escuro ? COLETE : AZUL;
        peca(b, JUNTA, (k) => k.membro(mx, my, 2.3, mx + Math.sin(a[1]) * 3.4, my + Math.cos(a[1]) * 3.4, 2, PELE));
        peca(b, JUNTA, (k) => {
          k.membro(sx, sy, 5, ex, ey, 4.1, r, 0.5);
          k.membro(ex, ey, 4.1, mx, my, 3.1, r, 0.6);
          if (!escuro) k.ret(misto(sx, ex, 0.45) - 2, misto(sy, ey, 0.45) - 1, 5, 2, LETRA);
        });
        return [mx + Math.sin(a[1]) * 4, my + Math.cos(a[1]) * 4];
      };
      const longeMao = br(x + 1, longe, true);
      perna(((f || 0) + 0.5) % 1, 4, CAQUI.map((c, i) => CAQUI[Math.max(0, i - 1)]), COIOTE.map((c, i) => COIOTE[Math.max(0, i - 1)]));
      perna(f || 0, -3, CAQUI, COIOTE);
      /* coldre de coxa e cinto */
      peca(b, JUNTA, (k) => {
        k.ret(x - 4, Y(45), 6, 12, COIOTE[2]);
        k.ret(x - 3, Y(50), 4, 6, PRETO[2]);
      });
      b.poli([[x - 7, Y(76)], [x + 7, Y(76)], [x + 7, Y(47)], [x - 7, Y(47)]], AZUL[2]);
      peca(b, JUNTA, (k) => {
        k.ret(x - 8, Y(51), 16, 5, COIOTE[2]);
        k.ret(x - 8, Y(51), 16, 1, COIOTE[4]);
      });
      peca(b, JUNTA, (k) => {
        k.poli([[x - 5, Y(80)], [x + 3, Y(80)], [x + 8, Y(74)], [x + 9.6, Y(64)], [x + 8.6, Y(52)], [x - 8, Y(52)], [x - 9.6, Y(64)], [x - 8, Y(76)]], (i) => COLETE[i > x + 6 ? 4 : i > x - 5 ? 3 : 2]);
        k.ret(x + 5, Y(63), 6, 8, COLETE[2]);
        k.ret(x + 5, Y(63), 6, 1, COLETE[4]);
      });
      /* cabeça e boné */
      const h = x + 1 + (baixa ? 1 : 0);
      const j = Y(87) + (baixa ? 1 : 0);
      peca(b, JUNTA, (k) => {
        k.membro(x, Y(83), 3.4, x - 0.5, Y(79), 3.8, PELE);
        k.poli([[h - 5, j - 4], [h + 4.6, j - 4], [h + 5, j - 1], [h + 6.6, j + 1.4], [h + 5, j + 2.4], [h + 4.6, j + 5], [h + 2.6, j + 6.4], [h - 1, j + 5.4], [h - 4.4, j + 2]], (i) => PELE[i > h + 3 ? 3 : i > h - 1 ? 2 : 1]);
        k.poli([[h - 5.4, j - 3], [h - 1, j - 3], [h - 2, j + 1], [h - 4, j + 3]], '#17110d');
        k.ret(h - 2, j - 1, 2, 3, PELE[1]);
        k.ret(h + 3, j - 1, 2, 1, '#0b0a09');
        k.poli([[h - 5.8, j - 2], [h - 5.6, j - 5], [h - 3, j - 8.4], [h + 3, j - 8.4], [h + 5.6, j - 5], [h + 5.4, j - 2.6]], (i, q) => AZUL[q < j - 6 ? 4 : i > h + 2 ? 3 : 2]);
        k.poli([[h + 3, j - 4], [h + 11, j - 2.4], [h + 10, j - 1.4], [h + 3, j - 2.4]], AZUL[1]);
        k.ret(h + 2, j - 6, 3, 2, LETRA);
      });
      if (cafe && cafe.fala) b.ret(h + 3, j + 4, 2, 2, PELE[0]);
      const mao = cafe ? segurar(b, x - 1, Y(74), x + misto(12, 9.6, cafe.gole), Y(misto(63, 79, cafe.gole)), br) : br(x - 1, perto, false);
      if (doc) {
        const [dx, dy] = doc === 3 ? longeMao : doc === 2 ? [(mao[0] + longeMao[0]) / 2 + 1, Math.min(mao[1], longeMao[1])] : mao;
        b.ret(dx - 1, dy - 4, 6, 4, '#c9c8be');
        b.ret(dx, dy - 3, 2, 2, '#6f8a78');
      }
      if (radio) {
        /* microfone do rádio, com o fio até o colete */
        b.linha(mao[0] - 1, mao[1] + 1, x + 6, Y(66), '#0b0c0e');
        b.ret(mao[0] - 1, mao[1] - 4, 4, 6, PRETO[1]);
        b.ret(mao[0], mao[1] - 3, 2, 2, PRETO[4]);
      }
    });
    /* cola direto ou espelhado */
    for (let j = lateral.y0; j <= lateral.y1; j++)
      for (let i = lateral.x0; i <= lateral.x1; i++) {
        const c = lateral.ler(i, j);
        if (c) t.px(Math.round(x0) + (i - x) * lado, y0 + j - y, c);
      }
  }

  /** De frente, com o fuzil cruzado no peito. */
  function escolta(t, x, y, resp, olhar, pisca) {
    peca(t, CONT, (b) => {
      const Y = (v) => y - v;
      const r = resp;
      pernas(b, x, y);
      b.poli([[x - 11, Y(76)], [x + 11, Y(76)], [x + 10, Y(46)], [x - 10, Y(46)]], AZUL[2]);
      peca(b, JUNTA, (p) => {
        p.ret(x - 10, Y(50), 21, 5, COIOTE[2]);
        p.ret(x - 10, Y(50), 21, 1, COIOTE[4]);
        p.ret(x - 2, Y(50), 4, 4, COIOTE[1]);
      });
      peca(b, JUNTA, (p) => {
        p.ret(x - 14, Y(45), 5, 12, COIOTE[2]);
        p.ret(x - 13, Y(50), 3, 6, PRETO[2]);
      });
      b.linha(x - 10, Y(36), x - 1, Y(35), COIOTE[1], 2);
      /* braço esquerdo dele, à direita da tela, estendido até o guarda-mão */
      peca(b, JUNTA, (p) => p.membro(x + 13, Y(74 + r), 5, x + 16, Y(60 + r), 4.2, AZUL, 0.5));
      peca(b, JUNTA, (p) => p.membro(x - 13, Y(74 + r), 5, x - 17, Y(61 + r), 4.2, AZUL, 0.5));
      /* bandeira no braço */
      b.ret(x + 13, Y(71 + r), 4, 3, '#26754a');
      b.px(x + 14, Y(70 + r), AMARELO), b.px(x + 15, Y(70 + r), '#27438a');
      /* colete com bolsos e distintivo */
      peca(b, JUNTA, (p) => {
        p.poli([[x - 8, Y(80 + r)], [x - 3, Y(77 + r)], [x + 3, Y(77 + r)], [x + 8, Y(80 + r)], [x + 11.5, Y(72 + r)], [x + 12, Y(52)], [x - 12, Y(52)], [x - 11.5, Y(72 + r)]], (i) => COLETE[i > x + 8 ? 4 : i > x - 7 ? 3 : 2]);
        for (const u of [-10, -3, 4]) p.ret(x + u, Y(61), 6, 8, COLETE[2]), p.ret(x + u, Y(61), 6, 1, COLETE[4]);
        p.ret(x + 4, Y(73 + r), 4, 4, AMARELO);
        p.px(x + 5, Y(72 + r), '#2c6a45'), p.px(x + 6, Y(72 + r), '#2b4785');
      });
      /* fuzil atravessado: coronha no ombro, cano para baixo */
      const c = Math.cos(0.86);
      const s = Math.sin(0.86);
      const Q = (u, v) => [x - 12 + u * c + v * s, Y(76 + r) + u * s - v * c];
      peca(b, CONT, (p) => {
        const pol = (l, k) => p.poli(l.map(([u, v]) => Q(u, v)), k);
        const lin = (u0, v0, u1, v1, k, g) => p.linha(...Q(u0, v0), ...Q(u1, v1), k, g);
        pol([[0, 2], [0, -5], [3, -5], [9, -1.6], [9, 2]], PRETO[2]);
        lin(9, 0.4, 14, 0.4, PRETO[3], 2);
        pol([[13, 3], [13, -3], [25, -3], [25, 3]], PRETO[2]);
        lin(14, 2.6, 25, 2.6, PRETO[4]);
        pol([[14, -2], [17.4, -2], [15.4, -9], [12, -8]], PRETO[2]);
        pol([[20.4, -2], [24.4, -2], [26.6, -11], [22.6, -12]], PRETO[3]);
        pol([[25, 2.6], [25, -2.4], [38, -2], [38, 2.2]], PRETO[2]);
        lin(25, 2.2, 38, 2, PRETO[4]);
        lin(38, 0.2, 47, 0.2, PRETO[3], 2);
        pol([[18, 7], [18, 3], [24, 3], [24, 7]], PRETO[2]);
        lin(18, 6.4, 24, 6.4, PRETO[4]);
      });
      /* antebraços e mãos sobre o fuzil */
      const m1 = Q(14, -4);
      const m2 = Q(32, -2);
      peca(b, JUNTA, (p) => {
        p.membro(x - 17, Y(61 + r), 4, m1[0] - 3, m1[1] + 1, 3, AZUL, 0.5);
        p.bola(m1[0], m1[1], 2.7, 2.4, PELE2);
      });
      peca(b, JUNTA, (p) => {
        p.membro(x + 16, Y(60 + r), 4, m2[0] + 4, m2[1] - 1, 3, AZUL, 0.5);
        p.bola(m2[0] + 1, m2[1], 2.8, 2.4, PELE2);
      });
      /* bandoleira */
      b.linha(x - 7, Y(79 + r), x - 10, Y(73 + r), COIOTE[1], 2);
      /* cabeça, barba e boné */
      const h = x + olhar;
      peca(b, JUNTA, (p) => {
        p.membro(x, Y(83 + r), 3.6, x, Y(79 + r), 3.8, PELE2);
        p.poli([[x - 5, Y(91 + r)], [x + 5, Y(91 + r)], [x + 4.8, Y(84.6 + r)], [x + 2.4, Y(80.8 + r)], [x - 2.4, Y(80.8 + r)], [x - 4.8, Y(84.6 + r)]], (i) => PELE2[i > x + 2 ? 3 : i > x - 3 ? 2 : 1]);
        p.poli([[x - 5, Y(85.6 + r)], [x - 3, Y(84 + r)], [x + 3, Y(84 + r)], [x + 5, Y(85.6 + r)], [x + 2.6, Y(80.6 + r)], [x - 2.6, Y(80.6 + r)]], '#14100d');
        p.ret(h - 1, Y(83.6 + r), 3, 1, PELE2[1]);
        for (const u of [-3, 2]) p.ret(h + u, Y(87 + r), 2, 1, pisca ? PELE2[1] : '#0b0a09');
        p.ret(h, Y(86 + r), 1, 2, PELE2[3]);
        p.poli([[x - 5.8, Y(89.6 + r)], [x - 5.6, Y(92.4 + r)], [x - 3.4, Y(95.6 + r)], [x + 3.4, Y(95.6 + r)], [x + 5.8, Y(92.4 + r)], [x + 5.8, Y(89.6 + r)]], (i, j) => AZUL[j < Y(94 + r) ? 4 : i > x + 2 ? 3 : 2]);
        p.poli([[h - 5, Y(90 + r)], [h + 5.4, Y(90 + r)], [h + 4, Y(88 + r)], [h - 4, Y(88 + r)]], AZUL[1]);
        p.linha(h - 4, Y(90 + r), h + 4, Y(90 + r), AZUL[4]);
        p.ret(h - 2, Y(93.4 + r), 5, 2, LETRA);
      });
    });
  }

  /* ---------- roteiro: a fila passa devagar e dois veículos são parados; no segundo, ele consulta pelo rádio ---------- */
  const PERIODO = 92;
  const ENTRA = [0, 7.5, 16, 24, 50, 58]; /* quando cada veículo aponta na estrada */
  const ALVO = 3;
  const LENTO = 0.6; /* velocidade ao passar pelo bloqueio */
  const PARADO = 11.73;
  const ALVO2 = 5;
  const DEMORA = 9.6; /* quanto a segunda abordagem dura a mais */
  const SAI = { [ALVO]: 23.4, [ALVO2]: 23.4 + DEMORA };
  function distancia(l, para) {
    if (l < 5) return 4 + LENTO * (5 - l) + 11 * ((5 - l) / 5) ** 2.2;
    const z = 4 - LENTO * (l - 5);
    if (!para || z > 1.76) return z;
    if (l < PARADO) return 0.86 + 0.9 * ((PARADO - l) / 3) ** 2;
    return l < para ? 0.86 : 0.86 - 0.1 * (l - para) ** 2;
  }

  /* objetos fixos na pista: [tipo, distância, posição lateral] */
  const FIXOS = [];
  for (const z of [1.02, 1.4, 1.95, 2.7, 3.8, 5.4, 7.8]) FIXOS.push([cone, z, -198]);
  for (const z of [1.45, 2.9, 5.4]) FIXOS.push([barril, z, -14]);
  for (const [z, u] of [[2.1, 236], [2.4, 330]]) FIXOS.push([cone, z, u]);

  let fundo;
  const cena = {
    nome: 'Bloqueio da PRF',
    detalhe: 'Polícia Rodoviária Federal · bloqueio de trânsito na rodovia',
    relogio: { x: 240, y: 13, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#94907d' },
    foco: [160, 340, 232], /* em pé: de onde a onde a vista passeia e onde para no café */
    evento: { nome: 'Ver a abordagem', em: ENTRA[ALVO] + 8.4, periodo: PERIODO },
    iniciar() {
      fundo = cenario();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      if (cafe) tempo += s;
      const passo = Math.floor(tempo * 12) / 12;
      t.d.set(fundo.d);
      t.x0 = 0;
      t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;

      /* tudo o que está na pista, do mais longe ao mais perto */
      const lista = FIXOS.map(([f, z, u]) => [z, () => f(t, FUGA + u / z, chaoY(1 / z), 1 / z)]);
      let perto = 0;
      FROTA.forEach((v, i) => {
        const l = (((tempo - ENTRA[i]) % PERIODO) + PERIODO) % PERIODO;
        const z = distancia(l, cafe ? 0 : SAI[i]); /* no café a pista fica livre */
        if (z < (v.tipo === 'caminhao' ? 0.2 : 0.31)) return;
        if (z < 2.4 && z > 0.7) perto = 1;
        const U = FAIXA + (v.tipo === 'caminhao' ? 4 : 0);
        clarao(t, U, z);
        lista.push([z, () => veiculo(t, U, z, v, false)]);
      });
      /* quem segue no outro sentido, de costas */
      for (let i = 0; i < 3; i++) {
        const l = (tempo + i * 8.6 + 3) % 25.8;
        const z = 0.9 + l * 1.5;
        if (z > 19) continue;
        lista.push([z, () => veiculo(t, OPOSTA, z, FROTA[[3, 2, 0][i]], true)]);
      }
      lista.sort((a, b) => b[0] - a[0]).forEach((o) => o[1]());

      viatura(t);

      if (cafe) {
        const S = Math.floor(s * 12) / 12;
        mesinha(t, 232, 243, S, 32);
        [[196, 244, 1], [268, 247, -1]].forEach(([x, y, lado], i) => {
          const g = gole(S, i);
          sombraNoChao(t, x, y - 1, 17);
          perfil(t, x, y - respira(S, i) * 0, lado, null, null, [0.12, 0.3], 0, false, false, { gole: g, fala: falando(S, i) && Math.floor(S * 6) % 2 === 0 });
          if (g < 0.2) vapor(t, x + 13 * lado, y - 71, S);
        });
        giroflex(t, tempo);
        return;
      }

      /* o tempo da abordagem, contado de quando o veículo escolhido aponta */
      const desde = (i) => (((passo - ENTRA[i]) % PERIODO) + PERIODO) % PERIODO;
      const radio = desde(ALVO2) < 34.4; /* segunda abordagem */
      const l = desde(radio ? ALVO2 : ALVO);
      const D = radio ? DEMORA : 0;
      const anda = suave(12.2, 14.2, l) - suave(22.4 + D, 24.4 + D, l) - (radio ? 0.76 * (suave(16.4, 18.4, l) - suave(27.6, 29.6, l)) : 0);
      const x1 = 216 - 56 * anda;

      for (const [x, y] of [[x1, 243], [265, 247]])
        for (let j = -3; j <= 3; j++) for (let i = -20; i <= 20; i++) {
          const d = Math.hypot(i / 20, j / 3.4);
          if (d < 1) t.brilho(x + i, y + j - 1, '#030406', (1 - d) * 1.1 + 0.15);
        }

      const resp = Math.sin(passo * 1.6) > 0 ? 1 : 0;
      const resp2 = Math.sin(passo * 1.4 + 2) > 0 ? 1 : 0;
      if (l > 12.1 && l < 24.5 + D) {
        const volta = l > 22.3 + D || (radio && l > 16.3 && l < 27.5);
        const andando = (l > 12.2 && l < 14.2) || (l > 22.4 + D && l < 24.4 + D) || (radio && ((l > 16.4 && l < 18.4) || (l > 27.6 && l < 29.6)));
        const f = andando ? (((56 * (volta ? 1 - anda : anda)) / PASSADA) % 1) : null;
        /* estende a mão, recebe, lê, devolve */
        const pega = suave(14.4, 14.9, l) - suave(15.4, 15.9, l) + suave(20.4 + D, 20.9 + D, l) - suave(21.6 + D, 22.1 + D, l);
        const le = radio ? 0 : suave(15.4, 15.9, l) - suave(20.4, 20.9, l);
        /* fala no rádio com o documento na outra mão */
        const fala = radio ? suave(19.4, 20, l) - suave(26.2, 26.8, l) : 0;
        const segura = radio ? suave(18.5, 19, l) - suave(27, 27.4, l) : 0;
        const bal = andando ? -0.4 * Math.cos(f * Math.PI * 2) : 0;
        const a = [misto(misto(misto(0.1 + bal, 1.05, pega), 0.3, le), 0.42, fala), misto(misto(misto(0.22 + bal * 1.2, 1.5, pega), 1.95, le), 2.62, fala)];
        const b = [misto(misto(0.1 - bal, 0.42, le), 0.14, segura), misto(0.22 - bal * 1.2, 1.85, Math.max(le, segura))];
        const comDoc = l > 15.1 && l < 21.3 + D;
        const confere = l > 17.6 && l < 18.6; /* olha para o motorista e compara */
        /* braço do motorista na janela, entregando e recebendo */
        const janela = suave(14.2, 14.7, l) - suave(15.2, 15.6, l) + suave(20.8 + D, 21.2 + D, l) - suave(21.5 + D, 21.9 + D, l);
        if (janela > 0.05) {
          peca(t, CONT, (k) => {
            k.membro(126, 188, 3, 126 + 9 * janela, 184, 2.4, ['#3b3a3a', '#565554', '#747270', '#8d8b87']);
            k.bola(127 + 11 * janela, 183, 2.2, 2, PELE);
          });
          if (!comDoc) t.ret(127 + 12 * janela, 179, 6, 4, '#c9c8be'), t.ret(128 + 12 * janela, 180, 2, 2, '#6f8a78');
        }
        perfil(t, x1, 243, volta ? 1 : -1, f, a, b, comDoc ? (le > 0.5 ? 2 : segura > 0.5 ? 3 : 1) : 0, (le > 0.5 && !confere) || (fala > 0.5 && l > 21.5 && l < 23.6), fala > 0.6);
      } else {
        /* só observa; para o veículo escolhido, ergue de leve a mão aberta */
        const mao = suave(9.4, 9.9, l) - suave(11.5, 12, l);
        vigia(t, 216, 243, [misto(0.22, 0.5, mao), misto(0.1, 2.7, mao)], [0.5, -0.55], resp, perto && l > 2 ? 1 : perto);
      }
      escolta(t, 265, 247, resp2, perto ? -1 : 0, passo % 4.3 < 0.16);
      giroflex(t, tempo);
    },
  };
  return cena;
})();
