import { banco } from "../servidor/banco.mjs";
import { conta, cookieBilhete } from "../servidor/conta.mjs";
import { cookies, credencialValida, criarSessao, irPara, mesmoSite } from "../servidor/sessao.mjs";
import { conferir } from "../servidor/totp.mjs";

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
async function contar(chave, segundos) {
  const local = naMemoria(chave, segundos);
  const db = banco();
  if (!db) return local;
  try {
    const lua = "local n=redis.call('INCR',KEYS[1]) if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end return n";
    return Math.max(local, await db("EVAL", lua, 1, "po:" + chave, segundos));
  } catch (e) {
    console.error(e.message);
    return local;
  }
}
async function esquecer(chave) {
  memoria.delete(chave);
  await banco()?.("DEL", "po:" + chave).catch((e) => console.error(e.message));
}

export default {
  async fetch(request) {
    if (request.method !== "POST") return irPara("/entrar");
    if (!mesmoSite(request)) return new Response("Recusado", { status: 403 });
    let c;
    try {
      c = await conta();
    } catch (e) {
      console.error(e.message);
      return irPara("/entrar#fora");
    }
    if (!c) return irPara("/entrar#config");

    // conta antes de conferir, para pedidos simultâneos não passarem juntos
    const tentativas = "tentativas:" + (request.headers.get("x-real-ip") || "?");
    if ((await contar(tentativas, JANELA)) > LIMITE) return irPara("/entrar#espera");

    if (+(request.headers.get("content-length") || 0) > 4096) return irPara("/entrar#erro");
    const d = new URLSearchParams((await request.text()).slice(0, 4096));
    const senhaOk = await credencialValida(c, d.get("usuario") || "", d.get("senha") || "");
    if (c.temporaria) {
      if (!senhaOk) return irPara("/entrar#erro");
      await esquecer(tentativas);
      return irPara("/primeiro-acesso", [cookieBilhete(c)]);
    }
    const passo = conferir(c.totp, d.get("codigo") || "");
    // a mensagem é uma só: não revela qual dos três está errado
    if (!senhaOk || passo === null) return irPara("/entrar#erro");
    if ((await contar(`codigo:${c.sal.slice(0, 8)}:${passo}`, 120)) > 1) return irPara("/entrar#usado");
    await esquecer(tentativas);
    return irPara("/", cookies(criarSessao(c)));
  },
};
