/* Segunda etapa do login: só aparece depois da senha certa, e só para quem ativou a verificação em duas etapas. */
import { bilheteValido, conta, cookieSemBilhete } from "../servidor/conta.mjs";
import { codigoRepetido, palpites, tentar } from "../servidor/freio.mjs";
import { cookies, criarSessao, irPara, mesmoSite } from "../servidor/sessao.mjs";
import { aviso, tela } from "../servidor/tela.mjs";
import { conferir } from "../servidor/totp.mjs";

const formulario = `
${aviso("erro", "O código não confere. Veja se o relógio do celular está automático e tente de novo.")}
${aviso("usado", "Esse código já foi usado. Espere o próximo aparecer no aplicativo.")}
<form method="post" action="/codigo">
<label>Código do Google Authenticator
<input name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" title="Os 6 números que aparecem no aplicativo" required autofocus maxlength="7" /></label>
<button>Entrar</button>
<p><a href="/entrar">Voltar</a></p>
</form>`;

export default {
  async fetch(request) {
    try {
      const c = await conta();
      if (!c?.totp || !bilheteValido(c, request.headers.get("cookie"))) return irPara("/entrar", [cookieSemBilhete]);
      if (request.method !== "POST")
        return tela("Verificação em duas etapas", "Abra o aplicativo no celular", formulario);
      if (!mesmoSite(request)) return new Response("Recusado", { status: 403 });
      const tentativa = await tentar(request);
      const daConta = await palpites(c);
      if (tentativa.demais || daConta.demais) return irPara("/entrar#espera", [cookieSemBilhete]);
      const passo = conferir(c.totp, new URLSearchParams((await request.text()).slice(0, 4096)).get("codigo") || "");
      if (passo === null) return irPara("/codigo#erro");
      if (await codigoRepetido(c, passo)) return irPara("/codigo#usado");
      await tentativa.acertou();
      await daConta.acertou();
      return irPara("/", [...cookies(criarSessao(c)), cookieSemBilhete]);
    } catch (e) {
      console.error(e.message);
      return irPara("/entrar#fora");
    }
  },
};
