# Roadmap

Ideias priorizadas por valor para um PO individual. Nada abaixo está implementado; entra em issue antes de virar código.

## Próximos

1. **Metas por frente/semana** no Dashboard (hoje há meta de horas por dia útil).
2. **Modelo de relatório editável** (cabeçalhos e blocos do status report) e exportação para Markdown.
3. **Lembretes**: aviso quando o dia terminar sem registros (notificação do navegador, opt-in).
4. **Pesquisa global** (`Ctrl+K`) em Diário e Entregáveis.
5. **Visualização semanal** do Diário (agenda) além da tabela.

## Talvez

- **Sincronização opt-in** por arquivo em pasta compartilhada (sem servidor), com detecção de conflito.
- **Integração opt-in** com Azure DevOps/Jira por API (hoje a política de segurança bloqueia toda rede de propósito; exigiria uma "chave" explícita e pedido de permissão ao usuário).
- **Tradução** (en/es).
- **Acessibilidade**: revisão manual da grade com leitor de tela (o axe já roda no CI, mas não cobre isso).
- **CSP sem `unsafe-inline`**: trocar os `onclick` do HTML por ouvintes de evento, para a política bloquear script injetado.

## Fora de escopo

- Multiusuário em tempo real, cadastro de contas e registros guardados em servidor.
- Qualquer coisa que exija instalar programa ou permissão de administrador.

Sugestões: abra uma issue com o modelo "Ideia".
