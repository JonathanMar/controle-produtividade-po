/* Decide quem vê o aplicativo: com sessão válida, segue; sem ela, vai para a tela de entrada. */
import { conta } from "./conta.mjs";
import { irPara, sessaoValida } from "./sessao.mjs";

export default async function porta(request) {
  try {
    if (!sessaoValida(await conta(), request.headers.get("cookie"))) return irPara("/entrar");
  } catch (e) {
    console.error(e.message);
    return irPara("/entrar#fora");
  }
  return new Response(null, { headers: { "x-middleware-next": "1" } });
}
