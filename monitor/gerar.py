#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Gera o Monitor tributário a partir de monitor/dados.json.

Uso (na raiz do site):  python3 monitor/gerar.py

Produz: monitor.html (histórico, filtros, alertas e acompanhamento),
monitor/<id>.html (um informe por registro), o bloco de últimos registros
da página inicial (entre os marcadores "monitor:inicio" e "monitor:fim")
e o sitemap.xml. Cabeçalho, rodapé e janela de contato são copiados de
temas.html, para que o Monitor acompanhe o restante do site.
"""
import html
import json
import os
import re
from urllib.parse import quote

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://fernandopintoadv.com.br'
MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
         'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
CAMPOS = ['id', 'data', 'registro', 'orgao', 'tipo', 'temas', 'impacto', 'favoravel', 'titulo',
          'resumo', 'precedentes', 'antes', 'agora', 'aplicar', 'fundamentacao', 'analise',
          'riscos', 'oportunidades', 'estrategia_principal', 'estrategias_subsidiarias',
          'recomendacoes', 'rj', 'links', 'providencias', 'documentos', 'conferencia']
ORGAOS = ['STF', 'STJ', 'CARF', 'RFB', 'PGFN']


def ler(nome):
    with open(os.path.join(RAIZ, nome), encoding='utf-8') as f:
        return f.read()


def gravar(nome, texto):
    with open(os.path.join(RAIZ, nome), 'w', encoding='utf-8') as f:
        f.write(texto)


def e(texto):
    """Escapa e prende "nº", "art." e "§" ao número seguinte."""
    t = html.escape(texto, quote=True)
    for a in ('nº ', 'arts. ', 'art. ', '§§ ', '§ ', 'R$ '):
        t = t.replace(a, a[:-1] + '&nbsp;')
    return t


def extenso(iso):
    a, m, d = iso.split('-')
    return '%d%s de %s de %s' % (int(d), 'º' if int(d) == 1 else '', MESES[int(m) - 1], a)


def curta(iso):
    a, m, d = iso.split('-')
    return '%s/%s/%s' % (d, m, a)


def lista(itens, tag='ul'):
    return '<%s>\n%s\n</%s>' % (tag, '\n'.join('  <li>%s</li>' % e(i) for i in itens), tag)


def rotulos(r):
    fav = ('<span class="marca fav">Favorável ao contribuinte</span>' if r['favoravel']
           else '<span class="marca">Exige atenção</span>')
    return '%s<span>%s, impacto %s</span>' % (fav, e(r['tipo']), e(r['impacto'].lower()))


def antes_agora(r):
    return ('<div class="antes-agora">\n<div><h4>Antes</h4><p>%s</p></div>\n'
            '<div><h4>Agora</h4><p>%s</p></div>\n</div>' % (e(r['antes']), e(r['agora'])))


# ---------- dados
dados = json.loads(ler('monitor/dados.json'))
regs = sorted(dados['registros'], key=lambda r: (r['data'], r['id']), reverse=True)
ids = set()
for r in regs:
    for c in CAMPOS:
        assert c in r, '%s: falta o campo %s' % (r.get('id'), c)
    assert re.fullmatch(r'\d{4}-\d{2}-\d{2}-[a-z0-9-]+', r['id']), r['id']
    assert r['id'] not in ids, 'id repetido: ' + r['id']
    ids.add(r['id'])
    assert r['orgao'] in ORGAOS, r['id']
    assert r['impacto'] in ('Alto', 'Médio'), r['id']
    assert r['links'] and all(l['url'].startswith('https://') for l in r['links']), r['id']
    assert r['providencias'] and r['documentos'], r['id']

# ---------- moldura copiada de temas.html
base = ler('temas.html')
cab = re.search(r'<header class="topo">.*?</header>', base, re.S).group(0)
rod = re.search(r'<footer class="rodape">.*?</footer>', base, re.S).group(0)
dlg = re.search(r'<dialog class="aviso".*?</dialog>', base, re.S).group(0)
css = re.search(r'<link rel="stylesheet" href="([^"]+)">', base).group(1)
js = re.search(r'<script src="([^"]+)" defer></script>', base).group(1)
assert 'href="monitor.html"' in cab, 'o menu de temas.html precisa do link para monitor.html'
cab = cab.replace('<a href="temas.html" aria-current="page">', '<a href="temas.html">')
cab = cab.replace('<div class="sub" data-atual>', '<div class="sub">')
# a faixa de idiomas marca o idioma atual (aria-current) e é reescrita depois por i18n/gerar_idiomas.py; não conta aqui
assert re.sub(r'<!-- idiomas:inicio -->.*?<!-- idiomas:fim -->', '', cab, flags=re.S).count('aria-current') == 0, 'cabeçalho copiado ainda marca uma página como atual'
cab_monitor = cab.replace('<a href="monitor.html">', '<a href="monitor.html" aria-current="page">')


def sub(trecho):
    """Ajusta os caminhos para as páginas que ficam na pasta monitor/."""
    for a in ('index.html', 'temas.html', 'monitor.html', 'assets/'):
        trecho = trecho.replace('href="' + a, 'href="../' + a).replace('src="' + a, 'src="../' + a)
    return trecho


def pagina(titulo, descricao, caminho, corpo, cabecalho, nivel=0, extra_head='', tipo='website'):
    p = '../' * nivel
    url = SITE + '/' + caminho
    moldura = lambda t: sub(t) if nivel else t
    return '''<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{t} | Fernando Pinto Advogados</title>
<meta name="description" content="{d}">
<link rel="canonical" href="{u}">
<meta name="theme-color" content="#f7f7f4">
<link rel="icon" href="{p}assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="{p}assets/apple-touch-icon.png">
<meta property="og:type" content="{tipo}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Fernando Pinto Advogados">
<meta property="og:title" content="{t} | Fernando Pinto Advogados">
<meta property="og:description" content="{d}">
<meta property="og:url" content="{u}">
<meta property="og:image" content="{s}/assets/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="{p}assets/fonts/jost-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<script>/*anima*/document.documentElement.className+=' anima';setTimeout(function(){{if(!window.FP_REV)document.documentElement.className=document.documentElement.className.replace(' anima','')}},3500)</script>
<link rel="stylesheet" href="{p}{css}">
{extra}</head>
<body>
<a class="pular" href="#conteudo">Ir para o conteúdo</a>

{cab}

<main id="conteudo">
{corpo}
</main>

{rod}

{dlg}
<script src="{p}{js}" defer></script>
</body>
</html>
'''.format(t=html.escape(titulo), d=html.escape(descricao, quote=True), u=url, p=p, tipo=tipo, s=SITE,
           css=css, js=js, extra=extra_head, cab=moldura(cabecalho), corpo=corpo, rod=moldura(rod),
           dlg=moldura(dlg))


# ---------- página do Monitor
# site de origem de cada link oficial: o CSS mostra a pré-visualização (assets/fontes/<chave>.jpg) e o domínio
SITIOS = [('planalto.gov.br', 'planalto'), ('stf.jus.br', 'stf'), ('stj.jus.br', 'stj'),
          ('normas.receita.fazenda.gov.br', 'receita-normas'), ('gov.br/receitafederal', 'receita'),
          ('regularize.pgfn.gov.br', 'regularize'), ('gov.br/pgfn', 'pgfn'), ('gov.br/carf', 'carf')]


def sitio(url):
    dominio = re.sub(r'^www\.', '', re.match(r'https?://([^/]+)', url).group(1))
    for trecho, chave in SITIOS:
        if trecho in url:
            return chave, dominio
    return '', dominio


def opcoes(valores):
    return ''.join('<option>%s</option>' % e(v) for v in valores)


def unicos(chave):
    vistos = []
    for r in regs:
        for v in (r[chave] if isinstance(r[chave], list) else [r[chave]]):
            if v not in vistos:
                vistos.append(v)
    return vistos


def cartao(r):
    return '''<article class="registro" id="r-{id}" data-id="{id}" data-orgao="{orgao}" data-tipo="{tipo}" data-impacto="{impacto}" data-favoravel="{fav}" data-temas="{temas}" data-precedentes="{prec}" data-prov="{nprov}" data-docs="{ndocs}">
  <p class="quando"><time datetime="{data}">{quando}</time><b>{orgao}</b></p>
  <div class="conteudo">
    <p class="rotulos">{rot}</p>
    <h3><a href="monitor/{id}.html">{titulo}</a></h3>
    <p class="sintese">{resumo}</p>
    <details class="comparar">
      <summary>Comparar a posição anterior e a atual</summary>
      {aa}
      <h4>Como aplicar</h4>
      {aplicar}
    </details>
    <p class="temas-lista">{temas_txt}</p>
    <p class="mais"><a class="elo" href="monitor/{id}.html">Ler o informe completo</a><span class="progresso" hidden></span></p>
  </div>
</article>'''.format(
        id=r['id'], orgao=e(r['orgao']), tipo=e(r['tipo']), impacto=e(r['impacto']), fav='1' if r['favoravel'] else '0',
        temas=e('|'.join(r['temas'])), prec=e('|'.join(r['precedentes'])), nprov=len(r['providencias']),
        ndocs=len(r['documentos']), data=r['data'], quando=curta(r['data']), rot=rotulos(r), titulo=e(r['titulo']),
        resumo=e(r['resumo']), aa=antes_agora(r), aplicar=lista(r['aplicar'], 'ol'),
        temas_txt=' · '.join(e(t) for t in r['temas']))


alertas = [r for r in regs if r.get('alerta')]
bloco_alertas = ''
if alertas:
    linhas = []
    for r in alertas:
        a = r['alerta']
        prazo = (' <span class="prazo" data-prazo="%s">até %s</span>' % (a['prazo'], curta(a['prazo']))) if a.get('prazo') else ''
        linhas.append('<li><a href="monitor/%s.html">%s</a>%s</li>' % (r['id'], e(a['texto']), prazo))
    bloco_alertas = '''
  <section class="secao" id="alertas">
    <div class="contido">
      <h2>Alertas</h2>
      <div>
        <ul class="alertas">
          %s
        </ul>
      </div>
    </div>
  </section>
''' % '\n          '.join(linhas)

n = len(regs)
corpo_monitor = '''
  <section class="interna">
    <div class="contido">
      <h1>Monitor tributário</h1>
      <p class="resumo">Registro de precedentes favoráveis ao contribuinte, atos interpretativos e mudanças operacionais do STF, do STJ, do CARF, da Receita Federal e da PGFN, com efeito prático sobre PER/DCOMP, compensação, habilitação e homologação de créditos, restituição, capacidade de pagamento e transação tributária.</p>
      <p class="criterio">Critério: entram apenas entendimentos favoráveis ao contribuinte, atos interpretativos e mudanças operacionais com impacto concreto. O Monitor não é um panorama completo da jurisprudência. Cada registro indica a fonte oficial, o que foi conferido e o que ainda depende de confirmação. As estratégias são apresentadas como hipóteses: a análise de cada caso define o caminho.</p>
      <p class="meta">Atualizado em {atual} · {n} registro{s}</p>
    </div>
  </section>
{alertas}
  <section class="secao" id="historico">
    <div class="contido">
      <h2>Histórico</h2>
      <div>
        <button type="button" class="filtros-botao" id="filtros-botao" aria-expanded="false" aria-controls="filtros-caixa">Pesquisar histórico</button>
        <div class="filtros-caixa" id="filtros-caixa">
          <div class="filtros-dentro">
        <form class="filtros" id="filtros" aria-label="Filtrar os registros">
          <label>Órgão <select name="orgao"><option value="">Todos</option>{o_orgao}</select></label>
          <label>Tema <select name="tema"><option value="">Todos</option>{o_tema}</select></label>
          <label>Tipo de medida <select name="tipo"><option value="">Todos</option>{o_tipo}</select></label>
          <label>Precedente ou ato <select name="precedente"><option value="">Todos</option>{o_prec}</select></label>
          <label>Impacto <select name="impacto"><option value="">Todos</option><option>Alto</option><option>Médio</option></select></label>
          <label class="busca">Buscar <input type="search" name="q" placeholder="palavra, tema ou número do ato"></label>
          <button type="reset" class="elo">Limpar filtros</button>
        </form>
          </div>
        </div>
        <p class="contagem" id="contagem" aria-live="polite">{n} registro{s}</p>
        <div class="registros">
{cartoes}
        </div>
        <p class="vazio" id="vazio" hidden>Nenhum registro com esses filtros.</p>
      </div>
    </div>
  </section>

  <section class="secao" id="acompanhamento">
    <div class="contido">
      <h2>Acompanhamento</h2>
      <div>
        <p class="destaque">Cada informe traz uma lista de providências, documentos e prazos. O que for marcado aparece aqui, com o andamento de cada item.</p>
        <div id="painel" class="painel"><p class="nota">Nenhuma providência em acompanhamento. Abra um informe e marque as providências e os documentos.</p></div>
        <p class="nota pequena">As marcações ficam salvas apenas neste navegador. Nada é enviado ao escritório.</p>
      </div>
    </div>
  </section>
'''.format(atual=extenso(dados['atualizado']), n=n, s='' if n == 1 else 's', alertas=bloco_alertas,
           o_orgao=opcoes([o for o in ORGAOS if o in unicos('orgao')]), o_tema=opcoes(sorted(unicos('temas'))),
           o_tipo=opcoes(sorted(unicos('tipo'))), o_prec=opcoes(unicos('precedentes')),
           cartoes='\n'.join(cartao(r) for r in regs))

gravar('monitor.html', pagina(
    'Monitor tributário',
    'Precedentes favoráveis ao contribuinte, atos interpretativos e mudanças operacionais do STF, STJ, CARF, Receita Federal e PGFN, com fonte oficial e aplicação prática.',
    'monitor.html', corpo_monitor, cab_monitor,
    # sem JavaScript, o quadro de filtros fica aberto e o botão some
    extra_head='<noscript><style>.filtros-caixa{grid-template-rows:1fr}.filtros-dentro{visibility:visible}.filtros-botao{display:none}</style></noscript>\n'))


# ---------- informes (um por registro)
def bloco(titulo, conteudo, classe=''):
    return '<section class="bloco%s">\n<h2>%s</h2>\n<div>\n%s\n</div>\n</section>' % (
        ' ' + classe if classe else '', titulo, conteudo)


def informe(r):
    assunto = quote('Monitor: ' + r['titulo'], safe='')
    ficha = [('Órgão', e(r['orgao'])), ('Data do ato', e(extenso(r['data']))), ('Tipo de medida', e(r['tipo'])),
             ('Impacto', e(r['impacto'])), ('Temas', ' · '.join(e(t) for t in r['temas'])),
             ('Precedentes e atos', '; '.join(e(p) for p in r['precedentes'])),
             ('Registrado em', e(extenso(r['registro'])))]
    alerta = ''
    if r.get('alerta'):
        a = r['alerta']
        prazo = (' <span class="prazo" data-prazo="%s">Prazo: %s</span>' % (a['prazo'], curta(a['prazo']))) if a.get('prazo') else ''
        alerta = '<p class="alerta-caixa"><b>Alerta.</b> %s%s</p>' % (e(a['texto']), prazo)
    links = '<ul class="links fontes">\n%s\n</ul>' % '\n'.join(
        '  <li><a href="%s" data-site="%s" data-dominio="%s" target="_blank" rel="noopener noreferrer">%s</a></li>' % (
            (html.escape(l['url'], quote=True),) + sitio(l['url']) + (e(l['rotulo']),)) for l in r['links'])
    prov = '\n'.join(
        '  <li data-prov="%d"><span>%s</span><label>Situação <select><option value="0">A fazer</option>'
        '<option value="1">Em andamento</option><option value="2">Concluída</option></select></label>'
        '<label>Prazo interno <input type="date"></label></li>' % (i, e(p)) for i, p in enumerate(r['providencias']))
    docs = '\n'.join('  <li><label><input type="checkbox" data-doc="%d"> %s</label></li>' % (i, e(d))
                     for i, d in enumerate(r['documentos']))
    acomp = '''<p>Marque o andamento das providências e os documentos já reunidos. Fica salvo apenas neste navegador; nada é enviado ao escritório.</p>
<h3>Providências</h3>
<ul class="providencias">
%s
</ul>
<h3>Documentos</h3>
<ul class="documentos">
%s
</ul>
<p class="situacao" id="situacao" aria-live="polite"></p>
<button type="button" class="elo" id="limpar-acomp">Limpar as marcações</button>''' % (prov, docs)
    estrategias = '<p><b>Principal.</b> %s</p>\n<p><b>Subsidiárias.</b></p>\n%s' % (
        e(r['estrategia_principal']), lista(r['estrategias_subsidiarias']))
    blocos = [
        bloco('O que mudou', antes_agora(r)),
        bloco('Como aplicar', lista(r['aplicar'], 'ol')),
        bloco('Fundamentação jurídica', lista(r['fundamentacao'])),
        bloco('Análise técnica', '\n'.join('<p>%s</p>' % e(p) for p in r['analise'])),
        bloco('Riscos', lista(r['riscos'])),
        bloco('Oportunidades', lista(r['oportunidades'])),
        bloco('Estratégias', estrategias),
        bloco('Recomendações práticas', lista(r['recomendacoes'])),
        bloco('Empresas em recuperação judicial', '<p>%s</p>' % e(r['rj'])),
        bloco('Links oficiais', links),
        bloco('Conferência', '<p class="pequena">%s</p>' % e(r['conferencia'])),
        '<section class="bloco acompanhar" id="acompanhamento" data-id="%s">\n<h2>Acompanhamento</h2>\n<div>\n%s\n</div>\n</section>' % (r['id'], acomp),
    ]
    corpo = '''
<article class="informe">
  <header class="interna">
    <div class="contido">
      <p class="trilha"><a href="../monitor.html">Monitor tributário</a> · Informe de {data}</p>
      <h1>{titulo}</h1>
      <p class="resumo">{resumo}</p>
      <p class="rotulos">{rot}</p>
    </div>
  </header>
  <div class="contido">
    <dl class="ficha">
{ficha}
    </dl>
    {alerta}
{blocos}
    <div class="acoes fim-informe">
      <a class="botao js-contato" href="mailto:fiscal@fernandopintoadv.com.br?subject={assunto}">Fale conosco</a>
      <button type="button" class="elo" data-imprimir>Imprimir ou salvar em PDF</button>
      <a class="elo" href="../monitor.html">Voltar ao monitor</a>
    </div>
    <p class="nota-informe">Fernando Pinto Advogados. Informe de caráter informativo, que não substitui a análise de cada caso. As estratégias são hipóteses a avaliar conforme o contexto. Fontes e limites da conferência estão indicados acima.</p>
  </div>
</article>
'''.format(data=extenso(r['data']), titulo=e(r['titulo']), resumo=e(r['resumo']), rot=rotulos(r),
           ficha='\n'.join('      <div><dt>%s</dt><dd>%s</dd></div>' % f for f in ficha), alerta=alerta,
           blocos='\n'.join(blocos), assunto=assunto)
    ld = {'@context': 'https://schema.org', '@type': 'Article', 'headline': r['titulo'][:110],
          'datePublished': r['registro'], 'dateModified': r['registro'], 'inLanguage': 'pt-BR',
          'author': {'@type': 'Organization', 'name': 'Fernando Pinto Advogados', 'url': SITE + '/'},
          'publisher': {'@type': 'Organization', 'name': 'Fernando Pinto Advogados'},
          'mainEntityOfPage': '%s/monitor/%s.html' % (SITE, r['id'])}
    extra = '<script type="application/ld+json">%s</script>\n' % json.dumps(ld, ensure_ascii=False)
    return pagina(r['titulo'], r['resumo'][:300], 'monitor/%s.html' % r['id'], corpo, cab_monitor, 1, extra, 'article')


for antigo in os.listdir(os.path.join(RAIZ, 'monitor')):
    if antigo.endswith('.html') and antigo[:-5] not in ids:
        os.remove(os.path.join(RAIZ, 'monitor', antigo))
for r in regs:
    gravar('monitor/%s.html' % r['id'], informe(r))

# ---------- últimos registros na página inicial
ini = ler('index.html')
ultimos = '\n'.join('          <a href="monitor/%s.html"><b>%s</b><span>%s · %s</span></a>' % (
    r['id'], e(r['titulo']), curta(r['data']), e(r['orgao'])) for r in regs[:3])
novo = ('<!-- monitor:inicio -->\n        <nav class="eixos" aria-label="Últimos registros do monitor">\n%s\n'
        '        </nav>\n        <!-- monitor:fim -->' % ultimos)
ini, k = re.subn(r'<!-- monitor:inicio -->.*?<!-- monitor:fim -->', lambda m: novo, ini, flags=re.S)
assert k == 1, 'marcadores do monitor não encontrados em index.html'
gravar('index.html', ini)

# ---------- sitemap
urls = [('', dados['atualizado']), ('temas.html', dados['atualizado']), ('monitor.html', dados['atualizado'])]
urls += [('monitor/%s.html' % r['id'], r['registro']) for r in regs]
gravar('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n%s\n</urlset>\n' % '\n'.join(
    '  <url><loc>%s/%s</loc><lastmod>%s</lastmod></url>' % (SITE, u, d) for u, d in urls))

print('Monitor gerado: %d registros, %d alertas, atualizado em %s' % (n, len(alertas), dados['atualizado']))

# versões em outros idiomas e faixa de idiomas de todas as páginas
_idiomas = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'i18n', 'gerar_idiomas.py')
if os.path.exists(_idiomas):
    import subprocess, sys
    subprocess.run([sys.executable, _idiomas], check=True)
