# Servidor de casa

O aplicativo publicado a partir do seu computador, com login. Os registros ficam em arquivos cifrados
nele, não em um banco de terceiros. Feito para Linux x86_64 com systemd e [Tailscale](https://tailscale.com).

```
navegador → HTTPS → Tailscale Funnel → servidor em 127.0.0.1:8787 → /var/lib/controle-po (cifrado)
                                                                  → /var/backups/controle-po (backup cifrado, diário)
```

## Instalar

```
sudo casa/instalar.sh NomeDeUsuario
```

Ele mostra **uma única vez** a senha temporária e a `CHAVE_DADOS`. Guarde a chave no gerenciador de senhas, abra o
endereço que aparece, entre e crie a sua senha. A verificação em duas
etapas se ativa depois, em **Configuração → Conta e segurança**.

| Para | Comando |
|---|---|
| Atualizar o aplicativo | `sudo casa/instalar.sh` |
| Esqueceu a senha ou perdeu o celular | `sudo casa/instalar.sh --nova-senha` |
| Ver se está no ar | `systemctl status controle-po` |
| Tirar da internet | `sudo tailscale funnel --https=443 off` |
| Fazer backup agora | `sudo systemctl start controle-po-backup` |

## Conferir e voltar atrás

| Para | Comando |
|---|---|
| Ver se servidor, versões, backup e Drive estão em dia | `casa/conferir.sh` |
| Conferir todo dia às 20h e avisar na tela se houver problema | `/opt/controle-po/app/casa/conferir.sh --agendar` |
| Voltar para a versão instalada antes | `sudo casa/instalar.sh --voltar` |

Se uma versão nova não subir, o instalador recoloca a anterior sozinho.

Se ninguém consegue entrar e o log mostra erro ao abrir as sessões encerradas, o arquivo delas estragou:
`sudo rm /var/lib/private/controle-po/saidas.cofre`. Depois troque a senha, para derrubar as sessões que estavam nele.

## Homologação (hml)

`casa/hml.sh` roda o código da pasta em <http://localhost:8788>, com conta e registros próprios, sem tocar na produção.
Ele tem as mesmas duas partes da produção: a frente (`casa/frente.mjs`, com o `middleware.ts` e os arquivos que vão para a
Vercel) e, atrás dela, o servidor de casa. `casa/hml.sh instalada` usa a frente nova com a versão já instalada aqui, que é
o que acontece entre publicar na Vercel e atualizar o computador. `casa/hml.sh testar` percorre login, registro, relatório
e painel por esse caminho.
`casa/hml.sh backup` gera o backup de hml, `casa/drive.sh --hml` copia para uma pasta separada do Drive e
`casa/hml.sh parar` desliga. **Toda mudança passa por hml antes do commit.**

## Entrar pelo endereço da Vercel

Com a variável `CASA_URL` (o endereço `https://...ts.net`) no projeto da Vercel, o login de lá usa a conta de casa: a
Vercel repassa os pedidos e não guarda nada. A senha e os registros passam por ela a caminho, e o computador precisa estar
ligado. Para o freio de tentativas contar por visitante, a Vercel assina o endereço dele com um segredo que os dois lados
conhecem: `PONTE_SEGREDO` na Vercel e o mesmo valor em `~/.config/controle-po/ponte.segredo` (o instalador copia). Sem ele,
todos os visitantes da Vercel contam juntos. A tela do aplicativo é a publicada na Vercel; login, conta, painel e registros
dependem da versão instalada em casa. Para desligar, apague a variável e publique
de novo.

## O que protege

- **Isolamento:** o serviço roda com um usuário próprio, sem acesso às pastas pessoais e sem conseguir abrir conexão com
  a internet ou a rede de casa.
- **Registros e login cifrados** (AES-256-GCM). As chaves ficam em `/etc/controle-po/env`, que só o administrador lê.
- **Nenhuma porta aberta no roteador.** O HTTPS termina neste computador, pelo Tailscale.
- **Freio de tentativas:** cinco por endereço de rede a cada 15 minutos, além da senha longa e, se ativado, do código
  de uso único.

Limites: a tela de login fica visível na internet. Quem for administrador deste computador consegue ler as chaves; com o
computador desligado, quem protege é a cifra do disco. O endereço só responde com o computador ligado; sem ele, o
aplicativo continua abrindo no navegador que já foi usado e sincroniza depois.

## Backup

Todo dia às 19h, ou assim que o computador voltar, se houve mudança. O arquivo é decifrado e conferido antes de ser
guardado. Ficam os 30 mais novos e o último de cada mês, por 12 meses.

**Backup no mesmo disco se perde com ele.** Para copiar todo dia para o Google Drive, rode uma vez, **sem sudo**:

```
casa/drive.sh
```

O navegador abre para autorizar. A permissão alcança só os arquivos criados por este programa, não o resto do Drive. Os
arquivos vão para a pasta `Backup Controle de Produtividade` já cifrados: o Google não consegue abrir, só a `CHAVE_DADOS`.
A cópia roda às 19h30, confere o que chegou e nunca apaga nada no Drive. Para ver se funcionou:
`systemctl --user status controle-po-drive`.

### Se o Google responder "rate_limit_exceeded"

O rclone usa um aplicativo compartilhado, e o Google limita novas autorizações nele. Tente mais tarde ou crie o seu, de
graça, em <https://console.cloud.google.com>:

1. Crie um projeto e, em **APIs e serviços → Biblioteca**, ative a **Google Drive API**.
2. Em **Tela de permissão OAuth**, informe nome e e-mail e escolha público **Externo**.
3. Em **Público-alvo**, clique em **Publicar app**. Em modo de teste, a autorização vence em 7 dias.
4. Em **Clientes → Criar cliente**, escolha **App para computador** e copie o ID e a chave secreta.
5. Rode `casa/drive.sh --meu-app` e cole os dois quando ele pedir.

Se você já usa o rclone com o seu Drive, `casa/drive.sh --conexao NOME` aproveita essa conexão, com o acesso que ela já
tem. O backup vai para a raiz do Drive, e o script se recusa a copiar para uma pasta compartilhada. Conexões que usam o
aplicativo do rclone ficam muito limitadas a partir de abril de 2027; prefira `--meu-app` antes disso.

Para recuperar, em qualquer computador com Node 24:

```
node casa/restaurar.mjs registros-AAAA-MM-DD.cofre saida.json
```

Depois, no aplicativo: **Configuração → Importar backup**. Apague o `saida.json` no fim, porque ele não é cifrado.
