/* Assistente do site (robô FP IA), disponível em todas as páginas o tempo todo, e quadros de uso do Monitor.
   Sem a ponte de IA, funciona só no navegador: não usa serviço externo, não grava nem envia o que o visitante escreve,
   e a base de respostas é a legislação resumida no Monitor jurídico (monitor/dados.json), lida só quando alguém pergunta.
   Com a ponte de IA ligada (PARAMETROS.ia), as perguntas vão à IA e, com o nome e o telefone informados pelo visitante,
   cada pergunta e resposta é guardada na conta Cloudflare do escritório para revisão da equipe (pedido de 17/12/2026).
   Regras (pedido do escritório, 16/12/2026):
   - respostas básicas, em linhas gerais, sem análise de caso nem estratégia;
   - pergunta complexa ou que pede resposta assertiva: informa que exige outorga e convida a falar com o time;
   - a partir da 2ª pergunta jurídica: aviso do Código de Ética e Disciplina da OAB (art. 42, I) e abre o contato;
   - toda resposta termina com o convite para falar com o time;
   - nunca cita clientes (a base é só o Monitor, que já preserva o sigilo).
   Para ajustar o comportamento, mude os PARAMETROS abaixo. */
(function () {
  'use strict';
  var d = document, w = window;
  if (!/^pt/i.test(d.documentElement.lang || 'pt')) return; // por ora, só nas páginas em português

  var PARAMETROS = {
    nome: 'Qia',
    pedirDados: true,            // antes da primeira resposta jurídica, pede nome e telefone e avisa sobre o sigilo e a revisão pela equipe
    intervaloGancho: 16000,      // ms entre um balão de pergunta (gancho) e o próximo, ao lado do robô
    perguntasLivres: 2,          // perguntas jurídicas respondidas antes do direcionamento (aviso de ética e contato na 3ª)
    abrirContatoNoAviso: true,   // no aviso de ética, já abre a janela de contato
    esperaContato: 1400,         // ms até abrir o contato depois do aviso
    maxCaracteres: 280,
    maxPalavrasBasica: 32,       // pergunta mais longa que isso é tratada como complexa
    pontuacaoMinima: 4,          // aderência mínima entre a pergunta e um informe do Monitor
    frasesResumo: 2,             // frases do resumo usadas na resposta básica
    emailPadrao: 'fernandopinto@fernandopintoadv.com.br',
    emailFiscal: 'fiscal@fernandopintoadv.com.br',
    codigoEtica: 'https://www.oab.org.br/leisnormas/legislacao/resolucoes/02-2015',
    // IA (opcional): endereço da ponte em servidor/assistente-ia.js. Vazio = só as respostas locais.
    // Mesmo com a IA ligada, as regras abaixo continuam: pergunta complexa = outorga; 3ª pergunta = direcionamento ao time com o aviso de ética.
    ia: 'https://assistente-ia.fernandopinto.workers.dev/',
    // sinais de pergunta complexa, sobre caso concreto ou que pede resposta assertiva (texto já sem acentos)
    complexas: [
      /\b(meu|minha|meus|minhas|nosso|nossa|nossos|nossas|comigo|conosco)\b/,
      /\b(devo|deveria|devemos|posso|podemos|consigo|conseguimos|vale a pena|compensa|recomenda|aconselha|sugere|indica)\b/,
      /\b(o que (eu |nos )?(faco|fazemos|fazer)|como (eu |nos )?(faco|fazemos|proceder)|qual a melhor|melhor caminho|estrategia)\b/,
      // sinais de caso concreto ou de pedido de certeza; temas gerais (execução, multa, recurso, tese) ficam liberados para resposta em linhas gerais
      /\b(quanto (eu |nos )?(vou|vamos|devo|devemos|pago|pagamos|pagaria)|calcul\w*|chances?|garant(e|ir|em|ido)|certeza|fui (autuad|intimad|citad|executad)\w*|fomos (autuad|intimad|citad|executad)\w*|processo n|cnpj|cpf|parecer|minuta|peticao)\b/,
      /\d{5,}/
    ]
  };

  // ganchos: perguntas que aparecem num balão ao lado do robô; o clique abre a conversa com a pergunta
  var GANCHOS = [
    ['Sua empresa já sabe o que muda com a CBS e o IBS?', 'O que muda para as empresas com a CBS e o IBS da Reforma Tributária?'],
    ['Dívida com a União? Entenda a transação tributária.', 'Como funciona a transação tributária com a PGFN?'],
    ['Lucro Real, Presumido ou Simples: qual a diferença?', 'Qual a diferença entre Lucro Real, Lucro Presumido e Simples Nacional?'],
    ['Créditos de PIS e Cofins: o que a empresa pode aproveitar?', 'Quais créditos de PIS e Cofins a empresa no regime não cumulativo pode aproveitar?'],
    ['Vende ou presta serviço para o exterior?', 'Quais tributos incidem na exportação de serviços?'],
    ['Holding familiar: para que serve?', 'O que é uma holding familiar e para que serve?'],
    ['Investimento estrangeiro no Brasil: o que a lei exige?', 'Quais registros a lei exige para o investimento estrangeiro direto no Brasil?'],
    ['Recebeu um auto de infração? Veja o que a lei prevê.', 'Quais são os prazos e as etapas de defesa contra um auto de infração federal?'],
    ['Verbas da folha: quais têm contribuição?', 'Quais verbas da folha de pagamento têm ou não contribuição previdenciária patronal?'],
    ['Crédito de ação judicial: como compensar?', 'Como funciona a compensação de crédito de ação judicial transitada em julgado?'],
    ['Terço de férias: o que o STF decidiu?', 'O que o STF decidiu sobre a contribuição no terço de férias (Tema 985)?'],
    ['Dívida ativa da União: Edital PGFN 6/2026.', 'Como funciona a transação do Edital 6/2026 da PGFN?', '2027-01-29T22:00:00Z'],
    ['Licitação: prazos de impugnação e recurso.', 'Quais os prazos para impugnar o edital e recorrer na licitação pela Lei 14.133?'],
    ['Sua empresa tem programa de integridade? Faça o raio-x.', 'Fazer o raio-x de integridade']
  ].filter(function (g) { return !g[2] || Date.parse(g[2]) > Date.now(); });

  // ---------------------------------------------------------------- utilidades
  var src = (d.currentScript && d.currentScript.src) || '';
  var raiz = src.replace(/assets\/robo-[^\/]*\.js.*$/, '');
  var caminho = location.pathname;
  var noInforme = /\/monitor\/[^\/]+\.html$/.test(caminho);
  var noMonitor = /\/monitor\.html$/.test(caminho);
  var naInicial = !!d.querySelector('#monitor .eixos') && !noMonitor;
  var idInforme = noInforme ? caminho.split('/').pop().replace(/\.html$/, '') : '';
  var reduzir = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, cls, txt) {
    var e = d.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function norm(t) {
    return (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  var VAZIAS = ('para pela pelo pelos pelas com sem que qual quais como onde quando sobre esse essa este esta isso isto ' +
    'aquele aquela uma umas uns dos das nos nas nao sim por mais menos muito muita entre ate apos sua seu suas seus ' +
    'ser sao foi era ter tem tenho temos vai vou pode podem caso cada ainda tambem entao assim aqui').split(' ');
  function palavras(t) {
    return norm(t).split(' ').filter(function (p) { return p.length > 2 && VAZIAS.indexOf(p) < 0; });
  }
  // Corta o texto em frases sem quebrar em abreviações comuns em textos jurídicos (art., inc., nº., p. ex.).
  function frases(t, n) {
    var pedacos = (t || '').match(/[^.!?]+(?:[.!?]+|$)/g) || [t || ''], f = [];
    pedacos.forEach(function (x) {
      var ant = f[f.length - 1];
      var junta = ant && (/(^|[\s(])(art|arts|inc|incs|al|par|n|nº|p|ex|fls|cf|v|min|rel|dec|res)\.$/i.test(ant.trim()) || !/^\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9"“(]/.test(x));
      if (junta) f[f.length - 1] += x; else f.push(x);
    });
    return f.slice(0, n).join('').trim();
  }

  function emailDa(area) { return area === 'Fiscal' ? PARAMETROS.emailFiscal : PARAMETROS.emailPadrao; }

  // Abre a janela de contato do próprio site (mesmo caminho dos botões "Contato")
  function abrirContato(assunto, area) {
    var a = el('a', 'js-contato');
    a.href = 'mailto:' + emailDa(area) + '?subject=' + encodeURIComponent(assunto || 'Contato pelo site');
    a.hidden = true;
    d.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 0);
    if (!d.getElementById('contato-dialogo')) location.href = raiz + 'index.html#contato';
  }

  // ---------------------------------------------------------------- base do Monitor
  var base = null, carregando = null, fichas = null;
  // Fichas conferidas em fonte oficial (assets/robo-base-1.json, rodadas de melhoria de 21/12/2026): respostas detalhadas,
  // com as nuances, prazos e fontes, usadas antes do Monitor. Ficha com data "ate" sai do ar sozinha depois dessa data.
  function carregarFichas() {
    if (fichas) return Promise.resolve(fichas);
    return fetch(raiz + 'assets/robo-base-1.json?v=1', { cache: 'no-cache' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var agora = Date.now();
        j.fichas = (j.fichas || []).filter(function (f) { return !f.ate || Date.parse(f.ate) > agora; }).map(function (f) {
          f.re = (f.chaves || []).map(function (x) { return new RegExp(x); });
          f.rePeso = (f.peso || []).map(function (x) { return new RegExp(x); });
          return f;
        });
        (j.verbas || []).forEach(function (v) { v.re = v.chaves.map(function (x) { return new RegExp(x); }); });
        fichas = j;
        return fichas;
      })
      .catch(function () { fichas = { fichas: [], verbas: [] }; return fichas; });
  }
  function acharFicha(pergunta) {
    if (!fichas) return null;
    var n = norm(pergunta), melhor = null, nota = 0;
    fichas.fichas.forEach(function (f) {
      var s = f.re.filter(function (re) { return re.test(n); }).length;
      if (!s) return;
      s += 2 * f.rePeso.filter(function (re) { return re.test(n); }).length;
      if (s > nota) { nota = s; melhor = f; }
    });
    // uma verba específica da folha leva à ficha das verbas, salvo se outra ficha tiver aderência maior
    var vs = verbasDa(pergunta);
    if (vs.length && vs.length < fichas.verbas.length && (!melhor || nota < 3 || melhor.id === 'exclusao-base')) {
      var fv = fichas.fichas.filter(function (f) { return f.id === 'verbas-da-folha'; })[0];
      if (fv && !(melhor && melhor.id === 'tema-985-terco-de-ferias')) return fv;
    }
    return melhor;
  }
  function verbasDa(pergunta) {
    if (!fichas) return [];
    var n = norm(pergunta);
    return fichas.verbas.filter(function (v) { return v.re.some(function (re) { return re.test(n); }); });
  }
  function temaCompensacao(pergunta) {
    return /\b(compens\w*|per ?dcomp|dcomp|restitui\w*|ressarci\w*|habilita\w* de credito|credito\w* (tributari|fiscal|fiscais|judicia|de pis|de cofins|previdenciari)\w*)\b/.test(norm(pergunta));
  }
  function carregarBase() {
    carregarFichas();
    if (base) return Promise.resolve(base);
    if (carregando) return carregando;
    carregando = fetch(raiz + 'monitor/dados.json', { cache: 'no-cache' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        base = (j.registros || []).map(function (r) {
          return {
            id: r.id, titulo: r.titulo, resumo: r.resumo, area: r.area, orgao: r.orgao, fundamentacao: r.fundamentacao || [],
            cautela: r.favoravel === false,
            t: palavras(r.titulo), m: palavras((r.temas || []).join(' ') + ' ' + r.area + ' ' + r.orgao), r: palavras(r.resumo)
          };
        });
        return base;
      })
      .catch(function () { base = []; return base; });
    return carregando;
  }
  function aderencia(pp, r) {
    var s = 0;
    pp.forEach(function (p) {
      var raizP = p.slice(0, 5);
      function tem(lista) { return lista.some(function (q) { return q === p || (raizP.length >= 5 && q.indexOf(raizP) === 0); }); }
      if (tem(r.t)) s += 3; else if (tem(r.m)) s += 3; else if (tem(r.r)) s += 1;
    });
    return s;
  }
  function melhorInforme(pergunta) {
    var pp = palavras(pergunta), melhor = null, nota = 0;
    (base || []).forEach(function (r) { var n = aderencia(pp, r); if (n > nota) { nota = n; melhor = r; } });
    return nota >= PARAMETROS.pontuacaoMinima ? melhor : null;
  }

  // ---------------------------------------------------------------- perguntas sobre o uso do site (não contam)
  var SITE = [
    { chaves: /\b(usar o site|como usar|navegar|o site|plataforma|menu)\b/, texto: 'O site tem quatro partes principais:',
      itens: [['Atuação', 'index.html#atuacao', 'as frentes B2B e B2G do escritório'],
              ['Temas', 'temas.html', '69 situações recorrentes nas empresas, com base legal'],
              ['Monitor jurídico', 'monitor.html', 'informes com o que mudou e como aplicar'],
              ['Contato', '#contato', 'WhatsApp ou e-mail, sob sigilo profissional']] },
    { chaves: /\b(o que e o monitor|monitor juridico|monitor|radar|alertas)\b/,
      texto: 'O Monitor jurídico é um breviário de informações selecionadas que impactam o setor empresarial e o contribuinte. Cada informe mostra o que mudou, como aplicar e as fontes oficiais.',
      itens: [['Abrir o Monitor', 'monitor.html', 'histórico, filtros e alertas']] },
    { chaves: /\b(contato|whatsapp|zap|email|e mail|telefone|ligar|atendimento|endereco)\b/,
      texto: 'Você pode falar com o time pelo WhatsApp ou por e-mail. O escritório fica em Recife (Boa Viagem) e em Natal (Tirol).', contato: true },
    { chaves: /\b(idioma|ingles|english|espanhol|frances|russo|traducao)\b/,
      texto: 'O site está em português, inglês, russo, espanhol e francês. A troca de idioma fica no alto da página.' },
    { chaves: /\b(atuacao|areas de atuacao|servicos|b2b|b2g|o escritorio|quem sao|equipe)\b/,
      texto: 'O escritório atua em advocacia empresarial estratégica, B2B e B2G: fiscal, societário, contratos, contencioso, regulatório, licitações e contratos públicos, entre outras áreas.',
      itens: [['Ver a atuação', 'index.html#atuacao', 'frentes e áreas'], ['Ver os temas', 'temas.html', 'situações por área']] }
  ];
  function sobreOSite(pergunta) {
    var n = norm(pergunta);
    if (palavras(pergunta).length > 8) return null;
    for (var i = 0; i < SITE.length; i++) if (SITE[i].chaves.test(n)) return SITE[i];
    return null;
  }
  // Folha de pagamento e recuperação de tributos (pedido do escritório, 21/12/2026): toda resposta sobre esses temas
  // termina com o alerta abaixo, no bate-papo, sobre ofertas que tratam o assunto como simples (sem página fixa no site).
  var TEMA_FOLHA = /\b(folha|folhas de pagamento|reparametriza\w*|contribu\w* previdenciari\w*|inss|previdenciari\w*|verbas? (indenizatori|trabalhist|salaria)\w*|terco de ferias|aviso previo|salario.maternidade|rat|fap|contribuic\w* (a|para|de) terceiros|desoneracao|recupera\w* (de )?(credito|tributo|ativo|imposto)\w*|credito\w* (tributari|fiscal|fiscais|previdenciari)\w*|compensac\w*|restitui\w*|per.?dcomp|dcomp|indebito)\b/;
  var CANAIS = [
    ['Ouvidoria da Receita Federal', 'https://www.gov.br/receitafederal/pt-br/canais_atendimento/ouvidoria'],
    ['Fiscalização da OAB (exercício ilegal da advocacia)', 'https://fiscalizacao.oab.org.br/home/denuncie'],
    ['Cadastro Nacional da OAB', 'https://consulta.oab.org.br/']
  ];
  function temaFolha(pergunta) { return TEMA_FOLHA.test(norm(pergunta)); }
  function alertaFolha(m) {
    var a = el('div', 'robo-alerta');
    p(a, 'O escritório já orienta seus clientes sobre esse risco há anos. Aproveitando a sua consulta: cuidado com o que é oferecido nas redes sociais como se a recuperação de tributos ou a reparametrização da folha fosse algo simples. Não é, e os riscos podem ser irreparáveis, da multa qualificada de 100% a 150% (Lei nº 9.430/1996, art. 44, § 1º) a processo por crime contra a ordem tributária (Lei nº 8.137/1990, art. 1º).');
    p(a, 'Se suspeitar que alguma empresa oferece serviços privativos da advocacia ou soluções sem base legal, apure, consulte e denuncie:');
    var ul = el('ul');
    CANAIS.forEach(function (c) { var li = el('li'); var x = link(li, c[0], c[1]); x.target = '_blank'; x.rel = 'noopener'; ul.appendChild(li); });
    a.appendChild(ul);
    m.appendChild(a);
  }

  function complexa(pergunta) {
    var n = norm(pergunta);
    if (palavras(pergunta).length > PARAMETROS.maxPalavrasBasica) return true;
    return PARAMETROS.complexas.some(function (re) { return re.test(n); });
  }

  // ---------------------------------------------------------------- marca do robô: FPai (só a cabeça: robô quântico dourado, visor com o rosto
  // e a plaqueta "FPai" na base). Em 17/12/2026, a pedido do titular, saíram o corpo, os braços e as pernas (brancos, grandes demais
  // e sem contraste com o site) e o rosto ganhou expressões: sorri, ri, pisca um olho, se espanta, espia e pensa.
  // Os gradientes ficam num SVG próprio, sempre renderizado, para servirem a todas as cópias do desenho.
  var DEFS = '<svg class="fpia-defs" aria-hidden="true" focusable="false" width="0" height="0"><defs>' +
    '<linearGradient id="fpia-placa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#effde8"/><stop offset=".38" stop-color="#b6e8a0"/><stop offset=".78" stop-color="#6fc160"/><stop offset="1" stop-color="#3aa463"/></linearGradient>' +
    '<linearGradient id="fpia-terno" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f1f3f5"/><stop offset="1" stop-color="#d4dae0"/></linearGradient>' +
    '<radialGradient id="fpia-led" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#eafff0"/><stop offset=".45" stop-color="#7dffa6"/><stop offset="1" stop-color="#2f9e57"/></radialGradient>' +
    '<linearGradient id="fpia-ouro" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a4e12"/><stop offset=".3" stop-color="#e9be55"/><stop offset=".55" stop-color="#fff1b8"/><stop offset=".8" stop-color="#c89232"/><stop offset="1" stop-color="#6b4510"/></linearGradient>' +
    '<radialGradient id="fpia-vidro" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#1d3a2a"/><stop offset="1" stop-color="#05080a"/></radialGradient>' +
    '<linearGradient id="fpia-vidro-corpo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eaf7fa" stop-opacity=".85"/><stop offset=".45" stop-color="#c9d9e6" stop-opacity=".55"/><stop offset="1" stop-color="#d6cdea" stop-opacity=".7"/></linearGradient>' +
    '<linearGradient id="fpia-vidro-placa" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a9bccb" stop-opacity=".7"/><stop offset=".35" stop-color="#e6f3f7" stop-opacity=".75"/><stop offset=".55" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".8" stop-color="#d9d0ea" stop-opacity=".7"/><stop offset="1" stop-color="#9fb2c4" stop-opacity=".7"/></linearGradient>' +
    '<linearGradient id="fpia-vidro-topo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".5" stop-color="#dceef4" stop-opacity=".7"/><stop offset="1" stop-color="#e4dcf2" stop-opacity=".75"/></linearGradient>' +
    '<linearGradient id="fpia-vidro-ouro" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a8741c" stop-opacity=".85"/><stop offset=".3" stop-color="#e9be55" stop-opacity=".85"/><stop offset=".55" stop-color="#fff3c4" stop-opacity=".95"/><stop offset=".8" stop-color="#d9a640" stop-opacity=".85"/><stop offset="1" stop-color="#8a5c16" stop-opacity=".85"/></linearGradient>' +
    '<linearGradient id="fpia-vidro-ouro-topo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6d2" stop-opacity=".95"/><stop offset=".5" stop-color="#f2cf6c" stop-opacity=".8"/><stop offset="1" stop-color="#d9a640" stop-opacity=".85"/></linearGradient>' +
    '<radialGradient id="fpia-qb-esfera" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#f1eeff"/><stop offset=".28" stop-color="#a99cff"/><stop offset=".62" stop-color="#5b49d6"/><stop offset="1" stop-color="#1b1548"/></radialGradient>' +
    '<radialGradient id="fpia-qb-nucleo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="fpia-qb-rubi" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#ffe3e6"/><stop offset=".28" stop-color="#ff6b7d"/><stop offset=".62" stop-color="#a3243a"/><stop offset="1" stop-color="#3a0a16"/></radialGradient>' +
    '<radialGradient id="fpia-qb-prata" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".28" stop-color="#c9cfd8"/><stop offset=".62" stop-color="#6c7583"/><stop offset="1" stop-color="#232830"/></radialGradient>' +
    '<radialGradient id="fpia-qb-ouro" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#fff4cf"/><stop offset=".28" stop-color="#f0c95a"/><stop offset=".62" stop-color="#a47a1c"/><stop offset="1" stop-color="#3d2a06"/></radialGradient>' +
    '<linearGradient id="fpia-perola-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#eef0f5"/><stop offset=".75" stop-color="#e2dcef"/><stop offset="1" stop-color="#c9d2de"/></linearGradient>' +
    '<linearGradient id="fpia-deco-ouro" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5f17"/><stop offset=".35" stop-color="#e2bd5e"/><stop offset=".55" stop-color="#fff0bf"/><stop offset=".8" stop-color="#c9963a"/><stop offset="1" stop-color="#7a5212"/></linearGradient>' +
    '<radialGradient id="fpia-visor-g" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#1f2d4a"/><stop offset="1" stop-color="#070b16"/></radialGradient>' +
    '<linearGradient id="fpia-aco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa1ab"/><stop offset=".22" stop-color="#e9ebee"/><stop offset=".5" stop-color="#c4c9d0"/><stop offset=".78" stop-color="#eef0f2"/><stop offset="1" stop-color="#8f96a0"/></linearGradient>' +
    '<linearGradient id="fpia-aco-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3f4f6"/><stop offset=".55" stop-color="#d3d7dd"/><stop offset="1" stop-color="#a9afb8"/></linearGradient>' +
    '<clipPath id="fpia-qb-corte"><circle cx="32" cy="13.6" r="11.5"/></clipPath>' +
    '</defs></svg>';
  var MONOGRAMA = 'M0 0 L72 0 L84 12 L12 12 L12 57 L0 45 Z M24 24 L84 24 L84 60 L36 60 L36 81 L24 69 L24 48 L72 48 L72 36 L24 36 Z';
  function mola(x) {   // mola de cobre entre o segundo e o terceiro andar da cabeça
    var t = 'M' + x + ' 27.6', y = 27.6, k;
    for (k = 0; k < 5; k++) { t += 'Q' + (x + (k % 2 ? -1.6 : 1.6)) + ' ' + (y + .74).toFixed(2) + ' ' + x + ' ' + (y + 1.48).toFixed(2); y += 1.48; }
    return '<path class="fpia-mola" d="' + t + '"/>';
  }
  function olho(lado, x) {   // olho aberto (led com brilho) e olho em arco, de quem sorri; o CSS mostra um ou outro
    return '<g class="fpia-olho fpia-olho-' + lado + '"><g class="fpia-olho-n"><circle class="fpia-halo" cx="' + x + '" cy="14" r="3"/>' +
      '<g class="fpia-pupila"><ellipse class="fpia-led" cx="' + x + '" cy="14" rx="2.7" ry=".6"/><circle class="fpia-brilho-olho" cx="' + x + '" cy="14.2" r=".5"/></g></g>' +
      '<path class="fpia-olho-arco" d="M' + (x - 2.6) + ' 15.3Q' + x + ' 11.3 ' + (x + 2.6) + ' 15.3"/></g>';
  }
  // 24/12/2026: a assistente passa a ser a Qia, a imagem que Fernando mandou (assets/qia-2.webp, com o pescoço um pouco mais largo, a pedido dele): rosto branco, olhos verdes,
  // sorriso e estrutura dourada. Por cima da imagem, só o que se mexe: pálpebras que piscam, olhos que sorriem, piscadela,
  // e a boca, que se abre num sorriso, ri, faz "o" de espanto, entorta de curiosidade e se fecha pensando (classes fpia-h-*).
  function olhoQia(lado, cx) {
    var x0 = cx - 76, x1 = cx + 76;
    return '<g class="fpia-q-olho fpia-q-olho-' + lado + '">' +
      '<path class="fpia-q-palpebra" d="M' + x0 + ' 490Q' + cx + ' 448 ' + x1 + ' 490Q' + cx + ' 546 ' + x0 + ' 490Z"/>' +
      '<path class="fpia-q-linha" d="M' + (x0 + 6) + ' 492Q' + cx + ' 514 ' + (x1 - 6) + ' 492"/>' +
      '<path class="fpia-q-sorri" d="M' + x0 + ' 512Q' + cx + ' 478 ' + x1 + ' 512L' + x1 + ' 524L' + x0 + ' 524Z"/>' +
      '</g>';
  }
  var MARCA = '<svg class="fpia fpia-qia" viewBox="0 0 1254 1254" aria-hidden="true" focusable="false">' +
    '<defs><radialGradient id="fpia-q-pele" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#e6e2e3"/><stop offset=".7" stop-color="#dbd5d6"/><stop offset="1" stop-color="#cfc8c9"/></radialGradient>' +
    '</defs>' +
    '<g class="fpia-corpo"><g class="fpia-cabeca">' +
      '<image class="fpia-q-imagem" href="' + raiz + 'assets/qia-2.webp" x="0" y="0" width="1254" height="1254"/>' +
      '<g class="fpia-q-rosto">' + olhoQia('e', 487) + olhoQia('d', 757) +
        // bocas desenhadas por cima: um retalho de pele (qia-1-boca.webp) cobre o sorriso da imagem só quando outra boca aparece
        '<image class="fpia-q-cobre" href="' + raiz + 'assets/qia-1-boca.webp" x="470" y="660" width="310" height="135"/>' +
        '<g class="fpia-q-boca fpia-q-boca-feliz"><path class="fpia-q-labio" d="M512 690Q623 790 734 690Q690 752 623 754Q556 752 512 690Z"/><path class="fpia-q-dentro" d="M530 698Q623 768 716 698Q623 726 530 698Z"/><path class="fpia-q-dentes" d="M548 702Q623 730 698 702Q623 716 548 702Z"/></g>' +
        '<g class="fpia-q-boca fpia-q-boca-ri"><path class="fpia-q-labio" d="M512 688Q623 812 734 688Q690 770 623 772Q556 770 512 688Z"/><path class="fpia-q-dentro" d="M530 696Q623 790 716 696Q623 730 530 696Z"/><path class="fpia-q-dentes" d="M548 700Q623 734 698 700Q623 718 548 700Z"/></g>' +
        '<g class="fpia-q-boca fpia-q-boca-o"><ellipse class="fpia-q-labio" cx="623" cy="722" rx="34" ry="38"/><ellipse class="fpia-q-dentro" cx="623" cy="722" rx="20" ry="25"/></g>' +
        '<g class="fpia-q-boca fpia-q-boca-curioso"><path class="fpia-q-labio" d="M560 726Q630 734 706 700Q672 744 626 746Q582 746 560 726Z"/><path class="fpia-q-traco" d="M560 726Q632 734 706 700"/></g>' +
        '<g class="fpia-q-boca fpia-q-boca-pensa"><path class="fpia-q-labio" d="M580 724Q623 714 666 724Q646 742 623 742Q600 742 580 724Z"/><path class="fpia-q-traco" d="M580 724Q623 716 666 724"/></g>' +
      '</g>' +
    '</g></g></svg>';

  // ---------------------------------------------------------------- painel de conversa
  var botao = el('button', 'robo-botao');
  botao.type = 'button';
  botao.setAttribute('aria-label', 'Abrir a Qia, assistente do site');
  botao.setAttribute('aria-expanded', 'false');
  botao.setAttribute('aria-controls', 'robo-painel');
  botao.innerHTML = MARCA + '<span class="robo-dica">Pergunte à Qia</span>';

  var painel = el('section', 'robo-painel');
  painel.id = 'robo-painel';
  painel.hidden = true;
  painel.setAttribute('aria-label', PARAMETROS.nome);
  painel.innerHTML =
    '<header class="robo-cabeca"><span class="robo-avatar">' + MARCA + '</span>' +
    '<p><b>' + PARAMETROS.nome + '</b><span>Empresarial, fiscal e internacional, com base na lei</span></p>' +
    '<button type="button" class="robo-fechar" aria-label="Fechar o assistente"></button></header>' +
    '<div class="robo-conversa" role="log" aria-live="polite"></div>' +
    '<div class="robo-sugestoes"></div>' +
    '<form class="robo-forma" autocomplete="off"><label class="robo-oculto" for="robo-campo">Sua pergunta</label>' +
    '<input id="robo-campo" type="text" maxlength="' + PARAMETROS.maxCaracteres + '" placeholder="Escreva sua pergunta" enterkeyhint="send">' +
    '<button type="submit" aria-label="Enviar"></button></form>' +
    '<p class="robo-nota">' + (PARAMETROS.ia
      ? 'Conversa em sigilo. Respostas automáticas de IA, de caráter informativo (Provimento nº&nbsp;205/2021 do CFOAB), que não refletem necessariamente a posição do escritório. As perguntas e respostas, com seu nome e telefone, são encaminhadas aos responsáveis pelo site, que podem revisar a conversa.'
      : 'Respostas automáticas, de caráter informativo (Provimento nº&nbsp;205/2021 do CFOAB). O que você escreve fica só no seu navegador: não é gravado nem enviado.') + '</p>';

  var conversa, sugestoes, campo, iniciado = false;
  var juridicas = +(sessionStorage.getItem('robo-juridicas') || 0);
  var dados = null, pendente = null;
  try { dados = JSON.parse(sessionStorage.getItem('robo-dados') || 'null'); } catch (e) { dados = null; }
  var sessao = sessionStorage.getItem('robo-sessao');
  if (!sessao) { sessao = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); sessionStorage.setItem('robo-sessao', sessao); }

  // registro: cada pergunta e resposta, com nome e telefone, vai para a conta Cloudflare do escritório (revisão da equipe)
  function registrar(pergunta, resposta) {
    if (!PARAMETROS.ia || !w.fetch || !dados) return;
    try {
      fetch(PARAMETROS.ia.replace(/\/?$/, '/') + 'registro', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessao: sessao, nome: dados.nome, telefone: dados.telefone, pagina: location.pathname, pergunta: pergunta, resposta: resposta }) })
        .catch(function () {});
    } catch (e) {}
  }
  function pedirDados() {
    fala('robo', function (m) {
      p(m, 'Antes de responder, quero saber com quem eu falo. Pode me dizer seu nome e telefone?');
      p(m, 'Esta conversa é sigilosa. As perguntas e respostas serão encaminhadas aos responsáveis pelo nosso site, que poderão revisar tudo o que foi conversado e retornar a você.').className = 'robo-sigilo';
      var f = el('form', 'robo-dados'); f.setAttribute('autocomplete', 'on'); f.noValidate = true;
      f.innerHTML = '<label>Nome<input name="nome" type="text" autocomplete="name" maxlength="80" required></label>' +
        '<label>Telefone ou WhatsApp<input name="telefone" type="tel" autocomplete="tel" inputmode="tel" maxlength="24" required></label>' +
        '<p class="robo-erro" hidden></p><button type="submit">Começar a conversa</button>';
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var nome = f.nome.value.trim().replace(/\s+/g, ' '), tel = f.telefone.value.trim(), dig = tel.replace(/\D/g, '');
        var erro = f.querySelector('.robo-erro');
        if (nome.length < 2) { erro.textContent = 'Escreva o seu nome.'; erro.hidden = false; f.nome.focus(); return; }
        if (dig.length < 10 || dig.length > 15) { erro.textContent = 'Confira o telefone, com DDD (ou código do país).'; erro.hidden = false; f.telefone.focus(); return; }
        dados = { nome: nome.slice(0, 80), telefone: tel.slice(0, 24) };
        sessionStorage.setItem('robo-dados', JSON.stringify(dados));
        f.remove();
        fala('robo', 'Obrigado, ' + dados.nome.split(' ')[0] + '! Vamos lá.');
        registrar('[início da conversa]', 'Nome e telefone informados; aviso de sigilo e revisão exibido.');
        var q = pendente; pendente = null;
        if (q) responder(q); else setTimeout(function () { campo.focus({ preventScroll: true }); }, 30);
      });
      m.appendChild(f);
      setTimeout(function () { f.nome.focus({ preventScroll: true }); }, 60);
    });
  }

  function rolar() { conversa.scrollTop = conversa.scrollHeight; }
  function fala(quem, montar) {
    var m = el('div', 'robo-msg' + (quem === 'eu' ? ' eu' : ''));
    if (typeof montar === 'string') m.textContent = montar; else montar(m);
    conversa.appendChild(m);
    rolar();
    return m;
  }
  function digitando(depois) {
    var t = fala('robo', function (m) { m.classList.add('digitando'); m.innerHTML = '<i></i><i></i><i></i>'; m.setAttribute('aria-label', 'Escrevendo'); });
    humor('pensa');
    setTimeout(function () { t.remove(); humor('feliz', 2200); depois(); }, reduzir ? 150 : 650);
  }
  function digitandoAte(promessa) {
    return new Promise(function (ok) {
      var t = fala('robo', function (m) { m.classList.add('digitando'); m.innerHTML = '<i></i><i></i><i></i>'; m.setAttribute('aria-label', 'Escrevendo'); });
      var minimo = new Promise(function (ok2) { setTimeout(ok2, reduzir ? 150 : 650); });
      humor('pensa');
      Promise.all([promessa, minimo]).then(function (v) { t.remove(); humor('feliz', 2400); ok(v[0]); }, function () { humor(null); });
    });
  }

  function p(m, texto) { var e = el('p', null, texto); m.appendChild(e); return e; }
  function link(pai, rotulo, href) { var a = el('a', null, rotulo); a.href = (href.charAt(0) === '#' || /^https?:\/\//.test(href)) ? href : raiz + href; pai.appendChild(a); return a; }
  function convite(m, assunto, area) {
    var e = el('p', 'robo-convite');
    e.appendChild(d.createTextNode('Não se acanhe: fale com o nosso time. '));
    var b = el('button', 'robo-time', 'Falar com o time');
    b.type = 'button';
    b.addEventListener('click', function () { abrirContato(assunto, area); });
    e.appendChild(b);
    m.appendChild(e);
  }
  function chips(lista) {
    sugestoes.innerHTML = '';
    lista.forEach(function (c) {
      var b = el('button', null, c);
      b.type = 'button';
      b.addEventListener('click', function () { perguntar(c); });
      sugestoes.appendChild(b);
    });
  }

  function respostaOutorga(m, assunto, area) {
    p(m, 'Essa pergunta pede uma resposta assertiva, sobre situação concreta. São serviços e informações que dependem de outorga, isto é, da contratação do escritório, para que o time analise o caso com os documentos e responda com segurança.');
    convite(m, assunto, area);
  }
  function respostaEtica(m, assunto, area) {
    var e = p(m, 'Infelizmente, responder a essa pergunta na forma como foi feita é vedado pelo ');
    link(e, 'Código de Ética e Disciplina da OAB', PARAMETROS.codigoEtica).target = '_blank';
    e.appendChild(d.createTextNode(', que impede o advogado de responder com habitualidade a consulta sobre matéria jurídica em meios de comunicação (art. 42, I).'));
    p(m, PARAMETROS.abrirContatoNoAviso ? 'Por isso já abri o contato: deixe seus dados ou fale direto com o nosso time, que retorna sob sigilo profissional.' : 'Deixe seus dados ou fale direto com o nosso time, que retorna sob sigilo profissional.');
    convite(m, assunto, area);
    if (PARAMETROS.abrirContatoNoAviso) setTimeout(function () { abrirContato(assunto, area); }, PARAMETROS.esperaContato);
  }

  function sobreEsteInforme(pergunta) {
    return noInforme && /\b(este|esse|deste|desse|neste|nesse)\b.*\binforme\b|\bexpli(que|ca|car)\b|\bresum/.test(norm(pergunta));
  }
  function respostaSite(site) {
    digitando(function () {
      fala('robo', function (m) {
        p(m, site.texto);
        if (site.itens) {
          var ul = el('ul');
          site.itens.forEach(function (i) { var li = el('li'); link(li, i[0], i[1]); li.appendChild(d.createTextNode(': ' + i[2])); ul.appendChild(li); });
          m.appendChild(ul);
        }
        convite(m, 'Contato pelo site');
        if (site.contato) setTimeout(function () { abrirContato('Contato pelo site'); }, PARAMETROS.esperaContato);
      });
    });
  }
  // Normas citadas na fundamentação do informe (o trecho antes dos dois-pontos), sem nada inventado.
  function baseLegal(r) {
    return (r.fundamentacao || []).map(function (f) { return String(f).split(/:\s/)[0].trim(); })
      .filter(function (f) { return f && f.length < 120; }).slice(0, 3).join('; ');
  }
  // Pergunta à IA (se ligada). Devolve o texto ou null; em qualquer falha, o site usa a resposta local.
  function perguntarIA(pergunta, r) {
    if (!PARAMETROS.ia || !w.fetch) return Promise.resolve(null);
    var corpo = { pergunta: pergunta, informe: r ? { titulo: r.titulo, area: r.area, resumo: r.resumo, fundamentacao: (r.fundamentacao || []).slice(0, 6) } : null };
    var tempo = new Promise(function (ok) { setTimeout(function () { ok(null); }, 15000); });
    var pedido = fetch(PARAMETROS.ia, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
      .then(function (x) { return x.ok ? x.json() : null; })
      .then(function (j) { return j && j.texto ? String(j.texto) : null; })
      .catch(function () { return null; });
    return Promise.race([pedido, tempo]);
  }

  function avisoConformidade(m) {
    if (!fichas || !fichas.avisoConformidade) return;
    var e = p(m, fichas.avisoConformidade + ' ');
    e.className = 'robo-conformidade';
    var a = link(e, 'Ver a orientação da Receita', fichas.linkConformidade[1]); a.target = '_blank'; a.rel = 'noopener';
  }
  function respostaFicha(m, f, pergunta) {
    var vs = f.verbas ? verbasDa(pergunta) : [], todas = !vs.length || vs.length >= (fichas.verbas || []).length;
    if (f.verbas && !todas) p(m, vs.length > 1 ? 'Situação das verbas que você citou:' : 'Situação da verba que você citou:');
    else (f.resumo || []).forEach(function (t) { p(m, t); });
    if (f.verbas) {
      var lista = todas ? fichas.verbas : vs;
      var grupos = todas ? ['ni', 'mod', 'inc', 'disc'] : [null];
      grupos.forEach(function (g) {
        var itens = lista.filter(function (v) { return g === null || v.situacao === g; });
        if (!itens.length) return;
        var caixa = m;
        if (todas) { caixa = el('details', 'robo-secao'); caixa.appendChild(el('summary', null, fichas.situacoes[g] + ' (' + itens.length + ')')); m.appendChild(caixa); }
        var ul = el('ul', 'robo-verbas');
        itens.forEach(function (v) {
          var li = el('li');
          li.appendChild(el('span', 'robo-situacao s-' + v.situacao, fichas.situacoes[v.situacao]));
          li.appendChild(el('b', null, ' ' + v.nome + ': '));
          li.appendChild(d.createTextNode(v.texto));
          ul.appendChild(li);
        });
        caixa.appendChild(ul);
      });
      if (!todas) {
        p(m, 'Regra geral: ' + f.resumo[0]);
        p(m, 'Pergunte por "verbas da folha" para ver a lista completa.').className = 'robo-dica-texto';
      }
    }
    (f.secoes || []).forEach(function (s) {
      var det = el('details', 'robo-secao');
      det.appendChild(el('summary', null, s.t));
      var ul = el('ul');
      s.itens.forEach(function (i) { ul.appendChild(el('li', null, i)); });
      det.appendChild(ul);
      m.appendChild(det);
    });
    if (f.fontes && f.fontes.length) {
      var det2 = el('details', 'robo-secao robo-fontes');
      det2.appendChild(el('summary', null, 'Fontes oficiais'));
      var ul2 = el('ul');
      f.fontes.forEach(function (x) { var li = el('li'); var a = link(li, x[0], x[1]); a.target = '_blank'; a.rel = 'noopener'; ul2.appendChild(li); });
      det2.appendChild(ul2);
      m.appendChild(det2);
    }
    p(m, 'Conferido em ' + (f.conferido || fichas.conferido) + ', em fontes oficiais. Informação geral, sem promessa de resultado.').className = 'robo-conferido';
  }
  function responder(pergunta) {
    Promise.all([carregarBase(), carregarFichas()]).then(function () {
      var fic = sobreEsteInforme(pergunta) ? null : acharFicha(pergunta);
      var r = fic ? null : (sobreEsteInforme(pergunta) ? (base || []).filter(function (x) { return x.id === idInforme; })[0] : melhorInforme(pergunta));
      var site = !r && !fic && sobreOSite(pergunta);
      if (site) return respostaSite(site); // perguntas sobre o uso do site não contam como pergunta jurídica
      if (PARAMETROS.pedirDados && PARAMETROS.ia && !dados) { pendente = pergunta; return pedirDados(); }
      juridicas += 1;
      sessionStorage.setItem('robo-juridicas', juridicas);
      var assunto = fic ? 'Assistente: ' + fic.titulo : (r ? 'Monitor: ' + r.titulo : 'Contato pelo site');
      var area = fic ? (fic.folha || fic.compensacao || /pgfn|985/.test(fic.id) ? 'Fiscal' : '') : (r ? r.area : '');
      var etica = juridicas > PARAMETROS.perguntasLivres, outorga = !etica && complexa(pergunta);
      var usaIA = !etica && !outorga && !fic && !(r && r.cautela);
      var espera = digitandoAte(usaIA ? perguntarIA(pergunta, r) : Promise.resolve(null));
      espera.then(function (textoIA) {
        var resp = fala('robo', function (m) {
          var folha = temaFolha(pergunta) || !!(fic && fic.folha);
          var comp = temaCompensacao(pergunta) || !!(fic && fic.compensacao);
          if (etica) { respostaEtica(m, assunto, area); if (folha) alertaFolha(m); return; }
          if (outorga) { respostaOutorga(m, assunto, area); if (comp) avisoConformidade(m); if (folha) alertaFolha(m); return; }
          if (fic) {
            respostaFicha(m, fic, pergunta);
            p(m, 'Como isso se aplica à sua empresa é análise do time, que depende de outorga.');
            if (comp) avisoConformidade(m);
            if (folha) alertaFolha(m);
            return convite(m, assunto, area);
          }
          if (r && r.cautela) {
            p(m, 'Esse tema pede análise cuidadosa de cada situação antes de qualquer conclusão. É informação que depende de outorga.');
            var e1 = p(m, ''); link(e1, 'Ler o informe: ' + r.titulo, 'monitor/' + r.id + '.html');
            if (comp) avisoConformidade(m);
            if (folha) alertaFolha(m);
            return convite(m, assunto, area);
          }
          if (textoIA) textoIA.split(/\n{2,}/).forEach(function (t) { if (t.trim()) p(m, t.trim()); });
          else if (!r) {
            p(m, 'Não tenho, aqui no site, uma base legal segura para responder a essa pergunta. Questões assim dependem de análise do time, que é serviço sujeito a outorga.');
            if (comp) avisoConformidade(m);
            if (folha) alertaFolha(m);
            return convite(m, assunto, area);
          }
          else {
            p(m, 'Em linhas gerais: ' + frases(r.resumo, PARAMETROS.frasesResumo));
            var lei = baseLegal(r);
            if (lei) p(m, 'Base legal: ' + lei + '.');
          }
          if (r && r.id !== idInforme) { var e2 = p(m, ''); link(e2, 'Ler o informe completo', 'monitor/' + r.id + '.html'); }
          p(m, r ? 'Como isso se aplica à sua empresa é análise que depende de outorga.' : 'Como isso se aplica ao seu caso é análise do time, que depende de outorga.');
          if (comp) avisoConformidade(m);
          if (folha) alertaFolha(m);
          convite(m, assunto, area);
        });
        registrar(pergunta, (textoIA ? '[IA] ' : '[site] ') + resp.innerText.replace(/\s+\n/g, '\n').trim());
        chips(fic && /anticorrupc|improbidade/.test(fic.id) ? [RAIOX_INICIO, 'Falar com o time'] : ['Como usar o site', 'Falar com o time']);
      });
    });
  }

  // ---------------------------------------------------------------- raio-x de integridade: 6 perguntas (Decreto nº 11.129/2022, art. 57).
  // As respostas ficam só na conversa: não contam como pergunta jurídica, não vão à IA e não são registradas.
  var RAIOX_INICIO = 'Fazer o raio-x de integridade';
  var RAIOX_RE = /raio.?x|diagnostic\w* (de |do )?(integridade|compliance)|(avaliar|testar|medir|checar|conferir) (o |a |meu |minha |nosso |nossa )?(programa de integridade|compliance|integridade)/;
  var RAIOX_OPCOES = ['Sim', 'Em parte', 'Não'], RAIOX_PARAR = 'Parar o raio-x';
  var rx = null;
  function raioxChips() {
    sugestoes.innerHTML = '';
    RAIOX_OPCOES.concat([RAIOX_PARAR]).forEach(function (c) {
      var b = el('button', c === RAIOX_PARAR ? 'robo-rx-parar' : null, c);
      b.type = 'button';
      b.addEventListener('click', function () { perguntar(c); });
      sugestoes.appendChild(b);
    });
  }
  function raioxPergunta() {
    var q = fichas.raiox.perguntas[rx.i];
    digitando(function () {
      fala('robo', function (m) {
        p(m, 'Pergunta ' + (rx.i + 1) + ' de ' + fichas.raiox.perguntas.length + ': ' + q.p);
        p(m, 'Base: ' + q.base + '.').className = 'robo-dica-texto';
      });
      raioxChips();
    });
  }
  function raioxIniciar() {
    carregarFichas().then(function () {
      if (!fichas.raiox) { rx = null; return responder('programa de integridade lei anticorrupção'); }
      rx = { i: 0, r: [] };
      fala('robo', function (m) { fichas.raiox.intro.forEach(function (t) { p(m, t); }); });
      raioxPergunta();
    });
  }
  function raioxResultado() {
    var R = fichas.raiox, ok = rx.r.filter(function (x) { return x === 'Sim'; }).length, n = R.perguntas.length;
    var resp = rx.r; rx = null;
    digitando(function () {
      fala('robo', function (m) {
        m.classList.add('robo-raiox');
        var placar = el('p', 'robo-rx-placar');
        placar.appendChild(el('b', null, ok + ' de ' + n));
        placar.appendChild(d.createTextNode(' grupos de parâmetros atendidos, pelas suas respostas.'));
        m.appendChild(placar);
        if (ok === n) p(m, 'A empresa cobre os 6 grupos de parâmetros do art. 57 do Decreto nº 11.129/2022. Na avaliação, o que pesa é a aplicação efetiva e a prova documental de cada item.');
        else {
          p(m, 'O que falta ou precisa de reforço:');
          var ul = el('ul', 'robo-verbas');
          R.perguntas.forEach(function (q, i) {
            if (resp[i] === 'Sim') return;
            var li = el('li');
            li.appendChild(el('span', 'robo-situacao ' + (resp[i] === 'Não' ? 's-inc' : 's-mod'), resp[i] === 'Não' ? 'Falta' : 'Reforçar'));
            li.appendChild(d.createTextNode(' ' + q.falta));
            ul.appendChild(li);
          });
          m.appendChild(ul);
        }
        var det = el('details', 'robo-secao');
        det.appendChild(el('summary', null, 'Por que isso importa'));
        var ul3 = el('ul');
        R.porque.forEach(function (t) { ul3.appendChild(el('li', null, t)); });
        det.appendChild(ul3);
        m.appendChild(det);
        var det2 = el('details', 'robo-secao robo-fontes');
        det2.appendChild(el('summary', null, 'Fontes oficiais'));
        var ul2 = el('ul');
        R.fontes.forEach(function (x) { var li = el('li'); var a = link(li, x[0], x[1]); a.target = '_blank'; a.rel = 'noopener'; ul2.appendChild(li); });
        det2.appendChild(ul2);
        m.appendChild(det2);
        p(m, R.fecho);
        p(m, 'Conferido em ' + R.conferido + ', em fontes oficiais. Informação geral, sem promessa de resultado.').className = 'robo-conferido';
        convite(m, 'Assistente: raio-x de integridade', '');
      });
      chips(['Lei Anticorrupção: multa e PAR', 'Falar com o time']);
    });
  }
  function raiox(texto) {
    if (texto === RAIOX_INICIO || (!rx && RAIOX_RE.test(norm(texto)))) { fala('eu', texto); sugestoes.innerHTML = ''; raioxIniciar(); return true; }
    if (!rx) return false;
    if (texto === RAIOX_PARAR) { rx = null; fala('eu', texto); fala('robo', function (m) { p(m, 'Tudo bem, paramos o raio-x. Você pode recomeçar quando quiser.'); }); chips([RAIOX_INICIO, 'Falar com o time']); return true; }
    if (RAIOX_OPCOES.indexOf(texto) < 0) { rx = null; return false; }   // texto livre encerra o raio-x e segue como pergunta comum
    fala('eu', texto); sugestoes.innerHTML = '';
    rx.r.push(texto); rx.i += 1;
    if (rx.i < fichas.raiox.perguntas.length) raioxPergunta(); else raioxResultado();
    return true;
  }

  function perguntar(texto) {
    texto = (texto || '').trim().slice(0, PARAMETROS.maxCaracteres);
    if (!texto) return;
    if (raiox(texto)) return;
    if (texto === 'Falar com o time') { fala('eu', texto); abrirContato(noInforme ? 'Monitor: ' + (d.querySelector('h1') || {}).textContent : 'Contato pelo site', areaDaPagina()); return; }
    if (texto === 'Tirar uma dúvida') {
      fala('eu', texto); sugestoes.innerHTML = '';
      fala('robo', function (m) { p(m, 'Escreva a sua dúvida em poucas palavras: direito empresarial, tributário ou internacional. Respondo em linhas gerais, com base na lei.'); });
      setTimeout(function () { campo.focus({ preventScroll: true }); }, 30);
      return;
    }
    fala('eu', texto);
    sugestoes.innerHTML = '';
    responder(texto);
  }
  function areaDaPagina() {
    var a = d.querySelector('.informe .rotulos .da-area');
    return a ? a.textContent.trim() : '';
  }

  function iniciar() {
    if (iniciado) return;
    iniciado = true;
    fala('robo', function (m) {
      p(m, dados ? 'Olá de novo, ' + dados.nome.split(' ')[0] + '! Eu sou a Qia, assistente virtual da Fernando Pinto Advogados, e estou aqui para ajudar.' : 'Olá, eu sou a Qia, assistente virtual da Fernando Pinto Advogados, e estou aqui para ajudar.');
      p(m, 'Sou uma inteligência artificial em constante evolução: a cada dia aprendo mais e sou atualizada pela equipe do escritório.');
      // 24/12/2026, pedido do Fernando (aprovado em 29/12/2026): já na abertura, o aviso de que não é consulta formal e pode errar, com as normas conferidas na fonte oficial
      p(m, 'Importante: minhas respostas são informações gerais e não devem ser recebidas como consulta jurídica formal. Mesmo com o treinamento e os parâmetros definidos pela equipe, posso cometer erros. A consultoria jurídica é atividade privativa de advogado (Lei nº 8.906/1994, art. 1º, II), e as normas da OAB vedam o uso de aplicativos para responder automaticamente consultas jurídicas e de chatbot que substitua o advogado (Provimento nº 205/2021 do CFOAB, Anexo Único), assim como responder com habitualidade a consultas jurídicas nos meios de comunicação (Código de Ética e Disciplina da OAB, art. 42, I).').className = 'robo-aviso-abertura';
      p(m, 'Respondo, em linhas gerais e com base na lei, dúvidas de direito empresarial, tributário e internacional, e ajudo você a usar o site. Para analisar o seu caso, o nosso time atende você.');
    });
    chips(noInforme ? ['Explique este informe', 'Como usar o site', 'Falar com o time'] :
      ['Tirar uma dúvida', 'Como usar o site', 'Falar com o time']);
    carregarBase();
  }
  function abrir(pergunta) {
    painel.hidden = false;
    botao.setAttribute('aria-expanded', 'true');
    d.documentElement.classList.add('robo-aberto');
    humores([['feliz', 1700], ['pisca', 1300], ['feliz', 1600]]);   // ao abrir, a Qia sorri, pisca e volta a sorrir
    iniciar();
    if (pergunta) perguntar(pergunta); else setTimeout(function () { campo.focus({ preventScroll: true }); }, 30);
  }
  function fechar() {
    painel.hidden = true;
    botao.setAttribute('aria-expanded', 'false');
    d.documentElement.classList.remove('robo-aberto');
    humor('pisca', 1700);
    botao.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- vida do robô: expressões do rosto e um passeio pelo canto da tela.
  // A classe fpia-h-<humor> vai no botão e no retrato do painel; o desenho de cada rosto está no robo-2.css.
  var HUMORES = ['feliz', 'ri', 'pisca', 'uau', 'curioso', 'pensa'];
  var tHumor = null, filaHumor = [];
  function aplicarHumor(nome, ms) {
    [botao, painel.querySelector('.robo-avatar')].forEach(function (a) {
      if (!a) return;
      HUMORES.forEach(function (h) { a.classList.remove('fpia-h-' + h); });
      if (nome) a.classList.add('fpia-h-' + nome);
    });
    if (nome && ms) tHumor = setTimeout(function () {
      var prox = filaHumor.shift();
      if (prox) aplicarHumor(prox[0], prox[1]); else aplicarHumor(null);
    }, ms);
  }
  // humor('feliz', 2200): rosto feliz por 2,2 s e volta ao sorriso de repouso; sem tempo, fica até outro humor; humor(null) volta ao repouso
  function humor(nome, ms) { clearTimeout(tHumor); filaHumor = []; aplicarHumor(nome, ms); }
  // humores([['uau', 1300], ['feliz', 1800]]): uma expressão depois da outra
  function humores(lista) { clearTimeout(tHumor); filaHumor = lista.slice(1); aplicarHumor(lista[0][0], lista[0][1]); }
  function comHumor() { return HUMORES.some(function (h) { return botao.classList.contains('fpia-h-' + h); }); }
  var CENAS = [
    [['feliz', 2400]], [['pisca', 1700]], [['ri', 2400]], [['uau', 1300], ['feliz', 1800]], [['curioso', 2600]],
    [['pisca', 1700], ['feliz', 1600]], [['ri', 2000], ['feliz', 1400]], 'passeio'
  ];
  var ultimaCena = -1;
  function vida(primeira) {
    if (reduzir) return;
    setTimeout(function () {
      var dura = 0;
      if (painel.hidden && !d.hidden && !botao.matches(':hover') && !comHumor()) {
        var n;
        do { n = Math.floor(Math.random() * CENAS.length); } while (n === ultimaCena);
        if (primeira === undefined) n = 5; // chega piscando um olho e sorrindo
        ultimaCena = n;
        var c = CENAS[n];
        if (c === 'passeio') {   // desliza pelo canto da tela e volta, espiando o caminho
          dura = 6400;
          botao.classList.add('fpia-passeia');
          humores([['curioso', 2900], ['feliz', 2600]]);
          setTimeout(function () { botao.classList.remove('fpia-passeia'); }, dura);
        } else {
          humores(c);
          dura = c.reduce(function (soma, x) { return soma + x[1]; }, 0);
        }
      }
      setTimeout(function () { vida(false); }, dura);
    }, primeira === undefined ? 1200 : 2600 + Math.random() * 3200);
  }
  var gancho, nGancho = Math.floor(Math.random() * GANCHOS.length);
  function ganchos() {
    gancho = el('button', 'robo-gancho'); gancho.type = 'button';
    d.body.appendChild(gancho);
    gancho.addEventListener('click', function () { var q = gancho.getAttribute('data-pergunta'); gancho.classList.remove('ve'); abrir(q); });
    function mostra() {
      if (painel.hidden && !d.hidden) {
        var g = GANCHOS[nGancho++ % GANCHOS.length];
        gancho.textContent = g[0];
        gancho.appendChild(el('small', null, 'Pergunte à Qia'));
        gancho.setAttribute('data-pergunta', g[1]);
        gancho.classList.add('ve');
        if (!botao.classList.contains('fpia-passeia')) humores([['uau', 1300], ['feliz', 2400]]);
        setTimeout(function () { gancho.classList.remove('ve'); }, 8000);
      }
      setTimeout(mostra, PARAMETROS.intervaloGancho);
    }
    setTimeout(mostra, 4200);
  }

  function montar() {
    d.body.insertAdjacentHTML('afterbegin', DEFS);
    d.body.appendChild(painel);
    d.body.appendChild(botao);
    conversa = painel.querySelector('.robo-conversa');
    sugestoes = painel.querySelector('.robo-sugestoes');
    campo = painel.querySelector('#robo-campo');
    botao.addEventListener('click', function () { painel.hidden ? abrir() : fechar(); });
    botao.addEventListener('mouseenter', function () { if (painel.hidden) humor('feliz'); });
    botao.addEventListener('mouseleave', function () { if (painel.hidden) humor(null); });
    vida();
    ganchos();
    painel.querySelector('.robo-fechar').addEventListener('click', fechar);
    painel.querySelector('.robo-forma').addEventListener('submit', function (e) {
      e.preventDefault();
      var t = campo.value; campo.value = '';
      perguntar(t);
    });
    painel.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });
    d.addEventListener('click', function (e) {
      var a = e.target.closest('[data-robo]');
      if (!a) return;
      e.preventDefault();
      abrir(a.getAttribute('data-robo') || '');
    });
    // As faixas do radar (alto e rodapé) nunca ficam cobertas: o botão sobe quando a faixa de baixo aparece
    var fitas = [].slice.call(d.querySelectorAll('.fita'));
    function desviar() {
      var sobe = 0, h = w.innerHeight;
      fitas.forEach(function (f) {
        var r = f.getBoundingClientRect();
        if (r.top < h && r.bottom > h - 110) sobe = Math.max(sobe, h - r.top);
      });
      d.documentElement.style.setProperty('--robo-sobe', sobe + 'px');
    }
    if (fitas.length) { w.addEventListener('scroll', desviar, { passive: true }); w.addEventListener('resize', desviar); desviar(); }
  }

  // ---------------------------------------------------------------- quadros interativos de uso do site
  function quadro(titulo, texto, itens) {
    var q = el('section', 'quadro-uso');
    q.setAttribute('aria-label', titulo);
    var cab = el('div', 'quadro-uso-cabeca');
    cab.appendChild(el('h2', null, titulo));
    cab.appendChild(el('p', null, texto));
    q.appendChild(cab);
    var g = el('div', 'quadro-uso-grade');
    itens.forEach(function (i, n) {
      var a = el('a', 'quadro-uso-item' + (i.robo != null ? ' com-robo' : '') + (i.contato ? ' com-time' : ''));
      a.href = i.href || '#';
      if (i.robo != null) a.setAttribute('data-robo', i.robo);
      if (i.contato) a.addEventListener('click', function (e) { e.preventDefault(); abrirContato(i.contato, i.area); });
      if (i.acao) a.addEventListener('click', i.acao);
      var num = el('span', 'quadro-uso-num', i.robo != null ? '' : String(n + 1).padStart(2, '0'));
      if (i.robo != null) num.innerHTML = MARCA;
      a.appendChild(num);
      var tx = el('span', 'quadro-uso-texto');
      tx.appendChild(el('b', null, i.titulo));
      tx.appendChild(el('small', null, i.linha));
      a.appendChild(tx);
      g.appendChild(a);
    });
    q.appendChild(g);
    return q;
  }
  function irPara(alvo) {
    return function (e) {
      var s = typeof alvo === 'string' ? d.querySelector(alvo) : alvo;
      if (!s) return;
      e.preventDefault();
      s.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' });
      if (s.tabIndex < 0) s.setAttribute('tabindex', '-1');
      s.focus({ preventScroll: true });
    };
  }
  var LINHAS = {
    'O que mudou': 'antes e agora, lado a lado', 'Como aplicar': 'os passos práticos', 'Fundamentação': 'a base legal conferida',
    'Providências': 'o que separar e conferir', 'Fontes oficiais': 'os links para os atos', 'Documentos': 'o que reunir'
  };

  function quadros() {
    var titulo = (d.querySelector('h1') || {}).textContent || '';
    if (noInforme) {
      var art = d.querySelector('.informe > .contido');
      if (!art) return;
      var area = areaDaPagina();
      var itens = [].slice.call(art.querySelectorAll('.bloco > h2')).slice(0, 4).map(function (h) {
        var t = h.textContent.trim();
        return { titulo: t, linha: LINHAS[t] || 'ir direto a esta parte', href: '#', acao: irPara(h.parentNode) };
      });
      itens.push({ titulo: 'Perguntar ao assistente', linha: 'explicação geral deste informe', robo: 'Explique este informe' });
      itens.push({ titulo: 'Falar com o time', linha: 'para aplicar ao seu caso', contato: 'Monitor: ' + titulo.trim(), area: area });
      art.insertBefore(quadro('Como aproveitar este informe', 'Use os atalhos para ir direto à parte que interessa. Para uma explicação geral, pergunte ao nosso assistente; para o seu caso, fale com o time.', itens), art.firstChild);
    } else if (noMonitor) {
      var alertas = d.getElementById('alertas');
      if (!alertas) return;
      var envolta = el('section', 'secao quadro-uso-secao');
      var c = el('div', 'contido-livre');
      c.appendChild(quadro('Como usar o Monitor', 'O Monitor reúne, em informes curtos, as mudanças que impactam o setor empresarial e o contribuinte. Escolha por onde começar.', [
        { titulo: 'Alertas recentes', linha: 'o que pede atenção agora', href: '#alertas', acao: irPara('#alertas') },
        { titulo: 'Pesquisar o histórico', linha: 'por área, órgão ou tema', href: '#historico', acao: function (e) { irPara('#historico')(e); var b = d.getElementById('filtros-botao'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); } },
        { titulo: 'Acompanhar', linha: 'como receber as novidades', href: '#acompanhamento', acao: irPara('#acompanhamento') },
        { titulo: 'Perguntar ao assistente', linha: 'explicações gerais dos informes', robo: '' },
        { titulo: 'Falar com o time', linha: 'para aplicar ao seu caso', contato: 'Monitor: contato pelo site' }
      ]));
      envolta.appendChild(c);
      alertas.parentNode.insertBefore(envolta, alertas);
    } else if (naInicial) {
      var nav = d.querySelector('#monitor .eixos');
      nav.parentNode.insertBefore(quadro('Como aproveitar o Monitor', 'Abra um informe abaixo, consulte o histórico completo ou tire dúvidas gerais com o nosso assistente.', [
        { titulo: 'Abrir o Monitor', linha: 'histórico, filtros e alertas', href: raiz + 'monitor.html' },
        { titulo: 'Perguntar ao assistente', linha: 'explicações gerais dos informes', robo: '' },
        { titulo: 'Falar com o time', linha: 'para aplicar ao seu caso', contato: 'Monitor: contato pelo site' }
      ]), nav);
    }
  }

  function estilo() {
    if (d.querySelector('link[href*="robo-2.css"]')) return;
    var l = el('link'); l.rel = 'stylesheet'; l.href = raiz + 'assets/robo-2.css?v=ia17';
    d.head.appendChild(l);
  }
  function comecar() { estilo(); montar(); quadros(); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', comecar); else comecar();
})();
