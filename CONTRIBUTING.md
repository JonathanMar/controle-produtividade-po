# Como contribuir

Obrigado por querer ajudar. O projeto é pequeno de propósito.

Ao participar, você concorda com o [Código de Conduta](CODE_OF_CONDUCT.md). Vulnerabilidade? Não abra issue pública: siga
o [SECURITY.md](SECURITY.md).

## Princípios

1. **Um arquivo, sem etapa de build.** O aplicativo é o `index.html` (HTML + CSS + JS) e funciona sem servidor. O login
   existe só no endereço publicado. Nada de bundler, framework ou CDN.
2. **Homologação antes do commit.** Rode a mudança com `casa/hml.sh` e use-a como quem vai usar de verdade.
3. **Sem terceiros.** A CSP só permite o próprio site (`connect-src 'self'`) e um teste garante que nenhuma requisição
   externa acontece. O arquivo aberto do disco funciona inteiro sem rede.
4. **Funciona sem administrador e sem executáveis.** Nada que exija instalar programa para **usar** o aplicativo.
5. **Dados do usuário são sagrados.** Toda operação destrutiva cria ponto de restauração ou permite desfazer. Dados importados são validados.
6. **Sem dados pessoais** no código, nos testes e nos exemplos (links internos, nomes de projetos reais, e-mails).

## Ambiente de desenvolvimento

Precisa de Node 20+ (só para os testes; o aplicativo não usa Node).

```bash
npm ci
npx playwright install chromium
npm run verificar    # formatação + npm audit + testes
```

Os testes abrem o `index.html` em um Chromium real e simulam teclado, colagem, backup e migração. Para rodar um arquivo só: `node --test tests/grid.test.js`.

## Fluxo

1. Abra uma issue (use os modelos) descrevendo o problema ou a ideia.
2. Faça a alteração no `index.html`. Rode `npm run formatar` antes do commit.
3. Adicione ou ajuste testes em `tests/`.
4. Atualize `CHANGELOG.md` (seção "Não lançado") e a documentação.
5. Abra o pull request com o modelo preenchido. As etapas até a publicação estão em [docs/ESTEIRA.md](docs/ESTEIRA.md).

Commits seguem [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/) em português: `feat:`, `fix:`,
`docs:`, `test:`, `chore:`.

## Estilo

- Textos da interface e documentação em **português do Brasil**.
- Mensagens de erro dizem **a causa e o próximo passo**.
- Prefira funções pequenas e nomes explícitos; comentários explicam o *porquê*.
- Todo texto vindo de dados do usuário passa por `esc()` antes de entrar em HTML; links só se `isUrl()`.
