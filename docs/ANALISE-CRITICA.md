# Análise crítica e comparação com outras ferramentas

Data da análise: dezembro de 2026. Escopo: o arquivo único "Controle de Produtividade | Product Owner" recebido (≈ 76 KB, 368 linhas, com linhas de até 12 mil caracteres) e a versão evoluída deste repositório.

## 1. O que o original já fazia bem

Vale preservar, e foi preservado:

- **Zero atrito**: um arquivo, abre com dois cliques, sem servidor, sem conta, sem instalação. Isso atende exatamente à restrição de ambiente (sem `.exe`/`.bat`, sem administrador).
- **Modelo de dados certo para um PO**: Diário (tempo) ligado a Entregáveis (Epic → Feature → HU/TS) com horas acumuladas na hierarquia. É o que as ferramentas de tempo não têm e o que as de backlog fazem mal.
- **Segurança básica já correta**: textos são escapados na renderização e só links `http(s)://` viram `<a>`. Reproduzi um conjunto de dados malicioso (tags `<img onerror>`, `javascript:` em links e em IDs) no arquivo original: nada executou. (Esse teste agora é automatizado também na versão nova.)
- **Backup para pasta** por File System Access API, ideia boa para quem não pode instalar nada.

## 2. Achados no original

Severidade: **Alta** = perde dado ou impede o uso/publicação; **Média** = atrapalha o uso ou a manutenção; **Baixa** = acabamento.

| # | Sev. | Achado | Evidência | O que foi feito |
| - | :-: | --- | --- | --- |
| 1 | Alta | **Backup engole o erro.** Qualquer falha de escrita vira apenas o nome da pasta numa lista de "falhou"; ao escolher a pasta, a mensagem é genérica. Não há teste de escrita nem verificação do arquivo gravado. | `abRun`: `catch (e) { bad.push(d.n) }`; `abAdd`: mensagem fixa "O navegador bloqueou o acesso…". | Erro real exibido em português com o nome técnico entre colchetes; **botão Testar** (grava um arquivo de teste, confere o tamanho e o apaga); status por pasta; nova tentativa automática após falha; verificação de tamanho; retenção configurável. |
| 2 | Alta | **Destino "dentro de outras pastas" não é tratado.** A pasta escolhida é usada como está; o aplicativo não cria subpastas e não explica por que o navegador recusa certas pastas ou caminhos. | `abRun`: só `getFileHandle(nome, {create:true})` na raiz da pasta escolhida. | Campo **Subpasta** (`Equipe/PO/Backups`), criada pelo aplicativo; validação do caminho; dicas por causa provável (ver [BACKUP.md](BACKUP.md)); alternativas que funcionam em qualquer pasta. **Limite desta verificação:** o seletor real do Chrome não é reproduzível no ambiente de teste (usei uma pasta aninhada simulada); a causa exata na sua máquina pode ser uma das listadas. |
| 3 | Alta | **Dados de organização embutidos no código** (endereço de projeto do Azure DevOps, links de reuniões e atalhos pessoais). Impede publicar o arquivo no GitHub sem expor isso. | Constantes `AZ` e `PRE` e dados de exemplo com links reais. | Removidos do código. Agora são **ajustes do usuário** (Configuração → Ajustes), com Exportar/Importar ajustes. Os dados de demonstração são genéricos. |
| 4 | Média | **Dependência de ambiente específico** para baixar arquivos: `dl()` chama `window.claude.use("downloads")` antes do método padrão. Fora desse ambiente cai no `catch`; se o objeto existir e falhar, o download pode ser silenciosamente perdido. | `dl()`. | Download padrão (`<a download>`) sempre; sem objetos globais externos. |
| 5 | Média | **Tabela sem teclado de planilha**: sem setas entre células, sem copiar/colar em bloco, sem preencher/duplicar por atalho. Só havia o botão de duplicar. | Um único `keydown` (Esc). | Grade estilo Excel completa (ver README) com testes. |
| 6 | Média | **Sem desfazer.** Excluir uma linha ou colar errado era definitivo (até o próximo backup). | Ausência de histórico. | Desfazer/refazer (80 passos) e aviso "Desfazer" após exclusões, colagens e rotinas; ponto de restauração automático antes de importar/restaurar. |
| 7 | Média | **Duas abas = risco de sobrescrever dados.** Sem `storage` event: a aba antiga grava por cima da nova. | Nenhum ouvinte de `storage`. | Guarda multi-aba: se outra aba mudou os dados, a gravação é bloqueada e há aviso para recarregar. |
| 8 | Média | **Código difícil de revisar**: linhas de até 12 mil caracteres. Contribuições e *diffs* ficam impraticáveis. | `awk` sobre o arquivo. | Código formatado com Prettier, testes de ponta a ponta. |
| 9 | Baixa | Sem política de segurança de conteúdo (CSP): se algum dia entrar uma falha de escape, o dano não é contido. | Sem `<meta http-equiv="Content-Security-Policy">`. | CSP com `connect-src 'none'` (bloqueia requisições; não impede navegação para outro endereço) e teste que verifica que nenhuma requisição externa acontece. |
| 10 | Baixa | Sem PWA: reabrir exige localizar o arquivo; sem abertura offline por endereço da web. | Sem manifesto/service worker. | Manifesto + service worker (só em `https://` ou `localhost`, por regra do navegador). |
| 11 | Baixa | Entrada de datas/horas rígida (só ISO e decimal). | Campos de data/número. | Aceita `5/11`, `hoje`, `+3`, `1:30`, `1h30`, `45min`. |

