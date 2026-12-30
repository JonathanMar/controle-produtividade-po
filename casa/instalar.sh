#!/usr/bin/env bash
# Instala ou atualiza o servidor de casa.
#   sudo casa/instalar.sh NomeDeUsuario      primeira vez: gera a senha temporária e as chaves
#   sudo casa/instalar.sh                    atualiza o aplicativo; senha, chaves e registros ficam
#   sudo casa/instalar.sh --voltar           volta para a versão instalada antes desta; senha e registros ficam
#   sudo casa/instalar.sh --nova-senha       esqueceu a senha ou perdeu o celular: recomeça o primeiro acesso
set -euo pipefail

NODE=v24.24.0
NODE_SHA=e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
PORTA=8787
D="${DESTDIR:-}" # só para testes: instala numa pasta, sem ligar nada
OPT="$D/opt/controle-po"
ENVF="$D/etc/controle-po/env"
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

[[ -n "$D" || $EUID -eq 0 ]] || { echo "Rode com sudo."; exit 1; }
[[ "$(uname -m)" == x86_64 ]] || { echo "Este instalador é só para computadores x86_64."; exit 1; }
[[ -f "$ENVF" || "${1:-}" =~ ^[A-Za-z0-9._-]{2,60}$ ]] || { echo "Uso na primeira vez: sudo casa/instalar.sh NomeDeUsuario"; exit 1; }
if [[ -f "$ENVF" && -n "${1:-}" && "$1" != --nova-senha && "$1" != --voltar ]]; then
  echo "Já está instalado. Para atualizar, rode sem o nome; para trocar a senha, use --nova-senha."; exit 1
fi

unidades() {
  install -d -m 755 "$D/var/backups/controle-po" "$D/etc/systemd/system"
  install -m 644 "$OPT"/app/casa/controle-po{,-backup}.service "$OPT/app/casa/controle-po-backup.timer" "$D/etc/systemd/system/"
}
# liga a versão do atalho "app" e espera ela responder
liga() {
  unidades
  [[ -z "$D" ]] || return 0
  systemctl daemon-reload
  systemctl enable -q controle-po.service controle-po-backup.timer
  systemctl restart controle-po.service
  systemctl start controle-po-backup.timer
  for _ in $(seq 20); do curl -fs -o /dev/null "http://127.0.0.1:$PORTA/entrar" && return 0; sleep 0.5; done
  return 1
}

umask 022
ANTES="$(readlink "$OPT/app" 2>/dev/null || true)"
if [[ "${1:-}" == --voltar ]]; then
  ALVO=
  for v in "$OPT"/versoes/app-*/; do v="versoes/$(basename "$v")"; [[ "$v" < "$ANTES" ]] && ALVO="$v"; done
  [[ -n "$ALVO" ]] || { echo "Não há versão anterior instalada."; exit 1; }
  ln -sfn "$ALVO" "$OPT/app"
  liga || { echo "A versão anterior não subiu. Veja: journalctl -u controle-po -n 30"; exit 1; }
  echo "Voltou para a versão $(sed -n 's/.*"version": "\(.*\)".*/\1/p' "$OPT/app/package.json")."
  exit 0
fi
# nada é apagado: cada versão fica na sua pasta, e os atalhos "node" e "app" apontam para a atual
mkdir -p "$OPT/versoes"
if [[ ! -x "$OPT/versoes/node-$NODE/bin/node" ]]; then
  echo "Baixando o Node $NODE (nodejs.org)..."
  PACOTE="$OPT/versoes/node-$NODE.tar.xz"
  curl -fsSL --proto '=https' -o "$PACOTE" "https://nodejs.org/dist/$NODE/node-$NODE-linux-x64.tar.xz"
  echo "$NODE_SHA  $PACOTE" | sha256sum -c --quiet
  mkdir -p "$OPT/versoes/node-$NODE"
  tar -xJf "$PACOTE" -C "$OPT/versoes/node-$NODE" --strip-components=1 --no-same-owner "node-$NODE-linux-x64/bin/node" "node-$NODE-linux-x64/LICENSE"
fi
ln -sfn "versoes/node-$NODE" "$OPT/node"

