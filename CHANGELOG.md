# Histórico de mudanças

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versionamento semântico.

## [3.18.0] — 2026-12-30

### Adicionado
- **Busca de entregável:** em "Registrar horas", na coluna de vínculo do Diário, no pai dos Entregáveis e no Epic de destino, é só clicar e digitar. Acha por parte do nome, número, tipo (HU, Epic, TS…), produto, status ou nome do pai, sem ligar para acento nem ordem. Sem digitar, mostra primeiro os usados há menos tempo.
- **Sugestão ao descrever:** enquanto você escreve em "O que fez?", o aplicativo sugere até três entregáveis abertos com palavras em comum.
- **Configuração → Pausas e feriados:** crie, renomeie e exclua pausas, com a duração de cada uma. As marcadas em "Rotina" entram com o botão "Rotina de hoje".
- **Feriados nacionais automáticos**, inclusive Carnaval, Sexta-feira Santa e Corpus Christi. São calculados no próprio aplicativo, sem consultar outro site. Dá para desmarcar os que a empresa trabalha e cadastrar os estaduais, os municipais e as folgas.

### Alterado
- Feriado deixa de contar como dia útil: sai de "Dias úteis sem nenhum registro" e do gráfico de horas por dia, a não ser que tenha horas lançadas.

## [3.17.0] — 2026-12-30

### Corrigido
- **Endereço da Vercel:** depois do login, a tela vinha do servidor de casa e ficava presa à versão instalada nele. Agora é sempre a publicada; o servidor de casa cuida só do login e dos registros.

### Alterado
- **Celular:** o menu fica fixo embaixo, com as seis áreas visíveis, e o cabeçalho ocupa uma linha.
- **Celular:** no Diário e nos Entregáveis, cada registro é um cartão com o essencial; ao tocar, os campos abrem um por linha. O Diário mostra o total de cada dia. Antes, a tabela rolava para o lado.
- **Celular:** ata, pausas, textos do relatório e atalhos ficam recolhidos, e os botões de backup, só em Ajustes.
- **Tablet:** filtros recolhidos, e a coluna de ações não cobre mais a tabela.
- **Notebook:** a barra de ferramentas e os filtros do Diário cabem em uma linha cada, e a tabela começa mais acima. "Colar do Excel", os CSV, a altura e o modo compacto foram para **Mais opções**.

## [3.16.0] — 2026-12-30

### Adicionado
- **Painel da coordenação** em `/painel`, com login próprio e só de leitura: resumo, indicadores comparados ao período anterior, o que precisa de apoio, horas e entregas por semana, tempo por frente, tipo e produto, avanço por Epic, itens em andamento, entregas e prazos.
- Em **Configuração → Conta e segurança → Senha e acessos**, você cria o acesso, gera senha nova ou remove. A senha temporária vale por 7 dias e é trocada no primeiro acesso.

### Segurança
- O resumo é calculado no servidor. O diário, as pausas e ausências, as observações e o ponto não são enviados ao navegador da coordenação.
- A sessão do painel usa outro cookie e não abre os registros, a conta nem o aplicativo. Remover o acesso ou gerar senha nova encerra as sessões abertas.

## [3.15.0] — 2026-12-29

### Corrigido
- **Sincronização:** o aplicativo compara o conteúdo, e não só uma marca de "pendente". Em casos raros (dados recuperados, falha ao gravar no navegador, edição sem login, banco refeito) ele dizia "sincronizado" e depois trocava a versão do servidor sem perguntar.
- Uma resposta perdida no meio do envio não vira mais um conflito falso.
- O backup automático e a virada do dia não interrompem mais quem está digitando.
- O Diário travava com algumas centenas de linhas. Com 500, abria em cerca de 20 s; agora, em cerca de 1,5 s.
- Com o servidor de casa desligado, o aplicativo já usado neste navegador abre também pelo endereço da Vercel.
- Importação com tipos trocados ou horas inválidas não impede mais o aplicativo de abrir.
- O primeiro backup em pasta espera a escolha da subpasta, e uma aba desatualizada não grava mais backup.

### Adicionado
- **Relatório para apresentar:** folha A4 com resumo, indicadores comparados ao período anterior, o que precisa de apoio, entregas, avanço por Epic, uso do tempo e próximos passos. Sai em PDF ou copiado com formatação, e você escolhe o que entra. Ausências ficam de fora por padrão, também no texto simples.
- **Cronômetro no Diário:** começa pelo registro rápido, com ou sem entregável, ou em uma linha. A linha de hoje recebe o tempo; a de outro dia vira uma nova hoje. Se ele passar de 10 h ligado, o aplicativo pergunta quantas horas valem.
- Períodos **Semana passada** e **Mês passado**.
- Filtros com mais de uma opção no Diário e nos Entregáveis: dois status, três frentes, e assim por diante.
- Troca de senha em **Configuração → Conta e segurança**.
- Frente nas atividades avulsas do registro rápido, com a última usada como sugestão.
- Situação do backup do servidor no cabeçalho, quando ele falha ou atrasa.
- `casa/conferir.sh`: confere servidor, versões, backup e Drive, e pode avisar na área de trabalho.
- `casa/instalar.sh --voltar`. Se uma versão nova não subir, a anterior volta sozinha.