## 2.1 Segunda rodada: achados na versão 3.4.0

Revisão de 28/12/2026, com navegador real (claro, escuro e 390 px), axe e um teste que ataca cada campo do estado.

| # | Sev. | Achado | O que foi feito na 3.5.0 |
| - | :-: | --- | --- |
| 12 | Alta | **Backup adulterado executava código.** O teste anterior usava campos escolhidos à mão e não cobria período, prazo e a lista de reuniões sem ata. | Escape na saída, validação do período e teste que percorre todos os campos. |
| 13 | Média | **Celular inutilizável em Entregáveis e Hierarquia** (página com 2.880 px; título com uma letra por linha). | Tabela contida na própria área; Hierarquia em três linhas. |
| 14 | Média | **Aviso de duas abas desmontado**, justamente o que evita perder dados. | Layout próprio para avisos em caixa. |
| 15 | Média | **Importar arquivo impossível pelo teclado**; janelas sem nome e sem prender o foco. | Corrigido e coberto por teste. |
| 16 | Baixa | Um teste visual já falhava (cabeçalho em duas linhas). | Largura mínima calculada pelo título. |

**Continua aberto:** a CSP ainda precisa de `unsafe-inline`, porque a interface usa `onclick` no HTML. Ela barra envio de
dados por requisição, mas não um script injetado. A defesa principal segue sendo o escape. Está no [ROADMAP](../ROADMAP.md).

## 3. Comparação com ferramentas conhecidas

Esta ferramenta **não substitui** Jira ou Azure DevOps: é um complemento **individual** do PO para (a) registrar o dia e (b) saber onde o esforço foi, por entregável. Por isso a comparação é por papel de cada ferramenta.

Preços coletados nas páginas dos fornecedores em dezembro de 2026 (podem variar por região, moeda e faixa de usuários; confira antes de decidir).

| Ferramenta | Papel | Plano gratuito (hoje) | Pago (a partir de) | Dados | Observação para este caso |
| --- | --- | --- | --- | --- | --- |
| **Toggl Track** | Controle de tempo | Até 5 pessoas ("você e mais 4") | Starter US$ 9 · Premium US$ 18 por licença/mês | Nuvem | Excelente cronômetro; não tem hierarquia Epic/Feature/HU nem horas acumuladas por entregável. |
| **Clockify** | Controle de tempo | Plano Free (a página de preços indica até 5 usuários) | Basic US$ 3,99 · Standard US$ 5,49 · Pro US$ 7,99 (anual) | Nuvem | Apps de desktop/mobile; relatórios por projeto/cliente, não por item de backlog. |
| **Jira** | Backlog/projetos | Até 10 usuários, 2 GB | Standard ≈ US$ 7–9 · Premium ≈ US$ 15–18 por usuário/mês (varia pela faixa) | Nuvem | Hierarquia e *worklog* nativos, mas pensados para o time, não para o diário individual do PO. |
| **Azure DevOps (Boards)** | Backlog/projetos | Primeiros 5 usuários grátis | US$ 6 por usuário/mês (Basic) | Nuvem | É a origem dos itens: use o **Importar linhas coladas** para trazer a consulta para cá. |
| **Notion** | Notas/bancos de dados | Free (páginas limitadas com 2+ membros) | Plus US$ 10 · Business US$ 20 por membro/mês | Nuvem | Flexível, mas horas, rollups e atalhos de planilha dão trabalho para montar. |
| **Trello** | Quadros kanban | Até 10 colaboradores por Workspace | Standard US$ 5 · Premium US$ 10 por usuário/mês (anual) | Nuvem | Bom para fluxo visual; não registra horas nem hierarquia por padrão. |
| **Planilha (Excel/Sheets)** | Linha de base | — | — | Arquivo/nuvem | Navegação por teclado é a referência; falta vínculo Diário ↔ Entregável, hierarquia, dashboards e validação. |
| **Esta ferramenta** | Diário + entregáveis do PO | Gratuita (MIT) | — | **Só no seu navegador** | Sem equipe, sem sincronização, sem aplicativo móvel, sem integrações por API (por escolha, para garantir privacidade). |

