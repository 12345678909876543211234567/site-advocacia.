#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Gera o Monitor jurídico (todas as áreas de atuação) a partir de monitor/dados.json.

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
CAMPOS = ['id', 'data', 'registro', 'area', 'orgao', 'tipo', 'temas', 'impacto', 'favoravel', 'titulo',
          'resumo', 'precedentes', 'antes', 'agora', 'aplicar', 'fundamentacao', 'analise',
          'riscos', 'oportunidades', 'estrategia_principal', 'estrategias_subsidiarias',
          'recomendacoes', 'links', 'providencias', 'documentos', 'conferencia']
# 'rj' (efeitos para empresas em recuperação judicial) é opcional: sem ele, o bloco não aparece no informe.
# 'secoes' também é opcional: seções próprias do informe, cada uma com "titulo" e, nesta ordem, "paragrafos", "itens"
# e "fecho"; aparecem logo depois da fundamentação. Item de lista pode ser texto ou [termo, texto] (termo em destaque).
# 'favoravel' é classificação interna (true, false ou null) e não aparece nas páginas: só false gera etiqueta ("Exige atenção").
# Análise, riscos, oportunidades, estratégias e recomendações vazios não geram bloco no informe.
# Órgãos conhecidos, na ordem em que aparecem no filtro; outro órgão é aceito e entra ao final, em ordem alfabética.
ORGAOS = ['STF', 'STJ', 'TST', 'TSE', 'TCU', 'CARF', 'RFB', 'PGFN', 'Senacon', 'CNDC', 'ANS', 'Anatel', 'Anvisa',
          'ANTT', 'Antaq', 'ANAC', 'ANPD', 'BCB', 'CVM', 'CADE', 'DREI', 'CNJ', 'AGU', 'CGU', 'Presidência', 'Congresso']
# Áreas de atuação cobertas pelo Monitor (campo "area" de cada registro), na ordem do filtro.
AREAS = ['Fiscal', 'Relações de consumo', 'Regulatório e saúde suplementar', 'Societário, contratos e imobiliário',
         'Estratégia empresarial', 'Licitações e contratos públicos', 'Eleitoral']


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


def item(i):
    """Item de lista: texto simples ou [termo, texto], com o termo em destaque."""
    return e(i) if isinstance(i, str) else '<b>%s</b> %s' % (e(i[0]), e(i[1]))


def lista(itens, tag='ul'):
    return '<%s>\n%s\n</%s>' % (tag, '\n'.join('  <li>%s</li>' % item(i) for i in itens), tag)


def rotulos(r):
    # só o registro que pede cautela leva etiqueta; os demais ficam sem marca
    fav = '<span class="marca">Exige atenção</span>' if r['favoravel'] is False else ''
    return '%s<span class="da-area">%s</span><span>%s, impacto %s</span>' % (fav, e(r['area']), e(r['tipo']), e(r['impacto'].lower()))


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
    assert isinstance(r['orgao'], str) and 1 < len(r['orgao']) <= 12, r['id']
    assert r['area'] in AREAS, '%s: área desconhecida (%s)' % (r['id'], r['area'])
    assert r['impacto'] in ('Alto', 'Médio'), r['id']
    assert r['links'] and all(l['url'].startswith('https://') for l in r['links']), r['id']
    assert r['providencias'] and r['documentos'], r['id']

# ---------- moldura copiada de temas.html
base = ler('temas.html')
cab = re.search(r'<header class="topo">.*?</header>', base, re.S).group(0)
rod = re.search(r'<footer class="rodape">.*?</footer>', base, re.S).group(0)
dlg = re.search(r'<dialog class="aviso".*?</dialog>', base, re.S).group(0)
# faixa de novidades: o JavaScript do site a preenche com os registros do Monitor. Desde 30/11/2026 ela fica dentro do
# cabeçalho (última linha dele), para acompanhar a rolagem, e por isso já vem com ele; se voltar a ficar fora, logo
# abaixo do cabeçalho, é copiada à parte.
_fita = re.search(r'<!-- fita:inicio -->.*?<!-- fita:fim -->', base, re.S)
fita = _fita.group(0) if _fita else ''
if fita and fita in cab:
    fita = ''
