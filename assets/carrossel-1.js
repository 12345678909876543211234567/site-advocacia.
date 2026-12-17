// Giro: serviços e seções do site em carrossel 3D (17/12/2026).
// Textos de interface passam por window.FP_T nas páginas de outros idiomas (lista JS_TEXTOS em i18n/gerar_idiomas.py).
// A rolagem da página gira o anel; também gira por arrasto, setas, teclado e foco.
// Sem JavaScript, com movimento reduzido ou no botão "Ver em lista", fica a grade simples.
(function () {
  var s = document.getElementById('explorar');
  if (!s) return;
  function T(x) { return (window.FP_T && window.FP_T[x]) || x; }
  var palco = s.querySelector('.giro-palco');
  var anel = s.querySelector('.giro-anel');
  var lis = [].slice.call(anel.children);
  var cartoes = lis.map(function (li) { return li.querySelector('.giro-cartao'); });
  var n = lis.length, passo = 360 / n;
  var f = {
    tipo: s.querySelector('.f-tipo'), nome: s.querySelector('.f-nome'),
    texto: s.querySelector('.f-texto'), ir: s.querySelector('.f-ir')
  };
  var bLista = s.querySelector('.g-lista'), bPausa = s.querySelector('.g-pausa');
  var bAnt = s.querySelector('.g-ant'), bProx = s.querySelector('.g-prox');
  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var querLista = false;
  try { querLista = localStorage.getItem('fp-giro') === 'lista'; } catch (e) {}

  var textoAbrir = f.ir ? f.ir.textContent : '';
  var chamada = s.querySelector('.giro-chamada'), textoChamada = chamada ? chamada.textContent : '';
  var embutido = false;
  var ligado = false, W = 0, H = 0, R = 0, amp = 0, base = 0;
  var extra = 0, alvo = null, deriva = 0, frente = -1, raf = 0, antes = 0;
  var emVista = false, pausado = false, pairando = false, quieto = 0, arr = null, moveu = false;

  function medir() {
    var topo = document.querySelector('.topo');
    var fb = document.querySelector('.fita-baixo');
    var t = topo ? topo.getBoundingClientRect().height : 0;
    var b = fb && getComputedStyle(fb).position === 'fixed' ? fb.getBoundingClientRect().height : 0;
    s.style.setProperty('--giro-topo', t + 'px');
    // Em alguns visualizadores (como o app do Claude no celular) a página fica num quadro que cresce com o conteúdo:
    // ali a janela não rola e innerHeight é a página inteira. Nesse caso o palco tem a altura da tela e não depende
    // da rolagem: gira sozinho, pelo arrasto e pelas setas.
    var tela = (window.screen && screen.height) || innerHeight;
    embutido = innerHeight > tela * 1.25;
    s.classList.toggle('giro-fixo', embutido);
    if (chamada) chamada.textContent = embutido ? T('Arraste ou use as setas para escolher') : textoChamada;
    var alto = embutido ? Math.min(tela * 0.8, 760) : Math.max(420, innerHeight - t - b);
    s.style.setProperty('--giro-alto', Math.round(alto) + 'px');
    W = palco.clientWidth; H = palco.clientHeight;
    R = W < 700 ? W * 0.5 : Math.min(W * 0.42, 640);
    amp = Math.min(H * 0.33, 250);
  }

  function progresso() {
    if (embutido) return 0;
    var r = s.getBoundingClientRect();
    var t = parseFloat(s.style.getPropertyValue('--giro-topo')) || 0;
    var curso = s.offsetHeight - H;
    var p = curso > 0 ? (t - r.top) / curso : 0;
    return Math.min(1, Math.max(0, p));
  }

  function total() { return base + extra + deriva; }

  function mostrar(i) {
    var c = cartoes[i];
    f.tipo.textContent = c.querySelector('.c-tipo').textContent;
    f.nome.textContent = c.querySelector('b').textContent;
    f.texto.textContent = c.querySelector('.c-texto').textContent;
    var ac = c.querySelector('.c-acao');
    f.ir.textContent = (ac && ac.textContent) || textoAbrir;
    f.ir.href = c.getAttribute('href');
    f.ir.className = 'f-ir' + (c.classList.contains('js-contato') ? ' js-contato' : '');
  }

  function desenhar() {
    var A = -total(), melhor = -2, mi = 0;
    for (var i = 0; i < n; i++) {
      var th = (i * passo + A) * Math.PI / 180;
      var sn = Math.sin(th), z = Math.cos(th);
      var k = (z + 1) / 2;
      var x = R * sn, y = amp * z, sc = 0.52 + 0.48 * k;
      var li = lis[i];
      li.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) perspective(900px) rotateY(' + (-sn * 24).toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
      li.style.opacity = (0.28 + 0.72 * k).toFixed(3);
      li.style.zIndex = z > 0.3 ? 60 + Math.round(z * 40) : Math.round(k * 40);
      li.style.filter = z < -0.2 ? 'blur(' + ((-z - 0.2) * 1.6).toFixed(2) + 'px)' : '';
      if (z > melhor) { melhor = z; mi = i; }
    }
    if (mi !== frente) {
      if (frente >= 0) { cartoes[frente].classList.remove('na-frente'); cartoes[frente].removeAttribute('aria-current'); }
      frente = mi;
      cartoes[mi].classList.add('na-frente');
      cartoes[mi].setAttribute('aria-current', 'true');
      mostrar(mi);
    }
  }

  function quadro(agora) {
    raf = 0;
    if (!ligado) return;
    var dt = antes ? Math.min(64, agora - antes) : 16;
    antes = agora;
    base = progresso() * (n - 1) * passo;
    if (alvo !== null) {
      extra += (alvo - extra) * Math.min(1, dt / 90);
      if (Math.abs(alvo - extra) < 0.05) { extra = alvo; alvo = null; }
    } else if (!arr && !pausado && !pairando && agora - quieto > 3500) {
      deriva += dt * 0.005; // cerca de 5 graus por segundo, como no vídeo
    }
    desenhar();
    if (emVista) raf = requestAnimationFrame(quadro);
  }
  function acordar() { if (ligado && emVista && !raf) { antes = 0; raf = requestAnimationFrame(quadro); } }
  function mexeu() { quieto = performance.now(); }

  // Leva o cartão i para a frente pelo caminho mais curto.
  function irPara(i) {
    var atual = alvo !== null ? base + alvo + deriva : total();
    var d = ((i * passo - atual) % 360 + 540) % 360 - 180;
    alvo = (alvo !== null ? alvo : extra) + d;
    mexeu(); acordar();
  }
  function encaixar() {
    var T = total();
    alvo = Math.round(T / passo) * passo - base - deriva;
  }

  function ligar() {
    if (ligado) return;
    ligado = true;
    s.classList.add('giro-3d');
    bLista.textContent = T('Ver em lista');
    bPausa.hidden = bAnt.hidden = bProx.hidden = false;
    medir(); frente = -1; base = progresso() * (n - 1) * passo; desenhar();
    acordar();
  }
  function desligar() {
    if (!ligado) return;
    ligado = false;
    s.classList.remove('giro-3d');
    s.classList.remove('giro-fixo');
    if (chamada) chamada.textContent = textoChamada;
    bLista.textContent = T('Ver em giro');
    bPausa.hidden = bAnt.hidden = bProx.hidden = true;
    if (mq.matches) bLista.hidden = true;
    lis.forEach(function (li) { li.removeAttribute('style'); });
    cartoes.forEach(function (c) { c.classList.remove('na-frente'); c.removeAttribute('aria-current'); });
    if (raf) cancelAnimationFrame(raf); raf = 0;
  }
  function decidir() {
    bLista.hidden = mq.matches;
    if (mq.matches || querLista) desligar(); else ligar();
  }

  bLista.addEventListener('click', function () {
    querLista = ligado;
    try { localStorage.setItem('fp-giro', querLista ? 'lista' : 'giro'); } catch (e) {}
    var topo = s.getBoundingClientRect().top + scrollY - (parseFloat(s.style.getPropertyValue('--giro-topo')) || 0);
    decidir();
    window.scrollTo({ top: topo, behavior: 'auto' });
    bLista.focus();
  });
  bPausa.addEventListener('click', function () {
    pausado = !pausado;
    bPausa.textContent = pausado ? T('Girar sozinho') : T('Pausar');
    bPausa.setAttribute('aria-pressed', pausado ? 'true' : 'false');
  });
  bAnt.addEventListener('click', function () { irPara((frente - 1 + n) % n); });
  bProx.addEventListener('click', function () { irPara((frente + 1) % n); });

  s.addEventListener('keydown', function (e) {
    if (!ligado || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); irPara((frente - 1 + n) % n); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); irPara((frente + 1) % n); }
  });
  // Ao chegar a um cartão pelo teclado, ele vem para a frente.
  anel.addEventListener('focusin', function (e) {
    if (!ligado || arr) return;
    var i = cartoes.indexOf(e.target.closest('.giro-cartao'));
    if (i >= 0 && i !== frente) irPara(i);
  });
  // Clique num cartão de trás: só gira. Clique no da frente: abre.
  anel.addEventListener('click', function (e) {
    if (!ligado) return;
    var c = e.target.closest('.giro-cartao');
    if (!c) return;
    var i = cartoes.indexOf(c);
    if (moveu || i !== frente) { e.preventDefault(); e.stopPropagation(); if (!moveu) irPara(i); }
  }, true);

  palco.addEventListener('pointerdown', function (e) {
    if (!ligado || e.button > 0 || e.target.closest('.giro-centro')) return;
    arr = { x: e.clientX, y: e.clientY, e0: extra, id: e.pointerId, h: null };
    moveu = false; alvo = null; mexeu();
  });
  palco.addEventListener('pointermove', function (e) {
    if (!arr || e.pointerId !== arr.id) return;
    var dx = e.clientX - arr.x, dy = e.clientY - arr.y;
    if (arr.h === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      arr.h = Math.abs(dx) > Math.abs(dy);
      if (!arr.h) { arr = null; return; } // gesto vertical: deixa a página rolar
      moveu = true; palco.classList.add('arrastando');
      try { palco.setPointerCapture(e.pointerId); } catch (x) {}
    }
    if (arr.h) { extra = arr.e0 - dx * (W < 700 ? 0.5 : 0.28); mexeu(); acordar(); }
  });
  function soltar(e) {
    if (!arr || (e && e.pointerId !== arr.id)) return;
    var foiArrasto = arr.h;
    arr = null; palco.classList.remove('arrastando');
    if (foiArrasto) { encaixar(); acordar(); setTimeout(function () { moveu = false; }, 0); }
    mexeu();
  }
  palco.addEventListener('pointerup', soltar);
  palco.addEventListener('pointercancel', soltar);
  // O giro sozinho para com o cursor sobre um cartão ou sobre o quadro do centro.
  palco.addEventListener('pointerover', function (e) { if (e.pointerType === 'mouse') pairando = !!e.target.closest('.giro-cartao,.giro-centro'); });
  palco.addEventListener('pointerleave', function () { if (pairando) mexeu(); pairando = false; });
  // Rolagem lateral (trackpad) também gira.
  palco.addEventListener('wheel', function (e) {
    if (!ligado || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); alvo = null; extra += e.deltaX * 0.15; mexeu(); acordar();
    clearTimeout(soltar.t); soltar.t = setTimeout(function () { encaixar(); acordar(); }, 160);
  }, { passive: false });

  window.addEventListener('scroll', function () { if (ligado) { mexeu(); acordar(); } }, { passive: true });
  // No celular, a barra do navegador some e volta ao rolar: só remede se a largura mudar ou a altura mudar muito.
  var ultW = innerWidth, ultH = innerHeight;
  window.addEventListener('resize', function () {
    if (!ligado || (innerWidth === ultW && Math.abs(innerHeight - ultH) < 160)) return;
    ultW = innerWidth; ultH = innerHeight; medir(); desenhar();
  });
  if ('IntersectionObserver' in window) {
    var vista = new IntersectionObserver(function (es) { emVista = es[0].isIntersecting; acordar(); });
    vista.observe(s);
  } else emVista = true;
  if (mq.addEventListener) mq.addEventListener('change', decidir);
  else if (mq.addListener) mq.addListener(decidir);

  decidir();
})();
