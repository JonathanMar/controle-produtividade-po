# Publicação

A Vercel recebe só o aplicativo, a tela de entrada e o código do login (o [`.vercelignore`](../.vercelignore) barra o
resto). O banco é opcional: sem ele, os registros ficam só no navegador.

| Endereço | Quem vê | O que abre |
|---|---|---|
| `/` | só com login | O aplicativo, com os seus registros |
| `/entrar` | todos | Tela de login, com o botão **Ver demo sem login** |
| `/demo` | todos | O aplicativo com dados fictícios; nada é salvo |

## Login com senha temporária

Com o banco ligado (veja [Ligar a sincronização](#ligar-a-sincronização)), bastam três variáveis em *Production*:
`LOGIN_USUARIO`, `LOGIN_SENHA_HASH` (o hash de uma senha temporária) e `SESSAO_SEGREDO`. **Não** cadastre
`LOGIN_TOTP_SEGREDO`.

1. Entre com o usuário e a senha temporária.
2. Crie a senha definitiva.
3. A temporária deixa de valer. A definitiva (hash) fica cifrada no banco.
4. Para o login pedir também um código do celular: **Configuração → Conta e segurança**. Recomendado, porque o endereço
   fica aberto na internet.

**Esqueceu a senha ou perdeu o celular?** Troque `LOGIN_SENHA_HASH` pelo hash de outra senha temporária e publique de
novo: o primeiro acesso recomeça e as sessões abertas caem. Não troque a `CHAVE_DADOS`, se ela existir.

A sincronização dos registros é separada: só liga quando `CHAVE_DADOS` também estiver cadastrada.

## Configurar o login pelas variáveis

1. No computador, rode `python3 scripts/gerar_senha.py`. Ele pede a senha (mínimo de 12 caracteres), mostra a chave
   para cadastrar no Google Authenticator e confere um código antes de continuar.
2. Na Vercel: projeto → **Settings → Environment Variables**. Cadastre em *Production*, como **Sensitive**, as cinco
   variáveis que ele mostra: `LOGIN_USUARIO`, `LOGIN_SENHA_HASH`, `LOGIN_TOTP_SEGREDO`, `SESSAO_SEGREDO` e
   `CHAVE_DADOS`.
3. Guarde uma cópia da `CHAVE_DADOS` no gerenciador de senhas e limpe o terminal.
4. **Deployments → Redeploy**, porque a variável só vale para publicações novas.

Sem as variáveis do login ninguém entra; a demonstração continua aberta. Trocar a senha ou o autenticador encerra as
sessões abertas.

**Perdeu o celular?** Rode o script de novo e troque as variáveis `LOGIN_*`. **Não troque a `CHAVE_DADOS`**: sem a
chave original, a cópia na nuvem não abre mais.

## Ligar a sincronização

1. Na Vercel: projeto → **Storage → Create Database → Upstash (Redis)**, plano gratuito, e conecte ao projeto só em
   *Production*. As variáveis `KV_REST_API_URL` e `KV_REST_API_TOKEN` entram sozinhas.
2. **Redeploy**.

O navegador continua sendo a cópia de trabalho: funciona sem rede e envia depois. Se dois computadores mudarem os
registros, o aplicativo pergunta qual versão fica e guarda a outra como ponto de restauração. O limite é de 4 MB.

### O que vai para a nuvem

Todo o conteúdo do backup: títulos, atividades, horas, ponto, observações e links. Os links do Azure DevOps e do Drive
continuam exigindo o acesso de cada serviço, mas **os textos em si vão junto**. Se são dados de trabalho, confirme que a
empresa permite.

O banco recebe tudo cifrado (AES-256-GCM) e não tem a chave. O servidor na Vercel tem: a cifra protege contra vazamento
do banco, não contra quem controla a conta da Vercel. Proteja também essa conta com duas etapas.

### Painel da coordenação

Um segundo login, só de leitura, que abre `/painel`. Precisa da sincronização ligada.

1. No aplicativo, abra **Configuração → Conta e segurança → Senha e acessos**.
2. Em **Painel da coordenação**, escolha o usuário, digite a sua senha e crie o acesso.
3. Envie o usuário e a senha temporária por um canal seguro. Ela aparece uma vez só e vale por 7 dias.

A pessoa entra no mesmo endereço que você, cria a própria senha e cai no painel.

- **Vê:** horas somadas por semana e por período, frentes, tipos de atividade, produtos, títulos e status dos itens, bloqueios, prazos, entregas, e os destaques e próximos passos que você escreve no relatório.
- **Não recebe:** linhas do diário, pausas e ausências, observações, links de documentos e ponto.
- O título e o motivo do bloqueio de cada item aparecem como você escreveu.
- **Remover o acesso** e **Gerar senha nova** encerram as sessões abertas dela.

### O que o login não protege

- **O que está no navegador não é cifrado.** Em computador compartilhado, use **Sair → Apagar daqui e sair**.
- O freio é de cinco tentativas por endereço de rede a cada 15 minutos. Sem o banco, vale por instância do servidor.

## Como sai no ar

Endereço: <https://controle-produtividade-po.vercel.app>. Hoje a publicação é manual, com a `main` atualizada:

- **Prévia:** `npx vercel deploy`. Endereço próprio, visível só para quem está no time da Vercel.
- **Produção:** `npx vercel deploy --prod`.

Para publicar sozinho a cada merge, instale o [aplicativo da Vercel no GitHub](https://github.com/apps/vercel/installations/new),
libere este repositório e rode `npx vercel git connect`.

- Os cabeçalhos de segurança ficam em [`vercel.json`](../vercel.json).

## Levar o que você já tem

Os registros são **específicos por endereço**. Para levar os do arquivo local:

1. No aplicativo atual: **Exportar backup (JSON)**.
2. No endereço publicado, depois do login: **Importar backup**. Com a sincronização ligada, basta fazer uma vez.
3. Configure de novo a pasta de backup: a permissão vale por endereço.

## Reverter

1. Vercel → projeto → **Deployments** → **Instant Rollback** para a publicação anterior.
2. No GitHub, reverta o pull request (**Revert**) para a `main` voltar a refletir o que está no ar. Depois de um
   *rollback*, a Vercel para de promover sozinha: promova a próxima publicação pelo painel.

Os dados não são afetados, mas exporte um backup antes.

## Sem a Vercel

O `index.html` funciona sozinho: baixe e abra com dois cliques. Aberto assim, não há login. Também roda no GitHub Pages (**Settings → Pages →
Deploy from a branch → `main` / root**), mas lá os cabeçalhos do `vercel.json` não se aplicam; vale só a CSP da página.
