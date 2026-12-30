/* Sair: apaga os cookies e encerra a sessão no servidor, para um cookie copiado não continuar valendo. */
import { conta, encerrarSessao } from "../servidor/conta.mjs";
import { cookies, irPara, sessaoValida } from "../servidor/sessao.mjs";

export default {
  async fetch(request) {
    try {
      const c = await conta();
      const cookie = request.headers.get("cookie");
      if (sessaoValida(c, cookie)) await encerrarSessao(c, cookie);
    } catch (e) {
      console.error(e.message);
    }
    return irPara("/entrar", cookies(null));
  },
};
