/* Cena 11: Ponto Base da PMPR no centro de Curitiba. Um policial e uma policial, fora da viatura, observam a rua. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, bayer, sorteio, ruido, peca, mancha, noite, F3, F5, tema, copo, vapor, mesinha, gole, falando, respira } = PX;
  const NOITE = noite(0.5, 0.33, 0.34, 0.41);
  const CONT = '#050608';
  const JUNTA = '#14110c';
  const SOL = '#7d745f';
  const PRETO = ['#07080a', '#0d0f11', '#15181b', '#1f2327', '#2d3237', '#40464c'];
  const BEGE = ['#2f281d', '#443a2a', '#594c38', '#6e5f47', '#837256', '#978566'];
  const PELES = [['#3a261d', '#573a2c', '#74503d', '#8f6750'], ['#4a3429', '#6b4d3d', '#8a6652', '#a47e67'], ['#22160f', '#36241a', '#4c3426', '#624635']];
  const LETRA = '#c39a35';

  const PERIODO = 90;
  const HZ = 140; /* altura dos olhos: todas as cabeças em pé ficam perto desta linha */
  const CALC = 165; /* calçada do outro lado */
  const VIA = 180;
  const GUIA = 207; /* meio-fio de cá */
  const FAIXA = [386, 462];
  const FECHA = [23, 38.4]; /* sinal vermelho para os carros */

  const misto = (a, b, k) => a + (b - a) * k;
  const limita = (v, a, b) => Math.max(a, Math.min(b, v));
  const suave = (a, b, v) => {
    const k = limita((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const pulso = (a, b, v, s = 0.6) => suave(a, a + s, v) - suave(b - s, b, v);
  const monte = (f, m, s) => Math.exp(-(((f - m) / s) ** 2));
  const tom = (r, v, i, j) => r[limita(Math.floor(v * (r.length - 1) + 0.25 + bayer(i, j) * 0.5), 0, r.length - 1)];
  const metro = (y) => (y - HZ) / 1.6; /* pontos por metro naquela distância */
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
  const vira = (l) => ((l % PERIODO) + PERIODO) % PERIODO;

  /* ---------- a rua ---------- */
  let fundo;
  let poste;
  const lampadas = [];
  const acesas = [];

  /** Poste republicano de ferro, com dois globos leitosos. */
  function montarPoste(t, x, y, h) {
    const e = h / 150;
    const F = ['#101a16', '#1b2a24', '#2a3d35', '#3f5549'];
    const g = Math.max(1, Math.round(4 * e));
    t.ret(x - g, y - 10 * e, g * 2 + 1, 10 * e, F[1]);
    t.ret(x - g - 1, y - 2 * e, g * 2 + 3, Math.max(1, 2 * e), F[0]);
    for (let j = 0; j < h * 0.86; j++) {
      const w = Math.max(1, Math.round((j < 34 * e ? 5 : 3.4) * e));
      for (let i = 0; i < w; i++) t.px(x - (w >> 1) + i, y - j, F[i === 0 ? 1 : i === w - 1 ? 3 : 2]);
    }
    if (e > 0.5) for (const j of [34, 38, 96, 120]) t.ret(x - 4 * e, y - j * e, 9 * e, 2, F[2]);
    for (const s of [-1, 1]) {
      const gx = x + s * 14 * e;
      const gy = y - h * 0.93;
      t.linha(x, y - h * 0.76, x + s * 9 * e, y - h * 0.8, F[2], Math.max(1, Math.round(2 * e)));
      t.linha(x + s * 9 * e, y - h * 0.8, gx, y - h * 0.87, F[2], Math.max(1, Math.round(2 * e)));
      t.ret(gx - 3 * e, gy + 7 * e, 7 * e, Math.max(1, 2 * e), F[1]);
      t.elipse(gx + 0.5, gy, 6.2 * e, 8 * e, (i, j) => (j < gy - 5 * e ? F[1] : i < gx - 2 * e ? '#a5a493' : j > gy + 4 * e ? '#b3b19d' : '#cfccb6'));
      t.ret(gx - 4 * e, gy - 7 * e, 9 * e, Math.max(1, 2 * e), F[2]);
      t.linha(gx, gy - 8 * e, gx, gy - 11 * e, F[1]);
      lampadas.push([gx, gy, e]);
    }
  }

  function arvore(t, x, y, r, s) {
    t.linha(x, y, x + 1, y - r * 1.2, '#2c241c', Math.max(2, r >> 3));
    for (let n = 0; n < 26; n++) {
      const a = s() * 6.28;
      const d = Math.sqrt(s()) * r;
      const cx = x + Math.cos(a) * d * 1.15;
      const cy = y - r * 1.75 + Math.sin(a) * d * 0.85;
      const q = r * (0.22 + s() * 0.16);
      t.elipse(cx, cy, q * 1.2, q, (i, j) => {
        const v = 0.55 - (j - y + r * 1.75) / (r * 2.2) + (i - x) / (r * 6) - (j - cy) / (q * 5);
        return tom(['#1a2417', '#26351f', '#35482a', '#475d36', '#5e7345'], v + (ruido(i, j) - 0.5) * 0.35, i, j);
      });
    }
  }

  function janelao(t, x, y, w, h, arco) {
    const M = '#6f6a5c';
    t.ret(x - 2, y - 1, w + 4, h + 3, '#b3a98f');
    if (arco) t.elipse(x + w / 2, y, w / 2 + 2, w / 2 + 1, '#b3a98f'), t.elipse(x + w / 2, y, w / 2, w / 2 - 1, '#2b3238');
    t.ret(x, y, w, h, '#2b3238');
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j * 0.7) % 17 < 4) t.px(x + i, y + j, '#3b454c');
    t.ret(x + (w >> 1), y - (arco ? w / 2 - 2 : 0), 1, h + (arco ? w / 2 - 2 : 0), M);
    t.ret(x, y + Math.round(h * 0.34), w, 1, M);
    t.ret(x, y + Math.round(h * 0.68), w, 1, M);
    t.ret(x - 3, y + h + 1, w + 6, 2, '#cbc1a6');
  }

  function montarFundo() {
    const t = new Tela(W, H);
    const s = sorteio(733);
    lampadas.length = 0;
    acesas.length = 0;
    if (tema.dia) PX.ceuDia(t, 150, 41);
    else t.degrade(0, 150, ['#20242e', '#242934', '#2a2f3a', '#313641', '#3a3e48', '#444650']);

    /* prédios altos ao longe */
    for (const [x, w, h, c, q] of [[196, 34, 122, '#8d8b84', 5], [236, 26, 84, '#7c858b', 4], [258, 30, 108, '#a09a8c', 5], [290, 24, 72, '#86888a', 4], [312, 40, 128, '#7b868c', 5]]) {
      const y0 = 150 - h;
      t.ret(x, y0, w, h, c);
      t.ret(x + w - 5, y0, 5, h, '#6d6f6e');
      t.ret(x + 6, y0 - 5, 9, 5, '#77766f');
      for (let j = y0 + 5; j < 140; j += 6) for (let i = x + 3; i < x + w - 6; i += q) {
        t.ret(i, j, 2, 3, '#454f57');
        if (s() > 0.83 && j < 94) acesas.push([i, j, 2, 3]);
      }
    }
    /* paredes laterais do calçadão, em fuga */
    const VPX = 272;
    const parede = (x0, x1, h0, h1, c, l) => {
      const a = Math.min(x0, x1);
      for (let x = a; x < Math.max(x0, x1); x++) {
        const k = (x - x0) / (x1 - x0);
        const y0 = misto(h0, h1, k);
        const y1 = misto(CALC, 146, k);
        for (let y = Math.floor(y0); y < y1; y++) {
          const v = (y - y0) / (y1 - y0);
          const p = Math.log(1 + k * 2.4) * 9;
          const jan = v > 0.06 && (v * 7) % 1 > 0.35 && p % 1 > 0.35 && v < 0.78;
          t.px(x, y, v < 0.04 ? '#a49b86' : v > 0.82 ? '#453c30' : jan ? '#343b40' : c);
        }
      }
      void l;
    };
    parede(198, 246, 34, 104, '#8f8673');
    parede(348, 300, 22, 98, '#7d7f7c');
    /* piso do calçadão em fuga */
    t.poli([[VPX - 20, 146], [VPX + 22, 146], [350, CALC + 1], [196, CALC + 1]], (x, y) => (ruido(x, y * 3) > 0.5 ? '#97948a' : '#86837a'));
    /* árvores e postes do calçadão */
    arvore(t, 262, 148, 13, s);
    arvore(t, 287, 149, 15, s);
    arvore(t, 243, 154, 21, s);
    arvore(t, 306, 156, 24, s);
    montarPoste(t, 268, 150, 30);
    montarPoste(t, 281, 152, 36);
    montarPoste(t, 224, 160, 62);
    montarPoste(t, 333, 161, 66);

    /* esquina antiga, creme, com sacadas */
    const E = 200;
    t.poli([[0, 0], [E, 0], [E, CALC], [0, CALC]], (x, y) => {
      const m = mancha(x * 0.06, y * 0.05) + (ruido(x, y) - 0.5) * 0.12;
      return x > E - 9 ? (m > 0.5 ? '#958b75' : '#8a806b') : m > 0.68 ? '#b9ae95' : m < 0.25 ? '#a59a82' : '#b0a58c';
    });
    for (const x of [52, 98, 144, E - 10]) {
      t.ret(x, 0, 6, 100, '#bfb59b');
      t.ret(x + 5, 0, 1, 100, '#8d836d');
      t.ret(x - 1, 50, 8, 3, '#cbc1a6');
    }
    t.ret(0, 48, E, 2, '#cbc1a6');
    t.ret(0, 50, E, 2, '#857b66');
    for (const x of [16, 68, 114, 160]) {
      janelao(t, x, 4, 19, 38, false);
      janelao(t, x, 66, 19, 30, true);
      acesas.push(...(x === 68 || x === 160 ? [[x, 67, 9, 29], [x + 10, 67, 9, 29]] : x === 114 ? [[x, 5, 9, 37]] : []));
    }
    /* sacada corrida, com balaústres */
    t.ret(60, 88, 134, 2, '#c9bfa5');
    for (let x = 62; x < 192; x += 4) t.ret(x, 90, 2, 9, '#b8ad93'), t.px(x + 2, 94, '#6f6757'), t.px(x + 3, 93, '#6f6757');
    t.ret(58, 99, 138, 3, '#cbc1a6');
    t.ret(58, 102, 138, 2, '#726a58');
    for (const x of [64, 100, 146, 184]) t.ret(x, 104, 4, 5, '#8d836d');
    /* lojas do térreo */
    const loja = (x, w, nome, c, claro) => {
      t.ret(x, 110, w, 9, c);
      t.ret(x, 118, w, 1, '#1c1f21');
      t.texto(nome, x + Math.round((w - t.largura(nome)) / 2), 112, '#d2ccb8');
      t.ret(x + 2, 121, w - 4, CALC - 121, '#272c30');
      for (let i = x + 4; i < x + w - 6; i += 7) t.ret(i, 150 - Math.floor(ruido(i, x) * 10), 5, 15, ['#5d4a3c', '#50585a', '#6a6350', '#4a5144'][Math.floor(ruido(i, 4) * 4)]);
      for (let i = x + 2; i < x + w; i += Math.floor(w / 2) - 2) t.ret(i, 121, 1, CALC - 121, '#8a8b86');
      t.ret(x + 2, 162, w - 4, 3, '#5b574e');
      if (claro) acesas.push([x + 3, 122, w - 6, 40, 0.42]);
    };
    loja(8, 80, 'LIVRARIA', '#3d2a26', true);
    loja(96, 92, 'CAFÉ', '#2c3a33', true);

    /* prédio moderno da direita, com o painel de pastilhas */
    const D = 346;
    t.poli([[D, 0], [W, 0], [W, CALC], [D, CALC]], (x, y) => (mancha(x * 0.05, y * 0.04) > 0.55 ? '#9a988f' : '#8f8d85'));
    const past = ['#8b6a3c', '#5d7186', '#93887a', '#7d5a4c', '#4f6072', '#a3895a'];
    for (let j = 0; j < 104; j += 8) for (let i = 0; i < 24; i += 6) t.ret(D + 2 + i, j, 6, 8, past[Math.floor(ruido((i / 6) >> (j & 8 ? 1 : 0), j >> 4) * 6)]);
    t.ret(D, 0, 2, 106, '#6c6a63');
    t.ret(D + 26, 0, 2, 106, '#6c6a63');
    for (const y of [6, 56]) {
      t.ret(D + 30, y, 104, 32, '#2d353b');
      for (let i = D + 30; i < W; i += 13) {
        t.ret(i, y, 1, 32, '#a5a49b');
        if (ruido(i, y) > 0.72) acesas.push([i + 1, y + 1, 12, 30, 0.5]);
        else if (ruido(i, y) < 0.3) t.ret(i + 1, y + 1, 12, 8 + Math.floor(ruido(i, 2) * 14), '#7c7c74');
      }
      t.ret(D + 30, y + 11, 104, 1, '#a5a49b');
      t.ret(D + 28, y + 32, 106, 3, '#b5b3a9');
      t.ret(D + 28, y + 35, 106, 2, '#6b6a63');
    }
    t.ret(D - 6, 102, 140, 5, '#a5a298');
    t.ret(D - 6, 107, 140, 2, '#55544e');
    loja(D + 2, 62, 'FARMÁCIA', '#3a4a44', true);
    loja(D + 68, 66, 'PADARIA', '#4a3526', true);

    /* calçada de lá */
    t.ret(0, CALC, W, VIA - CALC, '#8f8c82');
    for (let y = CALC; y < VIA; y++) for (let x = 0; x < W; x++) if (ruido(x, y * 5) > 0.55) t.px(x, y, ruido(y, x) > 0.6 ? '#a09d92' : '#7e7b72');
    t.ret(0, VIA - 2, W, 2, '#a8a69c');
    /* asfalto */
    for (let y = VIA; y < GUIA; y++) for (let x = 0; x < W; x++) {
      const m = mancha(x * 0.03, y * 0.16) + (ruido(x, y) - 0.5) * 0.3;
      t.px(x, y, m > 0.68 ? '#5a5b5b' : m < 0.28 ? '#494a4b' : '#525353');
    }
    for (let x = -10; x < FAIXA[0] - 14; x += 44) t.ret(x, 192, 22, 1, '#a3a196');
    t.ret(FAIXA[0] - 10, VIA + 1, 3, GUIA - VIA - 1, '#a9a79c');
    for (const [y, h] of [[181, 2], [185, 2], [189, 3], [194, 3], [200, 4]]) for (let j = 0; j < h; j++) for (let x = FAIXA[0] - (y - 180) * 0.2; x < FAIXA[1] + (y - 180) * 0.5; x++) if (ruido(x, y + j) > 0.1) t.px(x, y + j, '#b9b7ac');
    t.ret(0, GUIA - 1, W, 3, '#a19f95');
    t.ret(0, GUIA + 2, W, 1, '#6a6861');

    /* petit-pavé: pedra portuguesa miúda, com rosáceas escuras */
    for (let y = GUIA + 3; y < H; y++) {
      const z = 76 / (y - HZ);
      for (let x = 0; x < W; x++) {
        const X = (x - 240) * z * 0.0132 * 1.0 + 40;
        const Z = z * 3.4;
        const g = 0.1;
        const ci = Math.floor(X / g);
        const cj = Math.floor(Z / (g * 0.9));
        let d1 = 9;
        let d2 = 9;
        let id = 0;
        for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
          const px = (ci + a + 0.15 + ruido(ci + a, cj + b) * 0.7) * g;
          const pz = (cj + b + 0.15 + ruido(cj + b + 90, ci + a) * 0.7) * g * 0.9;
          const d = Math.hypot(X - px, (Z - pz) * 1.1);
          if (d < d1) (d2 = d1), (d1 = d), (id = ruido(ci + a + 7, cj + b + 3));
          else if (d < d2) d2 = d;
        }
        const mx = ((X + 0.5) % 3.4) - 1.7;
        const mz = Z - 2.55;
        const r = Math.hypot(mx, mz * 1.25);
        const th = Math.atan2(mz * 1.25, mx);
        const escuro = (r < 1.25 * Math.abs(Math.cos(th * 2)) ** 0.7 && r > 0.18) || Math.abs(r - 1.5) < 0.07;
        const junta = d2 - d1 < 0.014;
        t.px(x, y, junta ? (escuro ? '#2b2c2d' : '#6b6961') : escuro ? (id > 0.5 ? '#44474a' : '#3a3d40') : id > 0.75 ? '#b1aea3' : id > 0.35 ? '#a4a197' : '#949187');
      }
    }
    t.graduar(NOITE);

    /* luzes da noite: janelas, vitrines e o chão sob os postes */
    if (!tema.dia) {
      for (const [x, y, w, h, f] of acesas) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) t.brilho(x + i, y + j, '#b08d52', (f || 0.62) * (h > 20 ? 1 - Math.abs(i / w - 0.5) * 0.5 : 1));
      for (const [x, w] of [[8, 80], [96, 92], [D + 2, 62], [D + 68, 66]]) t.acender(x + w / 2, 172, w * 0.7, 16, 0.55, [1, 0.8, 0.5]);
      for (const [x, y, e] of lampadas) t.halo(x, y, 6 + e * 22, 6 + e * 20, '#b89d68', 0.6);
    }
    return t;
  }

  /* ---------- semáforo ---------- */
  function semaforo(t, l) {
    const para = l >= FECHA[0] && l < FECHA[1];
    const amar = l >= FECHA[0] - 2 && l < FECHA[0];
    const x = 468;
    const f = NOITE.hex;
    t.ret(x, 92, 2, 88, f('#6a6e70'));
    t.ret(x + 1, 92, 1, 88, f('#8b8f90'));
    /* foco dos carros, visto de lado */
    t.ret(x - 7, 94, 7, 18, '#101315');
    for (let i = 0; i < 3; i++) t.ret(x - 9, 95 + i * 6, 3, 1, '#1b1f22');
    const c = para ? ['#c2372a', 97] : amar ? ['#c08a2c', 103] : ['#3f9a62', 109];
    t.ret(x - 8, c[1] - 1, 2, 3, c[0]);
    t.halo(x - 9, c[1], 13, 9, c[0], 0.5);
    /* foco dos pedestres, de frente para nós */
    t.ret(x - 9, 121, 9, 16, '#101315');
    const pisca = para && l > FECHA[1] - 3.4 && Math.floor(l * 2) % 2;
    const b = (y, k) => {
      t.ret(x - 6, y, 2, 2, k);
      t.ret(x - 7, y + 2, 4, 2, k);
      t.px(x - 7, y + 5, k);
      t.px(x - 4, y + 5, k);
      t.ret(x - 6, y + 4, 2, 1, k);
    };
    if (para && l < FECHA[1] - 0.6) pisca || (b(130, '#4fb374'), t.halo(x - 5, 132, 12, 10, '#3f9a62', 0.5));
    else b(122, '#c2372a'), t.halo(x - 5, 125, 11, 9, '#a03025', 0.45);
  }

  /* ---------- veículos civis ---------- */
  const FORMAS = {
    hatch: { L: 3.9, h: 1.5, corpo: [[0.05, 0.36], [0, 0.75], [0.1, 0.98], [0.36, 1.42], [0.62, 1.5], [1.9, 1.5], [2.2, 1.42], [2.86, 0.98], [3.6, 0.86], [3.85, 0.7], [3.9, 0.4], [3.8, 0.26], [0.1, 0.26]], vidro: [[0.46, 0.99], [0.64, 1.36], [1.9, 1.4], [2.12, 1.34], [2.66, 0.99]], col: [0.92, 1.72] },
    sedan: { L: 4.4, h: 1.47, corpo: [[0, 0.4], [0, 0.85], [0.1, 1], [0.75, 1.05], [1.35, 1.42], [1.7, 1.47], [2.5, 1.46], [2.8, 1.38], [3.45, 0.98], [4.15, 0.84], [4.38, 0.65], [4.4, 0.36], [4.3, 0.26], [0.1, 0.26]], vidro: [[0.98, 1.02], [1.42, 1.34], [2.5, 1.38], [2.72, 1.32], [3.25, 0.99]], col: [1.36, 2.24] },
    suv: { L: 4.25, h: 1.66, corpo: [[0.05, 0.42], [0, 0.9], [0.08, 1.12], [0.3, 1.58], [0.55, 1.66], [2.2, 1.66], [2.55, 1.56], [3.1, 1.13], [3.95, 1.0], [4.2, 0.8], [4.25, 0.45], [4.15, 0.32], [0.1, 0.32]], vidro: [[0.4, 1.14], [0.54, 1.52], [2.2, 1.55], [2.45, 1.49], [2.92, 1.13]], col: [0.98, 1.9] },
  };
  const TINTAS = {
    prata: ['#3c4043', '#565b5e', '#73787a', '#8d9192'],
    preto: ['#0d0f11', '#181b1e', '#25292d', '#3b4147'],
    vinho: ['#2a1210', '#441e1a', '#5f2d27', '#7a433a'],
    azul: ['#141d28', '#202e3e', '#2f4257', '#435b72'],
    branco: ['#54575a', '#74777a', '#94979a', '#acaeae'],
    taxi: ['#4a270f', '#743d17', '#9a5522', '#b26c33'],
  };
  function montarCarro(tipo, tinta, e) {
    const f = FORMAS[tipo];
    const t = new Tela(Math.ceil(f.L * e) + 8, Math.ceil((f.h + 0.3) * e) + 6);
    const y0 = t.h - 3;
    const P = (l) => l.map(([x, y]) => [3 + x * e, y0 - y * e]);
    const c = TINTAS[tinta];
    t.poli(P(f.corpo), (i, j) => {
      const v = (y0 - j) / e / f.h;
      return tom(c, v > 0.93 ? 1 : v > 0.6 ? 0.67 : v > 0.56 ? 1 : v > 0.42 ? 0.67 : v > 0.36 ? 0.5 : v > 0.22 ? 0.33 : 0, i, j);
    });
    t.poli(P(f.vidro), (i, j) => ((i + j) % 23 < 5 ? '#2a333a' : '#161b20'));
    for (const x of f.col) t.ret(3 + x * e, y0 - f.h * 0.94 * e, 2, f.h * 0.28 * e, c[1]);
    const w = [f.L * 0.185, f.L * 0.8];
    for (const x of w) t.elipse(3 + x * e, y0 - 0.33 * e, 0.4 * e, 0.4 * e, '#07080a');
    for (const x of [f.col[0] + 0.02, f.col[1] + 0.02, f.vidro[4][0]]) t.linha(3 + x * e, y0 - f.h * 0.64 * e, 3 + x * e, y0 - 0.36 * e, c[0]);
    for (const x of [f.col[0] + 0.45, f.col[1] + 0.5]) t.ret(3 + x * e, y0 - f.h * 0.57 * e, 0.14 * e, 1, c[3]);
    t.poli(P([[f.vidro[4][0] - 0.25, f.h * 0.64], [f.vidro[4][0] - 0.05, f.h * 0.64], [f.vidro[4][0] - 0.05, f.h * 0.72], [f.vidro[4][0] - 0.25, f.h * 0.72]]), c[0]);
    t.ret(3, y0 - f.h * 0.58 * e, 0.12 * e, 0.2 * e, '#7a2219');
    t.ret(3 + (f.L - 0.34) * e, y0 - f.h * 0.52 * e, 0.28 * e, 0.12 * e, '#d8d2b6');
    if (tinta === 'taxi') t.ret(3 + 1.55 * e, y0 - (f.h + 0.13) * e, 0.4 * e, 0.13 * e, '#d2ccb8'), t.ret(3 + 0.3 * e, y0 - f.h * 0.43 * e, (f.L - 0.8) * e, 2, '#1a1512');
    t.contorno(CONT);
    return { t, e, w, L: f.L, y0 };
  }
  function rodinha(t, cx, cy, r, ang) {
    t.elipse(cx, cy, r, r, '#0b0c0d');
    t.elipse(cx, cy, r * 0.66, r * 0.66, '#4a5055');
    t.elipse(cx, cy, r * 0.54, r * 0.54, '#1d2124');
    for (let k = 0; k < 5; k++) t.linha(cx, cy, cx + Math.cos(ang + k * 1.2566) * r * 0.56, cy + Math.sin(ang + k * 1.2566) * r * 0.56, '#6a7075');
  }
  function sombra(t, x0, x1, y, h, f = 0.8) {
    for (let j = -h; j <= h; j++) for (let x = x0; x < x1; x++) t.brilho(x, y + j, '#040506', f * (1 - (j / (h + 1)) ** 2) * Math.min(1, (x - x0) / 8, (x1 - x) / 8));
  }
  function carro(t, m, x, y, freio) {
    const L = m.L * m.e;
    if (x > W + 60 || x + L < -40) return;
    sombra(t, x - 3, x + L + 4, y, 2);
    t.colar(m.t, x - 3, y - m.y0);
    for (const w of m.w) rodinha(t, x + w * m.e, y - 0.31 * m.e, 0.31 * m.e, x / (0.31 * m.e));
    const yf = y - 0.72 * m.e;
    t.halo(x + L, yf, 12, 8, '#e6dcb4', 0.7);
    if (!tema.dia) for (let i = 4; i < 70; i++) for (let j = -3; j < 5; j++) t.brilho(x + L + i, y + j - 1, '#8a8160', 0.4 * (1 - i / 70) * (1 - Math.abs(j - 1) / 5));
    t.halo(x, yf, freio ? 13 : 7, freio ? 9 : 5, '#a02a20', freio ? 0.8 : 0.5);
    if (freio) t.ret(x, yf - 1, 2, 4, '#d5402f');
  }

  /** Ligeirão vermelho, articulado. */
  let onibus;
  const EO = metro(187);
  function montarOnibus() {
    const L = Math.round(18 * EO);
    const h = Math.round(3.1 * EO);
    const t = new Tela(L + 10, h + 8);
    const y0 = h + 4;
    const V = ['#2e0f0d', '#4a1814', '#66231d', '#80342b'];
    t.poli([[4, y0 - 8], [4, y0 - h + 3], [8, y0 - h], [L - 4, y0 - h], [L + 2, y0 - h + 6], [L + 5, y0 - 34], [L + 5, y0 - 8]], (i, j) => {
      const v = (y0 - j) / h;
      return tom(V, v > 0.96 ? 1 : v > 0.42 ? 0.67 : v > 0.39 ? 1 : v > 0.3 ? 0.67 : v > 0.26 ? 0.5 : v > 0.14 ? 0.33 : 0, i, j);
    });
    /* sanfona */
    const sx = Math.round(L * 0.53);
    for (let i = 0; i < 18; i++) t.ret(sx + i, y0 - h + 2, 1, h - 12, i % 3 ? '#17191b' : '#2c3033');
    for (let x = 14; x < L - 8; x += 27) {
      if (x + 24 > sx - 2 && x < sx + 20) continue;
      const porta = [2, 7, 12, 16].includes(Math.round((x - 14) / 27));
      t.ret(x, y0 - h + 11, 24, porta ? h - 22 : 32, '#12161a');
      for (let j = 0; j < (porta ? h - 26 : 28); j++) for (let i = 0; i < 20; i++) t.px(x + 2 + i, y0 - h + 13 + j, tema.dia ? ((i + j) % 19 < 5 ? '#38434a' : '#20282e') : j < 6 ? '#8b7f5e' : '#665d46');
      if (porta) t.ret(x + 11, y0 - h + 11, 2, h - 22, '#2a0e0c');
      /* passageiros em silhueta */
      for (let k = 0; k < 2; k++) if (ruido(x, k + 5) > 0.35) {
        const px = x + 6 + k * 10;
        const py = y0 - h + 26 + Math.floor(ruido(x, k) * 5);
        t.elipse(px, py, 2.8, 3.4, '#17130f');
        t.poli([[px - 5, y0 - h + 41], [px - 4, py + 5], [px, py + 3], [px + 4, py + 5], [px + 5, y0 - h + 41]], '#1c1b1c');
      }
    }
    t.ret(L - 5, y0 - h + 9, 9, 36, '#161c21');
    t.ret(L - 30, y0 - h + 3, 24, 6, '#0b0c0d');
    t.texto('CENTRO', L - 29, y0 - h + 3, '#c08a2c');
    t.texto('CURITIBA', 102, y0 - 25, '#b9b1a0', F5);
    t.ret(L + 1, y0 - 24, 4, 5, '#d8d2b6');
    t.ret(4, y0 - 30, 3, 9, '#7a2219');
    for (const f of [0.13, 0.42, 0.62, 0.87]) t.elipse(L * f, y0 - 13, 16, 15, '#07080a');
    t.contorno(CONT);
    onibus = { t, L, y0 };
  }
  function passaOnibus(t, x, y) {
    if (x > W + 20 || x + onibus.L < -20) return;
    sombra(t, x, x + onibus.L, y, 3);
    t.colar(onibus.t, x, y - onibus.y0);
    for (const f of [0.13, 0.42, 0.62, 0.87]) rodinha(t, x + onibus.L * f, y - 12.6, 12.6, x / 12.6);
    t.halo(x + onibus.L + 4, y - 22, 16, 11, '#e6dcb4', 0.75);
  }

  function moto(t, x, y) {
    if (x < -40 || x > W + 60) return;
    const e = metro(y);
    const X = (u) => x + u * e;
    const Y = (v) => y - v * e;
    sombra(t, x - 3, X(2) + 4, y, 1);
    peca(t, CONT, (b) => {
      rodinha(b, X(0.3), Y(0.3), 0.3 * e, x / 11);
      rodinha(b, X(1.62), Y(0.3), 0.3 * e, x / 11);
      b.poli([[X(0.35), Y(0.42)], [X(0.4), Y(0.75)], [X(1), Y(0.78)], [X(1.3), Y(0.95)], [X(1.4), Y(0.8)], [X(1.1), Y(0.35)], [X(0.7), Y(0.3)]], (i, j) => (j < Y(0.7) ? '#5f2d27' : '#24282b'));
      b.linha(X(1.62), Y(0.3), X(1.38), Y(1.02), '#5a6064', 2);
      b.linha(X(1.3), Y(1.06), X(1.44), Y(1.06), '#1b1e21', 2);
      /* baú de entrega */
      b.ret(X(-0.1), Y(1.36), 0.55 * e, 0.56 * e, '#3e4a44');
      b.ret(X(-0.1), Y(1.36), 0.55 * e, 2, '#5a6a62');
      /* entregador */
      b.membro(X(0.72), Y(0.86), 0.12 * e, X(1.12), Y(0.7), 0.09 * e, TINTAS.azul);
      b.membro(X(1.12), Y(0.7), 0.09 * e, X(0.98), Y(0.32), 0.07 * e, TINTAS.azul);
      b.membro(X(0.7), Y(0.92), 0.15 * e, X(0.86), Y(1.36), 0.17 * e, PRETO);
      b.membro(X(0.88), Y(1.36), 0.08 * e, X(1.36), Y(1.08), 0.05 * e, PRETO);
      b.elipse(X(0.95), Y(1.64), 0.16 * e, 0.17 * e, '#7a7d7c');
      b.ret(X(0.98), Y(1.7), 0.14 * e, 0.09 * e, '#12161a');
    });
    t.halo(X(1.72), Y(0.8), 12, 8, '#e6dcb4', 0.7);
    t.halo(X(0.1), Y(0.65), 6, 5, '#a02a20', 0.6);
  }

  /* carros do ciclo: [modelo, pista, entrada, velocidade, parada no sinal] */
  const LONGE = 187;
  const PERTO = 200;
  let frota;
  const VL = 104;
  const VP = 132;
  function montarFrota() {
    const l = metro(LONGE);
    const p = metro(PERTO);
    frota = [
      { m: montarCarro('hatch', 'prata', p), y: PERTO, em: 1 },
      { m: montarCarro('sedan', 'taxi', l), y: LONGE, em: 6.4 },
      { m: montarCarro('suv', 'preto', p), y: PERTO, em: 9.4 },
      { m: montarCarro('sedan', 'branco', p), y: PERTO, em: 21, alvo: 366 },
      { m: montarCarro('hatch', 'vinho', l), y: LONGE, em: 22.2, alvo: 370 },
      { m: montarCarro('suv', 'azul', p), y: PERTO, em: 25.4, alvo: 196 },
      { m: montarCarro('sedan', 'prata', l), y: LONGE, em: 48 },
      { m: montarCarro('hatch', 'branco', p), y: PERTO, em: 53.5 },
      { m: montarCarro('sedan', 'preto', p), y: PERTO, em: 60 },
      { m: montarCarro('hatch', 'taxi', p), y: PERTO, em: 76.5 },
      { m: montarCarro('suv', 'vinho', l), y: LONGE, em: 80 },
      { m: montarCarro('sedan', 'azul', p), y: PERTO, em: 84 },
    ];
  }
  /** Posição da frente do carro e se está freando. */
  function andar(c, l) {
    const v = c.y === LONGE ? VL : VP;
    const d = vira(l - c.em);
    if (!c.alvo) return [d * v, false];
    const a = 58;
    const tf = v / a;
    const livre = (c.alvo - (v * tf) / 2) / v;
    if (d < livre) return [d * v, false];
    if (d < livre + tf) {
      const k = d - livre;
      return [livre * v + v * k - (a * k * k) / 2, true];
    }
    const sai = FECHA[1] + 0.5 + (c.alvo < 300 ? 1.1 : c.y === LONGE ? 0.4 : 0) - c.em;
    if (d < sai) return [c.alvo, true];
    const k = d - sai;
    const tv = v / 46;
    return [c.alvo + (k < tv ? 23 * k * k : 23 * tv * tv + v * (k - tv)), false];
  }

  /* ---------- pedestres ---------- */
  const R = {
    jeans: ['#151c26', '#222d3b', '#324154', '#465870'],
    grafite: ['#121315', '#1e2022', '#2c2f32', '#3f4347'],
    caqui: ['#2b2519', '#443b29', '#5e533b', '#786b4f'],
    creme: ['#4b473d', '#6c675a', '#8d8777', '#a59f8d'],
    vinho: ['#231110', '#3d1e1c', '#58302c', '#734641'],
    verde: ['#17201a', '#26342a', '#394c3d', '#506553'],
    lilas: ['#2a2230', '#423648', '#5c4c63', '#76647d'],
    mostarda: ['#3a2c12', '#5a451e', '#7a602e', '#957a42'],
  };
  /** Pessoa em pé ou andando. o: vista (1 direita, -1 esquerda, 0 de frente, 2 de costas), fase, anda. */
  function pessoa(t, x, y, p, o) {
    const h = (y - HZ) * 1.07 * (p.alt || 1);
    const e = h / 100;
    const s = o.vista === -1 ? -1 : 1;
    const X = (u) => x + u * e * s;
    const Y = (v) => y - v * e;
    const pele = PELES[p.pele];
    const f = o.fase * Math.PI * 2;
    const an = o.anda ? 1 : 0;
    for (let i = -14 * e; i <= 14 * e; i++) for (let j = -1; j <= 1; j++) t.brilho(x + i, y + j, '#050607', 0.7 * (1 - Math.abs(i) / (15 * e)));
    peca(t, CONT, (b) => {
      const m = (u0, v0, r0, u1, v1, r1, c, d) => b.membro(X(u0), Y(v0), Math.max(0.7, r0 * e), X(u1), Y(v1), Math.max(0.7, r1 * e), c, d);
      const saia = p.saia;
      const calca = R[p.calca];
      const roupa = R[p.camisa];
      const cab = p.cabelo;
      if (o.vista === 1 || o.vista === -1) {
        const sobe = an * Math.abs(Math.cos(f)) * 1.2;
        const perna = (q, pal) => {
          const th = an ? 0.42 * Math.sin(q) : 0.03;
          const kn = an ? 0.12 + 0.8 * Math.max(0, Math.cos(q)) ** 1.5 : 0.04;
          const jx = 23 * Math.sin(th);
          const jy = 48 + sobe - 23 * Math.cos(th);
          const px = jx + 22 * Math.sin(th - kn);
          const py = Math.max(3.4, jy - 22 * Math.cos(th - kn));
          m(0, 48 + sobe, 6, jx, jy, 4.6, pal, 0.3);
          m(jx, jy, 4.4, px, py, 3, pal, 0.3);
          m(px - 1, py - 1.6, 2, px + 5.4, Math.max(1.4, py - 2), 1.6, ['#0c0d0e', '#191b1d', '#2a2d30']);
        };
        const braco = (q, pal, pl) => {
          const a = an ? -0.42 * Math.sin(q) : 0.05;
          let cx = -1 + 15 * Math.sin(a);
          let cy = 79 + sobe - 15 * Math.cos(a);
          let mx = cx + 13 * Math.sin(a + 0.35);
          let my = cy - 13 * Math.cos(a + 0.35);
          if (o.gesto) (cx = 4), (cy = 66), (mx = 14 + o.gesto * 2), (my = 71 + o.gesto * 5);
          if (p.celular || p.guia) (cx = 1), (cy = 65), (mx = 11), (my = p.guia ? 62 : 74);
          m(-1, 79 + sobe, 3.8, cx, cy, 3.2, pal, 0.3);
          m(cx, cy, 3, mx, my, 2.1, p.curta ? pl : pal);
          m(mx, my, 2, mx + 0.6, my - 1.6, 1.7, pl);
          if (p.celular) b.ret(X(12) - (s < 0 ? 2 : 0), Y(79), Math.max(2, 2.4 * e), Math.max(2, 5 * e), '#101315'), b.px(X(11.4), Y(77), '#8fa9b5');
          return [mx, my];
        };
        const lado = (r) => r.map((_, i) => r[Math.max(0, i - 1)]);
        braco(f + Math.PI, lado(roupa), lado(pele));
        perna(f + Math.PI, saia ? lado(pele) : lado(calca));
        perna(f, saia ? pele : calca);
        if (saia) b.poli([[X(-6), Y(58)], [X(6), Y(58)], [X(9 + an * 2 * Math.sin(f)), Y(32)], [X(-9 + an * 2 * Math.sin(f)), Y(32)]], (i, j) => tom(calca, 0.6 - (j - Y(58)) / (60 * e), i, j));
        /* tronco de perfil */
        b.poli(curva([[-5, 84 + sobe], [3, 84 + sobe], [7, 77 + sobe], [p.peito ? 8.4 : 7.4, 71], [6.4, 60], [6.6, 48], [-6.4, 47], [-6, 58], [-7.4, 70], [-7.4, 79]].map(([u, v]) => [X(u), Y(v)]), 4), (i, j) => tom(roupa, 0.52 + ((i - x) / (16 * e)) * 0.5 - ((j - Y(84)) / (40 * e)) * 0.18 + 0.12 * Math.sin((i - x) * 0.6 / e + (j - y) * 0.5 / e), i, j));
        if (p.mochila) b.poli(curva([[-7, 80], [-14, 78], [-16, 66], [-14, 56], [-7, 57]].map(([u, v]) => [X(u), Y(v)]), 4), (i, j) => tom(['#16191b', '#24292c', '#363d41'], (j < Y(76) ? 0.9 : 0.4), i, j));
        const [mx, my] = braco(f, roupa, pele);
        if (p.sacola) b.linha(X(mx), Y(my), X(mx), Y(my - 5), '#3a352c'), b.ret(X(mx) - 4 * e, Y(my - 5), 8 * e, 11 * e, '#8a8372'), b.ret(X(mx) - 4 * e, Y(my - 5), 8 * e, 1, '#a59d89');
        if (p.bolsa) b.linha(X(2), Y(84), X(-5), Y(58), '#2a1c14'), b.poli([[X(-10), Y(60)], [X(-1), Y(60)], [X(0), Y(49)], [X(-11), Y(49)]], '#4a3021');
        /* cabeça */
        m(-0.6, 82 + sobe, 2.8, 0.6, 88 + sobe, 2.7, pele);
        const cy = 93.5 + sobe;
        b.elipse(X(0.6), Y(cy), 5.4 * e, 6.8 * e, (i, j) => tom(pele, 0.6 + ((i - x) * s) / (24 * e) - (j - Y(cy)) / (40 * e), i, j));
        b.px(X(6.2), Y(cy - 0.8), pele[3]);
        if (e > 0.6) b.ret(X(3.4) - (s < 0 ? 1 : 0), Y(cy + 1), 2, 1, '#14100d'), b.px(X(4.6), Y(cy - 3.6), o.fala && Math.floor(o.l * 6) % 2 ? '#1b0c0a' : pele[0]);
        b.poli(curva([[5, cy + 3], [5.4, cy + 5.4], [1, cy + 8], [-4.6, cy + 6], [-6, cy], [-4.6, cy - 4], [-2, cy - 2], [-1, cy + 2]].map(([u, v]) => [X(u), Y(v)]), 4), (i, j) => tom(cab, 0.4 + ruido(i, j) * 0.4, i, j));
        if (p.longo) b.poli(curva([[-1, cy + 3], [-6, cy + 3], [-8, cy - 7], [-8.6, cy - 17], [-4, cy - 17], [-2.4, cy - 6]].map(([u, v]) => [X(u - an * Math.sin(f * 2) * 0.4), Y(v)]), 4), (i, j) => tom(cab, 0.35 + ruido(i, 3) * 0.5, i, j));
        if (p.coque) b.elipse(X(-6.4), Y(cy + 3), 2.8 * e, 2.8 * e, cab[1]);
        if (p.bone) b.poli([[X(-5.6), Y(cy + 2)], [X(-5), Y(cy + 7)], [X(1), Y(cy + 8.6)], [X(5.4), Y(cy + 5)], [X(10), Y(cy + 2.6)], [X(5), Y(cy + 2.4)]], R[p.bone][2]);
      } else {
        /* de frente (0) ou de costas (2) */
        const costas = o.vista === 2;
        const sobe = an * Math.abs(Math.cos(f)) * 1;
        for (const l of [-1, 1]) {
          const lev = an * Math.max(0, Math.sin(f + (l > 0 ? Math.PI : 0)));
          const pal = saia ? pele : calca;
          m(l * 3.4, 48 + sobe, 5.6, l * 4, 26 + lev * 3, 4.4, pal, 0.3);
          m(l * 4, 26 + lev * 3, 4.2, l * 4, 4 + lev * 7, 3, pal, 0.3);
          m(l * 4, 2.4 + lev * 6, 2.8, l * 4.8, 1.6 + lev * 6, 2.8, ['#0c0d0e', '#191b1d', '#2a2d30']);
        }
        if (saia) b.poli([[X(-8), Y(56)], [X(8), Y(56)], [X(11), Y(32)], [X(-11), Y(32)]], (i, j) => tom(calca, 0.6 - (j - Y(58)) / (60 * e), i, j));
        for (const l of [-1, 1]) {
          const q = an * Math.sin(f + (l > 0 ? 0 : Math.PI));
          m(l * 9.4, 78 + sobe, 3.8, l * 11.6, 64, 3.2, roupa, 0.3);
          m(l * 11.6, 64, 3, l * 11, 52 + q * 4, 2.1, p.curta ? pele : roupa);
          m(l * 11, 51 + q * 4, 2, l * 11, 49 + q * 4, 1.8, pele);
        }
        b.poli(curva([[-4, 84 + sobe], [4, 84 + sobe], [10.4, 79 + sobe], [9.4, 66], [8.6, 58], [9, 47], [-9, 47], [-8.6, 58], [-9.4, 66], [-10.4, 79 + sobe]].map(([u, v]) => [X(u), Y(v)]), 4), (i, j) => tom(roupa, 0.6 - Math.abs((i - x) / (22 * e) - 0.12) - ((j - Y(84)) / (40 * e)) * 0.16 + 0.1 * Math.sin((i - x) * 0.6 / e + (j - y) * 0.5 / e), i, j));
        if (p.mochila) costas ? b.poli(curva([[-7, 80], [7, 80], [8, 58], [-8, 58]].map(([u, v]) => [X(u), Y(v)]), 4), (i, j) => tom(['#16191b', '#24292c', '#363d41'], j < Y(74) ? 0.8 : 0.4, i, j)) : [-1, 1].forEach((l) => b.linha(X(l * 6), Y(83), X(l * 7), Y(62), '#1d2225', 2));
        m(0, 82 + sobe, 3, 0, 88 + sobe, 2.8, pele);
        const cy = 93.5 + sobe;
        b.elipse(x + 0.5, Y(cy), 5.2 * e, 6.8 * e, (i, j) => tom(pele, 0.62 + (i - x) / (30 * e) - (j - Y(cy)) / (40 * e), i, j));
        if (costas) b.poli(curva([[-5.4, cy + 2], [-3, cy + 7.6], [3, cy + 7.6], [5.4, cy + 2], [4.6, cy - (p.longo ? 16 : 4)], [-4.6, cy - (p.longo ? 16 : 4)]].map(([u, v]) => [X(u), Y(v)]), 4), (i, j) => tom(cab, 0.4 + ruido(i, j) * 0.4, i, j));
        else {
          if (e > 0.5) b.px(X(-2.4), Y(cy), '#14100d'), b.px(X(2.4), Y(cy), '#14100d'), b.px(x, Y(cy - 4), pele[0]);
          b.poli(curva([[-5.6, cy], [-5, cy + 6], [0, cy + 8], [5, cy + 6], [5.6, cy], [3.6, cy + 3.6], [-3, cy + 4]].map(([u, v]) => [X(u), Y(v)]), 4), cab[1]);
          if (p.longo) for (const l of [-1, 1]) m(l * 5, cy + 2, 1.8, l * 5.6, cy - 13, 1.8, cab);
        }
      }
    });
  }

  function cachorro(t, x, y, s, f) {
    const e = metro(y) * 0.55;
    const c = ['#3a2816', '#573c22', '#745232', '#8c6841'];
    peca(t, CONT, (b) => {
      const X = (u) => x + u * e * s;
      const Y = (v) => y - v * e;
      for (const [u, q] of [[-0.42, 0], [-0.34, 2.6], [0.36, 3.2], [0.44, 0.6]]) {
        const a = Math.sin(f * 6.28 + q) * 0.2;
        b.membro(X(u), Y(0.5), 0.1 * e, X(u + a), Y(0.04), 0.05 * e, c);
      }
      b.membro(X(-0.4), Y(0.62), 0.19 * e, X(0.38), Y(0.64), 0.21 * e, c);
      b.membro(X(0.5), Y(0.74), 0.13 * e, X(0.66), Y(0.94), 0.12 * e, c);
      b.elipse(X(0.72), Y(1), 0.16 * e, 0.14 * e, c[2]);
      b.membro(X(0.8), Y(0.96), 0.08 * e, X(0.96), Y(0.93), 0.06 * e, c);
      b.px(X(1), Y(0.95), '#0b0b0b');
      b.membro(X(0.62), Y(1.1), 0.05 * e, X(0.56), Y(0.92), 0.06 * e, [c[0], c[0], c[1]]);
      b.membro(X(-0.58), Y(0.7), 0.05 * e, X(-0.8), Y(1 + Math.sin(f * 13) * 0.08), 0.04 * e, c);
      b.linha(X(0.52), Y(0.86), X(0.6), Y(0.7), '#7a2219', 2);
    });
    return [x + 0.55 * e * s, y - 0.8 * e];
  }

  const escuro = ['#0c0a09', '#16120f', '#231c18', '#352c26'];
  const castanho = ['#1d130d', '#2e1f16', '#443021', '#5b432f'];
  const grisalho = ['#3a3a3a', '#555553', '#74736f', '#908e88'];
  /* Cada um tem um roteiro: [segundo, x, y]. Entre dois pontos anda; no mesmo ponto, espera. */
  const reto = (t0, y, s, v) => {
    const k = (v || (y - HZ) * 1.07 * 0.78) || 1;
    return s > 0 ? [[t0, -30, y], [t0 + (W + 60) / k, W + 30, y]] : [[t0, W + 30, y], [t0 + (W + 60) / k, -30, y]];
  };
  const GENTE = [
    { p: { calca: 'jeans', camisa: 'creme', pele: 0, cabelo: escuro, curta: true, mochila: true }, r: reto(2, 173, 1) },
    { p: { calca: 'grafite', camisa: 'vinho', pele: 1, cabelo: castanho, longo: true, bolsa: true, peito: true }, r: reto(12, 171, -1) },
    { p: { calca: 'caqui', camisa: 'verde', pele: 2, cabelo: escuro, curta: true }, r: reto(27, 172, 1) },
    { p: { calca: 'grafite', camisa: 'grafite', pele: 1, cabelo: castanho }, r: reto(41, 174, -1) },
    { p: { calca: 'lilas', camisa: 'creme', pele: 0, cabelo: escuro, longo: true, saia: true, peito: true }, r: reto(55, 172, 1) },
    { p: { calca: 'jeans', camisa: 'mostarda', pele: 2, cabelo: escuro, curta: true, bone: 'grafite' }, r: reto(72, 173, -1) },
    { p: { calca: 'jeans', camisa: 'lilas', pele: 1, cabelo: castanho, longo: true, peito: true, celular: true }, r: reto(83, 171, 1) },
    /* calçada de cá */
    { p: { calca: 'grafite', camisa: 'creme', pele: 1, cabelo: castanho, longo: true, peito: true, bolsa: true }, r: reto(3, 215, -1) },
    { p: { calca: 'caqui', camisa: 'azulado', pele: 0, cabelo: grisalho, guia: true }, r: reto(13.4, 217, 1), cao: true },
    { p: { calca: 'jeans', camisa: 'grafite', pele: 2, cabelo: escuro, mochila: true }, r: reto(64.5, 214, -1) },
    /* mãe e criança */
    { p: { calca: 'jeans', camisa: 'vinho', pele: 0, cabelo: escuro, longo: true, peito: true, curta: true }, r: reto(74, 218, 1, 46), cad: 0.78 },
    { p: { calca: 'caqui', camisa: 'mostarda', pele: 0, cabelo: escuro, alt: 0.66, curta: true }, r: reto(73.3, 220, 1, 46), cad: 1.15 },
    /* travessia na faixa */
    { p: { calca: 'jeans', camisa: 'verde', pele: 1, cabelo: castanho, curta: true, mochila: true }, r: [[13, 510, 176], [17, 408, 178], [25.2, 408, 178], [31.6, 396, 211], [40.5, -30, 214]] },
    { p: { calca: 'grafite', camisa: 'lilas', pele: 2, cabelo: escuro, longo: true, saia: true, peito: true }, r: [[15.4, 510, 175], [18.4, 446, 178], [26.6, 446, 178], [33.4, 452, 211], [35, 516, 213]] },
    { p: { calca: 'caqui', camisa: 'creme', pele: 1, cabelo: grisalho, sacola: true }, r: [[19, 516, 212], [20.8, 428, 210], [24.4, 428, 210], [31.4, 424, 177], [45, 90, 172], [50, -30, 172]] },
    { p: { calca: 'grafite', camisa: 'mostarda', pele: 0, cabelo: escuro, curta: true, bone: 'vinho' }, r: [[28.6, 516, 174], [30.6, 434, 178], [36.8, 428, 211], [39, 516, 214]] },
    /* senhora que para e conversa com a policial */
    { p: { calca: 'grafite', camisa: 'vinho', pele: 1, cabelo: grisalho, coque: true, saia: true, peito: true, bolsa: true }, r: [[44, 516, 226], [46.6, 384, 229], [57.6, 384, 229], [60.4, 516, 226]], conversa: [47, 57.2] },
  ];
  R.azulado = ['#1b2229', '#2b3640', '#404f5c', '#5a6a77'];

  function ondeEsta(g, l) {
    const r = g.r;
    const t0 = r[0][0];
    const d = t0 + vira(l - t0);
    for (let i = 0; i < r.length - 1; i++) {
      const [a, x0, y0] = r[i];
      const [b, x1, y1] = r[i + 1];
      if (d < a || d >= b) continue;
      const k = (d - a) / (b - a);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const anda = dx !== 0 || dy !== 0;
      const vista = !anda ? (g.conversa ? -1 : y0 < 190 ? 0 : 2) : Math.abs(dx) > Math.abs(dy) * 1.3 ? Math.sign(dx) : dy > 0 ? 0 : 2;
      return { x: x0 + dx * k, y: y0 + dy * k, vista, anda, fase: d * (g.cad || 0.95), l: d };
    }
    return null;
  }

  /* ---------- pombos ---------- */
  const POMBOS = Array.from({ length: 6 }, (_, i) => ({ x: 392 + ruido(i, 3) * 70, y: 238 + ruido(i, 9) * 20, s: ruido(i, 4) > 0.5 ? 1 : -1, n: i }));
  const FOGE = 45.4;
  const VOLTA = 66;
  function pombos(t, l) {
    for (const p of POMBOS) {
      const f = l - FOGE - p.n * 0.12;
      const v = VOLTA + p.n * 0.5 - l;
      let { x, y } = p;
      let voa = false;
      if (f > 0 && v > 0) {
        const k = f < 5 ? f : v < 3 ? v : 9;
        if (k > 5) continue;
        voa = k > 0.05;
        x += k * k * 9 * (p.n % 2 ? 1 : -0.7) + k * 20;
        y -= k * 62 + k * k * 10;
      } else x += Math.sin(Math.floor(l * 0.4 + p.n) * 2.1) * 3;
      const bica = !voa && Math.floor(l * 3 + p.n * 1.7) % 7 < 2;
      peca(t, CONT, (b) => {
        const s = p.s;
        b.elipse(x, y - 4, 4, 2.6, (i, j) => (j < y - 4 ? '#6b7076' : '#4d5257'));
        b.linha(x - 3 * s, y - 4, x - 7 * s, y - 3, '#3a3f44', 2);
        const hy = bica ? y - 3 : y - 8;
        if (!bica) b.linha(x + 3 * s, y - 5, x + 4 * s, y - 7, '#3f5a55', 2);
        b.ret(x + 4 * s - 1, hy, 3, 2, '#555b62');
        b.px(x + (s > 0 ? 7 : -7) + (s > 0 ? -0.5 : 2.5), hy + 1, '#a08a6a');
        if (voa) {
          const a = Math.floor(l * 12 + p.n) % 2 ? -7 : 3;
          b.poli([[x - 3, y - 5], [x + 3, y - 5], [x + 1 - 5 * s, y - 5 + a]], '#878c91');
        } else b.linha(x, y - 2, x, y, '#8a4a3c');
      });
    }
  }

  /* ---------- a viatura ---------- */
  const K = 1.36;
  const VX = -87;
  const VY = 247;
  let lataria;
  const OX = 10;
  const OY = 134;
  function pintura(x, y) {
    const BR = ['#4a4e52', '#6b6f72', '#898c8c', '#a9aaa6'];
    const AM = ['#40321a', '#61491f', '#826528', '#a08340'];
    const CZ = ['#17191c', '#25292c', '#34393d', '#4a5055'];
    const k = x - (43 + (71 - y) * 0.5);
    if (y > 71 && x > 30) return BR;
    if (x < 118) return k < -4 ? AM : k < -1.5 ? BR : k < 7 ? CZ : k < 9 ? BR : k < 17 ? CZ : BR;
    const f = x - (131 + Math.max(0, 34 - y) * 0.12);
    return f < 0 ? BR : f < 5 + Math.max(0, y - 40) * 0.9 ? CZ : AM;
  }
  function montarViatura() {
    const t = new Tela(290, 142);
    const P = (l) => l.map(([x, y]) => [OX + x * K, OY - y * K]);
    const L = (x0, y0, x1, y1, c, g) => t.linha(OX + x0 * K, OY - y0 * K, OX + x1 * K, OY - y1 * K, c, g);
    const Q = (x, y, w, h, c) => t.ret(OX + x * K, OY - y * K, Math.max(1, Math.round(w * K)), Math.max(1, Math.round(h * K)), c);
    t.poli(P([[5, 13], [1, 22], [0, 34], [2, 43], [5, 49], [9, 61], [14, 70], [21, 74], [60, 77], [96, 77], [112, 74], [127, 63], [141, 53], [160, 51], [178, 48], [190, 43], [197, 37], [199, 29], [199, 16], [195, 12]]), (px, py) => {
      const x = (px - OX) / K;
      const y = (OY - py) / K;
      const v = y > 74 || (x > 142 && y > 47.5) ? 1 : y > 45 && y < 47.6 ? 1 : y > 31 ? 0.67 : y > 28 ? 0.5 : y > 19 ? 0.33 : 0;
      return tom(pintura(x, y), v - (x < 4 ? 0.3 : 0), px, py);
    });
    t.poli(P([[52, 9], [52, 16], [148, 16], [148, 9]]), PRETO[2]);
    t.poli(P([[176, 11], [176, 20], [200, 21], [200, 12]]), PRETO[2]);
    L(52, 16, 148, 16, PRETO[4]);
    L(178, 20, 199, 21, PRETO[4]);
    for (const x of [38, 162]) {
      const cx = OX + x * K;
      const cy = OY - 17 * K;
      t.elipse(cx, cy, 21 * K, 20.5 * K, (i, j) => (j < OY - 9 * K ? (Math.hypot(i - cx, j - cy) > 19.6 * K ? PRETO[4] : PRETO[2]) : 0));
      t.elipse(cx, cy + 1, 18.4 * K, 18.4 * K, '#050607');
    }
    const vinco = (l, c) => {
      for (let i = 0; i + 1 < l.length; i++) L(...l[i], ...l[i + 1], c);
    };
    vinco([[84, 74], [84, 17]], '#2a2d30');
    vinco([[130, 53], [133, 44], [132, 17]], '#1b1e20');
    vinco([[58, 28], [130, 30]], '#6d7072');
    vinco([[142, 52], [186, 45]], '#5e4312');
    for (const x of [62, 90]) Q(x, 46, 8, 2, '#c4c5bf'), Q(x, 44, 8, 1, '#3e4245');
    /* vidros, com a borracha em volta */
    const vid = (l) => {
      const c = l.reduce((a, p) => [a[0] + p[0] / l.length, a[1] + p[1] / l.length], [0, 0]);
      t.poli(P(l.map((p) => [p[0] + Math.sign(p[0] - c[0]) * 1.4, p[1] + Math.sign(p[1] - c[1]) * 1.4])), '#0a0b0d');
      t.poli(P(l), (x, y) => (y < OY - 66 * K ? '#0f1318' : '#171d23'));
    };
    vid([[52, 52], [52, 71], [80, 72], [80, 51]]);
    vid([[88, 51], [88, 72], [103, 71], [116, 62], [127, 52]]);
    t.poli(P([[113, 74], [128, 63], [141, 53], [135, 53], [122, 63], [109, 74]]), '#0c1014');
    L(113, 74, 139, 54, '#3b4650');
    t.poli(P([[106, 52], [105, 60], [111, 62], [113, 52]]), '#0b0e11'); /* encosto do banco */
    /* farol, grade e quebra-mato */
    t.poli(P([[180, 44], [189, 42], [197, 36], [196, 33], [181, 38]]), '#2b3136');
    t.poli(P([[184, 42], [190, 40], [196, 35], [186, 38]]), '#b5b09a');
    Q(188, 26, 6, 3, '#101214');
    L(202, 14, 204, 34, PRETO[3], 3);
    L(196, 33, 204, 34, PRETO[3], 3);
    L(196, 15, 202, 15, PRETO[3], 3);
    /* bagageiro e giroflex apagado */
    L(26, 80, 98, 82, PRETO[2], 3);
    L(26, 81, 98, 83, PRETO[4]);
    /* brasão da corporação */
    const bx = OX + 73 * K;
    const by = OY - 33 * K;
    t.elipse(bx, by, 12, 14, (x, y) => (Math.hypot((x - bx) / 12, (y - by) / 14) > 0.86 && Math.floor(Math.atan2(y - by, x - bx) * 5) % 2 ? 0 : '#c29a3a'));
    t.elipse(bx, by, 9, 11, '#2c4a2e');
    t.elipse(bx, by, 7.4, 9.2, '#c29a3a');
    t.elipse(bx, by + 1, 6, 6.6, (x, y) => (y > by + 3 ? '#3c6a3a' : '#5f8391'));
    t.ret(bx, by - 3, 1, 8, '#2a1c12');
    t.ret(bx - 3, by - 4, 7, 2, '#23402a');
    t.poli([[bx - 7, by - 11], [bx, by - 8], [bx + 7, by - 11], [bx + 4, by - 6], [bx - 4, by - 6]], '#a8822c');
    t.texto('POLÍCIA', OX + 89 * K, OY - 36.5 * K, '#0d0e10', F5);
    t.texto('MILITAR', OX + 89 * K, OY - 29.5 * K, '#0d0e10', F5);
    t.texto('19024', OX + 152 * K, OY - 47 * K, '#0d0e10');
    t.contorno('#050607');
    return t;
  }
  function viatura(t, l, carros) {
    sombra(t, VX - 5, VX + 205 * K, VY, 6, 0.95);
    t.colar(lataria, VX - OX, VY - OY);
    for (const x of [38, 162]) {
      const cx = VX + x * K;
      const cy = VY - 16 * K;
      const r = 16 * K;
      t.elipse(cx, cy, r, r, (i, j) => (Math.hypot(i - cx, j - cy) > r * 0.87 ? (Math.floor(Math.atan2(j - cy, i - cx) * 14) % 2 ? '#0a0b0c' : '#131517') : i - cx - (j - cy) > 8 ? '#212427' : '#141618'));
      t.elipse(cx, cy, r * 0.66, r * 0.66, '#2b3034');
      t.elipse(cx, cy, r * 0.59, r * 0.59, '#0a0b0c');
      for (let k = 0; k < 5; k++) for (const d of [-0.17, 0.17]) {
        const a = -1.57 + k * 1.2566;
        t.linha(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3, cx + Math.cos(a + d) * r * 0.6, cy + Math.sin(a + d) * r * 0.6, Math.sin(a) < 0 ? '#4a5055' : '#33383c', 2);
      }
      t.elipse(cx, cy, 3.4, 3.4, '#4a5055');
    }
    /* a rua passa no reflexo dos vidros */
    const vidros = [[[52, 52], [52, 71], [80, 72], [80, 51]], [[88, 51], [88, 72], [103, 71], [116, 62], [127, 52]]];
    for (const v of vidros) t.poli(v.map(([x, y]) => [VX + x * K, VY - y * K]), (x, y) => {
      const fixo = (x + y * 0.7) % 61;
      if (fixo < 5 || (fixo > 9 && fixo < 11)) return '#28313a';
      if (y > VY - 62 * K) for (const c of carros) if (x > 118 - c * 0.42 && x < 118 - c * 0.42 + 26) return '#323b42';
      return 0;
    });
    t.poli([[127, 57], [136, 58.5], [137, 51], [128, 50]].map(([x, y]) => [VX + x * K, VY - y * K]), PRETO[3]);
    t.linha(VX + 128 * K, VY - 57.4 * K, VX + 135 * K, VY - 58.4 * K, PRETO[5]);
    /* giroflex aceso, em ronda lenta */
    const f = Math.floor(l * 1.6) % 4;
    const gx = VX + 72 * K;
    const gy = VY - 90 * K;
    t.ret(gx + 6, gy + 8, 4, 5, PRETO[2]);
    t.ret(gx + 27, gy + 8, 4, 5, PRETO[2]);
    t.ret(gx - 2, gy + 7, 41, 2, PRETO[3]);
    t.ret(gx, gy, 37, 7, '#4a1511');
    t.ret(gx, gy, 37, 1, '#7a2a20');
    t.ret(gx + 16, gy, 5, 7, '#4d5458');
    const q = f === 0 ? 2 : f === 2 ? 23 : -1;
    if (q >= 0) {
      t.ret(gx + q, gy + 1, 12, 5, '#b83222');
      t.ret(gx + q + 3, gy + 2, 6, 2, '#dd8465');
      t.acender(gx + q + 6, gy + 3, 46, 26, 0.4, [1, 0.05, 0]);
      t.halo(gx + q + 6, gy + 3, 17, 10, '#7d2017', 0.6);
      if (!tema.dia) for (let i = 0; i < 160; i++) t.brilho(gx - 30 + ruido(i, 1) * 200, VY + 4 + ruido(i, 2) * 14, '#6a1f18', 0.35);
    }
  }

  /* ---------- a dupla ---------- */
  function cabeca(b, cx, cy, giro, o, S) {
    const s = giro < 0 ? -1 : 1;
    const a = Math.abs(giro);
    const pele = o.pele;
    const cab = o.cabelo;
    const e = S * 0.94;
    peca(b, CONT, (k) => {
      const q = (l, c, f) => k.poli(curva(l.map(([u, v]) => [cx + u * (f ? 1 : s) * e, cy + v * e]), 5), c);
      const perfil = a > 0.62;
      const meio = a > 0.22;
      k.elipse(cx, cy, (perfil ? 7.4 : 6.9) * e, 8.8 * e, (i, j) => tom(pele, 0.55 + (i - cx) / 30 - (j - cy) / 50, i, j));
      if (perfil) {
        q([[0, -5], [6.6, -5], [7.6, -1.6], [9.8, 1.4], [8, 2.6], [8.4, 4.6], [6.8, 7.8], [3, 9], [-1, 7]], (i, j) => tom(pele, 0.62 - (j - cy) / 40, i, j));
        k.ret(cx + 6.4 * s * e - (s < 0 ? 1 : 0), cy + 4.4 * e, 2, o.fala && Math.floor(o.l * 6) % 2 ? 2 : 1, o.mulher ? '#6b3a34' : pele[0]);
      } else if (meio) q([[4.6, -4], [7.4, -2.4], [8.2, 1.6], [7, 6], [3.6, 7.6]], pele[2]);
      /* cabelo: raspado nele, preso nela */
      if (perfil) q(o.mulher ? [[-7.8, -3], [-3, -7], [5, -6.4], [6, -4.6], [2, -3], [0.4, 1], [-2.6, 4.6], [-6.4, 5.4]] : [[-7.6, -4], [-3, -7], [4, -6], [3, -3.6], [0.6, -2.4], [0, 1], [-3, 2.4], [-5, 5.6], [-7.4, 2]], (i, j) => tom(cab, 0.45 + (ruido(i, o.mulher ? 1 : j) - 0.5) * 0.6 - (j - cy) / 40, i, j));
      else q([[-7.4, 0], [-7.2, -5], [0, -9], [7.2, -5], [7.4, 0], [5.4, 5.6], [0, 6.6], [-5.4, 5.6]], (i, j) => tom(cab, 0.42 + (ruido(i, o.mulher ? 1 : j) - 0.5) * 0.6 + (i - cx) / 40 - (o.mulher ? 0 : (j - cy) / 60), i, j), true);
      if (perfil) k.elipse(cx - 0.6 * s * e, cy + 0.8, 1.6, 2.4, pele[3]), k.px(cx - 0.6 * s * e, cy + 1, pele[1]);
      else {
        if (!meio || s > 0) k.ret(cx - (meio ? 6 : 8) * e, cy - 1, 2, 4, pele[1]);
        if (!meio || s < 0) k.ret(cx + (meio ? 5 : 7) * e, cy - 1, 2, 4, pele[3]);
      }
      /* boina preta, caída para a direita de quem veste */
      const boina = perfil
        ? s > 0 ? [[-7.8, -2.4], [-9.4, -5.6], [-7, -9.6], [0, -11.4], [6.4, -9.6], [8.2, -5.4], [7, -3.6], [0, -3]] : [[7.8, -2.4], [8.6, -6], [5, -10.4], [-1, -11], [-6.6, -9], [-8.2, -5], [-7, -3.6], [0, -3]]
        : [[-7.8, -2.6], [-8.2, -6], [-5, -10], [1, -11.2], [7, -10], [10.4, -6], [10, -2], [7.6, -1.6], [6, -3], [0, -2.6]];
      q(boina, (i, j) => tom(PRETO, 0.4 + monte(j, cy - 9 * e, 3) * 0.45 + (i - cx) / 60 - monte(j, cy - 3 * e, 1.6) * 0.3, i, j), true);
      if (perfil) {
        const ox = Math.round(cx + 5 * s * e) - (s < 0 ? 1 : 0);
        k.ret(ox, cy, 2, 1, '#17100d');
        k.px(ox + (s > 0 ? -1 : 2), cy, '#8f857a');
        k.ret(ox - (s < 0 ? 0 : 1), cy - 2, 3, 1, cab[1]);
      }
      if (perfil && s < 0) k.ret(cx - 6.4 * e, cy - 8 * e, 3, 3, '#a8822c'), k.px(cx - 5.4 * e, cy - 7 * e, '#d2b25a');
      if (!perfil) k.ret(cx - 1, cy - 2.6 * e, 1, 4, PRETO[1]), k.ret(cx + 1, cy - 2.6 * e, 1, 3, PRETO[1]);
    });
  }

  /** Policial militar de costas. o.braco: -1 mãos atrás, 0 soltas, 1 à frente; o.radio: mão esquerda na lapela. */
  function militar(t, x, y, o) {
    const S = 1.09 * (o.mulher ? 0.945 : 1);
    const F = o.mulher ? 0.9 : 1; /* largura dos ombros */
    const Q = o.mulher ? 1.04 : 1; /* quadril */
    for (let i = -34; i <= 34; i++) for (let j = -4; j <= 5; j++) t.brilho(x + i, y + j - 1, '#050607', 0.92 * (1 - Math.hypot(i / 36, j / 5.6)));
    const X = (u) => x + u * S;
    const Y = (v) => y - v * S;
    const pq = o.peso * 1.5;
    const po = o.peso * 0.5;
    const r = o.resp;
    const pts = (l) => curva(l.map(([u, v]) => [X(u), Y(v)]));
    peca(t, CONT, (b) => {
      /* pernas: calça tática com bolso, presa sobre o coturno */
      for (const l of [-1, 1]) {
        peca(b, JUNTA, (k) => {
          k.poli(pts([[5.4 * l, 12], [13 * l, 12], [13.4 * l, 5], [16 * l, 2.6], [15.4 * l, 0], [6 * l, 0], [5.4 * l, 4]]), (i, j) => tom(PRETO, 0.42 + monte(j, Y(9), 3) * 0.3 + (i - x) / 160 - (j > Y(1.4) ? 0.4 : 0), i, j));
          for (let v = 5; v < 12; v += 2) k.ret(X(9.2 * l) - 2, Y(v), 4, 1, PRETO[1]);
        });
        peca(b, JUNTA, (k) => {
          k.poli(pts([[0.6 * l + pq * 0.6, 60], [13.4 * l * Q + pq, 62], [14.8 * l * Q + pq, 53], [14.4 * l + pq * 0.6, 42], [13 * l + pq * 0.3, 31], [14 * l, 20], [13.8 * l, 12], [11.4 * l, 8.6], [6.6 * l, 8.8], [4.6 * l, 13], [4.6 * l, 22], [4 * l + pq * 0.3, 32], [1.8 * l + pq * 0.6, 47]]), (i, j) => {
            const v = (y - j) / S;
            const cx = misto(9.2 * l, 7.4 * l + pq, limita(v / 58, 0, 1));
            const u = ((i - x) / S - cx) / 6.6;
            let c = 0.5 + u * 0.2 - u * u * 0.22;
            /* dobras atrás do joelho, no gavião e sobre o cano da bota */
            const w = Math.sin(v * 0.95 + u * 1.7 * l + Math.sin(u * 3) * 0.6);
            c += w * 0.13 * (monte(v, 31, 6) + monte(v, 13, 5) * 1.2 + monte(v, 53, 4) * 0.6);
            c -= monte(v, 9.5, 2) * 0.25 + (u * l < -0.7 ? 0.14 : 0);
            return tom(BEGE, c, i, j);
          });
          /* bolso cargo na lateral */
          k.poli([[X(10 * l + pq * 0.5), Y(45)], [X(15.4 * l + pq * 0.5), Y(45)], [X(14.6 * l), Y(32)], [X(10 * l), Y(32)]], (i, j) => (j < Y(41.4) ? BEGE[4] : tom(BEGE, 0.5, i, j)));
          k.linha(X(10 * l + pq * 0.5), Y(41.2), X(15 * l + pq * 0.5), Y(41.2), BEGE[1]);
          k.linha(X(10 * l + pq * 0.4), Y(45), X(10 * l), Y(32), BEGE[1]);
        });
      }
      /* bolsos de trás */
      for (const l of [-1, 1]) {
        b.linha(X(4 * l + pq), Y(54.6), X(11 * l + pq), Y(55), BEGE[1]);
        b.linha(X(4 * l + pq), Y(52.4), X(11 * l + pq), Y(52.6), BEGE[1]);
      }

      /* braços: cotovelo sempre definido, nunca calculado */
      const lado = (l, parte) => {
        const solto = { e: [19.6 * l * F, 75], m: [19.4 * l, 55] };
        const frente = { e: [22 * l * F, 76], m: [10 * l, 69] };
        const tras = { e: [19.6 * l * F, 75], m: [1.8 * l, 58] };
        const k = Math.abs(o.braco);
        const alvo = o.braco < 0 ? tras : frente;
        let e = [0, 1].map((n) => misto(solto.e[n], alvo.e[n], k));
        let m = [0, 1].map((n) => misto(solto.m[n], alvo.m[n], k));
        if (l < 0 && o.radio) (e = [misto(e[0], -21.4, o.radio), misto(e[1], 78, o.radio)]), (m = [misto(m[0], -10, o.radio), misto(m[1], 95, o.radio)]);
        /* no café a mão de fora sobe ao lado do ombro, do lado para onde a cabeça vira */
        if (l === o.cafe) (e = [misto(23, 23.5, o.gole) * l * F, misto(76, 84, o.gole)]), (m = [misto(25, 13.4, o.gole) * l, misto(92, 105, o.gole)]);
        if (l === o.cafe) peca(b, CONT, (g) => copo(g, X(m[0] + po), Y(m[1]) - 4));
        peca(b, JUNTA, (g) => {
          const [ex, ey, mx, my] = [X(e[0] + po), Y(e[1] + r * 0.5), X(m[0] + po), Y(m[1])];
          if (parte === 'cima') {
            g.membro(X(14.4 * l * F + po), Y(94.6 + r), 5.4 * S * F, ex, ey, 4.5 * S * F, BEGE, 0.3);
            insignia(g, l);
            return;
          }
          /* mão */
          g.membro(misto(ex, mx, 0.86), misto(ey, my, 0.86), 2.7 * S, mx, my, 2.9 * S, o.pele);
          if (o.braco > -0.4) g.membro(mx, my, 2.8 * S, mx - l * 0.4, my + 3.4 * S * (1 - k), 2.1 * S, o.pele);
          g.membro(ex, ey, 4.3 * S * F, misto(ex, mx, 0.8), misto(ey, my, 0.8), 3.2 * S, BEGE, 0.3);
          if (!parte) g.membro(X(14.4 * l * F + po), Y(94.6 + r), 5.4 * S * F, ex, ey, 4.5 * S * F, BEGE, 0.3);
          /* punho abotoado */
          const [px, py] = [misto(ex, mx, 0.78), misto(ey, my, 0.78)];
          const a = Math.atan2(my - ey, mx - ex);
          g.linha(px - Math.sin(a) * 3 * S, py + Math.cos(a) * 3 * S, px + Math.sin(a) * 3 * S, py - Math.cos(a) * 3 * S, BEGE[1]);
          if (!parte) insignia(g, l);
        });
        if (parte === 'baixo') b.membro(X(e[0] + po), Y(e[1] + r * 0.5 + 1.6), 3.7 * S * F, X(e[0] + po), Y(e[1] + r * 0.5), 3.4 * S * F, BEGE);
      };
      /* bandeira do Paraná no braço direito, brevê da unidade no esquerdo */
      const insignia = (g, l) => {
          const [qx, qy] = [Math.round(X(18 * l * F + po)) - 2, Math.round(Y(88 + r))];
          if (l > 0) g.ret(qx, qy, 5, 5, '#9da29c'), g.ret(qx, qy, 3, 2, '#2f6a45'), g.ret(qx + 3, qy + 3, 2, 2, '#2f6a45'), g.px(qx + 2, qy + 2, '#35507a');
          else g.ret(qx, qy, 4, 5, '#3b4f6b'), g.ret(qx, qy, 4, 1, '#a8822c'), g.px(qx + 1, qy + 3, '#8a3a30');
      };
      const atras = o.braco < 0;
      for (const l of [-1, 1]) if (l !== o.cafe) lado(l, atras ? 'cima' : '');

      /* gandola: aparece nos ombros, sob o colete e na barra */
      const cint = o.mulher ? 10.6 : 12.4;
      peca(b, JUNTA, (k) => k.poli(pts([[-5 + po, 102.6 + r], [5 + po, 102.6 + r], [11 * F + po, 100 + r], [16.4 * F + po, 96 + r], [16 * F + po, 86], [cint + pq * 0.6 + 1.4, 70], [13 * Q + pq, 59], [-13 * Q + pq, 59], [-cint + pq * 0.6 - 1.4, 70], [-16 * F + po, 86], [-16.4 * F + po, 96 + r], [-11 * F + po, 100 + r]]), (i, j) => {
        const v = (y - j) / S;
        const u = (i - x) / S / 16;
        return tom(BEGE, 0.52 + u * 0.22 + monte(v, 99 + r, 3) * 0.2 + Math.sin(v * 0.9 + u * 4) * 0.1 * (v < 72 ? 1 : 0.3), i, j);
      }));
      /* gola */
      b.poli(pts([[-5.6 + po, 102 + r], [-4.6 + po, 105.4 + r], [4.6 + po, 105.4 + r], [5.6 + po, 102 + r], [0 + po, 100.6 + r]]), (i, j) => tom(BEGE, j < Y(104 + r) ? 0.75 : 0.45, i, j));
      /* colete balístico */
      peca(b, PRETO[0], (k) => {
        k.poli(pts([[-6 + po, 100.4 + r], [0 + po, 99 + r], [6 + po, 100.4 + r], [10.4 * F + po, 99 + r], [12 * F + po, 93 + r], [13.4 * F + po, 86], [cint + 0.6 + pq * 0.5, 74], [cint + 1 + pq * 0.8, 63], [-cint - 1 + pq * 0.8, 63], [-cint - 0.6 + pq * 0.5, 74], [-13.4 * F + po, 86], [-12 * F + po, 93 + r], [-10.4 * F + po, 99 + r]]), (i, j) => {
          const v = (y - j) / S;
          const u = (i - x) / S / 13;
          let c = 0.34 + u * 0.16 - u * u * 0.12 + monte(v, 97 + r, 3) * 0.22;
          c -= monte(u, 0.02, 0.05) * 0.08;
          if (v < 74 && Math.abs(v - 72) < 0.6) c -= 0.2;
          if (v < 74) c += Math.sin(v * 1.3) * 0.05;
          return tom(PRETO, c, i, j);
        });
        /* alça de resgate e fitas laterais */
        k.linha(X(-3 + po), Y(97.6 + r), X(3 + po), Y(97.6 + r), PRETO[4]);
        for (const l of [-1, 1]) k.linha(X(l * (cint - 2) + pq * 0.6), Y(69), X(l * (cint + 1) + pq * 0.6), Y(69), PRETO[4]);
      });
      const ins = (s, v) => b.texto(s, Math.round(X(po) - b.largura(s) / 2), Math.round(Y(v + r)), LETRA);
      ins('POLÍCIA', 90.4);
      ins('MILITAR', 83.8);

      /* cinto de guarnição, com porta-algemas, carregador e coldre */
      peca(b, CONT, (k) => {
        const w = 13.6 * Q;
        k.poli([[X(-w + pq), Y(63)], [X(w + pq), Y(63)], [X(w + pq), Y(58.4)], [X(-w + pq), Y(58.4)]], (i, j) => (j < Y(62.2) ? PRETO[4] : PRETO[2]));
        const bolsa = (u, w2, a, h) => {
          k.ret(X(u + pq), Y(a), Math.round(w2 * S), Math.round(h * S), PRETO[2]);
          k.ret(X(u + pq), Y(a), Math.round(w2 * S), 1, PRETO[5]);
          k.ret(X(u + pq), Y(a - 3), Math.round(w2 * S), 1, PRETO[1]);
        };
        bolsa(-14.6, 4.4, 64.6, 10);
        if (!o.mulher) bolsa(-7, 5.4, 64, 7.4);
        bolsa(7, 4, 64, 7);
      });
      peca(b, CONT, (k) => {
        const u = 13.4 * Q + pq;
        k.poli([[X(u), Y(60)], [X(u + 5.6), Y(60)], [X(u + 5), Y(44)], [X(u + 1.2), Y(44)]], (i, j) => tom(PRETO, 0.45 + (i - X(u)) / 20, i, j));
        k.poli([[X(u + 0.6), Y(66)], [X(u + 4.6), Y(66.6)], [X(u + 4.8), Y(60)], [X(u + 1), Y(60)]], PRETO[3]);
        k.linha(X(u + 0.8), Y(66), X(u + 4.6), Y(66.4), PRETO[5]);
      });

      /* pescoço e cabeça */
      const cx = X(po + o.giro * 1.3);
      const cy = Y(112.6 + r - (o.baixa || 0) * 1.6);
      b.membro(X(po), Y(103 + r), (o.mulher ? 3.9 : 4.9) * S, misto(X(po), cx, 0.7), cy + 4 * S, (o.mulher ? 3.7 : 4.6) * S, o.pele);
      b.linha(X(-5 + po), Y(103.8 + r), X(5 + po), Y(103.8 + r), BEGE[4]);
      cabeca(b, cx, cy, o.giro, o, S);
      if (Math.abs(o.giro) <= 0.62) {
        b.membro(cx, cy + 6 * S, (o.mulher ? 3.6 : 4.5) * S, X(po), Y(104.6 + r), (o.mulher ? 3.7 : 4.7) * S, o.pele);
        b.elipse(cx, cy + 1.6 * S, 5.8 * S, 4.6 * S, (i, j) => (j > cy ? tom(o.cabelo, 0.4 + (i - cx) / 40, i, j) : 0));
        b.poli(pts([[-5.8 + po, 101.8 + r], [-5 + po, 104.6 + r], [5 + po, 104.6 + r], [5.8 + po, 101.8 + r], [0 + po, 100.8 + r]]), (i, j) => tom(BEGE, j < Y(103.6 + r) ? 0.75 : 0.45, i, j));
      }
      if (o.mulher) {
        /* trança: sai da nuca e assenta sobre a gola */
        const nx = cx - o.giro * 4.4 * S;
        peca(b, '#0a0807', (k) => {
          for (let i = 0; i < 6; i++) {
            const v = cy + (3.4 + i * 2.9) * S;
            const u = misto(nx, X(po - 0.6), Math.min(1, i / 3));
            k.elipse(u + (i % 2 ? 0.7 : -0.7), v, (2.9 - i * 0.22) * S, 2.1 * S, (a, c) => tom(o.cabelo, 0.62 - Math.abs(a - u) / 6 + (c < v ? 0.2 : -0.1), a, c));
          }
          k.ret(X(po - 0.6) - 1, cy + 19.6 * S, 3, 1, PRETO[3]);
          k.ret(X(po - 0.6) - 1, cy + 20.6 * S, 2, 2, o.cabelo[1]);
        });
      }
      if (o.cafe) lado(o.cafe, '');
      if (atras) {
        lado(-1, 'baixo'), lado(1, 'baixo');
        /* uma mão segura a outra */
        if (o.braco < -0.85) {
          const [hx, hy] = [X(0.4 + po), Y(57.4)];
          peca(b, JUNTA, (k) => {
            k.membro(hx - 3, hy - 0.6, 2.9 * S, hx + 2.6, hy + 0.8, 2.8 * S, o.pele);
            for (let i = 0; i < 3; i++) k.linha(hx - 3 + i * 2.2, hy + 0.6, hx - 2.4 + i * 2.2, hy + 3, o.pele[1]);
          });
        }
      }
    }, SOL, 0.55);
  }

  /** Para onde cada um olha: [segundo, giro]. */
  const OLHA_ELE = [[0, -0.1], [2.4, -0.1], [3.2, 0.4], [7, 0.4], [7.9, 0.85], [10.6, 0.85], [11.4, 0], [15, 0], [15.8, -0.8], [18, -0.8], [21, 0.8], [24, 0.8], [25, 0.4], [33, 0.4], [34, 0], [40, 0], [40.8, -0.4], [45, -0.4], [46, 0.75], [49.4, 0.75], [50.4, 0], [60, 0], [61, -0.75], [70.4, -0.75], [71.4, 0.1], [77, 0.1], [77.8, -0.4], [80, -0.4], [83, 0.75], [86, 0.75], [87, -0.1], [90, -0.1]];
  const OLHA_ELA = [[0, 0.4], [4, 0.4], [4.8, 0.8], [6.6, 0.8], [9.6, -0.8], [12, -0.8], [13, 0], [18, 0], [18.8, 0.4], [28, 0.4], [28.8, 0.8], [33, 0.8], [36, -0.4], [41, -0.4], [42, 0.1], [45.6, 0.1], [46.4, 0.9], [58.6, 0.9], [59.6, 0.4], [63, 0.4], [64, 0], [69, 0], [70, 0.8], [73, 0.8], [76, -0.8], [79, -0.8], [82.6, 0.8], [86, 0.8], [87, 0.4], [90, 0.4]];
  const chave = (ks, l) => {
    for (let i = 0; i < ks.length - 1; i++) if (l < ks[i + 1][0]) return misto(ks[i][1], ks[i + 1][1], suave(ks[i][0], ks[i + 1][0], l));
    return ks[ks.length - 1][1];
  };
  const RADIO = [61.4, 71];

  const cena = {
    nome: 'Ponto Base da PMPR',
    detalhe: 'Polícia Militar do Paraná · ponto base no centro de Curitiba',
    relogio: { x: 240, y: 9, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#94907d' },
    foco: [180, 340, 275], /* em pé: de onde a onde a vista passeia e onde para no café */
    evento: { nome: 'Ver a travessia', em: 21, periodo: PERIODO },
    iniciar() {
      fundo = montarFundo();
      poste = new Tela(W, H);
      const n = lampadas.length;
      montarPoste(poste, 362, GUIA + 4, 148);
      lampadas.splice(n);
      poste.graduar(NOITE);
      tema.clarear = true;
      montarFrota();
      montarOnibus();
      lataria = montarViatura();
      tema.clarear = false;
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      if (cafe) tempo += s;
      const l = vira(Math.floor(tempo * 12 + 0.001) / 12);
      t.d.set(fundo.d);
      t.x0 = 0;
      t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      semaforo(t, l);

      /* tudo o que anda, do mais longe para o mais perto */
      const fila = [];
      const noVidro = [];
      for (const c of frota) {
        const [f, freia] = andar(c, l);
        const x = Math.round(f - c.m.L * c.m.e);
        if (x < W + 60) fila.push([c.y, () => carro(t, c.m, x, c.y, freia)]), noVidro.push(f);
      }
      fila.push([LONGE + 0.1, () => passaOnibus(t, Math.round(vira(l - 65) * 108 - onibus.L), LONGE)]);
      fila.push([PERTO + 0.1, () => moto(t, Math.round(vira(l - 15.6) * 128 - 60), PERTO - 2)]);
      fila.push([GUIA + 4, () => {
        t.colar(poste, 0, 0);
        for (const s of [-1, 1]) t.halo(362 + s * 14, GUIA + 4 - 148 * 0.93, 30, 26, '#c2a66c', 0.75);
        t.acender(362, 236, 120, 40, 0.5, [1, 0.86, 0.58]);
      }]);
      for (const g of GENTE) {
        const o = ondeEsta(g, l);
        if (!o || o.x < -28 || o.x > W + 28) continue;
        if (g.conversa) {
          const [a, b] = g.conversa;
          o.fala = l > a && l < b && l % 5 < 3.4;
          o.gesto = pulso(a + 0.4, b - 0.6, l) * (0.7 + 0.5 * Math.sin(l * 3.4));
        }
        fila.push([o.y, () => {
          pessoa(t, Math.round(o.x), Math.round(o.y), g.p, o);
          if (g.cao) {
            const [cx, cy] = cachorro(t, Math.round(o.x + 46), Math.round(o.y + 2), 1, o.fase * 1.6);
            const e = ((o.y - HZ) * 1.07) / 100;
            const ax = o.x + 11 * e;
            const ay = o.y - 61 * e;
            for (let i = 0; i <= 24; i++) t.px(misto(ax, cx, i / 24), misto(ay, cy, i / 24) + Math.sin((i / 24) * Math.PI) * 5, '#7a2219');
          }
        }]);
      }
      fila.sort((a, b) => a[0] - b[0]);
      for (const f of fila) f[1]();

      viatura(t, l, noVidro);
      pombos(t, l);

      if (cafe) {
        const q = Math.floor(s * 12) / 12;
        mesinha(t, 275, 254, q, 40);
        [[222, 262, 1, false], [328, 261, -1, true]].forEach(([x, y, lado, mulher], i) => {
          const g = gole(q, i);
          const c = (q + i * 9) % 64;
          const rua = g < 0.05 && !falando(q, i) ? suave(24, 25, c) - suave(29, 30, c) + suave(52, 53, c) - suave(57, 58, c) : 0;
          militar(t, x, y, {
            l: q, mulher, giro: misto(0.85, 0.1, rua) * lado, resp: respira(q, i), peso: lado * 0.6, braco: 0, radio: 0, baixa: 0, cafe: lado, gole: g,
            fala: falando(q, i), pele: PELES[i],
            cabelo: mulher ? ['#0a0807', '#15100d', '#231a15', '#372a22'] : ['#0b0908', '#14100e', '#1f1916', '#2e2622'],
          });
          if (g < 0.2) vapor(t, x + 27 * lado, y - 110, q);
        });
        return;
      }

      const radio = pulso(RADIO[0], RADIO[1], l, 0.9);
      const acena = pulso(47.6, 48.6, l, 0.4) + pulso(56.4, 57.3, l, 0.4) + pulso(83.4, 84.4, l, 0.4);
      militar(t, 232, 262, {
        l,
        giro: chave(OLHA_ELE, l),
        resp: Math.sin(l * 1.396) > 0 ? 1 : 0,
        peso: misto(-1, 1, suave(17, 18.6, l) - suave(52, 53.6, l)),
        braco: 1 - suave(33, 34.2, l) + suave(58, 59.2, l),
        radio,
        baixa: radio * 0.8,
        fala: radio > 0.9 && l % 3.4 < 2,
        pele: PELES[0],
        cabelo: ['#0b0908', '#14100e', '#1f1916', '#2e2622'],
      });
      militar(t, 318, 261, {
        l,
        mulher: true,
        giro: chave(OLHA_ELA, l),
        resp: Math.sin(l * 1.396 + 1.8) > 0 ? 1 : 0,
        peso: misto(1, -1, suave(26, 27.6, l) - suave(66, 67.6, l)),
        braco: -1 + 2 * suave(44, 46.6, l) - 2 * suave(72, 74.6, l),
        baixa: acena,
        fala: l > 50 && l < 56.6 && l % 5 >= 3.4,
        pele: PELES[1],
        cabelo: ['#0a0807', '#15100d', '#231a15', '#372a22'],
      });
    },
  };
  void F3;
  return cena;
})();
