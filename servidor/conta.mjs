/* Conta de quem usa. Dois modos:
   - com LOGIN_TOTP_SEGREDO: senha e autenticador vêm das variáveis de ambiente (scripts/gerar_senha.py);
   - sem ela: LOGIN_SENHA_HASH é uma senha TEMPORÁRIA, que só abre a tela de primeiro acesso. A senha definitiva e o
     autenticador ficam cifrados no banco, e a temporária deixa de valer.
   A chave no banco depende da senha temporária: trocar LOGIN_SENHA_HASH reinicia o primeiro acesso. */
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { banco } from "./banco.mjs";
import { cifrar, decifrar } from "./cofre.mjs";
import { configuracao, gerarHash } from "./sessao.mjs";
import { paraBase32 } from "./totp.mjs";

const COOKIE = "__Host-primeiro";
const MINUTOS = 15;
const lugar = (c) => "po:conta:" + createHash("sha256").update(c.hash).digest("hex").slice(0, 32);
const derivada = (c, uso) => createHmac("sha256", c.segredo).update(uso).digest();

/** Conta em vigor; null sem configuração. Se o banco falhar, lança erro: quem chama deve recusar a entrada. */
export async function conta() {
  const c = configuracao();
  if (!c || c.totp) return c;
  const db = banco();
  if (!db) return null;
  const v = await db("GET", lugar(c));
  if (!v) return { ...c, temporaria: true };
  const { sal, hash, totp } = JSON.parse(await decifrar(derivada(c, "conta"), v));
  return { ...c, sal, hash, totp };
}

/** Grava a senha definitiva. Devolve a conta nova, ou null se o primeiro acesso já tinha sido feito. */
export async function definirConta(c, senha, totp) {
  const nova = { ...(await gerarHash(senha)), totp };
  const valor = await cifrar(derivada(c, "conta"), JSON.stringify(nova));
  if ((await banco()("SET", lugar(c), valor, "NX")) !== "OK") return null;
  return { ...c, ...nova, temporaria: false };
}

/* Bilhete de 15 minutos entre a senha temporária e a tela de primeiro acesso. A chave do autenticador é derivada dele:
   recarregar a página mostra a mesma chave, e nada é gravado antes de o código ser conferido. */
const assinar = (c, t) =>
  createHmac("sha256", c.segredo + c.hash)
    .update("primeiro:" + t)
    .digest();
export function cookieBilhete(c, agora = Date.now()) {
  const t = agora + MINUTOS * 60e3 + "." + randomBytes(16).toString("base64url");
  const v = t + "." + assinar(c, t).toString("base64url");
  return `${COOKIE}=${v}; HttpOnly; Path=/; Secure; SameSite=Strict; Max-Age=${MINUTOS * 60}`;
}
export const cookieSemBilhete = `${COOKIE}=; HttpOnly; Path=/; Secure; SameSite=Strict; Max-Age=0`;

/** Chave do autenticador deste bilhete, ou null se ele não vale. */
export function totpDoBilhete(c, cabecalhoCookie, agora = Date.now()) {
  const par = (cabecalhoCookie || "").split(/;\s*/).find((x) => x.startsWith(COOKIE + "="));
  const [, t, exp, ass] = /^((\d{13})\.[\w-]{22})\.([\w-]{43})$/.exec(par ? par.slice(COOKIE.length + 1) : "") || [];
  if (!c?.temporaria || !t || +exp <= agora || !timingSafeEqual(Buffer.from(ass, "base64url"), assinar(c, t)))
    return null;
  return paraBase32(derivada(c, "totp:" + t).subarray(0, 20));
}
