/* Cópia dos registros na nuvem. GET devolve a versão atual; PUT só grava se partir dela (senão 409), para um
   computador nunca apagar em silêncio o que o outro gravou. */
import { banco } from "../servidor/banco.mjs";
import { chaveDados, cifrar, decifrar } from "../servidor/cofre.mjs";
import { conta } from "../servidor/conta.mjs";
import { mesmoSite, sessaoValida } from "../servidor/sessao.mjs";

const CHAVE = "po:dados";
const MAXIMO = 4 * 1024 * 1024;
const GRAVAR = `local a=redis.call('HGET',KEYS[1],'rev') or '0'
if a~=ARGV[1] then return {0,a} end
local n=string.format('%d',tonumber(a)+1)
redis.call('HSET',KEYS[1],'rev',n,'d',ARGV[2])
return {1,n}`;
const responde = (status, corpo) => Response.json(corpo, { status, headers: { "Cache-Control": "no-store" } });
const lista = (x) => Array.isArray(x) && x.every((i) => i && typeof i === "object" && !Array.isArray(i));

export default {
  async fetch(request) {
    try {
      if (!sessaoValida(await conta(), request.headers.get("cookie"))) return responde(401, { erro: "sessao" });
    } catch (e) {
      console.error(e.message);
      return responde(503, { erro: "banco" });
    }
    const db = banco(),
      chave = chaveDados();
    if (!db || !chave) return responde(501, { erro: "desligado" });
    try {
      if (request.method === "GET") {
        const [rev, d] = await db("HMGET", CHAVE, "rev", "d");
        return responde(200, { rev: +rev || 0, dados: d ? JSON.parse(await decifrar(chave, d)) : null });
      }
      if (request.method !== "PUT") return responde(405, { erro: "metodo" });
      if (!mesmoSite(request)) return responde(403, { erro: "origem" });
      const texto = await request.text();
      if (Buffer.byteLength(texto) > MAXIMO) return responde(413, { erro: "tamanho" });
      let j;
      try {
        j = JSON.parse(texto);
      } catch {}
      if (!Number.isSafeInteger(j?.rev) || j.rev < 0 || !lista(j.dados?.diario) || !lista(j.dados?.ent))
        return responde(400, { erro: "formato" });
      const valor = await cifrar(chave, JSON.stringify(j.dados));
      const [ok, rev] = await db("EVAL", GRAVAR, 1, CHAVE, String(j.rev), valor);
      return responde(ok ? 200 : 409, { rev: +rev });
    } catch (e) {
      console.error(e.message);
      return responde(503, { erro: "banco" });
    }
  },
};
