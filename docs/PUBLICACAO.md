# Publicação

A Vercel recebe só o aplicativo, a tela de entrada e o código do login (o [`.vercelignore`](../.vercelignore) barra o
resto). Não há banco de dados: os registros nunca passam pelo servidor.

| Endereço | Quem vê | O que abre |
|---|---|---|
| `/` | só com login | O aplicativo, com os registros deste navegador |
| `/entrar` | todos | Tela de login, com o botão **Ver demo sem login** |
| `/demo` | todos | O aplicativo com dados fictícios; nada é salvo |

## Configurar o login

1. No computador, rode `python3 scripts/gerar_senha.py` e digite a senha (mínimo de 12 caracteres).
2. Na Vercel: projeto → **Settings → Environment Variables**. Cadastre `LOGIN_USUARIO`, `LOGIN_SENHA_HASH` e
   `SESSAO_SEGREDO` em *Production*, marcadas como **Sensitive**.
3. **Deployments → Redeploy**, porque a variável só vale para publicações novas.

Sem essas variáveis ninguém entra; a demonstração continua aberta. Trocar a senha encerra as sessões abertas.

### O que o login protege, e o que não protege

- Protege o **aplicativo neste endereço**. Não sincroniza registros: entrar em outro computador abre o app vazio.
- **Não criptografa** o que está no navegador. Quem usa o mesmo perfil do navegador pode alcançar os registros, mesmo
  depois de **Sair**. Em computador compartilhado, use um perfil só seu.
- O freio de cinco tentativas vale por instância do servidor, não é global. Por isso a senha precisa ser longa.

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

O `index.html` funciona sozinho: baixe e abra com dois cliques. Aberto assim, não há login. Também roda no GitHub Pages (**Settings → Pages →
Deploy from a branch → `main` / root**), mas lá os cabeçalhos do `vercel.json` não se aplicam; vale só a CSP da página.
