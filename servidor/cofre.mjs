/* Os registros vão para o banco comprimidos e cifrados (AES-256-GCM). A chave fica só na variável CHAVE_DADOS. */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";

const AAD = Buffer.from("po-dados-v1");

export function chaveDados(env = process.env) {
  const c = (env.CHAVE_DADOS || "").trim();
  return /^[0-9a-f]{64}$/.test(c) ? Buffer.from(c, "hex") : null;
}
export async function cifrar(chave, texto) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave, iv).setAAD(AAD);
  const corpo = Buffer.concat([c.update(await promisify(gzip)(texto)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corpo]).toString("base64");
}
export async function decifrar(chave, valor) {
  const b = Buffer.from(valor, "base64");
  const d = createDecipheriv("aes-256-gcm", chave, b.subarray(0, 12), { authTagLength: 16 }).setAAD(AAD);
  d.setAuthTag(b.subarray(12, 28));
  const claro = Buffer.concat([d.update(b.subarray(28)), d.final()]);
  return (await promisify(gunzip)(claro, { maxOutputLength: 32 * 1024 * 1024 })).toString("utf8");
}
