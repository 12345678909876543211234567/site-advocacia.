(function () {
  var botao = document.querySelector('.menu-botao');
  var nav = document.getElementById('menu');
  function fechar() { nav.classList.remove('aberto'); botao.setAttribute('aria-expanded', 'false'); botao.textContent = 'Menu'; }
  botao.addEventListener('click', function () {
    var aberto = nav.classList.toggle('aberto');
    botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    botao.textContent = aberto ? 'Fechar' : 'Menu';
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
    var corpo = 'Nome:\nEmpresa:\nTelefone:\n\nMensagem (sem documentos sigilosos neste primeiro contato):\n';
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a.js-contato');
      if (!a) return;
      e.preventDefault();
      var href = a.getAttribute('href');
      var mail = href.indexOf('mailto:') === 0 ? href : emPadrao;
      var assunto = decodeURIComponent((mail.split('subject=')[1] || '').split('&')[0]);
      var tema = /^Tema \d+:/.test(assunto) ? assunto : '';
      em.setAttribute('href', mail + (mail.indexOf('?') < 0 ? '?' : '&') + 'body=' + encodeURIComponent(corpo));
      wa.setAttribute('href', waBase + (tema ? '?text=' + encodeURIComponent('Olá. Escrevo a respeito do ' + tema + '.') : ''));
      endereco.textContent = mail.slice(7).split('?')[0];
      linha.textContent = tema; linha.hidden = !tema;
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
