<div align="center">

# 📒 Controle de Produtividade

**Diário de horas, entregáveis e dashboard para quem trabalha como Product Owner.**
Um único arquivo `index.html`: sem instalação, sem conta, sem servidor. Os dados ficam no seu navegador, com nuvem cifrada opcional.

<sub>Offline-first time log, deliverables tree and dashboard for Product Owners · one HTML file, no dependencies, no network. Docs in Brazilian Portuguese; <a href="#english-summary">English summary</a> below.</sub>

[![CI](https://github.com/JonathanMar/controle-produtividade-po/actions/workflows/ci.yml/badge.svg)](https://github.com/JonathanMar/controle-produtividade-po/actions/workflows/ci.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green.svg)](LICENSE)
[![Sem build](https://img.shields.io/badge/frontend-vanilla%20JS%20%C2%B7%20sem%20build-informational.svg)](#desenvolvimento)
[![Testado com axe: WCAG 2.2 AA](https://img.shields.io/badge/testado%20com%20axe-WCAG%202.2%20AA-informational.svg)](docs/ESTEIRA.md)

[Telas](#como-é) ·
[Começar](#começar-em-1-minuto) ·
[Seus dados](#seus-dados) ·
[Esteira](docs/ESTEIRA.md) ·
[Publicação](docs/PUBLICACAO.md) ·
[Contribuir](CONTRIBUTING.md)

<img src="docs/img/telas/dashboard.jpg" alt="Dashboard: 3,5 de 8 horas registradas no dia em uma barra dividida por frente de trabalho, formulários de registro e indicadores de tempo e entregas do período" width="100%">

<sub>Todas as capturas usam os <b>dados de demonstração</b> do aplicativo, que são fictícios.</sub>

</div>

---

## Como é

<table>
<tr>
<td width="50%" valign="top">
<a href="docs/img/telas/entregaveis.jpg"><img src="docs/img/telas/entregaveis.jpg" alt="Tabela de entregáveis com filtros, etiquetas coloridas de tipo e status e botões de ação por linha"></a>
<b>Entregáveis.</b> Epic, Feature, HU, TS e Bug em uma tabela com teclado de planilha.
</td>
<td width="50%" valign="top">
<a href="docs/img/telas/hierarquia.jpg"><img src="docs/img/telas/hierarquia.jpg" alt="Árvore Epic, Feature e HU com status, itens concluídos e barra de horas realizadas contra planejadas"></a>
<b>Hierarquia.</b> Horas acumuladas do item, dos filhos e do Diário.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="docs/img/telas/diario-escuro.jpg"><img src="docs/img/telas/diario-escuro.jpg" alt="Diário no tema escuro, com atalhos de atividades, registro rápido de horas, filtros e a tabela de atividades"></a>
<b>Diário, tema escuro.</b> Atalhos, rotina do dia e colagem direta do Excel.
</td>
<td width="50%" valign="top">
<a href="docs/img/telas/relatorios.jpg"><img src="docs/img/telas/relatorios.jpg" alt="Relatórios com exportação para o Data Studio, horas por semana, horas por tipo e o relatório em texto"></a>
<b>Relatórios.</b> Relatório para apresentar, em PDF, e exportação em CSV.
</td>
</tr>
</table>

## Começar em 1 minuto

1. Baixe o [`index.html`](index.html) (botão **Raw → Salvar como**, ou **Code → Download ZIP**).
2. Dê dois cliques nele. Abre no Chrome ou no Edge.
3. Entram dados de demonstração para você explorar. Para começar do zero, apague as linhas de exemplo nas tabelas (selecione, **Delete**; **Ctrl+Z** desfaz) ou, em **Configuração**, use **Importar backup** com um arquivo seu.

Prefere abrir por um endereço da web, instalar como aplicativo e usar offline? Veja [docs/PUBLICACAO.md](docs/PUBLICACAO.md). Também dá para hospedar em casa, sem banco de terceiros: [docs/SERVIDOR-DE-CASA.md](docs/SERVIDOR-DE-CASA.md).

## O que tem

| Área | O que faz |
| --- | --- |
| **Diário** | Uma linha por atividade: data, frente, tipo, horas planejadas/reais, bloqueio, link, vínculo com um entregável. |
| **Entregáveis** | Epic, Feature, HU, TS, Bug, Decisão…, com status, prazo, produto e horas. |
| **Hierarquia** | Visão em árvore Epic → Feature → HU, com horas acumuladas. |
| **Dashboard** | Esforço por frente e por produto/objetivo, horas por tipo, por semana e por dia útil (com meta), entregáveis por status, central de atenção e itens em andamento. |
| **Relatórios** | Relatório em A4 para apresentar (PDF ou copiado com formatação), com destaques e próximos passos escritos por você. Cada tabela exporta CSV pela própria barra de ferramentas. |
| **Configuração** | Frentes, tipos, status, prioridades, atalhos do Diário, link dos itens, backup e pontos de restauração. |

### Produtividade na tabela (estilo Excel)

- **Setas, Tab, Enter, Home/End, Ctrl+setas** para andar pelas células; **digitar** já substitui o conteúdo; **F2/Enter** edita.
- **Seleção em bloco** (Shift+setas ou arrastando o mouse).
- **Copiar, recortar e colar** de/para Excel e Google Sheets (TSV). Colar passando do fim da tabela **cria as linhas que faltam**; colar um valor em uma seleção **preenche todas as células**.
- **Duplicar linha** (Ctrl+Shift+D), **preencher para baixo** (Ctrl+D), **nova linha abaixo** (Ctrl+Enter), **excluir** (Ctrl+Delete), **mover** (Alt+↑/↓), **menu de contexto** (botão direito).
- **Desfazer/refazer** de até 80 passos na sessão (Ctrl+Z / Ctrl+Y), inclusive exclusões e colagens.
- Datas e horas **tolerantes**: `5/11`, `hoje`, `ontem`, `+3` · `1,5`, `1:30`, `1h30`, `45min`.

Todos os atalhos: tecle **`?`** dentro do aplicativo.

### Horas lançadas direto no entregável (H. real. manual)

Ao preencher **H. real. (manual)** numa linha de Entregáveis, essas horas contam no **dia em que foram cadastradas**: entram em *Meu dia*, no Dashboard (por dia, semana, período, frente e produto) e no relatório, como "Lançado no entregável". Aumentar o valor soma no dia de hoje; diminuir desconta do lançamento mais recente. Horas já existentes de versões anteriores continuam valendo no total do entregável, mas **não têm data** (não aparecem em dias específicos). O total do entregável (manual + Diário) segue a mesma regra de antes e nada é contado duas vezes.

### Mais recursos

- **Cronômetro** no cabeçalho: inicia, para e lança as horas no Diário (sobrevive a recarregar a página).
- **Atalhos do Diário** (Daily, Auditoria…) e **Rotina de hoje**: adiciona de uma vez as atividades fixas do dia da semana. **Repetir último dia**.
- **Importar linhas coladas** (inclusive de consultas do Azure DevOps, com ou sem cabeçalho).
- **Link dos itens** configurável (`https://…/{id}`), para virar link clicável a partir do ID.
- **Visual "livro-caixa"**: interface sóbria (tinta sobre papel, cor só nos dados), fontes embutidas (funciona offline), números em formato brasileiro e uma **barra do dia** que mostra as horas por frente contra a meta. Detalhes em [docs/DESIGN.md](docs/DESIGN.md).
- **Tema claro/escuro**, tela cheia, compacto, escolha de colunas.
- **Proteção contra duas abas**: se outra aba alterar os dados, a gravação é bloqueada e você é avisado (evita sobrescrever trabalho).
- **PWA** (instalável e offline) quando aberto por `https://` ou `localhost`.

## Status, pausas e ausências

- **Status desde** (Entregáveis) e o botão **Histórico de status** mostram quando cada mudança aconteceu. O relatório lista as mudanças do período. Itens que já existiam não têm data até a próxima mudança.
- **Meu dia → Pausas e ausências**: café da manhã/tarde, aula, médico, feriado, férias ou outro. Essas horas fecham a meta do dia, mas não contam como trabalho. **Completar o dia** lança o que falta.

## Ponto

**Meu dia → Importar ponto (PDF)** lê o extrato mensal do app de ponto. Você confere a prévia antes de importar; reimportar o mesmo mês substitui os dias. As marcações ficam separadas do Diário (não duplicam horas) e o painel mostra quanto falta classificar. Valores em dinheiro do extrato não são lidos nem guardados. O leitor foi feito para esse extrato (gerado por "Ponto Fácil"); se o layout mudar, pode precisar de ajuste.

## Data Studio

**Relatórios → Exportar para o Data Studio** gera CSVs com o histórico completo. Colunas `min_*` são minutos: crie no Data Studio, por exemplo, `SUM(min_ponto)/60`. O envio de CSV do Data Studio **acrescenta** arquivos sem remover repetidos; para atualizar, apague o arquivo anterior do conjunto de dados, ou use uma Planilha Google como fonte e substitua o conteúdo a cada exportação.

## Seus dados

- Ficam no `localStorage` e no `IndexedDB` do navegador, **neste endereço** (por um endereço da web, cada origem tem os seus). **Atenção ao abrir o arquivo direto do disco:** no Chromium, outros arquivos `.html` locais (inclusive cópias antigas deste app) enxergam e podem sobrescrever os mesmos dados. Não abra HTML de origem desconhecida e não mantenha duas versões em uso.
- **Aberto do disco, nada é enviado pela rede.** A política de segurança (CSP) só permite contato com o próprio site (`connect-src 'self'`), e um teste garante que nenhuma requisição externa é feita.
- **A coordenação pode ter um login só de leitura**, com gráficos e itens, sem o diário nem as ausências. Veja [o painel](docs/PUBLICACAO.md#painel-da-coordenação).
- **No endereço publicado, depois do login**, os registros também são guardados cifrados em um banco, para abrir em outro computador. Quem publica decide se liga esse banco: [docs/PUBLICACAO.md](docs/PUBLICACAO.md).
- O limite do navegador é de cerca de 5 MB. A Configuração mostra quanto já foi usado e o cabeçalho avisa a partir de 80%. **Faça backup.**

### Backup

Três camadas, todas funcionam sem instalar nada:

1. **Pasta de backup** (Chrome/Edge): grava um `.json` por dia na pasta escolhida, inclusive **dentro de subpastas** (a subpasta pode ser criada pelo aplicativo). Mostra o erro real quando falha, e tem botão **Testar**.
2. **Pontos de restauração internos** (diário + antes de operações perigosas): ficam no navegador, restauráveis em um clique.
3. **Exportar/Importar JSON** e **Copiar backup (texto)**: funcionam em qualquer navegador.

Detalhes, limitações e solução de problemas: [docs/BACKUP.md](docs/BACKUP.md).

### Versão pessoal: link do Azure DevOps e atalhos já preenchidos

O repositório público **não traz** o endereço da sua organização. Para ter o link do ID abrindo automaticamente (e seus atalhos do Diário já prontos) em um arquivo seu, edite **uma linha** do `index.html`, a constante `APP_DEFAULTS`, perto do início do script:

```js
const APP_DEFAULTS = {
  urlItem: "https://dev.azure.com/SUA-ORG/SEU-PROJETO/_workitems/edit/{id}",
  presets: [
    { n: "Daily", k: "daily", frente: "Reuniões & comunicação", tipo: "Reunião", a: "Daily (30 min)", h: 0.5, l: "https://meet.google.com/seu-link", dias: [1, 2, 3, 4, 5] },
  ],
};
```

Os valores só valem enquanto você não tiver definido os seus em **Configuração**: se limpar o campo de propósito, o link fica desligado. **Não publique essa versão no GitHub.** Sem editar o arquivo, o mesmo resultado sai de **Configuração → Importar ajustes**.

### Vim da versão anterior

Na versão antiga clique em **Exportar backup (JSON)** e, na nova, em **Configuração → Importar backup**. O formato é compatível e o aplicativo cria um ponto de restauração antes de importar. Seus links pessoais (Meet, endereço do Azure DevOps) **não vêm embutidos** no código desta versão; cadastre-os em **Configuração → Ajustes do aplicativo** (e use **Exportar ajustes** para levar a outro computador).

## Navegadores

| | Tudo, exceto pasta de backup | Pasta de backup |
| --- | :---: | :---: |
| Chrome / Edge / Opera (desktop) | ✅ | ✅ |
| Firefox / Safari | ✅ | ❌ (não implementam a API; use Exportar JSON) |

A pasta de backup depende da *File System Access API* (`showDirectoryPicker`), que só existe em navegadores Chromium ([caniuse](https://caniuse.com/mdn-api_window_showdirectorypicker)). Os testes automatizados rodam em Chromium.

## Desenvolvimento

Não há etapa de *build*: o aplicativo é o próprio `index.html` (HTML + CSS + JS, sem dependências).

```
index.html              o aplicativo
manifest.webmanifest    PWA
sw.js                   service worker (abre offline após a primeira visita)
painel.html, painel.js  painel da coordenação, só de leitura
entrar.html             tela de login do endereço publicado (com acesso à demo)
casa/                   servidor no próprio computador: instalador, serviço e backup cifrado
middleware.ts, api/, servidor/   login (duas etapas opcional) e sincronização
scripts/gerar_senha.py  gera as variáveis do login
vercel.json             rotas e cabeçalhos de segurança da publicação
icons/                  ícones do PWA
tests/                  testes ponta a ponta (Playwright, axe e node:test)
docs/                   esteira, publicação, design, backup e análise crítica
```

Os testes precisam de Node 20 ou mais novo; o aplicativo, não.

```bash
npm ci
npx playwright install chromium
npm run verificar    # formatação + npm audit + testes
```

As etapas de design, UX, desenvolvimento, teste, QA, segurança e publicação estão em
[docs/ESTEIRA.md](docs/ESTEIRA.md). A comparação com Jira, Toggl, Clockify e outras ferramentas está em
[docs/ANALISE-CRITICA.md](docs/ANALISE-CRITICA.md).

## Limitações conhecidas

- É uma ferramenta **individual**: a sincronização é entre os computadores de uma pessoa só, e apenas no endereço publicado. No arquivo local, use Exportar/Importar ou a pasta de backup.
- Os dados são **por navegador e por endereço**; limpar os dados do site apaga tudo (por isso os backups).
- A pasta de backup não funciona em Firefox/Safari, e o Chrome/Edge recusam algumas pastas sensíveis (veja [docs/BACKUP.md](docs/BACKUP.md)).

## Contribuir

Leia o [CONTRIBUTING.md](CONTRIBUTING.md) e o [Código de Conduta](CODE_OF_CONDUCT.md). Falhas de segurança:
[SECURITY.md](SECURITY.md). Planos: [ROADMAP.md](ROADMAP.md). Histórico: [CHANGELOG.md](CHANGELOG.md).

## Licença

[MIT](LICENSE). Se o projeto for útil, cite-o pelo botão "Cite this repository" ([CITATION.cff](CITATION.cff)).

---

<a id="english-summary"></a>
<details>
<summary><b>English summary</b></summary>

**Controle de Produtividade** is a single-file web app for Product Owners. It links a daily time log to deliverables
(Epic → Feature → User Story) and rolls hours up the tree, with a dashboard, status reports, CSV export and
spreadsheet-like keyboard editing. It has no dependencies and no build step, works offline and stores everything in the
browser. The hosted version adds two-factor login and optional encrypted sync; a strict Content Security Policy blocks
any third-party request. Backups go to a local folder, internal restore
points or a JSON file.

Quick start: download `index.html` and open it in Chrome or Edge. Tests run on Chromium with Playwright, axe and
`node:test`. Documentation and UI are in Brazilian Portuguese.

</details>
