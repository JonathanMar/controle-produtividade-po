import { conta, cookieBilhete } from "../servidor/conta.mjs";
import { tentar } from "../servidor/freio.mjs";
import { cookies, credencialValida, criarSessao, irPara, mesmoSite } from "../servidor/sessao.mjs";

export default {
  async fetch(request) {
    if (request.method !== "POST") return irPara("/entrar");
    if (!mesmoSite(request)) return new Response("Recusado", { status: 403 });
    let c;
    try {
      c = await conta();
    } catch (e) {
      console.error(e.message);
      return irPara("/entrar#fora");
    }
    if (!c) return irPara("/entrar#config");

    const tentativa = await tentar(request);
    if (tentativa.demais) return irPara("/entrar#espera");

    if (+(request.headers.get("content-length") || 0) > 4096) return irPara("/entrar#erro");
    const d = new URLSearchParams((await request.text()).slice(0, 4096));
    const senhaOk = await credencialValida(c, d.get("usuario") || "", d.get("senha") || "");
    if (!senhaOk) return irPara("/entrar#erro");
    // a contagem de tentativas só zera depois do código: a senha certa não libera mais palpites
    if (c.totp) return irPara("/codigo", [cookieBilhete(c)]);
    await tentativa.acertou();
    return c.temporaria ? irPara("/primeiro-acesso", [cookieBilhete(c)]) : irPara("/", cookies(criarSessao(c)));
  },
};
