/* Liga as cenas à página: cronômetro, troca de cena e tela cheia. */
(function () {
  const { W, H, Tela, relogio, preparar, pintar, ponto, andar, emRetrato, janela, enquadrar, alturaDoRelogio } = window.PX;
  const cenas = window.CENAS;
  const el = (id) => document.getElementById(id);
  const tela = el('tela');
  const g = tela.getContext('2d');
  const buf = new Tela(W, H);
  const base = document.createElement('canvas');
  const gb = base.getContext('2d');
  let alvo = buf;
  let img;

  /* exemplos do que aparece sob o relógio */
  const ESTUDOS = [
    ['Com baterias', { materia: 'DIREITO PENAL COMUM', baterias: '2 BATERIAS · 16 CERTAS · 4 ERRADAS' }],
    ['Sem bateria', { materia: 'DIREITO PENAL COMUM', baterias: 'TEORIA + QUESTÕES' }],
    ['Nomes compridos', { materia: 'DIREITO CONSTITUCIONAL E DIREITOS HUMANOS', baterias: '12 BATERIAS · 184 CERTAS · 41 ERRADAS · 7 EM BRANCO' }],
  ];
  let estudo = 0;
  let atual = 0;
  let pausado = false;
  let acumulado = 2537; /* 00:42:17, só de exemplo */
  let desde = performance.now();
  let p;
  let ultimo = -1;
  const prontas = new Set();
  let dia = false;
  try {
    dia = localStorage.getItem('cenas-pixel-tema') === 'dia';
  } catch {}

  const agora = () => performance.now() / 1000;
  const estudado = () => acumulado + (pausado ? 0 : (performance.now() - desde) / 1000);

  /* Amplia em múltiplo inteiro e só então reduz: todo ponto fica do mesmo tamanho. */
  function medir() {
    const { w, h } = emRetrato(innerWidth, innerHeight) || { w: W, h: H };
    alvo = w === W && h === H ? buf : new Tela(w, h);
    img = new ImageData(new Uint8ClampedArray(alvo.d.buffer), w, h);
    base.width = w;
    base.height = h;
    const escala = Math.min(innerWidth / w, innerHeight / h);
    const n = Math.max(1, Math.min(10, Math.ceil(escala * devicePixelRatio)));
    tela.width = w * n;
    tela.height = h * n;
    tela.style.width = w * escala + 'px';
    tela.style.height = h * escala + 'px';
    g.imageSmoothingEnabled = false;
    ultimo = -1;
  }

  /* Só a cena à vista é montada; as outras se refazem quando forem abertas. */
  function montar() {
    if (prontas.has(atual)) return;
    preparar(cenas[atual], dia);
    prontas.add(atual);
  }

  /** Troca noite e dia sem mexer no cronômetro nem no ponto da animação. */
  function vestir(d) {
    if (d !== dia) prontas.clear();
    dia = d;
    montar();
    document.body.classList.toggle('dia', dia);
    el('dia').setAttribute('aria-pressed', String(dia));
    el('noite').setAttribute('aria-pressed', String(!dia));
    ultimo = -1;
    try {
      localStorage.setItem('cenas-pixel-tema', dia ? 'dia' : 'noite');
    } catch {}
  }

  function trocar(i) {
    atual = (i + cenas.length) % cenas.length;
    montar();
    p = ponto(agora(), pausado);
    ultimo = -1;
    [...el('cenas').children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === atual)));
    el('evento').textContent = cenas[atual].evento.nome;
    tela.setAttribute('aria-label', cenas[atual].detalhe);
    try {
      history.replaceState(null, '', '#' + (atual + 1));
    } catch {}
  }

  function pausar() {
    if (pausado) desde = performance.now();
    else acumulado = estudado();
    pausado = !pausado;
    el('pausa').textContent = pausado ? 'Continuar' : 'Pausar';
  }

  function verEvento() {
    const { em, periodo } = cenas[atual].evento;
    if (pausado) pausar();
    p.t += ((em - (p.t % periodo)) + periodo) % periodo;
  }

  function cheia() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }

  function quadro() {
    const q = Math.floor(agora() * 30);
    if (q !== ultimo) {
      ultimo = q;
      const c = cenas[atual];
      andar(p, agora(), pausado);
      pintar(buf, c, p.t, p);
      const op = { ...c.relogio, pausado, t: p.t + p.s };
      if (alvo !== buf) {
        enquadrar(alvo, buf, janela(c, p, alvo.w));
        op.x = Math.round(alvo.w / 2);
        op.y = alturaDoRelogio(alvo);
      }
      relogio(alvo, estudado(), ESTUDOS[estudo][1], op);
      gb.putImageData(img, 0, 0);
      g.drawImage(base, 0, 0, tela.width, tela.height);
    }
    requestAnimationFrame(quadro);
  }

  let espera;
  function acordar() {
    document.body.classList.remove('quieto');
    clearTimeout(espera);
    espera = setTimeout(() => document.body.classList.add('quieto'), 3500);
  }

  cenas.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = c.nome;
    b.onclick = () => trocar(i);
    el('cenas').append(b);
  });
  el('dia').onclick = () => vestir(true);
  el('noite').onclick = () => vestir(false);
  el('pausa').onclick = pausar;
  el('evento').onclick = verEvento;
  el('estudo').onclick = () => {
    estudo = (estudo + 1) % ESTUDOS.length;
    el('estudo').textContent = 'Exemplo: ' + ESTUDOS[estudo][0];
    ultimo = -1;
  };
  el('cheia').onclick = cheia;
  document.addEventListener('fullscreenchange', () => {
    el('cheia').textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia';
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') trocar(atual + 1);
    else if (e.key === 'ArrowLeft') trocar(atual - 1);
    else if (e.key.toLowerCase() === 'f') cheia();
    else if (e.key.toLowerCase() === 't') vestir(!dia);
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') e.preventDefault(), pausar();
    acordar();
  });
  /* clique de mouse não prende o foco: a barra de espaço segue pausando */
  for (const id of ['barra', 'tema']) el(id).addEventListener('click', (e) => e.detail > 0 && document.activeElement?.blur());
  addEventListener('pointermove', acordar);
  addEventListener('pointerdown', acordar);
  addEventListener('resize', medir);

  medir();
  trocar((parseInt(location.hash.slice(1), 10) || 1) - 1);
  vestir(dia);
  acordar();
  quadro();
})();
