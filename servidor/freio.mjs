import { banco } from "./banco.mjs";

/* Freio de tentativas e bloqueio de código já usado. Com o banco ligado valem para todas as instâncias da função;
   sem ele (ou se ele falhar), valem na memória desta instância. */
const LIMITE = 5;
const JANELA = 15 * 60;
const memoria = new Map();

function naMemoria(chave, segundos) {
  const agora = Date.now();
  for (const [k, v] of memoria) if (v.ate < agora) memoria.delete(k);
  const v = memoria.get(chave) || { n: 0, ate: agora + segundos * 1e3 };
  v.n++;
  memoria.set(chave, v);
  return v.n;
}
/** Quantas vezes a chave apareceu na janela, contando esta. */
export async function contar(chave, segundos) {
  const local = naMemoria(chave, segundos);
  const db = banco();
  if (!db) return local;
  try {
    return Math.max(local, await db.contar(chave, segundos));
  } catch (e) {
    console.error(e.message);
    return local;
  }
}
async function esquecer(chave) {
  memoria.delete(chave);
  await banco()
    ?.esquecer(chave)
    .catch((e) => console.error(e.message));
}

/** Conta uma tentativa de quem chama ANTES de conferir, para pedidos simultâneos não passarem juntos. */
export async function tentar(request) {
  const chave = "tentativas:" + (request.headers.get("x-real-ip") || "?");
  return { demais: (await contar(chave, JANELA)) > LIMITE, acertou: () => esquecer(chave) };
}
/** Palpites de código na conta inteira: só quem já tem a senha chega aqui, e trocar de rede não rende mais palpites. */
export async function palpites(c) {
  const chave = "palpites:" + c.sal.slice(0, 8);
  return { demais: (await contar(chave, JANELA)) > 2 * LIMITE, acertou: () => esquecer(chave) };
}
/** Um código do autenticador só vale uma vez. */
export const codigoRepetido = async (c, passo) => (await contar(`codigo:${c.sal.slice(0, 8)}:${passo}`, 120)) > 1;
