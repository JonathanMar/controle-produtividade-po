/* Código de 6 dígitos do Google Authenticator e similares (TOTP, RFC 6238: SHA-1, 30 s). */
import { createHmac, timingSafeEqual } from "node:crypto";

const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(texto) {
  let bits = "";
  for (const c of texto) bits += ALFABETO.indexOf(c).toString(2).padStart(5, "0");
  return Buffer.from((bits.match(/.{8}/g) || []).map((b) => parseInt(b, 2)));
}
export function paraBase32(bytes) {
  const bits = [...bytes].map((b) => b.toString(2).padStart(8, "0")).join("");
  return bits
    .match(/.{5}/g)
    .map((b) => ALFABETO[parseInt(b, 2)])
    .join("");
}
export const passoDe = (agora = Date.now()) => Math.floor(agora / 30e3);

export function codigo(segredo, passo) {
  const n = Buffer.alloc(8);
  n.writeBigUInt64BE(BigInt(passo));
  const h = createHmac("sha1", base32(segredo)).update(n).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1e6).padStart(6, "0");
}
/** Devolve o passo do código aceito, ou null. Tolera 30 s de diferença entre os relógios. */
export function conferir(segredo, digitado, agora = Date.now()) {
  const d = String(digitado).replace(/\s/g, "");
  if (!/^\d{6}$/.test(d)) return null;
  const p = passoDe(agora);
  return [p, p - 1, p + 1].find((x) => timingSafeEqual(Buffer.from(codigo(segredo, x)), Buffer.from(d))) ?? null;
}
