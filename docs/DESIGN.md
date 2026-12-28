# Design: "livro-caixa"

A interface segue a lógica de um livro-caixa: papel e tinta, linhas finas, números alinhados e **cor só onde há dado**. O objetivo é que o aplicativo pareça uma ferramenta de trabalho séria, que se lê rápido, e não um painel genérico.

## Ideias

- **Barra do dia.** É o elemento de destaque do Dashboard. Mostra as horas registradas em um dia como uma barra dividida por frente de trabalho, contra a meta (o traço escuro). O que falta para a meta aparece hachurado, como uma linha em branco do livro.
- **Cor é informação.** O cromo (cabeçalho, botões, tabelas) é monocromático. As cores aparecem nas tags, nas barras e nos alertas, e são as que a pessoa escolheu em Configuração. Tags usam fundo suave com uma marca de 3 px na cor do dado.
- **Linhas de livro-caixa.** Duplo filete sob as abas, cabeçalho de tabela com filete escuro, linhas com filetes claros. Números com algarismos tabulares.
- **Ícones SVG** (um sprite dentro do `index.html`) no lugar de emojis, para a aparência não depender do sistema.

## Tokens

| Papel | Claro | Escuro |
| --- | --- | --- |
| Fundo | `#eceeed` | `#111417` |
| Superfície | `#fcfcfb` | `#1a1e22` |
| Tinta | `#1b2127` | `#e8ebe9` |
| Texto secundário | `#566069` | `#98a2a8` |
| Filete | `#d2d7d7` | `#2d3439` |
| Destaque (foco, seleção) | `#2457c5` | `#84a8ff` |
| Ok / atenção / erro | `#1f7a4f` / `#b36a08` / `#b3322e` | `#4cc891` / `#e8a947` / `#f47b75` |

Os tokens ficam em `:root` (e em `[data-theme="dark"]`) no começo do CSS do `index.html`. Mudar a aparência geral é mudar esses valores. O tema automático segue o sistema; o botão do cabeçalho alterna entre automático, claro e escuro.

## Tipografia

- **Livro Sans** para a interface, 15 px, com algarismos tabulares nas tabelas.
- **Livro Num** (serifada) somente nos números grandes: horas do dia, indicadores e contagens da central de atenção.
- Texto em caixa baixa com iniciais maiúsculas só onde é nome próprio; sem rótulos em caixa alta.

As duas fontes vão **embutidas no arquivo** (subconjunto latino, cerca de 46 KB), então funcionam offline e em máquinas sem permissão para instalar fontes. São derivadas de Source Sans 3 (Adobe) e Bitter (Sol Matas), ambas sob a SIL Open Font License 1.1. Como são versões modificadas (recorte de caracteres), foram renomeadas, como a licença exige. Os textos das licenças estão em [licencas-fontes/](licencas-fontes/). Por isso o CSP do aplicativo inclui `font-src data:`.

## Acessibilidade e conforto

- Contraste de texto ≥ 4,5:1 nos dois temas (texto de alerta usa um âmbar mais escuro que o das barras).
- Foco visível por teclado em tudo; a grade mantém o contorno da célula ativa.
- Botões só com ícone têm `aria-label` e `title`; a barra do dia tem descrição em texto.
- Sem animações automáticas: só transições curtas em botões e abas, desligadas com `prefers-reduced-motion`.
- Em telas estreitas, as abas rolam na horizontal e os indicadores passam para duas colunas.

## Como mexer

Não há etapa de *build*: edite o CSS dentro de `<style>` no `index.html`. Os blocos finais ("Meu dia", "indicadores", "tabelas", "Hierarquia") correspondem às áreas da tela. O teste `visual:` em `tests/extras.test.js` protege o essencial (fontes carregando, barra do dia, ausência de emojis, cabeçalho da tabela com uma linha).
