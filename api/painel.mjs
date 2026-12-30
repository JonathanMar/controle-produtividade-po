/* Painel da coordenação: só leitura, só o resumo de servidor/painel.mjs. Vale a sessão dela ou a do dono. */
import { banco } from "../servidor/banco.mjs";
import { chaveDados, decifrar } from "../servidor/cofre.mjs";
import { conta } from "../servidor/conta.mjs";
import { convidado, painelValido } from "../servidor/convidado.mjs";
import { resumir } from "../servidor/painel.mjs";
import { sessaoValida } from "../servidor/sessao.mjs";

const responde = (status, corpo) => Response.json(corpo, { status, headers: { "Cache-Control": "no-store" } });

export default {
  async fetch(request) {
    try {
      const cookie = request.headers.get("cookie");
      const dono = sessaoValida(await conta(), cookie);
      if (!dono && !painelValido(await convidado(), cookie)) return responde(401, { erro: "sessao" });
      if (request.method !== "GET") return responde(405, { erro: "metodo" });
      const db = banco(),
        chave = chaveDados();
      if (!db || !chave) return responde(501, { erro: "desligado" });
      const { d } = await db.lerRegistros();
      if (!d) return responde(200, { dono, vazio: true });
      const dados = JSON.parse(await decifrar(chave, d));
      const r = resumir(dados, new URL(request.url).searchParams.get("p") || "mes");
      return r ? responde(200, { dono, ...r }) : responde(400, { erro: "periodo" });
    } catch (e) {
      console.error(e.message);
      return responde(503, { erro: "banco" });
    }
  },
};
