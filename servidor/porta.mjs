/* Decide quem vê o aplicativo: com sessão válida, segue; sem ela, vai para a tela de entrada. */
import { configuracao, irPara, sessaoValida } from "./sessao.mjs";

export default function porta(request) {
  if (!sessaoValida(configuracao(), request.headers.get("cookie"))) return irPara("/entrar");
  return new Response(null, { headers: { "x-middleware-next": "1" } });
}
