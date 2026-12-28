# Política de segurança

## Versões com suporte

| Versão | Suporte |
|---|---|
| 3.5 ou mais nova (`main`) | sim |
| 3.4 ou anterior | não: um backup adulterado pode executar código ao ser importado |

## Como relatar uma vulnerabilidade

**Não abra uma issue pública.** Use o relato privado do GitHub:
[**Security → Report a vulnerability**](https://github.com/JonathanMar/controle-produtividade-po/security/advisories/new).

Inclua os passos para reproduzir, o impacto e, se puder, uma sugestão de correção. Use dados fictícios. A resposta
inicial vem em até 7 dias. Pedimos que a falha não seja divulgada antes da correção.

## O que está no escopo

- HTML ou JavaScript executado a partir de dados: backup importado, linhas coladas, extrato de ponto em PDF.
- Qualquer forma de os registros saírem do navegador.
- Entrar no endereço publicado sem senha, ou a demonstração alcançar registros reais.
- Perda ou sobrescrita silenciosa de dados.

## Modelo

- A página só pode falar com o **próprio site** (CSP com `connect-src 'self'`) e não carrega código externo. Aberto do
  disco, não faz requisição nenhuma. Os registros ficam no `localStorage` e no `IndexedDB`, neste endereço.
- **Sincronização (opcional, só no endereço publicado):** os registros vão cifrados com AES-256-GCM para o banco. A
  chave fica no servidor; não é cifra de ponta a ponta.
- **Servidor de casa:** serviço isolado, chaves legíveis só pelo administrador e backup cifrado. Limites em
  [docs/SERVIDOR-DE-CASA.md](docs/SERVIDOR-DE-CASA.md).
- Todo texto dos dados é escapado antes de virar HTML; só `http://` e `https://` viram links; IDs usados em atributos
  são saneados na importação. Um teste troca cada campo do estado por um ataque e confere todas as abas.
- **Limite conhecido:** a CSP permite script embutido (`unsafe-inline`) e não impede navegação. Um código injetado
  ainda poderia levar dados embutidos num endereço. Por isso o escape é a defesa principal.
- Aberto do disco, o armazenamento é compartilhado com outros arquivos HTML locais (verificado no Chromium).
- **Login do endereço publicado:** senha (hash scrypt em variável de ambiente) e código TOTP de uso único; no primeiro acesso, a senha
  temporária só abre a troca de senha e deixa de valer depois dela; a sessão é um cookie
  assinado, `HttpOnly` e `Secure`. O login não criptografa os registros do navegador. Limites em
  [docs/PUBLICACAO.md](docs/PUBLICACAO.md#o-que-o-login-não-protege).
- Backups são arquivos JSON comuns, **sem criptografia**: proteja a pasta onde ficam, principalmente se for
  sincronizada com a nuvem.

## Fora do modelo

- Quem tem acesso ao seu usuário do computador ou ao seu navegador tem acesso aos dados.
- Extensões do navegador podem ler a página.