NOVA="app-$(date +%Y%m%d-%H%M%S)"
mkdir "$OPT/versoes/$NOVA"
(cd "$AQUI" && cp -r index.html entrar.html painel.html painel.js sw.js manifest.webmanifest vercel.json package.json LICENSE icons servidor api casa "$OPT/versoes/$NOVA/")
chmod -R u=rwX,go=rX "$OPT/versoes/$NOVA"
ln -sfn "versoes/$NOVA" "$OPT/app"

aleatorio() { "$OPT/node/bin/node" -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'; }
SENHA=
if [[ ! -f "$ENVF" || "${1:-}" == --nova-senha ]]; then
  # a senha passa por variável de ambiente, não por argumento, que outros programas conseguem ver
  SENHA="$("$OPT/node/bin/node" -e 'const l="abcdefghjkmnpqrstuvwxyz23456789",{randomInt}=require("node:crypto");console.log(Array.from({length:4},()=>Array.from({length:4},()=>l[randomInt(l.length)]).join("")).join("-"))')"
  HASH="$(SENHA="$SENHA" MOD="$OPT/app/servidor/sessao.mjs" "$OPT/node/bin/node" --input-type=module -e 'const {gerarHash}=await import(process.env.MOD);const h=await gerarHash(process.env.SENHA);console.log(h.sal+":"+h.hash)')"
  install -d -m 700 "$(dirname "$ENVF")"
  if [[ -f "$ENVF" ]]; then
    (umask 077; sed "s/^LOGIN_SENHA_HASH=.*/LOGIN_SENHA_HASH=$HASH/" "$ENVF" > "$ENVF.novo")
  else
    CHAVE="$(aleatorio)"
    (umask 077; printf 'LOGIN_USUARIO=%s\nLOGIN_SENHA_HASH=%s\nSESSAO_SEGREDO=%s\nCHAVE_DADOS=%s\nPORTA=%s\n' "$1" "$HASH" "$(aleatorio)" "$CHAVE" "$PORTA" > "$ENVF.novo")
  fi
  mv "$ENVF.novo" "$ENVF"
fi

# segredo com que a ponte da Vercel assina o endereço do visitante; sem o arquivo, tudo segue como antes
if [[ -n "${SUDO_USER:-}" ]]; then
  ARQ="$(getent passwd "$SUDO_USER" | cut -d: -f6)/.config/controle-po/ponte.segredo"
  if [[ -f "$ARQ" && ! -L "$ARQ" ]] && SEG="$(head -c 64 "$ARQ")" && [[ "$SEG" =~ ^[0-9a-f]{64}$ ]]; then
    (umask 077; { grep -v '^PONTE_SEGREDO=' "$ENVF"; echo "PONTE_SEGREDO=$SEG"; } > "$ENVF.novo")
    mv "$ENVF.novo" "$ENVF"
  fi
fi

# o que só aparece uma vez: é mostrado mesmo se a versão nova não subir, porque já está valendo
credenciais() {
  if [[ -n "$SENHA" ]]; then
    echo
    echo "  Usuário:          $(sed -n 's/^LOGIN_USUARIO=//p' "$ENVF")"
    echo "  Senha temporária: $SENHA"
    echo "Entre agora e crie a sua senha. Até lá, quem tiver a temporária entra no seu lugar."
  fi
  if [[ -n "${CHAVE:-}" ]]; then
    echo
    echo "  CHAVE_DADOS: $CHAVE"
    echo "Guarde no gerenciador de senhas. Se este computador se perder, só ela abre os backups."
    echo
    echo "Depois de anotar, feche este terminal."
  fi
}
if ! liga; then
  if [[ -n "$ANTES" ]]; then
    ln -sfn "$ANTES" "$OPT/app"
    mv "$OPT/versoes/$NOVA" "$OPT/versoes/falhou-$NOVA" # fora da lista do --voltar
    liga && echo "A versão nova não subiu. A anterior voltou ao ar."
  fi
  echo "Veja o motivo: journalctl -u controle-po -n 30"
  credenciais
  exit 1
fi
if [[ -z "$D" ]]; then
  if command -v tailscale >/dev/null; then
    timeout 60 tailscale funnel --bg "$PORTA" || echo "O endereço público não foi ligado. Rode: sudo tailscale funnel --bg $PORTA"
  else
    echo "Tailscale não encontrado: o aplicativo só abre neste computador, em http://localhost:$PORTA"
  fi
fi

echo
echo "Servidor instalado."
credenciais