### Alterado
- Registrar horas vem antes das ferramentas no Diário; no celular, os filtros ficam recolhidos e os botões, maiores.
- O foco do teclado não se perde ao registrar, trocar de aba ou de dia. Mais de 24 h em um dia é recusado.
- Campos com contorno mais visível, nomes de tags inteiros e aviso de tabela vazia sempre na tela.
- Com dados de exemplo, o cabeçalho avisa que nada é enviado, e o primeiro registro pode começar o seu diário.

### Segurança
- Tentativas de login contam por visitante também pela Vercel (`PONTE_SEGREDO`): um estranho não trava mais o dono.
- Palpites do código de duas etapas têm limite por conta, e endereços IPv6 contam por rede.
- **Sair** encerra a sessão no servidor.
- Sem login, corpos grandes são recusados e conexões lentas caem antes.

## [3.14.0] — 2026-12-29

### Adicionado
- O login funciona também no endereço da Vercel, que repassa os pedidos ao servidor de casa (`CASA_URL`). A conta e os registros continuam só em casa.
- Ambiente de homologação (`casa/hml.sh`), separado da produção.
- Backup no Drive com aplicativo próprio do Google ou com uma conexão que já existe no rclone. O script se recusa a copiar para pasta compartilhada.

## [3.13.0] — 2026-12-28

### Alterado
- O login pede só usuário e senha. O código do autenticador aparece em uma segunda tela, apenas para quem ativou as duas etapas.

## [3.12.0] — 2026-12-28

### Adicionado
- Tela de conta, em **Configuração → Conta e segurança**, para ativar e desativar a verificação em duas etapas com QR code.

### Alterado
- O primeiro acesso pede só a senha nova. A verificação em duas etapas passou a ser opcional.

## [3.11.0] — 2026-12-28

### Adicionado
- Cópia diária do backup cifrado no Google Drive, com permissão restrita aos próprios arquivos (`casa/drive.sh`).

## [3.10.0] — 2026-12-28

### Adicionado
- QR code no primeiro acesso, para cadastrar o Google Authenticator sem digitar a chave. É gerado no próprio servidor.

## [3.9.0] — 2026-12-28

### Adicionado
- Servidor de casa: login e sincronização rodando no próprio computador, em serviço isolado, publicado pelo Tailscale Funnel. Instalador em `casa/instalar.sh`.
- Backup cifrado diário no servidor, conferido antes de guardar, com rodízio e ferramenta de restauração.

### Alterado
- Os avisos do aplicativo falam em "servidor", e não mais em "nuvem".

## [3.8.0] — 2026-12-28

### Adicionado
- Primeiro acesso com senha temporária: a pessoa cria a própria senha e cadastra o Google Authenticator pela tela, e a temporária deixa de valer. Precisa do banco ligado.

## [3.7.1] — 2026-12-28

### Corrigido
- Erro 500 no endereço principal: a Vercel compilava o middleware em um formato que não carrega os módulos do login. O projeto agora é declarado como módulo ES e o `package.json` vai junto na publicação.

## [3.7.0] — 2026-12-28

### Adicionado
- Verificação em duas etapas no login, com Google Authenticator ou similar. Cada código vale uma vez.
- Sincronização dos registros entre computadores, só no endereço publicado e depois do login. Vão cifrados para o banco; se dois computadores mudarem os dados, você escolhe a versão que fica.
- Ao sair, opção de apagar os registros daquele navegador.

### Alterado
- A sessão dura 7 dias (eram 30).
- A política da página permite contato com o próprio site (`connect-src 'self'`), necessário para sincronizar. Outros endereços continuam bloqueados.

## [3.6.0] — 2026-12-28

### Adicionado
- Login no endereço publicado: usuário e senha conferidos no servidor, sessão de 30 dias e botão Sair. O arquivo aberto do disco continua sem login.
- Demonstração pública em `/demo`, com dados fictícios só na memória e isolada dos registros reais.
- `scripts/gerar_senha.py`, que gera as variáveis do login sem gravar a senha.

### Alterado
- O service worker não guarda a tela de entrada no lugar do aplicativo quando a sessão vence.

## [3.5.0] — 2026-12-28

### Segurança
- Um backup adulterado podia executar código ao ser importado, por quatro campos que iam para a tela sem escape: início e fim do período, prazo do entregável e atividade da reunião sem ata. Corrigido, com um teste que ataca todos os campos do estado.
- Cabeçalhos de segurança na publicação (CSP com `frame-ancestors`, HSTS, `nosniff`, política de permissões).
- Relato privado de vulnerabilidades, CodeQL e teste que barra dados pessoais no repositório.

### Adicionado
- Medidor de armazenamento em Configuração e aviso no cabeçalho a partir de 80% do limite estimado.
- Versão do aplicativo na ajuda (`?`).
- Esteira de desenvolvimento ([docs/ESTEIRA.md](docs/ESTEIRA.md)) e publicação na Vercel ([docs/PUBLICACAO.md](docs/PUBLICACAO.md)).

