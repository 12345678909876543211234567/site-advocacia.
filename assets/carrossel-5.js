// Giro: serviços e seções do site em carrossel 3D, em volta das iniciais FP em bloco 3D (versão 3, 17/12/2026).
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
  // Bloco 3D com as iniciais FP: camadas do monograma empilhadas em profundidade.
  var bloco = s.querySelector('.giro-fp'), camadas = [];
  var FP = 'M0 0H72L84 12H12V57L0 45ZM24 24H84V60H36V81L24 69V48H72V36H24Z';
  var TRILHAS = 'M3 4H58M3 8.5H40L43 5.5H66M4 12V40M8.5 12V22L5.5 25V50' +
    'M28 28.5H79V52H52M30 32.5H62M79 52H40V76M31.5 56V72M44 56H70';
  var VIAS = [[58, 4], [66, 5.5], [4, 40], [5.5, 50], [62, 32.5], [52, 52], [40, 76], [31.5, 72], [70, 56], [79, 40]]
    .map(function (v) { return '<circle cx="' + v[0] + '" cy="' + v[1] + '" r="1.5"/>'; }).join('');
  if (bloco) {
    var NC = 6, html = '';
    for (var c = 0; c < NC; c++) {
      var k = c / (NC - 1), lado = c === 0 ? 'tras' : c === NC - 1 ? 'frente' : 'meio';
      var extraFace = '';
      if (lado !== 'meio') {
        // rabiscos de circuito nas faces da marca, como trilhas de uma placa
        extraFace = (lado === 'frente' ? '<defs><clipPath id="fp-recorte"><path d="' + FP + '"/></clipPath>' +
          // degradê nas cores do site: água, lavanda e areia
          '<linearGradient id="fp-degrade" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#d9e5ec"/><stop offset=".33" stop-color="#e3e3e1"/>' +
          '<stop offset=".66" stop-color="#ecdfc2"/><stop offset="1" stop-color="#d6e2ea"/>' +
          '</linearGradient>' +
          // contorno fino em dourado que passa ao azul e ao violeta, girando devagar: a mudança tecnológica em movimento
          '<linearGradient id="fp-linha" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#b8924f"/><stop offset=".3" stop-color="#a7afb7"/><stop offset=".55" stop-color="#7fb2cf"/>' +
          '<stop offset=".8" stop-color="#d4bb82"/><stop offset="1" stop-color="#b8924f"/>' +
          '<animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="9s" repeatCount="indefinite"/>' +
          '</linearGradient></defs>' : '') +
          '<g class="fp-circ" clip-path="url(#fp-recorte)"><path d="' + TRILHAS + '"/>' + VIAS + '</g>' +
          '<path class="fp-luz" pathLength="100" d="' + FP + '"/>';
      }
      html += '<svg class="fp-c fp-' + lado + '" viewBox="0 0 84 81" style="--z:' + (k - 0.5).toFixed(3) + '"><path d="' + FP + '"/>' + extraFace + '</svg>';
    }
    // Opção 3 mesclada (17/12/2026): cristais entrelaçados entre a face da frente e a de trás,
    // dois cristais cruzados em diagonal em cada ponto dos traços das letras, como estalactites que se encontram.
    var PC = [], px, py;
    for (px = 6; px <= 64; px += 7.25) PC.push([px, 6, 'h']);
    for (py = 18; py <= 46; py += 7) PC.push([6, py, 'v']);
    for (px = 30; px <= 78; px += 8) PC.push([px, 30, 'h']);
    PC.push([78, 42, 'v']);
    for (px = 30; px <= 78; px += 8) PC.push([px, 54, 'h']);
    for (py = 64; py <= 74; py += 7) PC.push([30, py, 'v']);
    PC.forEach(function (p, i) {
      for (var sn = -1; sn <= 1; sn += 2) {
        var ang = sn * (26 + (i % 3) * 6), giro = p[2] === 'h'
          ? 'rotateY(90deg) rotateZ(' + ang + 'deg) rotateX(' + (sn * 18) + 'deg)'
          : 'rotateX(90deg) rotateZ(' + ang + 'deg) rotateY(' + (sn * 18) + 'deg)';
        html += '<i class="fp-cr ' + p[2] + '" style="left:' + (p[0] / 84 * 100).toFixed(2) + '%;top:' + (p[1] / 81 * 100).toFixed(2) +
          '%;transform:translate(-50%,-50%) ' + giro + '"></i>';
      }
    });
    bloco.innerHTML = html;
  }
  // Fios que saem da máquina FP e se ligam a cada quadro temático.
  // Cada fio nasce num ponto da marca em 3D (face da frente, fundo ou laterais) e acompanha o giro do bloco.
  var NS = 'http://www.w3.org/2000/svg', fios = null, fiosFrente = null, fio = [], angFP = 0;
  var PONTOS = [[0, 0], [72, 0], [84, 12], [12, 12], [12, 57], [0, 45], [24, 24], [84, 24], [84, 60],
    [36, 60], [36, 81], [24, 69], [24, 48], [72, 48], [72, 36], [24, 36], [42, 0]];
  var FUNDOS = [0.5, -0.5, 0, -0.25, 0.25];
  if (bloco) {
    fios = document.createElementNS(NS, 'svg');
    fios.setAttribute('class', 'giro-fios');
    fios.setAttribute('aria-hidden', 'true');
    fiosFrente = document.createElementNS(NS, 'svg');
    fiosFrente.setAttribute('class', 'giro-fios giro-fios-frente');
    fiosFrente.setAttribute('aria-hidden', 'true');
    for (var q = 0; q < n; q++) {
      var g = document.createElementNS(NS, 'g');
      var base1 = document.createElementNS(NS, 'path'); base1.setAttribute('class', 'fio');
      var pul = document.createElementNS(NS, 'path'); pul.setAttribute('class', 'pulso');
      pul.style.animationDelay = (-q * 0.37).toFixed(2) + 's';
      var no = document.createElementNS(NS, 'circle'); no.setAttribute('class', 'no'); no.setAttribute('r', '2');
      var con = document.createElementNS(NS, 'rect'); con.setAttribute('class', 'con'); con.setAttribute('width', '4'); con.setAttribute('height', '4');
      g.appendChild(base1); g.appendChild(pul); g.appendChild(no); g.appendChild(con);
      fios.appendChild(g);
      var pt = PONTOS[q % PONTOS.length];
      fio.push({ g: g, b: base1, p: pul, no: no, con: con, px: pt[0], py: pt[1], pz: FUNDOS[q % FUNDOS.length], na: fios });
    }
    palco.insertBefore(fios, palco.firstChild);
    palco.insertBefore(fiosFrente, palco.querySelector('.giro-anel'));
  }
  var giroFP = 0;
  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  // A escolha "Ver em lista" vale só para esta visita (antes ficava guardada para sempre e podia deixar o giro parado).
  var querLista = false;
  try { localStorage.removeItem('fp-giro'); querLista = sessionStorage.getItem('fp-giro') === 'lista'; } catch (e) {}
  // No celular (iPhone e outros), a seção fica limpa: o símbolo FP gira sozinho no topo, leve, e os quadros
  // correm de lado com o dedo, sem o anel 3D nem os fios (20/12/2026).
  var tel = window.matchMedia ? matchMedia('(max-width: 700px)') : { matches: false };

  var textoAbrir = f.ir ? f.ir.textContent : '';
  var chamada = s.querySelector('.giro-chamada'), textoChamada = chamada ? chamada.textContent : '';
  var embutido = false;
  var ligado = false, W = 0, H = 0, R = 0, amp = 0, oy = 0, base = 0, bS = 0, fpY = 0;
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
    amp = Math.min(H * 0.18, 150);
    oy = -H * 0.06; // o anel e o bloco ficam um pouco acima do meio, para caber o texto embaixo
    var bl = s.querySelector('.giro-bloco');
    bS = bl ? bl.clientWidth : 0;
    fpY = bl ? bl.offsetTop + bl.offsetHeight / 2 : 0; // centro do símbolo FP (no celular ele fica mais alto)
    if (fios) { fios.setAttribute('viewBox', '0 0 ' + W + ' ' + H); fiosFrente.setAttribute('viewBox', '0 0 ' + W + ' ' + H); }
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

  function desenharBloco() {
    if (!bloco) return;
    var a = total() * 1.6 + giroFP;
    angFP = a;
    var r = a * Math.PI / 180, cf = Math.abs(Math.cos(r)), sl = Math.abs(Math.sin(r));
    bloco.style.transform = 'rotateX(-14deg) rotateY(' + a.toFixed(2) + 'deg)';
    // faces em degradê com contorno colorido; laterais num lavanda claro que clareia ao virar
    bloco.style.setProperty('--luz-lado', Math.round(86 + 11 * sl));
  }
  function ligarFio(i, x, y, k, zc) {
    var o = fio[i];
    var cx = W / 2, cy = fpY || H * 0.44, ex = W / 2 + x, ey = H / 2 + y;
    // ponto da marca em 3D, girado como o bloco (rotateX(-14deg) rotateY(a)) e com a perspectiva de 900px
    var bH = bS * 81 / 84, px = (o.px - 42) / 84 * bS, py = (o.py - 40.5) / 81 * bH, pz = o.pz * bS * 0.26;
    var a = angFP * Math.PI / 180, b = -14 * Math.PI / 180;
    var x1 = px * Math.cos(a) + pz * Math.sin(a), z1 = -px * Math.sin(a) + pz * Math.cos(a);
    var y2 = py * Math.cos(b) - z1 * Math.sin(b), z2 = py * Math.sin(b) + z1 * Math.cos(b);
    var pe = 900 / (900 - z2), sx = cx + x1 * pe, sy = cy + y2 * pe;
    // fio que sai de um ponto voltado para a frente passa por cima do bloco; o que sai do fundo, por trás
    var camada = z2 > 0 && zc > -0.1 ? fiosFrente : fios;
    if (o.na !== camada) { camada.appendChild(o.g); o.na = camada; }
    // trilha em curva: sai na horizontal da máquina e chega ao quadro na vertical
    var c1x = sx + (ex - sx) * 0.55, c2y = ey + (sy - ey) * 0.55;
    var dd = 'M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + 'C' + c1x.toFixed(1) + ' ' + sy.toFixed(1) + ' ' +
      ex.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
    o.b.setAttribute('d', dd); o.p.setAttribute('d', dd);
    o.no.setAttribute('cx', sx.toFixed(1)); o.no.setAttribute('cy', sy.toFixed(1));
    o.con.setAttribute('x', (ex - 2).toFixed(1)); o.con.setAttribute('y', (ey - 2).toFixed(1));
    o.g.style.opacity = (0.18 + 0.62 * k).toFixed(3);
  }
  function desenhar() {
    desenharBloco();
    var A = -total(), melhor = -2, mi = 0;
    for (var i = 0; i < n; i++) {
      var th = (i * passo + A) * Math.PI / 180;
      var sn = Math.sin(th), z = Math.cos(th);
      var k = (z + 1) / 2;
      var x = R * sn, y = oy + amp * z, sc = 0.52 + 0.48 * k;
      var li = lis[i];
      li.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) perspective(900px) rotateY(' + (-sn * 24).toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
      li.style.opacity = (0.28 + 0.72 * k).toFixed(3);
      li.style.zIndex = z > 0.3 ? 60 + Math.round(z * 40) : Math.round(k * 40);
      li.style.filter = z < -0.2 ? 'blur(' + ((-z - 0.2) * 1.6).toFixed(2) + 'px)' : '';
      if (fios) ligarFio(i, x, y, k, z);
      if (z > melhor) { melhor = z; mi = i; }
    }
    if (fios && mi !== frente) {
      if (frente >= 0) fio[frente].g.classList.remove('fio-frente');
      fio[mi].g.classList.add('fio-frente');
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
    if (!pausado) giroFP += dt * 0.018; // o bloco FP gira sempre devagar, além de acompanhar o anel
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
    if (bloco) bloco.removeAttribute('style');
    cartoes.forEach(function (c) { c.classList.remove('na-frente'); c.removeAttribute('aria-current'); });
    if (raf) cancelAnimationFrame(raf); raf = 0;
  }
  function decidir() {
    bLista.hidden = mq.matches;
    var limpo = tel.matches;
    s.classList.toggle('giro-limpo', limpo);
    if (limpo) bLista.hidden = true;
    if (mq.matches || querLista || limpo) desligar(); else ligar();
  }

  bLista.addEventListener('click', function () {
    querLista = ligado;
    try { sessionStorage.setItem('fp-giro', querLista ? 'lista' : 'giro'); } catch (e) {}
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
    if (!ligado || e.button > 0 || e.target.closest('.giro-pe')) return;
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
  // O giro sozinho para com o cursor sobre um cartão ou sobre os controles.
  palco.addEventListener('pointerover', function (e) { if (e.pointerType === 'mouse') pairando = !!e.target.closest('.giro-cartao,.giro-pe'); });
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
  [mq, tel].forEach(function (m) {
    if (m.addEventListener) m.addEventListener('change', decidir);
    else if (m.addListener) m.addListener(decidir);
  });

  decidir();
})();
