#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Gera as versões do site em outros idiomas (/en, /ru, /es, /fr) a partir das páginas em português.

Uso, na raiz do site (só a biblioteca padrão do Python):
  python3 i18n/gerar_idiomas.py           gera tudo e lista o que falta traduzir
  python3 i18n/gerar_idiomas.py --fonte   só atualiza i18n/fonte.tsv

Como funciona:
- Cada página em português é lida e dividida em unidades de texto (um parágrafo, um título, um botão).
  Marcas internas viram <1>...</1>, <2/> etc. e precisam aparecer iguais na tradução.
- i18n/fonte.tsv lista as unidades (código e texto em português). i18n/<idioma>.tsv traz "código<TAB>tradução".
- Unidade sem tradução fica em português na página do idioma e é listada ao final.
- Um idioma só ganha link próprio na faixa do topo quando não falta nenhuma unidade fora do Monitor; até lá
  o link abre a tradução automática do Google, com aviso. Unidades novas do Monitor (registro do dia ainda
  não traduzido) não derrubam o idioma: ficam em português até a tradução entrar em i18n/<idioma>.tsv.
- Datas, contagens e rótulos previsíveis do Monitor são traduzidos por regra (função regra), sem arquivo.
- A faixa de idiomas e os links hreflang de todas as páginas (inclusive as em português) são reescritos aqui.
"""
import glob, hashlib, html, json, os, re, sys
from html.parser import HTMLParser
from urllib.parse import quote, unquote

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIGEM = 'https://fernandopintoadv.com.br/'
# código, nome no próprio idioma, og:locale, rótulo da faixa, nota de tradução, texto do link para o original
IDIOMAS = [
 ('en', 'English', 'en_GB', 'Languages',
  'Translation produced by artificial intelligence. It may contain errors of interpretation; the Portuguese text is the reference version.',
  'Portuguese version'),
 ('ru', 'Русский', 'ru_RU', 'Языки',
  'Перевод выполнен искусственным интеллектом. Возможны ошибки толкования; исходной версией является текст на португальском языке.',
  'Версия на португальском'),
 ('es', 'Español', 'es_ES', 'Idiomas',
  'Traducción realizada por inteligencia artificial. Puede contener errores de interpretación; el texto en portugués es la versión de referencia.',
  'Versión en portugués'),
 ('fr', 'Français', 'fr_FR', 'Langues',
  'Traduction réalisée par intelligence artificielle. Elle peut contenir des erreurs d’interprétation ; le texte en portugais est la version de référence.',
  'Version en portugais'),
]
B = '<svg viewBox="0 0 18 12" aria-hidden="true">%s</svg>'
BANDEIRAS = {
 'pt': B % '<rect width="18" height="12" fill="#009b3a"/><path d="M9 1.3 16.2 6 9 10.7 1.8 6z" fill="#fedf00"/><circle cx="9" cy="6" r="2.5" fill="#002776"/>',
 'en': B % '<rect width="18" height="12" fill="#012169"/><path d="M0 0 18 12M18 0 0 12" stroke="#fff" stroke-width="2.4"/><path d="M0 0 18 12M18 0 0 12" stroke="#c8102e" stroke-width="1"/><path d="M9 0v12M0 6h18" stroke="#fff" stroke-width="4"/><path d="M9 0v12M0 6h18" stroke="#c8102e" stroke-width="2.2"/>',
 'ru': B % '<rect width="18" height="12" fill="#fff"/><rect y="4" width="18" height="4" fill="#0039a6"/><rect y="8" width="18" height="4" fill="#d52b1e"/>',
 'es': B % '<rect width="18" height="12" fill="#aa151b"/><rect y="3" width="18" height="6" fill="#f1bf00"/>',
 'fr': B % '<rect width="6" height="12" fill="#0055a4"/><rect x="6" width="6" height="12" fill="#fff"/><rect x="12" width="6" height="12" fill="#ef4135"/>',
}
NOME = '<span class="nome">%s</span><span class="sigla">%s</span>'   # nome por extenso; sigla nas telas estreitas
# textos usados pelo JavaScript (assets/site-N.js, função tr)
JS_TEXTOS = ['Menu', 'Fechar', 'Nome', 'Empresa', 'Telefone', 'Mensagem (sem documentos sigilosos neste primeiro contato)',
             'Olá. Escrevo a respeito do {tema}.', 'Tema', 'Atuação',
             '{a} de {b} providências concluídas', '{n} em andamento', '{a} de {b} documentos', 'próximo prazo interno: {d}',
             'faltam {n} dias', 'falta 1 dia', 'vence hoje', 'prazo encerrado', '1 registro', '{n} registros', '{a} de {b} registros',
             'Pausar a faixa de novidades', 'Continuar a faixa de novidades', 'Temas',
             'Abrir todos', 'Fechar todos',
             'Arraste ou use as setas para escolher', 'Ver em lista', 'Ver em giro', 'Pausar', 'Girar sozinho']   # assets/carrossel-N.js

VAZIOS = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
EM_LINHA = {'a', 'b', 'i', 'em', 'strong', 'small', 'span', 'br', 'abbr', 'sup', 'sub', 'u', 'mark', 'time', 'wbr'}
PULAR = {'script', 'style', 'svg', 'template'}


def pula(n):
    """Etiquetas que não se traduzem; o mapa de atuação (svg.mapa-svg) tem nomes de lugares e se traduz."""
    return n['tag'] in PULAR and not (n['tag'] == 'svg' and 'mapa-svg' in (attr(n, 'class') or '').split())
ATRIBUTOS = ('aria-label', 'alt', 'title', 'placeholder')
LETRA = re.compile(r'[A-Za-zÀ-ÿА-яЁё]')
MARCA = re.compile(r'(</?\d+/?>)')
NB = re.compile(r'(nº|n°|n\.º|No\.|Nos\.|№|\barts?\.|\bArts?\.|§§?|\bст\.|\bстт\.|\bitens|\bitems) ')


class Arvore(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.raiz = {'t': 'el', 'tag': '#raiz', 'f': [], 'attrs': []}
        self.pilha = [self.raiz]

    def _add(self, n):
        self.pilha[-1]['f'].append(n)

    def handle_decl(self, d): self._add({'t': 'cru', 'v': '<!%s>' % d})
    def handle_comment(self, d): self._add({'t': 'cru', 'v': '<!--%s-->' % d})
    def handle_pi(self, d): self._add({'t': 'cru', 'v': '<?%s>' % d})
    def handle_data(self, d): self._add({'t': 'txt', 'v': d})
    def handle_entityref(self, n): self._add({'t': 'txt', 'v': '&%s;' % n})
    def handle_charref(self, n): self._add({'t': 'txt', 'v': '&#%s;' % n})

    def handle_starttag(self, tag, attrs):
        if tag == 'option' and self.pilha[-1]['tag'] == 'option':
            self.pilha.pop()
        n = {'t': 'el', 'tag': tag, 'ini': self.get_starttag_text(), 'attrs': list(attrs), 'f': [], 'vazio': tag in VAZIOS}
        self._add(n)
        if tag not in VAZIOS:
            self.pilha.append(n)

    def handle_startendtag(self, tag, attrs):
        self._add({'t': 'el', 'tag': tag, 'ini': self.get_starttag_text(), 'attrs': list(attrs), 'f': [], 'vazio': True})

    def handle_endtag(self, tag):
        for i in range(len(self.pilha) - 1, 0, -1):
            if self.pilha[i]['tag'] == tag:
                for n in self.pilha[i:]:
                    n['fim'] = True
                del self.pilha[i:]
                return


def ler(html_txt):
    a = Arvore(); a.feed(html_txt); a.close()
    return a.raiz


def escrever(n):
    if n['t'] != 'el':
        return n['v']
    dentro = ''.join(escrever(f) for f in n['f'])
    if n['tag'] == '#raiz':
        return dentro
    if n.get('vazio'):
        return n['ini']
    return n['ini'] + dentro + ('</%s>' % n['tag'] if n.get('fim') else '')


def attr(n, nome):
    for k, v in n['attrs']:
        if k == nome:
            return v
    return None


def refaz_ini(n):
    partes = ['<' + n['tag']]
    for k, v in n['attrs']:
        partes.append(' %s' % k if v is None else ' %s="%s"' % (k, html.escape(v, quote=True)))
    n['ini'] = ''.join(partes) + '>'


def cod(txt):
    return hashlib.sha1(txt.encode('utf-8')).hexdigest()[:7]


def limpa(txt):
    txt = txt.replace('&nbsp;', ' ').replace('\xa0', ' ')
    return re.sub(r'\s+', ' ', html.unescape(txt)).strip()


def tem_texto(n):
    if n['t'] == 'txt':
        return bool(LETRA.search(html.unescape(n['v'])))
    if n['t'] != 'el' or pula(n):
        return False
    return any(tem_texto(f) for f in n['f'])


def serie(nos, marcas):
    """Texto de uma sequência em linha, com marcas numeradas no lugar das etiquetas."""
    out = []
    for n in nos:
        if n['t'] == 'txt':
            out.append(n['v'])
        elif n['t'] == 'el':
            marcas.append(n); k = len(marcas)
            if n.get('vazio') or pula(n):
                out.append('<%d/>' % k)
            else:
                out.append('<%d>%s</%d>' % (k, serie(n['f'], marcas), k))
    return ''.join(out)


def unidades(n, achar):
    """Percorre a árvore; achar(tipo, fonte, dados) recebe cada unidade e devolve a tradução ou None."""
    if n['t'] != 'el' or pula(n) or attr(n, 'translate') == 'no':
        return
    if n['tag'] != '#raiz':
        mudou = False
        if n['tag'] == 'meta' and (attr(n, 'name') == 'description' or attr(n, 'property') in ('og:title', 'og:description')):
            nomes = ('content',)
        else:
            nomes = ATRIBUTOS
        for i, (k, v) in enumerate(n['attrs']):
            if k in nomes and v and LETRA.search(v):
                t = achar('atributo', limpa(v), None)
                if t is not None:
                    n['attrs'][i] = (k, t); mudou = True
        if n['tag'] == 'option' and attr(n, 'value') is None:
            n['attrs'].append(('value', limpa(''.join(f['v'] for f in n['f'] if f['t'] == 'txt')))); mudou = True
        if mudou:
            refaz_ini(n)
    # divide os filhos em sequências em linha, separadas por elementos de bloco e comentários
    filhos, seqs, atual = n['f'], [], []
    for f in filhos:
        em_linha = f['t'] == 'txt' or (f['t'] == 'el' and f['tag'] in EM_LINHA and attr(f, 'translate') != 'no')
        if em_linha:
            atual.append(f)
        else:
            if atual: seqs.append(atual); atual = []
            seqs.append(f)
    if atual: seqs.append(atual)
    novos = []
    for s in seqs:
        if isinstance(s, dict):
            unidades(s, achar); novos.append(s); continue
        texto_direto = any(f['t'] == 'txt' and LETRA.search(html.unescape(f['v'])) for f in s)
        if not texto_direto:
            for f in s:
                unidades(f, achar)
            novos.extend(s); continue
        marcas = []
        bruto = serie(s, marcas)
        fonte = limpa(bruto)
        t = achar('texto', fonte, marcas)
        if t is None:
            novos.extend(s); continue
        ini = re.match(r'\s*', bruto).group(0); fim = re.search(r'\s*$', bruto).group(0)
        partes = []
        for p in MARCA.split(t):
            m = re.fullmatch(r'<(/?)(\d+)(/?)>', p)
            if not m:
                partes.append(NB.sub(lambda x: x.group(1) + '&nbsp;', html.escape(p, quote=False)))
                continue
            no = marcas[int(m.group(2)) - 1]
            if m.group(1):
                partes.append('</%s>' % no['tag'])
            elif m.group(3):
                partes.append(escrever(no))
            else:
                partes.append(no['ini'])
        novos.append({'t': 'cru', 'v': ini + ''.join(partes) + fim})
    n['f'] = novos


def marcas_de(txt):
    return sorted(MARCA.findall(txt))


MESES_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
MESES = {
 'en': ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
 'es': ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
 'fr': ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
 'ru': ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
}
ATOS = [('Lei Complementar', {'en': 'Complementary Law No.', 'es': 'Ley Complementaria n.º', 'fr': 'Loi complémentaire n°', 'ru': 'Дополнительный закон №'}),
        ('Decreto-Lei', {'en': 'Decree-Law No.', 'es': 'Decreto-Ley n.º', 'fr': 'Décret-loi n°', 'ru': 'Декрет-закон №'}),
        ('Emenda Constitucional', {'en': 'Constitutional Amendment No.', 'es': 'Enmienda Constitucional n.º', 'fr': 'Amendement constitutionnel n°', 'ru': 'Конституционная поправка №'}),
        ('Decreto', {'en': 'Decree No.', 'es': 'Decreto n.º', 'fr': 'Décret n°', 'ru': 'Декрет №'}),
        ('Lei', {'en': 'Law No.', 'es': 'Ley n.º', 'fr': 'Loi n°', 'ru': 'Закон №'}),
        ('IN RFB', {'en': 'IN RFB No.', 'es': 'IN RFB n.º', 'fr': 'IN RFB n°', 'ru': 'IN RFB №'})]
DATA = r'(\d{1,2})º? de (%s) de (\d{4})' % '|'.join(MESES_PT)
MAX_PENDENTES_MONITOR = 60   # acima disso o idioma volta ao link de tradução automática
# órgãos do Monitor: siglas ficam iguais; os que são palavras têm tradução fixa
SIGLA = re.compile(r'^(STF|STJ|TST|TSE|TCU|CARF|RFB|PGFN|Senacon|CNDC|ANS|Anatel|Anvisa|ANTT|Antaq|ANAC|ANPD|BCB|CVM|CADE|DREI|CNJ|AGU|CGU)$')
ORGAOS_T = {'Presidência': {'en': 'Presidency', 'es': 'Presidencia', 'fr': 'Présidence', 'ru': 'Президент'},
            'Congresso': {'en': 'Congress', 'es': 'Congreso', 'fr': 'Congrès', 'ru': 'Конгресс'}}


def data_em(c, dia, mes, ano):
    d, m = int(dia), MESES[c][MESES_PT.index(mes)]
    if c == 'en':
        return '%d %s %s' % (d, m, ano)
    if c == 'es':
        return '%s de %s de %s' % ('1.º' if d == 1 else d, m, ano)
    if c == 'fr':
        return '%s %s %s' % ('1er' if d == 1 else d, m, ano)
    return '%d %s %s г.' % (d, m, ano)


def contagem(c, n):
    n = int(n)
    if c == 'en':
        return '1 entry' if n == 1 else '%d entries' % n
    if c == 'es':
        return '1 registro' if n == 1 else '%d registros' % n
    if c == 'fr':
        return '1 entrée' if n == 1 else '%d entrées' % n
    return '1 запись' if n == 1 else 'записей: %d' % n


def regra(fonte, c):
    """Tradução por regra de textos previsíveis do Monitor (datas, contagens). None se não houver regra."""
    m = re.match('^%s$' % DATA, fonte)
    if m:
        return data_em(c, *m.groups())
    m = re.match(r'^Atualizado em %s · (\d+) registros?$' % DATA, fonte)
    if m:
        d = data_em(c, *m.groups()[:3])
        return {'en': 'Updated on %s · %s', 'es': 'Actualizado el %s · %s', 'fr': 'Mis à jour le %s · %s', 'ru': 'Обновлено %s · %s'}[c] % (d, contagem(c, m.group(4)))
    m = re.match(r'^(\d+) registros?$', fonte)
    if m:
        return contagem(c, m.group(1))
    m = re.match(r'^<1>Monitor jurídico</1> · Informe de %s$' % DATA, fonte)
    if m:
        d = data_em(c, *m.groups())
        return {'en': '<1>Legal Monitor</1> · Report of %s', 'es': '<1>Monitor jurídico</1> · Informe del %s', 'fr': '<1>Veille juridique</1> · Note du %s', 'ru': '<1>Правовой монитор</1> · Обзор от %s'}[c] % d
    m = re.match(r'^até (\d\d)/(\d\d)/(\d{4})$', fonte)
    if m:
        return {'en': 'until %s/%s/%s', 'es': 'hasta el %s/%s/%s', 'fr': 'jusqu’au %s/%s/%s', 'ru': 'до %s.%s.%s'}[c] % m.groups()
    if SIGLA.match(fonte):          # órgão que é sigla: igual em todos os idiomas
        return fonte
    m = re.match(r'^(\d\d/\d\d/\d{4}) · (.+)$', fonte)   # "13/11/2026 · STF", na página inicial
    if m:
        if SIGLA.match(m.group(2)):
            return fonte
        if m.group(2) in ORGAOS_T:
            return '%s · %s' % (m.group(1), ORGAOS_T[m.group(2)][c])
    if fonte in ORGAOS_T:
        return ORGAOS_T[fonte][c]
    for pt, tr in ATOS:   # rótulos das fontes: "Lei nº 13.988/2020" etc.
        m = re.match('^%s nº ([\\d.]+/\\d{4})$' % pt, fonte)
        if m:
            return '%s %s' % (tr[c], m.group(1))
    return None


def textos_script(txt):
    """Textos marcados T('…') e F('…') no script próprio da página (assets/recuperacao-N.js); vão para window.REC_T."""
    m = re.search(r'<script src="(assets/recuperacao-\d+\.js)"', txt)
    if not m:
        return []
    js = open(os.path.join(RAIZ, m.group(1)), encoding='utf-8').read()
    vistos = []
    for x in re.findall(r"\b[TF]\('((?:[^'\\]|\\.)*)'", js):
        x = re.sub(r"\\(.)", r"\1", x)
        if x not in vistos and LETRA.search(x):
            vistos.append(x)
    return vistos


CHAVES = re.compile(r'\{\w+\}')


def endereco(rel):
    """Endereço público da página: '' para a inicial; 'pasta/' para pasta/index.html; o próprio caminho nas demais."""
    if rel == 'index.html':
        return ''
    return rel[:-len('index.html')] if rel.endswith('/index.html') else rel


def paginas():
    ps = ['index.html', 'temas.html', 'monitor.html', 'simulador.html', 'recuperacao.html', 'apresentacao/index.html', 'blog.html'] + sorted('blog/' + os.path.basename(p) for p in glob.glob(os.path.join(RAIZ, 'blog', '*.html'))) + sorted('monitor/' + os.path.basename(p) for p in glob.glob(os.path.join(RAIZ, 'monitor', '*.html')))
    return [p for p in ps if os.path.exists(os.path.join(RAIZ, p))]


def carregar(lang):
    p = os.path.join(RAIZ, 'i18n', lang + '.tsv')
    d = {}
    if os.path.exists(p):
        for linha in open(p, encoding='utf-8'):
            linha = linha.rstrip('\n')
            m = re.match(r'^([0-9a-f]{7})\s+(\S.*)$', linha)
            if m:   # "código tradução" (separados por tabulação ou espaço); o resto é comentário
                d[m.group(1)] = m.group(2).strip()
    return d


def faixa(rel, lang, prontos):
    """Faixa de idiomas da página `rel` (caminho em português), na versão `lang` ('pt' ou idioma)."""
    prof = rel.count('/') + (0 if lang == 'pt' else 1)
    base = '../' * prof
    alvo = endereco(rel)
    rotulo = 'Idiomas' if lang == 'pt' else [i[3] for i in IDIOMAS if i[0] == lang][0]
    l = ['<!-- idiomas:inicio -->', '  <div class="idiomas-faixa">',
         '    <nav class="idiomas" aria-label="%s" translate="no">' % rotulo,
         '      <a class="idioma-pt" href="%s" lang="pt-BR" hreflang="pt-BR" title="Português"%s>%s</a>' % (
             (base + alvo) or './', ' aria-current="true"' if lang == 'pt' else '', BANDEIRAS['pt'] + NOME % ('Português', 'PT'))]
    for c, nome in [(i[0], i[1]) for i in IDIOMAS]:
        if c in prontos:
            l.append('      <a href="%s%s/%s" lang="%s" hreflang="%s" title="%s"%s>%s%s</a>' % (base, c, alvo, c, c, nome, ' aria-current="true"' if lang == c else '', BANDEIRAS[c], NOME % (nome, c.upper())))
        else:
            u = quote(ORIGEM + alvo, safe='')
            l.append('      <a href="https://translate.google.com/translate?sl=pt&amp;tl=%s&amp;u=%s" data-idioma="%s" data-auto lang="%s" hreflang="%s" title="%s" rel="nofollow">%s%s</a>' % (c, u, c, c, c, nome, BANDEIRAS[c], NOME % (nome, c.upper())))
    return '\n'.join(l + ['    </nav>', '  </div>', '  <!-- idiomas:fim -->'])


def por_faixa(txt, nova):
    txt, k = re.subn(r'<!-- idiomas:inicio -->.*?<!-- idiomas:fim -->', lambda m: nova, txt, count=1, flags=re.S)
    assert k == 1, 'página sem a faixa de idiomas'
    return txt


def alternativas(rel, prontos):
    """Links hreflang da página `rel` (iguais em todas as versões dela)."""
    alvo = endereco(rel)
    l = ['<!-- hreflang:inicio -->', '<link rel="alternate" hreflang="pt-BR" href="%s%s">' % (ORIGEM, alvo)]
    l += ['<link rel="alternate" hreflang="%s" href="%s%s/%s">' % (c, ORIGEM, c, alvo) for c, *_ in IDIOMAS if c in prontos]
    return '\n'.join(l + ['<link rel="alternate" hreflang="x-default" href="%s%s">' % (ORIGEM, alvo), '<!-- hreflang:fim -->'])


def por_hreflang(txt, bloco):
    if '<!-- hreflang:inicio -->' in txt:
        return re.sub(r'<!-- hreflang:inicio -->.*?<!-- hreflang:fim -->', lambda m: bloco, txt, count=1, flags=re.S)
    novo, k = re.subn(r'(<link rel="canonical"[^>]*>)', lambda m: m.group(1) + '\n' + bloco, txt, count=1)
    return novo if k else txt.replace('</head>', bloco + '\n</head>', 1)


def main():
    ps = paginas()
    fontes = {p: open(os.path.join(RAIZ, p), encoding='utf-8').read() for p in ps}
    # 1) catálogo das unidades em português
    catalogo, onde, no_monitor = {}, {}, set()   # no_monitor: unidades que aparecem em páginas do Monitor

    def coleta(pag):
        def achar(tipo, fonte, marcas):
            if not fonte or not LETRA.search(fonte):
                return None
            k = cod(fonte)
            if k not in catalogo:
                catalogo[k] = fonte; onde[k] = pag
            if pag.startswith('monitor'):
                no_monitor.add(k)
            return None
        return achar
    for p in ps:
        unidades(ler(fontes[p]), coleta(p))
    for s in JS_TEXTOS:
        catalogo.setdefault(cod(s), s); onde.setdefault(cod(s), 'javascript')
    scripts = {p: textos_script(fontes[p]) for p in ps}
    for p, lista in scripts.items():
        for s in lista:
            catalogo.setdefault(cod(s), s); onde.setdefault(cod(s), p)
    grupos = {}
    for k, pag in onde.items():
        grupos.setdefault('monitor' if pag.startswith('monitor') else 'blog.html' if pag.startswith('blog/') else pag, []).append(k)
    with open(os.path.join(RAIZ, 'i18n', 'fonte.tsv'), 'w', encoding='utf-8') as f:
        f.write('# Unidades de texto do site em português. Gerado por i18n/gerar_idiomas.py; não editar.\n')
        for g in ('javascript', 'index.html', 'temas.html', 'simulador.html', 'recuperacao.html', 'apresentacao/index.html', 'blog.html', 'monitor'):
            if g in grupos:
                f.write('# ---- %s\n' % g)
                for k in grupos[g]:
                    f.write('%s\t%s\n' % (k, catalogo[k]))
    print('unidades em português: %d (%d palavras)' % (len(catalogo), sum(len(v.split()) for v in catalogo.values())))
    if '--fonte' in sys.argv:
        return

    # 2) traduções e idiomas completos
    trad, faltas, prontos = {}, {}, []
    for c, *_ in IDIOMAS:
        d = carregar('comum'); d.update(carregar(c))   # comum.tsv: unidades iguais em todos os idiomas (nomes, endereços, datas)
        ok = {}
        for k, v in d.items():
            if k in catalogo and marcas_de(v) == marcas_de(catalogo[k]) and sorted(CHAVES.findall(v)) == sorted(CHAVES.findall(catalogo[k])):
                ok[k] = v
            elif k in catalogo:
                print('  [%s] marcas diferentes em %s: %s' % (c, k, v[:60]))
        for k, fonte in catalogo.items():   # datas e contagens: por regra, quando o arquivo não traz
            if k not in ok:
                r = regra(fonte, c)
                if r:
                    ok[k] = r
        trad[c] = ok
        faltas[c] = [k for k in catalogo if k not in ok]
        fora = [k for k in faltas[c] if k not in no_monitor]   # o título de um registro também aparece na página inicial
        if not fora and len(faltas[c]) <= MAX_PENDENTES_MONITOR:
            prontos.append(c)
        print('  %s: %d de %d unidades traduzidas%s' % (c, len(ok), len(catalogo), '' if not faltas[c] else ' — faltam: ' + ' '.join(faltas[c][:12]) + (' …' if len(faltas[c]) > 12 else '')))
        if faltas[c] and c in prontos:
            print('     (só unidades do Monitor: ficam em português até serem traduzidas em i18n/%s.tsv)' % c)

    # 3) faixa de idiomas nas páginas em português
    for p in ps:
        novo = por_hreflang(por_faixa(fontes[p], faixa(p, 'pt', prontos)), alternativas(p, prontos))
        if novo != fontes[p]:
            open(os.path.join(RAIZ, p), 'w', encoding='utf-8').write(novo)

    # 4) páginas de cada idioma completo
    urls = []
    for c, nome, locale, rotulo, nota, elo in IDIOMAS:
        if c not in prontos:
            continue
        d = trad[c]
        js = json.dumps({s: d[cod(s)] for s in JS_TEXTOS}, ensure_ascii=False).replace('</', '<\\/')
        for p in ps:
            arv = ler(fontes[p])
            unidades(arv, lambda tipo, fonte, marcas: d.get(cod(fonte)) if fonte and LETRA.search(fonte) else None)
            out = escrever(arv)
            prof = p.count('/') + 1
            alvo = endereco(p)
            out = re.sub(r'<html lang="[^"]*"', '<html lang="%s"' % c, out, count=1)
            out = re.sub(r'((?:href|src)=")((?:\.\./)*assets/)', r'\1../\2', out)
            out = out.replace('href="%s%s"' % (ORIGEM, alvo), 'href="%s%s/%s"' % (ORIGEM, c, alvo), 1)                      # canonical
            out = re.sub(r'(<meta property="og:url" content=")[^"]*', lambda m: m.group(1) + ORIGEM + c + '/' + alvo, out, count=1)
            out = re.sub(r'(<meta property="og:locale" content=")[^"]*', lambda m: m.group(1) + locale, out, count=1)
            out = por_hreflang(por_faixa(out, faixa(p, c, prontos)), alternativas(p, prontos))
            aviso = '<p class="aviso-traducao">%s <a href="%s%s">%s</a></p>' % (html.escape(nota, quote=False), '../' * prof, alvo or './', elo)
            out, k = re.subn(r'(<main id="conteudo">)', lambda m: m.group(1) + '\n' + aviso, out, count=1)
            assert k == 1, p
            if scripts[p]:   # textos do script próprio da página
                rt = json.dumps({x: d[cod(x)] for x in scripts[p]}, ensure_ascii=False).replace('</', '<\\/')
                out, k = re.subn(r'(<script src="[^"]*assets/recuperacao-\d+\.js")', lambda m: '<script>window.REC_T=%s;</script>\n  %s' % (rt, m.group(1)), out, count=1)
                assert k == 1, p
            out, k = re.subn(r'(<script src="[^"]*assets/site-\d+\.js" defer></script>)', lambda m: '<script>window.FP_T=%s;</script>\n%s' % (js, m.group(1)), out, count=1)
            assert k == 1, p

            def assunto(m):   # assunto do e-mail: mantém "Tema NN:" e "Monitor:", traduz o título
                s = unquote(m.group(2))
                x = re.match(r'^(Tema \d+|Monitor): (.+)$', s)
                t = x and d.get(cod(limpa(x.group(2))))
                return m.group(1) + quote('%s: %s' % (x.group(1), t), safe='') if t and not MARCA.search(t) else m.group(0)
            out = re.sub(r'(mailto:[^"?]*\?subject=)([^"&]*)', assunto, out)
            dest = os.path.join(RAIZ, c, p)
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            open(dest, 'w', encoding='utf-8').write(out)
            urls.append('%s/%s' % (c, alvo))

    # 5) mapa do site: acrescenta as páginas dos idiomas
    sm = os.path.join(RAIZ, 'sitemap.xml')
    if os.path.exists(sm):
        s = open(sm, encoding='utf-8').read()
        s = re.sub(r'  <url><loc>%s(?:%s)/[^<]*</loc></url>\n' % (re.escape(ORIGEM), '|'.join(i[0] for i in IDIOMAS)), '', s)
        s = s.replace('</urlset>', ''.join('  <url><loc>%s%s</loc></url>\n' % (ORIGEM, u) for u in urls) + '</urlset>')
        open(sm, 'w', encoding='utf-8').write(s)
    print('idiomas completos: %s; páginas geradas: %d' % (', '.join(prontos) or 'nenhum', len(urls)))


if __name__ == '__main__':
    main()