### Corrigido
- Celular: a aba Entregáveis alargava a página para 2.880 px e os títulos da Hierarquia ficavam ilegíveis.
- Aviso de "dados alterados em outra aba" aparecia desmontado, com botão cortado.
- Cabeçalho da tabela de Entregáveis quebrava em duas linhas e o título "Ações" não acompanhava a coluna fixa.
- Acessibilidade: botões de importar arquivo não recebiam foco pelo teclado; janelas não tinham nome nem prendiam o foco; botões da Hierarquia ficavam dentro de outro controle; relatório sem rótulo.
- Offline: um ícone ausente recebia a página HTML no lugar.

### Alterado
- Na Hierarquia, o link do item virou um botão ao lado dos outros.

## [3.4.0] — 2026-12-22

### Adicionado
- Relatórios → Exportar para o Data Studio (horas e ponto, entregáveis, mudanças de status).

## [3.3.0] — 2026-12-22

### Adicionado
- Importação do extrato mensal de ponto em PDF, lido no próprio navegador (sem bibliotecas nem rede), com conferência do total.
- Comparação ponto × atividades em "Meu dia", no painel e no relatório.

## [3.2.0] — 2026-12-22

### Adicionado
- Data de cada mudança de status (coluna "Status desde", histórico por item e seção no relatório).
- Pausas e ausências (café, aula, médico, feriado, férias, outro): fecham as horas do dia sem contar como trabalho.
- Botão "Começar do zero" sobre os dados de exemplo.
- Pedido de armazenamento persistente ao navegador.

### Corrigido
- Dados ilegíveis não são mais sobrescritos pela demonstração: abre uma tela de recuperação.
- "Cycle time mediano" passa a considerar só os concluídos no período.
- Documentação sobre onde os dados ficam e sobre o alcance da CSP.
- Número da versão no código.

## [3.1.0] — 2026-12-09

### Adicionado
- **H. real. (manual)** passa a contar no dia em que foi cadastrada (Meu dia, Dashboard, relatório). O total do entregável não muda.
- `APP_DEFAULTS` no código: permite uma versão pessoal com o link do Azure DevOps e os atalhos do Diário já preenchidos, sem expor dados no repositório. Limpar o campo do link de propósito o mantém desligado.
- Novo visual "livro-caixa": barra do dia com meta, painel de indicadores, tabelas com cabeçalho e linhas de livro-caixa, árvore da Hierarquia com barra de horas, ícones SVG, tags com marca na cor do dado, fontes embutidas "Livro Sans" e "Livro Num" (subconjuntos de Source Sans 3 e Bitter, licença OFL) e novo ícone do aplicativo. Veja [docs/DESIGN.md](docs/DESIGN.md).
- Navegação do dia em *Meu dia* (anterior, próximo, voltar para hoje).

### Alterado
- Horas exibidas no formato brasileiro (2,5) no Dashboard, Hierarquia e relatório.
- Blocos de criação em lote e vínculo de itens na Hierarquia ficam recolhidos por padrão.
- Colunas de seleção e numéricas com largura calculada pelo conteúdo; linhas da tabela mais baixas (uma linha de texto por padrão).
- CSP passa a permitir `font-src data:` (fontes embutidas no arquivo).

### Corrigido
- Cabeçalho da tabela não quebra em três linhas.

## [3.0.0] — 2026-12-09

Primeira versão pública. Evolução do "Controle de Produtividade | Product Owner" original; veja [docs/ANALISE-CRITICA.md](docs/ANALISE-CRITICA.md).

### Adicionado
- Grade estilo Excel: setas/Tab/Enter/F2, seleção em bloco, copiar/recortar/colar TSV, preencher para baixo, duplicar, inserir, excluir e mover linhas, menu de contexto, ajuda (`?`).
- Desfazer/refazer (80 passos), pontos de restauração internos, guarda contra duas abas.
- Cronômetro, atalhos do Diário e Rotina de hoje, repetir último dia, importar linhas coladas (Azure DevOps/Excel).
- Link dos itens configurável; exportar/importar ajustes.
- Tema claro/escuro, tela cheia, colunas visíveis, modo compacto, esforço por produto no Dashboard.
- PWA (manifesto, service worker, ícones) e CSP restritiva.
- Testes de ponta a ponta (Playwright), CI, documentação, licença MIT.

### Corrigido
- Backup em pasta: erros reais exibidos (antes eram engolidos), criação de subpastas pelo aplicativo, teste de escrita, conferência de tamanho, retenção, nova tentativa e restauração a partir da pasta.
- Download sem dependência de `window.claude`.

### Removido
- Dados da organização e links pessoais embutidos no código (agora são ajustes do usuário).

### Migração
- Os dados continuam na mesma chave de armazenamento (`po-controle-v2`); o formato antigo é normalizado ao abrir. Mesmo assim, exporte um backup na versão antiga antes de trocar de arquivo.
