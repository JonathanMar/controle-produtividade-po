# Histórico de mudanças

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versionamento semântico.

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
