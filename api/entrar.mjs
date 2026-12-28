import { configuracao, cookies, credencialValida, criarSessao, irPara } from "../servidor/sessao.mjs";

/* Freio de tentativas por endereço. Vale por instância da função (não há banco): atrasa um ataque simples, e a defesa
   principal é a senha longa exigida em scripts/gerar_senha.py. */
const LIMITE = 5;
const JANELA = 15 * 60e3;
const falhas = new Map();

export default {
  async fetch(request) {
    if (request.method !== "POST") return irPara("/entrar");
    // o formulário só vale se veio deste próprio site
    if (request.headers.get("origin") !== new URL(request.url).origin) return new Response("Recusado", { status: 403 });
    const c = configuracao();
    if (!c) return irPara("/entrar#config");

    const ip = request.headers.get("x-real-ip") || "?";
    const agora = Date.now();
    for (const [k, v] of falhas) if (v.ate < agora) falhas.delete(k);
    const f = falhas.get(ip) || { n: 0, ate: agora + JANELA };
    if (f.n >= LIMITE) return irPara("/entrar#espera");
    // conta antes de conferir, para pedidos simultâneos não passarem juntos
    f.n++;
    falhas.set(ip, f);

    if (+(request.headers.get("content-length") || 0) > 4096) return irPara("/entrar#erro");
    const d = new URLSearchParams((await request.text()).slice(0, 4096));
    if (!(await credencialValida(c, d.get("usuario") || "", d.get("senha") || ""))) return irPara("/entrar#erro");
    falhas.delete(ip);
    return irPara("/", cookies(criarSessao(c)));
  },
};
