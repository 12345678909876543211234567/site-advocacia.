/* Assistente do site (robô com a marca FP) e quadros de uso do Monitor.
   Funciona só no navegador: não usa serviço externo, não grava nem envia o que o visitante escreve.
   A base de respostas é o próprio Monitor jurídico (monitor/dados.json), lido só quando alguém pergunta.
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
    nome: 'Assistente FP',
    perguntasLivres: 1,          // perguntas jurídicas respondidas antes do aviso de ética
    abrirContatoNoAviso: true,   // no aviso de ética, já abre a janela de contato
    esperaContato: 1400,         // ms até abrir o contato depois do aviso
    maxCaracteres: 280,
    maxPalavrasBasica: 28,       // pergunta mais longa que isso é tratada como complexa
    pontuacaoMinima: 4,          // aderência mínima entre a pergunta e um informe do Monitor
    frasesResumo: 2,             // frases do resumo usadas na resposta básica
    emailPadrao: 'fernandopinto@fernandopintoadv.com.br',
    emailFiscal: 'fiscal@fernandopintoadv.com.br',
    codigoEtica: 'https://www.oab.org.br/leisnormas/legislacao/resolucoes/02-2015',
    // IA (opcional): endereço da ponte em servidor/assistente-ia.js. Vazio = só as respostas locais.
    // Mesmo com a IA ligada, as regras abaixo continuam: pergunta complexa = outorga; 2ª pergunta = aviso de ética.
    ia: '',
    // sinais de pergunta complexa, sobre caso concreto ou que pede resposta assertiva (texto já sem acentos)
    complexas: [
      /\b(meu|minha|meus|minhas|nosso|nossa|nossos|nossas|comigo|conosco)\b/,
      /\b(devo|deveria|devemos|posso|podemos|consigo|conseguimos|vale a pena|compensa|recomenda|aconselha|sugere|indica)\b/,
      /\b(o que (eu |nos )?(faco|fazemos|fazer)|como (eu |nos )?(faco|fazemos|proceder)|qual a melhor|melhor caminho|estrategia|tese)\b/,
      /\b(quanto|valor|calcul|chance|risco|ganh|perd|garant|certeza|multa|autuad|autuacao|execucao|penhora|bloqueio|intimad|citad|processo n|cnpj|cpf|parecer|minuta|peticao|recurso|defesa)\b/,
      /\d{5,}/
    ]
  };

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
  function frases(t, n) {
    var f = (t || '').match(/[^.!?]+(?:[.!?]+|$)/g) || [t];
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
  var base = null, carregando = null;
  function carregarBase() {
    if (base) return Promise.resolve(base);
    if (carregando) return carregando;
    carregando = fetch(raiz + 'monitor/dados.json', { cache: 'no-cache' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        base = (j.registros || []).map(function (r) {
          return {
            id: r.id, titulo: r.titulo, resumo: r.resumo, area: r.area, orgao: r.orgao,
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
  function complexa(pergunta) {
    var n = norm(pergunta);
    if (palavras(pergunta).length > PARAMETROS.maxPalavrasBasica) return true;
    return PARAMETROS.complexas.some(function (re) { return re.test(n); });
  }

  // ---------------------------------------------------------------- marca do robô: alienzinho FP (cabeça em gota, terno preto, gravata fina verde)
  // Os gradientes ficam num SVG próprio, sempre renderizado, para servirem a todas as cópias do desenho.
  var DEFS = '<svg class="alien-defs" aria-hidden="true" focusable="false" width="0" height="0"><defs>' +
    '<radialGradient id="alien-pele" cx="36%" cy="30%" r="78%"><stop offset="0" stop-color="#f1fde9"/><stop offset=".42" stop-color="#bdeaa6"/><stop offset=".8" stop-color="#7cc46b"/><stop offset="1" stop-color="#4f9a4c"/></radialGradient>' +
    '<radialGradient id="alien-olho" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#3a3f3a"/><stop offset="1" stop-color="#050605"/></radialGradient>' +
    '<linearGradient id="alien-terno" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3a3a"/><stop offset=".55" stop-color="#111"/><stop offset="1" stop-color="#000"/></linearGradient>' +
    '<linearGradient id="alien-gravata" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2f9e57"/><stop offset=".5" stop-color="#7fd89a"/><stop offset="1" stop-color="#1f7a3f"/></linearGradient>' +
    '</defs></svg>';
  var MARCA = '<svg class="alien" viewBox="0 0 64 82" aria-hidden="true" focusable="false">' +
    '<ellipse class="alien-sombra" cx="32" cy="78.5" rx="13" ry="2.6"/>' +
    '<g class="alien-corpo">' +
      '<g class="alien-perna alien-perna-e"><path d="M28 63V73"/><ellipse cx="26.6" cy="74.4" rx="3.6" ry="2"/></g>' +
      '<g class="alien-perna alien-perna-d"><path d="M36 63V73"/><ellipse cx="37.4" cy="74.4" rx="3.6" ry="2"/></g>' +
      '<path class="alien-terno" d="M23 51.5Q32 47 41 51.5L42.5 64Q32 67.5 21.5 64Z"/>' +
      '<path class="alien-camisa" d="M28 49.6L32 57.5L36 49.6Q32 48.6 28 49.6Z"/>' +
      '<path class="alien-gravata" d="M30.9 50.2H33.1L32.7 52.4H31.3Z M31.3 52.4L30.5 60.6L32 62.4L33.5 60.6L32.7 52.4Z"/>' +
      '<g class="alien-cabeca">' +
        '<path class="alien-antena" d="M32 6.5Q33.5 2.5 36.5 1.6"/><circle class="alien-sinal" cx="37.4" cy="1.6" r="1.9"/>' +
        '<path class="alien-pele" d="M32 5C26 13 11.5 19 11.5 32.5C11.5 44 20.5 50.5 32 50.5C43.5 50.5 52.5 44 52.5 32.5C52.5 19 38 13 32 5Z"/>' +
        '<ellipse class="alien-brilho" cx="23" cy="22" rx="4.6" ry="2.6" transform="rotate(-35 23 22)"/>' +
        '<g class="alien-olhos"><ellipse cx="24.6" cy="32.5" rx="5.1" ry="6.6" transform="rotate(-12 24.6 32.5)"/><ellipse cx="39.4" cy="32.5" rx="5.1" ry="6.6" transform="rotate(12 39.4 32.5)"/>' +
          '<circle class="alien-luz" cx="23" cy="30" r="1.7"/><circle class="alien-luz" cx="37.8" cy="30" r="1.7"/></g>' +
        '<path class="alien-sorriso" d="M28.2 42.2Q32 45.4 35.8 42.2"/>' +
        '<ellipse class="alien-bochecha" cx="19.4" cy="40.6" rx="2.6" ry="1.5"/><ellipse class="alien-bochecha" cx="44.6" cy="40.6" rx="2.6" ry="1.5"/>' +
      '</g>' +
      // braços por cima da cabeça, para os gestos aparecerem; em repouso ficam ao lado do terno
      '<g class="alien-membro alien-braco-e"><path class="alien-braco" d="M23.5 52.5Q19 57 19.5 62"/><circle class="alien-mao" cx="19.6" cy="62.6" r="2"/></g>' +
      '<g class="alien-membro alien-braco-d"><path class="alien-braco" d="M40.5 52.5Q45 57 44.5 62"/><circle class="alien-mao" cx="44.4" cy="62.6" r="2"/></g>' +
      // gestos: mão na boca (braço direito) e coçar a cabeça (braço esquerdo)
      '<g class="alien-gesto alien-gesto-boca"><path class="alien-braco" d="M40.5 52.5Q45.5 47.5 39 45.2Q36 44.2 33.6 44.4"/><circle class="alien-mao" cx="32.6" cy="44" r="2.3"/></g>' +
      '<g class="alien-gesto alien-gesto-coca"><path class="alien-braco" d="M23.5 52.5Q9 49 10.2 36Q11 27.5 16.2 23.4"/><circle class="alien-mao" cx="17" cy="22.6" r="2.3"/></g>' +
    '</g></svg>';

  // ---------------------------------------------------------------- painel de conversa
  var botao = el('button', 'robo-botao');
  botao.type = 'button';
  botao.setAttribute('aria-label', 'Abrir o assistente do site');
  botao.setAttribute('aria-expanded', 'false');
  botao.setAttribute('aria-controls', 'robo-painel');
  botao.innerHTML = MARCA + '<span class="robo-dica">Pergunte ao assistente</span>';

  var painel = el('section', 'robo-painel');
  painel.id = 'robo-painel';
  painel.hidden = true;
  painel.setAttribute('aria-label', PARAMETROS.nome);
  painel.innerHTML =
    '<header class="robo-cabeca"><span class="robo-avatar">' + MARCA + '</span>' +
    '<p><b>' + PARAMETROS.nome + '</b><span>Informações gerais, sem análise de caso</span></p>' +
    '<button type="button" class="robo-fechar" aria-label="Fechar o assistente"></button></header>' +
    '<div class="robo-conversa" role="log" aria-live="polite"></div>' +
    '<div class="robo-sugestoes"></div>' +
    '<form class="robo-forma" autocomplete="off"><label class="robo-oculto" for="robo-campo">Sua pergunta</label>' +
    '<input id="robo-campo" type="text" maxlength="' + PARAMETROS.maxCaracteres + '" placeholder="Escreva sua pergunta" enterkeyhint="send">' +
    '<button type="submit" aria-label="Enviar"></button></form>' +
    '<p class="robo-nota">' + (PARAMETROS.ia
      ? 'Respostas automáticas, de caráter informativo. Para responder, a pergunta é processada fora do seu navegador: não escreva dados pessoais nem detalhes do seu caso.'
      : 'Respostas automáticas, de caráter informativo (Provimento nº&nbsp;205/2021 do CFOAB). O que você escreve fica só no seu navegador: não é gravado nem enviado.') + '</p>';

  var conversa, sugestoes, campo, iniciado = false;
  var juridicas = +(sessionStorage.getItem('robo-juridicas') || 0);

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
    setTimeout(function () { t.remove(); depois(); }, reduzir ? 150 : 650);
  }
  function digitandoAte(promessa) {
    return new Promise(function (ok) {
      var t = fala('robo', function (m) { m.classList.add('digitando'); m.innerHTML = '<i></i><i></i><i></i>'; m.setAttribute('aria-label', 'Escrevendo'); });
      var minimo = new Promise(function (ok2) { setTimeout(ok2, reduzir ? 150 : 650); });
      Promise.all([promessa, minimo]).then(function (v) { t.remove(); ok(v[0]); });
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
  // Pergunta à IA (se ligada). Devolve o texto ou null; em qualquer falha, o site usa a resposta local.
  function perguntarIA(pergunta, r) {
    if (!PARAMETROS.ia || !w.fetch) return Promise.resolve(null);
    var corpo = { pergunta: pergunta, informe: r ? { titulo: r.titulo, area: r.area, resumo: r.resumo } : null };
    var tempo = new Promise(function (ok) { setTimeout(function () { ok(null); }, 15000); });
    var pedido = fetch(PARAMETROS.ia, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
      .then(function (x) { return x.ok ? x.json() : null; })
      .then(function (j) { return j && j.texto ? String(j.texto) : null; })
      .catch(function () { return null; });
    return Promise.race([pedido, tempo]);
  }

  function responder(pergunta) {
    carregarBase().then(function () {
      var r = sobreEsteInforme(pergunta) ? (base || []).filter(function (x) { return x.id === idInforme; })[0] : melhorInforme(pergunta);
      var site = !r && sobreOSite(pergunta);
      if (site) return respostaSite(site); // perguntas sobre o uso do site não contam como pergunta jurídica
      juridicas += 1;
      sessionStorage.setItem('robo-juridicas', juridicas);
      var assunto = r ? 'Monitor: ' + r.titulo : 'Contato pelo site';
      var area = r ? r.area : '';
      var etica = juridicas > PARAMETROS.perguntasLivres, outorga = !etica && complexa(pergunta);
      var usaIA = !etica && !outorga && !(r && r.cautela);
      var espera = digitandoAte(usaIA ? perguntarIA(pergunta, r) : Promise.resolve(null));
      espera.then(function (textoIA) {
        fala('robo', function (m) {
          if (etica) return respostaEtica(m, assunto, area);
          if (outorga) return respostaOutorga(m, assunto, area);
          if (r && r.cautela) {
            p(m, 'Esse tema está no Monitor, mas pede análise cuidadosa de cada situação antes de qualquer conclusão. É informação que depende de outorga.');
            var e1 = p(m, ''); link(e1, 'Ler o informe: ' + r.titulo, 'monitor/' + r.id + '.html');
            return convite(m, assunto, area);
          }
          if (textoIA) textoIA.split(/\n{2,}/).forEach(function (t) { if (t.trim()) p(m, t.trim()); });
          else if (!r) {
            p(m, 'Não encontrei esse assunto entre os informes do Monitor jurídico. Questões assim dependem de análise do time, que é serviço sujeito a outorga.');
            return convite(m, assunto, area);
          }
          else p(m, 'Em linhas gerais: ' + frases(r.resumo, PARAMETROS.frasesResumo));
          if (r && r.id !== idInforme) { var e2 = p(m, ''); link(e2, 'Ler o informe completo', 'monitor/' + r.id + '.html'); }
          p(m, r ? 'Como isso se aplica à sua empresa é análise que depende de outorga.' : 'Como isso se aplica ao seu caso é análise do time, que depende de outorga.');
          convite(m, assunto, area);
        });
        chips(['Como usar o site', 'Falar com o time']);
      });
    });
  }

  function perguntar(texto) {
    texto = (texto || '').trim().slice(0, PARAMETROS.maxCaracteres);
    if (!texto) return;
    if (texto === 'Falar com o time') { fala('eu', texto); abrirContato(noInforme ? 'Monitor: ' + (d.querySelector('h1') || {}).textContent : 'Contato pelo site', areaDaPagina()); return; }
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
      p(m, 'Olá! Sou o assistente virtual da Fernando Pinto Advogados.');
      p(m, 'Explico, em linhas gerais, os temas do Monitor jurídico e ajudo você a usar o site. Não analiso casos nem dou consultoria: para isso, o nosso time atende você.');
    });
    chips(noInforme ? ['Explique este informe', 'Como usar o site', 'Falar com o time'] :
      ['Como usar o site', 'O que é o Monitor?', 'Falar com o time']);
    carregarBase();
  }
  function abrir(pergunta) {
    painel.hidden = false;
    botao.setAttribute('aria-expanded', 'true');
    d.documentElement.classList.add('robo-aberto');
    iniciar();
    if (pergunta) perguntar(pergunta); else setTimeout(function () { campo.focus({ preventScroll: true }); }, 30);
  }
  function fechar() {
    painel.hidden = true;
    botao.setAttribute('aria-expanded', 'false');
    d.documentElement.classList.remove('robo-aberto');
    botao.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- vida do alienzinho: anda, põe a mão na boca, coça a cabeça
  var ACOES = [['alien-anda', 6400], ['alien-anda', 6400], ['alien-boca', 3000], ['alien-coca', 3200]];
  function vida(primeira) {
    if (reduzir) return;
    setTimeout(function () {
      if (painel.hidden && !d.hidden && !botao.matches(':hover')) {
        var a = ACOES[Math.floor(Math.random() * ACOES.length)];
        if (primeira === undefined) a = ACOES[0];
        botao.classList.add(a[0]);
        setTimeout(function () { botao.classList.remove(a[0]); vida(false); }, a[1]);
      } else vida(false);
    }, primeira === undefined ? 1800 : 3500 + Math.random() * 4500);
  }

  function montar() {
    d.body.insertAdjacentHTML('afterbegin', DEFS);
    d.body.appendChild(painel);
    d.body.appendChild(botao);
    conversa = painel.querySelector('.robo-conversa');
    sugestoes = painel.querySelector('.robo-sugestoes');
    campo = painel.querySelector('#robo-campo');
    botao.addEventListener('click', function () { painel.hidden ? abrir() : fechar(); });
    vida();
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
    if (d.querySelector('link[href$="robo-2.css"]')) return;
    var l = el('link'); l.rel = 'stylesheet'; l.href = raiz + 'assets/robo-2.css';
    d.head.appendChild(l);
  }
  function comecar() { estilo(); montar(); quadros(); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', comecar); else comecar();
})();
