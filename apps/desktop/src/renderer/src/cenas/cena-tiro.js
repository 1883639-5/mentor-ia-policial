/* Uma policial e um policial da Polícia Civil do Paraná treinando tiro de pistola no estande. */
import PX from './pixel.js'

export default (function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, mancha, noite, tema, ceuDia, vapor, mesinha, sombraNoChao, copo, pessoa, andando, misto, suave, gole, falando, respira, F5 } = PX;
  const NOITE = noite(0.42, 0.34, 0.37, 0.46);
  const CONT = '#060708';
  const PRETO = ['#0b0c0e', '#14161a', '#1e2126', '#2b2f35', '#40464d'];
  const FERRO = ['#0a0b0d', '#1a1d21', '#30353b', '#565d65'];
  const PERIODO = 104;
  const E1 = 0.72;
  const E2 = 0.78;
  /* linha de tiro e alvos: [x, y] da policial e do policial */
  const LINHA = [[62, 222], [112, 256]];
  const ALVO = [[414, 218], [392, 246]];

  /* ---------- roupa ---------- */
  const abafador = (cor, r2) => (k, g, e, o) => {
    if (o.pescoco) {
      /* no descanso, o abafador fica no pescoço */
      const [[a, b]] = g([[-1, 11.5]]);
      k.bola(a, b, 3.6 * e, 3.4 * e, cor);
      k.linha(a - 4 * e, b - e, a, b - 3 * e, PRETO[3], 2);
      return;
    }
    const [p, q, r] = g([[-1.4, -0.4], [-1.8, -10], [-1.4, -4]]);
    k.linha(q[0], q[1], r[0], r[1], PRETO[3], 2);
    k.linha(q[0] - 2, q[1], q[0] + 2, q[1], PRETO[4]);
    k.bola(p[0], p[1], 3.8 * e, 4.8 * e, cor);
    k.ret(p[0] - 1, p[1] - 1, 2, 2, cor[0]);
    /* óculos de proteção */
    const [z] = g([[4.2, -1.6]]);
    k.ret(z[0] - 1, z[1] - 1, 4, 3, r2);
    k.linha(p[0] + 2, z[1], z[0], z[1], PRETO[2]);
  };
  const peito = (k, P, e) => {
    void e;
    const [a, b] = P(-9.4, 9);
    k.ret(a, b, 1, 9, '#b9bcb8');
    const [c, d] = P(6.6, 9);
    k.ret(c, d, 3, 2, '#b9bcb8');
  };
  const manga = (k, x, y) => {
    k.ret(x - 2, y - 2, 4, 4, '#2f5a45');
    k.ret(x - 1, y - 1, 2, 2, '#cfd2cc');
  };
  const ELA = {
    fem: true, calca: ['#141c29', '#1e2939', '#2b394c', '#3d4e64'], bota: ['#0d0e10', '#1a1c1f', '#2b2e32', '#43474c'], camisa: PRETO, colete: ['#0d0f12', '#171a1e', '#23272c', '#31363d', '#4a5159'],
    pele: ['#4d3326', '#7a543f', '#a2745a', '#bf9074'], cabelo: ['#150e0a', '#2a1b13', '#3d291d'], coldre: true, manga, peito, cabeca: abafador(['#6b4a12', '#a87820', '#cf9c34', '#e3b956'], '#7f8f98'),
    rabo: (k, g, e) => {
      const [a, b, c] = g([[-6, -3], [-11, 3], [-10.4, 15]]);
      k.membro(a[0], a[1], 2.4 * e, b[0], b[1], 3 * e, ['#150e0a', '#2a1b13', '#3d291d']);
      k.membro(b[0], b[1], 3 * e, c[0], c[1], 1.6 * e, ['#150e0a', '#2a1b13', '#3d291d']);
    },
  };
  const ELE = {
    calca: ['#2e2a21', '#453f32', '#5f5746', '#7d745f'], bota: ['#16120e', '#2a231b', '#42372a', '#5c4e3c'], camisa: PRETO, colete: ELA.colete, pele: ['#3a261b', '#5d402f', '#7f5a43', '#9c7458'], cabelo: ['#0a0807', '#14100e', '#201a16'], barba: true,
    coldre: true, manga, peito, cabeca: abafador(['#101214', '#1f2327', '#343a40', '#535b63'], '#c79a3c'),
  };

  /* ---------- pistola, carregador e alvo ---------- */
  /** Na mão: `ang` 0 aponta para a frente; `recuo` puxa o ferrolho. */
  function pistola(b, x, y, e, ang, recuo) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const G = (l) => l.map(([u, v]) => [x + (u * c - v * s) * e, y + (u * s + v * c) * e]);
    peca(b, CONT, (k) => {
      k.poli(G([[-2.4, -3], [2, -3], [1.2, 5], [-3.6, 5]]), FERRO[1]);
      k.poli(G([[-3, -4], [12, -4], [12, -2], [4, -2], [3, -0.4], [-2.4, -1.6]]), FERRO[1]);
      k.poli(G([[-3.6 - recuo * 3, -7], [13 - recuo * 3, -7], [13 - recuo * 3, -3.6], [-3.6 - recuo * 3, -3.6]]), (i, j) => (j < y - 5 * e ? FERRO[3] : FERRO[2]));
    });
  }
  function carregador(b, x, y, e) {
    peca(b, CONT, (k) => k.poli([[x - 2 * e, y - 1], [x + 2 * e, y - 1], [x + 1 * e, y + 8 * e], [x - 3 * e, y + 8 * e]], FERRO[3]));
  }

  /** Papel do alvo em três quartos; `u` e `v` de 0 a 1 viram um ponto dele. */
  const noAlvo = (n, u, v) => [ALVO[n][0] - 13 + u * 25, ALVO[n][1] - 84 + v * 42 + (u - 0.5) * 6];
  function alvo(t, n, furos, tampados) {
    const [x, y] = ALVO[n];
    sombraNoChao(t, x, y, 20);
    peca(t, CONT, (b) => {
      const m = ['#5d4328', '#7d5b36', '#9c7547'];
      b.linha(x - 11, y - 82, x - 11, y - 2, m[1], 3);
      b.linha(x + 11, y - 78, x + 11, y, m[0], 3);
      b.linha(x - 20, y + 1, x + 1, y - 4, m[2], 3);
      b.linha(x + 1, y + 3, x + 22, y - 2, m[1], 3);
      b.linha(x - 12, y - 30, x + 12, y - 25, m[1], 2);
    });
    peca(t, CONT, (b) => {
      const P = (u, v) => noAlvo(n, u, v);
      b.poli([P(0, 0), P(1, 0), P(1, 1), P(0, 1)], (i, j) => (ruido(i >> 1, j >> 1) > 0.93 ? '#c3beae' : '#cfcaba'));
      /* silhueta e zonas */
      const sil = [[0.38, 0.1], [0.62, 0.1], [0.66, 0.28], [0.9, 0.38], [0.92, 0.98], [0.08, 0.98], [0.1, 0.38], [0.34, 0.28]];
      b.poli(sil.map(([u, v]) => P(u, v)), '#31363a');
      const [cx, cy] = P(0.5, 0.62);
      b.elipse(cx, cy, 7, 10, '#474d52');
      b.elipse(cx, cy, 5, 7, '#31363a');
      b.elipse(cx, cy, 2.4, 3.4, '#5b6167');
      b.ret(x - 9, y - 87, 3, 3, FERRO[3]);
      b.ret(x + 5, y - 83, 3, 3, FERRO[3]);
      furos.forEach(([u, v], i) => {
        const [a, c] = P(u, v);
        if (i < tampados) b.ret(a - 1, c - 1, 3, 3, '#d9a545');
        else b.ret(a, c, 2, 2, '#e9e4d2'), b.px(a, c, '#0a0a0a');
      });
    });
  }

  /* ---------- cenário ---------- */
  let fundo;
  function montar() {
    const t = new Tela(W, H);
    if (tema.dia) ceuDia(t, 130, 47);
    else {
      t.degrade(0, 130, ['#07090d', '#090c12', '#0c1017', '#10151d', '#161b22', '#1c2126']);
      for (let i = 0; i < 70; i++) t.px(ruido(i, 61) * W, ruido(i, 62) * 92, ruido(i, 63) > 0.75 ? '#a7adb0' : '#454d56');
    }
    const g = new Tela(W, H);
    /* mata atrás do muro, com duas araucárias */
    const s = sorteio(23);
    for (const [x, h] of [[58, 62], [352, 52]]) {
      g.ret(x, 122 - h, 3, h, '#4a3b2c');
      for (const [dy, l] of [[0, 20], [6, 24], [13, 18]]) for (let i = -l; i <= l; i++) g.ret(x + 1 + i, 122 - h + dy - Math.round((Math.abs(i) / l) ** 2 * 6), 2, Math.abs(i) > l - 7 ? 5 : 2, ruido(i, dy + x) > 0.5 ? '#3c5638' : '#2f4630');
    }
    for (let n = 0; n < 46; n++) {
      const x = s() * W;
      const r = 9 + s() * 15;
      const y = 122 - s() * 14;
      g.elipse(x, y, r * 1.3, r, (i, j) => {
        const v = ruido(i >> 1, j >> 1) + (y - j) / r * 0.3;
        return v > 0.85 ? '#5b7a48' : v > 0.4 ? '#435f3a' : '#32492f';
      });
    }
    /* muro de tijolo e barranco no fim do estande */
    for (let y = 112; y < 190; y++) for (let x = 0; x < W; x++) {
      const f = Math.floor((y - 112) / 5);
      const j = (y - 112) % 5 === 0 || (x + (f % 2) * 6) % 12 === 0;
      const n = ruido(Math.floor((x + (f % 2) * 6) / 12), f);
      g.px(x, y, y < 115 ? '#8d8a80' : j ? '#7b5a49' : n > 0.7 ? '#a8664a' : n > 0.25 ? '#985a42' : '#874e3a');
    }
    /* parede de pneus */
    for (let f = 0; f < 6; f++) for (let c = -1; c < 27; c++) {
      const x = c * 19 + (f % 2) * 9;
      const y = 190 - f * 9;
      if (x < 120 && f > 2 - (x < 60 ? 2 : 0)) continue;
      peca(g, '#0c0d0e', (b) => {
        b.elipse(x + 9, y, 9.6, 5.4, (i, j) => (j < y - 3 ? '#5a5e61' : j < y ? '#3f4346' : '#2b2e31'));
        for (let k = 0; k < 18; k += 3) b.px(x + k, y + 2, '#1c1e20');
      });
    }
    /* placa do estande */
    g.ret(200, 119, 106, 26, '#14181c');
    g.ret(201, 120, 104, 1, '#4b5258');
    g.texto('POLÍCIA CIVIL', 230, 125, '#c6c8c2');
    g.texto('ESTANDE DE TIRO · PARANÁ', 210, 135, '#8f9690');
    /* chão de areia batida */
    for (let y = 190; y < H; y++) for (let x = 0; x < W; x++) {
      const z = 1 + (y - 190) / 46;
      const n = mancha(x / (18 * z), y / 5) * 0.65 + ruido(x, y) * 0.35;
      g.px(x, y, n > 0.68 ? '#a58d68' : n > 0.4 ? '#96805e' : n > 0.24 ? '#887353' : '#776447');
    }
    for (let i = 0; i < 60; i++) {
      const x = s() * W;
      const y = 196 + s() * 72;
      g.ret(x, y, 2, 1, i % 3 ? '#6b5a40' : '#bda67e');
    }
    /* linha de tiro pintada no chão */
    for (let y = 204; y < H; y++) if (ruido(y, 4) > 0.12) g.ret(102 + (y - 204) * 0.8, y, 3, 1, '#c9c2ae');
    /* tufos de capim junto dos pneus */
    for (let i = 0; i < 90; i++) {
      const x = s() * W;
      for (let k = 0; k < 4; k++) g.linha(x + k * 2, 194 + (i % 4), x + k * 2 + (s() - 0.5) * 5, 188 + s() * 3, s() > 0.5 ? '#5f7343' : '#4a5c38');
    }
    /* banca com caixas de munição, atrás da linha */
    g.ret(6, 196, 38, 3, '#8a6a45');
    g.ret(9, 199, 3, 17, '#5e472e'), g.ret(38, 199, 3, 17, '#5e472e');
    for (const [x, c] of [[10, '#8c3a2e'], [20, '#8c3a2e'], [31, '#46566a']]) g.ret(x, 189, 9, 7, c), g.ret(x + 1, 191, 7, 2, '#cfc9b6');
    g.graduar(NOITE);
    t.colar(g, 0, 0);
    /* refletores */
    for (const x of [176, 452]) {
      t.ret(x, 76, 2, 116, tema.dia ? '#6e757a' : '#1b2025');
      t.ret(x - 7, 73, 16, 5, tema.dia ? '#4b5257' : '#d9d2b2');
      t.halo(x + 1, 77, 34, 22, '#e9dfb4', 0.8);
      t.acender(x + 1, 176, 150, 92, 0.85, [1, 0.9, 0.68]);
    }
    fundo = t;
  }

  /* ---------- roteiro ---------- */
  const SERIE = [[7, 8.6, 10.2, 11.8, 13.4], [7.8, 9.5, 11.1, 12.6, 14.2]];
  const SERIE2 = [[24, 25.5, 27, 28.6], [24.7, 26.3, 27.9, 29.4]];
  const TIROS = [0, 1].map((n) => [...SERIE[n], ...SERIE2[n]]);
  const furosDa = (volta, n) => {
    const s = sorteio(volta * 131 + n * 17 + 9);
    return TIROS[n].map(() => {
      const a = s() * 6.28;
      const r = s() ** 0.7;
      return [0.5 + Math.cos(a) * r * 0.24, 0.58 + Math.sin(a) * r * 0.22];
    });
  };
  const IDA = [40, 51];
  const VOLTA = [81, 92];
  const TAMPA = 59; /* começam as obreias, uma a cada 1,8 s */

  function quem(n, l) {
    const q = l - n * 0.7; /* o segundo faz tudo um pouco depois */
    const [x0, y0] = LINHA[n];
    const x1 = ALVO[n][0] - 34;
    const y1 = ALVO[n][1] + 5;
    const vai = limpo(IDA[0], IDA[1], q);
    const vem = limpo(VOLTA[0], VOLTA[1], q);
    const k = vai - vem;
    const anda = (q > IDA[0] && q < IDA[1]) || (q > VOLTA[0] && q < VOLTA[1]);
    return { q, x: misto(x0, x1, k), y: misto(y0, y1, k), anda, lado: q > VOLTA[0] - 0.5 && q < VOLTA[1] + 0.7 ? -1 : 1, la: vai > 0.99 && vem < 0.01 };
  }
  const limpo = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));

  function atirador(t, n, l, furos) {
    const r = n ? ELE : ELA;
    const e = n ? E2 : E1;
    const p = quem(n, l);
    const { q } = p;
    const resp = respira(l, n);
    sombraNoChao(t, p.x, p.y, 17);
    if (p.anda) {
      const f = (Math.abs(p.x - LINHA[n][0]) / (54 * e)) % 1;
      pessoa(t, p.x, p.y, p.lado, e, r, { ...andando(f) });
      return;
    }
    if (p.la) {
      /* confere o alvo, aponta o agrupamento e vai tampando os furos */
      const i = Math.floor((l - TAMPA) / 1.8);
      const f = (l - TAMPA) / 1.8 - i;
      const tampa = i >= 0 && i < furos.length;
      const [fx, fy] = noAlvo(n, ...(tampa ? furos[i] : [0.44, 0.5]));
      const alcance = [(fx - p.x) / e - 1, (p.y - fy) / e];
      const estica = tampa ? suave(0.3, 0.6, f) - suave(0.8, 1, f) : suave(54, 55, l) - suave(57, 58, l);
      const rolo = l > TAMPA - 1.5 && l < TAMPA + furos.length * 1.8 + 1;
      const bolso = rolo ? [15, 76] : [6, 58];
      pessoa(t, p.x, p.y, 1, e, r, {
        resp, inclina: 2 + 3 * estica, pes: [[-5, 4.6], [6, 4.6]], fala: (l > 52 && l < 53.6 && n === 0) || (l > 56 && l < 58 && n === 1) || (l > 77 && l < 79 && n === 0),
        longe: rolo ? [15, 72] : [7, 58], perto: [misto(bolso[0], alcance[0], estica), misto(bolso[1], alcance[1], estica)], cabeca: rolo && !tampa ? 0.6 : 0.2,
        itemLonge: rolo ? (b, x, y) => peca(b, CONT, (k) => (k.elipse(x + 3, y - 2, 3.6, 3.6, '#d9a545'), k.elipse(x + 3, y - 2, 1.4, 1.4, '#6d5222'))) : null,
      });
      return;
    }
    /* na linha: saque, disparos, recarga tática, disparos e coldre */
    const a = (v) => v + n * 0.7;
    const saque = suave(a(3.4), a(4.1), l); /* mão no coldre */
    const ergue = suave(a(4.3), a(5.4), l) - suave(a(31.4), a(32.6), l);
    const guarda = suave(a(34), a(34.6), l);
    const recarrega = suave(a(16), a(16.8), l) - suave(a(21.4), a(22.4), l);
    const troca = suave(a(17.2), a(18), l) - suave(a(18.6), a(19.6), l); /* a mão de apoio vai ao porta-carregador */
    const armado = l > a(4.1) && l < a(33.8);
    const tiro = TIROS[n].reduce((m, v) => (l >= v && l < v + 0.5 ? l - v : m), 9);
    const coice = tiro < 0.5 ? Math.exp(-tiro * 9) : 0;
    const mira = Math.max(0, ergue - recarrega);
    /* mão da arma: solta, no coldre, baixa à frente, no peito para recarregar e na linha dos olhos */
    let m = [4, 57];
    const coldre = [-4, 60];
    const L = (u, v, k) => [misto(u[0], v[0], k), misto(u[1], v[1], k)];
    if (l < 60) m = L(m, coldre, saque);
    if (armado || guarda > 0) {
      const baixa = [22, 66];
      m = L(coldre, baixa, Math.min(1, suave(a(4.1), a(4.5), l) - suave(a(32.8), a(33.8), l)));
      m = L(m, [52 - coice * 3, 107 + coice * 2.5], ergue);
      m = L(m, [23, 100], recarrega);
    }
    if (guarda > 0) m = L(coldre, [4, 57], guarda);
    let ap = L([7, 58], [50 - coice * 3, 104 + coice * 2], Math.max(0, suave(a(4.4), a(5.4), l) - suave(a(31.4), a(32.4), l)));
    ap = L(ap, [21, 95], recarrega);
    ap = L(ap, [10, 63], troca);
    const ang = misto(1.45, 0, Math.min(1, ergue + 0.001)) - recarrega * 0.3 - coice * 0.16;
    const pes = L([0, 0], [1, 1], ergue)[0];
    const conversa = l > 35.5 && l < 39.6;
    const fim = l > VOLTA[1] + 1;
    pessoa(t, p.x, p.y, p.lado, e, r, {
      resp: mira > 0.5 ? 0 : resp, estica: 1 + 0.12 * mira, inclina: 4 * ergue, quadril: 55.4 - 1.6 * ergue, pes: [[-3 - 5 * pes, 4.6], [6 + 5 * pes, 4.6]], semArma: armado,
      perto: m, longe: ap, cabeca: recarrega * 0.7, fala: (conversa && n === (l < 37.5 ? 1 : 0)) || (fim && l > 95 && l < 97.4 && n === 1) || (fim && l > 98.4 && l < 101 && n === 0),
      itemPerto: armado ? (b, x, y) => pistola(b, x + 2 * e, y - 1, e, ang, tiro < 0.09 ? 1 : 0) : null,
      itemLonge: recarrega > 0.4 && (l < a(18) || l < a(20.6)) ? (b, x, y) => carregador(b, x, y, e) : null,
    });
    if (tiro < 0.09) {
      /* clarão e estojo ejetado */
      const bx = p.x + (50 + 15) * e;
      const by = p.y - 112 * e;
      t.poli([[bx, by - 2], [bx + 11, by], [bx, by + 2]], '#f3d58a');
      t.poli([[bx, by - 4], [bx + 5, by], [bx, by + 4]], '#fff3c8');
      t.halo(bx, by, 40, 26, '#f0c56a', 0.75);
    }
    if (tiro < 0.5) {
      const cx = p.x + 50 * e - tiro * 46;
      const cy = p.y - 115 * e - tiro * 70 + tiro * tiro * 380;
      if (cy < p.y) t.ret(cx, cy, 2, 1, '#d8b24a');
      for (let i = 0; i < 12; i++) t.brilho(p.x + 67 * e + ruido(i, 3) * 14 + tiro * 16, p.y - 112 * e - ruido(i, 4) * 6 - tiro * 9, '#b8bcbc', 0.5 * (1 - tiro * 2));
    }
  }

  const cena = {
    nome: 'PCPR no estande',
    detalhe: 'Polícia Civil do Paraná · treino de tiro de pistola',
    relogio: { x: 240, y: 9, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#a19d8c' },
    foco: [118, 366, 150], /* em pé: de onde a onde a vista passeia e onde para no café */
    evento: { nome: 'Ver as obreias', em: 58, periodo: PERIODO },
    iniciar() {
      montar();
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const volta = Math.floor(tempo / PERIODO);
      const l = Math.floor((((tempo % PERIODO) + PERIODO) % PERIODO) * 24) / 24;
      t.d.set(fundo.d);
      t.x0 = t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      const furos = [0, 1].map((n) => furosDa(volta, n));
      const feitos = [0, 1].map((n) => TIROS[n].filter((v) => l >= v).length);
      const tampados = (n) => Math.max(0, Math.floor((l - TAMPA) / 1.8 + 0.35));
      const fila = [0, 1].map((n) => [ALVO[n][1] - 1, () => alvo(t, n, furos[n].slice(0, feitos[n]), tampados(n))]);
      if (cafe) {
        const q = Math.floor(s * 12) / 12;
        fila.push([240, () => mesinha(t, 150, 244, q, 32)]);
        [[108, 240, 1, ELA, E2 * 0.96], [194, 243, -1, ELE, E2]].forEach(([x, y, lado, r, e], i) => fila.push([y + 1, () => {
          const g = gole(q, i);
          sombraNoChao(t, x, y, 17);
          pessoa(t, x, y, lado, e, r, {
            resp: respira(q, i), inclina: 0, pescoco: true, fala: falando(q, i) && Math.floor(q * 6) % 2 === 0, longe: [7, 60], perto: [misto(17, 13.4, g), misto(82, 104, g)],
            itemPerto: (b, a, c) => peca(b, CONT, (k) => copo(k, a + 1, c - 3)),
          });
          if (g < 0.2) vapor(t, x + 18 * e * lado, y - 91 * e, q);
        }]));
      } else for (const n of [0, 1]) fila.push([quem(n, l).y, () => atirador(t, n, l, furos[n])]);
      fila.sort((a, b) => a[0] - b[0]);
      for (const [, f] of fila) f();
    },
  };
  void F5, void bayer;
  return cena;
})();
