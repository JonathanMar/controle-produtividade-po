# Segurança

## Modelo

- O aplicativo **não faz requisições de rede** (CSP com `connect-src 'none'`) e não carrega código externo. A CSP permite script embutido e não impede navegação: um código injetado ainda poderia levar dados embutidos num endereço. A defesa principal é o escape dos textos. Aberto do disco, o armazenamento é compartilhado com outros arquivos HTML locais (verificado no Chromium). Os dados ficam no `localStorage`/`IndexedDB` do navegador, neste endereço.
- Todo texto dos dados é escapado antes de virar HTML; só URLs `http://` e `https://` viram links; IDs usados em atributos são saneados na importação.
- Backups são arquivos JSON comuns, **sem criptografia**: proteja a pasta onde ficam (principalmente se for sincronizada com a nuvem).

## Fora do modelo

- Quem tem acesso ao seu usuário do computador ou ao seu navegador tem acesso aos dados.
- Extensões do navegador podem ler a página.

## Como relatar uma vulnerabilidade

Se o repositório tiver o recurso habilitado, use **Security → Report a vulnerability** (relato privado). Caso contrário, abra uma issue **sem detalhes que permitam explorar** e peça um canal privado. Não inclua dados reais.
