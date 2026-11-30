# Versões do site em outros idiomas

O site é escrito em português. As versões em inglês (`/en`), russo (`/ru`), espanhol (`/es`) e francês (`/fr`)
são geradas por `i18n/gerar_idiomas.py` a partir das páginas em português e destes arquivos:

- `fonte.tsv`: todas as unidades de texto em português (código e texto). É gerado; não editar.
- `en.tsv`, `ru.tsv`, `es.tsv`, `fr.tsv`: uma linha por unidade, `código tradução` (código de 7 caracteres,
  um espaço, a tradução). Linha repetida: vale a última.
- `comum.tsv`: unidades iguais em todos os idiomas (nomes, endereços, siglas).

## Como traduzir o que falta

1. Rode `python3 monitor/gerar.py` (ou `python3 i18n/gerar_idiomas.py`). O final da saída lista, por idioma,
   os códigos que faltam ("faltam: ...").
2. Procure cada código em `fonte.tsv` para ler o texto em português.
3. Acrescente ao fim de cada um dos quatro arquivos a linha `código tradução`.
4. Rode de novo até aparecer "N de N unidades traduzidas" nos quatro idiomas.

Regras:

- As marcas `<1>...</1>`, `<2/>` do texto em português têm de aparecer iguais na tradução.
- Traduza o sentido completo, sem resumir e sem acrescentar. Números de leis, artigos, processos, datas e
  valores ficam exatamente como no português.
- Datas por extenso, "N registros", "até DD/MM/AAAA", a linha "Monitor jurídico · Informe de ..." e os órgãos do Monitor (siglas e "Presidência", "Congresso") são
  traduzidas por regra pelo gerador; não precisam de linha nos arquivos.
- Rótulos das fontes ("Lei nº 13.988/2020", "Decreto nº ...", "Lei Complementar nº ...", "Emenda Constitucional nº ...",
  "IN RFB nº ...") também são traduzidos por regra.
- Unidade do Monitor sem tradução fica em português na página do idioma (o idioma não sai do ar), mas deve
  ser traduzida na mesma ronda.

## Glossário (manter)

| Português | English | Español | Français | Русский |
|---|---|---|---|---|
| Lei nº 1/2020 | Law No. 1/2020 | Ley n.º 1/2020 | loi n° 1/2020 | Закон № 1/2020 |
| art. 3º, § 1º | art. 3, § 1 | art. 3.º, § 1.º | art. 3, § 1 (art. 1er) | ст. 3, § 1 |
| arts. 5º a 8º | arts. 5 to 8 | arts. 5.º a 8.º | art. 5 à 8 | ст. 5–8 |
| parágrafo único | sole paragraph | párrafo único | paragraphe unique | единственный параграф |
| IN RFB nº | IN RFB No. | IN RFB n.º | IN RFB n° | IN RFB № |
| Portaria PGFN nº | PGFN Ordinance No. | Portaria PGFN n.º | Portaria PGFN n° | Постановление PGFN № |
| Edital PGDAU nº | PGDAU Notice No. | Edital PGDAU n.º | Edital PGDAU n° | Объявление PGDAU № |
| Súmula CARF nº | CARF Súmula No. | Súmula CARF n.º | Súmula CARF n° | Сумула CARF № |
| Tema 1.500 | Theme 1.500 | Tema 1.500 | Thème 1.500 | Тема 1.500 |
| Receita Federal | Federal Revenue Service | Receita Federal | Receita Federal | Налоговая служба (Receita Federal) |
| Fazenda | the Treasury | la Hacienda | le Trésor | Казначейство |
| Ministério Público | Public Prosecutor’s Office | Ministerio Público | Ministère public | прокуратура (Ministério Público) |
| transação tributária | tax settlement | transacción tributaria | transaction fiscale | налоговое соглашение |
| capacidade de pagamento (CAPAG) | payment capacity (CAPAG) | capacidad de pago (CAPAG) | capacité de paiement (CAPAG) | платёжеспособность (CAPAG) |
| compensação | offsetting / offset | compensación | compensation | зачёт |
| declaração de compensação | offset return | declaración de compensación | déclaration de compensation | декларация о зачёте |
| restituição | refund | restitución | restitution | возврат |
| habilitação de crédito | credit qualification | habilitación del crédito | habilitation du crédit | подтверждение кредита |
| homologação | ratification | homologación | homologation | подтверждение зачёта |
| trânsito em julgado | final judgment | firmeza de la sentencia | décision définitive | вступление решения в законную силу |
| indébito | undue payment | pago indebido | indu | излишне уплаченное |
| glosa | disallowance | rechazo | rejet | отказ в признании |
| saldo negativo | negative balance | saldo negativo | solde négatif | отрицательное сальдо |
| estimativas | monthly estimates | estimaciones | acomptes | авансовые платежи |
| parcelamento | instalment plan | fraccionamiento | échelonnement | рассрочка |
| dívida ativa | enrolled / registered tax debt | deuda activa | dette active | зарегистрированная налоговая задолженность |
| inscrição (em dívida ativa) | registered debt | inscripción | inscription | запись о долге |
| auto de infração | tax assessment notice | acta de infracción | redressement | акт о доначислении |
| mandado de segurança | writ of mandamus | mandado de seguridad | mandado de segurança | mandado de segurança |
| recurso repetitivo | repetitive appeal | recurso repetitivo | recours répétitif | повторяющаяся жалоба (recurso repetitivo) |
| precedente qualificado | binding precedent | precedente calificado | précédent qualifié | квалифицированный прецедент |
| recuperação judicial | court-supervised reorganisation | recuperación judicial | redressement judiciaire | судебная реорганизация |
| registro (do Monitor) | entry | registro | entrée | запись |
| informe | report | informe | note | обзор |
| providências | actions | gestiones | démarches | меры |
| Monitor jurídico | Legal Monitor | Monitor jurídico | Veille juridique | Правовой монитор |
| Relações de consumo | Consumer relations | Relaciones de consumo | Relations de consommation | Потребительские отношения |
| Favorável à empresa | Favourable to the company | Favorable a la empresa | Favorable à l’entreprise | В пользу компании |
| fornecedor | supplier | proveedor | fournisseur | поставщик |
| ônus da prova | burden of proof | carga de la prueba | charge de la preuve | бремя доказывания |
| dano moral | non-material damage (dano moral) | daño moral | préjudice moral | моральный вред |
| taxa de fruição | occupation charge (taxa de fruição) | tasa de disfrute (taxa de fruição) | indemnité d’occupation (taxa de fruição) | плата за пользование участком (taxa de fruição) |
| loteador | land developer | loteador | lotisseur | застройщик-продавец участков (loteador) |
| quadro-resumo | summary table (quadro-resumo) | cuadro resumen | tableau récapitulatif (quadro-resumo) | сводная таблица договора (quadro-resumo) |
| Decreto nº | Decree No. | Decreto n.º | décret n° | Декрет № |
| Atuação | Practice areas | Áreas de práctica | Domaines d’activité | Области практики |

Estilo: inglês britânico; espanhol com "usted"; francês com apóstrofo ’ e espaço antes de `: ; ? !`;
russo com intervalos "5–8" e datas "13.11.2026". Nome do escritório, nomes de pessoas, endereços e siglas
(STF, STJ, CARF, RFB, PGFN, PER/DCOMP, PIS/Cofins, CDC, SAC), Procon e Senacon não se traduzem.
