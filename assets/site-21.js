// Textos de interface: nas páginas de outros idiomas, window.FP_T traz as traduções
function tr(s, v) { var t = (window.FP_T && window.FP_T[s]) || s; if (v) for (var k in v) t = t.split('{' + k + '}').join(v[k]); return t; }

(function () {
  var botao = document.querySelector('.menu-botao');
  var nav = document.getElementById('menu');
  function fechar() { nav.classList.remove('aberto'); botao.setAttribute('aria-expanded', 'false'); botao.textContent = tr('Menu'); }
  botao.addEventListener('click', function () {
    var aberto = nav.classList.toggle('aberto');
    botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    botao.textContent = aberto ? tr('Fechar') : tr('Menu');
  });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) fechar(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });

  // Marca no menu a seção que está na tela (apenas links para âncoras da própria página)
  var elos = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]:not(.botao)'));
  if (elos.length && 'IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        elos.forEach(function (a) {
          if (a.getAttribute('href') === '#' + en.target.id) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    elos.forEach(function (a) { var s = document.querySelector(a.getAttribute('href')); if (s) obs.observe(s); });
  }

  // Contato: um único botão; a escolha entre WhatsApp e e-mail acontece depois do clique,
  // junto com o aviso de ética e de tratamento de dados
  var dlg = document.getElementById('contato-dialogo');
  if (dlg && typeof dlg.showModal === 'function') {
    var wa = document.getElementById('contato-whatsapp');
    var em = document.getElementById('contato-email');
    var linha = document.getElementById('contato-assunto');
    var endereco = document.getElementById('contato-endereco');
    var waBase = wa.getAttribute('href').split('?')[0];
    var emPadrao = em.getAttribute('href');
    var corpo = tr('Nome') + ':\n' + tr('Empresa') + ':\n' + tr('Telefone') + ':\n\n' + tr('Mensagem (sem documentos sigilosos neste primeiro contato)') + ':\n';
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a.js-contato');
      if (!a) return;
      e.preventDefault();
      var href = a.getAttribute('href');
      var mail = href.indexOf('mailto:') === 0 ? href : emPadrao;
      var assunto = decodeURIComponent((mail.split('subject=')[1] || '').split('&')[0]);
      var tema = /^(Tema \d+|Monitor|Atuação):/.test(assunto) ? assunto : '';
      var rotulo = tema.replace(/^(Tema|Atuação)(?=[ :])/, function (m) { return tr(m); });
      em.setAttribute('href', mail + (mail.indexOf('?') < 0 ? '?' : '&') + 'body=' + encodeURIComponent(corpo));
      wa.setAttribute('href', waBase + (tema ? '?text=' + encodeURIComponent(tr('Olá. Escrevo a respeito do {tema}.', { tema: rotulo })) : ''));
      endereco.textContent = mail.slice(7).split('?')[0];
      linha.textContent = rotulo; linha.hidden = !tema;
      dlg.showModal();
    });
    [wa, em].forEach(function (b) { b.addEventListener('click', function () { setTimeout(function () { dlg.close(); }, 60); }); });
    document.getElementById('contato-fechar').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }

  // Página de temas: abre o tema indicado no endereço (#tema-11)
  function abrirTema() {
    var id = location.hash.slice(1);
    if (!/^tema-\d+$/.test(id)) return;
    var el = document.getElementById(id);
    if (el && el.tagName === 'DETAILS') { el.open = true; el.scrollIntoView(); }
  }
  abrirTema();
  window.addEventListener('hashchange', abrirTema);

  var ano = document.getElementById('ano');
  if (ano) ano.textContent = new Date().getFullYear();
})();

