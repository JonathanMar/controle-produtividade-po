# Esteira: da ideia à publicação

Toda mudança passa pelas mesmas etapas, nesta ordem. Cada uma tem uma **porta de saída**: sem cumpri-la, a mudança não
avança. O que dá para automatizar é conferido pelo CI; o resto fica no checklist do pull request.

```mermaid
flowchart LR
    A[Ideia<br/>issue] --> B[Design e UX<br/>DESIGN.md]
    B --> C[Dev e UI<br/>branch]
    C --> D[Teste<br/>npm run verificar]
    D --> H1[Homologação<br/>casa/hml.sh]
    H1 --> E[Pull request<br/>CI + segurança]
    E --> F[QA<br/>hml]
    F --> G[main<br/>produção]
    G -. problema .-> H[Reverter<br/>Instant Rollback]
```

| Etapa | Pergunta que responde | Porta de saída | Quem confere |
|---|---|---|---|
| **1. Ideia** | Que problema do PO isso resolve? | Issue com história e critérios de aceite | PO |
| **2. Design** | Cabe na linguagem "livro-caixa"? | Usa os tokens do [DESIGN.md](DESIGN.md); cor só onde há dado | PO |
| **3. UX** | Dá para usar só com teclado? Dá para errar sem perder dado? | Fluxo definido para vazio, erro e desfazer | PO |
| **4. Dev** | O código é simples e sem rede? | `index.html` único, `esc()` em todo texto de dados | Dev |
| **5. UI** | Funciona em claro, escuro e celular? | Prints no PR; sem estouro horizontal em 390 px | CI + Dev |
| **6. Teste** | O comportamento novo tem teste? | `npm test` verde | CI |
| **7. Segurança** | Abre rede, afrouxa a CSP ou expõe dado? | Testes de segurança, `npm audit` e CodeQL verdes | CI |
| **8. QA** | Atende aos critérios de aceite? | Conferido em hml (`casa/hml.sh`), **antes do commit** | PO |
| **9. Publicação** | Dá para voltar atrás? | Merge na `main`; versão e `CHANGELOG.md` atualizados | PO |

## O que o CI confere

| Job | Conteúdo |
|---|---|
| **Qualidade** | Formatação (Prettier) e vulnerabilidades nas dependências de desenvolvimento |
| **Testes** | Chromium real: grade, backup, migração, ponto, relatórios, PWA, acessibilidade, celular e segurança |
| **CodeQL** | Análise estática de segurança do JavaScript, inclusive o embutido no HTML |

Destaques dos testes:

- **Backup malicioso** (`tests/seguranca.test.js`): troca **cada campo** do estado por um ataque e confere que nenhum
  vira HTML em nenhuma aba.
- **Acessibilidade** (`tests/acessibilidade.test.js`): axe com regras WCAG 2.2 A/AA em todas as abas e nos dois temas,
  foco preso nas janelas e largura no celular.
- **Repositório sem dados pessoais** (`tests/publicacao.test.js`): barra organização do Azure DevOps, sala do Meet,
  arquivo do Google, e-mail, chave e arquivo de backup.

O axe encontra parte dos problemas de acessibilidade, não todos: a leitura com leitor de tela continua manual.

## Rodar antes do pull request

```bash
npm ci
npx playwright install chromium
npm run verificar    # formatação + npm audit + testes
```

## Lançar uma versão

1. Atualize a versão em `package.json`, `APP_VERSION` (`index.html`), `CACHE` (`sw.js`) e `CHANGELOG.md`. Um teste
   falha se elas divergirem.
2. Abra o PR, espere o CI e confira os critérios de aceite na prévia.
3. Rode `casa/hml.sh testar` e confira `casa/hml.sh instalada` na tela. Sem isso e sem o ok do PO, nada é publicado,
   nem correção pequena.
4. Faça o merge e publique nos dois lugares: `sudo casa/instalar.sh` e `npx vercel deploy --prod`.
5. Crie a *release* com a etiqueta `vX.Y.Z`.
6. Rode `casa/conferir.sh`: ele acusa se os dois endereços ficarem em versões diferentes.

Deu problema? [Reverter na Vercel](PUBLICACAO.md#reverter) ou, em casa, `sudo casa/instalar.sh --voltar`.
