# Controle de Produtividade | Product Owner

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)

Diário de horas, entregáveis (Epic → Feature → HU/TS/Bug), dashboard e relatórios para quem trabalha como Product Owner.
**É um único arquivo `index.html`**: não precisa instalar nada, não precisa de servidor, de conta, de `.exe`, de `.bat` nem de permissão de administrador. Os dados ficam **somente no seu navegador**.

> Esta versão evolui o "Controle de Produtividade | Product Owner" original. A análise do que foi encontrado e a comparação com outras ferramentas estão em [docs/ANALISE-CRITICA.md](docs/ANALISE-CRITICA.md).

## Começar em 1 minuto

1. Baixe o [`index.html`](index.html) (botão **Raw → Salvar como**, ou **Code → Download ZIP**).
2. Dê dois cliques nele. Abre no Chrome ou no Edge.
3. Entram dados de demonstração para você explorar. Para começar do zero, apague as linhas de exemplo nas tabelas (selecione, **Delete**; **Ctrl+Z** desfaz) ou, em **Configuração**, use **Importar backup** com um arquivo seu.

Prefere abrir por um endereço da web (e instalar como aplicativo, com abertura offline)? Veja [docs/PUBLICAR-NO-GITHUB.md](docs/PUBLICAR-NO-GITHUB.md): dá para publicar no GitHub Pages só pelo navegador.

## O que tem

| Área | O que faz |
| --- | --- |
| **Diário** | Uma linha por atividade: data, frente, tipo, horas planejadas/reais, bloqueio, link, vínculo com um entregável. |
| **Entregáveis** | Epic, Feature, HU, TS, Bug, Decisão…, com status, prazo, produto e horas. |
| **Hierarquia** | Visão em árvore Epic → Feature → HU, com horas acumuladas. |
| **Dashboard** | Esforço por frente e por produto/objetivo, horas por tipo, por semana e por dia útil (com meta), entregáveis por status, central de atenção e itens em andamento. |
| **Relatórios** | Relatório em texto pronto para copiar (status report). Cada tabela exporta CSV pela própria barra de ferramentas. |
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
- Nada é enviado pela rede: a página tem uma política de segurança (CSP) com `connect-src 'none'`, e há um teste automatizado que garante que nenhuma requisição externa é feita.
- O limite do navegador é de alguns MB; para um diário de PO isso dura anos, mas **faça backup**.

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
icons/                  ícones do PWA
tests/                  testes ponta a ponta (Playwright + node:test)
docs/                   análise crítica, backup, design, publicação
```

Rodar os testes (precisa de Node 20+; não precisa de administrador):

```bash
npm install
npx playwright install chromium
npm test
```

O CI (`.github/workflows/ci.yml`) faz o mesmo a cada *push*/*pull request*.

Contribuições: [CONTRIBUTING.md](CONTRIBUTING.md). Segurança: [SECURITY.md](SECURITY.md). Planos: [ROADMAP.md](ROADMAP.md). Histórico: [CHANGELOG.md](CHANGELOG.md).

## Limitações conhecidas

- É uma ferramenta **individual**: não há sincronização entre pessoas ou dispositivos (use Exportar/Importar ou a pasta de backup em uma pasta sincronizada pelo OneDrive/Drive).
- Os dados são **por navegador e por endereço**; limpar os dados do site apaga tudo (por isso os backups).
- A pasta de backup não funciona em Firefox/Safari, e o Chrome/Edge recusam algumas pastas sensíveis (veja [docs/BACKUP.md](docs/BACKUP.md)).

## Licença

[MIT](LICENSE).
