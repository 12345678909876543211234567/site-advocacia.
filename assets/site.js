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
  var elos = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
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

  // Aviso de ética e privacidade antes de abrir o e-mail
  var aviso = document.getElementById('aviso-contato');
  var seguir = document.getElementById('aviso-seguir');
  var corpo = 'Nome:\nEmpresa:\nTelefone:\n\nMensagem (sem documentos sigilosos neste primeiro contato):\n';
  if (aviso && typeof aviso.showModal === 'function') {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a.js-contato');
      if (!a) return;
      e.preventDefault();
      var href = a.getAttribute('href');
      seguir.setAttribute('href', href + (href.indexOf('?') < 0 ? '?' : '&') + 'body=' + encodeURIComponent(corpo));
      aviso.showModal();
    });
    seguir.addEventListener('click', function () { setTimeout(function () { aviso.close(); }, 50); });
    document.getElementById('aviso-voltar').addEventListener('click', function () { aviso.close(); });
    aviso.addEventListener('click', function (e) { if (e.target === aviso) aviso.close(); });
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
