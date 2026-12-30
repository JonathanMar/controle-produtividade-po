/* Decide quem vê o aplicativo: com sessão válida, segue; sem ela, vai para a tela de entrada. */
import { conta } from "./conta.mjs";
import { convidado, painelValido } from "./convidado.mjs";
import { irPara, sessaoValida } from "./sessao.mjs";

export default async function porta(request) {
  try {
    const cookie = request.headers.get("cookie");
    if (!sessaoValida(await conta(), cookie))
      return irPara(painelValido(await convidado(), cookie) ? "/painel" : "/entrar");
  } catch (e) {
    console.error(e.message);
    return irPara("/entrar#fora");
  }
  return new Response(null, { headers: { "x-middleware-next": "1" } });
}
