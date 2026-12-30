/* Quem é o visitante. O Funnel só mostra o endereço de quem ligou nele; quando quem liga é a ponte da Vercel, ela informa
   o endereço do visitante assinado com PONTE_SEGREDO. Sem o segredo, ou com assinatura que não confere, vale o do Funnel. */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isIP, isIPv6 } from "node:net";

const VALE = 60e3;
const segredo = (env) => (/^[0-9a-f]{64}$/.test((env.PONTE_SEGREDO || "").trim()) ? env.PONTE_SEGREDO.trim() : null);
const assinar = (s, metodo, rota, ip, quando, unico) =>
  createHmac("sha256", s).update(["ponte-v1", metodo, rota, ip, quando, unico].join("\n")).digest();

/** Cabeçalho que a ponte acrescenta; null sem segredo ou sem endereço válido. */
export function carimbo(metodo, rota, ip, env = process.env, agora = Date.now()) {
  const s = segredo(env);
  if (!s || !isIP(ip || "")) return null;
  const unico = randomBytes(16).toString("base64url");
  return [ip, agora, unico, assinar(s, metodo, rota, ip, agora, unico).toString("base64url")].join(",");
}

const usados = new Map();
/** Endereço assinado pela ponte, ou null. Cada carimbo vale uma vez, por até 60 s. */
export function lerCarimbo(texto, metodo, rota, env = process.env, agora = Date.now()) {
  const s = segredo(env);
  const [, ip, quando, unico, ass] = /^([0-9a-fA-F.:]{2,45}),(\d{13}),([\w-]{22}),([\w-]{43})$/.exec(texto || "") || [];
  if (!s || !ip || !isIP(ip) || Math.abs(agora - quando) > VALE) return null;
  if (!timingSafeEqual(Buffer.from(ass, "base64url"), assinar(s, metodo, rota, ip, quando, unico))) return null;
  for (const [k, ate] of usados) if (ate < agora) usados.delete(k);
  if (usados.has(unico)) return null;
  usados.set(unico, +quando + VALE);
  return ip;
}

/** Chave do freio: em IPv6 uma pessoa tem a rede /64 inteira. */
export function rede(ip) {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (v4) return v4[1];
  if (!isIPv6(ip)) return ip;
  const [a, b] = new URL(`http://[${ip.split("%")[0]}]`).hostname.slice(1, -1).split("::");
  const ini = a ? a.split(":") : [];
  const fim = b ? b.split(":") : [];
  const tudo = b === undefined ? ini : [...ini, ...Array(8 - ini.length - fim.length).fill("0"), ...fim];
  return tudo.slice(0, 4).join(":") + "::/64";
}