css = re.search(r'<link rel="stylesheet" href="([^"]+)">', base).group(1)
js = re.search(r'<script src="([^"]+)" defer></script>', base).group(1)
assert 'href="monitor.html"' in cab, 'o menu de temas.html precisa do link para monitor.html'
cab = cab.replace('<a href="temas.html" aria-current="page">', '<a href="temas.html">')
cab = cab.replace('<div class="sub" data-atual>', '<div class="sub">')
# a faixa de idiomas marca o idioma atual (aria-current) e é reescrita depois por i18n/gerar_idiomas.py; não conta aqui
assert re.sub(r'<!-- idiomas:inicio -->.*?<!-- idiomas:fim -->', '', cab, flags=re.S).count('aria-current') == 0, 'cabeçalho copiado ainda marca uma página como atual'
cab_monitor = cab.replace('<a href="monitor.html">Monitor</a>', '<a href="monitor.html" aria-current="page">Monitor</a>')
assert cab_monitor.count('aria-current="page"') == 1, 'o item Monitor do menu não foi encontrado em temas.html'


def sub(trecho):
    """Ajusta os caminhos para as páginas que ficam na pasta monitor/."""
    for a in ('index.html', 'temas.html', 'monitor.html', 'simulador.html', 'recuperacao.html', 'blog.html', 'assets/'):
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
{fita}

<main id="conteudo">
{corpo}
</main>

{rod}

{dlg}
<script src="{p}{js}" defer></script>
</body>
</html>
'''.format(t=html.escape(titulo), d=html.escape(descricao, quote=True), u=url, p=p, tipo=tipo, s=SITE,
           css=css, js=js, extra=extra_head, cab=moldura(cabecalho), fita=moldura(fita), corpo=corpo, rod=moldura(rod),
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
    return '''<article class="registro" id="r-{id}" data-id="{id}" data-area="{area}" data-orgao="{orgao}" data-tipo="{tipo}" data-impacto="{impacto}" data-temas="{temas}" data-precedentes="{prec}" data-prov="{nprov}" data-docs="{ndocs}">
  <p class="quando"><time datetime="{data}">{quando}</time><b{longo}>{orgao}</b></p>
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
        id=r['id'], area=e(r['area']), orgao=e(r['orgao']), longo=' class="longo"' if len(r['orgao']) > 7 else '', tipo=e(r['tipo']), impacto=e(r['impacto']),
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
      <h1>Monitor jurídico</h1>
      <p class="resumo">Breviário de informações selecionadas, especialmente as que impactam o setor empresarial e o contribuinte, nas áreas de atuação do nosso escritório.</p>
      <p class="criterio">Critério editorial: a seleção dos registros e os filtros desta página refletem escolhas do escritório, orientadas por sua visão e por sua missão na advocacia. São interpretações breves e próprias do escritório: não reproduzem, necessariamente, a posição de terceiros nem a orientação dominante, e o Monitor não é um panorama completo da jurisprudência.</p>
      <p class="criterio">O escritório as publica no exercício da liberdade e da independência profissionais (Constituição Federal, art. 133; Lei nº 8.906/1994, arts. 2º, § 3º, 7º, I, e 31, §§ 1º e 2º). Cada registro indica os dispositivos legais aplicáveis, a fonte oficial, o que foi conferido e o que ainda depende de confirmação. As estratégias são apresentadas como hipóteses: a análise de cada caso define o caminho.</p>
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
          <label>Área <select name="area"><option value="">Todas</option>{o_area}</select></label>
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
           o_area=opcoes([a for a in AREAS if a in unicos('area')]),
           o_orgao=opcoes([o for o in ORGAOS if o in unicos('orgao')] + sorted(o for o in unicos('orgao') if o not in ORGAOS)),
           o_tema=opcoes(sorted(unicos('temas'))),
           o_tipo=opcoes(sorted(unicos('tipo'))), o_prec=opcoes(unicos('precedentes')),
           cartoes='\n'.join(cartao(r) for r in regs))

gravar('monitor.html', pagina(
    'Monitor jurídico',
    'Precedentes, atos normativos e mudanças operacionais que impactam o setor empresarial e o contribuinte, nas áreas de atuação do escritório, com os dispositivos legais aplicáveis, a fonte oficial e a aplicação prática.',
    'monitor.html', corpo_monitor, cab_monitor,
    # sem JavaScript, o quadro de filtros fica aberto e o botão some
    extra_head='<noscript><style>.filtros-caixa{grid-template-rows:1fr}.filtros-dentro{visibility:visible}.filtros-botao{display:none}</style></noscript>\n'))


