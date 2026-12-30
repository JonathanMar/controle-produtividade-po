/* Conta de quem usa. Dois modos:
   - com LOGIN_TOTP_SEGREDO: senha e autenticador vêm das variáveis de ambiente (scripts/gerar_senha.py);
   - sem ela: LOGIN_SENHA_HASH é uma senha TEMPORÁRIA, que só abre a tela de primeiro acesso. A senha definitiva fica
     cifrada no banco, e a temporária deixa de valer. O autenticador é opcional e se liga depois, em /conta.
   A chave no banco depende da senha temporária: trocar LOGIN_SENHA_HASH reinicia o primeiro acesso. */
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { banco } from "./banco.mjs";
import { cifrar, decifrar } from "./cofre.mjs";
import { configuracao, COOKIE as SESSAO, gerarHash, lerCookie, marcaSessao } from "./sessao.mjs";
import { paraBase32 } from "./totp.mjs";

export const COOKIE = "__Host-bilhete";
const MINUTOS = 15;
const lugar = (c) => "conta:" + createHash("sha256").update(c.hash).digest("hex").slice(0, 32);
const derivada = (c, uso) => createHmac("sha256", c.segredo).update(uso).digest();

/** Conta em vigor; null sem configuração. Se o banco falhar, lança erro: quem chama deve recusar a entrada. */
export async function conta() {
  const c = configuracao();
  if (!c) return null;
  const db = banco();
  if (c.totp) return { ...c, fixa: true, saidas: await saidas(db) };
  if (!db) return null;
  const v = await db.ler(lugar(c));
  if (!v) return { ...c, temporaria: true };
  const { sal, hash, totp } = JSON.parse(await decifrar(derivada(c, "conta"), v));
  return { ...c, sal, hash, totp, saidas: await saidas(db) };
}

/* Sessões encerradas pelo botão Sair: um cookie copiado antes não serve mais. Fica só o resumo, até o vencimento. */
const SAIDAS = "saidas";
const saidas = async (db) => JSON.parse((await db?.ler(SAIDAS)) || "{}");
// uma gravação por vez: dois "Sair" ao mesmo tempo não apagam um ao outro
let fila = Promise.resolve();
export function encerrarSessao(...args) {
  const vez = fila.then(() => encerrar(...args));
  fila = vez.catch(() => {});
  return vez;
}
async function encerrar(cabecalhoCookie, nome = SESSAO, agora = Date.now()) {
  const db = banco();
  if (!db) return;
  const vivas = Object.entries(await saidas(db)).filter(([, exp]) => exp > agora);
  const [marca, exp] = marcaSessao(lerCookie(cabecalhoCookie, nome));
  await db.trocar(SAIDAS, JSON.stringify(Object.fromEntries([...vivas, [marca, exp]])));
}

/** Grava a senha definitiva. Devolve a conta nova, ou null se o primeiro acesso já tinha sido feito. */
export async function definirConta(c, senha) {
  const nova = { ...(await gerarHash(senha)), totp: null };
  const valor = await cifrar(derivada(c, "conta"), JSON.stringify(nova));
  if (!(await banco().criar(lugar(c), valor))) return null;
  return { ...c, ...nova, temporaria: false };
}

/** Troca a senha e mantém o autenticador. As outras sessões abertas caem. */
export async function trocarSenha(c, senha) {
  const nova = { ...(await gerarHash(senha)), totp: c.totp };
  await banco().trocar(lugar(configuracao()), await cifrar(derivada(c, "conta"), JSON.stringify(nova)));
  return { ...c, ...nova };
}

/** Liga (com a chave) ou desliga (null) o autenticador. Muda a assinatura: as outras sessões abertas caem. */
export async function definirAutenticador(c, totp) {
  const { sal, hash } = c;
  const base = configuracao();
  await banco().trocar(lugar(base), await cifrar(derivada(c, "conta"), JSON.stringify({ sal, hash, totp })));
  return { ...c, totp };
}
/** Chave proposta para esta sessão: recarregar a página mostra a mesma, e nada é gravado antes de conferir o código. */
export const chaveProposta = (c, cabecalhoCookie) =>
  paraBase32(derivada(c, "totp:" + c.hash + lerCookie(cabecalhoCookie, SESSAO)).subarray(0, 20));

// bilhete de 15 minutos entre a senha certa e a tela seguinte: primeiro acesso ou código do autenticador
const assinar = (c, t) =>
  createHmac("sha256", c.segredo + c.hash)
    .update((c.temporaria ? "primeiro:" : "codigo:" + c.totp + ":") + t)
    .digest();
export function cookieBilhete(c, agora = Date.now()) {
  const t = agora + MINUTOS * 60e3 + "." + randomBytes(16).toString("base64url");
  const v = t + "." + assinar(c, t).toString("base64url");
  return `${COOKIE}=${v}; HttpOnly; Path=/; Secure; SameSite=Strict; Max-Age=${MINUTOS * 60}`;
}
export const cookieSemBilhete = `${COOKIE}=; HttpOnly; Path=/; Secure; SameSite=Strict; Max-Age=0`;

export function bilheteValido(c, cabecalhoCookie, agora = Date.now()) {
  const [, t, exp, ass] = /^((\d{13})\.[\w-]{22})\.([\w-]{43})$/.exec(lerCookie(cabecalhoCookie, COOKIE)) || [];
  return !!c && !!t && +exp > agora && timingSafeEqual(Buffer.from(ass, "base64url"), assinar(c, t));
}
