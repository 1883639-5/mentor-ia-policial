/* Cena 2: Duster da Polícia Militar do Paraná em patrulha por um bairro popular, à noite. */
(function () {
  const { W, H, Tela, sorteio, ruido, bayer, peca, F5, mancha, noite, tema, ceuDia, mesinha, sombraNoChao, emPe, gole, falando, respira } = window.PX;

  const L = 2400; /* comprimento da rua antes de repetir */
  const BASE = 186; /* pé das casas */
  const VEL = 34; /* pontos por segundo: marcha de patrulha */
  const NOITE = noite(0.5, 0.4, 0.41, 0.47);
  const LONGE = noite(0.3, 0.2, 0.22, 0.28);
  const n1 = NOITE.hex;

  const BEGE = ['#2a231a', '#443a2b', '#62543e', '#806f53', '#9d8b6b'];
  const PRETO = ['#07080a', '#101214', '#1b1e21', '#292d31', '#40464b'];
  const PELES = [
    ['#3a281f', '#5a3f30', '#7c5a43', '#9a7557'],
    ['#22160f', '#37251a', '#4f3727', '#694b36'],
  ];

  /* ---------- a rua ---------- */
  let rua;
  let fundo;
  let morro;
  let meio;
  const luzes = [];
  const postes = [104, 353, 594, 810, 1120, 1340, 1578, 1872, 2112, 2338];
  const suave = (a, b, v) => {
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };

  function tijolo(x, y) {
    const f = Math.floor(y / 5);
    const i = x + (f % 2) * 5;
    if (y % 5 === 0 || i % 10 === 0) return '#8d8076';
    const n = ruido(Math.floor(i / 10), f);
    return n > 0.75 ? '#c8734a' : n < 0.25 ? '#a3502f' : '#b8623c';
  }
  const reboco = (a, b, c) => (x, y) => {
    const m = mancha(x * 0.11, y * 0.13);
    if (y > BASE - 8 - ruido(x >> 2, 5) * 7) return bayer(x, y) < 0.55 ? '#6a5a4c' : b;
    return m > 0.72 ? c : m < 0.27 ? b : a;
  };

  function montarRua() {
    const t = new Tela(L, H);
    const acesos = [];
    const aceso = (f) => acesos.push(f);

    const parede = (x, w, h, tinta, y0 = BASE) => t.poli([[x, y0 - h], [x + w, y0 - h], [x + w, y0], [x, y0]], tinta);
    const laje = (x, y, w, ferros = true) => {
      t.ret(x - 2, y - 4, w + 4, 4, '#9a958c');
      t.ret(x - 2, y - 4, w + 4, 1, '#bdb8ad');
      t.ret(x - 2, y, w + 4, 1, '#4c463f');
      if (ferros) for (const i of [3, 6, w - 6, w - 3]) t.linha(x + i, y - 5, x + i + (i % 2), y - 12, '#6d4a38');
    };
    const caixa = (x, y) => {
      t.ret(x + 1, y - 3, 2, 3, '#77716a');
      t.ret(x + 13, y - 3, 2, 3, '#77716a');
      t.poli([[x, y - 14], [x + 16, y - 14], [x + 14, y - 3], [x + 2, y - 3]], (i, j) => (i < x + 5 ? '#2a5c92' : i > x + 11 ? '#4d86c0' : '#3a70a8'));
      t.ret(x - 1, y - 16, 18, 2, '#5b93c8');
      t.ret(x + 5, y - 17, 6, 1, '#5b93c8');
    };
    const parabolica = (x, y) => {
      t.linha(x, y, x, y - 6, '#8a8a88');
      t.elipse(x + 1, y - 10, 6, 5, (i, j) => (i - x + j - y > -10 ? '#b9b8b2' : '#8b8b88'));
      t.linha(x + 1, y - 10, x + 6, y - 13, '#55534f');
    };
    const telha = (x, y, w, h = 12) =>
      t.poli([[x - 5, y], [x + 4, y - h], [x + w - 4, y - h], [x + w + 5, y]], (i, j) => {
        if (j >= y - 1) return '#5a2c1d';
        const f = Math.floor((j - y) / 3);
        return (i + (f % 2) * 2) % 5 === 0 ? '#74371f' : (j - y) % 3 === 0 ? '#b9643c' : ruido(i >> 2, f) > 0.8 ? '#8b452a' : '#a35433';
      });
    const janela = (x, y, w, h, luz, grade = true) => {
      t.ret(x - 1, y - 1, w + 2, h + 2, '#d0cabd');
      t.ret(x - 2, y + h + 1, w + 4, 2, '#a9a397');
      t.ret(x, y, w, h, '#1d2228');
      if (!luz) t.linha(x + 2, y + h - 3, x + w / 2, y + 1, '#333b44');
      const g = () => {
        if (luz) {
          const [a, b] = luz === 'tv' ? ['#4e6a80', '#374e63'] : ['#b98e4c', '#8f6533'];
          t.ret(x, y, w, h, b);
          t.ret(x, y, w, Math.ceil(h * 0.55), a);
          t.ret(x, y, 3, h, luz === 'tv' ? '#2b3a49' : '#6b4726');
          t.ret(x + w - 3, y, 3, h, luz === 'tv' ? '#2b3a49' : '#6b4726');
        }
        if (grade) for (let i = 2; i < w; i += 4) t.linha(x + i, y, x + i, y + h - 1, '#14161a');
        if (grade) t.linha(x, y + (h >> 1), x + w - 1, y + (h >> 1), '#14161a');
        else t.linha(x + (w >> 1), y, x + (w >> 1), y + h - 1, '#2b2a28');
      };
      aceso(g);
      if (luz && luz !== 'tv') luzes.push([x + w / 2, y + h / 2, w * 1.5, h * 1.6, 0.5]);
    };
    const porta = (x, c, c2, w = 22, h = 52) => {
      t.ret(x - 1, BASE - h - 1, w + 2, h + 1, '#cfc8ba');
      t.ret(x, BASE - h, w, h, c);
      t.ret(x + 3, BASE - h + 4, w - 6, 18, c2);
      t.ret(x + 3, BASE - 26, w - 6, 21, c2);
      t.ret(x + w - 4, BASE - 25, 2, 3, '#d9c98f');
      t.ret(x - 3, BASE - 2, w + 6, 2, '#8c867b');
    };
    const aco = (x, w, h) => {
      for (let j = 0; j < h; j++) t.ret(x, BASE - h + j, w, 1, j % 4 === 0 ? '#55595c' : j % 4 === 1 ? '#a6aaab' : '#83878a');
      t.ret(x + w / 2 - 3, BASE - 6, 6, 2, '#2b2d2e');
    };
    const placa = (x, y, w, h, fundoP, s, c, fonte, luzP) => {
      const pinta = (f) => () => {
        t.ret(x, y, w, h, f(fundoP));
        t.ret(x, y, w, 1, f('#d9d4c6'));
        t.ret(x, y + h - 1, w, 1, '#1a1a1a');
        t.texto(s, x + w / 2 - t.largura(s, fonte) / 2, y + ((h - (fonte ? 7 : 5)) >> 1) + (/[ÁÃÇÉÍÓÔ]/.test(s) ? 1 : 0), f(c), fonte);
      };
      pinta((k) => k)();
      if (luzP) aceso(pinta((k) => noite(0.6, 0.72, 0.7, 0.66).hex(k)));
    };
    const varal = (x, y, w) => {
      t.linha(x, y, x, y - 18, '#6b655c');
      t.linha(x + w, y, x + w, y - 18, '#6b655c');
      const cores = ['#c9c4b8', '#4d6a92', '#a84a3d', '#c9c4b8', '#5b7f5c', '#c2a04a'];
      for (let i = 0; i <= w; i++) t.px(x + i, y - 17 + Math.round(Math.sin((i / w) * Math.PI) * 2), '#3b3833');
      for (let k = 0, i = 4; i < w - 8; i += 11, k++) {
        const c = cores[k % 6];
        const yy = y - 15;
        t.ret(x + i, yy, 8, k % 2 ? 11 : 7, c);
        if (k % 2) t.ret(x + i + 3, yy + 5, 2, 6, '#4c463f');
        else t.ret(x + i - 1, yy, 10, 3, c);
      }
    };
    const grade = (x, w, h) => {
      t.ret(x, BASE - h, w, 1, '#2c3033');
      t.ret(x, BASE - 5, w, 1, '#2c3033');
      for (let i = 0; i < w; i += 4) {
        t.linha(x + i, BASE - h - 2, x + i, BASE - 1, '#2c3033');
        t.px(x + i + 1, BASE - h + 1, '#5d6468');
      }
    };
    const planta = (x, y, r, s) => {
      const q = sorteio(s * 77);
      const nt = r > 12 ? 16 : 5;
      const base = [[x, y - r * 0.7, r * 0.8]];
      for (let k = 0; k < nt; k++) {
        const a = q() * Math.PI * 2;
        base.push([x + Math.cos(a) * r * 0.62, y - r * 0.75 + Math.sin(a) * r * 0.5, r * (0.24 + q() * 0.2)]);
      }
      base.sort((a, b) => b[1] - a[1]);
      if (r > 12) t.linha(x, y, x, y + 34, '#3a2d22', 4);
      for (const [cx, cy, qr] of base)
        t.elipse(cx, cy, qr * 1.25, qr, (i, j) => {
          const bx = Math.hypot((i - cx) / (qr * 1.25), (j - cy) / qr);
          if (bx > 0.82 && ruido(i, j) > 0.5) return 0;
          const v = ((i - cx) / qr) * 0.35 - (j - cy) / qr + (ruido(i, j) - 0.5) * 0.7;
          return v > 0.6 ? '#64804a' : v > 0 ? '#465d35' : v > -0.6 ? '#324427' : '#22301c';
        });
    }
    const muro = (x, w, h, tinta) => {
      parede(x, w, h, tinta);
      t.ret(x - 1, BASE - h - 2, w + 2, 2, '#b3aca0');
    };

    /* 1. casa de tijolo à vista com laje por terminar */
    parede(8, 96, 68, tijolo);
    t.ret(8, BASE - 68, 5, 68, '#9a948a');
    t.ret(99, BASE - 68, 5, 68, '#9a948a');
    laje(8, BASE - 68, 96);
    caixa(66, BASE - 72);
    parabolica(30, BASE - 72);
    porta(22, '#6d4a35', '#5a3b2a');
    janela(58, BASE - 50, 28, 22, 'sim');

    /* 2. muro com pintura e árvore */
    planta(150, BASE - 40, 34, 3);
    planta(128, BASE - 34, 22, 9);
    planta(178, BASE - 36, 24, 5);
    muro(106, 96, 38, reboco('#a7a294', '#8c8778', '#b9b4a6'));
    t.texto('VENDE-SE', 122, BASE - 31, '#36507a', F5);
    t.texto('GELADINHO', 122, BASE - 20, '#8f3a30', F5);

    /* 3. bar aberto */
    parede(204, 112, 70, reboco('#b08a3e', '#8f6d30', '#c39d50'));
    laje(204, BASE - 70, 112, false);
    placa(210, BASE - 67, 100, 13, '#7d2620', 'BAR DO TONHO', '#e8dcb4', F5, true);
    t.ret(214, BASE - 50, 62, 50, '#2a1f18');
    aceso(() => {
      t.ret(214, BASE - 50, 62, 50, '#6d4a28');
      t.ret(214, BASE - 50, 62, 22, '#8a6234');
      for (let i = 0; i < 9; i++) {
        t.ret(219 + i * 6, BASE - 46, 2, 7, ['#5a3a20', '#35513a', '#7b5a26'][i % 3]);
        t.ret(219 + i * 6, BASE - 36, 2, 6, ['#7b5a26', '#5b2a22', '#35513a'][i % 3]);
      }
      t.ret(216, BASE - 39, 58, 1, '#3d2816');
      t.ret(216, BASE - 30, 58, 1, '#3d2816');
      t.ret(214, BASE - 20, 40, 20, '#4a2f1b');
      t.ret(212, BASE - 21, 44, 2, '#a37c49');
      t.ret(258, BASE - 40, 14, 40, '#5c6a70');
      t.ret(259, BASE - 38, 12, 22, '#93a5a6');
      for (let i = 0; i < 4; i++) t.ret(260 + i * 3, BASE - 36, 2, 5, '#4b6a4f'), t.ret(260 + i * 3, BASE - 28, 2, 5, '#7a4a30');
    });
    luzes.push([245, BASE - 20, 62, 46, 0.9]);
    janela(286, BASE - 48, 20, 18, null);

    /* 4. beco com escadaria */
    for (let i = 0; i < 12; i++) t.ret(318, BASE - 6 - i * 6, 34, 6, i % 2 ? '#8a857b' : '#7a756c'), t.ret(318, BASE - 6 - i * 6, 34, 1, '#a9a498');
    parede(318, 34, 74, (x, y) => (y > BASE - 72 ? 0 : '#5d584f'));

    /* 5. sobrado: mercearia embaixo, casa em cima */
    parede(354, 118, 106, reboco('#7e9a92', '#668078', '#93ada4'));
    t.ret(352, BASE - 64, 122, 4, '#a7a196');
    laje(354, BASE - 106, 118);
    varal(372, BASE - 110, 58);
    caixa(446, BASE - 110);
    placa(360, BASE - 60, 106, 12, '#2f4a37', 'MERCEARIA SÃO JORGE', '#e8dcb4', undefined, true);
    aco(362, 44, 44);
    t.ret(412, BASE - 44, 50, 44, '#241d17');
    aceso(() => {
      t.ret(412, BASE - 44, 50, 44, '#5e5136');
      t.ret(412, BASE - 44, 50, 16, '#8b7a4f');
      for (let j = 0; j < 3; j++) {
        t.ret(414, BASE - 31 + j * 10, 46, 1, '#2d2417');
        for (let i = 0; i < 11; i++) t.ret(415 + i * 4, BASE - 37 + j * 10, 3, 6, ['#6f3a2c', '#3e5a45', '#8a7436', '#465872'][(i * 3 + j) % 4]);
      }
    });
    luzes.push([437, BASE - 20, 46, 40, 0.8]);
    janela(368, BASE - 94, 24, 24, 'sim', false);
    janela(404, BASE - 94, 24, 24, 'tv', false);
    janela(440, BASE - 94, 20, 24, null, false);

    /* 6. casa de telha com portão de grade */
    parede(486, 96, 56, reboco('#a56f56', '#865642', '#b98268'));
    telha(486, BASE - 55, 96, 15);
    porta(500, '#4b5f73', '#3c4e60');
    janela(536, BASE - 46, 32, 22, 'sim');
    planta(578, BASE, 9, 2);
    planta(530, BASE, 7, 7);
    grade(476, 116, 32);

    /* 7. igrejinha */
    parede(600, 78, 66, reboco('#b5b2a6', '#989589', '#c6c3b6'));
    t.poli([[596, BASE - 65], [639, BASE - 96], [682, BASE - 65]], (x, y) => (y > BASE - 68 ? '#6d675d' : '#a9a69a'));
    t.ret(638, BASE - 110, 2, 14, '#5e5951');
    t.ret(634, BASE - 106, 10, 2, '#5e5951');
    placa(608, BASE - 60, 62, 11, '#36507a', 'IGREJA', '#e8e4d6', F5, false);
    t.ret(626, BASE - 44, 26, 44, '#5b4030');
    t.linha(639, BASE - 44, 639, BASE - 1, '#33231a');
    janela(606, BASE - 38, 12, 20, 'sim', false);
    janela(660, BASE - 38, 12, 20, 'sim', false);

    /* 8. terreno com campinho */
    t.ret(684, BASE - 12, 124, 12, '#7a5236');
    for (let x = 684; x < 808; x++) if (ruido(x, 3) > 0.45) t.linha(x, BASE - 12, x, BASE - 13 - ruido(x, 4) * 5, '#566b39');
    t.linha(706, BASE - 6, 706, BASE - 36, '#c9c4b8', 2);
    t.linha(748, BASE - 6, 748, BASE - 36, '#c9c4b8', 2);
    t.linha(706, BASE - 36, 748, BASE - 36, '#c9c4b8', 2);
    for (let y = BASE - 34; y < BASE - 8; y += 4) for (let x = 708; x < 748; x += 4) t.px(x, y, '#8c8a82');
    planta(796, BASE - 6, 20, 4);
    for (let x = 684; x < 808; x += 1)
      for (let y = BASE - 46; y < BASE; y++) if ((x + y) % 7 === 0 || (x - y + 700) % 7 === 0) if (bayer(x, y) < 0.8) t.px(x, y, '#5f6466');
    for (const x of [684, 725, 766, 806]) t.linha(x, BASE - 48, x, BASE, '#7c8183', 2);

    /* 9. sobrado de tijolo com escada por fora */
    parede(812, 104, 106, tijolo);
    t.ret(812, BASE - 62, 104, 4, '#9a948a');
    laje(812, BASE - 106, 104);
    parabolica(842, BASE - 110);
    caixa(886, BASE - 110);
    porta(824, '#5b6d58', '#495a47');
    janela(860, BASE - 46, 26, 22, 'tv');
    janela(826, BASE - 94, 26, 24, null, false);
    janela(872, BASE - 94, 26, 24, 'sim', false);
    for (let i = 0; i < 11; i++) t.ret(916 + i * 0, BASE - 6 - i * 5.4, 22 - i * 1.6, 6, i % 2 ? '#8f8a80' : '#7f7a71');

    /* 10. barbearia */
    parede(942, 84, 66, reboco('#5f6f86', '#4c5a6e', '#72829a'));
    laje(942, BASE - 66, 84, false);
    placa(946, BASE - 62, 76, 12, '#17191c', 'BARBEARIA', '#d8c078', F5, true);
    t.ret(950, BASE - 46, 42, 34, '#1d2228');
    aceso(() => {
      t.ret(950, BASE - 46, 42, 34, '#7e8a88');
      t.ret(950, BASE - 46, 42, 10, '#a5aea8');
      t.ret(955, BASE - 40, 14, 16, '#5d6a6c');
      t.ret(974, BASE - 40, 14, 16, '#5d6a6c');
      t.ret(958, BASE - 24, 9, 12, '#3a2320');
      t.ret(956, BASE - 30, 3, 14, '#4c2e29');
    });
    luzes.push([971, BASE - 26, 42, 36, 0.7]);
    porta(998, '#2c3138', '#6b7a7c', 20, 48);
    for (let j = 0; j < 18; j++) t.ret(1021, BASE - 44 + j, 4, 1, ['#b0483c', '#c9c4b8', '#3f5f92'][Math.floor((j + 2) / 3) % 3]);

    /* 11. muro chapiscado com pichação apagada */
    planta(1070, BASE - 30, 24, 6);
    muro(1028, 92, 34, (x, y) => (ruido(x, y) > 0.7 ? '#8d8880' : ruido(y, x) < 0.25 ? '#635f58' : '#787369'));
    for (const [a, b, c, d] of [[1046, 24, 1052, 10], [1052, 10, 1058, 24], [1064, 24, 1064, 10], [1064, 10, 1074, 14], [1074, 14, 1064, 18], [1080, 10, 1080, 24], [1080, 24, 1090, 22]]) t.linha(a, BASE - b, c, BASE - d, '#33363a', 2);

    /* 12. borracharia */
    parede(1122, 100, 64, reboco('#8f8b80', '#757167', '#a29e92'));
    t.poli([[1118, BASE - 62], [1226, BASE - 62], [1222, BASE - 72], [1122, BASE - 72]], (x) => (x % 5 === 0 ? '#6a6c6b' : '#8f9190'));
    placa(1130, BASE - 60, 84, 12, '#a87d25', 'BORRACHARIA', '#1d1d1d', F5, true);
    aco(1132, 54, 44);
    for (let i = 0; i < 4; i++) t.elipse(1202, BASE - 5 - i * 8, 11, 4.4, (x, y) => (y < BASE - 6 - i * 8 ? '#3c3f41' : '#1c1e1f'));
    t.elipse(1202, BASE - 32, 4, 1.4, '#0c0d0d');

    /* 13. casa verde com moto na frente */
    parede(1230, 106, 60, reboco('#6f8a62', '#59704e', '#829d74'));
    telha(1230, BASE - 59, 106, 13);
    porta(1300, '#7b5b3f', '#654a32');
    janela(1246, BASE - 48, 36, 22, 'sim');
    /* 14. fechamento da rua */
    muro(1338, 42, 40, reboco('#a08c74', '#86735d', '#b19d85'));
    planta(1362, BASE - 38, 18, 8);

    /* 15. escola do bairro */
    parede(1384, 180, 70, reboco('#b3ad98', '#938d7a', '#c4beaa'));
    t.ret(1384, BASE - 22, 180, 22, '#4a6a88');
    t.ret(1384, BASE - 23, 180, 1, '#d0cabd');
    laje(1384, BASE - 70, 180, false);
    placa(1412, BASE - 66, 124, 13, '#36507a', 'ESCOLA MUNICIPAL', '#e8e4d6', F5, true);
    for (const x of [1392, 1424, 1516]) janela(x, BASE - 48, 24, 20, null);
    t.ret(1462, BASE - 48, 40, 48, '#5a6d7c');
    for (let i = 0; i < 40; i += 5) t.ret(1462 + i, BASE - 46, 1, 45, '#2f3b45');
    t.ret(1481, BASE - 48, 2, 48, '#2f3b45');
    t.linha(1552, BASE - 70, 1552, BASE - 112, '#a9abaa');
    t.ret(1553, BASE - 111, 15, 10, '#357a4e');
    t.elipse(1560, BASE - 106, 4.5, 3.2, '#c9a83a');
    t.elipse(1560, BASE - 106, 1.8, 1.8, '#33558f');

    /* 16. pracinha com balanço e banco */
    t.ret(1566, BASE - 8, 168, 8, '#55673a');
    for (let x = 1566; x < 1734; x++) if (ruido(x, 13) > 0.4) t.linha(x, BASE - 8, x, BASE - 9 - ruido(x, 14) * 3, '#647a42');
    planta(1604, BASE - 38, 30, 12);
    planta(1716, BASE - 36, 25, 15);
    for (const x of [1672, 1700]) t.linha(x, BASE - 2, x + 5, BASE - 40, '#8f3a30', 2), t.linha(x + 10, BASE - 2, x + 5, BASE - 40, '#8f3a30', 2);
    t.linha(1676, BASE - 40, 1706, BASE - 40, '#8f3a30', 2);
    for (const x of [1684, 1695]) t.linha(x, BASE - 39, x, BASE - 14, '#8c8a82'), t.linha(x + 5, BASE - 39, x + 5, BASE - 14, '#8c8a82'), t.ret(x - 1, BASE - 14, 8, 2, '#c2a04a');
    t.ret(1622, BASE - 13, 34, 3, '#8a6a48');
    t.ret(1622, BASE - 21, 34, 3, '#9c7a55');
    for (const x of [1625, 1651]) t.ret(x, BASE - 22, 2, 22, '#4b4a47');

    /* 17. posto de saúde */
    parede(1738, 128, 68, reboco('#b9bbb2', '#999c93', '#c9cbc2'));
    t.ret(1738, BASE - 30, 128, 5, '#3f7d62');
    laje(1738, BASE - 68, 128, false);
    placa(1746, BASE - 64, 112, 13, '#2f5f4a', 'POSTO DE SAÚDE', '#e8e8dc', F5, true);
    porta(1790, '#8fa3a3', '#c3d0cc', 28, 46);
    t.ret(1803, BASE - 46, 1, 46, '#5f7070');
    janela(1748, BASE - 46, 28, 14, 'sim', false);
    janela(1830, BASE - 46, 26, 14, null, false);

    /* 18. padaria com sobrado em cima */
    parede(1880, 112, 106, reboco('#a98a70', '#8a6e57', '#bc9d82'));
    t.ret(1878, BASE - 64, 116, 4, '#a7a196');
    laje(1880, BASE - 106, 112);
    caixa(1890, BASE - 110);
    varal(1924, BASE - 110, 52);
    placa(1886, BASE - 60, 100, 13, '#6b3a22', 'PADARIA', '#f0d9a0', F5, true);
    t.ret(1890, BASE - 44, 64, 44, '#241d17');
    aceso(() => {
      t.ret(1890, BASE - 44, 64, 44, '#7a6240');
      t.ret(1890, BASE - 44, 64, 14, '#a5895a');
      for (let j = 0; j < 2; j++) {
        t.ret(1892, BASE - 24 + j * 8, 40, 1, '#3d2816');
        for (let i = 0; i < 8; i++) t.ret(1893 + i * 5, BASE - 27 + j * 8, 4, 3, i % 3 ? '#b07a3c' : '#8a5426');
      }
      t.ret(1890, BASE - 10, 44, 10, '#5b3b22');
    });
    luzes.push([1922, BASE - 20, 58, 42, 0.85]);
    aco(1960, 26, 44);
    janela(1892, BASE - 94, 26, 24, 'tv', false);
    janela(1950, BASE - 94, 26, 24, 'sim', false);

    /* 19. duas casas de telha com jardim */
    parede(2000, 96, 58, reboco('#8a7f9a', '#6e647d', '#9c92ab'));
    telha(2000, BASE - 57, 96, 14);
    porta(2064, '#5f4b38', '#4b3a2b');
    janela(2014, BASE - 47, 34, 22, 'tv');
    planta(2008, BASE, 8, 21);
    planta(2054, BASE, 7, 22);
    grade(1996, 104, 30);

    /* 20. açaí */
    parede(2122, 96, 64, reboco('#6d4f74', '#563d5c', '#80608a'));
    laje(2122, BASE - 64, 96, false);
    placa(2128, BASE - 60, 84, 13, '#3b2145', 'AÇAÍ DA VILA', '#d9c0e0', F5, true);
    t.ret(2130, BASE - 43, 54, 28, '#231a26');
    aceso(() => {
      t.ret(2130, BASE - 43, 54, 28, '#7c6a7c');
      t.ret(2130, BASE - 43, 54, 10, '#a596a0');
      for (let i = 0; i < 6; i++) t.ret(2134 + i * 8, BASE - 27, 4, 7, ['#5a2f5e', '#b0483c', '#c2a04a'][i % 3]);
      t.ret(2128, BASE - 17, 58, 3, '#c9c4b8');
    });
    luzes.push([2157, BASE - 24, 48, 36, 0.75]);
    porta(2192, '#4d3a54', '#66506e', 20, 46);

    /* 21. casa de tijolo com varal na laje */
    parede(2230, 94, 66, tijolo);
    laje(2230, BASE - 66, 94);
    varal(2246, BASE - 70, 48);
    porta(2242, '#46607a', '#36495e');
    janela(2280, BASE - 48, 30, 22, 'sim');
    /* 22. muro que fecha a volta */
    planta(2362, BASE - 32, 26, 19);
    muro(2328, 72, 38, reboco('#8f9488', '#747a6e', '#a2a79b'));

    /* calçada */
    for (let x = 0; x < L; x++)
      for (let y = BASE; y < 199; y++) {
        const n = ruido(x >> 1, y);
        let c = n > 0.88 ? '#8f8b82' : n < 0.12 ? '#6b675f' : '#7d7970';
        if (x % 46 === 0 && y < 195) c = '#5a564f';
        if (y === BASE) c = '#4b4740';
        if (y >= 195) c = y === 195 ? '#a9a599' : y > 197 ? '#45423d' : '#6d6960';
        t.px(x, y, c);
      }
    /* asfalto remendado, ainda molhado */
    for (let x = 0; x < L; x++)
      for (let y = 199; y < 254; y++) {
        const n = ruido(x >> 1, y);
        const m = mancha(x * 0.035, y * 0.16);
        let c = n > 0.93 ? '#56585a' : n < 0.08 ? '#33353a' : '#424448';
        if (m > 0.7) c = n > 0.8 ? '#3f4247' : '#36393e';
        if ((y === 224 || y === 225) && Math.floor(x / 23) % 2 === 0 && ruido(x >> 1, y) > 0.2) c = '#8d7a45';
        t.px(x, y, c);
      }
    for (const [x, y, w, h] of [[90, 206, 40, 9], [520, 232, 54, 12], [870, 208, 34, 8], [1130, 234, 46, 10], [1540, 207, 44, 9], [1930, 233, 50, 11], [2240, 208, 32, 8]])
      for (let j = 0; j < h; j++) t.ret(x + (h - j), y + j, w, 1, j === 0 ? '#2b2d31' : '#303338');
    for (const [x, y, w] of [[330, 236, 30], [690, 208, 22], [1010, 238, 36], [1700, 237, 32], [2080, 209, 24]])
      t.elipse(x, y, w, 3.4, (i, j) => (j < y - 1 ? '#2a2e35' : '#4b525c'));
    /* meio-fio e calçada de cá */
    for (let x = 0; x < L; x++)
      for (let y = 254; y < H; y++) {
        const n = ruido(x >> 1, y);
        let c = y === 254 ? '#a5a196' : y < 258 ? '#67645d' : n > 0.88 ? '#7d7a71' : n < 0.12 ? '#59564f' : '#6b685f';
        if (y > 257 && (x + (y - 258)) % 60 === 0) c = '#4d4a44';
        t.px(x, y, c);
      }
    for (let x = 0; x < L; x += 1) if (ruido(x, 90) > 0.93) for (let k = 0; k < 4; k++) t.px(x + (k > 2 ? 1 : 0), 257 - k, '#4d6237');

    /* moto parada */
    peca(t, '#101112', (b) => {
      for (const x of [1254, 1282]) {
        b.elipse(x, BASE + 2, 8, 8, '#1c1d1f');
        b.elipse(x, BASE + 2, 5, 5, '#5d6063');
        b.elipse(x, BASE + 2, 2, 2, '#1c1d1f');
      }
      b.linha(1282, BASE + 2, 1275, BASE - 17, '#8b8f92', 2);
      b.poli([[1262, BASE - 10], [1274, BASE - 12], [1276, BASE - 6], [1270, BASE + 1], [1260, BASE + 1]], '#3a3d40');
      b.poli([[1264, BASE - 16], [1275, BASE - 16], [1277, BASE - 10], [1264, BASE - 10]], '#8f2f28');
      b.poli([[1244, BASE - 13], [1264, BASE - 14], [1264, BASE - 11], [1246, BASE - 9]], '#1f2022');
      b.linha(1270, BASE - 20, 1277, BASE - 19, '#1f2022', 2);
      b.ret(1277, BASE - 17, 4, 4, '#c7c3b2');
    });

    t.graduar(NOITE);
    const antes = t.d.slice();
    for (const f of acesos) f();
    const INTERNA = noite(0.62, 0.66, 0.62, 0.56, [0.6, 0.78, 6]);
    for (let i = 0; i < antes.length; i++) if (t.d[i] !== antes[i]) t.d[i] = INTERNA(t.d[i] & 255, (t.d[i] >> 8) & 255, (t.d[i] >> 16) & 255);
    for (const [x, y, rx, ry, k] of luzes) t.acender(x, y + 6, rx, ry, k * 0.5, [1, 0.8, 0.5]);
    /* claridade que sai das portas para a calçada e o asfalto molhado */
    for (const [x, , rx, , k] of luzes)
      if (k > 0.6) {
        t.acender(x, BASE + 6, rx * 0.9, 12, k * 0.7, [1, 0.78, 0.5]);
        for (let y = 200; y < 232; y++)
          for (let i = -rx * 0.45; i < rx * 0.45; i++)
            if (!tema.dia && ruido((x + i) >> 2, y >> 1) > 0.5) t.brilho(x + i, y, '#6b5535', 0.42 * (1 - (y - 200) / 34));
      }

    /* postes, luminárias e a fiação embolada */
    const cabo = (y, folga, c, d) => {
      postes.forEach((a, i) => {
        const vao = i + 1 < postes.length ? postes[i + 1] - a : postes[0] + L - a;
        for (let k = 0; k < vao; k++) t.px((a + k) % L, y + d + 4 * folga * (vao / 270) * (k / vao) * (1 - k / vao), c);
      });
    };
    for (const [y, f, c, d] of [[72, 11, '#0b0d10', 0], [76, 15, '#0b0d10', 0], [83, 10, '#0b0d10', 0], [85, 17, '#0e1013', 0], [86, 13, '#0b0d10', 0]]) cabo(y, f, c, d);
    for (const x of postes) {
      t.acender(x + 22, BASE - 30, 82, 110, 0.72, [1, 0.84, 0.56]);
      t.acender(x + 22, 216, 100, 40, 0.6, [1, 0.84, 0.56]);
      for (let y = 200; y < 250; y++)
        for (let i = -9; i < 9; i++) if (!tema.dia && ruido((x + 22 + i) >> 2, y >> 1) > 0.42) t.brilho(x + 22 + i, y, '#7d6239', 0.5 * (1 - Math.abs(i) / 10) * (1 - (y - 200) / 56));
      t.ret(x - 2, 66, 4, 122, '#1c1e20');
      t.ret(x + 1, 66, 1, 122, '#34383a');
      t.ret(x - 9, 71, 18, 2, '#15171a');
      t.ret(x - 7, 82, 14, 2, '#15171a');
      t.ret(x - 8, 88, 6, 12, '#24282b');
      t.ret(x - 8, 88, 6, 1, '#3c4245');
      t.linha(x + 2, 80, x + 18, 74, '#1c1e20', 2);
      t.ret(x + 17, 73, 10, 3, '#24282b');
      t.ret(x + 18, 76, 8, 1, '#f0d59a');
    }
    return t;
  }

  /* ---------- o que fica atrás ---------- */
  function montarCeu() {
    const t = new Tela(W, H);
    if (tema.dia) {
      ceuDia(t, 150, 8);
      return t;
    }
    t.degrade(0, 150, ['#080a0f', '#0b0f15', '#10151c', '#171d24', '#20262b', '#2c2e2e', '#37332c']);
    for (let i = 0; i < 40; i++) t.px(ruido(i, 60) * W, ruido(i, 61) * 60, ruido(i, 62) > 0.75 ? '#76808a' : '#343d47');
    const s = sorteio(8);
    for (const [cx, cy, l] of [[60, 40, 60], [390, 28, 60], [300, 72, 70], [110, 86, 60]])
      for (let i = 0; i < 6; i++) {
        const y = cy + (i - 3) * 2;
        t.elipse(cx + (s() - 0.5) * l, y, l * (0.17 + s() * 0.3), 2.2, (a, b) => (b < y ? '#1b2229' : '#12181f'));
      }
    return t;
  }

  /** Morro coberto de casas, com janelas acesas, e araucárias no alto. */
  function montarMorro() {
    const w = 760;
    const t = new Tela(w, H);
    const s = sorteio(44);
    const topo = (x) => 104 - 15 * Math.sin((x / w) * Math.PI * 2 + 0.6) - 7 * Math.sin((x / w) * Math.PI * 6);
    for (let x = 0; x < w; x++) for (let y = Math.floor(topo(x)); y < 200; y++) t.px(x, y, ruido(x >> 1, y >> 1) > 0.6 ? '#2f3d2e' : '#26332a');
    for (const x of [44, 128, 151, 330, 368, 520, 548, 700]) {
      const y = topo(x) + 3;
      const h = 26 + s() * 14;
      t.linha(x, y, x, y - h, '#2b2622', 2);
      for (let k = 0; k < 4; k++) {
        const r = 13 - k * 2.6;
        const by = y - h + k * 4 + 3;
        for (const l of [-1, 1])
          for (let i = 0; i <= r; i++) {
            const yy = by - Math.pow(i / r, 2) * 5 + 2;
            t.px(x + i * l, yy, '#233026');
            if (i > r - 5) t.px(x + i * l, yy - 1, '#33463a'), t.px(x + i * l, yy - 2, '#233026');
          }
      }
    }
    const jan = [];
    for (let f = 0; f < 6; f++)
      for (let x = 4 + (f % 2) * 9; x < w - 22; x += 17 + s() * 8) {
        const y = topo(x) + 14 + f * 13 + s() * 5;
        if (s() > 0.9) continue;
        const lw = 13 + s() * 8;
        const h = 11 + s() * 7;
        const c = ['#a65b3b', '#a65b3b', '#9a8f80', '#b49a5e', '#7a8f8c', '#a77a68'][Math.floor(s() * 6)];
        t.ret(x, y - h, lw, h + 8, c);
        t.ret(x, y - h, 2, h + 8, '#5c4436');
        t.ret(x - 1, y - h - 1, lw + 2, 2, '#b1a99c');
        if (s() > 0.72) t.ret(x + 3, y - h - 6, 6, 5, '#3f6fa3');
        for (let i = 3; i < lw - 4; i += 6) {
          t.ret(x + i, y - h + 4, 3, 4, '#1c2026');
          if (s() > 0.62) jan.push([x + i, y - h + 4, s() > 0.8 ? '#5d7788' : '#a8803f']);
        }
      }
    t.graduar(LONGE);
    if (!tema.dia) for (const [x, y, c] of jan) t.ret(x, y, 3, 4, c), t.ret(x, y + 2, 3, 2, '#7a5a2c');
    return t;
  }

  /** Fileira de telhados logo atrás da rua. */
  function montarMeio() {
    const w = 900;
    const t = new Tela(w, H);
    const s = sorteio(91);
    let x = 0;
    while (x < w - 46) {
      const lw = 44 + Math.floor(s() * 40);
      const h = 62 + s() * 34;
      const tij = s() > 0.45;
      t.poli([[x, BASE - h], [x + lw, BASE - h], [x + lw, BASE + 4], [x, BASE + 4]], tij ? tijolo : reboco('#8e8778', '#766f62', '#9c9585'));
      t.ret(x - 1, BASE - h - 3, lw + 2, 3, '#928c81');
      if (s() > 0.5) t.ret(x + 8, BASE - h - 14, 14, 11, '#3a70a8'), t.ret(x + 7, BASE - h - 15, 16, 2, '#5b93c8');
      else t.linha(x + lw - 9, BASE - h - 3, x + lw - 9, BASE - h - 20, '#6b655c'), t.linha(x + lw - 14, BASE - h - 18, x + lw - 4, BASE - h - 18, '#6b655c');
      for (let i = 8; i < lw - 14; i += 20) t.ret(x + i, BASE - h + 10, 11, 12, '#1d2228');
      x += lw + 2 + Math.floor(s() * 8);
    }
    t.graduar(noite(0.4, 0.27, 0.28, 0.35, [0.55, 0.72, 40]));
    return t;
  }

  /* ---------- moradores ---------- */
  function pessoa(t, x, y, o, tempo) {
    const m = (h) => n1(h);
    const calca = o.calca.map(m);
    const camisa = o.camisa.map(m);
    const pele = PELES[o.pele];
    const e = o.e || 1;
    const Y = (v) => y - v * e;
    const passo = o.anda ? Math.sin(tempo * 5 + x * 0) : 0;
    const l = o.lado || 1;
    peca(t, '#08090b', (b) => {
      if (o.pose === 'senta') {
        /* cadeira de plástico na calçada */
        b.ret(x - 7 * l - (l < 0 ? 1 : 0), Y(24), 2, 24, m('#c9c4b8'));
        b.ret(x - 7, Y(12), 14, 2, m('#c9c4b8'));
        b.ret(x + 5 * l, Y(11), 2, 11, m('#a8a398'));
        b.membro(x - 3 * l, Y(14), 3.4, x + 7 * l, Y(13), 2.8, calca);
        b.membro(x + 7 * l, Y(13), 2.7, x + 7 * l, Y(2), 1.9, calca);
        b.ret(x + 6 * l - (l < 0 ? 3 : 0), Y(2), 5, 2, '#17181a');
        b.membro(x - 3 * l, Y(15), 3.8, x - 4 * l, Y(28), 4, camisa);
        b.membro(x - 3 * l, Y(28), 1.9, x + 1 * l, Y(20), 1.6, camisa);
        b.membro(x + 1 * l, Y(20), 1.6, x + 6 * l, Y(17), 1.3, pele);
        b.membro(x - 3.6 * l, Y(31), 1.6, x - 3 * l, Y(33), 1.6, pele);
        b.bola(x - 3 * l, Y(36), 2.9, 3.5, pele);
        b.elipse(x - 3.6 * l, Y(38), 3.1, 2.4, o.cabelo);
        return;
      }
      const a = passo * 4.6 * e;
      b.membro(x, Y(24), 2.9 * e, x - a * 0.6, Y(12), 2.4 * e, calca);
      b.membro(x - a * 0.6, Y(12), 2.3 * e, x - a * 1.2 - (a > 0 ? l * a * 0.2 : 0), Y(2.4), 1.8 * e, calca);
      b.ret(x - a * 1.2 - (l < 0 ? 3 : 1), Y(2), 5, 2, '#17181a');
      b.membro(x, Y(24), 2.9 * e, x + a * 0.6 + (o.anda ? 0 : 1.6), Y(12), 2.4 * e, calca);
      b.membro(x + a * 0.6 + (o.anda ? 0 : 1.6), Y(12), 2.3 * e, x + a * 1.2 + (o.anda ? 0 : 2), Y(2.4), 1.8 * e, calca);
      b.ret(x + a * 1.2 + (o.anda ? 1 : 1) - (l < 0 ? 2 : 0), Y(2), 5, 2, '#17181a');
      b.membro(x, Y(25), 3.6 * e, x, Y(37), 4.1 * e, camisa);
      const mao = o.pose === 'acena' ? [x + 5 * l, Y(44 + Math.round(Math.sin(tempo * 6)))] : o.pose === 'cruza' ? [x + 3 * l, Y(31)] : [x + a * 0.9 + 3 * l * e, Y(23)];
      const cot = o.pose === 'acena' ? [x + 6 * l, Y(35)] : o.pose === 'cruza' ? [x - 4 * l, Y(30)] : [x + a * 0.3 + 1, Y(30)];
      b.membro(x + 1, Y(37), 1.9 * e, cot[0], cot[1], 1.7 * e, camisa);
      b.membro(cot[0], cot[1], 1.5 * e, mao[0], mao[1], 1.2 * e, pele);
      b.membro(x, Y(40), 1.6 * e, x, Y(42), 1.6 * e, pele);
      b.bola(x + 0.5 * l, Y(45), 2.9 * e, 3.5 * e, pele);
      b.elipse(x - 0.4 * l, Y(47), 3 * e, 2 * e, o.cabelo);
      if (o.longo) b.ret(x - (l > 0 ? 4 : -2), Y(47), 2, 8 * e, o.cabelo);
      if (o.sacola) b.ret(mao[0] - 2, mao[1], 5, 7, m('#c9c4b8'));
    });
  }

  function caramelo(t, x, y, tempo) {
    const c = ['#7a4e2a', '#9c6636', '#b97f49'].map(n1);
    peca(t, '#08090b', (b) => {
      const p = Math.sin(tempo * 7) * 2;
      for (const [i, s] of [[-7, 1], [-5, -1], [5, -1], [7, 1]]) b.linha(x + i, y - 6, x + i + p * s, y - 1, c[0], 2);
      b.membro(x - 6, y - 9, 3, x + 6, y - 9.5, 3.4, c);
      b.membro(x + 7, y - 11, 2.2, x + 10, y - 14, 2, c);
      b.bola(x + 11, y - 15, 3, 2.6, c);
      b.ret(x + 13, y - 15, 3, 2, c[1]);
      b.px(x + 16, y - 15, '#0b0b0b');
      b.ret(x + 9, y - 18, 2, 3, c[0]);
      b.linha(x - 8, y - 11, x - 13, y - 15 + Math.sin(tempo * 9) * 2, c[1], 2);
    });
  }

  const J = ['#2b3a55', '#3b4e70', '#4e6489'];
  const K = ['#6d6047', '#8a7b5d', '#a69676'];
  const G = ['#2c2d30', '#3d3f43', '#515459'];
  const gente = [
    { x: 262, y: 190, o: { pose: 'cruza', calca: J, camisa: ['#8d8a80', '#b5b1a5', '#d0ccc0'], pele: 1, cabelo: '#0d0b0a', lado: -1 } },
    { x: 298, y: 191, o: { pose: 'senta', calca: K, camisa: ['#6c2f28', '#8f4138', '#ab5a4e'], pele: 0, cabelo: '#4a4a4a', lado: -1 } },
    { x: 516, y: 191, v: 9, o: { anda: true, calca: G, camisa: ['#3d5a45', '#527559', '#6b9072'], pele: 1, cabelo: '#0d0b0a', sacola: true } },
    { x: 664, y: 191, o: { pose: 'cruza', calca: G, camisa: ['#8a8778', '#aeab9b', '#c8c5b5'], pele: 0, cabelo: '#2a1c14', longo: true, lado: -1 } },
    { x: 770, y: 191, o: { pose: 'acena', e: 0.72, calca: J, camisa: ['#94762a', '#bd9a3c', '#d6b556'], pele: 1, cabelo: '#0d0b0a', lado: -1 } },
    { x: 1006, y: 191, o: { pose: 'cruza', calca: J, camisa: G, pele: 0, cabelo: '#1a1310', lado: 1 } },
    { x: 1108, y: 192, v: -8, o: { anda: true, calca: J, camisa: ['#6b4a63', '#8c6582', '#a98099'], pele: 0, cabelo: '#1a1310', longo: true, lado: -1 } },
    { x: 1292, y: 191, o: { pose: 'senta', calca: J, camisa: ['#7b7768', '#a09b8a', '#bdb8a6'], pele: 1, cabelo: '#8d8d8a', lado: -1 } },
    { x: 1484, y: 192, v: 7, o: { anda: true, calca: J, camisa: ['#8d8a80', '#b5b1a5', '#d0ccc0'], pele: 1, cabelo: '#0d0b0a', e: 0.8 } },
    { x: 1650, y: 191, o: { pose: 'acena', calca: K, camisa: ['#3b5a66', '#51747f', '#6d919b'], pele: 0, cabelo: '#9a9a96', lado: -1 } },
    { x: 1786, y: 191, o: { pose: 'cruza', calca: G, camisa: ['#a3a69e', '#c5c8c0', '#dcded6'], pele: 1, cabelo: '#0d0b0a', longo: true, lado: 1 } },
    { x: 1966, y: 191, v: -6, o: { anda: true, calca: G, camisa: ['#6c2f28', '#8f4138', '#ab5a4e'], pele: 0, cabelo: '#2a1c14', sacola: true, lado: -1 } },
    { x: 2190, y: 191, o: { pose: 'cruza', calca: J, camisa: G, pele: 1, cabelo: '#0d0b0a', lado: -1 } },
  ];
  /* onde o carona cumprimenta: a criança do sobrado e o senhor da pracinha */
  const CUMPRIMENTOS = [716, 1596];
  /** O que o carona faz em cada ponto da volta: fala no HT, põe o braço para fora e cumprimenta. */
  function agir(rol) {
    const v = (((rol % L) + L) % L) / VEL;
    let aceno = 0;
    for (const p of CUMPRIMENTOS) {
      const c = v - (p - CX - 100) / VEL;
      aceno = Math.max(aceno, c < 0 || c > 3.1 ? 0 : c < 0.5 ? c * 2 : c < 2.6 ? 1 : (3.1 - c) * 2);
    }
    return { aceno, fora: 1 - suave(1.8, 2.6, v) + suave(12, 12.9, v), ht: suave(2.7, 3.6, v) - suave(11, 11.8, v), fala: (v > 4 && v < 7) || (v > 9 && v < 10.7) };
  }

  /* ---------- a viatura ---------- */
  const CX = 124; /* para-choque traseiro na tela */
  const CY = 244; /* chão dos pneus */
  const TW = 236;
  const TH = 112;
  const OX = 14;
  const OY = 104;
  let lataria;

  const BR = ['#4a4e52', '#6b6f72', '#898c8c', '#a9aaa6'];
  const AM = ['#40321a', '#61491f', '#826528', '#a08340'];
  const CZ = ['#17191c', '#25292c', '#34393d', '#4a5055'];

  /** Pintura da PMPR: amarelo atrás e na frente, portas brancas e faixas cinza diagonais. */
  function pintura(x, y) {
    const k = x - (43 + (71 - y) * 0.5);
    if (y > 71 && x > 30) return BR;
    if (x < 118) {
      if (k < -4) return AM;
      if (k < -1.5) return BR;
      if (k < 7) return CZ;
      if (k < 9) return BR;
      if (k < 17) return CZ;
      return BR;
    }
    const f = x - (131 + Math.max(0, 34 - y) * 0.12);
    if (f < 0) return BR;
    if (f < 5 + Math.max(0, y - 40) * 0.9) return CZ;
    return AM;
  }

  function montarViatura() {
    const t = new Tela(TW, TH);
    const P = (l) => l.map(([x, y]) => [OX + x, OY - y]);
    const corpo = [[5, 13], [1, 22], [0, 34], [2, 43], [5, 49], [9, 61], [14, 70], [21, 74], [60, 77], [96, 77], [112, 74], [127, 63], [141, 53], [160, 51], [178, 48], [190, 43], [197, 37], [199, 29], [199, 16], [195, 12]];
    t.poli(P(corpo), (px, py) => {
      const x = px - OX;
      const y = OY - py;
      const c = pintura(x, y);
      let i = 2;
      if (y > 74 || (y > 45 && y < 48) || (x > 142 && y > 47)) i = 3;
      if (y < 27) i = 1;
      if (y < 30 && y >= 27 && bayer(px, py) < 0.5) i = 1;
      if (y < 19) i = 0;
      if (x < 4 || (y > 38 && y < 41 && bayer(px, py) < 0.35)) i = Math.max(0, i - 1);
      return c[i];
    });
    /* plástico preto da base e para-choques */
    t.poli(P([[4, 12], [3, 19], [24, 19], [24, 12]]), PRETO[2]);
    t.poli(P([[52, 9], [52, 16], [148, 16], [148, 9]]), PRETO[2]);
    t.poli(P([[176, 11], [176, 20], [200, 21], [200, 12]]), PRETO[2]);
    t.linha(OX + 52, OY - 16, OX + 148, OY - 16, PRETO[4]);
    t.linha(OX + 178, OY - 20, OX + 199, OY - 21, PRETO[4]);
    /* caixas de roda */
    for (const x of [38, 162]) {
      t.elipse(OX + x, OY - 17, 21, 20.5, (i, j) => (j < OY - 9 ? PRETO[2] : 0));
      t.elipse(OX + x, OY - 17, 21, 20.5, (i, j) => (Math.hypot(i - OX - x, (j - OY + 17) * 1.02) > 19.4 && j < OY - 12 ? PRETO[3] : 0));
      t.elipse(OX + x, OY - 16.5, 18.4, 18.4, '#050607');
    }
    /* vincos das portas */
    const vinco = (l, c) => {
      for (let i = 0; i + 1 < l.length; i++) t.linha(OX + l[i][0], OY - l[i][1], OX + l[i + 1][0], OY - l[i + 1][1], c);
    };
    vinco([[49, 71], [48, 50], [54, 40], [58, 28], [58, 17]], '#1b1e20');
    vinco([[84, 74], [84, 17]], '#2a2d30');
    vinco([[130, 53], [133, 44], [132, 17]], '#1b1e20');
    vinco([[60, 28], [130, 30]], '#6d7072');
    vinco([[142, 52], [186, 45]], '#5e4312');
    vinco([[12, 47], [30, 49]], '#5e4312');
    /* maçanetas */
    for (const x of [58, 91]) t.ret(OX + x, OY - 46, 7, 2, '#d0d1cb'), t.ret(OX + x, OY - 44, 7, 1, '#3e4245');
    /* vidros */
    const vidro = ['#0c1014', '#141a20', '#222b33'];
    const vid = (l) => {
      const c = l.reduce((a, p) => [a[0] + p[0] / l.length, a[1] + p[1] / l.length], [0, 0]);
      t.poli(P(l.map((p) => [p[0] + Math.sign(p[0] - c[0]) * 1.4, p[1] + Math.sign(p[1] - c[1]) * 1.4])), '#0a0b0d');
      t.poli(P(l), (x, y) => vidro[y < OY - 66 ? 0 : 1]);
    };
    vid([[24, 54], [27, 68], [43, 70], [45, 54]]);
    vid([[52, 52], [52, 71], [80, 72], [80, 51]]);
    /* para-brisa visto de lado */
    t.poli(P([[113, 74], [128, 63], [141, 53], [135, 53], [122, 63], [109, 74]]), '#0c1014');
    t.linha(OX + 113, OY - 74, OX + 139, OY - 54, '#3b4650');
    /* janela do carona: aberta */
    const jan = [[88, 51], [88, 72], [103, 71], [116, 62], [127, 52]];
    t.poli(P([[86, 50], [86, 73.4], [104, 72.6], [118, 63], [130, 50]]), '#0a0b0d');
    t.poli(P(jan), '#ff00ff');
    const furo = window.PX.cor('#ff00ff'); /* a mesma tinta marca o vão nos dois temas */
    for (let i = 0; i < t.d.length; i++) if (t.d[i] === furo) t.d[i] = 0;
    /* lanterna, farol, grade e quebra-mato */
    t.poli(P([[1, 37], [3, 49], [10, 49], [9, 38]]), '#5a1713');
    t.ret(OX + 3, OY - 47, 5, 3, '#a02a20');
    t.poli(P([[180, 44], [189, 42], [197, 36], [196, 33], [181, 38]]), '#2b3136');
    t.poli(P([[184, 42], [190, 40], [196, 35], [186, 38]]), '#e6dfc0');
    t.ret(OX + 188, OY - 26, 6, 3, '#101214');
    t.linha(OX + 201, OY - 14, OX + 203, OY - 34, PRETO[2], 2);
    t.linha(OX + 196, OY - 33, OX + 203, OY - 34, PRETO[2], 2);
    t.linha(OX + 196, OY - 15, OX + 201, OY - 15, PRETO[2], 2);
    t.linha(OX - 4, OY - 15, OX - 3, OY - 29, PRETO[2], 2);
    t.linha(OX - 3, OY - 29, OX + 2, OY - 29, PRETO[2], 2);
    t.linha(OX - 4, OY - 15, OX + 4, OY - 15, PRETO[2], 2);
    /* bagageiro */
    t.linha(OX + 26, OY - 79, OX + 98, OY - 81, PRETO[2], 2);
    t.linha(OX + 26, OY - 80, OX + 98, OY - 82, PRETO[4]);
    for (const x of [27, 60, 97]) t.ret(OX + x, OY - 79, 3, 3, PRETO[1]);
    /* brasão entre a faixa e a porta */
    const bx = OX + 74;
    const by = OY - 33;
    for (let a = 0; a < 16; a++) t.px(bx + Math.round(Math.cos((a * Math.PI) / 8) * 8.4), by + Math.round(Math.sin((a * Math.PI) / 8) * 9.8), '#b18424');
    t.elipse(bx + 0.5, by + 0.5, 8, 9.4, '#c29a3a');
    t.elipse(bx + 0.5, by + 0.5, 6.4, 7.8, '#2c4a2e');
    t.elipse(bx + 0.5, by + 0.5, 5.2, 6.4, '#c29a3a');
    t.elipse(bx + 0.5, by + 1.5, 4.2, 4.4, (x, y) => (y > by + 2 ? '#3c6a3a' : '#5f8391'));
    t.ret(bx, by - 2, 1, 5, '#2a1c12');
    t.ret(bx - 2, by - 3, 5, 1, '#23402a');
    t.ret(bx - 1, by - 5, 3, 1, '#c29a3a');
    /* inscrições */
    const tx = OX + 90;
    t.texto('POLÍCIA', tx, OY - 37, '#0d0e10', F5);
    t.texto('MILITAR', tx, OY - 28, '#0d0e10', F5);
    t.texto('19024', OX + 151, OY - 48, '#0d0e10');
    t.contorno('#050607');
    return t;
  }

  function roda(t, cx, cy, ang) {
    t.elipse(cx, cy, 16, 16, '#0c0d0e');
    t.elipse(cx, cy, 14.6, 14.6, (x, y) => (Math.hypot(x - cx, y - cy) > 12.6 && x - cx - (y - cy) > 6 ? '#24272a' : '#141618'));
    t.elipse(cx, cy, 10.6, 10.6, '#22272a');
    t.elipse(cx, cy, 9.4, 9.4, '#0a0b0c');
    for (let k = 0; k < 5; k++) {
      const a = ang + (k * Math.PI * 2) / 5;
      for (const d of [-0.2, 0.2]) t.linha(cx + Math.cos(a) * 2, cy + Math.sin(a) * 2, cx + Math.cos(a + d) * 9.4, cy + Math.sin(a + d) * 9.4, Math.sin(a) < 0 ? '#3a4045' : '#262b2e', d > 0 ? 2 : 1);
    }
    t.elipse(cx, cy, 2.6, 2.6, '#343a3e');
    t.px(cx, cy, '#6b6f72');
  }

  /** Rosto de perfil com a boina preta caída para o lado e o distintivo dourado. */
  function cabeca(b, x, y, pele, esc) {
    const p = esc ? pele.map(() => PELES[0][0]) : pele;
    b.membro(x - 1, y + 5, 2.6, x - 2, y + 9, 3, p);
    b.bola(x, y, 4.8, 5.8, p);
    b.ret(x + 4, y, 2, 2, p[2]);
    b.ret(x + 2, y - 1, 2, 1, '#100c0a');
    b.px(x + 3, y + 3, p[0]);
    b.ret(x - 2, y, 2, 2, p[1]);
    b.linha(x - 4, y - 2, x - 3, y + 2, '#1a120d');
    b.poli([[x - 5.4, y - 2], [x - 6.6, y - 5], [x - 4, y - 7.6], [x + 2, y - 7.4], [x + 5.4, y - 4], [x + 5, y - 2]], (i, j) => PRETO[j < y - 6 ? 3 : 2]);
    b.linha(x - 5, y - 2, x + 5, y - 3, PRETO[0]);
    if (!esc) b.ret(x + 2, y - 5, 2, 2, '#b8923a');
  }

  /** O carona: braço bege apoiado na janela; de tempos em tempos ele ergue a mão e cumprimenta. */
  function carona(t, x0, y0, tempo, o) {
    const P = (x, y) => [x0 + x, y0 - y];
    /* interior e motorista em sombra */
    t.poli([P(86, 48), P(86, 74), P(106, 73), P(130, 50)], '#0a0d10');
    const [mx, my] = P(113, 59);
    cabeca(t, mx, my + 1, PELES[0], true);
    t.membro(mx - 1, my + 11, 5, mx - 3, my + 16, 6, ['#15130f', '#1d1a14', '#262219']);
    t.linha(mx + 9, my + 5, mx + 6, my + 12, '#1b1f22', 2);
    /* carona */
    peca(t, '#050607', (b) => {
      const [px, py] = P(96, 48);
      b.membro(px - 1, py + 4, 8, px, py - 4, 6.4, BEGE);
      b.poli([[px - 3, py - 9], [px + 5, py - 9], [px + 7, py + 6], [px - 4, py + 6]], (i) => PRETO[i > px + 4 ? 3 : 2]);
      b.ret(px + 1, py - 5, 4, 2, '#8f7430');
      const olha = o.ht < 0.5 && Math.sin(tempo * 0.45) > 0.55 ? 1 : 0;
      cabeca(b, px + 1 + olha, py - 14, PELES[1], false);
      if (o.fala && Math.floor(tempo * 6) % 2) b.ret(px + 4, py - 11, 2, 1, '#140b08');
    });
  }
  function braco(t, x0, y0, tempo, { aceno, fora, ht, fala }) {
    if (ht > 0.05) {
      /* HT na mão, cotovelo na janela: junto à boca enquanto fala, um pouco afastado enquanto escuta */
      const k = (a, b) => a + (b - a) * ht;
      const longe = fala ? 0 : 2;
      const [cx, cy] = [x0 + k(98, 107), y0 - k(50, 46)];
      const [hx, hy] = [Math.round(x0 + k(102, 107) + longe), Math.round(y0 - k(50, 57) + longe)];
      peca(t, '#050607', (b) => {
        b.membro(x0 + 93, y0 - 52, 4.4, cx, cy, 3.7, BEGE, 0.6);
        b.linha(hx + 2, hy - 9, hx + 2, hy - 13, '#5a6268');
        b.ret(hx - 2, hy - 9, 6, 13, '#23282c');
        b.ret(hx - 2, hy - 9, 1, 13, '#4d565c');
        b.ret(hx - 1, hy - 7, 3, 3, '#7c948a');
        b.ret(hx + 1, hy - 9, 2, 1, fala ? '#ff4a32' : '#5fd07c');
        b.membro(cx, cy, 3.6, hx, hy + 5, 2.8, BEGE, 0.6);
        b.ret(hx - 2, hy + 3, 5, 2, PRETO[1]);
        b.membro(hx - 1, hy, 2.4, hx + 2, hy, 2.4, PELES[1]);
        for (let i = 0; i < 2; i++) b.linha(hx - 2, hy - 1 + i * 2, hx + 2, hy - 1 + i * 2, PELES[1][3 - i]);
      });
      return;
    }
    if (fora < 0.12) return;
    const mx = (a, b) => a + (b - a) * fora;
    const P = (x, y) => [x0 + x, y0 - y];
    const [ox, oy] = P(93, 52);
    peca(t, '#050607', (b) => {
      if (aceno > 0) {
        const s = Math.sin(tempo * 8) * 1.6 * (aceno > 0.9 ? 1 : 0);
        const [cx, cy] = P(106, 43);
        const [hx, hy] = P(119 + s, 43 + 17 * aceno);
        b.membro(ox, oy, 4.4, cx, cy, 3.7, BEGE, 0.6);
        b.membro(cx, cy, 3.6, hx, hy, 2.7, BEGE, 0.6);
        b.membro(hx, hy, 2.2, hx + s * 0.4, hy - 4, 2.4, PELES[1]);
        b.linha(hx + 1, hy - 6, hx + 1 + s * 0.3, hy - 9, PELES[1][3], 3);
        b.ret(hx - 2, hy + 1, 5, 2, PRETO[1]);
      } else {
        /* braço pousado no vão da janela, mão solta sobre a porta */
        const [cx, cy] = P(mx(97, 103), mx(51, 43));
        const [hx, hy] = P(mx(101, 116), mx(54, 46));
        b.membro(ox, oy, 4.4, cx, cy, 3.7, BEGE, 0.6);
        b.membro(cx, cy, 3.6, hx, hy, 2.8, BEGE, 0.6);
        const bate = Math.sin(tempo * 0.8) > 0.6 && Math.floor(tempo * 4) % 2 ? 1 : 0;
        b.membro(hx + 1, hy, 2.4, hx + 5, hy + 2 - bate, 2.1, PELES[1]);
        b.linha(hx + 6, hy + 2 - bate, hx + 8, hy + 5 - bate * 2, PELES[1][2], 2);
        b.ret(hx - 1, hy - 3, 2, 6, PRETO[1]);
        b.px(hx, hy - 1, '#6b7277');
      }
    });
  }

  function viatura(t, tempo, rolagem, vazia) {
    const bal = Math.sin(tempo * 2.1) > 0.75 || Math.sin(tempo * 3.3 + 1) > 0.93 ? 1 : 0;
    const x0 = CX;
    const y0 = CY - bal;
    /* sombra no asfalto e reflexo do molhado */
    for (let y = CY - 3; y < CY + 6; y++)
      for (let x = x0 - 6; x < x0 + 208; x++) {
        const d = Math.hypot((x - x0 - 100) / 108, (y - CY - 1) / 6);
        if (d < 1) t.brilho(x, y, '#040506', d < 0.8 ? 0.85 : 0.5);
      }
    const ang = (rolagem / 16) % (Math.PI * 2);
    const aceno = agir(rolagem);
    if (vazia) t.poli([[x0 + 86, y0 - 48], [x0 + 86, y0 - 74], [x0 + 106, y0 - 73], [x0 + 130, y0 - 50]], '#0a0d10');
    else carona(t, x0, y0, tempo, aceno);
    t.colar(lataria, x0 - OX, y0 - OY);
    roda(t, x0 + 38, CY - 16, ang);
    roda(t, x0 + 162, CY - 16, ang);
    /* reflexos da rua correndo nos vidros escuros */
    for (const l of [[[24, 54], [27, 68], [43, 70], [45, 54]], [[52, 52], [52, 71], [80, 72], [80, 51]]])
      t.poli(l.map(([x, y]) => [x0 + x, y0 - y]), (x, y) => {
        const k = (((x + y * 0.7 + rolagem * 0.8) % 74) + 74) % 74;
        return k < 5 ? '#2c353c' : k > 9 && k < 11 ? '#232b31' : 0;
      });
    /* retrovisor */
    t.poli([[x0 + 126, y0 - 57], [x0 + 134, y0 - 58], [x0 + 135, y0 - 51], [x0 + 127, y0 - 50]], PRETO[2]);
    t.linha(x0 + 127, y0 - 57, x0 + 133, y0 - 58, PRETO[4]);
    if (!vazia) braco(t, x0, y0, tempo, aceno);

    /* giroflex vermelho em ronda: alterna devagar, sem piscar forte */
    const f = Math.floor(tempo * 1.6) % 4;
    const gx = x0 + 74;
    const gy = y0 - 87;
    t.ret(gx - 2, gy + 5, 26, 2, PRETO[2]);
    t.ret(gx, gy, 22, 5, '#3a100d');
    t.ret(gx, gy, 22, 1, '#6a2019');
    t.ret(gx + 9, gy, 4, 5, '#4d5458');
    const lado = f === 0 ? 1 : f === 2 ? 13 : -1;
    if (lado >= 0) {
      t.ret(gx + lado, gy + 1, 8, 3, '#b83222');
      t.ret(gx + lado + 2, gy + 2, 4, 1, '#dd8465');
      t.acender(gx + lado + 4, gy + 2, 34, 20, 0.42, [1, 0, 0]);
      t.halo(gx + lado + 4, gy + 2, 12, 7, '#7d2017', 0.6);
      if (!tema.dia) for (let i = 0; i < 90; i++) t.brilho(gx - 26 + ruido(i, 1) * 74, CY + 3 + ruido(i, 2) * 6, '#7a2219', 0.4);
    }
    /* farolete redondo, antena */
    t.elipse(x0 + 65, y0 - 84.5, 3, 3, '#3a4044');
    t.ret(x0 + 65, y0 - 86, 2, 2, '#898c8c');
    t.linha(x0 + 18, y0 - 75, x0 + 12, y0 - 90, '#101214');

    /* facho dos faróis no asfalto */
    if (!tema.dia) for (let x = x0 + 200; x < W; x++) {
      const k = (x - x0 - 200) / (W - x0 - 200);
      const c = y0 - 34 + k * 26;
      const a = 5 + k * 21;
      for (let y = Math.floor(c - a); y < Math.min(253, c + a); y++) {
        const d = Math.abs(y - c) / a;
        const q = (1 - d) * (1 - k * 0.75) * (y > 199 ? 0.5 : 0.2);
        t.brilho(x, y, '#a89f7f', q);
      }
    }
    t.halo(x0 + 193, y0 - 37, 13, 10, '#efe6c2', 0.75);
    t.halo(x0 + 3, y0 - 44, 11, 9, '#8f2219', 0.5);
  }

  /* a farda da dupla fora do carro: gandola e calça bege, colete preto e boina */
  const FARDA = {
    calca: BEGE, bota: PRETO, camisa: BEGE, colete: PRETO, cabelo: ['#0c0908', '#17110d', '#241a14'], cano: 0.34,
    manga: (k, x, y) => (k.ret(x - 2, y - 2, 4, 4, '#9da29c'), k.ret(x - 2, y - 2, 2, 2, '#2f6a45'), k.ret(x, y, 2, 2, '#2f6a45')),
    peito: (k, sx, sy, e) => k.ret(sx + 5 * e, sy + 12 * e, 4, 2, '#8f7430'),
    chapeu: (k, g, h, j, e) => {
      k.poli(g([[-7.6, -3], [-9.4, -6], [-6.4, -10.4], [1, -11], [6.6, -8], [7, -4.4]]), (i, v) => PRETO[v < j - 8 * e ? 4 : 2]);
      k.linha(h - 7 * e, j - 3.4 * e, h + 6.6 * e, j - 4.6 * e, PRETO[1]);
      k.ret(h + 3 * e, j - 7.6 * e, 2, 2, '#b8923a');
    },
  };
  const NO_BAR = 212; /* ponto da rua em que a viatura encosta para o café */

  const cena = {
    nome: 'Patrulha da PMPR',
    detalhe: 'Polícia Militar do Paraná · ronda no bairro',
    relogio: { x: 240, y: 13, cor: '#d9d6ca', sombra: '#05070a', rotulo: '#94907d' },
    foco: [170, 300, 100], /* em pé: de onde a onde a vista passeia e onde para no café */
    evento: { nome: 'Ver o rádio e o aceno', em: 1.4, periodo: L / VEL },
    iniciar() {
      luzes.length = 0;
      fundo = montarCeu();
      morro = montarMorro();
      meio = montarMeio();
      rua = montarRua();
      tema.clarear = true;
      lataria = montarViatura();
      tema.clarear = false;
    },
    desenhar(t, tempo, s) {
      const cafe = s !== undefined;
      const rol = cafe ? NO_BAR : Math.floor(tempo * VEL);
      const passo = Math.floor((cafe ? s : tempo) * 12) / 12;
      t.d.set(fundo.d);
      t.x0 = 0;
      t.y0 = 0;
      t.x1 = W - 1;
      t.y1 = H - 1;
      t.faixa(morro, rol * 0.16);
      t.faixa(meio, rol * 0.5);
      t.faixa(rua, rol);
      const naTela = (x) => ((((x - rol + 200) % L) + L) % L) - 200;
      for (const p of gente) {
        const x = naTela(p.x + (p.v ? p.v * passo : 0));
        if (x > -30 && x < W + 30) pessoa(t, Math.round(x), p.y, p.o, passo);
      }
      const cao = naTela(610 + passo * 6);
      if (cao > -30 && cao < W + 30) caramelo(t, Math.round(cao), 193, passo);
      viatura(t, passo, rol, cafe);
      if (cafe) {
        const dupla = (i) => ({ ...FARDA, pele: PELES[i], s: passo, resp: respira(passo, i), gole: gole(passo, i), fala: falando(passo, i) && Math.floor(passo * 6) % 2 === 0 });
        mesinha(t, 62, 240, passo, 30);
        sombraNoChao(t, 26, 243, 15);
        emPe(t, 26, 243, 1, 0.74, dupla(0));
        sombraNoChao(t, 98, 246, 15);
        emPe(t, 98, 246, -1, 0.75, dupla(1));
      }
      /* ao passar sob o poste, a lataria clareia */
      for (const x of postes) {
        const px = naTela(x + 22);
        if (px > CX - 60 && px < CX + 260) t.acender(px, 176, 64, 74, 0.4, [1, 0.84, 0.55]);
        if (px > -30 && px < W + 30) t.halo(px, 78, 15, 10, '#a88a58', 0.65);
      }
    },
  };
  (window.CENAS = window.CENAS || []).push(cena);
})();
