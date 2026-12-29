/* Login de uma pessoa só: a senha existe apenas como hash e a sessão é um cookie assinado. Sem as variáveis configuradas ninguém entra (falha fechada). */
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

export const COOKIE = "__Host-sessao";
const DIAS = 7;
const derivar = promisify(scrypt);

export function configuracao(env = process.env) {
  const usuario = (env.LOGIN_USUARIO || "").trim();
  const [, sal, hash] = /^([0-9a-f]{32}):([0-9a-f]{128})$/.exec((env.LOGIN_SENHA_HASH || "").trim()) || [];
  const segredo = (env.SESSAO_SEGREDO || "").trim();
  const totp = (env.LOGIN_TOTP_SEGREDO || "").trim();
  // sem LOGIN_TOTP_SEGREDO a senha é temporária (ver conta.mjs)
  const completo = usuario && hash && /^([A-Z2-7]{32})?$/.test(totp) && segredo.length >= 32;
  return completo ? { usuario, sal, hash, totp, segredo } : null;
}

const iguais = (a, b) => a.length === b.length && timingSafeEqual(a, b);
// senha e autenticador entram na chave: trocar um deles encerra as sessões abertas
const assinar = (c, texto) =>
  createHmac("sha256", c.segredo + c.hash + c.totp)
    .update(texto)
    .digest();

export async function gerarHash(senha) {
  const sal = randomBytes(16);
  const hash = await derivar(String(senha).normalize("NFKC"), sal, 64);
  return { sal: sal.toString("hex"), hash: hash.toString("hex") };
}

export async function credencialValida(c, usuario, senha) {
  const calc = await derivar(String(senha).normalize("NFKC"), Buffer.from(c.sal, "hex"), 64);
  const senhaOk = iguais(calc, Buffer.from(c.hash, "hex"));
  const nome = (u) => assinar(c, "usuario:" + String(u).trim().toLowerCase());
  return iguais(nome(usuario), nome(c.usuario)) && senhaOk;
}

export function criarSessao(c, agora = Date.now()) {
  const exp = String(agora + DIAS * 864e5);
  return exp + "." + assinar(c, "sessao:" + exp).toString("base64url");
}

export function lerCookie(cabecalho, nome) {
  const par = (cabecalho || "").split(/;\s*/).find((x) => x.startsWith(nome + "="));
  return par ? par.slice(nome.length + 1) : "";
}

/** Resumo e vencimento de uma sessão, para lembrar que ela foi encerrada sem guardar o cookie. */
export const marcaSessao = (valor) => [
  createHash("sha256").update(valor).digest("base64url").slice(0, 22),
  +valor.split(".")[0],
];

export function sessaoValida(c, cabecalhoCookie, agora = Date.now()) {
  const [, exp, ass] = /^(\d{13})\.([\w-]{43})$/.exec(lerCookie(cabecalhoCookie, COOKIE)) || [];
  return (
    !!c &&
    !c.temporaria &&
    !!exp &&
    +exp > agora &&
    iguais(Buffer.from(ass, "base64url"), assinar(c, "sessao:" + exp)) &&
    !c.saidas?.[marcaSessao(exp + "." + ass)[0]]
  );
}

/** Cookies de entrada (com token) ou de saída (sem token). "logado" só avisa a página para mostrar o botão Sair. */
export function cookies(token) {
  const fim = `; Path=/; Secure; SameSite=Lax; Max-Age=${token ? DIAS * 86400 : 0}`;
  return [`${COOKIE}=${token || ""}; HttpOnly${fim}`, `logado=${token ? 1 : ""}${fim}`];
}

/** O pedido veio de uma página deste próprio site? */
export function mesmoSite(request) {
  const origem = request.headers.get("origin") || "";
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || new URL(request.url).host;
  return URL.canParse(origem) && new URL(origem).host === host;
}

export function irPara(destino, setCookies = []) {
  const r = new Response(null, { status: 303, headers: { Location: destino, "Cache-Control": "no-store" } });
  setCookies.forEach((c) => r.headers.append("Set-Cookie", c));
  return r;
}
