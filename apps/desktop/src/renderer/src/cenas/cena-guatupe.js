/* Cena 3: cadetes da PMPR marchando no pátio da Academia Policial Militar do Guatupê, à noite. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, F5, mancha, noite, rgb, tema, ceuDia } = PX;

  /* Câmera: anda ao lado da tropa. HOR é o horizonte e PE a linha de chão da fileira do meio. */
  const HOR = 110;
  const PE = 251;
  const FUNDO = 186; /* pé das construções */
  const PASSADA = 80; /* dois passos, em pontos */
  const VEL = 64; /* 96 passos por minuto */
  const FF = (FUNDO - HOR) / (PE - HOR);
  const L = 1344; /* volta do pátio */
  const LAPSO = L / (VEL * FF); /* tempo de uma volta marchando */
  const ALTO = 30.6; /* a tropa faz alto diante do paredão e dos mastros */
  const PARADA = 34;
  const PERIODO = LAPSO + PARADA;
  const L2 = 960;
  const F2 = 0.26;
  const VAO = L / 4; /* um poste de luz a cada vão */

  const NOITE = noite(0.5, 0.42, 0.43, 0.48);
  const LONGE = noite(0.35, 0.24, 0.26, 0.31);

  const PANO = ['#0b0c10', '#16171d', '#23252d', '#343641', '#4b4e5b'];
  const PANO2 = ['#08090c', '#0f1014', '#181a20', '#22242c', '#2f313b'];
  const PRETO = ['#060709', '#0f1013', '#191b1f', '#272a2f', '#41464c'];
  const OURO = ['#3a2c14', '#624a22', '#917035', '#bd9a50', '#dcc07c'];
  const BRANCO = ['#4c4f54', '#707377', '#94958f', '#b5b4a9', '#d0cec0'];
  const BRANCO2 = ['#34373c', '#4a4d52', '#626469', '#7b7c7b', '#8d8d87'];
  const VERM = ['#34100f', '#5a1819', '#842427', '#a63a38'];
  const AZUL = ['#101b38', '#1b3062', '#2c4c8c', '#4467ab'];
  const PELES = [
    ['#3a281f', '#5a3f30', '#7c5a43', '#9a7557'],
    ['#22160f', '#37251a', '#4f3727', '#694b36'],
    ['#30211a', '#4a3327', '#694a38', '#87634b'],
  ];
  const CONT = '#040507';
  const JUNTA = '#08090c';

  const misto = (a, b, k) => a + (b - a) * k;
  const suave = (a, b, v) => {
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };

  /* ---------- o cadete ---------- */
  const COXA = 25;
  const CANELA = 23.5;

  function joelho(hx, hy, ax, ay) {
    const d = Math.min(COXA + CANELA - 0.05, Math.hypot(ax - hx, ay - hy));
    const a = Math.acos((COXA * COXA + d * d - CANELA * CANELA) / (2 * COXA * d));
    const th = Math.atan2(ay - hy, ax - hx) - a;
    return [hx + COXA * Math.cos(th), hy + COXA * Math.sin(th)];
  }

  /** Pé na passada: `f` de 0 a 0,5 está no chão e recua com ele; de 0,5 a 1 sobe e avança. */
  function pe(f) {
    if (f < 0.5) {
      const sai = Math.max(0, (f - 0.36) / 0.14);
      const bate = Math.max(0, 1 - f / 0.07);
      return { x: 20 - 80 * f + sai * 2, h: 5 + sai * 4, ang: bate * -0.38 + sai * 0.6 };
    }
    const s = (f - 0.5) * 2;
    const e = s * s * (3 - 2 * s);
    return { x: misto(-18, 20, e), h: 5 + 4 * (1 - s) ** 2 + 15 * Math.sin(Math.PI * s) ** 1.3, ang: misto(0.6, -0.38, suave(0.1, 0.95, s)) };
  }

  /** Pé parado: juntos em sentido; afastados no descansar. */
  function firme(p, longe, m, d) {
    if (!m) return p;
    const x = (longe ? 2 : -1) + d * (longe ? 6 : -5);
    return { x: misto(p.x, x, m), h: misto(p.h, 5, m), ang: misto(p.ang, 0, m) };
  }

  function perna(b, x, y, hy, f, longe, m, d) {
    const p = firme(pe(f), longe, m, d);
    const pano = longe ? PANO2 : PANO;
    const br = longe ? BRANCO2 : BRANCO;
    const ax = x + p.x;
    const ay = y - p.h;
    const hx = x - 0.5;
    const [jx, jy] = joelho(hx, hy, ax, ay);
    peca(b, JUNTA, (t) => {
      /* sapato preto, com a polaina branca por cima do peito do pé */
      const c = Math.cos(p.ang);
      const s = Math.sin(p.ang);
      const P = (u, v) => [ax + u * c - v * s, ay + u * s + v * c];
      t.membro(...P(-2.4, 2.8), 2, ...P(7.4, 3.2), 1.7, PRETO);
      t.membro(...P(-0.6, 0.6), 3, ...P(3.2, 1.6), 1.8, br);
      const k = 13 / CANELA;
      t.membro(ax + (jx - ax) * k, ay + (jy - ay) * k, 4.2, ax, ay, 3.3, br);
    });
    peca(b, JUNTA, (t) => {
      const k = 11 / CANELA;
      t.membro(hx, hy, 7.6, jx, jy, 5.6, pano, 0.4);
      t.membro(jx, jy, 5.6, ax + (jx - ax) * k, ay + (jy - ay) * k, 4.7, pano, 0.4);
    });
  }

  /** Braço; `k` de 0 a 1 leva a mão da marcha até a pala da barretina. */
  function braco(b, sx, sy, ang, k, longe, d) {
    const pano = longe ? PANO2 : PANO;
    const br = longe ? BRANCO2 : BRANCO;
    const dobra = ang > 0 ? 0.3 + ang * 0.35 : 0.12;
    let ex = sx + Math.sin(ang) * 16.5;
    let ey = sy + Math.cos(ang) * 16.5;
    let mx = ex + Math.sin(ang + dobra) * 14;
    let my = ey + Math.cos(ang + dobra) * 14;
    if (d > 0) {
      /* descansar: as mãos se juntam nas costas */
      ex = misto(ex, sx - 8, d);
      ey = misto(ey, sy + 14, d);
      mx = misto(mx, sx - 9, d);
      my = misto(my, sy + 26, d);
    }
    if (k > 0) {
      /* na subida a mão passa pela frente do peito */
      const arco = Math.sin(Math.PI * k) * 6;
      ex = misto(ex, sx + 14, k);
      ey = misto(ey, sy + 1, k);
      mx = misto(mx, sx + 11, k) + arco;
      my = misto(my, sy - 10, k);
    }
    const mao = () =>
      peca(b, JUNTA, (t) => {
        const dx = mx - ex;
        const dy = my - ey;
        const d = Math.hypot(dx, dy) || 1;
        t.membro(mx, my, 2.7, mx + (dx / d) * 4, my + (dy / d) * 4, k > 0.6 ? 1.5 : 2.4, br);
      });
    const manga = () =>
      peca(b, JUNTA, (t) => {
        t.membro(sx, sy, 5.2, ex, ey, 4.3, pano, 0.5);
        t.membro(ex, ey, 4.3, mx, my, 3.3, pano, 0.5);
        if (longe) return;
        /* bandeira do Paraná no braço */
        const qx = Math.round(misto(sx, ex, 0.5)) - 2;
        const qy = Math.round(misto(sy, ey, 0.5)) - 1;
        ['GGWW', 'GWAW', 'WWGG'].forEach((l, j) => [...l].forEach((c, i) => t.px(qx + i, qy + j, c === 'G' ? '#2c6a45' : c === 'W' ? '#aaa99e' : '#34558f')));
      });
    manga();
    mao();
  }

  /** Cabeça em perfil com a barretina; `vira` leva o olhar para o palanque, ao fundo. */
  function cabeca(b, cx, cy, pele, coque, vira, bal) {
    const v = Math.round(vira);
    peca(b, JUNTA, (t) => {
      if (coque) t.bola(cx - 6.5, cy + 1.5, 2.8, 2.8, ['#0c0908', '#18110d', '#261b14']);
      t.membro(cx - 1, cy + 4, 3.3, cx - 1.5, cy + 9, 3.6, pele);
      /* rosto: testa, nariz e queixo */
      t.poli([[cx - 5, cy - 4], [cx + 5 - v, cy - 4], [cx + 5.4 - v, cy - 1], [cx + 6.8 - v * 1.6, cy + 1.4], [cx + 5.2 - v, cy + 2.4], [cx + 5 - v, cy + 5], [cx + 3 - v, cy + 6.6], [cx - 1, cy + 5.6], [cx - 4.6, cy + 2]], (i, j) =>
        pele[i > cx + 3 - v ? 3 : i > cx - 1 ? 2 : 1]
      );
      t.ret(cx - 5, cy - 4, 3, 5, '#140e0b');
      t.ret(cx - 3, cy - 1, 2, 3, pele[1]);
      t.px(cx - 2, cy, pele[2]);
      if (v < 2) t.px(cx + 4 - v, cy - 1, '#0d0b0a'), t.px(cx + 3 - v, cy - 1, '#0d0b0a');
      if (v < 2) t.px(cx + 4 - v, cy + 4, pele[1]);
      /* jugular */
      t.linha(cx - 1, cy - 3, cx + 1 - v, cy + 5, '#08080a');
      t.px(cx + 2 - v, cy + 6, '#08080a');
    });
    /* penacho: vermelho com a ponta azul, balançando com o passo */
    const px = cx + 4 - v;
    peca(b, '#070608', (t) => {
      t.linha(px, cy - 19, px, cy - 16, OURO[2]);
      for (let j = 0; j < 14; j++) {
        const r = j < 2 ? 1.6 : j < 11 ? 3 : 2.2 - (j - 11) * 0.5;
        const dx = bal * (j / 13) ** 1.5 - j * 0.1;
        const pal = j > 8 ? AZUL : VERM;
        for (let i = -4; i <= 4; i++) {
          const q = r + (ruido(i + 9, j) - 0.5) * 1.5;
          if (Math.abs(i) <= q) t.px(Math.round(px + i + dx), cy - 19 - j, pal[Math.max(0, Math.min(3, Math.floor(1.6 + i * 0.45 + (ruido(i, j + 30) - 0.5) * 1.8)))]);
        }
      }
    });
    /* barretina: mais larga em cima, placa dourada em leque e cordão */
    peca(b, JUNTA, (t) => {
      t.poli([[cx - 6, cy - 3], [cx - 8, cy - 15], [cx + 6.6, cy - 16], [cx + 6, cy - 3]], (i) => PRETO[i > cx ? 3 : i > cx - 5 ? 2 : 1]);
      t.linha(cx - 8, cy - 15, cx + 5, cy - 16, OURO[2]);
      t.linha(cx - 7, cy - 14, cx + 5, cy - 15, PRETO[4]);
      t.poli([[cx + 3.4 - v, cy - 6], [cx + 3.6 - v, cy - 13], [cx + 5.4 - v, cy - 18], [cx + 8 - v, cy - 14], [cx + 7.4 - v, cy - 6]], (i, j) => OURO[(i + (j >> 2)) % 3 === 0 ? 2 : i > cx + 5 - v ? 4 : 3]);
      t.linha(cx - 7, cy - 9, cx - 3, cy - 6, OURO[3]);
      t.linha(cx - 3, cy - 6, cx + 6 - v, cy - 5, OURO[4]);
      t.linha(cx - 6, cy - 8, cx - 3, cy - 5, OURO[1]);
      /* borla ao lado da orelha */
      t.ret(cx - 4, cy - 6, 2, 2, OURO[4]);
      t.ret(cx - 4, cy - 4, 3, 4, OURO[2]);
      t.px(cx - 3, cy - 3, OURO[4]);
      /* pala */
      t.poli([[cx, cy - 4], [cx + 7 - v, cy - 4], [cx + 10 - v * 1.6, cy - 1.6], [cx + 6 - v, cy - 2.2], [cx, cy - 2.6]], PRETO[2]);
      t.linha(cx + 4 - v, cy - 4, cx + 9 - v * 1.6, cy - 3, PRETO[4]);
    });
  }

  /** Cadete em perfil, marchando para a direita; (x, y) é o chão sob o quadril. */
  function cadete(alvo, x, y, f, k, v, m = 0, d = 0, vento = 0) {
    peca(
      alvo,
      CONT,
      (b) => {
        const sobe = misto(Math.cos(f * Math.PI * 4) * -1.2, 2.2 - d * 0.2, m);
        const hy = Math.round(y - 50.4 - sobe);
        const Y = (u) => hy + 50 - u;
        const oposto = (f + 0.5) % 1;
        const ang = (q) => misto(0.12 - 0.72 * Math.cos(q * Math.PI * 2), 0.03, m);
        const giro = Math.cos(f * Math.PI * 2) * (1 - m);

        braco(b, x + 1, Y(75), ang(oposto), 0, true, d);
        perna(b, x, y, hy, oposto, true, m, d);
        /* espadim, do lado esquerdo, aparece atrás da coxa */
        b.linha(x - 3, Y(52), x - 13, Y(33), '#0a0b0d', 3);
        b.linha(x - 3, Y(52), x - 13, Y(33), OURO[2]);
        perna(b, x, y, hy, f, false, m, d);

        /* túnica */
        peca(b, JUNTA, (t) => {
          t.poli(
            [[x - 4, Y(80)], [x - 7.6, Y(77)], [x - 9, Y(67)], [x - 7.4, Y(57)], [x - 9, Y(46)], [x + 8.6, Y(46)], [x + 7.6, Y(57)], [x + 10, Y(68)], [x + 7.4, Y(77)], [x + 3, Y(80)]],
            (i, j) => PANO[i > x + 6 ? 4 : i > x + 1 ? 3 : i > x - 5 ? 2 : 1]
          );
          /* dobras da cintura e aba */
          t.linha(x - 5, Y(61), x - 1, Y(60), PANO[1]);
          t.linha(x + 1, Y(62), x + 5, Y(60), PANO[2]);
          t.linha(x - 1, Y(53), x - 2, Y(46), PANO[1]);
          /* botões, cinto e fivela */
          for (const u of [75, 71, 67, 63]) t.px(x + (u > 70 ? 6 : 7), Y(u), OURO[4]);
          t.ret(x - 7, Y(58), 15, 4, OURO[2]);
          t.ret(x - 7, Y(57), 15, 2, '#15120c');
          t.ret(x - 7, Y(58), 15, 1, OURO[3]);
          t.ret(x + 5, Y(58), 3, 4, OURO[4]);
          /* cordões azul e vermelho, do ombro esquerdo */
          for (let u = 0; u < 9; u++) t.px(x + 8 + (u > 2 && u < 7 ? 1 : 0), Y(76 - u), u % 3 === 2 ? '#a63a38' : '#3a5fae');
          for (let u = 0; u < 7; u++) t.px(x + 7 - Math.round(Math.sin((u / 6) * Math.PI) * 2), Y(75 - u), u % 3 === 1 ? '#3a5fae' : '#8f2c2d');
          t.ret(x + 9, Y(67), 1, 3, '#a63a38');
          /* gola alta com a insígnia dourada */
          t.ret(x - 4, Y(82), 8, 4, PANO[1]);
          t.linha(x - 4, Y(82), x + 3, Y(82), OURO[2]);
          t.ret(x + 1, Y(81), 2, 2, OURO[3]);
        });
        cabeca(b, x + 1, Y(87), PELES[v.pele], v.coque, k, giro * -0.8 - vento);
        braco(b, x - 1, Y(74), ang(f), k, false, d);
        /* dragona */
        b.linha(x - 5, Y(78), x + 3, Y(78), PRETO[1], 2);
        b.linha(x - 5, Y(79), x + 3, Y(79), OURO[3]);
        b.px(x - 5, Y(78), OURO[3]);
      },
      '#6d6f78',
      0.55
    );
  }

  /* Cada pose é desenhada uma vez e guardada: a tropa toda custa só colagens. */
  const QUADROS = 24;
  const poses = new Map();
  const VARIANTES = [
    { pele: 0, coque: false },
    { pele: 1, coque: false },
    { pele: 2, coque: true },
    { pele: 2, coque: false },
    { pele: 0, coque: true },
  ];
  function pose(q, k, v, m, d, vento = 0) {
    const id = (((q * 5 + k) * 5 + m) * 5 + d) * 8 + v + vento * 1e6;
    let s = poses.get(id);
    if (!s) {
      s = new Tela(84, 140);
      cadete(s, 40, 136, q / QUADROS, k / 4, VARIANTES[v], m / 4, d / 4, vento);
      poses.set(id, s);
    }
    return s;
  }

  /* ---------- gente parada, ao fundo ---------- */
  const CAQUI = ['#1d1812', '#33291e', '#4d3e2d', '#66543d'];
  const CINZA = ['#0f1014', '#1b1d23', '#2a2c34', '#3b3e48'];
  const CIVIL = ['#0b0c0e', '#15171a', '#212429', '#30343a'];
  /** Pessoa de frente, em 50 pontos de altura. */
  const molde = new Tela(60, 60);
  function parada(alvo, x0, y0, roupa, pele, boina, continencia) {
    /* desenha no molde e cola: o pátio é mais largo que a tela */
    const t = molde;
    const x = 30;
    const y = 57;
    t.limpar();
    peca(t, '#07080a', (b) => {
      b.membro(x - 3, y - 25, 3.6, x - 3, y - 3, 2.5, roupa);
      b.membro(x + 3, y - 25, 3.6, x + 3, y - 3, 2.5, roupa);
      b.ret(x - 5, y - 2, 4, 2, '#0a0a0b');
      b.ret(x + 2, y - 2, 4, 2, '#0a0a0b');
      b.membro(x - 7, y - 39, 2.6, x - 7.6, y - 25, 2, roupa);
      if (continencia) b.membro(x + 7, y - 39, 2.6, x + 11, y - 40, 2.2, roupa), b.membro(x + 11, y - 40, 2.2, x + 4, y - 47, 1.8, roupa);
      else b.membro(x + 7, y - 39, 2.6, x + 7.6, y - 25, 2, roupa);
      b.poli([[x - 7, y - 42], [x + 7, y - 42], [x + 6, y - 24], [x - 6, y - 24]], (i) => roupa[i > x + 3 ? 3 : i > x - 3 ? 2 : 1]);
      b.ret(x - 6, y - 28, 12, 1, '#0b0b0c');
      b.ret(x - 1, y - 44, 3, 3, pele[1]);
      b.bola(x + 0.5, y - 47.5, 3.2, 3.8, pele);
      if (boina) {
        b.poli([[x - 4, y - 49], [x - 4, y - 52], [x + 3, y - 53], [x + 6, y - 50], [x + 4, y - 49]], '#121417');
        b.px(x + 2, y - 50, OURO[4]);
      } else b.poli([[x - 3, y - 48], [x - 3, y - 52], [x + 4, y - 52], [x + 4, y - 49]], '#17110d');
    });
    alvo.colar(t, Math.round(x0) - x, Math.round(y0) - y);
  }

  function brasil(t, x, y, w, h, tempo, tinta) {
    for (let i = 0; i < w; i++) {
      const a = i * 0.28 - tempo * 4;
      const d = Math.round(Math.sin(a) * 1.8 * (i / w)) + Math.round(i * 0.14);
      const s = Math.cos(a);
      for (let j = 0; j < h; j++) {
        const u = i - w / 2 + 0.5;
        const v = j - h / 2 + 0.5;
        const r = Math.hypot(u, v) / (h * 0.24);
        let c = s > 0.3 ? '#2f9a55' : s < -0.5 ? '#1c6a39' : '#26834a';
        if (Math.abs(u) / (w * 0.42) + Math.abs(v) / (h * 0.42) < 1) c = s < -0.5 ? '#d3a326' : '#f2c83a';
        if (r < 1) c = Math.abs(v - u * 0.16 + 0.4) < 0.6 ? '#eef0ea' : s < -0.5 ? '#1d3268' : '#27438a';
        t.px(x + i, y + j + d, tinta(c));
      }
    }
  }
  function parana(t, x, y, w, h, tempo, tinta) {
    for (let i = 0; i < w; i++) {
      const a = i * 0.28 - tempo * 4 + 1;
      const d = Math.round(Math.sin(a) * 1.8 * (i / w)) + Math.round(i * 0.14);
      const s = Math.cos(a);
      for (let j = 0; j < h; j++) {
        const u = i - w / 2 + 0.5;
        const v = j - h / 2 + 0.5;
        const m = v / h - (u / w) * 0.95;
        let c = Math.abs(m) < 0.27 ? (s < -0.5 ? '#c4c5bf' : '#e6e6de') : s < -0.5 ? '#1c6a39' : '#26834a';
        if (Math.hypot(u, v) < h * 0.24) c = Math.abs(v - u * 0.2) < 0.6 ? '#eef0ea' : '#27438a';
        t.px(x + i, y + j + d, tinta(c));
      }
    }
  }

  /* ---------- cenário ---------- */
  let ceu;
  let mata;
  let patio;

  function araucaria(t, x, y, h, sem, r) {
    const s = sorteio(sem);
    t.linha(x, y, x, y - h, r[0], h > 70 ? 4 : 2);
    t.linha(x + 1, y, x + 1, y - h, r[1], 1);
    const andar = (yy, l, n) => {
      for (let i = 0; i < n; i++) {
        const lado = i % 2 ? 1 : -1;
        const a = l * (0.45 + s() * 0.6) * lado;
        const ex = x + a;
        const ey = yy - Math.abs(a) * 0.28 - s() * 3;
        t.linha(x, yy + 3, x + a * 0.6, yy + 2, r[0]);
        t.linha(x + a * 0.6, yy + 2, ex, ey, r[0]);
        const q = h * (0.055 + s() * 0.03);
        t.elipse(ex, ey - 1, q * 1.7, q, (i2, j2) => {
          if (ruido(i2 + sem, j2) > 0.82) return 0;
          return j2 < ey - q * 0.4 ? r[4] : j2 < ey + q * 0.2 ? r[3] : r[2];
        });
      }
    };
    andar(y - h * 0.58, h * 0.2, 2);
    andar(y - h * 0.72, h * 0.3, 4);
    andar(y - h * 0.84, h * 0.4, 6);
    andar(y - h * 0.95, h * 0.38, 7);
    andar(y - h, h * 0.2, 4);
  }

  function copa(t, x, y, r, sem, c) {
    const s = sorteio(sem);
    const b = [[x, y, r]];
    for (let i = 0; i < 11; i++) {
      const a = s() * Math.PI * 2;
      b.push([x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.5, r * (0.3 + s() * 0.24)]);
    }
    b.sort((p, q) => q[1] - p[1]);
    for (const [cx, cy, q] of b)
      t.elipse(cx, cy, q * 1.2, q, (i, j) => {
        if (Math.hypot((i - cx) / (q * 1.2), (j - cy) / q) > 0.82 && ruido(i, j) > 0.5) return 0;
        const v = ((i - cx) / q) * 0.35 - (j - cy) / q + (ruido(i, j) - 0.5) * 0.8;
        return v > 0.65 ? c[4] : v > 0.05 ? c[3] : v > -0.6 ? c[2] : c[1];
      });
  }

  function montarCeu() {
    const t = new Tela(W, H);
    if (tema.dia) {
      ceuDia(t, 150, 77);
      t.ret(0, 150, W, 40, '#dbdfda');
      return t;
    }
    t.degrade(0, 170, ['#07090d', '#0a0e14', '#0f141b', '#151c24', '#1d262e', '#283035', '#34393a']);
    for (let i = 0; i < 52; i++) t.px(ruido(i, 60) * W, ruido(i, 61) * 80, ruido(i, 62) > 0.75 ? '#7d8790' : '#39434c');
    const s = sorteio(77);
    for (const [cx, cy, l] of [[60, 28, 56], [398, 36, 64], [150, 78, 60], [330, 88, 70], [450, 72, 44]])
      for (let i = 0; i < 6; i++) {
        const y = cy + (i - 3) * 2;
        t.elipse(cx + (s() - 0.5) * l, y, l * (0.2 + s() * 0.3), 2.2, (a, b) => (b < y ? '#1a222a' : '#121920'));
      }
    return t;
  }

  function montarMata() {
    const t = new Tela(L2, H);
    const V = ['#2b2419', '#33402a', '#42532f', '#566a3a', '#6d8048'];
    const s = sorteio(5);
    /* desenha com folga dos dois lados para emendar a volta */
    const volta = (x, r, f) => [0, L2, -L2].forEach((d) => x + d > -r && x + d < L2 + r && f(x + d));
    for (let i = 0; i < 64; i++) {
      const x = i * 15 + s() * 8;
      const y = 136 + s() * 10;
      const r = 13 + s() * 11;
      volta(x, 60, (q) => copa(t, q, y, r, 300 + i, V));
    }
    [[70, 96, 11], [128, 74, 12], [310, 104, 13], [372, 80, 14], [520, 70, 15], [640, 100, 16], [702, 86, 17], [860, 92, 18]].forEach(([x, h, k]) => volta(x, 60, (q) => araucaria(t, q, 160, h, k, ['#231c15', '#4a3a2a', '#2c3a26', '#3f5231', '#5a6f41'])));
    t.ret(0, 146, L2, 44, '#2a3524');
    t.graduar(LONGE);
    return t;
  }

  const PALCO = 480;
  const PALCO_L = 380;
  const PORTA = PALCO + 262; /* onde está o porta-bandeira */

  function montarPatio() {
    const t = new Tela(L, H);
    const B = FUNDO;
    const tijolo = (x, y) => {
      const f = Math.floor(y / 3);
      if (y % 3 === 0 || (x + (f % 2) * 3) % 7 === 0) return '#8b5a48';
      return ruido(Math.floor((x + (f % 2) * 3) / 7), f) > 0.7 ? '#b8593f' : '#a54c36';
    };

    /* grama e meio-fio no pé das construções */
    for (let x = 0; x < L; x++)
      for (let y = B - 14; y < B; y++) {
        const n = ruido(x >> 1, y);
        t.px(x, y, y > B - 3 ? '#a9a69b' : n > 0.8 ? '#5e7040' : n < 0.2 ? '#3a4a2c' : '#4b5c35');
      }

    /* cerca viva ao fundo, entre as construções */
    for (let i = 0; i < 96; i++) copa(t, i * 14 + ruido(i, 4) * 6, B - 24 - ruido(i, 5) * 12, 11 + ruido(i, 6) * 5, 700 + i, ['#1a2114', '#222d1a', '#2f3d23', '#3f512e', '#526a3c']);

    /* 1. bloco de aulas: tijolo embaixo, bege em cima, janelas em fileira */
    const bx = 44;
    const bw = 356;
    const bt = 90;
    t.poli([[bx - 6, bt + 4], [bx + 2, bt - 5], [bx + bw - 2, bt - 5], [bx + bw + 6, bt + 4]], (x, y) => (x % 4 === 0 ? '#5d5a55' : y < bt - 3 ? '#8d8981' : '#77736b'));
    t.ret(bx, bt + 4, bw, B - bt - 10, '#cbbf9c');
    t.ret(bx, bt + 4, bw, 3, '#6d6755');
    for (let y = B - 52; y < B - 4; y++) for (let x = bx; x < bx + bw; x++) t.px(x, y, tijolo(x, y));
    t.ret(bx, B - 53, bw, 1, '#7a7464');
    const acesas = [];
    for (let i = 0; i < 6; i++) {
      const x = bx + 12 + i * 58;
      const luz = !tema.dia && (i === 1 || i === 2 || i === 4);
      t.ret(x - 1, bt + 12, 44, 26, '#5b5a55');
      for (let k = 0; k < 4; k++) {
        t.ret(x + k * 10.6, bt + 13, 9, 24, luz ? '#c9a866' : '#3a4650');
        if (!luz) t.linha(x + k * 10.6 + 1, bt + 34, x + k * 10.6 + 7, bt + 16, '#55636d');
        else t.ret(x + k * 10.6, bt + 13, 9, 7, '#e2c885');
      }
      if (luz) acesas.push(x + 21);
      t.ret(bx + i * 58 + 1, bt + 4, 4, B - bt - 8, '#b3a685');
    }
    t.ret(bx + 178, bt + 40, 13, 7, '#d3d0c5');
    t.ret(bx + 180, bt + 42, 6, 4, '#6d6c68');
    for (let i = 0; i < 14; i++) copa(t, bx + 10 + i * 26, B - 7, 6 + (i % 3), 900 + i, ['#1a2114', '#26331d', '#354527', '#4a5f35', '#617846']);

    /* 2. palanque coberto */
    const p = PALCO;
    const pw = PALCO_L;
    for (let x = p; x < p + pw; x++) for (let y = 84; y < B - 12; y++) t.px(x, y, y < 112 ? '#1c1d20' : ruido(x >> 2, y >> 2) > 0.8 ? '#2f302f' : '#28292a');
    /* autoridades e convidados em duas filas */
    for (let i = 0; i < 25; i++) parada(t, p + 14 + i * 14.6 + ruido(i, 1) * 3, B - 22, ruido(i, 2) > 0.3 ? CAQUI : CIVIL, PELES[Math.floor(ruido(i, 3) * 3)], ruido(i, 2) > 0.3, false);
    for (let i = 0; i < 17; i++) parada(t, p + 20 + i * 21 + ruido(i, 7) * 4, B - 13, ruido(i, 8) > 0.24 ? CAQUI : CIVIL, PELES[Math.floor(ruido(i, 9) * 3)], ruido(i, 8) > 0.24, i % 6 === 2);
    /* piso, faixa da frente e corrimão */
    t.ret(p - 4, B - 12, pw + 8, 12, '#a8a69c');
    t.ret(p - 4, B - 12, pw + 8, 1, '#d3d1c6');
    t.reticula(p - 4, B - 5, pw + 8, 5, '#7a7870', 0.6);
    t.ret(p, B - 34, pw, 21, '#17181c');
    t.texto('ACADEMIA POLICIAL MILITAR DO GUATUPÊ', p + pw / 2 - t.largura('ACADEMIA POLICIAL MILITAR DO GUATUPÊ', F5) / 2, B - 27, '#d8d6cb', F5);
    t.ret(p, B - 37, pw, 2, '#c9c9c2');
    t.ret(p, B - 14, pw, 1, '#c9c9c2');
    /* cobertura: telha, testeira com o nome e colunas brancas */
    for (const x of [0, 94, 189, 284, pw - 3]) t.ret(p + x, 84, 3, B - 96, '#d5d5cd'), t.ret(p + x, 84, 1, B - 96, '#8d8d88');
    t.poli([[p - 14, 78], [p - 6, 66], [p + pw + 6, 66], [p + pw + 14, 78]], (x, y) => (x % 5 < 2 ? '#8d8b84' : y < 68 ? '#b7b5ac' : '#a3a198'));
    t.ret(p - 14, 78, pw + 28, 3, '#dcdbd2');
    t.ret(p - 8, 81, pw + 16, 15, '#191a1f');
    t.ret(p - 8, 96, pw + 16, 1, '#5e5e5b');
    t.texto('ACADEMIA POLICIAL MILITAR DO GUATUPÊ', p + pw / 2 - t.largura('ACADEMIA POLICIAL MILITAR DO GUATUPÊ', F5) / 2, 86, '#e8e6da', F5);

    /* 3. tendas brancas */
    for (const [x, w, y] of [[884, 84, 82], [958, 92, 74], [1036, 72, 86]]) {
      const m = x + w / 2;
      t.ret(x + 3, 128, w - 6, B - 132, '#2a2c2e');
      for (let i = 0; i < 6; i++) parada(t, x + 12 + i * ((w - 22) / 5), B - 5, i % 2 ? CIVIL : CAQUI, PELES[i % 3], i % 2 === 0, false);
      for (let q = y; q < 126; q++) {
        const k = ((q - y) / (126 - y)) ** 1.9;
        const l = 2 + (w / 2 - 1) * k;
        for (let i = Math.ceil(m - l); i < m + l; i++) {
          const u = (i - m) / l;
          t.px(i, q, u > 0.35 ? '#f0efe8' : u > -0.3 ? '#d6d5ce' : bayer(i, q) < 0.5 ? '#b1b1ad' : '#c2c2bd');
        }
      }
      t.ret(x, 126, w, 5, '#dfded6');
      t.ret(x, 130, w, 1, '#8e8e8a');
      t.linha(m, y - 5, m, y, '#8e8e8a');
      for (const c of [x + 1, x + w - 3]) t.ret(c, 131, 2, B - 131, '#c9c9c2');
    }

    /* 4. paredão da Escola de Formação de Oficiais */
    const ex = 1110;
    const ew = 192;
    t.poli([[ex, B], [ex + 12, 58], [ex + ew - 10, 58], [ex + ew, B]], (x, y) => {
      const e = ex + 34 - (y - 58) * 0.09;
      const d = ex + ew - 30 + (y - 58) * 0.07;
      const m = mancha(x * 0.06, y * 0.05);
      if (y < 60) return '#f4f3ec';
      if (Math.abs(x - e) < 1.2 || Math.abs(x - d) < 1.2) return '#9d9c96';
      if (x < e) return m > 0.6 ? '#c3c2bb' : '#b8b7b0';
      if (x > d) return bayer(x, y) < 0.5 ? '#a9a8a3' : '#b4b3ad';
      return m > 0.68 ? '#e9e8e0' : m < 0.25 ? '#d3d2ca' : '#dfded6';
    });
    const mx = ex + ew / 2 + 1;
    /* brasão: espada, escudo azul com a coroa de louros e o listel */
    t.ret(mx - 1, 62, 3, 38, '#d6a53a');
    t.px(mx, 61, '#f0cd6a');
    t.ret(mx - 10, 67, 21, 5, '#1b1c1e');
    t.ret(mx - 9, 72, 19, 14, '#2f6fa8');
    t.poli([[mx - 9, 86], [mx + 10, 86], [mx + 6, 90], [mx - 5, 90]], '#2f6fa8');
    t.elipse(mx + 0.5, 79, 5.6, 5.6, (x, y) => (Math.hypot(x - mx, y - 78.5) > 3.6 ? '#d6a53a' : 0));
    t.ret(mx - 1, 77, 3, 4, '#f0cd6a');
    t.ret(mx - 13, 89, 27, 3, '#e2b64c');
    t.px(mx - 14, 90, '#a87d25'), t.px(mx + 14, 90, '#a87d25');
    t.ret(mx - 5, 95, 11, 2, '#d6a53a');
    /* letreiro: o "s" é minúsculo, como na parede */
    const P = '#17181a';
    t.texto('E', mx - 13, 104, P, F5);
    ['.XXX', 'X...', '.XX.', '...X', 'XXX.'].forEach((l, j) => [...l].forEach((c, i) => c === 'X' && t.px(mx - 7 + i, 106 + j, P)));
    t.texto('FO', mx - 1, 104, P, F5);
    ['AQUI SE FORJA O', 'CARÁTER DO MILICIANO'].forEach((l, i) => t.texto(l, mx - t.largura(l, F5) / 2, 115 + i * 12, '#2a2b2d', F5));

    t.graduar(NOITE);

    /* luzes: janelas, palanque e postes */
    for (const x of acesas) t.acender(x, bt + 26, 34, 22, 1, [1, 0.9, 0.6]);
    for (let i = 0; i < 4; i++) t.acender(p + 48 + i * 95, 126, 78, 74, 1.3, [1, 0.93, 0.76]);
    t.acender(p + pw / 2, 88, 220, 18, 0.7, [1, 0.95, 0.8]);
    t.acender(mx, 96, 84, 66, 0.55, [1, 0.96, 0.84]);
    for (let i = 0; i < 4; i++) {
      const x = VAO * i + 14;
      if (i === 2) continue; /* ali a luz é a do palanque */
      t.linha(x, 62, x, B - 1, '#1c2023', 2);
      t.linha(x - 1, 62, x - 1, B - 1, '#3a4043');
      t.ret(x - 7, 60, 15, 2, '#24292c');
      t.ret(x - 7, 62, 5, 2, '#f1e9c8');
      t.ret(x + 3, 62, 5, 2, '#f1e9c8');
      t.acender(x, 150, 90, 60, 0.5, [1, 0.95, 0.78]);
    }
    return t;
  }

  /* ---------- chão, linha a linha, na perspectiva da câmera ---------- */
  const tons = [];
  for (let i = 0; i < 7; i++) {
    const k = 0.62 + i * 0.13;
    const m = (r, g, b) => rgb(Math.round(r * k + i * 1.2), Math.round(g * k + i), Math.round(b * k));
    tons.push({ base: m(42, 43, 47), claro: m(54, 55, 58), escuro: m(32, 33, 38), faixa: m(132, 131, 122), junta: m(27, 28, 32) });
  }
  const claros = [];
  for (let i = 0; i < 7; i++) {
    const m = (v) => rgb(Math.round(v * 1.0), Math.round(v * 0.99), Math.round(v * 0.96));
    claros.push({ base: m(134), claro: m(150), escuro: m(116), faixa: m(214), junta: m(98) });
  }
  function chao(t, cam) {
    const paleta = tema.dia ? claros : tons;
    for (let y = FUNDO; y < H; y++) {
      const e = (y - HOR) / (PE - HOR);
      const z = 1 / e;
      const fx = Math.abs(z - 1.27) < 0.022; /* a faixa branca do pátio, paralela à tropa */
      const grao = Math.floor(z * 90);
      const m = Math.max(0, 1 - Math.abs(y - 214) / 74);
      let j = y * W;
      for (let x = 0; x < W; x++, j++) {
        const X = (x - W / 2) * z + cam;
        const vao = VAO / FF;
        const l = ((((X - 14 / FF + (W / 2) * (1 - 1 / FF)) % vao) + vao) % vao) / vao;
        const luz = Math.max(0, 1 - Math.min(l, 1 - l) * 2.5) * m * 5 + 0.8;
        const c = paleta[Math.min(6, Math.floor(luz + bayer(x, y)))];
        const n = ruido(Math.floor(X / 2), grao);
        const s = ((X % 460) + 460) % 460;
        t.d[j] = fx && n > 0.12 ? c.faixa : s < 1.6 ? c.junta : n > 0.9 ? c.claro : n < 0.12 ? c.escuro : c.base;
      }
    }
  }

  /* ---------- a cena ---------- */
  /* fileiras da mais distante à mais próxima; a primeira posição é a do comandante */
  const TROPA = [];
  [[243, 32], [251, 0], [259, -32]].forEach(([y, dx], j) => {
    for (let i = 0; i < 5; i++) TROPA.push({ x: 308 - i * 104 + dx, y, v: (i * 2 + j * 3 + (i === 2 ? 1 : 0)) % 5, atraso: 1 });
  });
  TROPA.push({ x: 432, y: 251, v: 1, atraso: 0 });
  TROPA.sort((a, b) => a.y - b.y);

  const T0 = 5;
  const T1 = 17.5;
  /* na parada, contados do alto: continência à bandeira, descansar e sentido */
  const CONT_A = 3;
  const CONT_B = 13.6;
  const DESC_A = 16;
  const DESC_B = 29.4;
  const FLASH = [7, 8.6, 9.1, 11.4, 13, 13.6, 15.7];
  const PANOS = noite(0.62, 0.66, 0.66, 0.66).hex;

  const cena = {
    nome: 'Cadetes no Guatupê',
    detalhe: 'Polícia Militar do Paraná · cadetes marchando no pátio da Academia do Guatupê',
    relogio: { x: 240, y: 13, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#94907d' },
    foco: [140, 340], /* em pé: de onde a onde a vista passeia */
    evento: { nome: 'Ver a continência', em: T0 - 1.5, periodo: PERIODO },
    iniciar() {
      poses.clear();
      ceu = montarCeu();
      mata = montarMata();
      patio = montarPatio();
    },
    desenhar(t, tempo, s) {
      const c = tempo % PERIODO;
      /* o alto cai sempre com um pé firme no chão, qualquer que seja a passada da volta */
      const cam0 = Math.floor(tempo / PERIODO) * LAPSO * VEL;
      const alvo = Math.round((cam0 + ALTO * VEL - 20) / 40) * 40 + 20;
      const Ts = (alvo - cam0) / VEL;
      const h = c - Ts; /* tempo desde o alto */
      const cam = h < 0 ? cam0 + c * VEL : h < PARADA ? alvo : alvo + (h - PARADA) * VEL;
      const rol = Math.floor(cam * FF);
      const passo = Math.floor((tempo + (s || 0)) * 12) / 12;
      const emForma = s !== undefined; /* na pausa a tropa só fica parada, em descansar */
      t.d.set(ceu.d);
      t.x0 = 0;
      t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      t.faixa(mata, cam * F2);
      t.faixa(patio, rol);
      chao(t, cam);

      /* posição na tela de um ponto do pátio */
      const tela = (s) => ((((s - rol + 200) % L) + L) % L) - 200;
      /* lâmpadas dos postes */
      for (const i of [0, 1, 3]) {
        const x = tela(VAO * i + 14);
        if (x > -30 && x < W + 30) t.halo(x, 63, 24, 14, '#d8cfa6', 0.5);
      }
      /* mastros entre o paredão e o bloco de aulas */
      [[1306, 0], [1330, 1]].forEach(([s, q]) => {
        const x = tela(s);
        if (x < -40 || x > W) return;
        t.linha(x, 58, x, FUNDO - 1, '#5c5f5c');
        t.linha(x + 1, 58, x + 1, FUNDO - 1, '#2c2f30');
        /* hasteamento: as bandeiras sobem durante a continência */
        const sobe = Math.max(0, Math.min(1, (h - CONT_A - 1.2 - q * 0.5) / 8));
        (q ? parana : brasil)(t, x + 2, Math.round(60 + 62 * (1 - sobe)), 21, 14, passo, PANOS);
      });

      /* porta-bandeira e fotógrafo diante do palanque */
      const bx = tela(PORTA);
      if (bx > -60 && bx < W + 40) {
        const by = FUNDO + 5;
        for (let i = -10; i < 12; i++) for (let j = 0; j < 3; j++) t.brilho(bx + i - j * 2, by - 1 + j, '#050608', 0.7);
        parada(t, bx, by, CINZA, PELES[0], true, false);
        t.linha(bx - 6, by - 41, bx + 5, by - 27, '#b99638', 3);
        t.linha(bx - 5, by - 41, bx + 6, by - 27, '#7d6a2c');
        t.linha(bx + 6, by - 24, bx + 6, by - 92, '#a58c3a', 2);
        for (let k = 0; k < 60; k += 6) t.ret(bx + 5, by - 84 + k, 2, 2, '#2c6a45');
        t.poli([[bx + 5, by - 92], [bx + 6.5, by - 98], [bx + 8, by - 92]], '#c3c4bd');
        t.bola(bx + 6, by - 38, 2.2, 2.2, BRANCO);
        brasil(t, bx + 7, by - 91, 32, 22, passo, PANOS);
      }
      const fx = tela(PORTA + 62);
      if (fx > -30 && fx < W + 30) {
        const fy = FUNDO + 6;
        for (let i = -10; i < 12; i++) t.brilho(fx + i, fy, '#050608', 0.7);
        peca(t, '#060708', (b) => {
          b.membro(fx + 3, fy - 14, 3.4, fx - 6, fy - 12, 3, CIVIL);
          b.membro(fx - 6, fy - 12, 3, fx - 5, fy - 2, 2.4, CIVIL);
          b.membro(fx + 3, fy - 13, 3.4, fx + 8, fy - 3, 2.6, CIVIL);
          b.membro(fx + 2, fy - 26, 4.6, fx + 3, fy - 15, 4, CIVIL);
          b.bola(fx, fy - 33, 3.2, 3.8, PELES[0]);
          b.ret(fx - 2, fy - 38, 7, 4, '#17110d');
          b.membro(fx + 1, fy - 27, 2.2, fx - 6, fy - 29, 1.8, CIVIL);
          b.ret(fx - 9, fy - 35, 7, 5, '#0c0d0f');
          b.ret(fx - 11, fy - 34, 3, 3, '#24282c');
        });
        if (!emForma && FLASH.some((q) => c > q && c < q + 0.09)) t.halo(fx - 9, fy - 35, 22, 16, '#dfe6ea', 0.9), t.ret(fx - 10, fy - 37, 3, 2, '#f3f6f7');
      }

      /* sombras da tropa no asfalto */
      const q = Math.floor((cam / PASSADA) * QUADROS + 1e-6) % QUADROS;
      for (const s of TROPA)
        for (let j = -3; j <= 3; j++)
          for (let i = -25; i <= 25; i++) {
            const d = Math.hypot(i / 25, j / 3.4);
            if (d < 1) t.brilho(s.x + i, s.y + j - 1, '#040507', (1 - d) * 1.1 + 0.15);
          }
      /* a tropa: todos no mesmo passo; a continência começa com o comandante */
      for (const s of TROPA) {
        if (emForma) {
          /* só o vento mexe nos penachos, em rajadas que atravessam a tropa */
          const onda = Math.sin(passo * 1.9 - s.x * 0.022) * (0.55 + 0.45 * Math.sin(passo * 0.31));
          t.colar(pose(0, 0, s.v, 4, 4, Math.round((onda + 1) * 1.5)), s.x - 40, s.y - 136);
          continue;
        }
        const a = s.atraso;
        const vai = (i, f) => suave(i + a * 0.6, i + a * 0.6 + 0.5, h) - suave(f + a * 0.6, f + a * 0.6 + 0.5, h);
        const k = suave(T0 + a, T0 + a + 0.5, c) - suave(T1 + a, T1 + a + 0.5, c) + vai(CONT_A, CONT_B);
        const m = suave(0, 0.35, h) - suave(PARADA - 0.3, PARADA, h);
        const d = vai(DESC_A, DESC_B);
        t.colar(pose(q, Math.round(k * 4), s.v, Math.round(m * 4), Math.round(d * 4)), s.x - 40, s.y - 136);
      }
    },
  };
  return cena;
})();
