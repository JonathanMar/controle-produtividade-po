#!/usr/bin/env bash
# Copia o backup cifrado para o Google Drive, todo dia. Rode SEM sudo, com o seu usuário, depois de casa/instalar.sh.
# O navegador abre para você autorizar. A permissão pedida (drive.file) só alcança os arquivos criados por este programa.
#   casa/drive.sh --meu-app    usa o seu próprio aplicativo do Google (docs/SERVIDOR-DE-CASA.md), quando o compartilhado
#                              do rclone responde "rate_limit_exceeded"
#   casa/drive.sh --conexao X  usa a conexão X que já existe no seu rclone, com o acesso que ela já tem
#   casa/drive.sh --hml        homologação: autoriza e copia os backups de hml para uma pasta separada, sem agendar nada
set -euo pipefail

HML="" MEU_APP="" CONEXAO=""
while (($#)); do
  case "$1" in
    --conexao)
      CONEXAO="${2:-}"
      [[ "$CONEXAO" =~ ^[A-Za-z0-9_-]+$ ]] || { echo "Diga o nome da conexão: casa/drive.sh --conexao NOME"; exit 2; }
      shift
      ;;
    --hml) HML=1 ;;
    --meu-app) MEU_APP=1 ;;
    *) echo "Uso: casa/drive.sh [--hml] [--meu-app | --conexao NOME]"; exit 2 ;;
  esac
  shift
done

RCLONE=v1.76.1
RCLONE_SHA=76e009a1d5d9325eeec3f9e0f6140c48f7b06a8cc66cec4d8ce8f1024ffa6c31
ORIGEM="${ORIGEM:-/var/backups/controle-po}"
PASTA="Backup Controle de Produtividade"
if [[ -n "$HML" ]]; then
  ORIGEM="${HML_BASE:-$HOME/.local/share/controle-po-hml}/backup"
  PASTA="$PASTA (hml)"
fi
BASE="$HOME/.local/share/controle-po"
CONF="$HOME/.config/controle-po/rclone.conf"
REMOTO=drive
if [[ -n "$CONEXAO" ]]; then
  CONF="$HOME/.config/rclone/rclone.conf"
  REMOTO="$CONEXAO,root_folder_id=root" # a conexão pode apontar para uma pasta compartilhada; o backup vai na raiz
fi
UNIDADES="$HOME/.config/systemd/user"

[[ $EUID -ne 0 ]] || { echo "Rode sem sudo."; exit 1; }
[[ -d "$ORIGEM" ]] || { echo "Pasta de backup não encontrada: $ORIGEM"; exit 1; }

BIN="$BASE/rclone-$RCLONE-linux-amd64/rclone"
if [[ ! -x "$BIN" ]]; then
  echo "Baixando o rclone $RCLONE (rclone.org)..."
  mkdir -p "$BASE"
  curl -fsSL --proto '=https' -o "$BASE/rclone.zip" "https://downloads.rclone.org/$RCLONE/rclone-$RCLONE-linux-amd64.zip"
  echo "$RCLONE_SHA  $BASE/rclone.zip" | sha256sum -c --quiet
  python3 -I -m zipfile -e "$BASE/rclone.zip" "$BASE"
  chmod 755 "$BIN"
fi

install -d -m 700 "$(dirname "$CONF")"
if [[ -n "$CONEXAO" ]]; then
  "$BIN" --config "$CONF" lsd "$REMOTO:" >/dev/null || { echo "A conexão \"$CONEXAO\" não respondeu."; exit 1; }
elif ! "$BIN" --config "$CONF" lsd drive: >/dev/null 2>&1; then
  APP=()
  if [[ -n "$MEU_APP" ]]; then
    read -rp "ID do cliente (termina em .apps.googleusercontent.com): " ID
    read -rsp "Chave secreta do cliente (não aparece ao digitar): " SEGREDO; echo
    [[ "$ID" == *.apps.googleusercontent.com && -n "$SEGREDO" ]] || { echo "ID ou chave em formato inesperado."; exit 1; }
    APP=("client_id=$ID" "client_secret=$SEGREDO")
  fi
  echo "Vai abrir o navegador: escolha a sua conta do Google e autorize."
  (umask 077; "$BIN" --config "$CONF" config create drive drive scope=drive.file "${APP[@]}" >/dev/null) || true
  "$BIN" --config "$CONF" lsd drive: >/dev/null 2>&1 || {
    echo "O Google não autorizou, e nada foi agendado. Se apareceu \"rate_limit_exceeded\", tente mais tarde ou use --meu-app."
    exit 1
  }
fi

# a pasta não pode ser de mais ninguém: outra pessoa poderia ver ou apagar os backups
"$BIN" --config "$CONF" mkdir "$REMOTO:$PASTA"
"$BIN" --config "$CONF" -q lsjson "$REMOTO:" --dirs-only -M --drive-metadata-permissions read | PASTA="$PASTA" python3 -I -c '
import json, os, sys
achadas = [x for x in json.load(sys.stdin) if x["Name"] == os.environ["PASTA"]]
if len(achadas) != 1:
    sys.exit("Esperava uma pasta de backup no Drive e encontrei %d. Nada foi copiado." % len(achadas))
acessos = json.loads((achadas[0].get("Metadata") or {}).get("permissions") or "[]")
if [p.get("role") for p in acessos] != ["owner"]:
    sys.exit("A pasta de backup no Drive está compartilhada, ou não deu para conferir. Nada foi copiado. Tire o compartilhamento e rode de novo.")
'

if [[ -n "$HML" ]]; then
  "$BIN" --config "$CONF" copy "$ORIGEM" "$REMOTO:$PASTA" --include "registros-*.cofre"
  "$BIN" --config "$CONF" check "$ORIGEM" "$REMOTO:$PASTA" --one-way --include "registros-*.cofre"
  echo "Hml certo: $("$BIN" --config "$CONF" lsf "$REMOTO:$PASTA" | wc -l) arquivo(s) na pasta \"$PASTA\". Nada foi agendado."
  exit 0
fi

mkdir -p "$UNIDADES"
cat > "$UNIDADES/controle-po-drive.service" <<U
[Unit]
Description=Cópia do backup cifrado no Google Drive
StartLimitIntervalSec=6h
StartLimitBurst=8

[Service]
Type=oneshot
# "copy" nunca apaga nada no Drive; "check" confere se o que chegou é igual ao que saiu
ExecStart="$BIN" --config "$CONF" copy "$ORIGEM" "$REMOTO:$PASTA" --include "registros-*.cofre"
ExecStart="$BIN" --config "$CONF" check "$ORIGEM" "$REMOTO:$PASTA" --one-way --include "registros-*.cofre"
Restart=on-failure
RestartSec=15min
U
cat > "$UNIDADES/controle-po-drive.timer" <<'U'
[Unit]
Description=Cópia diária do backup no Google Drive

[Timer]
OnCalendar=*-*-* 19:30
Persistent=true

[Install]
WantedBy=timers.target
U
systemctl --user daemon-reload
systemctl --user enable -q --now controle-po-drive.timer
if "$BIN" --config "$CONF" copy "$ORIGEM" "$REMOTO:$PASTA" --include "registros-*.cofre"; then
  echo "Pronto. No Drive: pasta \"$PASTA\", com $("$BIN" --config "$CONF" lsf "$REMOTO:$PASTA" 2>/dev/null | wc -l) arquivo(s). Cópia nova todo dia às 19h30."
else
  echo "A primeira cópia falhou. Tente: systemctl --user start controle-po-drive"; exit 1
fi
