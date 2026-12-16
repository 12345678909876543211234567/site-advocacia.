/* Simulador da reforma tributária (simulador.html).
   O cálculo é feito aqui, no navegador: nada é enviado nem guardado. Os textos ficam no HTML (e são traduzidos com ele);
   este arquivo só lê os campos, calcula e escreve números.
   Fórmula (2027 e 2028): CBS = valor × alíquota padrão × (1 − redução); IBS = valor × (estadual + municipal) × (1 − redução);
   créditos = aquisições × alíquotas padrão; CBS e IBS apurados em separado (LC nº 214/2025, arts. 12, 47, 126, 344 e 347). */
(function () {
  'use strict';
  var d = document, form = d.getElementById('sim');
  if (!form) return;
  var lang = d.documentElement.lang || 'pt-BR';
  var pontoDecimal = /^en/i.test(lang);   // inglês: ponto decimal; demais idiomas do site: vírgula
  function el(id) { return d.getElementById(id); }
  var aceite = el('sim-aceite'), dados = el('sim-dados'), res = el('sim-resultado'), erro = el('sim-erro');
  var par = { cbs: el('sim-cbs'), e: el('sim-ibs-e'), m: el('sim-ibs-m') };

  function numero(n, casas) {
    try { return new Intl.NumberFormat(lang, { maximumFractionDigits: casas }).format(n); }
    catch (x) { return String(n); }
  }
  function moeda(n) {
    try { return new Intl.NumberFormat(lang, { style: 'currency', currency: 'BRL' }).format(n); }
    catch (x) { return 'R$ ' + n.toFixed(2); }
  }
  function pct(n) {
    try { return new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 4 }).format(n / 100); }
    catch (x) { return n + '%'; }
  }
  function centavos(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  /* Lê um número digitado com vírgula ou ponto decimal ("1.234,56", "1,234.56", "1234.5"). */
  function ler(txt) {
    var s = String(txt == null ? '' : txt).replace(/[^\d.,]/g, '');
    if (!s) return NaN;
    var iv = s.lastIndexOf(','), ip = s.lastIndexOf('.'), dec = '';
    if (iv > -1 && ip > -1) dec = iv > ip ? ',' : '.';
    else if (iv > -1) dec = (pontoDecimal && /^\d{1,3}(,\d{3})+$/.test(s)) ? '' : ',';
    else if (ip > -1) dec = (!pontoDecimal && /^\d{1,3}(\.\d{3})+$/.test(s)) ? '' : '.';
    if (dec === ',') s = s.replace(/\./g, '').replace(',', '.');
    else if (dec === '.') s = s.replace(/,/g, '');
    else s = s.replace(/[.,]/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }

  function padroes() {
    Object.keys(par).forEach(function (k) {
      par[k].value = numero(parseFloat(par[k].getAttribute('data-padrao')), 4);
    });
  }
  function escrever(id, txt) { el(id).textContent = txt; }
  function mostrar(sel, sim) {
    [].forEach.call(res.querySelectorAll(sel), function (n) { n.hidden = !sim; });
  }

  function calcular() {
    var valor = ler(el('sim-valor').value), aq = ler(el('sim-aquis').value);
    var red = (parseFloat(el('sim-trat').value) || 0) / 100;
    var a = { cbs: ler(par.cbs.value), e: ler(par.e.value), m: ler(par.m.value) };
    var valido = valor > 0 && [a.cbs, a.e, a.m].every(function (x) { return x >= 0 && x <= 100; });
    erro.hidden = valido;
    if (!valido) { res.hidden = true; return; }
    if (!(aq > 0)) aq = 0;
    var f = 1 - red;
    var t = { cbs: a.cbs * f, e: a.e * f, m: a.m * f };
    var deb = { cbs: centavos(valor * t.cbs / 100), ibs: centavos(valor * (t.e + t.m) / 100) };
    var cre = { cbs: centavos(aq * a.cbs / 100), ibs: centavos(aq * (a.e + a.m) / 100) };
    var rec = { cbs: Math.max(0, centavos(deb.cbs - cre.cbs)), ibs: Math.max(0, centavos(deb.ibs - cre.ibs)) };
    var sal = { cbs: Math.max(0, centavos(cre.cbs - deb.cbs)), ibs: Math.max(0, centavos(cre.ibs - deb.ibs)) };

    escrever('sim-o-valor', moeda(valor));
    escrever('sim-o-cbs-aliq', pct(t.cbs));
    escrever('sim-o-ibs-aliq', pct(t.e) + ' + ' + pct(t.m));
    escrever('sim-o-tot-aliq', pct(t.cbs + t.e + t.m));
    ['cbs', 'ibs'].forEach(function (k) {
      escrever('sim-o-' + k + '-deb', moeda(deb[k]));
      escrever('sim-o-' + k + '-cre', moeda(cre[k]));
      escrever('sim-o-' + k + '-rec', moeda(rec[k]));
      escrever('sim-o-' + k + '-sal', moeda(sal[k]));
    });
    escrever('sim-o-tot-deb', moeda(centavos(deb.cbs + deb.ibs)));
    escrever('sim-o-tot-cre', moeda(centavos(cre.cbs + cre.ibs)));
    escrever('sim-o-tot-rec', moeda(centavos(rec.cbs + rec.ibs)));
    escrever('sim-o-tot-sal', moeda(centavos(sal.cbs + sal.ibs)));
    escrever('sim-o-total', moeda(centavos(valor + deb.cbs + deb.ibs)));
    mostrar('[data-so="credito"]', aq > 0);
    mostrar('[data-so="saldo"]', sal.cbs + sal.ibs > 0);
    res.hidden = false;
    var titulo = el('sim-titulo');
    try { titulo.focus({ preventScroll: true }); } catch (x) { titulo.focus(); }
    if (res.scrollIntoView) res.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function ciencia() {
    dados.disabled = !aceite.checked;
    if (!aceite.checked) { res.hidden = true; erro.hidden = true; }
  }

  padroes();
  aceite.checked = false;          // a ciência é dada a cada visita; nada fica guardado
  ciencia();
  aceite.addEventListener('change', ciencia);
  el('sim-restaurar').addEventListener('click', padroes);
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (aceite.checked) calcular();
  });
})();
