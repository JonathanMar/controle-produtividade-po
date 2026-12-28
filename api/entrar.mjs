import { conta, cookieBilhete } from "../servidor/conta.mjs";
import { codigoRepetido, tentar } from "../servidor/freio.mjs";
import { cookies, credencialValida, criarSessao, irPara, mesmoSite } from "../servidor/sessao.mjs";
import { conferir } from "../servidor/totp.mjs";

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
    if (c.temporaria) {
      if (!senhaOk) return irPara("/entrar#erro");
      await tentativa.acertou();
      return irPara("/primeiro-acesso", [cookieBilhete(c)]);
    }
    // a mensagem é uma só: não revela o que está errado
    const passo = c.totp ? conferir(c.totp, d.get("codigo") || "") : 0;
    if (!senhaOk || passo === null) return irPara("/entrar#erro");
    if (c.totp && (await codigoRepetido(c, passo))) return irPara("/entrar#usado");
    await tentativa.acertou();
    return irPara("/", cookies(criarSessao(c)));
  },
};
