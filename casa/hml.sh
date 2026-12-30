#!/usr/bin/env bash
# Homologação: roda o código DESTA pasta em http://localhost:8788, com conta e dados próprios, sem tocar na produção
# (porta 8787). Só abre neste computador. Toda mudança passa por aqui antes do commit. Não usa sudo.
#   casa/hml.sh           liga (ou reinicia com o código atual)
#   casa/hml.sh backup    gera o backup cifrado dos dados de hml
#   casa/hml.sh parar     desliga; os dados de hml ficam
set -euo pipefail

AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE="${HML_BASE:-$HOME/.local/share/controle-po-hml}"
PORTA="${HML_PORTA:-8788}"
UNIDADE="controle-po-hml-$PORTA"
NODE=/opt/controle-po/node/bin/node
[[ -x "$NODE" ]] || NODE="$(command -v node)" || { echo "Instale antes: sudo casa/instalar.sh"; exit 1; }
TEMPORARIA=homologacao # só vale em hml, neste computador

umask 077
mkdir -p "$BASE/dados" "$BASE/backup"
if [[ ! -f "$BASE/env" ]]; then
  # sem o caminho na linha de comando: ele tem espaços
  # shellcheck disable=SC2016 # é JavaScript, não variável do bash
  (cd "$AQUI" && SENHA="$TEMPORARIA" "$NODE" --input-type=module -e '
    const { gerarHash } = await import(process.cwd() + "/servidor/sessao.mjs");
    const { randomBytes } = await import("node:crypto");
    const h = await gerarHash(process.env.SENHA);
    const k = () => randomBytes(32).toString("hex");
    console.log(`LOGIN_USUARIO=hml\nLOGIN_SENHA_HASH=${h.sal}:${h.hash}\nSESSAO_SEGREDO=${k()}\nCHAVE_DADOS=${k()}`);
  ') > "$BASE/env"
fi

case "${1:-ligar}" in
  parar)
    systemctl --user stop "$UNIDADE" 2>/dev/null || true
    echo "Hml desligado."
    ;;
  backup)
    set -a
    # shellcheck source=/dev/null
    . "$BASE/env"
    set +a
    PASTA_DADOS="$BASE/dados" PASTA_BACKUP="$BASE/backup" "$NODE" "$AQUI/casa/backup.mjs"
    ;;
  ligar)
    systemctl --user stop "$UNIDADE" 2>/dev/null || true
    systemd-run --user --collect -q --unit="$UNIDADE" -p "EnvironmentFile=$BASE/env" -p NoNewPrivileges=yes \
      -E PORTA="$PORTA" -E PASTA_DADOS="$BASE/dados" -E PASTA_BACKUP="$BASE/backup" "$NODE" "$AQUI/casa/servidor.mjs"
    for _ in $(seq 20); do curl -fs -o /dev/null "http://localhost:$PORTA/entrar" && ok=1 && break; sleep 0.25; done
    [[ -n "${ok:-}" ]] || { echo "Não subiu. Veja: journalctl --user -u $UNIDADE -n 20"; exit 1; }
    echo "Hml no ar: http://localhost:$PORTA"
    echo "Usuário: hml   Senha temporária: $TEMPORARIA (vale até você criar a de hml)"
    ;;
  *) echo "Uso: casa/hml.sh [ligar|backup|parar]"; exit 2 ;;
esac
