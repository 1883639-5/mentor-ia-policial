/* A Polícia Rodoviária Federal fiscaliza um ônibus: sobe, tira as malas, o cão aponta uma delas e um passageiro sai preso. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, peca, mancha, noite, tema, ceuDia, vapor, mesinha, sombraNoChao, copo, pessoa, defronte, andando, misto, suave, gole, falando, respira, F5 } = PX;
  const NOITE = noite(0.42, 0.34, 0.37, 0.47);
  const CONT = '#060708';
  const E = 0.56;
  const PERIODO = 150;
  const OURO = '#d2a63a';
  const lim = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));

  /* ---------- gente ---------- */
  const AZUL = ['#0c121d', '#141d2e', '#1e2a40', '#2b3a55', '#40526f'];
  const COLETE = ['#0a0c0f', '#14171b', '#1f2328', '#2d3238', '#454c53'];
  const CAQUI = ['#4b412f', '#6d6048', '#8f8063', '#ab9b7c', '#c4b596'];
  const bone = (k, g, e) => {
    k.poli(g([[-7.2, -2.6], [-7, -7.6], [-2, -10.6], [4, -9.4], [6.6, -5.2], [12, -3.6], [11.8, -2.4], [5, -3.4]]), (i, j) => (j < g([[0, -7]])[0][1] ? AZUL[3] : AZUL[2]));
    const [[a, b]] = g([[3.6, -7.4]]);
    k.ret(a, b, 2, 2, OURO);
    void e;
  };
  const manga = (k, x, y) => (k.ret(x - 2, y - 1, 4, 3, '#357a4e'), k.ret(x - 1, y, 2, 1, '#d5b545'));
  const peito = (k, P) => {
    const [a, b] = P(-9.6, 9);
    k.ret(a, b, 2, 5, OURO);
    const [c, d] = P(7.4, 8);
    k.ret(c, d, 2, 2, OURO);
  };
  const PRF = {
    calca: CAQUI, camisa: AZUL, colete: COLETE, bota: ['#2f2517', '#473924', '#5f4e33', '#7a6648'], pele: ['#46301f', '#74513a', '#9a7052', '#b78b69'], cabelo: ['#0d0a08', '#1a1410', '#2a201a'],
    coldre: true, cabeca: bone, manga, peito, letreiro: 'PRF', corLetreiro: OURO, cabecaDefronte: (k, x, y, e) => k.poli([[x - 7.6 * e, y - 2 * e], [x - 7 * e, y - 9 * e], [x, y - 11.4 * e], [x + 7 * e, y - 9 * e], [x + 7.6 * e, y - 2 * e]], AZUL[2]),
  };
  const ELE = PRF;
  const ELA = {
    ...PRF, fem: true, pele: ['#5a3d2d', '#8c6249', '#b48566', '#cd9f80'], cabelo: ['#160e09', '#2c1c13', '#42301f'],
    rabo: (k, g, e) => {
      const [a, b, c] = g([[-6, -2], [-10.6, 2], [-10, 12]]);
      k.membro(a[0], a[1], 2.2 * e, b[0], b[1], 2.8 * e, ['#160e09', '#2c1c13', '#42301f']);
      k.membro(b[0], b[1], 2.8 * e, c[0], c[1], 1.5 * e, ['#160e09', '#2c1c13', '#42301f']);
    },
  };
  const CANIL = { ...PRF, pele: ['#2e1f16', '#4d3526', '#6b4c38', '#86644d'], barba: true };
  const PRESO = { calca: ['#1a2230', '#273244', '#37455a', '#4a5a71'], camisa: ['#39302c', '#544743', '#6f5f59', '#8a7871'], bota: ['#77756d', '#97958b', '#b3b0a5', '#cbc8bc'], pele: ['#4b3323', '#775239', '#9b7053', '#b58a6a'], cabelo: ['#0f0b08', '#1e1712', '#30261e'] };
  const MOTORISTA = { calca: ['#10141c', '#1b212c', '#28303d', '#384252'], camisa: ['#75797b', '#9b9fa0', '#bbbebc', '#d3d5d0'], bota: ['#0d0e10', '#1a1c1f', '#2b2e32', '#43474c'], pele: ['#523a29', '#825c43', '#a87c5e', '#c29878'], cabelo: ['#3b3d3f', '#5c5f61', '#808384'], curta: true };

  /* ---------- malas ---------- */
  const MALAS = [
    { c: ['#5a1c1d', '#80292a', '#a33a37'], w: 21, h: 17, dura: true },
    { c: ['#121417', '#1f2327', '#30363b'], w: 25, h: 13 },
    { c: ['#1d3328', '#2b4a3a', '#3d6350'], w: 22, h: 16, dura: true },
    { c: ['#1c2230', '#2a3346', '#3d4a62'], w: 25, h: 14 },
    { c: ['#4f3d62', '#6c5584', '#8a72a2'], w: 18, h: 18, dura: true },
  ];
  const CHAO = [118, 156, 194, 232, 270].map((x) => [x, 246]);
  const SUSPEITA = 3;
  /** Mala com a alça em (x, y). */
  function mala(b, x, y, n) {
    const { c, w, h, dura } = MALAS[n];
    x = Math.round(x);
    y = Math.round(y);
    peca(b, CONT, (k) => {
      k.ret(x - 4, y, 8, 1, '#50565b'), k.ret(x - 4, y, 1, 4, '#50565b'), k.ret(x + 3, y, 1, 4, '#50565b');
      const l = x - (w >> 1);
      if (dura) {
        k.ret(l, y + 4, w, h, c[1]);
        for (let i = 2; i < w - 1; i += 4) k.ret(l + i, y + 5, 1, h - 2, c[0]);
        k.ret(l, y + 4, w, 1, c[2]), k.ret(l + w - 1, y + 4, 1, h, c[0]), k.ret(l, y + 4 + (h >> 1), w, 1, c[0]);
        k.ret(l + 1, y + 4 + h, 3, 2, '#15171a'), k.ret(l + w - 4, y + 4 + h, 3, 2, '#15171a');
      } else {
        k.poli([[l + 2, y + 4], [l + w - 2, y + 4], [l + w, y + 8], [l + w, y + 5 + h], [l, y + 5 + h], [l, y + 8]], (i, j) => (j < y + 7 ? c[2] : i < l + 4 || i > l + w - 5 ? c[0] : c[1]));
        k.ret(l + 6, y + 5, 1, h, c[2]), k.ret(l + w - 7, y + 5, 1, h, c[2]);
        k.ret(l + 9, y + 9, w - 18, 4, c[0]);
      }
    });
  }
  const altMala = (n) => MALAS[n].h + (MALAS[n].dura ? 6 : 5);

  /* ---------- o cão: pastor belga ---------- */
  const PELO = ['#3a2413', '#5e3d20', '#835830', '#a37542', '#bd9159'];
  const MASC = ['#0d0a08', '#1a1410', '#2a211a', '#3c3026'];
  /** `pe` de 0 (sentado) a 1; `fareja` baixa o focinho; `f` é a passada, ou nulo parado. */
  function cao(t, x, y, lado, o) {
    const p = o.pe;
    const m2 = (a, b) => [misto(a[0], b[0], p), misto(a[1], b[1], p)];
    const quadril = m2([-10, 9], [-15, 25]);
    const ombro = m2([4, 24], [10, 27]);
    const cab = [misto(misto(9, 18, p), 24, o.fareja), misto(misto(39, 39, p), 9 + (o.cheira || 0), o.fareja)];
    const X = (u) => x + u * lado;
    const Y = (v) => y - v;
    sombraNoChao(t, x, y, 20);
    peca(t, CONT, (b) => {
      const m = (k, a, r, c, r2, pal) => k.membro(X(a[0]), Y(a[1]), r, X(c[0]), Y(c[1]), r2, pal);
      const passo = (d) => (o.f === null || o.f === undefined ? 0 : Math.sin((o.f + d) * 6.283) * 5);
      const ergue = (d) => (o.f === null || o.f === undefined ? 0 : Math.max(0, Math.cos((o.f + d) * 6.283)) * 2.4);
      const esc = PELO.map((_, i) => PELO[Math.max(0, i - 1)]);
      const tras = (k, dx, d, pal) => {
        const j = m2([4, 12], [-13 + passo(d) * 0.4, 15]);
        const h = m2([-6, 3], [-20 + passo(d) * 0.7, 9]);
        const f = m2([4, 1.6], [-17 + passo(d), 1.6 + ergue(d)]);
        m(k, [quadril[0] + dx, quadril[1]], 5.6, [j[0] + dx, j[1]], 3.4, pal);
        m(k, [j[0] + dx, j[1]], 3.2, [h[0] + dx, h[1]], 2, pal);
        m(k, [h[0] + dx, h[1]], 1.9, [f[0] + dx, f[1]], 1.7, pal);
        m(k, [f[0] + dx, f[1]], 1.6, [f[0] + dx + 2.6, f[1]], 1.4, pal);
      };
      const frente = (k, dx, d, pal) => {
        const f = [misto(7, 11, p) + passo(d) + dx, 1.6 + ergue(d)];
        m(k, [ombro[0] + 1 + dx, ombro[1] - 3], 3.8, [misto(ombro[0], f[0], 0.5) + dx * 0.5 + 0.6, 13], 2.4, pal);
        m(k, [misto(ombro[0], f[0], 0.5) + dx * 0.5 + 0.6, 13], 2.3, f, 1.7, pal);
        m(k, f, 1.6, [f[0] + 2.6, f[1]], 1.4, pal);
      };
      peca(b, CONT, (k) => {
        const a = m2([-15, 5], [-20, 25]);
        const c = m2([-23, 3], [-26, 16]);
        const d = m2([-30, 3 + o.rabo * 2], [-27 + o.rabo * 4, 8]);
        m(k, a, 2.4, c, 2.2, PELO), m(k, c, 2.2, d, 1.3, MASC);
      });
      peca(b, CONT, (k) => tras(k, 3, 0.5, esc));
      peca(b, CONT, (k) => frente(k, 3, 0, esc));
      peca(b, CONT, (k) => m(k, quadril, misto(7.2, 5.8, p), ombro, 7, PELO));
      peca(b, CONT, (k) => m(k, [ombro[0] + 1, ombro[1] + 1], 5.6, [misto(cab[0] - 2, cab[0] - 5, o.fareja), cab[1] - misto(2, -2, o.fareja)], 3.8, PELO));
      peca(b, CONT, (k) => tras(k, 0, 0, PELO));
      peca(b, CONT, (k) => frente(k, 0, 0.5, PELO));
      /* peitoral azul com o distintivo */
      peca(b, CONT, (k) => {
        const c = [misto(ombro[0], quadril[0], 0.26), misto(ombro[1], quadril[1], 0.26)];
        const a = Math.atan2(ombro[1] - quadril[1], ombro[0] - quadril[0]);
        const P = (u, v) => [X(c[0] + u * Math.cos(a) - v * Math.sin(a)), Y(c[1] + u * Math.sin(a) + v * Math.cos(a))];
        k.poli([P(-6, 7.6), P(5, 7.8), P(8.4, 2), P(5, -4), P(1, -7), P(-3, -7), P(-6, 0)], AZUL[3]);
        k.linha(...P(-6, 7), ...P(5, 7.2), AZUL[4]);
        const [u, v] = P(-0.5, 1);
        k.ret(u - 1, v - 1, 3, 3, OURO);
        o.coleira = P(1, 9);
      });
      const inc = o.fareja * 0.9;
      const G = (l) => l.map(([u, v]) => [X(cab[0]) + (u * Math.cos(inc) - v * Math.sin(inc)) * lado, Y(cab[1]) + u * Math.sin(inc) + v * Math.cos(inc)]);
      peca(b, CONT, (k) => {
        k.poli(G([[-1, -3], [0.6, -10.4], [3.4, -3]]), MASC[1]);
        k.elipse(X(cab[0]), Y(cab[1]), 4.6, 4.3, (i, j) => PELO[j < Y(cab[1]) - 1 ? 3 : 2]);
        k.poli(G([[2, -2.8], [5.6, -1.8], [10.4, -0.4], [10.4, 1.6], [8, 2.8], [2, 3.6]]), MASC[2]);
        k.poli(G([[-4, -2], [-2.8, -10.6], [0.8, -4]]), MASC[2]);
        const [[a, c], [d, f]] = G([[9.8, -0.4], [3, -1]]);
        k.ret(a - (lado < 0 ? 1 : 0), c, 2, 2, '#040404');
        k.px(d, f, '#040404');
        if (o.lingua) k.ret(...G([[7, 3]])[0], 2, 3, '#94504f');
      });
    });
    return o.coleira;
  }

  /* ---------- o ônibus ---------- */
  const BX = 70;
  const BL = 326;
  const BY = 226;
  const PORTA = [366, 27]; /* começo e largura da porta */
  const RODAS = [128, 156, 344];
  const BAGA = [[178, 50], [232, 50], [286, 40]];
  const PINTURAS = [
    { b: ['#8d3230', '#a33d38', '#bb5148'], f: '#d8d2c2', g: '#33383d' },
    { b: ['#223a5e', '#2d4a75', '#41628f'], f: '#c9a13a', g: '#d5d8d3' },
    { b: ['#a3a7a5', '#bcbfbb', '#d2d4ce'], f: '#2f6a4a', g: '#20444f' },
  ];
  const onibus = [];
  const cores = [];
  const apaga = (h) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    const [s, k] = tema.dia ? [0.72, 0.98] : [0.6, 0.56];
    return '#' + [r, g, b].map((q, i) => Math.round((l + (q - l) * s) * k + (i === 2 && !tema.dia ? 5 : 0)).toString(16).padStart(2, '0')).join('');
  };
  function fazerOnibus(n) {
    const t = new Tela(W, H);
    const P = PINTURAS[n];
    const x0 = BX;
    const x1 = BX + BL;
    const v = tema.dia ? ['#25323a', '#34454f', '#56707b'] : ['#2c2a20', '#4c4633', '#6b6246'];
    peca(t, CONT, (b) => {
      b.poli([[x0 + 1, 108], [x0 + 8, 101], [x1 - 26, 101], [x1 - 12, 106], [x1 - 2, 150], [x1, 178], [x1 - 1, 216], [x0, 216]], (i, j) => {
        if (j < 105) return P.b[2];
        const faixa = 170 - (i - x0) * 0.09 + Math.sin((i - x0) * 0.014) * 11;
        if (j > faixa && j < faixa + 4) return P.f;
        if (j > faixa + 4 && j < faixa + 13) return P.g;
        return P.b[j < 152 ? 1 : j > 206 ? 0 : 1];
      });
      b.ret(x0 + 40, 97, 60, 5, P.b[0]), b.ret(x0 + 190, 97, 44, 5, P.b[0]);
      /* faixa de vidros, com colunas e cortinas */
      b.poli([[x0 + 7, 112], [x1 - 34, 112], [x1 - 34, 146], [x0 + 7, 146]], (i, j) => {
        const c = (i - x0 - 7) % 38;
        if (c < 2) return '#14181b';
        if (c < 6 && ruido(((i - x0 - 7) / 38) | 0, n + 3) > 0.35) return tema.dia ? '#5d6a70' : '#6b5a3c';
        return j < 115 ? v[0] : (i + j * 2) % 61 < 7 && tema.dia ? v[2] : tema.dia ? v[1] : j > 134 ? v[1] : v[2];
      });
      /* para-brisa visto de lado */
      b.poli([[x1 - 27, 108], [x1 - 14, 109], [x1 - 5, 148], [x1 - 4, 166], [x1 - 20, 166]], (i, j) => ((i + j) % 23 < 4 ? v[2] : v[1]));
      b.linha(x1 - 7, 132, x1 + 5, 128, '#14181b', 2), b.ret(x1 + 3, 128, 5, 15, '#191d20');
      b.ret(x1 - 8, 188, 7, 8, '#dcd9c6'), b.ret(x0, 176, 3, 20, '#8d2620');
      b.ret(x0, 207, BL - 1, 2, '#22262a');
      b.texto('INTERESTADUAL', x0 + 14, 158, P.f, F5);
      for (let i = x0 + 14; i < x1 - 40; i += 46) b.ret(i, 203, 6, 2, '#c4872d');
      for (const [a, w] of BAGA) {
        b.linha(a, 176, a, 206, P.b[0]), b.linha(a + w, 176, a + w, 206, P.b[0]), b.linha(a, 176, a + w, 176, P.b[0]);
        b.ret(a + w / 2 - 3, 200, 6, 2, '#22262a');
      }
    });
    for (const x of RODAS) t.elipse(x, 214, 17, 18, (i, j) => (j < 217 ? '#08090a' : 0));
    /* à noite a lataria apaga; os vidros acesos continuam acesos */
    const vidros = v.map((c) => c.toLowerCase());
    t.graduar((r, g, b) => {
      const h = '#' + [r, g, b].map((q) => q.toString(16).padStart(2, '0')).join('');
      const l = 0.3 * r + 0.59 * g + 0.11 * b;
      const [s, k] = tema.dia ? [0.72, 0.98] : vidros.includes(h) ? [1, 1] : [0.6, 0.56];
      return ((255 << 24) | (Math.round((l + (b - l) * s) * k + (tema.dia ? 0 : 5)) << 16) | (Math.round((l + (g - l) * s) * k) << 8) | Math.round((l + (r - l) * s) * k)) >>> 0;
    });
    cores[n] = P.b.map(apaga);
    onibus[n] = t;
  }
  function roda(t, x, giro) {
    peca(t, CONT, (b) => {
      b.elipse(x, 214, 13, 13, '#17191b');
      b.elipse(x, 214, 8, 8, '#767c7e');
      b.elipse(x, 214, 6, 6, '#4b5053');
      for (let i = 0; i < 6; i++) b.px(Math.round(x + Math.cos(giro + i * 1.047) * 5), Math.round(214 + Math.sin(giro + i * 1.047) * 5), '#c1c5c3');
      b.elipse(x, 214, 2.4, 2.4, '#a3a8a8');
    });
  }
  /** Cabeças nos vidros. `vagos` são os bancos vazios. */
  const BANCOS = [96, 134, 172, 210, 248, 286, 324];
  const BANCO_DELE = 3;
  function oBus(t, n, dx, o) {
    const P = { b: cores[n] };
    const d = Math.round(dx);
    for (let i = -8; i < BL + 6; i++) for (let j = -8; j < 9; j++) t.brilho(BX + d + i, 224 + j, '#040506', 0.85 * (1 - Math.max(0, j) / 9) * Math.min(1, (i + 8) / 22, (BL + 6 - i) / 22));
    t.colar(onibus[n], d, 0);
    BANCOS.forEach((x, i) => {
      if (i === BANCO_DELE && o.semEle) return;
      const m = Math.sin(o.l * 0.3 + i * 2.2) > 0.7 ? 1 : 0;
      const c = tema.dia ? '#141b20' : '#1a160f';
      t.elipse(x + d + m, 133, 4.6, 5.6, c);
      t.poli([[x + d - 9, 146], [x + d - 6, 139], [x + d + 7, 139], [x + d + 10, 146]], c);
    });
    for (const g of o.dentro || []) {
      const c = tema.dia ? '#0c1116' : '#110e0a';
      const x = g.x + d;
      t.elipse(x, 120, 4.8, 5.8, c);
      t.poli([[x - 9, 146], [x - 8, 128], [x + 8, 128], [x + 9, 146]], c);
      if (g.prf) t.ret(x - 5, 114, 11, 3, '#26344c'), t.ret(x - 2 + g.lado * 7, 116, 4, 1, '#26344c'), t.ret(x - 4, 133, 8, 2, OURO);
      if (g.lanterna && !tema.dia) t.halo(x + g.lado * 14, 134, 18, 12, '#fff1c8', 0.8);
    }
    /* colunas por cima de quem está dentro */
    for (let i = BX + 7; i < BX + BL - 34; i += 38) t.ret(i + d, 112, 2, 34, '#14181b');
    /* bagageiros: vão escuro e a tampa erguida */
    if (o.bagageiro > 0) BAGA.slice(0, 2).forEach(([a, w], i) => {
      const k = o.bagageiro;
      const h = Math.round(30 * Math.min(1, k * 1.4));
      t.ret(a + d + 1, 177, w - 1, h, '#07090a');
      if (k > 0.5) {
        t.ret(a + d + 1, 204, w - 1, 2, '#3b4145');
        for (const [u, m, c] of [[6, 9, '#5d4a34'], [18, 13, '#2c3339'], [34, 10, '#4b3a29']]) t.ret(a + d + u + i * 2, 204 - m, 11, m, c), t.ret(a + d + u + i * 2, 204 - m, 11, 1, '#777468');
      }
      peca(t, CONT, (b) => b.poli([[a + d, 176], [a + d + w, 176], [a + d + w + 2 * k, 176 + 30 * (1 - k) - 21 * k], [a + d + 2 * k, 176 + 30 * (1 - k) - 21 * k]], (q, j) => ((j + q) % 29 < 3 ? P.b[2] : P.b[1])));
    });
    /* porta: a folha corre para a frente e aparece a escada */
    const [pa, pw] = PORTA;
    t.ret(pa + d, 148, pw, 66, '#0b0e10');
    const ab = o.porta;
    if (ab > 0) {
      t.ret(pa + d + 1, 149, pw - 2, 64, tema.dia ? '#1c2327' : '#4a412c');
      for (const [y, c] of [[206, 1], [196, 0], [186, 1]]) t.ret(pa + d + 1, y, pw - 2, 3, c ? '#5c625f' : '#474d4b');
      t.ret(pa + d + 4, 160, 1, 44, '#c9a13a');
      if (o.naPorta) o.naPorta((x, y) => x > pa + d && x < pa + d + pw - 1 && y > 149 && y < 214);
    }
    const f = Math.round(pa + d + ab * (pw - 5));
    peca(t, CONT, (b) => {
      const w = Math.max(4, Math.round(pw * (1 - ab)));
      b.ret(f, 148, w, 66, P.b[1]);
      if (w > 8) b.ret(f + 3, 152, w - 6, 40, tema.dia ? '#34454f' : '#5b5339'), b.ret(f + w / 2 - 1, 152, 2, 40, P.b[0]);
    });
    for (const x of RODAS) roda(t, x + d, dx / 13);
    if (!tema.dia) {
      t.halo(BX + BL - 4 + d, 192, 24, 14, '#fff0c8', o.andando ? 1 : 0.5);
      t.halo(BX + d, 186, 14, 12, '#c0302a', o.andando ? 0.6 : 0.9);
      if (o.andando) for (let i = 0; i < 130; i++) for (let j = -2 - i * 0.12; j < 3 + i * 0.12; j++) t.brilho(BX + BL + d + i, 193 + i * 0.2 + j, '#d8cfa6', 0.3 * (1 - i / 130));
    } else if (!o.andando) t.ret(BX + d, 178, 3, 6, '#d8453a');
  }

  /* ---------- cenário ---------- */
  let fundo, frente;
  function montar() {
    const t = new Tela(W, H);
    if (tema.dia) ceuDia(t, 160, 88);
    else {
      t.degrade(0, 160, ['#06080c', '#090c12', '#0c1118', '#11161e', '#171d25', '#1e242b']);
      for (let i = 0; i < 90; i++) t.px(ruido(i, 91) * W, ruido(i, 92) * 120, ruido(i, 93) > 0.76 ? '#a7adb0' : '#454d56');
    }
    const g = new Tela(W, H);
    const s = sorteio(54);
    for (let x = 0; x < W; x++) {
      const y = Math.round(146 - 9 * Math.sin(x * 0.011 + 1) - 4 * Math.sin(x * 0.031));
      g.ret(x, y, 1, 40, ruido(x >> 2, 4) > 0.6 ? '#7c9485' : '#758c7e');
    }
    for (const [x, h] of [[446, 56], [22, 50], [418, 44]]) {
      g.ret(x, 176 - h, 3, h, '#5b4a37');
      for (const [dy, l] of [[0, 18], [6, 22], [13, 16]]) for (let i = -l; i <= l; i++) g.ret(x + 1 + i, 176 - h + dy - Math.round((Math.abs(i) / l) ** 2 * 6), 2, Math.abs(i) > l - 7 ? 5 : 2, ruido(i, dy + x) > 0.5 ? '#46623f' : '#375036');
    }
    for (let i = 0; i < 54; i++) {
      const x = s() * W;
      const r = 5 + s() * 10;
      const y = 176 - s() * 7;
      g.elipse(x, y, r * 1.4, r, (a, b) => {
        const v = ruido(a >> 1, b >> 1) + ((y - b) / r) * 0.3;
        return v > 0.88 ? '#6d8b56' : v > 0.42 ? '#527046' : '#3c5637';
      });
    }
    g.ret(0, 176, W, 6, '#6f8450');
    /* rodovia, com a defensa metálica do nosso lado */
    for (let y = 181; y < 203; y++) for (let x = 0; x < W; x++) g.px(x, y, ruido(x, y) > 0.8 ? '#6a6e6f' : '#606465');
    g.ret(0, 182, W, 1, '#c9c8bd'), g.ret(0, 201, W, 1, '#c9c8bd');
    for (let x = 6; x < W; x += 34) g.ret(x, 191, 17, 1, '#c9a63e');
    for (let y = 203; y < 210; y++) for (let x = 0; x < W; x++) g.px(x, y, ruido(x, y) > 0.55 ? '#728650' : '#637747');
    /* pátio de asfalto do posto */
    for (let y = 210; y < H; y++) for (let x = 0; x < W; x++) {
      const n = mancha(x / 30, y / 8) * 0.6 + ruido(x, y) * 0.4;
      g.px(x, y, y === 210 ? '#b5b2a6' : n > 0.7 ? '#7d7f7e' : n > 0.32 ? '#717473' : '#666968');
    }
    for (let i = 0; i < 5; i++) {
      let x = s() * W;
      let y = 214 + s() * 20;
      for (let k = 0; k < 26; k++) g.px(x, y, '#55585a'), (x += 1 + s() * 2), (y += (s() - 0.4) * 2);
    }
    for (let x = 0; x < W; x++) if ((x + 8) % 60 < 34) g.ret(x, 262, 1, 2, '#c3a04a');
    const def = new Tela(W, H);
    for (let x = 8; x < W; x += 30) def.ret(x, 199, 3, 10, '#7d8385');
    def.ret(0, 197, W, 5, '#a9afaf'), def.ret(0, 199, W, 1, '#838a8c'), def.ret(0, 197, W, 1, '#cdd1cf');
    /* placa e poste */
    def.ret(438, 160, 2, 46, '#8a8f90');
    def.ret(414, 144, 50, 20, '#24573c'), def.ret(415, 145, 48, 1, '#c5cbc3'), def.ret(415, 162, 48, 1, '#c5cbc3');
    def.texto('POSTO PRF', 419, 148, '#dfe2da'), def.texto('PARANÁ', 426, 156, '#dfe2da');
    g.graduar(NOITE);
    def.graduar(NOITE);
    t.colar(g, 0, 0);
    fundo = t;
    /* o canto do posto fica à frente, na esquerda: é por ali que levam o preso */
    const f = new Tela(W, H);
    peca(f, CONT, (b) => {
      b.ret(-4, 128, 38, 100, '#cfccbf');
      b.ret(-4, 176, 38, 26, '#d0a636'), b.ret(-4, 198, 38, 4, '#27406b');
      b.ret(-4, 120, 48, 9, '#27406b'), b.ret(-4, 120, 48, 1, '#5574a3');
      b.ret(3, 150, 20, 78, '#1d2427'), b.ret(5, 152, 16, 76, '#33464f');
      b.ret(30, 128, 4, 100, '#a8a599');
    });
    f.texto('PRF', 26, 122, '#e0c25a');
    f.graduar(NOITE);
    if (!tema.dia) for (let y = 152; y < 226; y++) for (let x = 5; x < 21; x++) f.px(x, y, (x + y) % 19 < 3 ? '#a8925c' : '#7f6d43');
    frente = [def, f];
    for (const n of [0, 1, 2]) fazerOnibus(n);
    if (!tema.dia) {
      t.acender(210, 246, 260, 46, 0.8, [1, 0.92, 0.72]);
      t.acender(20, 236, 110, 40, 0.7, [1, 0.88, 0.6]);
    }
  }

  /* ---------- trânsito da rodovia ---------- */
  const TRAFEGO = [[3, 1, 0, 78], [11, -1, 1, 70], [19, 1, 2, 60], [30, -1, 0, 82], [38, 1, 1, 74], [47, -1, 2, 58], [58, 1, 0, 84], [66, -1, 1, 76], [77, 1, 2, 62], [88, -1, 0, 80], [97, 1, 1, 72], [107, -1, 2, 60], [118, 1, 0, 80], [128.5, -1, 1, 78], [131.5, 1, 0, 88], [134.5, -1, 0, 84], [137, 1, 2, 74], [139.5, -1, 1, 88], [141, 1, 1, 92]];
  const TINTAS = ['#a5a9a8', '#5d2f2d', '#3c4a57', '#c0bdb0', '#2c3033'];
  function carro(t, i, l) {
    const [t0, d, tipo, v] = TRAFEGO[i];
    const q = l - t0;
    const comp = tipo === 2 ? 112 : tipo === 1 ? 58 : 50;
    if (q < 0 || q * v > W + comp * 2) return;
    const x = d > 0 ? -comp + q * v : W + comp - q * v;
    const y = d > 0 ? 200 : 189;
    const c = NOITE.hex(TINTAS[i % 5]);
    const c2 = NOITE.hex('#23282c');
    const vid = tema.dia ? '#3a4a54' : '#161d23';
    const X = (u) => x + u * d;
    peca(t, CONT, (b) => {
      if (tipo === 2) {
        b.poli([[X(-56), y - 38], [X(28), y - 38], [X(28), y - 6], [X(-56), y - 6]], NOITE.hex(['#b9b6a8', '#8b9aa3', '#a08a63'][i % 3]));
        for (let u = -50; u < 28; u += 13) b.linha(X(u), y - 37, X(u), y - 7, NOITE.hex('#8d8b80'));
        b.poli([[X(31), y - 31], [X(46), y - 31], [X(54), y - 18], [X(55), y - 4], [X(31), y - 4]], c);
        b.poli([[X(36), y - 28], [X(45), y - 28], [X(51), y - 18], [X(36), y - 18]], vid);
        b.linha(X(-56), y - 4, X(54), y - 4, c2, 3);
      } else {
        const a = tipo ? 24 : 20;
        b.poli([[X(-comp / 2), y - 11], [X(-comp / 2 + 4), y - 13], [X(-14), y - a], [X(6), y - a], [X(14), y - 13], [X(comp / 2 - 2), y - 10], [X(comp / 2), y - 3], [X(-comp / 2), y - 3]], c);
        b.poli([[X(-12), y - a + 2], [X(-4), y - a + 2], [X(-4), y - 13], [X(-17), y - 13]], vid);
        b.poli([[X(-2), y - a + 2], [X(5), y - a + 2], [X(11), y - 13], [X(-2), y - 13]], vid);
      }
      for (const u of tipo === 2 ? [-44, -32, 4, 42] : [-comp / 2 + 11, comp / 2 - 11]) b.elipse(X(u), y - 3, 5, 5, '#101214'), b.elipse(X(u), y - 3, 2.2, 2.2, NOITE.hex('#8c9192'));
    });
    if (!tema.dia) {
      const fx = X(comp / 2);
      t.ret(fx - 1, y - 9, 2, 2, '#fff3cf');
      t.ret(X(-comp / 2) - 1, y - 9, 2, 2, '#d8382f');
      for (let k = 0; k < 80; k++) for (let j = -1 - k * 0.09; j < 2 + k * 0.09; j++) t.brilho(fx + k * d, y - 7 + k * 0.08 + j, '#dccf9f', 0.38 * (1 - k / 80));
    }
  }

  /* ---------- roteiro ---------- */
  const BOCA = 379; /* meio da porta */
  /** Caminho em pontos [tempo, x, y]; olhar é para onde fica virado parado. */
  function trilha(ks, l) {
    let d = 0;
    if (l <= ks[0][0]) return { x: ks[0][1], y: ks[0][2], anda: false, lado: ks[0][3] || 1, d };
    for (let i = 1; i < ks.length; i++) {
      const [a, x0, y0] = ks[i - 1];
      const [b, x1, y1, lado] = ks[i];
      const c = Math.hypot(x1 - x0, y1 - y0);
      if (l < b) {
        const k = lim(a, b, l);
        if (c < 0.5) return { x: x0, y: y0, anda: false, lado: ks[i - 1][3] || 1, d };
        return { x: misto(x0, x1, k), y: misto(y0, y1, k), anda: true, lado: x1 < x0 ? -1 : 1, d: d + c * k };
      }
      d += c;
      if (i === ks.length - 1) return { x: x1, y: y1, anda: false, lado: lado || 1, d };
    }
    return null;
  }
  /* quem põe cada mala no chão: [mala, sai do bagageiro, chega ao lugar, solta] */
  const TIRA = [[[4, 34.4, 37, 37.8], [2, 41, 43, 43.8], [0, 47, 50.4, 51.2]], [[3, 35.6, 37.6, 38.4], [1, 42, 45, 45.8]]];
  const VAO = [252, 206];
  const PEGA = 71.5; /* o condutor do cão recolhe a mala apontada */
  /* o motorista guarda: [mala, pega do chão, põe no bagageiro] */
  const GUARDA = [[4, 105.5, 107], [2, 109.4, 111.2], [1, 114, 116], [0, 119.2, 121.9]];

  function caminhoDe(n) {
    const parado = n ? [424, 243] : [404, 238];
    const ks = [[0, ...parado, -1], [10 + n, ...parado, -1], [12 + n * 1.6, BOCA, 232, -1]];
    const dentro = [12 + n * 1.6, n ? 28.6 : 26.8];
    ks.push([dentro[1], BOCA, 232, -1], [dentro[1] + 3.6 + n * 1, VAO[n], 231, n ? -1 : 1]);
    for (const [m, sai, chega, solta] of TIRA[n]) {
      const alvo = CHAO[m][0] + (n ? 13 : 13);
      ks.push([sai, VAO[n], 231, 1], [chega, alvo, 239, -1], [solta + 0.4, alvo, 239, -1], [solta + 0.4 + (chega - sai) * 0.85, VAO[n], 231, 1]);
    }
    const espera = n ? [330, 236] : [304, 240];
    const ult = ks[ks.length - 1][0];
    ks.push([ult + 0.4, VAO[n], 231, 1], [ult + 4, ...espera, -1], [67 + n, ...espera, -1], [69.4 + n * 1.4, BOCA, 232, -1]);
    const sobe2 = 69.4 + n * 1.4;
    const desce2 = n ? 86 : 89.6;
    ks.push([desce2, BOCA, 232, -1], [desce2 + 0.9, BOCA - 6, 238, -1]);
    /* a escolta sai em fila, com o preso no meio */
    ks.push([n ? 90.8 : 91.4, n ? 336 : 372, 239, -1], [n ? 102.2 : 103.8, -30, 239, -1]);
    ks.push([135 + n * 0.6, -30, 240, 1], [147 + n * 1, ...parado, -1], [PERIODO, ...parado, -1]);
    return { ks, dentro, sobe2, desce2 };
  }
  const CAMINHO = [caminhoDe(0), caminhoDe(1)];
  const PRESO_ = [[88.4, BOCA, 232, -1], [89.4, 354, 239, -1], [91, 354, 239, -1], [103, -30, 239, -1]];
  const motorista = (() => {
    const ks = [[102.6, BOCA, 232, -1]];
    let x = BOCA;
    for (const [m, pega, poe] of GUARDA) {
      ks.push([pega - 0.6, CHAO[m][0] + 13, 239, -1], [pega + 0.3, CHAO[m][0] + 13, 239, -1]);
      x = m > 1 ? 246 : 200;
      ks.push([poe, x, 231, 1], [poe + 0.8, x, 231, 1]);
    }
    ks.push([124.6, x, 231, 1], [129, BOCA, 232, 1]);
    return ks;
  })();
  /* condutor e cão, com uma parada em cada mala */
  const FARO = [0, 1, 2, 3].map((i) => 52.6 + i * 3);
  const SENTA = FARO[3] + 1.9;
  const canil = (() => {
    const ks = [[47, -84, 256, 1]];
    FARO.forEach((q, i) => ks.push([q, CHAO[i][0] - 76, 256, 1], [q + 1.7, CHAO[i][0] - 76, 256, 1]));
    ks.push([PEGA - 2.4, CHAO[3][0] - 76, 256, 1], [PEGA - 0.4, CHAO[3][0] - 17, 253, 1], [PEGA + 1.4, CHAO[3][0] - 17, 253, -1], [PEGA + 14, -80, 257, -1]);
    return ks;
  })();
  const cachorro = (() => {
    const ks = [[47, -40, 258, 1]];
    FARO.forEach((q, i) => ks.push([q, CHAO[i][0] - 32, 258, 1], [q + 1.7, CHAO[i][0] - 32, 258, 1]));
    ks.push([PEGA + 1.6, CHAO[3][0] - 32, 258, 1], [PEGA + 14, -122, 259, -1]);
    return ks;
  })();

  /** Onde está cada mala: 'baga', 'chao', 'levada' ou a mão de alguém. */
  function daMala(m, l) {
    for (const n of [0, 1]) for (const [i, sai, , solta] of TIRA[n]) if (i === m) {
      if (l < sai - 0.5) return 'baga';
      if (l < solta) return 'p' + n;
    }
    if (m === SUSPEITA) return l < PEGA ? 'chao' : 'canil';
    const g = GUARDA.find((v) => v[0] === m);
    return l < g[1] ? 'chao' : l < g[2] + 0.4 ? 'motorista' : 'baga';
  }
  const naMao = (quem, l) => MALAS.findIndex((_, m) => daMala(m, l) === quem);

  function andar(t, r, p, l, n, extra) {
    sombraNoChao(t, p.x, p.y, 13);
    const o = p.anda ? andando((p.d / (54 * E)) % 1) : { perto: [4, 57], longe: [7, 58], resp: respira(l, n) };
    pessoa(t, p.x, p.y, p.lado, E, r, { ...o, ...extra });
  }
  const comMala = (m) => (m < 0 ? {} : { perto: [3, 54], itemPerto: (b, x, y) => mala(b, x, y - 1, m) });
  /** Abaixa para pegar ou soltar no instante `a`. */
  const agacha = (l, a) => suave(a - 0.7, a - 0.1, l) - suave(a + 0.1, a + 0.8, l);
  /** Sobe ou desce a escada: k de 0 (no chão) a 1 (dentro). */
  const escada = (r, k, costas, extra) => (dentro) => defronte(escada.t, BOCA, 232 - 22 * k, E, r, { costas, passo: k < 1 ? k * 1.6 : 0, dentro: k > 0.12 ? (x, y) => dentro(x, y) || (y >= 213 && y < 233 - 22 * k && x > PORTA[0]) : null, ...extra });

  function roteiro(t, l, volta, cafe, q) {
    escada.t = t;
    const chega = 1 - (1 - lim(0.4, 8, l)) ** 2.2;
    const parte = lim(131.4, 139.5, l) ** 2.1;
    const dx = -440 * (1 - chega) + 520 * parte;
    const porta = suave(8.6, 9.6, l) - suave(129.8, 130.8, l);
    const fila = [];
    const dentro = [];
    let naPorta = null;
    const naEscada = (r, sobe, desce, ex) => {
      if (l >= sobe && l < sobe + 1.6) naPorta = escada(r, lim(sobe, sobe + 1.5, l), true, ex);
      if (l >= desce - 1.6 && l < desce) naPorta = escada(r, lim(desce, desce - 1.5, l), false, ex);
    };
    const fora = (a, b) => l < a || l >= b;
    if (!cafe) {
      for (const n of [0, 1]) {
        const c = CAMINHO[n];
        const r = n ? ELA : ELE;
        naEscada(r, c.dentro[0], c.dentro[1]);
        naEscada(r, c.sobe2, c.desce2);
        /* corredor: na primeira vez olham banco a banco; na segunda vão direto ao passageiro */
        if (l > c.dentro[0] + 1.6 && l < c.dentro[1] - 1.6) {
          const a = c.dentro[0] + 1.6;
          const m = trilha([[a, 352, 0], [a + 2.6, n ? 286 : 262, 0, -1], [a + 4.6, n ? 286 : 262, 0, -1], [a + 6.6, n ? 230 : 160, 0, 1], [a + 8, n ? 230 : 160, 0, 1], [c.dentro[1] - 1.6, 352, 0, 1]], l);
          dentro.push({ x: m.x, lado: m.lado, prf: true, lanterna: !m.anda });
        }
        if (l > c.sobe2 + 1.6 && l < c.desce2 - 1.6) {
          const a = c.sobe2 + 1.6;
          const m = trilha([[a, 352, 0], [a + 4, n ? 232 : 196, 0, n ? -1 : 1], [n ? 80.4 : 82, n ? 232 : 196, 0, n ? -1 : 1], [c.desce2 - 1.6, 352, 0, 1]], l);
          dentro.push({ x: m.x, lado: m.lado, prf: true });
        }
        if (fora(c.dentro[0], c.dentro[1]) && fora(c.sobe2, c.desce2)) {
          const p = trilha(c.ks, l);
          const m = naMao('p' + n, l);
          const g = TIRA[n].reduce((v, [, sai, , solta]) => Math.max(v, agacha(l, sai - 0.5) * 0.55, agacha(l, solta)), 0);
          const escolta = l > 90 && l < 104;
          fila.push([p.y, () => andar(t, r, p, l, n, {
            ...comMala(m), ...(g > 0 ? { inclina: 24 * g, quadril: 55.4 - 7 * g, perto: [misto(4, 25, g), misto(54, 34 + (m >= 0 ? MALAS[m].h * 0.5 : 0), g)], longe: [misto(7, 20, g), misto(58, 42, g)] } : {}),
            ...(escolta && !n ? { perto: [24, 78], longe: [22, 76] } : {}),
            fala: (l > 2.5 && l < 8 && n === (l < 5 ? 0 : 1) && Math.floor(l * 6) % 2 === 0) || (l > 63 && l < 66 && !n && Math.floor(l * 6) % 2 === 0),
          })]);
        }
      }
      /* o passageiro, algemado */
      if (l > 82 && l < 86.8) dentro.push({ x: misto(210, 352, lim(82, 86.8, l)), lado: 1 });
      if (l >= 86.8 && l < 88.4) naPorta = escada(PRESO, lim(88.4, 86.9, l), false, { maos: [[7, 60], [7, 60]] });
      if (l >= 88.4 && l < 103) {
        const p = trilha(PRESO_, l);
        fila.push([p.y - 0.5, () => andar(t, PRESO, p, l, 2, { perto: [-9, 57], longe: [-9, 57], cabeca: 1.4, itemPerto: (b, x, y) => b.ret(x - 2, y - 1, 5, 2, '#aeb4b6') })]);
      }
      /* motorista: conversa, guarda as malas e volta ao volante */
      if (l >= 101 && l < 102.6) naPorta = escada(MOTORISTA, lim(102.6, 101.1, l), false);
      if (l >= 129 && l < 130.6) naPorta = escada(MOTORISTA, lim(129, 130.4, l), true);
      if (l >= 102.6 && l < 129) {
        const p = trilha(motorista, l);
        const g = GUARDA.reduce((v, [, a, b]) => Math.max(v, agacha(l, a), agacha(l, b + 0.4) * 0.55), 0);
        const m = naMao('motorista', l);
        const fecha = suave(123.2, 123.7, l) - suave(125, 125.6, l);
        fila.push([p.y, () => andar(t, MOTORISTA, p, l, 3, { ...comMala(m), ...(g > 0 ? { inclina: 24 * g, quadril: 55.4 - 7 * g, perto: [misto(4, 25, g), misto(54, 34 + (m >= 0 ? MALAS[m].h * 0.5 : 0), g)], longe: [misto(7, 20, g), misto(58, 42, g)] } : {}), ...(fecha > 0 ? { perto: [misto(4, 16, fecha), misto(57, 106 - 22 * lim(124, 125, l), fecha)] } : {}) })]);
      }
      /* condutor e cão */
      if (l > 47 && l < PEGA + 14) {
        const p = trilha(canil, l);
        const c = trilha(cachorro, l);
        const m = naMao('canil', l);
        const g = Math.max(agacha(l, PEGA), 0);
        let fareja = 0;
        for (const v of FARO) fareja = Math.max(fareja, suave(v - 0.7, v, l) - suave(v + 1.4, v + 1.9, l));
        const senta = suave(SENTA, SENTA + 0.7, l) - suave(PEGA + 0.9, PEGA + 1.6, l);
        fareja *= 1 - senta;
        let guia;
        fila.push([p.y, () => {
          const elogia = l > SENTA + 1 && l < PEGA - 1.8;
          andar(t, CANIL, p, l, 1, { ...comMala(m), longe: p.lado > 0 ? [17, 62] : [12, 60], ...(g > 0 ? { inclina: 24 * g, quadril: 55.4 - 7 * g, perto: [misto(4, 25, g), misto(54, 40, g)] } : {}), cabeca: 0.6, fala: elogia && Math.floor(l * 5) % 2 === 0 });
          guia = [p.x + (p.lado > 0 ? 17 : 12) * E * p.lado, p.y - 61 * E];
        }], [c.y + 0.5, () => {
          const col = cao(t, Math.round(c.x), c.y, c.lado, { pe: 1 - senta, fareja, cheira: Math.sin(l * 14) * 1.2 * fareja, f: c.anda ? (c.d / 24) % 1 : null, rabo: Math.sin(l * (senta ? 9 : 6)), lingua: senta > 0.9 && l % 3 > 1 });
          if (guia) for (let i = 0; i <= 30; i++) {
            const k = i / 30;
            t.px(misto(guia[0], col[0], k), misto(guia[1], col[1], k) + Math.sin(k * Math.PI) * 5, i % 4 ? '#15181b' : '#565c61');
          }
        }]);
      }
    } else {
      /* café: os três e o cão, na frente do ônibus parado */
      fila.push([250, () => mesinha(t, 270, 254, q, 29)]);
      [[237, 251, 1, ELE], [303, 251, -1, ELA], [330, 254, -1, CANIL]].forEach(([x, y, lado, r], i) => fila.push([y + 0.5, () => {
        const g = gole(q, i);
        sombraNoChao(t, x, y, 13);
        pessoa(t, x, y, lado, E * 1.06, r, {
          resp: respira(q, i), fala: falando(q, i) && Math.floor(q * 6) % 2 === 0, longe: [7, 60], perto: [misto(17, 13.4, g), misto(82, 104, g)], itemPerto: (b, a, c) => peca(b, CONT, (k) => copo(k, a + 1, c - 3)),
        });
        if (g < 0.2) vapor(t, x + 18 * E * lado, y - 91 * E, q);
      }]));
      fila.push([260, () => cao(t, 362, 258, -1, { pe: 0, fareja: 0, f: null, rabo: Math.sin(q * 5) * (q % 9 < 5 ? 1 : 0), lingua: q % 4 > 1.4 })]);
    }
    const cor = ((volta % 3) + 3) % 3;
    const baga = suave(33, 34, l) - suave(124, 125, l);
    if (dx > -430 && dx < 470) oBus(t, cor, dx, { l: cafe ? l + q * 0.4 : l, porta, bagageiro: baga, semEle: l > 82, dentro, naPorta, andando: (l < 8 || l > 131) && !cafe });
    MALAS.forEach((_, m) => {
      const d = daMala(m, l);
      if (d !== 'chao' && !(cafe && (d === 'p0' || d === 'p1' || d === 'motorista'))) return;
      const [x, y] = CHAO[m];
      fila.push([y - 0.2, () => (sombraNoChao(t, x, y, 14), mala(t, x, y - altMala(m), m))]);
    });
    t.colar(frente[1], 0, 0);
    if (!tema.dia) t.halo(36, 134, 26, 16, '#f0dca4', 0.7);
    fila.sort((a, b) => a[0] - b[0]);
    for (const [, f] of fila) f();
  }

  const cena = {
    nome: 'PRF fiscaliza ônibus',
    detalhe: 'Polícia Rodoviária Federal · abordagem com cão farejador',
    relogio: { x: 240, y: 9, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#a19d8c' },
    foco: [140, 346, 307],
    evento: { nome: 'Ver o cão indicar a mala', em: FARO[2], periodo: PERIODO },
    iniciar() {
      montar();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const q = cafe ? Math.floor(s * 12) / 12 : 0;
      const volta = Math.floor(tempo / PERIODO);
      const l = Math.floor((((tempo % PERIODO) + PERIODO) % PERIODO) * 24) / 24;
      t.d.set(fundo.d);
      t.x0 = t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      const v = cafe ? (l + q) % PERIODO : l;
      for (const d of [-1, 1]) TRAFEGO.forEach((c, i) => c[1] === d && carro(t, i, v));
      t.colar(frente[0], 0, 0);
      roteiro(t, l, volta, cafe, q);
    },
  };
  return cena;
})();
