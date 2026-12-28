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

Para recuperar, em qualquer computador com Node 24:

```
node casa/restaurar.mjs registros-AAAA-MM-DD.cofre saida.json
```

Depois, no aplicativo: **Configuração → Importar backup**. Apague o `saida.json` no fim, porque ele não é cifrado.
