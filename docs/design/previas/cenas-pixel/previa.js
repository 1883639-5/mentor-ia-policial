/* Liga as cenas à página: cronômetro, troca de cena e tela cheia. */
(function () {
  const { W, H, Tela, relogio, preparar, pintar } = window.PX;
  const cenas = window.CENAS;
  const el = (id) => document.getElementById(id);
  const tela = el('tela');
  const g = tela.getContext('2d');
  const buf = new Tela(W, H);
  const base = document.createElement('canvas');
  base.width = W;
  base.height = H;
  const gb = base.getContext('2d');
  const img = new ImageData(new Uint8ClampedArray(buf.d.buffer), W, H);

  let atual = 0;
  let pausado = false;
  let acumulado = 2537; /* 00:42:17, só de exemplo */
  let desde = performance.now();
  let salto = 0;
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
    const escala = Math.min(innerWidth / W, innerHeight / H);
    const n = Math.max(1, Math.min(10, Math.ceil(escala * devicePixelRatio)));
    tela.width = W * n;
    tela.height = H * n;
    tela.style.width = W * escala + 'px';
    tela.style.height = H * escala + 'px';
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
    salto = -agora();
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
    const t = agora() + salto;
    salto += ((em - (t % periodo)) + periodo) % periodo;
  }

  function cheia() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }

  function quadro() {
    const t = agora() + salto;
    const q = Math.floor(t * 30);
    if (q !== ultimo) {
      ultimo = q;
      const c = cenas[atual];
      pintar(buf, c, q / 30);
      relogio(buf, estudado(), 'DIREITO PENAL · TEORIA', { ...c.relogio, pausado, t });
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