// Monitor tributário: prazos, filtros e acompanhamento (salvo apenas no navegador)
(function () {
  var doc = document;
  function ler(id) { try { return JSON.parse(localStorage.getItem('fp-monitor:' + id)) || {}; } catch (e) { return {}; } }
  function gravar(id, v) { try { localStorage.setItem('fp-monitor:' + id, JSON.stringify(v)); } catch (e) {} }
  function apagar(id) { try { localStorage.removeItem('fp-monitor:' + id); } catch (e) {} }
  function dias(iso) { var p = iso.split('-'), alvo = new Date(+p[0], p[1] - 1, +p[2]), h = new Date(); h.setHours(0, 0, 0, 0); return Math.round((alvo - h) / 864e5); }
  function br(iso) { var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function resumo(est, nProv, nDocs) {
    var p = est.p || {}, d = est.d || {}, feitas = 0, andando = 0, docs = 0, prox = '';
    Object.keys(p).forEach(function (k) {
      if (p[k].s === '2') feitas++; else { if (p[k].s === '1') andando++; if (p[k].d && (!prox || p[k].d < prox)) prox = p[k].d; }
    });
    Object.keys(d).forEach(function (k) { if (d[k]) docs++; });
    var usado = feitas + andando + docs > 0 || !!prox;
    var t = tr('{a} de {b} providências concluídas', { a: feitas, b: nProv });
    if (andando) t += ', ' + tr('{n} em andamento', { n: andando });
    t += ' · ' + tr('{a} de {b} documentos', { a: docs, b: nDocs });
    if (prox) t += ' · ' + tr('próximo prazo interno: {d}', { d: br(prox) });
    return { usado: usado, texto: t };
  }

  [].forEach.call(doc.querySelectorAll('[data-prazo]'), function (el) {
    var d = dias(el.getAttribute('data-prazo'));
    var s = doc.createElement('span');
    s.className = 'restam';
    s.textContent = ' (' + (d > 1 ? tr('faltam {n} dias', { n: d }) : d === 1 ? tr('falta 1 dia') : d === 0 ? tr('vence hoje') : tr('prazo encerrado')) + ')';
    el.appendChild(s);
    if (d < 0) el.classList.add('encerrado');
  });

  [].forEach.call(doc.querySelectorAll('[data-imprimir]'), function (b) { b.addEventListener('click', function () { window.print(); }); });

  var form = doc.getElementById('filtros');
  if (form) {
    var regs = [].slice.call(doc.querySelectorAll('.registro'));
    var contagem = doc.getElementById('contagem'), vazio = doc.getElementById('vazio');
    var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
    var tem = function (lista, v) { return ('|' + lista + '|').indexOf('|' + v + '|') > -1; };
    var aplicar = function () {
      var f = form.elements, n = 0, q = norm(f.q.value.trim());
      regs.forEach(function (r) {
        var d = r.dataset;
        var ok = (!f.area || !f.area.value || d.area === f.area.value) &&
          (!f.orgao.value || d.orgao === f.orgao.value) &&
          (!f.tipo.value || d.tipo === f.tipo.value) &&
          (!f.impacto.value || d.impacto === f.impacto.value) &&
          (!f.tema.value || tem(d.temas, f.tema.value)) &&
          (!f.precedente.value || tem(d.precedentes, f.precedente.value)) &&
          (!q || norm(r.textContent).indexOf(q) > -1);
        r.hidden = !ok;
        if (ok) n++;
      });
      var total = regs.length;
      contagem.textContent = n === total ? (total === 1 ? tr('1 registro') : tr('{n} registros', { n: total })) : tr('{a} de {b} registros', { a: n, b: total });
      vazio.hidden = n > 0;
    };
    form.addEventListener('input', aplicar);
    form.addEventListener('change', aplicar);
    form.addEventListener('reset', function () { setTimeout(aplicar, 0); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    // quadro de filtros: recolhido; "Pesquisar histórico" abre e fecha
    var botaoF = doc.getElementById('filtros-botao'), caixaF = doc.getElementById('filtros-caixa');
    var abrirF = function (abre) {
      if (!botaoF || !caixaF) return;
      caixaF.classList.toggle('aberto', abre);
      botaoF.setAttribute('aria-expanded', abre ? 'true' : 'false');
    };
    if (botaoF) botaoF.addEventListener('click', function () { abrirF(botaoF.getAttribute('aria-expanded') !== 'true'); });
    try {
      var usou = false;
      new URLSearchParams(location.search).forEach(function (v, k) {
        var c = form.elements[k];
        if (c && c.type !== 'checkbox' && v) { c.value = v; if (c.value) usou = true; }
      });
      if (usou) abrirF(true);   // link com filtro já aplicado: mostra o quadro aberto
    } catch (e) {}
    aplicar();

    var painel = doc.getElementById('painel'), linhas = [];
    regs.forEach(function (r) {
      var res = resumo(ler(r.dataset.id), +r.dataset.prov, +r.dataset.docs);
      if (!res.usado) return;
      var titulo = r.querySelector('h3 a');
      var a = doc.createElement('a'), b = doc.createElement('b'), s = doc.createElement('span');
      a.href = titulo.getAttribute('href') + '#acompanhamento';
      b.textContent = titulo.textContent;
      s.textContent = res.texto;
      a.appendChild(b); a.appendChild(s);
      linhas.push(a);
      var pr = r.querySelector('.progresso');
      pr.textContent = res.texto.split(' · ')[0];
      pr.hidden = false;
    });
    if (painel && linhas.length) { painel.textContent = ''; linhas.forEach(function (a) { painel.appendChild(a); }); }
  }

  var acomp = doc.getElementById('acompanhamento');
  if (acomp && acomp.dataset.id) {
    var id = acomp.dataset.id, est = ler(id);
    est.p = est.p || {}; est.d = est.d || {};
    var provs = [].slice.call(acomp.querySelectorAll('[data-prov]'));
    var docs = [].slice.call(acomp.querySelectorAll('[data-doc]'));
    var situacao = doc.getElementById('situacao');
    var mostrar = function () {
      var res = resumo(est, provs.length, docs.length);
      situacao.textContent = res.usado ? res.texto + '.' : '';
    };
    provs.forEach(function (li) {
      var i = li.dataset.prov, sel = li.querySelector('select'), dt = li.querySelector('input');
      var e0 = est.p[i] || {};
      sel.value = e0.s || '0'; dt.value = e0.d || ''; li.dataset.estado = sel.value;
      var salvar = function () {
        if (sel.value === '0' && !dt.value) delete est.p[i]; else est.p[i] = { s: sel.value, d: dt.value };
        li.dataset.estado = sel.value;
        gravar(id, est); mostrar();
      };
      sel.addEventListener('change', salvar);
      dt.addEventListener('change', salvar);
    });
    docs.forEach(function (c) {
      var i = c.dataset.doc;
      c.checked = !!est.d[i];
      c.addEventListener('change', function () { if (c.checked) est.d[i] = 1; else delete est.d[i]; gravar(id, est); mostrar(); });
    });
    doc.getElementById('limpar-acomp').addEventListener('click', function () {
      est = { p: {}, d: {} };
      apagar(id);
      provs.forEach(function (li) { li.querySelector('select').value = '0'; li.querySelector('input').value = ''; li.dataset.estado = '0'; });
      docs.forEach(function (c) { c.checked = false; });
      mostrar();
    });
    mostrar();
  }
})();

// Submenu "Atuação" (frentes e áreas): abre e fecha por clique; fecha com Esc, clique fora ou ao escolher uma área
(function () {
  var subs = Array.prototype.slice.call(document.querySelectorAll('.sub'));
  if (!subs.length) return;
  function fechar(s) { s.classList.remove('aberto'); s.querySelector('.sub-botao').setAttribute('aria-expanded', 'false'); }
  subs.forEach(function (s) {
    var b = s.querySelector('.sub-botao');
    b.addEventListener('click', function () { var a = s.classList.toggle('aberto'); b.setAttribute('aria-expanded', a ? 'true' : 'false'); });
    s.querySelector('.sub-painel').addEventListener('click', function (e) { if (e.target.closest('a')) fechar(s); });
  });
  document.addEventListener('click', function (e) { subs.forEach(function (s) { if (!s.contains(e.target)) fechar(s); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') subs.forEach(fechar); });
})();

// Tradução automática (Google Tradutor): aviso antes de abrir; na página traduzida, nota e volta ao original
(function () {
  var nav = document.querySelector('.idiomas');
  if (!nav) return;
  var ORIGEM = 'https://fernandopintoadv.com.br';
  var T = {
    en: { n: 'English', t: 'Automatic translation', p: 'This page will be translated by artificial intelligence (Google Translate) and may contain errors of interpretation. The Portuguese text is the reference version.', s: 'Continue', c: 'Cancel', nota: 'Automatic translation by artificial intelligence. It may contain errors of interpretation; the Portuguese text is the reference version.' },
    ru: { n: 'Русский', t: 'Автоматический перевод', p: 'Эта страница будет переведена искусственным интеллектом (Google Переводчик) и может содержать ошибки толкования. Исходной версией является текст на португальском языке.', s: 'Продолжить', c: 'Отмена', nota: 'Автоматический перевод выполнен искусственным интеллектом. Возможны ошибки толкования; исходной версией является текст на португальском языке.' },
    es: { n: 'Español', t: 'Traducción automática', p: 'Esta página será traducida por inteligencia artificial (Traductor de Google) y puede contener errores de interpretación. El texto en portugués es la versión de referencia.', s: 'Continuar', c: 'Cancelar', nota: 'Traducción automática realizada por inteligencia artificial. Puede contener errores de interpretación; el texto en portugués es la versión de referencia.' },
    fr: { n: 'Français', t: 'Traduction automatique', p: 'Cette page sera traduite par intelligence artificielle (Google Traduction) et peut contenir des erreurs d’interprétation. Le texte en portugais est la version de référence.', s: 'Continuer', c: 'Annuler', nota: 'Traduction automatique réalisée par intelligence artificielle. Elle peut contenir des erreurs d’interprétation ; le texte en portugais est la version de référence.' }
  };
  var PT = 'Tradução automática feita por inteligência artificial (Google Tradutor). Pode conter erros de interpretação; o texto em português é a versão de referência. Ao continuar, a página é aberta no serviço de tradução do Google.';
  var pagina = ORIGEM + location.pathname.replace(/\/index\.html$/, '/');
  function destino(l) { return 'https://translate.google.com/translate?sl=pt&tl=' + l + '&u=' + encodeURIComponent(pagina); }
  var elos = Array.prototype.slice.call(nav.querySelectorAll('a[data-auto]'));
  elos.forEach(function (a) { a.href = destino(a.getAttribute('data-idioma')); });

  // página já traduzida (servida por *.translate.goog): nota no início do conteúdo e link para o original
  if (/\.translate\.goog$/.test(location.hostname)) {
    var atual = (location.search.match(/[?&]_x_tr_tl=([A-Za-z-]+)/) || [])[1] || '';
    var pt = nav.querySelector('.idioma-pt');
    if (pt) { pt.href = pagina; pt.removeAttribute('aria-current'); }
    elos.forEach(function (a) { if (a.getAttribute('data-idioma') === atual) a.setAttribute('aria-current', 'true'); });
    // "Atuação", sozinha, sai mal na tradução automática ("Performance"): rótulo fixo por idioma
    var R = { en: 'Practice areas', ru: 'Области практики', es: 'Áreas de práctica', fr: 'Domaines d’activité' }[atual];
    if (R) {
      var alvos = Array.prototype.slice.call(document.querySelectorAll('.sub-botao, #atuacao > .contido > h2, .abertura .botao-linha'));
      if (document.querySelector('.sub[data-atual]')) alvos = alvos.concat(Array.prototype.slice.call(document.querySelectorAll('.interna h1')));
      alvos.forEach(function (e) { e.setAttribute('translate', 'no'); e.classList.add('notranslate'); e.textContent = R; });
    }
    var main = document.getElementById('conteudo');
    if (main) {
      var nota = document.createElement('p');
      nota.className = 'aviso-traducao'; nota.setAttribute('translate', 'no');
      nota.textContent = T[atual] ? T[atual].nota : PT;
      main.insertBefore(nota, main.firstChild);
    }
  }

  var dlg = document.createElement('dialog');
  if (typeof dlg.showModal !== 'function') return;
  dlg.className = 'aviso'; dlg.id = 'traducao-dialogo';
  dlg.setAttribute('translate', 'no'); dlg.setAttribute('aria-labelledby', 'traducao-titulo');
  dlg.innerHTML = '<h2 id="traducao-titulo"></h2><p class="assunto" id="traducao-texto"></p><p class="apoio" id="traducao-pt" lang="pt-BR"></p>' +
    '<div class="escolhas"><a class="botao" id="traducao-seguir" href="#" rel="nofollow"></a><button class="botao-linha" type="button" id="traducao-cancelar"></button></div>';
  document.body.appendChild(dlg);
  var seguir = dlg.querySelector('#traducao-seguir'), cancelar = dlg.querySelector('#traducao-cancelar');
  nav.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-auto]');
    var l = a && a.getAttribute('data-idioma'), t = l && T[l];
    if (!t) return;
    e.preventDefault();
    dlg.lang = l;
    dlg.querySelector('#traducao-titulo').textContent = t.t;
    dlg.querySelector('#traducao-texto').textContent = t.p;
    dlg.querySelector('#traducao-pt').textContent = PT;
    seguir.textContent = t.s + ' (' + t.n + ')'; seguir.href = destino(l);
    cancelar.textContent = t.c;
    dlg.showModal();
  });
  cancelar.addEventListener('click', function () { dlg.close(); });
  seguir.addEventListener('click', function () { setTimeout(function () { dlg.close(); }, 60); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
})();

// Palavra de fundo das seções e dos painéis (decorativa): copia o título, sem mudar o HTML
(function () {
  var d = document;
  function eco(pai, texto) {
    if (!texto) return;
    var e = d.createElement('span');
    e.className = 'eco'; e.setAttribute('aria-hidden', 'true'); e.textContent = texto;
    pai.insertBefore(e, pai.firstChild);
  }
  [].forEach.call(d.querySelectorAll('.secao'), function (s) {
    if (/^eixo-/.test(s.id)) return;
    var h = s.querySelector('.contido > h2');
    if (h) eco(s, h.textContent.trim());
  });
  [].forEach.call(d.querySelectorAll('.frentes .frente'), function (f) {
    var h = f.querySelector('h3'); if (!h) return;
    var t = (h.firstChild && h.firstChild.nodeType === 3 ? h.firstChild.textContent : h.textContent).trim();
    var m = t.match(/B2[BG]/);
    eco(f, m ? m[0] : t);
  });
  // A palavra de fundo aparece sempre inteira: se não couber na largura da seção, a letra diminui até caber
  // (pedido do titular em 30/11/2026: no celular as palavras maiores ficavam cortadas na borda da tela).
  var ecos = d.querySelectorAll('.eco'), larguraVista = 0, espera;
  function caber() {
    larguraVista = window.innerWidth;
    [].forEach.call(ecos, function (e) {
      e.style.fontSize = '';
      var cabe = e.clientWidth, tudo = e.scrollWidth;
      if (cabe > 0 && tudo > cabe + 1) {
        var fs = parseFloat(window.getComputedStyle(e).fontSize);
        e.style.fontSize = Math.max(16, Math.floor(fs * cabe / tudo * 0.985 * 10) / 10) + 'px';
      }
    });
  }
  if (ecos.length) {
    caber();
    if (d.fonts && d.fonts.ready && d.fonts.ready.then) d.fonts.ready.then(caber);
    window.addEventListener('load', caber);
    window.addEventListener('resize', function () {
      if (window.innerWidth === larguraVista) return;   // no celular, a barra do navegador muda só a altura
      clearTimeout(espera); espera = setTimeout(caber, 150);
    });
  }
})();

// Aparição dos elementos ao abrir e ao rolar a página. A classe "anima" vem do <head>; sem ela, nada se esconde.
(function () {
  var d = document, raiz = d.documentElement;
  if (!/\banima\b/.test(raiz.className)) return;
  window.FP_REV = true;
  var semMovimento = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!('IntersectionObserver' in window) || semMovimento) { raiz.className = raiz.className.replace(/\s*\banima\b/, ''); return; }
  var alvos = d.querySelectorAll('.abertura h1,.abertura .resumo,.abertura .acoes,.interna .contido>*,.frente-faixa .contido>*,.secao>.contido>h2,.secao>.contido>div>*:not(.principios):not(.frentes):not(.temas):not(.registros):not(.filtros-caixa),.principios>*,.frente,.tema,.registro,.bloco,.ficha,.alerta-caixa,.eco');
  var obs = new IntersectionObserver(function (entradas) {
    var i = 0;
    entradas.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target;
      el.style.transitionDelay = Math.min(i++ * 80, 480) + 'ms';
      el.classList.add('visto');
      obs.unobserve(el);
      setTimeout(function () { el.classList.add('pronto'); el.style.transitionDelay = ''; }, 2400);
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
  [].forEach.call(alvos, function (el) { obs.observe(el); });
})();

// Faixas de novidades. A de cima (preta) traz os registros mais recentes do Monitor, em linha contínua, na última linha
// do cabeçalho (fica presa ao alto da tela com o menu). A de baixo (prateada; em teste desde 03/12/2026, a pedido do
// titular) fica presa ao pé da tela e anda no sentido contrário: traz os temas desses registros, e cada tema abre o
// Monitor já filtrado. As duas leem a página do Monitor do próprio idioma (ou a própria página, se for ela); sem isso,
// fica o texto fixo do HTML na de cima, e a de baixo não aparece. Entre uma página e outra, as faixas continuam: montam
// na hora com o que ficou guardado na sessão, retomam do ponto em que estariam e mantêm a pausa, que vale para as duas.
(function () {
  var fita = document.getElementById('fita'), trilho = document.getElementById('fita-trilho');
  if (!fita || !trilho) return;
  var rotulo = fita.querySelector('.fita-rotulo'), pausa = document.getElementById('fita-pausa');
  var origem = rotulo ? rotulo.href.split('#')[0].split('?')[0] : '';
  var CHAVE = 'fp-fita:' + origem, CHAVE_T = 'fp-fita-temas:' + origem, montada = false, baixo = null;
  var lenta = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function ler(k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { if (v === null) window.sessionStorage.removeItem(k); else window.sessionStorage.setItem(k, v); } catch (e) {} }
  // Relógio comum às duas faixas (continuidade entre páginas): "t0" é o instante em que começaram a andar nesta sessão,
  // descontadas as pausas pelo botão; em cada página elas retomam do ponto em que estariam. "parada" guarda o instante
  // da pausa pelo botão.
  var t0 = parseFloat(ler('fp-fita-t0')), paradaEm = parseFloat(ler('fp-fita-parada')), faixas = [];
  (function () {
    var n = Date.now();
    if (!(t0 > 0) || t0 > n) { t0 = n; guardar('fp-fita-t0', String(t0)); }
    if (!(paradaEm >= t0) || paradaEm > n) paradaEm = 0;
  })();
  function marcar() {
    faixas.forEach(function (f) {
      if (paradaEm) f.el.classList.add('parada'); else f.el.classList.remove('parada');
      if (!f.pausa) return;
      f.pausa.setAttribute('aria-pressed', paradaEm ? 'true' : 'false');
      f.pausa.setAttribute('aria-label', paradaEm ? tr('Continuar a faixa de novidades') : tr('Pausar a faixa de novidades'));
    });
  }
  function alternar() {
    var n = Date.now();
    if (paradaEm) {   // continuar: o tempo em que ficaram paradas não conta
      t0 += n - paradaEm; paradaEm = 0;
      guardar('fp-fita-t0', String(t0)); guardar('fp-fita-parada', null);
    } else {
      paradaEm = n; guardar('fp-fita-parada', String(n));
    }
    marcar();
  }
  // Velocidade constante e suave, qualquer que seja o número de itens ("pxs", em px por segundo). Refeita quando a
  // largura da tela muda, porque a letra e os espaços mudam no celular.
  function ritmo(f) {
    var w = f.lista.getBoundingClientRect().width;
    if (!w) return;
    var dur = Math.max(40, Math.round(w / f.pxs));
    if (dur === f.dur) return;
    f.dur = dur;
    f.corre.style.animationDuration = dur + 's';
    f.corre.style.animationDelay = '-' + ((((paradaEm || Date.now()) - t0) / 1000) % dur).toFixed(2) + 's';
  }
  // Põe uma lista de links para andar dentro de "tri" (o trilho da faixa "el"); "botao" é o botão de pausa dela.
  function correr(el, tri, lista, pxs, botao) {
    var corre = document.createElement('div');
    corre.className = 'fita-corre';
    corre.appendChild(lista);
    tri.textContent = '';
    tri.appendChild(corre);
    // lista mais curta do que o trilho (poucos itens em tela larga): repete os itens até cobrir, para não abrir vazio
    var base = [].slice.call(lista.children), voltas = 0;
    while (base.length && voltas < 8 && lista.getBoundingClientRect().width < tri.getBoundingClientRect().width) {
      base.forEach(function (a) { var c = a.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; lista.appendChild(c); });
      voltas++;
    }
    var copia = lista.cloneNode(true);
    copia.setAttribute('aria-hidden', 'true');
    [].forEach.call(copia.querySelectorAll('a'), function (a) { a.tabIndex = -1; });
    corre.appendChild(copia);
    var f = { el: el, corre: corre, lista: lista, pxs: pxs, pausa: botao, dur: 0 };
    ritmo(f);
    el.classList.add('pronta');
    // A faixa para com cursor de verdade em cima e com foco vindo do teclado. O toque do dedo e o clique no botão
    // não contam: com ":hover" e ":focus-within" no CSS, um toque no celular deixava a faixa parada de vez.
    el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') el.classList.add('cursor'); });
    el.addEventListener('pointerleave', function () { el.classList.remove('cursor'); });
    el.addEventListener('focusin', function (e) {
      var teclado = false;
      try { teclado = e.target.matches(':focus-visible'); } catch (x) {}
      if (teclado) el.classList.add('foco'); else el.classList.remove('foco');
    });
    el.addEventListener('focusout', function () { el.classList.remove('foco'); });
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) { el.classList.remove('cursor'); el.classList.remove('foco'); }
    });
    faixas.push(f);
    if (botao) { botao.hidden = false; botao.addEventListener('click', alternar); }
    marcar();
  }
  var espera = 0;
  window.addEventListener('resize', function () {
    clearTimeout(espera);
    espera = setTimeout(function () { faixas.forEach(ritmo); }, 200);
  });
  // registros de uma página do Monitor: [{h: endereço do informe, d: dia e mês do ato, t: título}]
  function colher(doc, base) {
    var itens = [];
    [].slice.call(doc.querySelectorAll('.registros .registro')).slice(0, 10).forEach(function (r) {
      var a = r.querySelector('h3 a'), t = r.querySelector('.quando time'), h;
      if (!a) return;
      try { h = new URL(a.getAttribute('href'), base).href; } catch (e) { return; }
      itens.push({ h: h, d: t ? t.textContent.slice(0, 5) : '', t: a.textContent });
    });
    return itens;
  }
  // temas desses mesmos registros, sem repetir, do mais recente para o mais antigo:
  // [{v: valor do filtro "tema" do Monitor (sempre em português), n: nome do tema no idioma da página}]
  function colherTemas(doc) {
    var nomes = {}, vistos = {}, temas = [];
    [].forEach.call(doc.querySelectorAll('select[name="tema"] option'), function (o) { if (o.value) nomes[o.value] = o.textContent; });
    [].slice.call(doc.querySelectorAll('.registros .registro')).slice(0, 10).forEach(function (r) {
      (r.getAttribute('data-temas') || '').split('|').forEach(function (v) {
        if (!v || vistos[v] || !nomes[v]) return;
        vistos[v] = true;
        temas.push({ v: v, n: nomes[v] });
      });
    });
    return temas.slice(0, 24);
  }
  // faixa de cima: cerca de 47 px por segundo (a letra cresceu de 15 para 16 px, e o ritmo de leitura ficou o mesmo);
  // cerca de 32 quando o aparelho pede "movimento reduzido" (a faixa anda também nesse caso, a pedido do titular, com a
  // pausa à vista).
  function montar(itens) {
    if (montada || !itens || !itens.length) return;
    var lista = document.createElement('div');
    lista.className = 'fita-lista';
    itens.forEach(function (it) {
      if (!it || !/^https?:\/\//.test(it.h || '')) return;
      var el = document.createElement('a'), s = document.createElement('span'), d = document.createElement('time');
      el.href = it.h;
      d.textContent = it.d || '';
      s.textContent = it.t || '';
      el.title = it.t || '';
      el.appendChild(d); el.appendChild(s);
      lista.appendChild(el);
    });
    if (!lista.children.length) return;
    montada = true;
    correr(fita, trilho, lista, lenta ? 32 : 47, pausa);
  }
  // faixa de baixo: criada aqui e posta no fim da página (o CSS a prende ao pé da tela); um pouco mais devagar do que
  // a de cima (38 px por segundo; 26 com "movimento reduzido"), no sentido contrário (o sentido está no CSS).
  function montarTemas(temas) {
    if (baixo || !temas || !temas.length || !origem || !document.body) return;
    var lista = document.createElement('div');
    lista.className = 'fita-lista';
    temas.forEach(function (t) {
      if (!t || !t.v || !t.n) return;
      var el = document.createElement('a'), s = document.createElement('span');
      el.href = origem + '?tema=' + encodeURIComponent(t.v) + '#historico';
      s.textContent = t.n;
      el.appendChild(s);
      lista.appendChild(el);
    });
    if (!lista.children.length) return;
    baixo = document.createElement('nav');
    var dentro = document.createElement('div'), rot = document.createElement('a'), tri = document.createElement('div'), bot = document.createElement('button');
    baixo.className = 'fita fita-baixo';
    baixo.id = 'fita-baixo';
    baixo.setAttribute('aria-label', tr('Temas'));
    dentro.className = 'fita-dentro';
    rot.className = 'fita-rotulo';
    rot.href = origem + '#historico';
    rot.textContent = tr('Temas');
    tri.className = 'fita-trilho';
    bot.type = 'button';
    bot.className = 'fita-pausa';
    bot.setAttribute('aria-pressed', 'false');
    dentro.appendChild(rot); dentro.appendChild(tri); dentro.appendChild(bot);
    baixo.appendChild(dentro);
    document.body.appendChild(baixo);
    document.documentElement.classList.add('fita2');
    correr(baixo, tri, lista, lenta ? 26 : 38, bot);
  }
  if (document.querySelector('.registros .registro')) {   // a própria página do Monitor
    var daqui = colher(document, location.href), temasDaqui = colherTemas(document);
    guardar(CHAVE, JSON.stringify(daqui));
    guardar(CHAVE_T, JSON.stringify(temasDaqui));
    montar(daqui);
    montarTemas(temasDaqui);
    return;
  }
  var guardados = null, temasGuardados = null;
  try { guardados = JSON.parse(ler(CHAVE) || 'null'); } catch (e) {}
  try { temasGuardados = JSON.parse(ler(CHAVE_T) || 'null'); } catch (e) {}
  if (guardados && guardados.length) montar(guardados);   // já visto nesta sessão: aparece na hora
  if (temasGuardados && temasGuardados.length) montarTemas(temasGuardados);
  if (!origem || !window.fetch || !window.DOMParser) return;
  fetch(origem).then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (h) {
      var doc = new DOMParser().parseFromString(h, 'text/html');
      var itens = colher(doc, origem), temas = colherTemas(doc);
      if (itens.length) guardar(CHAVE, JSON.stringify(itens));   // vale para a página seguinte
      if (temas.length) guardar(CHAVE_T, JSON.stringify(temas));
      montar(itens);
      montarTemas(temas);
    })
    .catch(function () {});
})();

// Valores: "Abrir todos" / "Fechar todos"; na impressão, tudo aberto
(function () {
  var d = document;
  var valores = [].slice.call(d.querySelectorAll('.valor'));
  var botao = d.querySelector('.abrir-todos');
  if (botao && valores.length) {
    function rotulo() {
      var todos = valores.every(function (v) { return v.open; });
      botao.textContent = todos ? tr('Fechar todos') : tr('Abrir todos');
      botao.setAttribute('aria-expanded', todos ? 'true' : 'false');
    }
    botao.hidden = false;
    botao.addEventListener('click', function () {
      var abrir = !valores.every(function (v) { return v.open; });
      valores.forEach(function (v) { v.open = abrir; });
      rotulo();
    });
    valores.forEach(function (v) { v.addEventListener('toggle', rotulo); });
    rotulo();
  }
  var fechados = [];
  window.addEventListener('beforeprint', function () {
    fechados = [].filter.call(d.querySelectorAll('.dobra,.valor'), function (x) { return !x.open; });
    fechados.forEach(function (x) { x.removeAttribute('name'); x.open = true; });
  });
  window.addEventListener('afterprint', function () {
    fechados.forEach(function (x) { x.open = false; if (x.classList.contains('dobra')) x.setAttribute('name', 'sobre'); });
  });
})();
