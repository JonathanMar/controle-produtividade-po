#!/usr/bin/env bash
# Confere se está tudo de pé: servidor, versões, backup diário e cópia no Drive. Rode SEM sudo.
#   casa/conferir.sh             mostra o resultado
#   casa/conferir.sh --avisar    só fala se houver problema, com uma notificação na área de trabalho
#   casa/conferir.sh --agendar   confere sozinho todo dia às 20h
set -uo pipefail

LOCAL="${LOCAL:-http://127.0.0.1:8787}"
PUBLICO="${PUBLICO:-https://controle-produtividade-po.vercel.app}"
BACKUP="${BACKUP:-/var/backups/controle-po}"
AVISAR=
case "${1:-}" in
  "") ;;
  --avisar) AVISAR=1 ;;
  --agendar)
    [[ $EUID -ne 0 ]] || { echo "Rode sem sudo."; exit 1; }
    U="$HOME/.config/systemd/user"
    mkdir -p "$U"
    printf '%s\n' '[Unit]' 'Description=Conferência diária do Controle de Produtividade' '' '[Service]' 'Type=oneshot' \
      'ExecStart=/opt/controle-po/app/casa/conferir.sh --avisar' > "$U/controle-po-conferir.service"
    printf '%s\n' '[Unit]' 'Description=Conferência diária do Controle de Produtividade' '' '[Timer]' \
      'OnCalendar=*-*-* 20:00' 'Persistent=true' '' '[Install]' 'WantedBy=timers.target' > "$U/controle-po-conferir.timer"
    systemctl --user daemon-reload
    systemctl --user enable -q --now controle-po-conferir.timer
    echo "Pronto: confere todo dia às 20h e avisa na tela só se houver problema."
    exit 0
    ;;
  *) echo "Uso: casa/conferir.sh [--avisar | --agendar]"; exit 2 ;;
esac

RUINS=()
certo() { [[ -n "$AVISAR" ]] || echo "  ok    $1"; }
ruim() { [[ -n "$AVISAR" ]] || echo "  FALHA $1"; RUINS+=("$1"); }
versao() { curl -fsS -m 15 "$1/sw.js" 2>/dev/null | sed -n 's/.*po-controle-v\([0-9.]*\)".*/\1/p' | head -1; }

CASA="$(versao "$LOCAL")"
if [[ -n "$CASA" ]]; then certo "Servidor de casa no ar, versão $CASA"; else ruim "O servidor de casa não respondeu"; fi
FORA="$(versao "$PUBLICO")"
if [[ -z "$FORA" ]]; then ruim "O endereço público não respondeu"
elif [[ -n "$CASA" && "$FORA" != "$CASA" ]]; then ruim "Versões diferentes: casa $CASA, endereço público $FORA"
else certo "Endereço público no ar, versão $FORA"; fi

# backup: quando rodou, se deu certo e o que copiou
ESTADO="$(python3 -I - "$BACKUP/estado.json" <<'P'
import datetime, json, sys
try:
    e = json.load(open(sys.argv[1], encoding="utf-8"))
    horas = (datetime.datetime.now(datetime.timezone.utc) - datetime.datetime.fromisoformat(e["quando"].replace("Z", "+00:00"))).total_seconds() / 3600
except (OSError, ValueError, KeyError, TypeError, AttributeError):
    print("ruim|O backup diário ainda não deixou registro")
else:
    if not e.get("ok"):
        print("ruim|O último backup falhou: " + str(e.get("resultado"))[:120])
    elif horas > 48:
        print("ruim|Sem backup há %d dias" % (horas // 24))
    else:
        print("certo|Backup diário: " + str(e.get("resultado"))[:120])
P
)"
[[ "$ESTADO" == certo\|* || "$ESTADO" == ruim\|* ]] || ESTADO="ruim|Não deu para ler o estado do backup"
"${ESTADO%%|*}" "${ESTADO#*|}"

if systemctl --user is-enabled -q controle-po-drive.timer 2>/dev/null; then
  if [[ "$(systemctl --user show controle-po-drive.service -p Result --value)" == success ]]; then certo "Cópia no Google Drive"
  else ruim "A cópia no Google Drive falhou"; fi
else
  ruim "A cópia no Google Drive não está ligada (casa/drive.sh)"
fi

((${#RUINS[@]})) || exit 0
if [[ -n "$AVISAR" ]]; then
  TEXTO="$(printf '%s. ' "${RUINS[@]}")"
  echo "$TEXTO"
  # o texto vai como argumento separado e entre aspas do formato do gdbus
  TEXTO="${TEXTO//\\/}"
  gdbus call --session --dest org.freedesktop.Notifications --object-path /org/freedesktop/Notifications \
    --method org.freedesktop.Notifications.Notify "Controle de Produtividade" 0 dialog-warning \
    "Controle de Produtividade" "\"${TEXTO//\"/}\"" '[]' '{"urgency": <byte 2>}' 0 >/dev/null
fi
exit 1
