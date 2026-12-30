/* Acesso só de leitura ao painel, para a coordenação. É outra conta, com outro cookie: as rotas do aplicativo e dos
   registros só conhecem a sessão do dono, então este cookie nunca abre nada além de /api/painel.
   O dono cria, troca a senha e remove em /conta. Remover ou trocar a senha derruba as sessões abertas. */
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { banco } from "./banco.mjs";
import { cifrar, decifrar } from "./cofre.mjs";
import { configuracao, gerarHash, lerCookie, marcaSessao } from "./sessao.mjs";

export const COOKIE = "__Host-painel";
const LUGAR = "painel";
const DIAS = 7;
const chave = (c) => createHmac("sha256", c.segredo).update("painel").digest();
const gravar = async (c, v) => banco().trocar(LUGAR, await cifrar(chave(c), JSON.stringify(v)));

/** A conta de leitura, ou null se não existe. `vencida`: a senha temporária passou do prazo sem ser usada. */
export async function convidado(agora = Date.now()) {
  const c = configuracao();
  const db = banco();
  const v = c && db && (await db.ler(LUGAR));
  const g = v && JSON.parse(await decifrar(chave(c), v));
  if (!g) return null;
  const saidas = JSON.parse((await db.ler("saidas")) || "{}");
  // sem autenticador; `segredo` permite usar as mesmas funções de senha e de bilhete da conta principal
  return { ...g, totp: null, segredo: c.segredo, saidas, vencida: !!g.temporaria && g.ate < agora };
}

// sem letras e números que se confundem; 16 sorteados dão perto de 80 bits
const LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";
const sortear = () =>
  Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join("")).join("-");

/** Cria ou refaz o acesso. A senha temporária só existe nesta resposta. */
export async function criarConvidado(usuario, agora = Date.now()) {
  const senha = sortear();
  await gravar(configuracao(), { usuario, ...(await gerarHash(senha)), temporaria: true, ate: agora + DIAS * 864e5 });
  return senha;
}
export const removerConvidado = () => gravar(configuracao(), null);
/** Primeiro acesso: troca a senha temporária pela definitiva. */
export async function senhaConvidado(g, senha) {
  const nova = { usuario: g.usuario, ...(await gerarHash(senha)), temporaria: false };
  await gravar(configuracao(), nova);
  return { ...g, ...nova };
}

const assinar = (g, exp) =>
  createHmac("sha256", g.segredo + g.hash)
    .update("painel:" + exp)
    .digest();
/** Cookie de entrada (com a conta) ou de saída (sem ela). */
export function cookiePainel(g, agora = Date.now()) {
  const exp = String(agora + DIAS * 864e5);
  const v = g ? exp + "." + assinar(g, exp).toString("base64url") : "";
  return `${COOKIE}=${v}; HttpOnly; Path=/; Secure; SameSite=Lax; Max-Age=${g ? DIAS * 86400 : 0}`;
}
export function painelValido(g, cabecalhoCookie, agora = Date.now()) {
  const v = lerCookie(cabecalhoCookie, COOKIE);
  const [, exp, ass] = /^(\d{13})\.([\w-]{43})$/.exec(v) || [];
  return (
    !!g &&
    !g.temporaria &&
    !!exp &&
    +exp > agora &&
    timingSafeEqual(Buffer.from(ass, "base64url"), assinar(g, exp)) &&
    !g.saidas[marcaSessao(v)[0]]
  );
}
