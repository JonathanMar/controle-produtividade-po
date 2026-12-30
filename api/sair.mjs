/* Sair: apaga os cookies e encerra a sessão no servidor, para um cookie copiado não continuar valendo. */
import { conta, encerrarSessao } from "../servidor/conta.mjs";
import { convidado, COOKIE as PAINEL, cookiePainel, painelValido } from "../servidor/convidado.mjs";
import { cookies, irPara, sessaoValida } from "../servidor/sessao.mjs";

export default {
  async fetch(request) {
    try {
      const c = await conta();
      const cookie = request.headers.get("cookie");
      if (sessaoValida(c, cookie)) await encerrarSessao(cookie);
      if (painelValido(await convidado(), cookie)) await encerrarSessao(cookie, PAINEL);
    } catch (e) {
      console.error(e.message);
    }
    return irPara("/entrar", [...cookies(null), cookiePainel(null)]);
  },
};