### Onde esta ferramenta ganha

- **Vínculo diário ↔ entregável ↔ hierarquia** com horas acumuladas, que as ferramentas de tempo não têm.
- **Teclado de planilha** + importação por colagem (Azure DevOps/Excel).
- **Custo zero, sem TI**: sem conta, sem licença, sem instalar, sem administrador; dados não saem da máquina.

### Onde perde (e o que isso significa)

- **Sem colaboração**: o time não vê seus dados. Desde a 3.7.0 há sincronização entre os seus próprios computadores. Mitigação: relatório em texto, CSV, pasta de backup em local sincronizado.
- **Dados presos ao navegador/endereço** e limitados pelo armazenamento do navegador. Mitigação: três camadas de backup.
- **Sem integração por API** (a CSP só permite o próprio site). É uma decisão: ganhar privacidade e auditabilidade perdendo automação. Se isso virar prioridade, o ROADMAP descreve um caminho opt-in.
- **Sem aplicativo móvel**; abre no navegador do celular, mas a grade é pensada para teclado.

## 4. Boas práticas aplicadas

- Escape de todo texto vindo dos dados; só URLs `http(s)` viram link; IDs saneados na importação.
- CSP restritiva; nenhuma dependência externa em tempo de execução; nenhuma requisição a terceiros.
- Normalização e validação de qualquer dado importado, com **ponto de restauração antes** de substituir dados.
- Mensagens de erro que dizem a causa e o próximo passo.
- Testes de ponta a ponta no navegador (Chromium) cobrindo grade, backup, migração, segurança, PWA e ausência de rede; CI no GitHub.
- Sem dados pessoais no repositório; ajustes pessoais exportáveis separadamente.

## 5. Riscos que continuam

1. **Backup na sua máquina**: o seletor de pastas do Chrome não pôde ser reproduzido aqui. O diagnóstico novo mostrará o erro real; se ainda falhar, o texto exibido (nome do erro) basta para achar a causa.
2. **Limite de armazenamento**: cerca de 5 MB no `localStorage`, muito acima do uso esperado. Desde a 3.5.0 a Configuração mostra o uso e o cabeçalho avisa a partir de 80%; o limite exato varia por navegador.
3. **Dependência de um único arquivo**: se o arquivo do aplicativo for apagado, os dados continuam no navegador, mas precisam do aplicativo para serem lidos; mantenha uma cópia do `index.html` junto aos backups.

## Fontes

- Toggl Track: <https://support.toggl.com/payment-plans-at-toggl-track> e <https://support.toggl.com/why-upgrade/>
- Clockify: <https://clockify.me/pricing>
- Jira: <https://www.atlassian.com/software/jira/pricing> e <https://community.atlassian.com/forums/discussion/3284604/jira-pricing-how-much-does-jira-cost-in-2026>
- Azure DevOps: <https://azure.microsoft.com/en-gb/pricing/details/devops/azure-devops-services/>
- Notion: <https://www.notion.com/pricing>
- Trello: <https://trello.com/pricing>
- Suporte do navegador à pasta de backup: <https://caniuse.com/mdn-api_window_showdirectorypicker> e <https://developer.mozilla.org/en-US/docs/Web/API/Window/showdirectorypicker>
- Planos do GitHub (Pages em repositórios): <https://docs.github.com/en/get-started/learning-about-github/githubs-plans>
