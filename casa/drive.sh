#!/usr/bin/env bash
# Copia o backup cifrado para o Google Drive, todo dia. Rode SEM sudo, com o seu usuário, depois de casa/instalar.sh.
# O navegador abre para você autorizar. A permissão pedida (drive.file) só alcança os arquivos criados por este programa.
set -euo pipefail

RCLONE=v1.76.1
RCLONE_SHA=76e009a1d5d9325eeec3f9e0f6140c48f7b06a8cc66cec4d8ce8f1024ffa6c31
ORIGEM="${ORIGEM:-/var/backups/controle-po}"
PASTA="Backup Controle de Produtividade"
BASE="$HOME/.local/share/controle-po"
CONF="$HOME/.config/controle-po/rclone.conf"
UNIDADES="$HOME/.config/systemd/user"

[[ $EUID -ne 0 ]] || { echo "Rode sem sudo."; exit 1; }
[[ -d "$ORIGEM" ]] || { echo "Instale o servidor antes: sudo casa/instalar.sh"; exit 1; }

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
if ! "$BIN" --config "$CONF" lsd drive: >/dev/null 2>&1; then
  echo "Vai abrir o navegador: escolha a sua conta do Google e autorize o rclone."
  (umask 077; "$BIN" --config "$CONF" config create drive drive scope=drive.file >/dev/null)
  "$BIN" --config "$CONF" lsd drive: >/dev/null || { echo "O Google não autorizou. Rode de novo."; exit 1; }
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
ExecStart="$BIN" --config "$CONF" copy "$ORIGEM" "drive:$PASTA" --include "registros-*.cofre"
ExecStart="$BIN" --config "$CONF" check "$ORIGEM" "drive:$PASTA" --one-way --include "registros-*.cofre"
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
if "$BIN" --config "$CONF" copy "$ORIGEM" "drive:$PASTA" --include "registros-*.cofre"; then
  echo "Pronto. No Drive: pasta \"$PASTA\", com $("$BIN" --config "$CONF" lsf "drive:$PASTA" 2>/dev/null | wc -l) arquivo(s). Cópia nova todo dia às 19h30."
else
  echo "A primeira cópia falhou. Tente: systemctl --user start controle-po-drive"; exit 1
fi
