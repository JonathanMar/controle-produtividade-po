/* Cópia dos registros no servidor. GET devolve a versão atual; PUT só grava se partir dela (senão 409), para um
   computador nunca apagar em silêncio o que o outro gravou. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { banco } from "../servidor/banco.mjs";
import { chaveDados, cifrar, decifrar } from "../servidor/cofre.mjs";
import { conta } from "../servidor/conta.mjs";
import { mesmoSite, sessaoValida } from "../servidor/sessao.mjs";

const MAXIMO = 4 * 1024 * 1024;
const responde = (status, corpo) => Response.json(corpo, { status, headers: { "Cache-Control": "no-store" } });
const lista = (x) => Array.isArray(x) && x.every((i) => i && typeof i === "object" && !Array.isArray(i));

/** Situação do backup diário do servidor de casa, quando existe. */
function backup() {
  try {
    const { quando, ok } = JSON.parse(readFileSync(join(process.env.PASTA_BACKUP, "estado.json"), "utf8"));
    return { quando, ok };
  } catch {
    return undefined;
  }
}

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
        const { rev, d } = await db.lerRegistros();
        // o aplicativo pergunta de minuto em minuto: se nada mudou, não manda tudo de novo
        if (d && new URL(request.url).searchParams.get("rev") === String(rev))
          return responde(200, { rev, igual: true, backup: backup() });
        return responde(200, { rev, dados: d ? JSON.parse(await decifrar(chave, d)) : null, backup: backup() });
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
      const { ok, rev } = await db.gravarRegistros(j.rev, valor);
      return responde(ok ? 200 : 409, { rev });
    } catch (e) {
      console.error(e.message);
      return responde(503, { erro: "banco" });
    }
  },
};
