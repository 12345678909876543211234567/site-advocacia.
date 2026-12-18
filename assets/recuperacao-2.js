/* Recuperação de ativos fiscais (recuperacao.html): simuladores de estimativa por tese, resumo e relatório por e-mail.
   Tudo é calculado no navegador. Nada é enviado, salvo quando o consulente prepara o e-mail do relatório. */
(function () {
  'use strict';
  var el = function (id) { return document.getElementById(id); };
  // idioma da página: as versões em outros idiomas trazem window.REC_T (gerado por i18n/gerar_idiomas.py)
  var lang = document.documentElement.lang || 'pt-BR', loc = /^en$/i.test(lang) ? 'en-GB' : lang, DIC = window.REC_T || {};
  function T(x) { return Object.prototype.hasOwnProperty.call(DIC, x) ? DIC[x] : x; }
  function F(x, o) { return T(x).replace(/\{(\w+)\}/g, function (m, k) { return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : m; }); }
  var ESCRITORIO = 'fiscal@fernandopintoadv.com.br';
  var AVISO = T('Esta é uma mera estimativa, feita com base nas informações que você prestou. Várias nuances precisam ser observadas no caso concreto, e os números só serão apurados depois dos procedimentos legais, inclusive a procuração, a análise dos documentos e o exame de outras demandas que a empresa possua na esfera administrativa ou judicial. A estimativa é de caráter meramente preliminar, sem definição específica, que só pode ser conhecida após a apresentação de documentos e a especificação de todos os itens que venham a ser exigidos, agora ou pelos órgãos fiscais competentes. A informação é prestada a você, em caráter pessoal, e não pode ser divulgada a terceiros. Não há promessa de resultado.');
  var ICMS_REF = 18; // percentual de referência, só para estimar o ICMS quando não informado
  var REGIMES = { real: T('Lucro real'), presumido: T('Lucro presumido'), simples: T('Simples Nacional'), simples4: T('Simples Nacional, Anexo IV') };
  // Lei Complementar nº 123/2006, Anexo I (redação da LC nº 155/2016): limite da faixa, alíquota nominal, valor a deduzir
  var ANEXO1 = [[180000, 4, 0], [360000, 7.3, 5940], [720000, 9.5, 13860], [1800000, 10.7, 22500], [3600000, 14.3, 87300], [4800000, 19, 378000]];

  function num(id) {
    var c = el(id), t = c ? String(c.value || '').trim() : '';
    if (!t) return null;
    t = t.replace(/[R$\s]/g, '');
    if (/^en/i.test(lang)) { t = t.replace(/,/g, ''); if (/^\d{1,3}(\.\d{3}){2,}$/.test(t)) t = t.replace(/\./g, ''); }
    else if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    var n = Number(t);
    return isFinite(n) ? n : NaN;
  }
  var moeda = function (v) { return v.toLocaleString(loc, { style: 'currency', currency: 'BRL' }); };
  var pct = function (v) { return v.toLocaleString(loc, { maximumFractionDigits: 2 }) + (/^fr/i.test(lang) ? '\u00a0%' : '%'); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function gerais() {
    return { regime: el('rec-regime').value, meses: Number(el('rec-meses').value), setor: el('rec-setor').value, p: perfil() };
  }

  /* ---------- identificação obrigatória (LGPD: só o necessário, sai daqui só por e-mail) ---------- */
  function digitos(s) { return String(s || '').replace(/\D/g, ''); }
  function cpfOk(c) {
    c = digitos(c); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    for (var t = 9; t < 11; t++) { var s = 0; for (var i = 0; i < t; i++) s += Number(c[i]) * (t + 1 - i); if (((s * 10) % 11) % 10 !== Number(c[t])) return false; }
    return true;
  }
  function cnpjOk(c) {
    c = digitos(c); if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
    var pesos = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    for (var t = 12; t < 14; t++) { var s = 0; for (var i = 0; i < t; i++) s += Number(c[i]) * pesos[i + 13 - t]; var d = s % 11 < 2 ? 0 : 11 - s % 11; if (d !== Number(c[t])) return false; }
    return true;
  }
  function ident() {
    var v = function (id) { return String(el(id).value || '').trim(); };
    return { nome: v('id-nome'), cpf: v('id-cpf'), cargo: v('id-cargo'), tel: v('id-tel'), email: v('id-email'), empresa: v('id-empresa'), cnpj: v('rec-cnpj') };
  }
  function identErros() {
    var d = ident(), e = [];
    if (d.nome.length < 3) e.push(['id-nome', T('o nome do responsável')]);
    if (!cpfOk(d.cpf)) e.push(['id-cpf', T('um CPF válido')]);
    if (d.cargo.length < 2) e.push(['id-cargo', T('o cargo ou a função')]);
    if (digitos(d.tel).length < 10) e.push(['id-tel', T('um telefone com DDD')]);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) e.push(['id-email', T('um e-mail válido')]);
    if (d.empresa.length < 2) e.push(['id-empresa', T('a razão social')]);
    if (!cnpjOk(d.cnpj)) e.push(['rec-cnpj', T('um CNPJ válido')]);
    return e;
  }
  // devolve true se a identificação está completa; se não, mostra o que falta e leva até lá
  function exigirIdent() {
    var e = identErros(), box = el('id-erro');
    ['id-nome', 'id-cpf', 'id-cargo', 'id-tel', 'id-email', 'id-empresa', 'rec-cnpj'].forEach(function (id) { el(id).removeAttribute('aria-invalid'); });
    if (!e.length) { box.hidden = true; return true; }
    e.forEach(function (x) { el(x[0]).setAttribute('aria-invalid', 'true'); });
    box.textContent = F('Antes de simular, informe {lista}.', { lista: e.map(function (x) { return x[1]; }).join(', ') });
    box.hidden = false;
    el('rec-ident').scrollIntoView({ behavior: 'smooth', block: 'start' });
    el(e[0][0]).focus({ preventScroll: true });
    return false;
  }

  /* ---------- perfil da empresa: questionário de enquadramento ---------- */
  var ATIV = { comercio: T('Comércio'), industria: T('Indústria'), servicos: T('Serviços'), misto: T('Comércio ou indústria, e serviços') };
  var PUBL = { nao: T('não'), federal: T('a órgãos federais'), local: T('a Estados ou Municípios'), ambos: T('a órgãos federais e locais') };
  var PARC = { nao: T('não'), federal: T('de tributos federais'), local: T('de tributos estaduais ou municipais'), ambos: T('federais e locais') };
  var INCE = { credpres: T('crédito presumido de ICMS'), icmsout: T('outro benefício de ICMS'), sudene: T('redução de 75% do IRPJ (Sudene ou Sudam)'), iss: T('ISS reduzido ou isento'), mun: T('outro incentivo municipal') };
  var SETOR = { geral: T('nenhum específico'), agro: T('produção rural e agroindústria'), saude: T('saúde'), varejo: T('comércio com ICMS-ST') };
  function incentivos() {
    return Object.keys(INCE).filter(function (k) { return el('inc-' + k).checked; });
  }
  function tem(p, k) { return p.incentivos.indexOf(k) >= 0; }
  var PREJ = { naosei: T('não sabe'), nao: T('não'), sim: T('sim') };
  function pos(x) { return x > 0 ? x : null; }
  function perfil() {
    var at = el('rec-atividade').value, ps = num('rec-pct-serv');
    if (!(ps >= 0 && ps <= 100)) ps = at === 'servicos' ? 100 : at === 'misto' ? 50 : 0;
    var fa = pos(num('rec-fat-anual')), fm = pos(num('rec-fat-mes'));
    if (!fm && fa) fm = fa / 12;
    if (!fa && fm) fa = fm * 12;
    return { atividade: at, pctServ: ps, fatAnual: fa, fatMes: fm, folha: pos(num('rec-folha')),
      irpj: pos(num('rec-irpj')), csll: pos(num('rec-csll')), pis: pos(num('rec-pis')), cofins: pos(num('rec-cofins')),
      iss: pos(num('rec-iss')), issAliq: num('rec-iss-aliq'), publico: el('rec-publico').value,
      prejuizo: el('rec-prejuizo').value, prejValor: pos(num('rec-prejuizo-valor')),
      parcel: el('rec-parcel').value, incentivos: incentivos(), incentivoQual: String(el('rec-incentivo-qual').value || '').trim() };
  }
  // tributos por mês: informado, ou estimado pelos parâmetros da lei
  function tributos(g) {
    var p = g.p, fm = p.fatMes, r = g.regime, simples = r.indexOf('simples') === 0, t = [];
    function item(nome, inf, est, comoEst) {
      if (inf) t.push([nome, F('{v} (informado)', { v: moeda(inf) }), inf]);
      else if (est !== null && est !== undefined) t.push([nome, comoEst ? F('{v} (estimado pela lei: {como})', { v: moeda(est), como: comoEst }) : F('{v} (estimado pela lei)', { v: moeda(est) }), est]);
      else t.push([nome, comoEst || T('não estimado'), null]);
    }
    if (simples) {
      t.push([T('PIS, Cofins, IRPJ e CSLL'), T('pagos dentro do DAS do Simples Nacional'), null]);
    } else {
      var pisA = r === 'real' ? 1.65 : 0.65, cofA = r === 'real' ? 7.6 : 3;
      var doFat = function (a) { return r === 'real' ? F('{p} do faturamento, antes dos créditos', { p: pct(a) }) : F('{p} do faturamento', { p: pct(a) }); };
      item('PIS', p.pis, fm ? fm * pisA / 100 : null, fm ? doFat(pisA) : T('informe o faturamento'));
      item('Cofins', p.cofins, fm ? fm * cofA / 100 : null, fm ? doFat(cofA) : T('informe o faturamento'));
      if (r === 'presumido' && fm) {
        var s = p.pctServ / 100, bIr = fm * (s * 0.32 + (1 - s) * 0.08), bCs = fm * (s * 0.32 + (1 - s) * 0.12);
        item('IRPJ', p.irpj, bIr * 0.15 + Math.max(0, bIr - 20000) * 0.10, T('presunção sobre o faturamento'));
        item('CSLL', p.csll, bCs * 0.09, T('presunção sobre o faturamento'));
      } else {
        item('IRPJ', p.irpj, null, r === 'real' ? T('no lucro real, depende do lucro apurado') : T('informe o faturamento'));
        item('CSLL', p.csll, null, r === 'real' ? T('no lucro real, depende do lucro apurado') : T('informe o faturamento'));
      }
    }
    if (p.pctServ > 0) {
      var ia = p.issAliq >= 2 && p.issAliq <= 5 ? p.issAliq : 5;
      item('ISS', p.iss, simples ? null : (fm ? fm * p.pctServ / 100 * ia / 100 : null),
        simples ? T('dentro do DAS, salvo retenção pelo tomador') : (fm ? (p.issAliq >= 2 && p.issAliq <= 5 ? F('{p} sobre a parte de serviços', { p: pct(ia) }) : F('{p} sobre a parte de serviços, teto legal', { p: pct(ia) })) : T('informe o faturamento')));
    }
    return t;
  }
  // pontos de enquadramento que mudam as teses ou os valores
  function pontos(g) {
    var p = g.p, r = g.regime, simples = r.indexOf('simples') === 0, o = [];
    if (simples && p.fatAnual > 4800000) o.push(T('O faturamento informado passa do limite do Simples Nacional, de R$ 4.800.000,00 por ano (Lei Complementar nº 123/2006, art. 3º, II). O regime precisa ser conferido.'));
    if (r === 'presumido' && p.fatAnual > 78000000) o.push(T('O faturamento informado passa do limite do lucro presumido, de R$ 78.000.000,00 por ano; acima dele, o lucro real é obrigatório (Lei nº 9.718/1998, arts. 13 e 14).'));
    if (p.publico === 'federal' || p.publico === 'ambos') o.push(T('Nos pagamentos de órgãos federais, há retenção na fonte de IRPJ, CSLL, PIS e Cofins (Lei nº 9.430/1996, art. 64). Retenções não aproveitadas podem formar saldo negativo de IRPJ e CSLL a recuperar, e o escritório confere isso nos documentos.'));
    if (p.publico !== 'nao' && p.pctServ > 0) o.push(T('O ISS pode ser retido pelo tomador do serviço, conforme a lei de cada município (Lei Complementar nº 116/2003, art. 6º). Retenções em duplicidade ou a maior podem ser recuperadas.'));
    if (p.prejuizo === T('sim')) o.push(r === 'real'
      ? T('Com prejuízo fiscal ou base negativa da CSLL, parte do ganho nas teses de IRPJ e CSLL pode virar saldo a compensar, e não dinheiro de volta. A compensação é limitada a 30% do lucro de cada período (Lei nº 9.065/1995, arts. 15 e 16).') + (p.prejValor ? ' ' + F('Saldo informado: {v}.', { v: moeda(p.prejValor) }) : '')
      : T('O prejuízo fiscal e a base negativa da CSLL só são compensados no lucro real (Lei nº 9.065/1995, arts. 15 e 16). Se a empresa já esteve no lucro real, o saldo antigo precisa ser conferido.'));
    if (p.prejuizo === 'naosei' && r === 'real') o.push(T('Saber se há prejuízo fiscal ou base negativa da CSLL muda o efeito das teses de IRPJ e CSLL. O escritório confere isso na ECF da empresa.'));
    if (p.parcel === 'federal' || p.parcel === 'ambos') o.push(T('Antes de restituir, a Receita Federal confere se há débitos e compensa de ofício os que não estão parcelados (Lei nº 9.430/1996, art. 73, parágrafo único). Os débitos parcelados ficam de fora, mas o crédito pode entrar na estratégia do parcelamento ou da transação.'));
    if (p.parcel === 'local') o.push(T('Parcelamentos estaduais ou municipais seguem regras próprias e podem influir no uso dos créditos de ICMS ou ISS.'));
    if (tem(p, 'credpres')) o.push(r === 'real'
      ? T('O crédito presumido de ICMS fica fora da base do IRPJ e da CSLL, segundo o STJ (EREsp 1.517.492, referido no Tema 1182). Se foi tributado entre 2021 e 2023, há tese a simular, nas teses por setor. Desde 2024, vale o crédito fiscal de 25% da Lei nº 14.789/2023, que exige habilitação.')
      : T('O crédito presumido de ICMS reduz o ICMS efetivo; na tese do ICMS fora do PIS e da Cofins, o que se exclui é o ICMS destacado na nota, e o efeito do incentivo precisa ser conferido.'));
    if (tem(p, 'icmsout')) o.push(r === 'real'
      ? T('Redução de base, de alíquota, isenção e diferimento de ICMS só saíam da base do IRPJ e da CSLL, até 2023, com os requisitos da lei, como a reserva de incentivos fiscais (Tema 1182 do STJ). O escritório confere a escrituração.')
      : T('Benefícios de ICMS mudam o ICMS destacado e, com ele, a base da tese do ICMS fora do PIS e da Cofins.'));
    if (tem(p, 'sudene')) o.push(r === 'real'
      ? T('A redução de 75% do IRPJ da Sudene ou da Sudam é calculada sobre o lucro da exploração (Medida Provisória nº 2.199-14/2001, art. 1º). Vale conferir se o lucro da exploração foi calculado por inteiro.')
      : T('A redução de 75% do IRPJ da Sudene ou da Sudam é calculada sobre o lucro da exploração, próprio do lucro real (Medida Provisória nº 2.199-14/2001, art. 1º). No regime informado, o benefício precisa ser conferido.'));
    if (tem(p, 'iss')) o.push(T('Com ISS reduzido ou isento, a alíquota a considerar é a da lei do município, que deve respeitar o mínimo de 2% (Lei Complementar nº 116/2003, art. 8º-A).'));
    if (tem(p, 'mun')) o.push(T('Incentivos municipais de IPTU, ITBI ou outros tributos são conferidos na lei do município e podem gerar restituição se foram ignorados no pagamento.'));
    return o;
  }
  // teses que costumam caber no enquadramento informado
  function indicadas(g) {
    var r = g.regime, p = g.p, merc = p.pctServ < 100, l = [];
    if (r === 'real' || r === 'presumido') { if (merc) l.push('icms'); if (r === 'real') l.push('insumos'); l.push('folha', 'selic', 'multa'); if (merc) l.push('st'); }
    else if (r === 'simples') { if (merc) l.push('monofasico', 'st'); l.push('multa'); }
    else { l.push('folha', 'multa'); }
    l.push('creditos');
    if (g.setor === 'agro') l.push('rural');
    if (g.setor === 'saude' && r === 'presumido') l.push('hospitalar');
    if ((g.setor === 'varejo' || merc) && (r === 'real' || r === 'presumido')) l.push('icmsst');
    if (r === 'real' && (tem(p, 'credpres') || tem(p, 'icmsout'))) l.push('subvencao');
    return l;
  }
  function marcar() {
    var l = indicadas(gerais());
    Array.prototype.forEach.call(document.querySelectorAll('.rec-tese'), function (d) {
      d.classList.toggle('rec-indicada', l.indexOf(d.getAttribute('data-tese')) >= 0);
    });
  }
  var enqVisto = false;
  function enquadrar() {
    var g = gerais(), p = g.p, out = el('rec-enq'), t = tributos(g), o = pontos(g), ind = indicadas(g);
    if (!exigirIdent()) return;
    var lin = [[T('Regime'), REGIMES[g.regime]], [T('Setor'), SETOR[g.setor]], [T('Atividade'), p.pctServ > 0 && p.pctServ < 100 ? F('{a}, com {p} de serviços', { a: ATIV[p.atividade], p: pct(p.pctServ) }) : ATIV[p.atividade]]];
    if (p.fatAnual) lin.push([T('Faturamento de 12 meses'), moeda(p.fatAnual)], [T('Faturamento médio por mês'), moeda(p.fatMes)]);
    if (p.folha) lin.push([T('Folha por mês'), moeda(p.folha)]);
    t.forEach(function (x) { lin.push([F('{t} por mês', { t: x[0] }), x[1]]); });
    var h = '<dl class="sim-linha">' + lin.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>';
    h += '<p class="rec-msg"><b>' + esc(T('Teses que costumam caber neste enquadramento:')) + '</b> ' + ind.map(function (k) { return '<a href="#tese-' + k + '">' + esc(TITULOS[k] || k) + '</a>'; }).join('; ') + '. ' + esc(T('Elas aparecem marcadas na lista abaixo.')) + '</p>';
    if (o.length) h += '<ul>' + o.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    if (!p.fatMes) h += '<p class="sim-erro">' + esc(T('Sem o faturamento, os tributos não podem ser estimados pela lei. Informe o faturamento se puder.')) + '</p>';
    h += '<p class="rec-aviso"><b>' + esc(T('Atenção.')) + '</b> ' + esc(AVISO) + '</p>';
    out.innerHTML = h; out.hidden = false; enqVisto = true; marcar();
  }

  /* ---------- cálculo de cada tese: devolve {principal, linhas, obs} ou {msg} ---------- */
  var CALC = {
    icms: function (g) {
      var v = num('icms-valor'), ja = el('icms-ja').value, estIcms = null;
      if (g.regime.indexOf('simples') === 0) return { msg: T('No Simples Nacional, o PIS e a Cofins são pagos dentro do DAS, e esta tese segue outra lógica. Fale com o escritório para avaliar o caso.') };
      if (v === null && g.p.fatMes) {
        var al = num('icms-aliq'), ref = !(al > 0 && al < 40);
        if (ref) al = ICMS_REF;
        v = g.p.fatMes * (100 - g.p.pctServ) / 100 * al / 100;
        estIcms = ref ? F('O ICMS não foi informado e foi estimado com {p} sobre a parte do faturamento com mercadorias, percentual de referência usado só para a estimativa; a alíquota do seu Estado e de cada produto pode ser outra.', { p: pct(al) })
          : F('O ICMS não foi informado e foi estimado com {p} sobre a parte do faturamento com mercadorias, conforme a alíquota média informada.', { p: pct(al) });
      }
      if (!(v > 0)) return { erro: T('Informe o ICMS destacado, em reais, ou o faturamento no perfil da empresa.') };
      if (ja === T('sim')) return { msg: T('Se a empresa já exclui o ICMS desde antes do período, não há valor a recuperar por esta tese. O escritório pode conferir se a exclusão foi feita sobre o ICMS destacado, como decidiu o STF.') };
      var aliq = g.regime === 'real' ? 9.25 : 3.65;
      var obs = [g.regime === 'real' ? F('Alíquota de PIS e Cofins considerada: {p} (regime não cumulativo).', { p: pct(aliq) }) : F('Alíquota de PIS e Cofins considerada: {p} (regime cumulativo).', { p: pct(aliq) })];
      if (estIcms) obs.unshift(estIcms);
      if (ja === 'desde') obs.push(T('Como a empresa passou a excluir há pouco tempo, os meses em que já excluiu devem ser descontados desta estimativa.'));
      return { principal: v * aliq / 100 * g.meses, linhas: [[T('ICMS destacado por mês'), moeda(v)], [T('Alíquota de PIS e Cofins'), pct(aliq)], [T('Meses'), String(g.meses)]], obs: obs };
    },
    insumos: function (g) {
      var v = num('ins-valor');
      if (g.regime !== 'real') return { msg: T('O crédito sobre insumos existe no regime não cumulativo, próprio do lucro real. No regime informado, esta tese não se aplica.') };
      if (!(v > 0)) return { erro: T('Informe os gastos mensais, em reais, maiores que zero.') };
      return { principal: v * 9.25 / 100 * g.meses, linhas: [[T('Gastos mensais sem crédito'), moeda(v)], [T('Alíquota de PIS e Cofins'), pct(9.25)], [T('Meses'), String(g.meses)]],
        obs: [T('Cada gasto precisa passar no teste de essencialidade ou relevância do Tema 779 do STJ; a lista definitiva sai da análise dos documentos.')] };
    },
    monofasico: function (g) {
      var v = num('mono-valor'), rbt = num('mono-rbt');
      if (rbt === null && g.p.fatAnual) rbt = g.p.fatAnual;
      if (g.regime !== 'simples') return { msg: g.regime === 'simples4' ? T('Produtos monofásicos são receita de revenda ou de indústria, e não do Anexo IV. Fale com o escritório se a empresa tiver as duas atividades.') : T('Esta tese é própria das empresas do Simples Nacional.') };
      if (!(v > 0) || !(rbt > 0)) return { erro: T('Informe a receita mensal com monofásicos e a receita bruta dos últimos 12 meses, em reais.') };
      if (rbt > 4800000) return { erro: T('A receita bruta informada passa do limite do Simples Nacional (R$ 4.800.000,00).') };
      var f = 0; while (rbt > ANEXO1[f][0]) f++;
      var ef = (rbt * ANEXO1[f][1] / 100 - ANEXO1[f][2]) / rbt * 100, parte = f < 5 ? 15.5 : 34.4;
      return { principal: v * ef / 100 * parte / 100 * g.meses,
        linhas: [[T('Receita mensal com monofásicos'), moeda(v)], [T('Faixa do Anexo I'), String(f + 1)], [T('Alíquota efetiva do DAS'), pct(ef)], [T('Parcela de PIS e Cofins no DAS'), pct(parte)], [T('Meses'), String(g.meses)]],
        obs: [T('Cálculo com o Anexo I (comércio). Na indústria (Anexo II), os percentuais são outros.'), T('A faixa considerada é a da receita atual; nos meses passados, a faixa pode ter sido outra.')] };
    },
    folha: function (g) {
      if (g.regime === 'simples') return { msg: T('No Simples Nacional fora do Anexo IV, a contribuição patronal é paga dentro do DAS. A tese tem alcance limitado e depende da análise do caso.') };
      var tot = num('fol-total') === null ? g.p.folha : num('fol-total'), res = num('fol-resumo'), pat = num('fol-patronal'), rat = Number(el('fol-rat').value),
        fap = num('fol-fap'), ter = num('fol-terceiros'), emp = num('fol-empregado');
      if (!(tot > 0)) return { erro: T('Informe a folha de pagamento mensal, em reais.') };
      if (!(pat >= 0 && pat <= 100) || !(fap >= 0.5 && fap <= 2) || !(ter >= 0 && ter <= 100)) return { erro: T('Confira os percentuais: patronal e terceiros entre 0 e 100; FAP entre 0,5 e 2,0.') };
      var ilustr = false;
      var mat = num('fol-mat'), avi = num('fol-aviso'), d15 = num('fol-15'), fer = num('fol-ferias');
      if (mat === null) { mat = tot * 0.005; ilustr = true; }
      if (avi === null) { avi = tot * 0.01; ilustr = true; }
      if (d15 === null) d15 = 0;
      if (fer === null) fer = 0;
      if ([mat, avi, d15, fer].some(function (x) { return !(x >= 0); })) return { erro: T('Informe as verbas em reais, sem valores negativos.') };
      var base = pat + rat * fap, comTer = base + ter;
      var principal = (mat * comTer + (avi + d15 + fer) * base) / 100 * g.meses;
      var linhas = [[T('Folha mensal'), moeda(tot)]];
      if (res > 0) linhas.push([T('Resumo da folha'), moeda(res)]);
      linhas.push([T('Patronal + RAT ajustado pelo FAP'), pct(base)], [T('Terceiros'), pct(ter)],
        [T('Salário-maternidade por mês'), moeda(mat)], [T('Aviso prévio indenizado por mês'), moeda(avi)]);
      if (d15) linhas.push([T('15 dias antes do auxílio-doença'), moeda(d15)]);
      if (fer) linhas.push([T('Férias indenizadas com recolhimento'), moeda(fer)]);
      if (emp > 0) linhas.push([T('Contribuição dos empregados (fora da estimativa)'), moeda(emp)]);
      linhas.push([T('Meses'), String(g.meses)]);
      var obs = [T('A Receita Federal reconhece a tese do salário-maternidade também no período da prorrogação da licença (Lei nº 11.770/2008).'), T('Terceiros entram só sobre o salário-maternidade, como reconhece a Procuradoria-Geral da Fazenda Nacional; nas demais verbas, dependem da análise.'),
        T('O terço de férias gozadas não entra: o STF decidiu que ele sofre a contribuição (Tema 985).')];
      if (ilustr) obs.unshift(T('Algumas verbas não foram informadas e foram estimadas por proporções ilustrativas da folha.'));
      return { principal: principal, linhas: linhas, obs: obs };
    },
    selic: function (g) {
      var v = num('sel-valor'), a = num('sel-aliq');
      if (g.regime.indexOf('simples') === 0) return { msg: T('No Simples Nacional, o IRPJ e a CSLL são pagos dentro do DAS, e esta tese tem alcance limitado. Fale com o escritório para avaliar o caso.') };
      if (!(v > 0)) return { erro: T('Informe a Selic recebida no período, em reais.') };
      if (!(a > 0 && a <= 100)) return { erro: T('Informe a soma de IRPJ e CSLL entre 0 e 100.') };
      return { principal: v * a / 100, semMeses: true, linhas: [[T('Selic recebida no período'), moeda(v)], [T('IRPJ e CSLL'), pct(a)]],
        obs: [T('Para ações ajuizadas depois de 17/09/2021, a tese vale para os fatos a partir de 30/09/2021.')].concat(
          g.p.prejuizo === T('sim') && g.regime === 'real' ? [T('Com prejuízo fiscal ou base negativa, o ganho pode virar saldo a compensar, limitado a 30% do lucro de cada período, em vez de dinheiro de volta.')] : []) };
    },
    multa: function () {
      var v = num('mul-valor');
      if (!(v > 0)) return { erro: T('Informe o total das multas pagas, em reais.') };
      return { principal: v, semMeses: true, linhas: [[T('Multas isoladas pagas'), moeda(v)]], obs: [T('Cada multa depende de conferência do processo em que foi aplicada.')] };
    },
    rural: function (g) {
      var tipo = el('rur-tipo').value, v = num('rur-valor'), folha = el('rur-folha').value;
      if (folha === T('sim')) return { msg: T('Quem optou por contribuir sobre a folha não recolheu sobre a receita das vendas e, por isso, não tem o que recuperar por esta tese. O escritório pode conferir os períodos anteriores à opção.') };
      if (!(v > 0)) return { erro: T('Informe as vendas mensais a exportadoras, em reais.') };
      var a = { pf: 1.3, pj: 1.8, agro: 2.6 }[tipo];
      var obs = [T('Alíquota somada da contribuição e do RAT; o SENAR não entra nesta estimativa.')];
      if (tipo === 'pf') obs.push(T('Na venda do produtor pessoa física, a contribuição é retida pelo comprador, e quem pode pedir a restituição precisa ser examinado caso a caso.'));
      return { principal: v * a / 100 * g.meses, linhas: [[T('Vendas a exportadoras por mês'), moeda(v)], [T('Alíquota'), pct(a)], [T('Meses'), String(g.meses)]], obs: obs };
    },
    hospitalar: function (g) {
      var v = num('hos-valor'), req = el('hos-req').value;
      if (g.regime !== 'presumido') return { msg: T('A presunção de 8% e 12% é própria do lucro presumido. No regime informado, esta tese não se aplica.') };
      if (req === 'nao') return { msg: T('A lei exige que a empresa seja sociedade empresária e atenda às normas da Anvisa. Sem esses requisitos, a tese não se aplica; o escritório pode avaliar a regularização para os próximos períodos.') };
      if (!(v > 0)) return { erro: T('Informe a receita mensal com os serviços hospitalares, em reais.') };
      var ir = v * 0.24 * 0.15 + 0.10 * (Math.max(0, v * 0.32 - 20000) - Math.max(0, v * 0.08 - 20000)), cs = v * 0.20 * 0.09;
      var obs = [T('IRPJ: 15% sobre a diferença entre 32% e 8% da receita, com o adicional de 10%; CSLL: 9% sobre a diferença entre 32% e 12%.'),
        T('O adicional foi calculado só sobre esta receita; as demais receitas da empresa podem mudar o valor.'),
        T('Desde 2026, os percentuais sobem 10% sobre a receita que passar de R$ 5.000.000,00 por ano (Lei Complementar nº 224/2025); a estimativa não aplica esse acréscimo.')];
      if (req === 'naosei') obs.unshift(T('Os requisitos de sociedade empresária e de licença sanitária precisam ser confirmados; sem eles, a tese não se aplica.'));
      return { principal: (ir + cs) * g.meses, linhas: [[T('Receita mensal elegível'), moeda(v)], [T('IRPJ a menos por mês'), moeda(ir)], [T('CSLL a menos por mês'), moeda(cs)], [T('Meses'), String(g.meses)]], obs: obs };
    },
    icmsst: function (g) {
      var v = num('icst-valor');
      if (g.regime.indexOf('simples') === 0) return { msg: T('No Simples Nacional, o PIS e a Cofins são pagos dentro do DAS, e esta tese segue outra lógica. Fale com o escritório para avaliar o caso.') };
      if (!(v > 0)) return { erro: T('Informe o ICMS-ST mensal das mercadorias revendidas, em reais.') };
      var aliq = g.regime === 'real' ? 9.25 : 3.65;
      return { principal: v * aliq / 100 * g.meses, linhas: [[T('ICMS-ST nas compras por mês'), moeda(v)], [T('Alíquota de PIS e Cofins'), pct(aliq)], [T('Meses'), String(g.meses)]],
        obs: [T('Ficam de fora os produtos monofásicos e os de alíquota zero.'), T('O ICMS-ST de cada nota está no campo próprio da NF-e de entrada, e o levantamento sai da análise dos documentos.')] };
    },
    subvencao: function (g) {
      var tipo = el('sub-tipo').value, v = num('sub-valor'), ja = el('sub-ja').value;
      var meses = Math.max(0, Math.min(g.meses, 60) - 36);
      if (g.regime !== 'real') return { msg: T('Esta tese é própria do lucro real. No presumido, os benefícios de ICMS seguem outra lógica.') };
      if (ja === T('sim')) return { msg: T('Se a empresa já excluiu esses valores, não há diferença a recuperar. O escritório pode conferir se a exclusão foi feita por inteiro e com os requisitos da lei.') };
      if (!meses) return { msg: T('O período escolhido não alcança os meses até dezembro de 2023, únicos em que esta tese se aplica. Escolha um período mais longo.') };
      if (!(v > 0)) return { erro: T('Informe o valor mensal do incentivo, em reais.') };
      var obs = [T('IRPJ de 15%, adicional de 10% e CSLL de 9%, somando 34%, sobre os meses de 2021 a 2023 dentro do prazo de 5 anos.')];
      obs.push(tipo === 'credpres' ? T('O crédito presumido sai da base do IRPJ e da CSLL sem os requisitos da reserva de incentivos, segundo o STJ (EREsp 1.517.492).')
        : T('Para estes benefícios, a exclusão depende dos requisitos da lei, como o registro em reserva de incentivos fiscais (Tema 1182 do STJ).'));
      if (ja === 'parte') obs.push(T('Como a empresa já excluiu uma parte, o valor já excluído deve ser descontado desta estimativa.'));
      if (g.p.prejuizo === T('sim')) obs.push(T('Com prejuízo fiscal ou base negativa, o ganho pode virar saldo a compensar, e não dinheiro de volta.'));
      return { principal: v * 0.34 * meses, linhas: [[T('Incentivo por mês'), moeda(v)], [T('IRPJ e CSLL'), pct(34)], [T('Meses até dezembro de 2023'), String(meses)]], obs: obs };
    },
    st: function (g) {
      var v = num('st-valor'), d = num('st-dif');
      if (!(v > 0) || !(d > 0 && d < 100)) return { erro: T('Informe o ICMS-ST mensal, em reais, e a diferença média de preço, entre 0 e 100%.') };
      return { principal: v * d / 100 * g.meses, linhas: [[T('ICMS-ST por mês'), moeda(v)], [T('Diferença média de preço'), pct(d)], [T('Meses'), String(g.meses)]],
        obs: [T('A restituição segue as regras do Estado de cada operação, que podem limitar o pedido ou exigir controles próprios.')] };
    }
  };
  var TITULOS = {};
  Array.prototype.forEach.call(document.querySelectorAll('.rec-tese'), function (d) {
    var t = d.querySelector('.rec-tit'); TITULOS[d.getAttribute('data-tese')] = t ? t.firstChild.textContent.trim() : '';
  });

  /* ---------- ciência: libera os campos ---------- */
  var resultados = {};
  function liberar() {
    var ok = el('rec-aceite').checked;
    el('rec-gerais-campos').disabled = !ok;
    Array.prototype.forEach.call(document.querySelectorAll('.rec-sim'), function (s) {
      s.classList.toggle('rec-bloq', !ok);
      Array.prototype.forEach.call(s.querySelectorAll('input,select,button'), function (c) { c.disabled = !ok; });
    });
  }
  el('rec-aceite').addEventListener('change', liberar);
  liberar();

  /* ---------- animação: números rodando até a estimativa ---------- */
  var semMov = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function rolar(no, valor, dur) {
    if (!no) return;
    if (semMov || !window.requestAnimationFrame) { no.textContent = moeda(valor); return; }
    var t0 = null, d = dur || 1600;
    no.classList.add('rec-rolando');
    no.__rolar = (no.__rolar || 0) + 1; var id = no.__rolar;
    function passo(t) {
      if (id !== no.__rolar) return;
      if (t0 === null) t0 = t;
      var x = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - x, 3);
      // no começo os dígitos giram ao acaso; depois assentam no valor
      var mostra = x < 0.35 ? valor * (0.2 + Math.random() * 0.9) : valor * e;
      no.textContent = moeda(x < 1 ? Math.round(mostra * 100) / 100 : valor);
      if (x < 1) requestAnimationFrame(passo); else no.classList.remove('rec-rolando');
    }
    requestAnimationFrame(passo);
  }

  function mostrar(sim, tese) {
    var out = sim.querySelector('.rec-res');
    if (!exigirIdent()) { out.innerHTML = '<p class="sim-erro" role="alert">' + esc(T('Preencha antes os dados do responsável e da empresa, no início da página. São obrigatórios.')) + '</p>'; out.hidden = false; return; }
    var g = gerais(), r = CALC[tese](g);
    var h = '';
    if (r.erro) { h = '<p class="sim-erro" role="alert">' + esc(r.erro) + '</p>'; delete resultados[tese]; }
    else if (r.msg) { h = '<p class="rec-msg">' + esc(r.msg) + '</p>'; delete resultados[tese]; }
    else {
      h = '<dl class="sim-linha">' + r.linhas.map(function (l) { return '<div><dt>' + esc(l[0]) + '</dt><dd>' + esc(l[1]) + '</dd></div>'; }).join('') +
        '<div class="rec-principal"><dt>' + esc(T('Estimativa recuperável, sem correção e sem análise aprofundada')) + '</dt><dd data-rolar>' + moeda(0) + '</dd></div></dl>' +
        (r.obs && r.obs.length ? '<ul>' + r.obs.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ul>' : '') +
        '<p class="rec-aviso"><b>' + esc(T('Atenção.')) + '</b> ' + esc(AVISO) + '</p>';
      resultados[tese] = { titulo: TITULOS[tese], principal: r.principal, linhas: r.linhas };
    }
    out.innerHTML = h; out.hidden = false;
    if (resultados[tese] && !r.erro && !r.msg) rolar(out.querySelector('[data-rolar]'), r.principal, 1400);
    total(tese);
  }
  Array.prototype.forEach.call(document.querySelectorAll('.rec-sim'), function (sim) {
    var tese = sim.getAttribute('data-calc');
    sim.querySelector('[data-calcular]').addEventListener('click', function () { mostrar(sim, tese); });
  });
  // mudar o regime, o período ou o perfil refaz as estimativas já mostradas
  ['rec-regime', 'rec-meses', 'rec-setor', 'rec-atividade', 'rec-pct-serv', 'rec-fat-anual', 'rec-fat-mes', 'rec-folha', 'rec-irpj', 'rec-csll',
    'rec-pis', 'rec-cofins', 'rec-iss', 'rec-iss-aliq', 'rec-publico', 'rec-prejuizo', 'rec-prejuizo-valor', 'rec-parcel', 'rec-incentivo-qual'].concat(Object.keys(INCE).map(function (k) { return 'inc-' + k; })).forEach(function (id) {
    el(id).addEventListener('change', function () {
      if (!identErros().length) {
        Array.prototype.forEach.call(document.querySelectorAll('.rec-sim'), function (sim) {
          if (!sim.querySelector('.rec-res').hidden) mostrar(sim, sim.getAttribute('data-calc'));
        });
        if (enqVisto) { enquadrar(); return; }
      }
      marcar();
    });
  });
  el('rec-enq-botao').addEventListener('click', enquadrar);

  function total(nova) {
    var chaves = Object.keys(resultados), g = gerais();
    var soma = chaves.reduce(function (a, k) { return a + resultados[k].principal; }, 0);
    el('rec-total').hidden = !chaves.length; el('rec-total-vazio').hidden = !!chaves.length; el('rec-envio').hidden = !chaves.length;
    if (!chaves.length) return;
    var d = ident();
    el('env-para').textContent = F('Destino: {e}, com cópia para {f}.', { e: d.email, f: ESCRITORIO });
    el('rec-painel').innerHTML = chaves.map(function (k) {
      return '<li><span>' + esc(resultados[k].titulo) + '</span><b data-k="' + k + '">' + moeda(resultados[k].principal) + '</b></li>';
    }).join('');
    // as linhas giram de novo quando chega uma tese nova; o total sempre gira
    Array.prototype.forEach.call(el('rec-painel').querySelectorAll('b'), function (b, i) {
      var k = b.getAttribute('data-k');
      var alvo = resultados[k].principal;
      if (!nova || k === nova) { b.textContent = moeda(0); setTimeout(function () { rolar(b, alvo, 1500); }, nova ? 0 : i * 140); }
    });
    rolar(el('rec-total-valor'), soma, 2000);
    var leg = { n: chaves.length, r: REGIMES[g.regime], m: g.meses };
    el('rec-total-legenda').textContent = (chaves.length === 1 ? F('1 tese simulada, regime: {r}, período de até {m} meses.', leg) : F('{n} teses simuladas, regime: {r}, período de até {m} meses.', leg)) +
      ' ' + T('Valores sem correção pela Selic, que o escritório aplica na análise. Mera estimativa, sem análise aprofundada e sem promessa de resultado.');
  }

  /* ---------- relatório por e-mail: ao escritório, com cópia ao consulente ---------- */
  var envio = el('rec-envio'), servico = envio.getAttribute('data-servico') || '';
  function texto(id) { return String(el(id).value || '').trim(); }
  function relatorio() {
    var g = gerais(), hoje = new Date().toLocaleDateString(loc), chaves = Object.keys(resultados);
    var soma = chaves.reduce(function (a, k) { return a + resultados[k].principal; }, 0), d = ident();
    var l = [T('RECUPERAÇÃO DE ATIVOS FISCAIS: ANÁLISE PRÉVIA E MERA ESTIMATIVA'), F('Data: {d}', { d: hoje }), '',
      F('Responsável: {n} | CPF: {c} | Cargo: {g}', { n: d.nome, c: d.cpf, g: d.cargo }), F('Telefone: {t} | E-mail: {e}', { t: d.tel, e: d.email }),
      F('Empresa: {e} | CNPJ: {c}', { e: d.empresa, c: d.cnpj }),
      F('Regime: {r} | Setor: {s} | Período: até {m} meses', { r: REGIMES[g.regime], s: SETOR[g.setor], m: g.meses }), ''];
    var p = g.p;
    l.push(T('PERFIL DA EMPRESA'), F('Atividade: {a}', { a: p.pctServ > 0 && p.pctServ < 100 ? F('{a} ({p} de serviços)', { a: ATIV[p.atividade], p: pct(p.pctServ) }) : ATIV[p.atividade] }),
      p.fatAnual ? F('Faturamento de 12 meses: {a} | média mensal: {m}', { a: moeda(p.fatAnual), m: moeda(p.fatMes) }) : T('Faturamento de 12 meses: não informado'),
      p.folha ? F('Folha por mês: {v}', { v: moeda(p.folha) }) : T('Folha por mês: não informada'));
    tributos(g).forEach(function (x) { l.push(F('{t} por mês: {v}', { t: x[0], v: x[1] })); });
    l.push(F('Vende ou presta serviços a órgãos públicos: {v}', { v: PUBL[p.publico] }),
      F('Prejuízo fiscal ou base negativa: {v}', { v: PREJ[p.prejuizo] + (p.prejValor ? ' (' + moeda(p.prejValor) + ')' : '') }),
      F('Parcelamento ou transação: {v}', { v: PARC[p.parcel] }),
      F('Incentivos fiscais: {v}', { v: (p.incentivos.length ? p.incentivos.map(function (k) { return INCE[k]; }).join('; ') : T('nenhum informado')) + (p.incentivoQual ? ' (' + p.incentivoQual + ')' : '') }));
    var po = pontos(g);
    if (po.length) { l.push('', T('PONTOS DE ENQUADRAMENTO')); po.forEach(function (x) { l.push('- ' + x); }); }
    l.push('', T('ESTIMATIVAS POR TESE'));
    chaves.forEach(function (k) {
      var r = resultados[k];
      l.push('> ' + r.titulo + ': ' + moeda(r.principal));
      r.linhas.forEach(function (x) { l.push('   ' + x[0] + ': ' + x[1]); });
    });
    l.push('', F('TOTAL ESTIMADO, SEM CORREÇÃO PELA SELIC E SEM ANÁLISE APROFUNDADA: {v}', { v: moeda(soma) }), '',
      F('Busca profunda de ações e processos pedida: {v}', { v: el('env-busca').checked ? T('sim') : T('não') }), '',
      F('AVISO: {a}', { a: AVISO }) + ' ' + T('Este relatório é análise prévia e mera estimativa: não é consulta formal e não substitui a outorga de procuração.'),
      F('PROTEÇÃO DE DADOS: os dados acima foram informados pelo responsável e enviados somente por este e-mail, a ele e ao escritório, apenas para esta estimativa (Lei nº 13.709/2018, arts. 6º, III, e 7º, I e V). A eliminação pode ser pedida a qualquer momento em {e}.', { e: ESCRITORIO }),
      '', 'Fernando Pinto Advogados | ' + ESCRITORIO);
    return l.join('\n');
  }
  envio.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var d = ident(), email = d.email;
    var ok = !identErros().length && el('env-aceite').checked;
    el('env-erro').hidden = !!ok; el('env-ok').hidden = true;
    if (!ok) return;
    var assunto = F('Recuperação de ativos fiscais: estimativa de {e}', { e: d.empresa }), corpo = relatorio();
    if (servico) {
      // envio automático, quando houver um serviço de e-mail configurado em data-servico
      fetch(servico, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ para: email, copia: ESCRITORIO, assunto: assunto, texto: corpo }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { el('env-ok').textContent = j && j.ok ? T('O relatório foi enviado para o seu e-mail e para o escritório.') : T('Não foi possível enviar agora. Tente de novo mais tarde.'); el('env-ok').hidden = false; })
        .catch(function () { el('env-ok').textContent = T('Não foi possível enviar agora. Tente de novo mais tarde.'); el('env-ok').hidden = false; });
      return;
    }
    window.location.href = 'mailto:' + encodeURIComponent(email).replace('%40', '@') + '?cc=' + ESCRITORIO + '&subject=' + encodeURIComponent(assunto) + '&body=' + encodeURIComponent(corpo);
    el('env-ok').hidden = false;
  });
})();
