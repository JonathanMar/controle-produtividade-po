/* Login de uma pessoa só, sem banco: a senha existe apenas como hash em variável de ambiente e a sessão é um cookie
   assinado. Sem as variáveis configuradas ninguém entra (falha fechada). */
import { createHmac, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

export const COOKIE = "__Host-sessao";
const DIAS = 30;
const derivar = promisify(scrypt);

export function configuracao(env = process.env) {
  const usuario = (env.LOGIN_USUARIO || "").trim();
  const [, sal, hash] = /^([0-9a-f]{32}):([0-9a-f]{128})$/.exec((env.LOGIN_SENHA_HASH || "").trim()) || [];
  const segredo = (env.SESSAO_SEGREDO || "").trim();
  return usuario && hash && segredo.length >= 32 ? { usuario, sal, hash, segredo } : null;
}

const iguais = (a, b) => a.length === b.length && timingSafeEqual(a, b);
// o hash da senha entra na chave: trocar a senha encerra as sessões abertas
const assinar = (c, texto) =>
  createHmac("sha256", c.segredo + c.hash)
    .update(texto)
    .digest();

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

export function sessaoValida(c, cabecalhoCookie, agora = Date.now()) {
  const par = (cabecalhoCookie || "").split(/;\s*/).find((x) => x.startsWith(COOKIE + "="));
  const [, exp, ass] = /^(\d{13})\.([\w-]{43})$/.exec(par ? par.slice(COOKIE.length + 1) : "") || [];
  return !!c && !!exp && +exp > agora && iguais(Buffer.from(ass, "base64url"), assinar(c, "sessao:" + exp));
}

/** Cookies de entrada (com token) ou de saída (sem token). "logado" só avisa a página para mostrar o botão Sair. */
export function cookies(token) {
  const fim = `; Path=/; Secure; SameSite=Lax; Max-Age=${token ? DIAS * 86400 : 0}`;
  return [`${COOKIE}=${token || ""}; HttpOnly${fim}`, `logado=${token ? 1 : ""}${fim}`];
}

export function irPara(destino, setCookies = []) {
  const r = new Response(null, { status: 303, headers: { Location: destino, "Cache-Control": "no-store" } });
  setCookies.forEach((c) => r.headers.append("Set-Cookie", c));
  return r;
}