# ---------- informes (um por registro)
def bloco(titulo, conteudo, classe=''):
    return '<section class="bloco%s">\n<h2>%s</h2>\n<div>\n%s\n</div>\n</section>' % (
        ' ' + classe if classe else '', titulo, conteudo)


def informe(r):
    assunto = quote('Monitor: ' + r['titulo'], safe='')
    ficha = [('Área', e(r['area'])), ('Órgão', e(r['orgao'])), ('Data do ato', e(extenso(r['data']))), ('Tipo de medida', e(r['tipo'])),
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
    def secao(s):
        partes = ['<p>%s</p>' % e(p) for p in s.get('paragrafos', [])]
        if s.get('itens'):
            partes.append(lista(s['itens']))
        partes += ['<p>%s</p>' % e(p) for p in s.get('fecho', [])]
        return bloco(e(s['titulo']), '\n'.join(partes))

    blocos = [
        bloco('O que mudou', antes_agora(r)),
        bloco('Como aplicar', lista(r['aplicar'], 'ol')),
        bloco('Fundamentação jurídica', lista(r['fundamentacao'])),
    ] + [secao(s) for s in r.get('secoes', [])] + [
        bloco('Análise técnica', '\n'.join('<p>%s</p>' % e(p) for p in r['analise'])) if r['analise'] else '',
        bloco('Riscos', lista(r['riscos'])) if r['riscos'] else '',
        bloco('Oportunidades', lista(r['oportunidades'])) if r['oportunidades'] else '',
        bloco('Estratégias', estrategias) if r['estrategia_principal'] else '',
        bloco('Recomendações práticas', lista(r['recomendacoes'])) if r['recomendacoes'] else '',
        bloco('Empresas em recuperação judicial', '<p>%s</p>' % e(r['rj'])) if r.get('rj') else '',
        bloco('Links oficiais', links),
        bloco('Conferência', '<p class="pequena">%s</p>' % e(r['conferencia'])),
        '<section class="bloco acompanhar" id="acompanhamento" data-id="%s">\n<h2>Acompanhamento</h2>\n<div>\n%s\n</div>\n</section>' % (r['id'], acomp),
    ]
    corpo = '''
<article class="informe">
  <header class="interna">
    <div class="contido">
      <p class="trilha"><a href="../monitor.html">Monitor jurídico</a> · Informe de {data}</p>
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
      <a class="botao js-contato" href="mailto:{correio}@fernandopintoadv.com.br?subject={assunto}">Fale conosco</a>
      <button type="button" class="elo" data-imprimir>Imprimir ou salvar em PDF</button>
      <a class="elo" href="../monitor.html">Voltar ao monitor</a>
    </div>
    <p class="nota-informe">Fernando Pinto Advogados. Informe de caráter informativo, com a interpretação do escritório, que não é necessariamente a dominante e não substitui a análise de cada caso. As estratégias são hipóteses a avaliar conforme o contexto. Fontes e limites da conferência estão indicados acima.</p>
  </div>
</article>
'''.format(data=extenso(r['data']), titulo=e(r['titulo']), resumo=e(r['resumo']), rot=rotulos(r),
           ficha='\n'.join('      <div><dt>%s</dt><dd>%s</dd></div>' % f for f in ficha), alerta=alerta,
           blocos='\n'.join(b for b in blocos if b), assunto=assunto,
           correio='fiscal' if r['area'] == 'Fiscal' else 'fernandopinto')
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

# ---------- simulador da reforma tributária (simulador.html)
# O conteúdo fica em simulador/conteudo.html; a moldura (cabeçalho, rodapé e janela de contato) é a de temas.html, como no
# Monitor. O estilo e o script próprios estão em assets/simulador-N.css e assets/simulador-N.js (o script é chamado no fim
# do conteúdo). Ao mudar o conteúdo, os parâmetros ou os arquivos, atualizar SIMULADOR_ATUALIZADO.
# SIMULADOR_PUBLICO = False: página de teste, em português, para aprovação do titular (sem item no menu, fora do
# sitemap, com "noindex"; a faixa de idiomas leva à página inicial de cada idioma). Para torná-la pública: pôr True,
# acrescentar <a href="simulador.html">Simulador</a> ao menu de temas.html e de index.html, incluir 'simulador.html'
# em paginas() e na ordem dos grupos de i18n/gerar_idiomas.py e traduzir as unidades novas nos quatro idiomas.
SIMULADOR_ATUALIZADO = '2026-12-16'
SIMULADOR_PUBLICO = True
tem_simulador = os.path.exists(os.path.join(RAIZ, 'simulador', 'conteudo.html'))
if tem_simulador:
    extra_sim = '<link rel="stylesheet" href="assets/simulador-3.css">\n'
    if SIMULADOR_PUBLICO:
        cab_sim = cab.replace('<a href="simulador.html">Simulador</a>', '<a href="simulador.html" aria-current="page">Simulador</a>')
        assert cab_sim.count('aria-current="page"') == 1, 'o item Simulador do menu não foi encontrado em temas.html'
    else:
        cab_sim, k = re.subn(r'href="(en|ru|es|fr)/temas\.html"', r'href="\1/"', cab)
        assert k == 4, 'faixa de idiomas de temas.html fora do formato esperado'
        cab_sim = cab_sim.replace('<a class="idioma-pt" href="temas.html"', '<a class="idioma-pt" href="simulador.html"')
        extra_sim = '<meta name="robots" content="noindex, nofollow">\n' + extra_sim
    gravar('simulador.html', pagina(
        'Simulador da reforma tributária: CBS e IBS em 2027',
        'Estimativa da CBS e do IBS sobre uma operação em 2027, com a alíquota de referência fixada pelo Senado Federal e as '
        'alíquotas de transição do IBS. Cálculo feito no navegador, de caráter informativo.',
        'simulador.html', ler('simulador/conteudo.html').rstrip('\n'), cab_sim, extra_head=extra_sim))

# ---------- recuperação de ativos fiscais (recuperacao.html)
# Mesmo arranjo do simulador: conteúdo em recuperacao/conteudo.html, moldura de temas.html, estilo em
# assets/simulador-3.css + assets/recuperacao-N.css e script em assets/recuperacao-N.js (chamado no fim do conteúdo).
# RECUPERACAO_PUBLICO = True desde 18/12/2026 (no menu, no sitemap e nos quatro idiomas). Com False, vira página de prévia, em português (sem item no
# sitemap, com "noindex"). Para torná-la pública: pôr True, acrescentar <a href="recuperacao.html">Recuperação fiscal</a>
# ao menu de temas.html e de index.html, incluir 'recuperacao.html' em paginas() e na ordem dos grupos de
# i18n/gerar_idiomas.py e traduzir as unidades novas nos quatro idiomas.
RECUPERACAO_ATUALIZADO = '2026-12-18'
RECUPERACAO_PUBLICO = True
tem_recuperacao = os.path.exists(os.path.join(RAIZ, 'recuperacao', 'conteudo.html'))
if tem_recuperacao:
    extra_rec = '<link rel="stylesheet" href="assets/simulador-3.css">\n<link rel="stylesheet" href="assets/recuperacao-1.css">\n'
    if RECUPERACAO_PUBLICO:
        cab_rec = cab.replace('<a href="recuperacao.html">', '<a href="recuperacao.html" aria-current="page">')
    else:
        cab_rec, k = re.subn(r'href="(en|ru|es|fr)/temas\.html"', r'href="\1/"', cab)
        assert k == 4, 'faixa de idiomas de temas.html fora do formato esperado'
        cab_rec = cab_rec.replace('<a class="idioma-pt" href="temas.html"', '<a class="idioma-pt" href="recuperacao.html"')
        extra_rec = '<meta name="robots" content="noindex, nofollow">\n' + extra_rec
    gravar('recuperacao.html', pagina(
        'Recuperação de ativos fiscais: teses e simuladores',
        'As teses tributárias que devolvem dinheiro às empresas, com fontes oficiais e um simulador de estimativa para cada uma. '
        'Cálculo feito no navegador, de caráter informativo.',
        'recuperacao.html', ler('recuperacao/conteudo.html').rstrip('\n'), cab_rec, extra_head=extra_rec))

# ---------- apresentação institucional (apresentacao/index.html)
# Endereço impresso no QR da capa da apresentação em PDF: https://fernandopintoadv.com.br/apresentacao/ (não mudar).
# Conteúdo em apresentacao/conteudo.html (caminhos já com ../), moldura de temas.html; estilo em assets/apresentacao-N.css;
# o PDF e a imagem da capa ficam em assets/. Fora do menu; entra no sitemap e nos quatro idiomas.
APRESENTACAO_ATUALIZADO = '2026-12-21'
tem_apresentacao = os.path.exists(os.path.join(RAIZ, 'apresentacao', 'conteudo.html'))
if tem_apresentacao:
    gravar('apresentacao/index.html', pagina(
        'Apresentação institucional',
        'Apresentação institucional de Fernando Pinto Advogados em PDF, para baixar: o escritório, valores, atuação B2B e B2G, '
        'temas, recuperação de ativos fiscais, simulador, Monitor jurídico, setores e contato.',
        'apresentacao/', ler('apresentacao/conteudo.html').rstrip('\n'), cab, nivel=1,
        extra_head='<link rel="stylesheet" href="../assets/apresentacao-1.css">\n'))
# ---------- blog (blog.html e blog/<id>.html)
# Artigos de Fernando Pinto de Araújo Neto e publicações da imprensa sobre ele, a partir de blog/dados.json (ver
# blog/LEIA-ME.md). A moldura é a de temas.html, como no Monitor; o estilo próprio está em assets/blog-N.css.
IDIOMAS_PUB = {'pt': 'Em português', 'ru': 'Em russo', 'en': 'Em inglês', 'es': 'Em espanhol', 'fr': 'Em francês'}
tem_blog = os.path.exists(os.path.join(RAIZ, 'blog', 'dados.json'))
artigos = []
if tem_blog:
    blog = json.loads(ler('blog/dados.json'))
    artigos = sorted(blog['artigos'], key=lambda a: a['data'], reverse=True)
    imprensa = sorted(blog['na_imprensa'], key=lambda p: p['data'], reverse=True)
    for a in artigos:
        assert re.fullmatch(r'[a-z0-9-]+', a['id']) and a['titulo'] and a['resumo'] and a['paragrafos'], a.get('id')
    for p in imprensa:
        assert p['url'].startswith('https://') and p['idioma'] in IDIOMAS_PUB, p['id']
        assert not p['print'] or os.path.exists(os.path.join(RAIZ, p['print'])), p['id']
    extra_blog = '<link rel="stylesheet" href="assets/blog-2.css">\n'
    cab_blog = cab.replace('<a href="blog.html">Blog</a>', '<a href="blog.html" aria-current="page">Blog</a>')
    assert cab_blog.count('aria-current="page"') == 1, 'o item Blog do menu não foi encontrado em temas.html'

    def item_imprensa(p):
        if p['print']:
            from PIL import Image  # largura e altura do print, para a página não saltar ao carregar
            lg, al = Image.open(os.path.join(RAIZ, p['print'])).size
            imagem = ('<img src="%s" width="%d" height="%d" loading="lazy" alt="Reprodução da página publicada por %s">'
                      % (p['print'], lg, al, e(p['veiculo'])))
            classe = 'np-print'
        else:
            imagem = '<span translate="no">%s</span>' % e(p['veiculo'])
            classe = 'np-print np-sem-print'
        return '''        <article class="np-item">
          <a class="{c}" href="{u}" target="_blank" rel="noopener">{img}</a>
          <div class="np-texto">
            <p class="np-veiculo" translate="no">{v}</p>
            <p class="np-meta"><time datetime="{d}">{dx}</time></p>
            <p class="np-idioma">{i}</p>
            <h3 lang="{l}" translate="no">{t}</h3>
            <p>{r}</p>
            <p class="np-link"><a href="{u}" target="_blank" rel="noopener">Ler a publicação original</a></p>
          </div>
        </article>'''.format(c=classe, u=html.escape(p['url'], quote=True), img=imagem, v=e(p['veiculo']), d=p['data'],
                             dx=extenso(p['data']), i=IDIOMAS_PUB[p['idioma']], l='pt-BR' if p['idioma'] == 'pt' else p['idioma'],
                             t=e(p['titulo']), r=e(p['resumo']))

    if artigos:
        lista_artigos = '        <div class="blog-artigos">\n%s\n        </div>' % '\n'.join(
            '          <a href="blog/%s.html"><b>%s</b><span>%s</span><span>%s</span></a>' % (
                a['id'], e(a['titulo']), extenso(a['data']), e(a['resumo'])) for a in artigos)
    else:
        lista_artigos = '        <p class="blog-vazio">Os artigos assinados por Fernando Pinto de Araújo Neto serão publicados aqui.</p>'
    au = blog['autor']
    assert re.fullmatch(r'\+\d{12,13}', au['telefone']), 'telefone do autor fora do formato +55DDDNÚMERO'
    assert not au['foto'] or os.path.exists(os.path.join(RAIZ, au['foto'])), 'foto do autor não encontrada'
    if au['foto']:
        foto_autor = '<img class="blog-autor-foto" src="%s" width="160" height="160" alt="Fernando Pinto de Araújo Neto">' % au['foto']
    else:  # sem foto ainda: iniciais no lugar
        foto_autor = '<span class="blog-autor-foto blog-autor-iniciais" aria-hidden="true" translate="no">FP</span>'
    cartao_autor = '''      <aside class="blog-autor" aria-label="Contato com Fernando Pinto">
        {f}
        <div>
          <p class="blog-autor-nome" translate="no">{n}</p>
          <p class="blog-autor-cargo">{c}</p>
          <a class="blog-autor-fone" href="tel:{t}">Ligar para Fernando Pinto: <span translate="no">{tx}</span></a>
        </div>
      </aside>'''.format(f=foto_autor, n=e(au['nome']), c=e(au['cargo']), t=au['telefone'], tx=e(au['telefone_exibido']))
    corpo_blog = '''  <section class="interna blog-topo">
    <div class="contido">
      <div class="blog-cabeca">
        <h1>Blog</h1>
        <p class="resumo">{ap}</p>
      </div>
{autor}
    </div>
  </section>

  <section class="secao" id="artigos">
    <div class="contido">
      <h2>Artigos</h2>
      <div>
{artigos}
      </div>
    </div>
  </section>

  <section class="secao" id="na-imprensa">
    <div class="contido">
      <h2>Na imprensa</h2>
      <div>
{intro}
        <div class="np-lista">
{itens}
        </div>
      </div>
    </div>
  </section>'''.format(ap=e(blog['apresentacao']), autor=cartao_autor, artigos=lista_artigos,
                       intro='\n'.join('        <p>%s</p>' % e(t) for t in blog['na_imprensa_intro']),
                       itens='\n'.join(item_imprensa(p) for p in imprensa))
    gravar('blog.html', pagina('Blog: artigos e publicações de Fernando Pinto', blog['apresentacao'], 'blog.html',
                               corpo_blog, cab_blog, extra_head=extra_blog))
    for a in artigos:
        corpo_a = '''  <article class="blog-artigo">
  <section class="interna">
    <div class="contido">
      <p class="blog-data"><time datetime="{d}">{dx}</time></p>
      <h1>{t}</h1>
      <p class="resumo">{r}</p>
    </div>
  </section>
  <section class="secao">
    <div class="contido">
      <h2>Fernando Pinto de Araújo Neto</h2>
      <div>
{ps}
        <p class="np-link"><a href="../blog.html">Voltar ao blog</a></p>
      </div>
    </div>
  </section>
  </article>'''.format(d=a['data'], dx=extenso(a['data']), t=e(a['titulo']), r=e(a['resumo']),
                     ps='\n'.join('        <p>%s</p>' % e(x) for x in a['paragrafos']))
        gravar('blog/%s.html' % a['id'], pagina(a['titulo'], a['resumo'], 'blog/%s.html' % a['id'], corpo_a, cab_blog,
                                                 nivel=1, extra_head=sub(extra_blog), tipo='article'))

# ---------- sitemap
urls = [('', dados['atualizado']), ('temas.html', dados['atualizado']), ('monitor.html', dados['atualizado'])]
if tem_simulador and SIMULADOR_PUBLICO:
    urls.append(('simulador.html', SIMULADOR_ATUALIZADO))
if tem_recuperacao and RECUPERACAO_PUBLICO:
    urls.append(('recuperacao.html', RECUPERACAO_ATUALIZADO))
if tem_apresentacao:
    urls.append(('apresentacao/', APRESENTACAO_ATUALIZADO))
if tem_blog:
    urls.append(('blog.html', blog['atualizado']))
    urls += [('blog/%s.html' % a['id'], a['data']) for a in artigos]
urls += [('monitor/%s.html' % r['id'], r['registro']) for r in regs]
gravar('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n%s\n</urlset>\n' % '\n'.join(
    '  <url><loc>%s/%s</loc><lastmod>%s</lastmod></url>' % (SITE, u, d) for u, d in urls))

print('Monitor gerado: %d registros, %d alertas, atualizado em %s' % (n, len(alertas), dados['atualizado']))

# versões em outros idiomas e faixa de idiomas de todas as páginas
_idiomas = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'i18n', 'gerar_idiomas.py')
if os.path.exists(_idiomas):
    import subprocess, sys
    subprocess.run([sys.executable, _idiomas], check=True)
