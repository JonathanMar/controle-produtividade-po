#!/usr/bin/env bash
# Homologação: roda o código DESTA pasta em http://localhost:8788, com conta e dados próprios, sem tocar na produção
# (porta 8787). Só abre neste computador. Toda mudança passa por aqui antes do commit. Não usa sudo.
# Tem duas partes, como a produção: a frente (o que vai para a Vercel) e, atrás dela, o servidor de casa.
#   casa/hml.sh           liga (ou reinicia) as duas com o código atual
#   casa/hml.sh instalada liga a frente atual com o servidor de casa na versão instalada neste computador
#   casa/hml.sh testar    percorre login, registro, relatório e painel por esse caminho, com conta de teste à parte
#   casa/hml.sh backup    gera o backup cifrado dos dados de hml
#   casa/hml.sh parar     desliga; os dados de hml ficam
set -euo pipefail

AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE="${HML_BASE:-$HOME/.local/share/controle-po-hml}"
PORTA="${HML_PORTA:-8788}"
UNIDADE="controle-po-hml-$PORTA"
CASA_PORTA=$((PORTA + 10))
APP="$AQUI"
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

# o mesmo segredo dos dois lados, como na produção; só de hml
grep -q '^PONTE_SEGREDO=' "$BASE/env" || echo "PONTE_SEGREDO=$(od -An -tx1 -N32 /dev/urandom | tr -d ' \n')" >> "$BASE/env"

desliga() { systemctl --user stop "$UNIDADE" "$UNIDADE-casa" 2>/dev/null || true; }
versao() { sed -n 's/.*po-controle-v\([0-9.]*\)".*/\1/p' "$1/sw.js"; }

case "${1:-ligar}" in
  parar)
    desliga
    echo "Hml desligado."
    ;;
  backup)
    set -a
    # shellcheck source=/dev/null
    . "$BASE/env"
    set +a
    PASTA_DADOS="$BASE/dados" PASTA_BACKUP="$BASE/backup" "$NODE" "$AQUI/casa/backup.mjs"
    ;;
  testar)
    cd "$AQUI" && exec "$NODE" --test --test-timeout=60000 tests/producao.test.js
    ;;
  ligar | instalada)
    if [[ "${1:-}" == instalada ]]; then
      APP="$(readlink -f /opt/controle-po/app)"
      [[ -f "$APP/casa/servidor.mjs" ]] || { echo "Não há versão instalada neste computador."; exit 1; }
    fi
    desliga
    # a frente recebe só o que a Vercel tem: o endereço de casa e o segredo da ponte, nunca a conta nem a chave
    (umask 077 && grep '^PONTE_SEGREDO=' "$BASE/env" > "$BASE/env-frente")
    systemd-run --user --collect -q --unit="$UNIDADE-casa" -p "EnvironmentFile=$BASE/env" -p NoNewPrivileges=yes \
      -E PORTA="$CASA_PORTA" -E PASTA_DADOS="$BASE/dados" -E PASTA_BACKUP="$BASE/backup" "$NODE" "$APP/casa/servidor.mjs"
    systemd-run --user --collect -q --unit="$UNIDADE" -p "EnvironmentFile=$BASE/env-frente" -p NoNewPrivileges=yes \
      -E PORTA="$PORTA" -E CASA_URL="http://127.0.0.1:$CASA_PORTA" "$NODE" "$AQUI/casa/frente.mjs"
    # a frente já responder não basta: /api/dados sem login só dá 401 se o servidor de casa também estiver no ar
    for _ in $(seq 40); do
      [[ "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$PORTA/api/dados")" == 401 ]] && ok=1 && break
      sleep 0.25
    done
    [[ -n "${ok:-}" ]] || { echo "Não subiu. Veja: journalctl --user -u $UNIDADE -u $UNIDADE-casa -n 20"; exit 1; }
    echo "Hml no ar: http://localhost:$PORTA   (frente $(versao "$AQUI"), servidor de casa $(versao "$APP"))"
    echo "Usuário: hml   Senha temporária: $TEMPORARIA (vale até você criar a de hml)"
    ;;
  *) echo "Uso: casa/hml.sh [ligar|instalada|testar|backup|parar]"; exit 2 ;;
esac
