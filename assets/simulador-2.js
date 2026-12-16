/* Simulador da reforma tributária (simulador.html).
   Tudo é feito aqui, no navegador: nada é enviado nem guardado por este site. Os textos ficam no HTML (e são traduzidos
   com ele); este arquivo lê os campos, calcula, escreve números e monta a mensagem de e-mail e a minuta da procuração.
   Fórmula (2027 e 2028): CBS = valor × alíquota padrão × (1 − redução); IBS = valor × (estadual + municipal) × (1 − redução);
   créditos = aquisições × alíquotas padrão; CBS e IBS apurados em separado (LC nº 214/2025, arts. 12, 47, 126, 344 e 347).
   A estimativa do período repete os valores do mês. */
(function () {
  'use strict';
  var d = document, form = d.getElementById('sim');
  if (!form) return;
  var lang = d.documentElement.lang || 'pt-BR';
  var pontoDecimal = /^en/i.test(lang);   // inglês: ponto decimal; demais idiomas do site: vírgula
  var menosMov = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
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
  function texto(n) { return n ? n.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function rotulo(id) { return texto(d.querySelector('label[for="' + id + '"]')); }
  function valorDe(id) {
    var n = el(id);
    if (!n) return '';
    if (n.tagName === 'SELECT') { var o = n.options[n.selectedIndex]; return o && o.value !== '' ? texto(o) : ''; }
    return String(n.value || '').replace(/\s+/g, ' ').trim();
  }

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
  function escrever(id, txt) { var n = el(id); if (n) n.textContent = txt; }
  function mostrar(sel, sim) {
    [].forEach.call(res.querySelectorAll(sel), function (n) { n.hidden = !sim; });
  }

  /* ---------- cálculo ---------- */
  function calcular() {
    var valor = ler(el('sim-valor').value), aq = ler(el('sim-aquis').value);
    var red = (parseFloat(el('sim-trat').value) || 0) / 100;
    var meses = parseInt(el('sim-meses').value, 10) || 1;
    var a = { cbs: ler(par.cbs.value), e: ler(par.e.value), m: ler(par.m.value) };
    var valido = valor > 0 && [a.cbs, a.e, a.m].every(function (x) { return x >= 0 && x <= 100; });
    erro.hidden = valido;
    if (!valido) { res.hidden = true; return false; }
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
    // período: os valores do mês repetidos
    var periodo = valorDe('sim-meses');
    escrever('sim-o-meses-1', periodo);
    escrever('sim-o-meses-2', periodo);
    escrever('sim-o-per-rec', moeda(centavos((rec.cbs + rec.ibs) * meses)));
    escrever('sim-o-per-sal', moeda(centavos((sal.cbs + sal.ibs) * meses)));
    mostrar('[data-so="credito"]', aq > 0);
    mostrar('[data-so="saldo"]', sal.cbs + sal.ibs > 0);
    mostrar('[data-so="periodo"]', meses > 1);
    mostrar('[data-so="periodo-saldo"]', meses > 1 && sal.cbs + sal.ibs > 0);
    // dados informados, para o relatório impresso
    var rel = el('sim-rel-dados');
    if (rel) {
      rel.textContent = '';
      ['sim-valor', 'sim-trat', 'sim-aquis', 'sim-meses', 'sim-munic', 'sim-ncm'].forEach(function (id) {
        var v = valorDe(id);
        if (!v) return;
        var linha = d.createElement('div'), dt = d.createElement('dt'), dd = d.createElement('dd');
        dt.textContent = rotulo(id) + ':'; dd.textContent = v;
        linha.appendChild(dt); linha.appendChild(dd); rel.appendChild(linha);
      });
      try { escrever('sim-rel-data', new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(new Date())); }
      catch (x) { escrever('sim-rel-data', new Date().toLocaleDateString()); }
    }
    return true;
  }
  function mostrarResultado() {
    res.hidden = false;
    var titulo = el('sim-titulo');
    try { titulo.focus({ preventScroll: true }); } catch (x) { titulo.focus(); }
    if (res.scrollIntoView) res.scrollIntoView({ block: 'nearest', behavior: menosMov ? 'auto' : 'smooth' });
  }

  /* ---------- números públicos: giram e param em dados com fonte, entre o envio e o resultado ---------- */
  var numeros = el('sim-numeros'), visor = el('sim-numero'), legenda = el('sim-numero-legenda');
  var GIRO = 1500, PAUSA = 2300;
  var cancelarNumeros = function () {};
  function numerosPublicos(depois) {
    cancelarNumeros();
    var itens = numeros ? [].slice.call(numeros.querySelectorAll('#sim-numeros-lista li')) : [];
    if (menosMov || !itens.length) { depois(); return; }
    var i = 0, giro = null, pausa = null, acabou = false;
    function parar() { acabou = true; clearInterval(giro); clearTimeout(pausa); numeros.hidden = true; }
    function encerrar() { if (acabou) return; parar(); depois(); }
    function passo() {
      if (acabou) return;
      if (i >= itens.length) { encerrar(); return; }
      var alvo = texto(itens[i].querySelector('b')), leg = texto(itens[i].querySelector('span'));
      var total = alvo.replace(/\D/g, '').length, t0 = Date.now();
      legenda.textContent = '';
      giro = setInterval(function () {
        var dt = Date.now() - t0;
        if (dt >= GIRO) {
          clearInterval(giro);
          visor.textContent = alvo; legenda.textContent = leg; i++;
          pausa = setTimeout(passo, PAUSA);
          return;
        }
        var pos = 0, fixos = Math.floor(total * dt / GIRO);   // os algarismos param da esquerda para a direita
        visor.textContent = alvo.replace(/\d/g, function (c) { pos++; return pos <= fixos ? c : String(Math.floor(Math.random() * 10)); });
      }, 60);
    }
    cancelarNumeros = function () { if (!acabou) parar(); };
    el('sim-numeros-pular').onclick = encerrar;
    res.hidden = true;
    numeros.hidden = false;
    if (numeros.scrollIntoView) numeros.scrollIntoView({ block: 'center', behavior: 'smooth' });
    passo();
  }

  /* ---------- consulta formal: mensagem de e-mail montada no navegador ---------- */
  var cf = el('sim-consulta'), cfDados = el('sim-cf-dados'), cfErro = el('sim-cf-erro');
  var CAMPOS_CF = ['sim-cf-razao', 'sim-cf-cnpj', 'sim-cf-nome', 'sim-cf-cargo', 'sim-cf-email', 'sim-cf-fone', 'sim-cf-regime', 'sim-cf-ativ', 'sim-cf-pedido'];
  function mensagemCF() {
    var linhas = [texto(el('sim-cf-abertura')), ''];
    CAMPOS_CF.forEach(function (id) { var v = valorDe(id); if (v) linhas.push(rotulo(id) + ': ' + v); });
    if (el('sim-cf-incluir').checked && !res.hidden) {
      linhas.push('', texto(el('sim-titulo')) + ':');
      [].forEach.call(el('sim-rel-dados').children, function (n) { linhas.push(texto(n.querySelector('dt')) + ' ' + texto(n.querySelector('dd'))); });
      [].forEach.call(res.querySelectorAll('.sim-linha > div, .sim-cartao dl > div'), function (n) {
        if (n.hidden) return;
        var cartao = n.closest('.sim-cartao'), pre = cartao ? texto(cartao.querySelector('h4')) + ' / ' : '';
        linhas.push(pre + texto(n.querySelector('dt')) + ': ' + texto(n.querySelector('dd')));
      });
    }
    return linhas.join('\n');
  }
  if (cf) {
    cf.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!aceite.checked) return;
      var ok = valorDe('sim-cf-razao') && valorDe('sim-cf-nome') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valorDe('sim-cf-email'));
      cfErro.hidden = !!ok;
      if (!ok) return;
      var msg = mensagemCF(), para = texto(el('sim-cf-endereco'));
      el('sim-cf-previa').value = msg;
      el('sim-cf-previa-bloco').hidden = false;
      el('sim-cf-copiar').hidden = !(navigator.clipboard && navigator.clipboard.writeText);
      window.location.href = 'mailto:' + para + '?subject=' + encodeURIComponent(texto(el('sim-cf-assunto'))) + '&body=' + encodeURIComponent(msg);
    });
    el('sim-cf-copiar').addEventListener('click', function () {
      var b = this, t = el('sim-cf-previa');
      navigator.clipboard.writeText(t.value).then(function () { t.focus(); t.select(); b.setAttribute('data-copiado', ''); });
    });
  }

  /* ---------- procuração: minuta em português, montada no navegador ---------- */
  var proc = el('sim-proc'), procAceite = el('sim-proc-aceite'), procDados = el('sim-proc-dados'), procDoc = el('sim-proc-doc'), procErro = el('sim-proc-erro');
  var CAMPOS_PROC = { razao: 'sim-proc-razao', cnpj: 'sim-proc-cnpj', sede: 'sim-proc-sede', nome: 'sim-proc-nome', cargo: 'sim-proc-cargo', cpf: 'sim-proc-cpf', local: 'sim-proc-local' };
  function procuracao() {
    if (!proc) return;
    var livre = aceite.checked && procAceite.checked;
    procDados.disabled = !livre;
    if (!livre) { procDoc.hidden = true; procErro.hidden = true; el('sim-proc-imprimir').hidden = true; return; }
    // aproveita o que já foi informado na consulta formal
    [['sim-proc-razao', 'sim-cf-razao'], ['sim-proc-cnpj', 'sim-cf-cnpj'], ['sim-proc-nome', 'sim-cf-nome'], ['sim-proc-cargo', 'sim-cf-cargo']].forEach(function (p) {
      if (!el(p[0]).value && el(p[1]).value) el(p[0]).value = el(p[1]).value;
    });
  }
  if (proc) {
    procAceite.checked = false;
    procAceite.addEventListener('change', procuracao);
    proc.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (procDados.disabled) return;
      var v = {}, completo = true;
      Object.keys(CAMPOS_PROC).forEach(function (k) { v[k] = valorDe(CAMPOS_PROC[k]); if (!v[k]) completo = false; });
      procErro.hidden = completo;
      if (!completo) { procDoc.hidden = true; el('sim-proc-imprimir').hidden = true; return; }
      try { v.data = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(new Date()); }
      catch (x) { v.data = new Date().toLocaleDateString('pt-BR'); }
      procDoc.textContent = '';
      procDoc.appendChild(el('sim-proc-modelo').content.cloneNode(true));
      [].forEach.call(procDoc.querySelectorAll('[data-campo]'), function (n) { n.textContent = v[n.getAttribute('data-campo')] || ''; });
      procDoc.hidden = false;
      el('sim-proc-imprimir').hidden = false;
      try { procDoc.focus({ preventScroll: true }); } catch (x) { procDoc.focus(); }
      if (procDoc.scrollIntoView) procDoc.scrollIntoView({ block: 'nearest', behavior: menosMov ? 'auto' : 'smooth' });
    });
    el('sim-proc-imprimir').addEventListener('click', function () { imprimir('sim-so-proc'); });
  }

  /* ---------- impressão só do relatório ou só da procuração ---------- */
  function imprimir(classe) {
    var raiz = d.documentElement;
    function limpar() { raiz.classList.remove(classe); window.removeEventListener('afterprint', limpar); }
    raiz.classList.add(classe);
    window.addEventListener('afterprint', limpar);
    window.print();
  }
  var relImprimir = el('sim-rel-imprimir');
  if (relImprimir) relImprimir.addEventListener('click', function () { imprimir('sim-so-rel'); });

  /* ---------- ciência: libera os campos; nada fica guardado ---------- */
  function ciencia() {
    dados.disabled = !aceite.checked;
    if (cfDados) cfDados.disabled = !aceite.checked;
    if (!aceite.checked) { cancelarNumeros(); res.hidden = true; erro.hidden = true; if (cfErro) cfErro.hidden = true; }
    procuracao();
  }

  padroes();
  aceite.checked = false;          // a ciência é dada a cada visita
  ciencia();
  aceite.addEventListener('change', ciencia);
  el('sim-restaurar').addEventListener('click', padroes);
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (!aceite.checked) return;
    cancelarNumeros();
    if (calcular()) numerosPublicos(mostrarResultado);
  });
})();
