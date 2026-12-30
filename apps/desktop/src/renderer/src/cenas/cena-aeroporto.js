/* Dupla da Polícia Federal junto à pista do aeroporto, um deles com o cão K-9, vendo os aviões. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, ruido, peca, F5, mancha, noite, tema, ceuDia, copo, vapor, mesinha, gole, falando, respira } = PX;

  const NOITE = noite(0.5, 0.36, 0.38, 0.44);
  const CONT = '#050608';
  const JUNTA = '#0d0e10';
  const SOL = '#4b4f55';
  const PRETO = ['#07080a', '#0f1113', '#191c1f', '#25292d', '#3a4046'];
  const CALCA = ['#090a0c', '#121417', '#1b1e21', '#272b2f', '#3a4045'];
  const PELE = ['#3a281f', '#573c2e', '#77553f', '#947053'];
  const TENIS = ['#0a0b0d', '#131518', '#1e2125', '#2c3035'];
  const FULVO = ['#211810', '#34281b', '#4a3a28', '#624e37', '#7c664a'];
  const MANTO = ['#0a0908', '#12100e', '#1b1815', '#272220', '#38322d'];
  const misto = (a, b, k) => a + (b - a) * k;
  const limita = (v, a, b) => Math.max(a, Math.min(b, v));
  const suave = (a, b, v) => {
    const k = limita((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const pulso = (a, b, v, r = 0.6) => suave(a, a + r, v) - suave(b - r, b, v);

  const HZ = 130; /* linha do horizonte: a altura dos olhos da dupla */
  const PISTA = 142;
  const TAXI = 160;
  const PERIODO = 80;
  let fundo;
  let viatura;

  /* ---------- aeroporto ---------- */
  function montarFundo() {
    const d = tema.dia;
    const t = new Tela(W, H);
    if (d) ceuDia(t, HZ, 61);
    else {
      t.degrade(0, HZ, ['#07090d', '#090c11', '#0c1016', '#10151b', '#161a1f', '#1f2022', '#2a2724']);
      for (let i = 0; i < 46; i++) t.px(ruido(i, 5) * W, ruido(i, 6) * 84, ruido(i, 7) > 0.7 ? '#4d545c' : '#2a3037');
    }
    const c = new Tela(W, H);
    /* serra ao longe */
    for (let x = 0; x < W; x++) {
      const a = 16 + mancha(x * 0.018 + 3, 2) * 20 + mancha(x * 0.06, 9) * 5;
      for (let y = Math.round(HZ - a); y < HZ; y++) c.px(x, y, '#7e8c95');
      const b = 6 + mancha(x * 0.03 + 30, 4) * 12;
      for (let y = Math.round(HZ - b); y < HZ; y++) c.px(x, y, '#66747a');
    }
    /* cidade: prédios claros de São Paulo, sem marca nenhuma */
    const janelas = [];
    for (let i = 0, x = 96; x < W; i++) {
      const l = 7 + Math.floor(ruido(i, 11) * 13);
      const a = 8 + Math.floor(ruido(i, 12) ** 1.6 * 25);
      const k = ['#a9a698', '#b7b2a2', '#8f9293', '#9d9484', '#7f898f'][Math.floor(ruido(i, 13) * 5)];
      const y0 = HZ - a;
      c.ret(x, y0, l, a, k);
      c.ret(x + l - 2, y0, 2, a, '#747674');
      if (ruido(i, 14) > 0.5) c.ret(x + 2, y0 - 3, 4, 3, '#8a8b86');
      for (let y = y0 + 2; y < HZ - 2; y += 3) for (let u = x + 1; u < x + l - 3; u += 3) {
        c.px(u, y, '#6d747a');
        if (ruido(u, y) > 0.8) janelas.push([u, y]);
      }
      x += l + Math.floor(ruido(i, 15) * 5);
    }
    /* torre de controle */
    c.poli([[60, HZ], [63, 86], [71, 86], [74, HZ]], (x) => (x > 69 ? '#8d9090' : '#b4b5b0'));
    c.poli([[55, 86], [57, 82], [77, 82], [79, 86]], '#8a8d8d');
    c.poli([[57, 82], [54, 72], [80, 72], [77, 82]], (x) => ((x - 54) % 5 === 0 ? '#5e666a' : '#3d5560'));
    c.ret(53, 70, 28, 2, '#a5a8a6');
    c.linha(67, 70, 67, 58, '#6e7375');
    /* hangar */
    c.poli([[0, HZ + 3], [0, 106], [22, 101], [46, 107], [46, HZ + 3]], '#8f979a');
    c.poli([[0, 106], [22, 101], [46, 107], [46, 109], [22, 103], [0, 108]], '#6d7578');
    c.ret(5, 113, 35, 20, '#4c5356');
    for (let x = 5; x < 40; x += 7) c.ret(x, 113, 1, 20, '#5d6568');
    /* arvoredo na divisa */
    for (let x = 0; x < W; x++) {
      const a = 2 + Math.floor(mancha(x * 0.2, 70) * 5);
      for (let y = HZ - a + 2; y < HZ + 4; y++) c.px(x, y, ruido(x, y) > 0.6 ? '#4a5a3c' : '#3c4a33');
    }
    /* gramado, pista e taxiway */
    for (let y = HZ + 3; y < H; y++) for (let x = 0; x < W; x++) {
      const n = ruido(x >> 1, y);
      let q;
      if (y < 137 || (y >= 148 && y < 154)) q = n > 0.8 ? '#6d7a4c' : n < 0.2 ? '#4d5a38' : '#5c6942';
      else if (y < 148) q = n > 0.88 ? '#6c6f70' : n < 0.1 ? '#515455' : '#5f6263';
      else if (y < 166) q = n > 0.9 ? '#7b7d7b' : n < 0.1 ? '#5f6160' : '#6d6f6d';
      else {
        const m = mancha(x * 0.03, y * 0.09);
        q = n > 0.93 ? '#8d8c85' : n < 0.06 ? '#6c6b66' : m > 0.68 ? '#73736e' : m < 0.3 ? '#84837c' : '#7b7a74';
      }
      c.px(x, y, q);
    }
    for (let x = 0; x < W; x++) {
      c.px(x, 138, '#c8c8c0');
      c.px(x, 146, '#c8c8c0');
      if (x % 30 < 17) c.px(x, 142, '#c2c2ba');
      if (x > 130 && x < 200) c.px(x, 141 + (x % 3), '#47494a');
      c.px(x, 160, '#b3953c');
      if (x % 12 < 7) c.ret(x, 167, 1, 2, '#c4c3bb');
      c.px(x, 170, '#8e4038');
    }
    /* placas de concreto do pátio */
    for (const y of [182, 200, 224, 256]) for (let x = 0; x < W; x++) c.px(x, y, '#5f5e59');
    for (let i = -9; i <= 9; i++) c.linha(240 + i * 46, 172, 240 + i * 128, H, '#65645f');
    c.poli([[330, 172], [334, 172], [262, H], [252, H]], '#a88c3a');
    for (let i = 0; i < 9; i++) c.elipse(ruido(i, 41) * W, 186 + ruido(i, 42) * 76, 7 + ruido(i, 43) * 9, 1.6, '#64645f');
    c.graduar(NOITE);
    /* luz dos postes do pátio */
    c.acender(210, 250, 250, 62, 0.75, [1, 0.92, 0.76]);
    c.acender(440, 236, 120, 40, 0.5, [1, 0.92, 0.76]);
    t.colar(c, 0, 0);
    if (!d) {
      for (const [x, y] of janelas) t.px(x, y, ruido(x, y + 9) > 0.6 ? '#8a7447' : '#5f5238');
      for (let x = 58; x < 78; x += 1) if ((x - 54) % 5) t.ret(x, 75, 1, 4, '#4a6b62');
      t.halo(67, 77, 24, 14, '#4a6b62', 0.4);
      t.ret(5, 113, 35, 20, '#4a4130');
      for (let x = 5; x < 40; x += 7) t.ret(x, 113, 1, 20, '#2a251c');
      t.halo(22, 122, 40, 22, '#8a7447', 0.45);
      /* balizas: brancas na pista, azuis no taxiway */
      for (let x = 6; x < W; x += 26) {
        for (const y of [137, 147]) t.px(x, y, '#d8cfae'), t.halo(x, y, 4, 2.4, '#8d845f', 0.6);
      }
      for (let x = 16; x < W; x += 38) for (const y of [153, 166]) t.px(x, y, '#5f86c4'), t.halo(x, y, 5, 3, '#33507f', 0.8);
    }
    /* luzes de aproximação, junto do ponto de toque */
    for (let i = 0; i < 4; i++) t.ret(112 + i * 5, 135, 2, 1, i < 2 ? (d ? '#b9463c' : '#c0463a') : d ? '#f0ede0' : '#e2dcc4');
    return t;
  }

  /* ---------- aviões (medidas em metros; u para o nariz, v para cima, rodas em v = 0) ---------- */
  const g = (h) => noite(0.5, 0.56, 0.58, 0.64).hex(h);
  function eixo(x, y, ang, e, lado, u0) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    return (u, v) => [x + ((u - u0) * c - v * s) * e * lado + u0 * e * lado, y - ((u - u0) * s + v * c) * e];
  }
  function luzes(t, P, l, a) {
    if (tema.dia) {
      if (l % 1.4 < 0.17) t.px(...P(...a.cima), '#d0382b');
      return;
    }
    const pt = (q, c, r, k) => {
      const [x, y] = P(...q);
      t.ret(x, y, 1, 1, c);
      t.halo(x, y, r, r * 0.8, c, k);
    };
    pt(a.asa, a.lado > 0 ? '#3fae6a' : '#c0463a', 6, 0.7);
    pt(a.cauda, '#d8d3bd', 5, 0.5);
    if (l % 1.4 < 0.25) pt(a.cima, '#d0382b', 10, 0.8), pt(a.baixo, '#d0382b', 10, 0.8);
    if (a.farol) {
      const [x, y] = P(...a.farol);
      for (let i = 1; i < 74; i++) {
        const q = 0.6 + i * 0.09;
        for (let j = -Math.ceil(q); j <= q + i * 0.07; j++) t.brilho(x + i * a.lado, y + j - i * Math.sin(a.ang) * 0.8, '#d8cfae', (1 - i / 74) * 0.42 * (1 - Math.abs(j) / (q + 2)));
      }
      t.halo(x, y, 9, 7, '#f0e8cb', 1);
      t.ret(x, y, 2, 1, '#fff7dd');
    }
  }

  function jato(t, x, y, ang, e, lado, l, o) {
    const P = eixo(x, y, ang, e, lado, -1.5);
    const p = (b, pts, c) => b.poli(pts.map(([u, v]) => P(u, v)), c);
    peca(t, g('#1b1f23'), (b) => {
      if (o.trem > 0.05) for (const [u, r] of [[13.2, 0.6], [-1, 0.85], [-2.4, 0.85]]) {
        const h = 2.2 * (1 - o.trem);
        b.linha(...P(u, 1.9), ...P(u, 0.7 + h), g('#7b8084'));
        b.elipse(...P(u, r + h), r * e, r * e, g('#1d2023'));
      }
      /* deriva e estabilizador */
      p(b, [[-12, 5.3], [-16.4, 11.8], [-18.8, 11.8], [-17.6, 5]], g('#33475a'));
      p(b, [[-14.1, 8.2], [-15, 9.6], [-18.3, 9.6], [-18, 8.2]], g('#8b979e'));
      /* fuselagem */
      p(b, [[-19, 5.2], [-12, 5.7], [12, 5.7], [15.6, 5.3], [18, 4.2], [19, 3.2], [18.2, 2.4], [15, 1.8], [-8, 1.7], [-14, 2.7], [-18.6, 4.3]], g('#c9ccca'));
      p(b, [[17.8, 2.9], [18.2, 2.4], [15, 1.8], [-8, 1.7], [-14, 2.7], [-15, 3], [-8, 2.6]], g('#8f9698'));
      p(b, [[-12, 5.7], [12, 5.7], [13, 5.3], [-13, 5.3]], g('#dfe1dc'));
      p(b, [[15.2, 4.9], [16.9, 4.7], [17.5, 4.1], [15.4, 4.1]], g('#20272c'));
      for (let u = -11.6; u < 14; u += 0.72) if (Math.abs(u - 1) > 0.5) {
        const [a, c] = P(u, 4.3);
        b.px(a, c, tema.dia ? g('#5d6970') : ruido(Math.round(u * 9), 5) > 0.25 ? '#a4946a' : '#3b3a33');
      }
      for (const u of [13.6, -12.6]) b.linha(...P(u, 4.9), ...P(u, 3), g('#9aa1a3'));
      p(b, [[-15.2, 5], [-18.9, 5.5], [-20, 5.4], [-18.2, 4.6]], g('#a4aaab'));
      /* motor e asa de cá */
      p(b, [[6.6, 2.7], [6.8, 1.9], [6.2, 0.9], [3, 0.8], [1.6, 1.5], [2, 2.6]], (i, j) => g(j > P(4, 1.4)[1] ? '#73797c' : '#a9afb0'));
      p(b, [[6.8, 2.6], [6.9, 1.9], [6.4, 1], [5.8, 1], [6, 2.6]], g('#33393d'));
      p(b, [[4.6, 2.9], [-3.4, 2.5], [-8.6, 3.5], [-7.6, 3.9]], g('#7f878a'));
      p(b, [[4.6, 2.9], [-7.6, 3.9], [-7.9, 4.1], [3, 3.2]], g('#b2b8b8'));
      p(b, [[-7.4, 3.8], [-8.6, 5.3], [-9.2, 5.3], [-8.7, 3.6]], g('#33475a'));
    });
    luzes(t, P, l, { asa: [-8, 3.8], cauda: [-19, 5], cima: [0, 6], baixo: [0, 1.5], farol: [13.4, 1.8], lado, ang: ang * lado });
  }

  function jatinho(t, x, y, ang, e, lado, l, o) {
    const P = eixo(x, y, ang, e, lado, -1);
    const p = (b, pts, c) => b.poli(pts.map(([u, v]) => P(u, v)), c);
    peca(t, g('#1b1f23'), (b) => {
      if (o.trem > 0.05) for (const [u, r] of [[5.4, 0.24], [-1, 0.32]]) {
        const h = 0.8 * (1 - o.trem);
        b.linha(...P(u, 1.1), ...P(u, 0.3 + h), g('#7b8084'));
        b.elipse(...P(u, r + h), Math.max(1.2, r * e), Math.max(1.2, r * e), g('#1d2023'));
      }
      p(b, [[-4.4, 2.5], [-6.7, 4.9], [-8, 4.9], [-7, 2.3]], g('#b9bdbb'));
      p(b, [[-6.2, 5.1], [-9, 5.1], [-9, 4.8], [-6.2, 4.7]], g('#98a0a2'));
      p(b, [[-8, 2.3], [-4, 2.5], [3, 2.6], [5, 2.4], [7.2, 1.7], [8, 1.3], [7.4, 0.95], [4, 0.75], [-3, 0.75], [-6, 1.5]], g('#ced0cc'));
      p(b, [[7.6, 1.1], [7.4, 0.95], [4, 0.75], [-3, 0.75], [-6, 1.5], [-3, 1.15]], g('#8d9496'));
      p(b, [[-7, 2], [7, 1.55], [7, 1.4], [-6.6, 1.75]], g('#4b5b68'));
      p(b, [[4.6, 2.35], [5.6, 2.1], [6, 1.75], [4.5, 1.8]], g('#20272c'));
      for (let u = -1.6; u < 3.8; u += 1.05) {
        const [a, c] = P(u, 2.05);
        b.ret(a, c, Math.max(1, Math.round(e * 0.36)), Math.max(1, Math.round(e * 0.36)), tema.dia ? g('#4b565d') : '#a4946a');
      }
      p(b, [[-2.6, 2.7], [-2.6, 1.95], [-5.4, 1.95], [-5.8, 2.3], [-5.2, 2.7]], (i, j) => g(j > P(-4, 2.25)[1] ? '#7e8588' : '#adb3b3'));
      p(b, [[-2.5, 2.7], [-2.5, 1.95], [-2.9, 1.95], [-2.9, 2.7]], g('#2b3135'));
      p(b, [[1.2, 1.05], [-1.8, 0.95], [-3.6, 1.3], [-2.6, 1.45]], g('#7f878a'));
    });
    luzes(t, P, l, { asa: [-3.2, 1.4], cauda: [-8.6, 4.9], cima: [-7.4, 5.2], baixo: [0, 0.7], farol: [5.6, 0.9], lado, ang: ang * lado });
  }

  /** Quem está passando agora. */
  function trafego(l) {
    const v = [];
    if (l > 4 && l < 16.4) {
      const q = l - 4;
      const x = -76 + 22 * q + 3 * q * q;
      const s = Math.max(0, q - 5.8);
      v.push({ f: jato, x, y: PISTA - 3.4 * s * s, ang: 0.21 * suave(5.1, 7, q), e: 3.2, lado: 1, trem: 1 - suave(7.6, 9.4, q) });
    }
    if (l > 20 && l < 41.4) {
      const q = l - 26; /* q = 0 é o toque */
      let x;
      let y = PISTA;
      if (q < 0) {
        x = 178 + 45 * q;
        y = PISTA + 7.6 * q - 0.5 * Math.min(0, q + 1) ** 2 + 2.6 * suave(-1.6, 0, q) * (q < 0 ? Math.min(1, -q) : 0);
      } else x = q < 9 ? 178 + 45 * q - 1.45 * q * q : 465.5 + 18.9 * (q - 9);
      v.push({ f: jato, x, y, ang: 0.075 * (1 - suave(0.5, 2.4, q)), e: 3.2, lado: 1, trem: 1 });
    }
    if (l > 43 && l < 63.5) v.push({ f: jatinho, x: 534 - 30 * (l - 43), y: TAXI, ang: 0, e: 5.6, lado: -1, trem: 1 });
    if (l > 66 && l < 75.6) {
      const q = l - 66;
      const s = Math.max(0, q - 3.4);
      v.push({ f: jatinho, x: -36 + 30 * q + 3.6 * q * q, y: PISTA - 4.3 * s * s, ang: 0.24 * suave(2.9, 4.4, q), e: 3.7, lado: 1, trem: 1 - suave(4.4, 5.6, q) });
    }
    return v;
  }

  function fumacaDoToque(t, l) {
    const d = l - 26;
    if (d < 0 || d > 2.6) return;
    for (let i = 0; i < 12; i++) {
      const x = 176 + ruido(i, 51) * 22 + d * (6 + ruido(i, 52) * 9);
      const y = PISTA - 1 - ruido(i, 53) * 3 - d * 2.4;
      const r = 2.4 + d * 3;
      for (let j = -Math.ceil(r * 0.6); j <= r * 0.6; j++) for (let k = -Math.ceil(r); k <= r; k++) {
        const q = Math.hypot(k / r, j / (r * 0.6));
        if (q < 1) t.brilho(Math.round(x) + k, Math.round(y) + j, tema.dia ? '#e4e4dd' : '#85867f', 0.6 * (1 - d / 2.6) * (1 - q));
      }
    }
  }

  /** Trator de bagagem com duas carretas, na beira do pátio. */
  function trator(t, l) {
    if (l < 15 || l > 33) return;
    const x = Math.round(500 - 33 * (l - 15));
    const y = 171;
    peca(t, CONT, (b) => {
      b.ret(x, y - 9, 17, 6, g('#b7a24e'));
      b.ret(x + 8, y - 17, 8, 1, g('#8d9294'));
      b.ret(x + 8, y - 17, 1, 8, g('#5a6064'));
      b.ret(x + 15, y - 17, 1, 8, g('#5a6064'));
      b.ret(x + 11, y - 14, 3, 5, g('#3a4a5a'));
      b.ret(x + 11, y - 16, 2, 2, g('#a07a5c'));
      for (const k of [22, 45]) {
        b.ret(x + k, y - 5, 19, 2, g('#7f8587'));
        b.ret(x + k + 1, y - 11, 7, 6, g(k === 22 ? '#5a4636' : '#39434c'));
        b.ret(x + k + 9, y - 13, 8, 8, g(k === 22 ? '#3c4650' : '#6b5a48'));
        b.ret(x + k - 5, y - 4, 5, 1, g('#5a6064'));
      }
      for (const k of [3, 13, 25, 37, 48, 60]) b.elipse(x + k, y - 2, 2, 2, '#121416');
    });
    if (!tema.dia) t.halo(x - 4, y - 5, 16, 6, '#d8cfae', 0.6), t.px(x, y - 6, '#fff2cf');
    if (l % 1.6 < 0.4) t.ret(x + 11, y - 19, 2, 1, '#c98a2f'), t.halo(x + 11, y - 19, 9, 6, '#a06a22', 0.7);
  }

  /* ---------- a viatura, por trás, cortada pela borda da tela ---------- */
  const VX = 474;
  const VY = 245;
  function montarViatura() {
    const t = new Tela(W, H);
    tema.clarear = true;
    const AM = '#957529';
    const X = (u) => VX + u;
    const Y = (v) => VY - v;
    const q = (b, l, c) => b.poli(l.map(([u, v]) => [X(u), Y(v)]), c);
    for (let i = -76; i < 30; i++) for (let j = -4; j <= 4; j++) t.px(X(i), VY + j, Math.abs(j) < 4 - Math.max(0, -i - 64) / 3 ? '#08090a' : null || '#0b0c0e');
    t.limpar();
    peca(t, CONT, (b) => {
      /* pneus e parte de baixo */
      for (const u of [-59, 42]) {
        b.ret(X(u), Y(27), 18, 27, '#0c0d0f');
        for (let k = 0; k < 9; k++) b.ret(X(u) + 1, Y(25 - k * 3), 16, 1, '#1a1c1f');
      }
      q(b, [[-44, 22], [44, 22], [44, 14], [-44, 14]], '#0a0b0c');
      b.ret(X(-30), Y(17), 9, 4, '#3a3d40');
      /* carroceria preta com o reflexo do pátio */
      q(b, [[-66, 24], [-68, 44], [-67, 66], [-62, 78], [62, 78], [67, 66], [68, 44], [66, 24]], (x, y) => {
        const v = VY - y;
        const u = x - VX;
        if (u < -64) return '#3a3f44';
        if (v > 75) return '#34393d';
        if (v > 70) return '#1f2326';
        return v > 60 && u < -48 ? '#1a1d20' : v > 44 ? '#14171a' : '#101214';
      });
      /* cabine */
      q(b, [[-62, 77], [-56, 100], [-48, 119], [-42, 123], [42, 123], [48, 119], [56, 100], [62, 77]], (x, y) => (VY - y > 119 ? '#3b4045' : x - VX < -55 + (VY - y - 77) * 0.3 ? '#2b3034' : '#121517'));
      /* vidro traseiro, com a pista refletida */
      q(b, [[-50, 80], [-44, 104], [-39, 114], [39, 114], [44, 104], [50, 80]], (x, y) => {
        const v = VY - y;
        const w = x - VX + v * 0.7;
        if (w > 20 && w < 31) return '#2f383e';
        if (w > 34 && w < 38) return '#2a3238';
        return v > 104 ? '#1f272c' : v > 92 ? '#181e22' : '#12171a';
      });
      b.ret(X(-40), Y(118), 80, 3, '#22262a');
      b.ret(X(-10), Y(117), 20, 2, '#7a2320');
      b.linha(X(-22), Y(84), X(8), Y(82), '#08090a', 2);
      /* faixas amarelas inclinadas sob o vidro */
      for (let k = -50; k < 50; k += 13) q(b, [[k, 74], [k + 7, 74], [k + 4, 78], [k - 3, 78]], AM);
      /* lanterna */
      q(b, [[-67, 76], [-50, 74], [-51, 60], [-67, 58]], (x, y) => {
        const v = VY - y;
        return x === X(-66) ? '#b0483e' : v > 70 ? '#8e2a25' : v > 65 ? (x < X(-58) ? '#8e2a25' : '#8f8f8a') : '#6d1f1c';
      });
      /* friso cromado e placa sem número */
      b.ret(X(-36), Y(69), 72, 4, '#8d9294');
      b.ret(X(-36), Y(69), 72, 1, '#b8bcbc');
      b.ret(X(-17), Y(60), 34, 12, '#a9aca9');
      b.ret(X(-17), Y(60), 34, 3, '#2c4468');
      b.ret(X(-13), Y(54), 26, 3, '#7f8381');
      /* identificação */
      b.texto('POLÍCIA', X(-61), Y(57), AM);
      b.texto('FEDERAL', X(-62), Y(50), AM, F5);
      /* para-choque zebrado */
      q(b, [[-67, 41], [67, 41], [66, 24], [-66, 24]], (x, y) => ((x - VX + 400 + (VY - y)) % 22 < 11 ? (VY - y > 39 ? '#ab8733' : AM) : '#141618'));
      b.ret(X(-67), Y(42), 134, 1, '#33383c');
      b.ret(X(-56), Y(36), 12, 4, '#6d1f1c');
      /* retrovisor */
      q(b, [[-75, 90], [-66, 88], [-64, 79], [-74, 80]], '#1c2023');
      b.linha(X(-75), Y(90), X(-67), Y(88), '#4a5056');
      /* giroflex e antena */
      b.ret(X(-30), Y(126), 5, 3, '#1a1c1f');
      b.ret(X(-38), Y(133), 76, 7, '#5f3a1a');
      b.ret(X(-38), Y(133), 76, 1, '#a8a294');
      b.ret(X(-38), Y(127), 76, 1, '#1a1c1f');
      for (let u = -38; u < 38; u += 9) b.ret(X(u), Y(133), 1, 7, '#2a2016');
    }, SOL, 0.5);
    t.linha(X(-20), Y(123), X(-22), Y(156), '#1b1e21');
    tema.clarear = false;
    return t;
  }

  function carro(t, l) {
    for (let i = -78; i < 10; i++) for (let j = -5; j <= 5; j++) t.brilho(VX + i, VY + j, '#050607', 0.95 * Math.min(1, (i + 80) / 14) * (1 - Math.abs(j) / 6));
    t.colar(viatura, 0, 0);
    /* giroflex em pulso lento, sem piscada forte */
    const k = 0.5 + 0.5 * Math.sin(l * Math.PI * 0.7);
    for (let u = -37; u < 7; u++) if ((u + 38) % 9) for (let v = 128; v < 132; v++) t.brilho(VX + u, VY - v, u < -12 ? '#d08a35' : '#b5382e', 0.25 + 0.6 * (u < -12 ? k : 1 - k));
    t.halo(VX - 24, VY - 130, 40, 18, '#a86a26', 0.5 * k);
    t.halo(VX - 2, VY - 130, 34, 16, '#8a2a22', 0.45 * (1 - k));
    t.halo(VX - 59, VY - 67, 12, 9, '#7a211c', 0.45);
  }

  /* ---------- gente ---------- */
  const S = 1.1;
  function dobra(x0, y0, x1, y1, a, b, s) {
    const d = limita(Math.hypot(x1 - x0, y1 - y0), Math.abs(a - b) + 0.1, a + b - 0.05);
    const th = Math.atan2(y1 - y0, x1 - x0) + s * Math.acos((a * a + d * d - b * b) / (2 * a * d));
    return [x0 + a * Math.cos(th), y0 + a * Math.sin(th)];
  }

  /** Cabeça vista de trás; g de -1 (perfil para a esquerda) a 1 (perfil para a direita). */
  function cabeca(b, cx, cy, giro, bone, cabelo) {
    const s = giro < 0 ? -1 : 1;
    const a = Math.abs(giro);
    peca(b, CONT, (k) => {
      const q = (l, c) => k.poli(l.map(([u, v]) => [cx + u * s, cy + v]), c);
      const perfil = a > 0.62;
      const meio = a > 0.22;
      /* crânio e, conforme gira, a face */
      k.elipse(cx, cy, perfil ? 7.6 : 7, 8.8, (x) => PELE[(x - cx) > 3 ? 3 : (x - cx) < -4 ? 1 : 2]);
      if (perfil) {
        q([[1, -4], [7.4, -4.6], [7.8, -1.4], [9.8, 1], [8, 2.2], [8.2, 4.4], [6.8, 7.6], [1, 8]], PELE[2]);
        k.ret(cx + 5 * s, cy - 2, 2, 1, '#1d1511');
        k.ret(cx + 6 * s, cy + 4, 2, 1, PELE[1]);
        q([[2.4, 4], [7, 5], [6.6, 8], [1, 8]], PELE[1]);
      } else if (meio) q([[5, -3], [8, -2], [8.4, 2], [7, 6], [4, 7]], PELE[2]);
      /* cabelo curto, com a nuca marcada */
      const h = cabelo;
      if (perfil) q([[-8, -3], [-6, -8], [0, -10], [6, -8], [7.4, -5], [2, -4], [1, 1], [-3, 2], [-5, 5], [-7.6, 2]], (x, y) => h[ruido(x, y) > 0.7 ? 2 : y < cy - 6 ? 2 : 1]);
      else q([[-7.4, 1], [-7.4, -4], [-4, -9], [0, -10], [4, -9], [7.4, -4], [7.4, 1], [5, 5], [-5, 5]], (x, y) => h[y > cy + 2 && ruido(x, y) > 0.5 ? 0 : ruido(x, y) > 0.75 || x > cx + 4 ? 2 : 1]);
      /* orelhas */
      if (perfil) k.ret(cx - 1 * s, cy - 1, 2, 4, PELE[3]), k.px(cx - 1 * s, cy, PELE[1]);
      else {
        const o = meio ? 3 * s : 0;
        if (!meio || s > 0) k.ret(cx - 8 + (o > 0 ? 3 : 0), cy - 1, 2, 4, PELE[2]);
        if (!meio || s < 0) k.ret(cx + 7 + (o < 0 ? -3 : 0), cy - 1, 2, 4, PELE[3]);
      }
      if (bone) {
        q([[-8, -1], [-8, -5], [-5, -10], [0, -11.4], [5, -10], [8, -5], [8, -2]], (x, y) => PRETO[y < cy - 8 ? 4 : x > cx + 3 ? 3 : 2]);
        if (perfil) q([[6, -4], [15, -2.4], [14, -0.8], [6, -1.6]], PRETO[3]);
        else if (meio) q([[6, -4], [11, -3], [10, -1], [6, -1.4]], PRETO[3]);
        else {
          k.elipse(cx, cy - 2, 3.4, 2.4, h[1]);
          k.ret(cx - 3, cy - 1, 7, 1, PRETO[3]);
        }
      }
    });
  }

  /** Policial de costas. `o`: k9, giro, resp, peso, e/d (mãos esquerda e direita, em unidades do corpo). */
  function policial(t, x, y, o) {
    for (let i = -34; i <= 34; i++) for (let j = -4; j <= 5; j++) t.brilho(x + i, y + j - 1, '#050607', 0.9 * (1 - Math.hypot(i / 36, j / 5.6)));
    const calca = CALCA;
    const camisa = PRETO;
    /* na meia-volta o corpo estreita, antes de ficar de lado */
    const est = o.meia ? 0.62 : 1;
    const Y = (v) => y - v * S;
    const X = (u) => x + u * S * est;
    const pq = o.peso * 1.6; /* quadril */
    const po = o.peso * 0.8 + (o.inclina || 0) * 11; /* ombros */
    const R = o.resp - (o.inclina || 0) * 5;
    peca(t, CONT, (b) => {
      const m = (k, u0, v0, r0, u1, v1, r1, p, d) => k.membro(X(u0), Y(v0), r0 * S, X(u1), Y(v1), r1 * S, p, d);
      /* mãos que ficam na frente do corpo entram antes do tronco */
      const braco = (l, mao, vira, frente) => {
        const sx = X(l * 14.6 + po);
        const sy = Y(94 + R);
        let mx = X(mao[0]);
        let my = Y(mao[1]);
        const d = Math.hypot(mx - sx, my - sy) / (40 * S);
        if (d > 1) (mx = sx + (mx - sx) / d), (my = sy + (my - sy) / d);
        const [ex, ey] = dobra(sx, sy, mx, my, 21 * S, 20 * S, vira);
        const antes = (k) => {
          k.membro(ex, ey, 3.9 * S, mx, my, 2.8 * S, PELE, 0.3);
          k.bola(mx + (mx - ex) * 0.06, my + (my - ey) * 0.08, 3.3 * S, 3.4 * S, PELE);
          if (l < 0 && !frente) k.ret(mx - 3 + (ex - mx) * 0.16, my + (ey - my) * 0.2, 6, 2, PRETO[2]);
        };
        const alto = (k) => {
          k.membro(sx, sy, 5.4 * S, ex, ey, 4.2 * S, PELE, 0.3);
          k.membro(sx, sy, 6 * S, sx + (ex - sx) * 0.62, sy + (ey - sy) * 0.62, 5.6 * S, camisa, 0.5);
        };
        return [() => peca(b, JUNTA, antes), () => peca(b, JUNTA, alto)];
      };
      const [aE, hE] = braco(-1, o.e, o.viraE || 1, o.eFrente);
      const [aD, hD] = braco(1, o.d, o.viraD || -1, o.dFrente);
      if (o.eFrente) aE();
      if (o.dFrente) aD();

      /* pernas */
      for (const l of [-1, 1])
        peca(b, JUNTA, (k) => {
          const bota = TENIS;
          m(k, 10 * l, 4, 3.6, 13.4 * l, 2.6, 3, bota);
          m(k, 10 * l, 11, 4, 10.2 * l, 4, 3.8, bota);
          m(k, 5.4 * l + pq, 58, 8.4, 8.6 * l + pq * 0.5, 32, 6.4, calca, 0.5);
          m(k, 8.6 * l + pq * 0.5, 32, 6.4, 10 * l, 11, 4.9, calca, 0.7);
        });
      b.ret(X(-11 + pq), Y(54), 8, 9, CALCA[1]);
      b.ret(X(4 + pq), Y(54), 8, 9, CALCA[1]);
      peca(b, JUNTA, (k) => k.ret(X(-17 + pq), Y(44), 5, 11, CALCA[2]));
      peca(b, JUNTA, (k) => k.ret(X(13 + pq), Y(44), 5, 11, CALCA[3]));

      /* camiseta: ombros largos, cintura solta */
      peca(b, JUNTA, (k) =>
        k.poli([[X(-7 + po), Y(102 + R)], [X(7 + po), Y(102 + R)], [X(17 + po), Y(97 + R)], [X(16.4 + po), Y(84)], [X(13 + pq), Y(68)], [X(13.4 + pq), Y(57)], [X(-13.4 + pq), Y(57)], [X(-13 + pq), Y(68)], [X(-16.4 + po), Y(84)], [X(-17 + po), Y(97 + R)]], (i, j) => {
          const u = (i - x) / S;
          const v = (y - j) / S;
          let n = u < -11 ? 1 : u > 10 ? 3 : 2;
          if (v > 99 + R) n = Math.min(4, n + 1);
          if (Math.abs(u) < 1.2 && v < 84 && v > 64) n -= 1;
          const w = Math.sin(u * 0.5 + v * 0.75);
          if (v < 72 && w > 0.86) n -= 1;
          if (v < 72 && w < -0.93) n += 1;
          return camisa[limita(n, 0, 4)];
        })
      );
      hE();
      hD();
      /* costas: a identificação */
      const cor = '#b18c33';
      const e = (s, v, f) => b.texto(s, Math.round(X(misto(pq, po, limita((v - 60) / 34, 0, 1))) - b.largura(s, f) / 2), Math.round(Y(v + R)), cor, f);
      if (o.meia) void e;
      else if (o.k9) e('POLÍCIA', 90), e('FEDERAL', 83.4), e('K-9', 76.6, F5);
      else e('POLÍCIA', 90), e('FEDERAL', 83.4);
      /* cinto, algemas, porta-carregador e coldre */
      peca(b, CONT, (k) => {
        const c = PRETO;
        k.ret(X(-13.4 + pq), Y(60), 30, 4, c[2]);
        k.ret(X(-13.4 + pq), Y(60), 30, 1, c[4]);
        if (o.k9) {
          k.ret(X(-19 + pq), Y(64), 10, 12, c[2]);
          k.ret(X(-19 + pq), Y(64), 10, 2, c[4]);
          k.ret(X(-3 + pq), Y(61), 7, 7, c[1]);
        } else {
          k.ret(X(-12 + pq), Y(62), 5, 8, c[2]);
          k.ret(X(-6 + pq), Y(62), 5, 8, c[2]);
          k.ret(X(-12 + pq), Y(62), 11, 1, c[4]);
          k.elipse(X(4 + pq), Y(58), 2.6, 2.6, '#4d5257');
          k.elipse(X(4 + pq), Y(58), 1.2, 1.2, PRETO[1]);
        }
      });
      peca(b, CONT, (k) => {
        const u = o.k9 ? 12 : -18;
        k.poli([[X(u + pq), Y(60)], [X(u + 6 + pq), Y(60)], [X(u + 5 + pq), Y(45)], [X(u + 1 + pq), Y(45)]], PRETO[2]);
        k.ret(X(u + 1 + pq), Y(65), 5, 6, PRETO[3]);
        k.ret(X(u + 1 + pq), Y(65), 5, 1, PRETO[4]);
      });

      /* pescoço e cabeça */
      const cx = Math.round(X(po + o.giro * 1.2));
      m(b, po, 101 + R, 5, po + o.giro, 107 + R, 4.6, PELE);
      b.ret(X(po) - 6, Math.round(Y(103 + R)), 13, 2, camisa[3]);
      cabeca(b, cx, Math.round(Y(113.6 + R)), o.giro, !o.k9, o.k9 ? ['#6b4d3a', '#2c2119', '#3d2f25'] : ['#4a3528', '#17130f', '#251e18']);

      if (!o.eFrente) aE();
      if (!o.dFrente) aD();
    }, SOL, 0.7);
  }

  /** O mesmo policial de lado; a mão leva o rádio à boca. `sobe` de 0 (braço solto) a 1 (falando). */
  const lateral = new Tela(130, 170);
  function deLado(t, x, y, lado, o) {
    for (let i = -24; i <= 24; i++) for (let j = -4; j <= 5; j++) t.brilho(x + i, y + j - 1, '#050607', 0.9 * (1 - Math.hypot(i / 26, j / 5.6)));
    const x0 = 60;
    const y0 = 160;
    const X = (u) => x0 + u * S;
    const Y = (v) => y0 - v * S;
    const R = o.resp;
    lateral.limpar();
    peca(lateral, CONT, (b) => {
      const m = (k, u0, v0, r0, u1, v1, r1, p, d) => k.membro(X(u0), Y(v0), r0 * S, X(u1), Y(v1), r1 * S, p, d);
      const longe = CALCA.map((_, i) => CALCA[Math.max(0, i - 1)]);
      const perna = (q, j, p, pal) => peca(b, JUNTA, (k) => {
        m(k, p, 4, 3.8, p + 9, 2.8, 2.9, TENIS);
        m(k, p, 11, 4, p, 4, 3.9, TENIS);
        m(k, q, 58, 8.6, j, 32, 6.6, pal, 0.5);
        m(k, j, 32, 6.6, p, 11, 4.9, pal, 0.7);
      });
      perna(1.5, 5, 5, longe);
      perna(-1, 0.5, -4, CALCA);
      /* tronco de perfil: peito à frente, costas quase retas */
      peca(b, JUNTA, (k) => k.poli([[-6, 102 + R], [4, 102 + R], [8.4, 97 + R], [11, 89 + R], [11, 78], [9.6, 67], [9.6, 57], [-9.4, 57], [-8.6, 68], [-10.8, 82], [-11, 92 + R], [-9, 99 + R]].map(([u, v]) => [X(u), Y(v)]), (i, j) => {
        const u = (i - x0) / S;
        const v = (y0 - j) / S;
        let n = u > 7 ? 3 : u < -7 ? 1 : 2;
        if (v < 72 && Math.sin(u * 0.6 + v * 0.8) > 0.88) n -= 1;
        return PRETO[n];
      }));
      /* emblema amarelo no peito, visto de quina */
      b.ret(X(8), Y(91 + R), 2, 4, '#b18c33');
      peca(b, CONT, (k) => {
        k.ret(X(-9.6), Y(60), 21, 4, PRETO[2]);
        k.ret(X(-9.6), Y(60), 21, 1, PRETO[4]);
        k.poli([[X(-4), Y(60)], [X(3), Y(60)], [X(2), Y(44)], [X(-3), Y(44)]], PRETO[2]);
        k.ret(X(-4), Y(65), 6, 6, PRETO[3]);
        k.ret(X(-4), Y(65), 6, 1, PRETO[4]);
      });
      m(b, -1, 101 + R, 5, 1.6, 107 + R, 4.6, PELE);
      b.ret(X(-6), Math.round(Y(103 + R)), 12, 2, PRETO[3]);
      cabeca(b, Math.round(X(2)), Math.round(Y(113.6 + R)), 1, !o.k9, o.k9 ? ['#6b4d3a', '#2c2119', '#3d2f25'] : ['#4a3528', '#17130f', '#251e18']);
      if (o.cafe && o.fala) b.ret(X(2) + 6, Math.round(Y(113.6 + R)) + 4, 2, 2, PELE[0]);
      /* braço: o cotovelo sai para a frente e para baixo, como num braço de verdade */
      const om = [X(-1.5), Y(93 + R)];
      const mao = o.cafe ? [X(misto(17, 14.5, o.sobe)), Y(misto(80, 101, o.sobe) + R)] : [X(misto(3, 13.5, o.sobe) + 5 * Math.sin(o.sobe * Math.PI)), Y(misto(55, 105 + R, o.sobe))];
      const [ex, ey] = dobra(om[0], om[1], mao[0], mao[1], 20 * S, 19 * S, o.sobe < 0.02 ? 1 : 1);
      if (o.cafe) peca(b, CONT, (k) => copo(k, mao[0] + 1, mao[1] - 3));
      else if (o.sobe > 0.3) peca(b, CONT, (k) => {
        const gx = Math.round(mao[0]);
        const gy = Math.round(mao[1]);
        k.ret(gx - 2, gy - 8, 5, 12, PRETO[3]);
        k.ret(gx - 2, gy - 8, 5, 1, PRETO[4]);
        k.ret(gx + 1, gy - 15, 1, 7, PRETO[2]);
        k.ret(gx - 2, gy - 6, 1, 4, PRETO[1]);
        k.px(gx - 1, gy - 9, o.fala ? '#d0382b' : '#3fae6a');
      });
      peca(b, JUNTA, (k) => {
        k.membro(ex, ey, 3.9 * S, mao[0], mao[1], 2.8 * S, PELE, 0.3);
        k.bola(mao[0], mao[1], 3.3 * S, 3.3 * S, PELE);
        k.ret(misto(mao[0], ex, 0.22) - 2, misto(mao[1], ey, 0.22) - 2, 5, 3, PRETO[2]);
      });
      peca(b, JUNTA, (k) => {
        k.membro(om[0], om[1], 5.2 * S, ex, ey, 4.2 * S, PELE, 0.3);
        k.membro(om[0], om[1], 6.2 * S, misto(om[0], ex, 0.62), misto(om[1], ey, 0.62), 5.7 * S, PRETO, 0.5);
      });
    }, SOL, 0.7);
    for (let j = Math.max(0, lateral.y0); j <= lateral.y1; j++) for (let i = lateral.x0; i <= lateral.x1; i++) {
      const c = lateral.ler(i, j);
      if (c) t.px(x + (i - x0) * lado, y + j - y0, c);
    }
  }

  /* ---------- o cão ---------- */
  /** Pastor de perfil. `p` de 0 (sentado) a 1 (de pé), `fareja` abaixa a cabeça, `giro` é para onde olha. */
  function cao(t, x, y, o) {
    const p = o.pe;
    const L = (a, b) => [misto(a[0], b[0], p), misto(a[1], b[1], p)];
    const quadril = L([-15, 14], [-24, 41]);
    const ombro = L([7, 38], [16, 43]);
    const base = [ombro[0] + 5, ombro[1] + 9];
    const cab = [misto(misto(15, 27, p), 41, o.fareja), misto(misto(61, 64, p), 12 + o.cheira, o.fareja)];
    const X = (u) => x + u;
    const Y = (v) => y - v;
    for (let i = -44; i <= 34; i++) for (let j = -3; j <= 4; j++) t.brilho(x + i, y + j, '#050607', 0.9 * (1 - Math.hypot((i + 5) / 40, j / 4.6)));
    peca(t, CONT, (b) => {
      const m = (k, a, r, c, r2, pal, d) => k.membro(X(a[0]), Y(a[1]), r, X(c[0]), Y(c[1]), r2, pal, d);
      const sombra = FULVO.map((_, i) => FULVO[Math.max(0, i - 1)]);
      /* cauda */
      peca(b, JUNTA, (k) => {
        const a = L([-24, 8], [-32, 40]);
        const c = L([-34, 3], [-39, 27]);
        const d = L([-44, 3 + o.rabo * 3], [-40 + o.rabo * 5, 14]);
        m(k, a, 4.4, c, 4, MANTO);
        m(k, c, 4, d, 2.2, [MANTO[1], MANTO[2], FULVO[1], FULVO[2]]);
      });
      /* patas de lá */
      const tras = (k, dx, pal) => {
        const a = [quadril[0] + 2, quadril[1] - 1];
        const j = L([3, 17], [-17, 25]);
        const h = L([-9, 5], [-30, 14]);
        const f = L([4, 2], [-27, 2]);
        m(k, [a[0] + dx, a[1]], 9.4, [j[0] + dx, j[1]], 6, pal);
        m(k, [j[0] + dx, j[1]], 5.4, [h[0] + dx, h[1]], 3.4, pal);
        m(k, [h[0] + dx, h[1]], 3.2, [f[0] + dx, f[1]], 2.7, pal);
        m(k, [f[0] + dx, 2], 2.6, [f[0] + dx + 4, 1.8], 2.2, pal);
      };
      const frente = (k, dx, pal) => {
        const o1 = [ombro[0] + 3 + dx, ombro[1] - 5];
        const c = [ombro[0] + 2 + dx, misto(20, 24, p)];
        const f = [misto(11, 18, p) + dx, 3];
        m(k, o1, 6.4, c, 4, pal);
        m(k, c, 3.8, f, 2.7, pal);
        m(k, [f[0], 2], 2.6, [f[0] + 4, 1.8], 2.2, pal);
      };
      peca(b, JUNTA, (k) => tras(k, 5, sombra));
      peca(b, JUNTA, (k) => frente(k, 5, sombra));
      /* tronco: manto preto em cima, fulvo embaixo */
      peca(b, JUNTA, (k) => {
        const ax = ombro[0] - quadril[0];
        const ay = ombro[1] - quadril[1];
        const n = Math.hypot(ax, ay);
        const pal = (i, _l, s) => {
          void s;
          return FULVO[i];
        };
        k.membro(X(quadril[0]), Y(quadril[1]), misto(12.4, 9.4, p), X(ombro[0]), Y(ombro[1]), 11.6, pal, 0.2);
        for (let j = Math.floor(Y(ombro[1]) - 14); j < y; j++) for (let i = Math.floor(X(quadril[0]) - 15); i < X(ombro[0]) + 14; i++) {
          if (!k.ler(i, j)) continue;
          const u = i - x - quadril[0];
          const v = y - j - quadril[1];
          const lado = (ax * v - ay * u) / n;
          if (lado > -1.5 + ruido(i >> 1, j >> 1) * 3) k.px(i, j, MANTO[lado > 8 ? 4 : lado > 5 ? 3 : ruido(i, j) > 0.7 ? 3 : 2]);
        }
      });
      /* pescoço */
      peca(b, JUNTA, (k) => m(k, [ombro[0] + 2, ombro[1] + 2], 9.6, [misto(cab[0] - 3, cab[0] - 7, o.fareja), cab[1] - misto(3, -3, o.fareja)], 6.6, (i, a) => (a < 1 ? MANTO : FULVO)[i], 0.2));
      peca(b, JUNTA, (k) => tras(k, 0, FULVO));
      peca(b, JUNTA, (k) => frente(k, 0, FULVO));
      /* peitoral preto com a bandeira */
      peca(b, CONT, (k) => {
        const c = [misto(ombro[0], quadril[0], 0.3), misto(ombro[1], quadril[1], 0.3)];
        const a = Math.atan2(ombro[1] - quadril[1], ombro[0] - quadril[0]);
        const P = (u, v) => [X(c[0] + u * Math.cos(a) - v * Math.sin(a)), Y(c[1] + u * Math.sin(a) + v * Math.cos(a))];
        k.poli([P(-9, 12), P(9, 12), P(14, 4), P(10, -4), P(4, -11), P(-3, -11), P(-6, -3), P(-10, 2)], (i, j) => PRETO[ruido(i, j) > 0.9 ? 3 : 2]);
        k.linha(...P(-9, 11), ...P(9, 11), PRETO[4]);
        const [fx, fy] = P(-3, 4).map(Math.round);
        k.ret(fx - 3, fy - 2, 8, 6, '#2f6b45');
        k.ret(fx - 1, fy - 1, 4, 4, '#a98f36');
        k.ret(fx, fy, 2, 2, '#2c4468');
        k.linha(...P(-6, 14), ...P(4, 14), PRETO[3], 2);
      });
      const col = [misto(ombro[0] + 7, ombro[0] + 14, o.fareja), misto(ombro[1] + 12, ombro[1] - 4, o.fareja)];
      b.linha(X(col[0] - 7), Y(col[1] + 3), X(col[0] + 5), Y(col[1] - 3), PRETO[0], 3);
      b.px(X(col[0] - 2), Y(col[1] + 1), '#8d9294');
      o.coleira = [X(col[0] - 5), Y(col[1] + 2)];
      void base;

      /* cabeça: perfil para um lado, nuca, perfil para o outro */
      const s = o.giro < 0 ? -1 : 1;
      const cx = Math.round(X(cab[0]));
      const cy = Math.round(Y(cab[1]));
      const inc = 0.95 * o.fareja;
      const G = (u, v) => [cx + (u * Math.cos(inc) - v * Math.sin(inc)) * s, cy + u * Math.sin(inc) + v * Math.cos(inc)];
      peca(b, CONT, (k) => {
        const q = (l, c) => k.poli(l.map(([u, v]) => G(u, v)), c);
        const or = o.orelha;
        if (Math.abs(o.giro) > 0.25 || o.fareja > 0.1) {
          q([[-1, -5], [1 - or * 5, -16 + or * 5], [5, -5]], MANTO[1]);
          k.elipse(cx, cy, 7.4, 6.8, (x2, y2) => (y2 < cy - 2 ? MANTO[3] : FULVO[3]));
          q([[4, -4], [9, -2.6], [16, -0.6], [16.4, 2], [14, 4], [5, 5.6]], (x2, y2) => (y2 < cy + 1 ? MANTO[2] : MANTO[1]));
          q([[3, 1], [7, 2], [6, 6], [0, 7]], FULVO[2]);
          k.ret(...G(s > 0 ? 15 : 16, -1), 2, 2, '#050505');
          k.ret(...G(5, -2), 2, 1, '#0a0806');
          k.px(...G(5, -3), '#8a6a45');
          if (o.lingua > 0.3) {
            q([[5, 5], [13, 4], [11, 7.6], [5, 7.4]], MANTO[1]);
            q([[9, 4.6], [12.6, 4.4], [13, 8 + o.lingua * 2], [10.4, 8.4 + o.lingua * 2]], '#8e4a4a');
          }
          q([[-6, -3], [-5 - or * 5, -16.4 + or * 6], [1, -6]], MANTO[2]);
          q([[-4.6, -5], [-4.4 - or * 4, -13 + or * 5], [-1, -6]], '#4a352a');
        } else {
          for (const l of [-1, 1]) {
            q([[l * 2, -5], [l * (5.4 + or * 4), -16 + or * 6], [l * 7.4, -4]], MANTO[2]);
          }
          k.elipse(cx, cy, 7.6, 7, (x2, y2) => MANTO[y2 < cy - 3 ? 3 : 2]);
          k.elipse(cx, cy + 5, 6, 3, FULVO[2]);
        }
      });
    }, SOL, 0.6);
  }

  function guia(t, a, b, folga) {
    for (let i = 0; i <= 40; i++) {
      const k = i / 40;
      const x = misto(a[0], b[0], k);
      const y = misto(a[1], b[1], k) + Math.sin(k * Math.PI) * folga;
      t.ret(x, y, 1, 2, '#0b0c0e');
      t.px(x, y - 1, '#4a4f55');
    }
  }

  /* ---------- roteiro ---------- */
  const HX = 141;
  const DX = 194;
  const AX = 296;
  const Y0 = 256;
  /** Para onde a cabeça vira: segue o avião da vez e volta aos poucos. */
  function olhar(l, x0, atraso) {
    const q = l - atraso;
    const eventos = [[4.4, 16], [20.6, 39], [45.5, 62.5], [66.6, 75]];
    let v = 0;
    for (const [a, b] of eventos) {
      const w = pulso(a, b, q, 1);
      if (w > 0) {
        const alvo = trafego(q)[0];
        if (alvo) v += w * limita((alvo.x - x0) / 150, -1, 1);
      }
    }
    return v;
  }

  const cena = {
    nome: 'PF no aeroporto',
    detalhe: 'Polícia Federal · dupla e cão K-9 na beira da pista',
    relogio: { x: 240, y: 9, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#94907d' },
    foco: [140, 340, 214], /* em pé: de onde a onde a vista passeia e onde para no café */
    evento: { nome: 'Ver o pouso', em: 19.5, periodo: PERIODO },
    iniciar() {
      fundo = montarFundo();
      viatura = montarViatura();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      if (cafe) tempo += s;
      const passo = Math.floor(tempo * 12) / 12;
      const l = ((passo % PERIODO) + PERIODO) % PERIODO;
      t.d.set(fundo.d);
      t.x0 = 0;
      t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      /* luz da torre e um avião alto, só um ponto */
      if (l % 2 < 0.5) t.ret(67, 57, 1, 1, '#d0382b'), t.halo(67, 57, 7, 6, '#a02c24', 0.8);
      if (l > 44 && l < 78) {
        const x = 470 - (l - 44) * 14;
        t.px(x, 66 - (l - 44) * 0.35, tema.dia ? '#f4f6f4' : '#8f948f');
        if (!tema.dia && l % 2 < 0.25) t.px(x + 1, 66 - (l - 44) * 0.35, '#d0382b');
      }
      for (const a of trafego(l)) {
        if (a.f === jato || a.y < TAXI) a.f(t, a.x, a.y, a.ang, a.e, a.lado, l, a);
      }
      fumacaDoToque(t, l);
      for (const a of trafego(l)) if (a.y === TAXI) a.f(t, a.x, a.y, a.ang, a.e, a.lado, l, a);
      trator(t, l);
      carro(t, l);

      if (cafe) {
        /* frente a frente, com o cão sentado entre os dois */
        const q = Math.floor(s * 12) / 12;
        const quem = (i) => ({ cafe: true, resp: respira(q, i) * 0.9, sobe: gole(q, i), fala: falando(q, i) && Math.floor(q * 6) % 2 === 0 });
        const c = q % 64;
        const vira = Math.sin(c * 0.29) > 0 ? 1 : -1;
        const dog = { pe: 0, fareja: 0, cheira: 0, rabo: c % 16 < 7 ? Math.sin(c * 8) : 0.1, orelha: c % 7.3 > 7 ? 0.5 : 0, lingua: c % 26 < 15 ? 0.5 + 0.5 * Math.sin(c * 7) : 0, giro: vira };
        cao(t, 182, Y0 + 2, dog);
        guia(t, [128 + 9, Y0 - 64], dog.coleira, 11);
        mesinha(t, 246, Y0 - 4, q);
        [[128, 1, true], [300, -1, false]].forEach(([x, lado, k9], i) => {
          deLado(t, x, Y0, lado, { ...quem(i), k9 });
          if (gole(q, i) < 0.2) vapor(t, x + 20 * lado, Y0 - 96, q);
        });
        return;
      }

      const resp = (k) => (Math.sin(l * Math.PI * 0.5 + k) > 0 ? 0.9 : 0);
      const conversa = pulso(39.4, 45, l, 0.7) + pulso(76, 79.4, l, 0.7);
      const carinho = pulso(16.6, 21.6, l, 0.8) + pulso(62.6, 66, l, 0.7);
      /* no rádio: vira de lado, fala e volta a ficar de costas */
      const deLadoAgora = l > 47.2 && l < 58;
      const meia = (l > 47 && l <= 47.2) || (l >= 58 && l < 58.2);
      const radio = pulso(47.6, 57.6, l, 0.9);
      const antesDoRadio = pulso(46, 59.4, l, 0.9);
      const cintura = pulso(29, 38.6, l, 0.8);
      const mudaPeso = (a, b) => pulso(a, b, l, 1.2);

      /* o da direita: braços soltos, ora a mão no cinto */
      const cinto = pulso(4, 19, l, 1) + pulso(62, 76, l, 1);
      const e = [misto(-22, -16, cintura), misto(56, 63, cintura)];
      const dMao = [misto(22, 16, cinto), misto(56, 63, cinto)];
      const afago = Math.sin(l * 5) * carinho;
      const dog = {
        pe: suave(45, 46.6, l) - suave(60, 61.8, l),
        fareja: pulso(49.5, 57, l, 1),
        cheira: Math.sin(l * 6) * 1.2,
        rabo: carinho > 0.2 || (l > 45 && l < 61) ? Math.sin(l * 9) : Math.sin(l * 1.3) * 0.25,
        orelha: Math.max(carinho * 0.9, l % 7.3 > 7 ? 0.5 : 0),
        lingua: l % 26 < 15 ? 0.5 + 0.5 * Math.sin(l * 7) : 0,
        giro: 0,
      };
      dog.giro = dog.fareja > 0.1 ? 1 : olhar(l, DX, 0) * (1 - carinho) - 0.8 * carinho || 0.5;
      if (Math.abs(dog.giro) < 0.04) dog.giro = 0.5;
      const cabX = DX + misto(15, 27, dog.pe);
      const mao = [misto(23, (cabX - 6 - HX) / S, carinho), misto(59, 63 + afago * 1.4, carinho)];

      cao(t, DX, Y0 + 2, dog);
      const pegada = [HX + mao[0] * S, Y0 - mao[1] * S];
      /* no carinho, a guia fica presa ao cinto */
      guia(t, carinho < 0.15 ? pegada : [HX + 9, Y0 - 64], dog.coleira, carinho < 0.15 ? misto(9, 5, dog.pe) : 11);
      policial(t, HX, Y0, {
        k9: true,
        giro: limita(olhar(l, HX, 0.25) * (1 - carinho) + 0.8 * conversa + 0.75 * carinho, -1, 1),
        resp: resp(0),
        peso: mudaPeso(8, 28) - mudaPeso(46, 62) - carinho * 1.2,
        e: [misto(-22, -16, mudaPeso(24, 60)), misto(57, 64, mudaPeso(24, 60))],
        d: mao,
        inclina: carinho,
        viraD: -1,
        viraE: 1,
      });
      if (deLadoAgora) deLado(t, AX, Y0, -1, { resp: resp(1.6), sobe: radio, fala: l % 5 < 3 });
      else
        policial(t, AX, Y0, {
          k9: false,
          meia,
          giro: misto(limita(olhar(l, AX, 0.5) - 0.85 * conversa, -1, 1), -1, antesDoRadio),
          resp: resp(1.6),
          peso: (mudaPeso(28, 45) - mudaPeso(2, 24)) * (1 - antesDoRadio),
          e,
          viraE: 1,
          d: dMao,
          viraD: -1,
        });
    },
  };
  return cena;
})();
