# Publicação

O aplicativo é estático: a Vercel só entrega `index.html`, `sw.js`, `manifest.webmanifest` e `icons/` (o
[`.vercelignore`](../.vercelignore) barra o resto). Não há banco, função nem variável de ambiente.

## Como sai no ar

- **Pull request** gera uma prévia com endereço próprio, usada no QA.
- **Merge na `main`** publica em produção. A `main` só aceita pull request com o CI verde.
- Os cabeçalhos de segurança ficam em [`vercel.json`](../vercel.json).

## Seus dados não vão junto

Os registros ficam no navegador e **são específicos por endereço**. Para levar o que você já tem no arquivo local:

1. No aplicativo atual: **Exportar backup (JSON)**.
2. No endereço publicado: **Importar backup**.
3. Configure de novo a pasta de backup: a permissão vale por endereço.

Use sempre o mesmo endereço, o de produção. Cada prévia tem armazenamento próprio e vazio.

## Reverter

1. Vercel → projeto → **Deployments** → **Instant Rollback** para a publicação anterior.
2. No GitHub, reverta o pull request (**Revert**) para a `main` voltar a refletir o que está no ar. Depois de um
   *rollback*, a Vercel para de promover sozinha: promova a próxima publicação pelo painel.

Os dados não são afetados, mas exporte um backup antes.

## Sem a Vercel

O `index.html` funciona sozinho: baixe e abra com dois cliques. Também roda no GitHub Pages (**Settings → Pages →
Deploy from a branch → `main` / root**), mas lá os cabeçalhos do `vercel.json` não se aplicam; vale só a CSP da página.
