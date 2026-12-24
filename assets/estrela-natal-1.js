/* Estrela de Natal — Fernando Pinto Advogados (24/12/2026)
   Uma estrela dourada cruza a tela uma vez por visita, deixa um rastro de poeira de ouro
   e mostra "Feliz Natal" por alguns segundos. Não bloqueia cliques (pointer-events:none),
   passa por cima do conteúdo sem mexer no layout (fitas do radar e robô intactos).
   Some sozinha depois de 06/01/2027 (Dia de Reis). Com "reduzir movimento": só a mensagem, sem voo.
   window.FP_ESTRELA() repete a passagem (usado na prévia). */
(function(){
  'use strict';
  var FIM = new Date(2027, 0, 7, 0, 0, 0);           // a partir de 07/01/2027 não aparece mais
  var CHAVE = 'fp-estrela-natal-2026';
  var TXT = {
    pt: ['Feliz Natal', 'e um 2027 de boas realizações'],
    en: ['Merry Christmas', 'and a 2027 of great achievements'],
    es: ['Feliz Navidad', 'y un 2027 de buenas realizaciones'],
    fr: ['Joyeux Noël', 'et une année 2027 riche en réalisations'],
    ru: ['С Рождеством', 'и успешного 2027 года']
  };
  var lang = (document.documentElement.lang || 'pt').slice(0, 2).toLowerCase();
  var t = TXT[lang] || TXT.pt;
  var reduzir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var css = ''
    + '.fp-estrela-tela{position:fixed;inset:0;z-index:70;pointer-events:none;width:100%;height:100%}'
    + '.fp-estrela-msg{position:fixed;z-index:71;left:50%;top:clamp(96px,22vh,200px);transform:translate(-50%,8px);'
    + 'pointer-events:none;text-align:center;opacity:0;transition:opacity 1.1s ease,transform 1.1s ease;'
    + 'padding:14px 26px 12px;background:rgba(255,255,255,.82);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);'
    + 'border:1px solid rgba(176,138,60,.45);box-shadow:0 10px 40px rgba(120,90,30,.12);max-width:calc(100vw - 32px)}'
    + '.fp-estrela-msg.vis{opacity:1;transform:translate(-50%,0)}'
    + '.fp-estrela-msg b{display:block;font-family:Jost,system-ui,sans-serif;font-weight:300;'
    + 'font-size:clamp(28px,5vw,42px);line-height:1.05;letter-spacing:.02em;'
    + 'background:linear-gradient(100deg,#9a7427 0%,#d9b866 45%,#a88232 70%,#caa651 100%);'
    + '-webkit-background-clip:text;background-clip:text;color:transparent}'
    + '.fp-estrela-msg small{display:block;margin-top:6px;font-family:Jost,system-ui,sans-serif;font-size:11px;'
    + 'letter-spacing:.32em;text-transform:uppercase;color:#a07a2c;white-space:nowrap}'
    + '@media (max-width:420px){.fp-estrela-msg small{letter-spacing:.18em;font-size:10px;white-space:normal}}'
    + '@media print{.fp-estrela-tela,.fp-estrela-msg{display:none!important}}';

  function estilo(){
    if (document.getElementById('fp-estrela-css')) return;
    var s = document.createElement('style'); s.id = 'fp-estrela-css'; s.textContent = css;
    document.head.appendChild(s);
  }

  function quadroGrande(){ return screen.height && window.innerHeight > screen.height * 1.25; }

  function mensagem(ms){
    var m = document.createElement('div');
    if (quadroGrande()) { m.style.position = 'absolute'; m.style.top = ((window.scrollY || 0) + Math.min(screen.height, 900) * 0.2) + 'px'; }
    m.className = 'fp-estrela-msg'; m.setAttribute('role', 'status'); m.setAttribute('aria-live', 'polite');
    var b = document.createElement('b'); b.textContent = t[0];
    var sm = document.createElement('small'); sm.textContent = t[1];
    m.appendChild(b); m.appendChild(sm);
    document.body.appendChild(m);
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ m.classList.add('vis'); }); });
    setTimeout(function(){ m.classList.remove('vis'); setTimeout(function(){ m.remove(); }, 1300); }, ms);
  }

  // estrela de 4 pontas longas + 4 curtas, como a do cartão de Natal
  function desenhaEstrela(c, x, y, r, giro, brilho){
    c.save(); c.translate(x, y); c.rotate(giro);
    var g = c.createRadialGradient(0, 0, 0, 0, 0, r * 2.4);
    g.addColorStop(0, 'rgba(255,236,180,' + (0.55 * brilho) + ')');
    g.addColorStop(0.35, 'rgba(230,196,110,' + (0.22 * brilho) + ')');
    g.addColorStop(1, 'rgba(230,196,110,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 2.4, 0, Math.PI * 2); c.fill();
    // raios finos longos
    c.strokeStyle = 'rgba(176,138,60,' + (0.75 * brilho) + ')'; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(-r * 2.1, 0); c.lineTo(r * 2.1, 0); c.moveTo(0, -r * 2.1); c.lineTo(0, r * 2.1); c.stroke();
    c.strokeStyle = 'rgba(176,138,60,' + (0.45 * brilho) + ')';
    c.beginPath(); var d = r * 1.1;
    c.moveTo(-d, -d); c.lineTo(d, d); c.moveTo(d, -d); c.lineTo(-d, d); c.stroke();
    // corpo dourado
    var ouro = c.createLinearGradient(-r, -r, r, r);
    ouro.addColorStop(0, '#e6c97c'); ouro.addColorStop(0.5, '#b8903e'); ouro.addColorStop(1, '#d8b764');
    c.fillStyle = ouro; c.beginPath();
    var p = [[0, -r], [r * .16, -r * .16], [r * .55, -r * .55], [r * .2, 0], [r, 0], [r * .2, r * .07], [r * .55, r * .55], [r * .07, r * .2],
             [0, r], [-r * .07, r * .2], [-r * .55, r * .55], [-r * .2, r * .07], [-r, 0], [-r * .2, 0], [-r * .55, -r * .55], [-r * .16, -r * .16]];
    c.moveTo(p[0][0], p[0][1]); for (var i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,250,232,' + brilho + ')'; c.beginPath(); c.arc(0, 0, r * .09, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function voo(){
    var tela = document.createElement('canvas');
    tela.className = 'fp-estrela-tela'; tela.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tela);
    var c = tela.getContext('2d'); if (!c) { tela.remove(); return; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W, H;
    function medir(){
      W = window.innerWidth; H = window.innerHeight;
      // quadro que cresce com a página (ex.: prévia no app do iPhone): usa só a altura de uma tela, a partir do topo visível
      if (quadroGrande()) { H = Math.min(H, screen.height || 800); tela.style.position = 'absolute'; tela.style.top = (window.scrollY || 0) + 'px'; tela.style.height = H + 'px'; tela.style.bottom = 'auto'; }
      tela.width = W * dpr; tela.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    medir(); window.addEventListener('resize', medir);

    var cel = W < 700;
    var DUR = cel ? 5200 : 6200;
    // arco suave do canto superior esquerdo para a direita, passando pela parte de cima da tela
    var P0 = {x: -0.08 * W, y: (cel ? 0.40 : 0.48) * H},
        P1 = {x: 0.50 * W, y: (cel ? 0.02 : -0.06) * H},
        P2 = {x: 1.08 * W, y: (cel ? 0.30 : 0.34) * H};
    var R = cel ? 13 : 17, poeira = [], t0 = null, msgFeita = false;
    function ponto(u){ var a = 1 - u; return {x: a*a*P0.x + 2*a*u*P1.x + u*u*P2.x, y: a*a*P0.y + 2*a*u*P1.y + u*u*P2.y}; }
    function suave(u){ return u < .5 ? 2*u*u : 1 - Math.pow(-2*u + 2, 2) / 2; }
    var antes = null;

    function quadro(agora){
      if (t0 === null) t0 = agora;
      var dt = agora - t0, u = Math.min(dt / DUR, 1), e = suave(u);
      c.clearRect(0, 0, W, H);
      var s = ponto(e);
      if (u < 1) {
        // poeira de ouro: mais grãos onde a estrela anda mais depressa
        var n = cel ? 3 : 4;
        for (var k = 0; k < n; k++) {
          var q = antes ? {x: antes.x + (s.x - antes.x) * k / n, y: antes.y + (s.y - antes.y) * k / n} : s;
          poeira.push({x: q.x + (Math.random() - .5) * 6, y: q.y + (Math.random() - .5) * 6,
            vx: (Math.random() - .5) * .25, vy: Math.random() * .35 + .05,
            r: Math.random() * 1.6 + .5, v: 1, f: 900 + Math.random() * 900, n: agora});
        }
      }
      antes = s;
      for (var i = poeira.length - 1; i >= 0; i--) {
        var g = poeira[i], idade = agora - g.n;
        if (idade > g.f) { poeira.splice(i, 1); continue; }
        g.x += g.vx; g.y += g.vy;
        var al = (1 - idade / g.f) * .85;
        c.fillStyle = 'rgba(' + (idade % 3 < 1.5 ? '184,144,62' : '222,192,112') + ',' + al.toFixed(3) + ')';
        c.beginPath(); c.arc(g.x, g.y, g.r, 0, Math.PI * 2); c.fill();
      }
      if (u < 1) {
        var cintila = .82 + .18 * Math.sin(dt / 90);
        desenhaEstrela(c, s.x, s.y, R * (0.9 + 0.12 * Math.sin(dt / 140)), dt / 2400, cintila);
      }
      if (!msgFeita && u > .42) { msgFeita = true; mensagem(4200); }
      if (u < 1 || poeira.length) requestAnimationFrame(quadro);
      else { window.removeEventListener('resize', medir); tela.remove(); }
    }
    requestAnimationFrame(quadro);
  }

  function passar(){
    estilo();
    if (reduzir) mensagem(4500); else voo();
  }
  window.FP_ESTRELA = passar;

  function iniciar(){
    if (window.FP_ESTRELA_PREVIA) return;           // a prévia chama FP_ESTRELA() por conta própria
    if (new Date() >= FIM) return;
    try { if (sessionStorage.getItem(CHAVE)) return; sessionStorage.setItem(CHAVE, '1'); } catch (e) {}
    setTimeout(passar, 1400);                       // depois da abertura da página
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
