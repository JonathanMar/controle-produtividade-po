/* Onde ficam a conta, os registros (sempre cifrados) e o freio de tentativas:
   - PASTA_DADOS: arquivos neste computador (servidor de casa);
   - KV_REST_API_*: Redis da Upstash por REST (integração da Vercel).
   Sem nenhum dos dois o banco fica desligado e o aplicativo segue local. */
import { arquivos } from "./arquivos.mjs";

const REGISTROS = "po:dados";

export function banco(env = process.env) {
  if (env.PASTA_DADOS) return arquivos(env.PASTA_DADOS);
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? redis(url, token) : null;
}

function redis(url, token) {
  const db = async (...comando) => {
    const r = await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(comando),
      signal: AbortSignal.timeout(8000),
    });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error("banco: " + (j.error || r.status));
    return j.result;
  };
  return {
    contar: (chave, segundos) =>
      db(
        "EVAL",
        "local n=redis.call('INCR',KEYS[1]) if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end return n",
        1,
        "po:" + chave,
        segundos,
      ),
    esquecer: (chave) => db("DEL", "po:" + chave),
    ler: (chave) => db("GET", "po:" + chave),
    /** Grava só se a chave ainda não existir. */
    criar: async (chave, valor) => (await db("SET", "po:" + chave, valor, "NX")) === "OK",
    trocar: (chave, valor) => db("SET", "po:" + chave, valor),
    async lerRegistros() {
      const [rev, d] = await db("HMGET", REGISTROS, "rev", "d");
      return { rev: +rev || 0, d };
    },
    /** Grava só se a versão atual for `rev`. */
    async gravarRegistros(rev, d) {
      const lua = `local a=redis.call('HGET',KEYS[1],'rev') or '0'
if a~=ARGV[1] then return {0,a} end
local n=string.format('%d',tonumber(a)+1)
redis.call('HSET',KEYS[1],'rev',n,'d',ARGV[2])
return {1,n}`;
      const [ok, atual] = await db("EVAL", lua, 1, REGISTROS, String(rev), d);
      return { ok: !!ok, rev: +atual };
    },
  };
}
