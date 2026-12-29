/* Primeiro acesso: com a senha temporária conferida, a pessoa cria a senha definitiva. */
import { bilheteValido, conta, cookieSemBilhete, definirConta } from "../servidor/conta.mjs";
import { cookies, credencialValida, criarSessao, irPara, mesmoSite } from "../servidor/sessao.mjs";
import { aviso, camposSenhaNova, esc, MINIMO, senhaNova, tela } from "../servidor/tela.mjs";

const formulario = (c) => `
${aviso("senha", `A senha nova precisa ter ao menos ${MINIMO} caracteres, ser igual nos dois campos e diferente da temporária.`)}
<form method="post" action="/primeiro-acesso">
<input name="usuario" autocomplete="username" value="${esc(c.usuario)}" readonly hidden />
${camposSenhaNova("senha")}
<button>Salvar e entrar</button>
</form>`;

export default {
  async fetch(request) {
    try {
      const c = await conta();
      if (!c?.temporaria || !bilheteValido(c, request.headers.get("cookie")))
        return irPara("/entrar", [cookieSemBilhete]);
      if (request.method !== "POST") return tela("Primeiro acesso", "Crie a sua senha", formulario(c));
      if (!mesmoSite(request)) return new Response("Recusado", { status: 403 });
      const d = new URLSearchParams((await request.text()).slice(0, 4096));
      const senha = senhaNova(d, "senha");
      if (!senha || (await credencialValida(c, c.usuario, senha))) return irPara("/primeiro-acesso#senha");
      const nova = await definirConta(c, senha);
      if (!nova) return irPara("/entrar", [cookieSemBilhete]);
      return irPara("/", [...cookies(criarSessao(nova)), cookieSemBilhete]);
    } catch (e) {
      console.error(e.message);
      return irPara("/entrar#fora");
    }
  },
};
