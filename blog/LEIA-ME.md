# Blog (blog.html)

A página `blog.html` e os artigos `blog/<id>.html` são gerados por `monitor/gerar.py` a partir de `blog/dados.json`.
Rode `python3 monitor/gerar.py` na raiz do site e traduza as unidades novas nos quatro idiomas (ver `i18n/LEIA-ME.md`).

## Novo artigo de Fernando Pinto

Acrescente ao início da lista `"artigos"`:

```json
{
  "id": "titulo-curto-sem-acentos",
  "data": "2027-01-15",
  "titulo": "Título do artigo",
  "resumo": "Uma ou duas frases que aparecem na lista e na descrição da página.",
  "paragrafos": ["Primeiro parágrafo.", "Segundo parágrafo."]
}
```

## Nova publicação na imprensa

Acrescente à lista `"na_imprensa"` (a página ordena da mais recente para a mais antiga):

- `veiculo`, `data` (AAAA-MM-DD), `idioma` (`pt`, `ru`, `en`, `es` ou `fr`), `titulo` (como publicado, não se traduz),
  `resumo` (em português, o que a publicação diz sobre ele), `url` (https) e `print`.
- `print`: recorte da página em `assets/blog/<id>.jpg` (até 960 px de largura), com o nome e a fala dele visíveis.
  Sem print, deixe `""`: a página mostra o nome do veículo no lugar da imagem.
- Só entra o que cita Fernando Pinto de Araújo Neto (ou "Fernando Pinto") de forma inequívoca.
