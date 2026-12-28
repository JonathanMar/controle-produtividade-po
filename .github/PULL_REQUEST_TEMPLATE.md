## O que muda

<!-- Resumo em 1 a 3 frases. Feche a issue relacionada com "Closes #123". -->

## Como testar

<!-- Passos para conferir a mudança na prévia da Vercel ou abrindo o index.html. -->

## Checklist da esteira

- [ ] **Design/UX:** segue o [DESIGN.md](docs/DESIGN.md); prints em claro, escuro e celular se mexeu na tela
- [ ] **Dev:** texto vindo de dados passa por `esc()`; ação destrutiva tem desfazer ou ponto de restauração
- [ ] **Teste:** `npm run verificar` passa; há teste novo para o comportamento novo
- [ ] **QA:** critérios de aceite conferidos na prévia
- [ ] **Segurança:** sem rede nova, sem afrouxar a CSP e sem dados reais no diff
- [ ] **Publicação:** versão e `CHANGELOG.md` atualizados, se for lançamento
