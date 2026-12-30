/* Ponte da Vercel para o servidor de casa: a conta e os registros continuam só lá, e aqui nada é guardado.
   Liga com a variável CASA_URL (o endereço HTTPS do servidor de casa). */
import { COOKIE as BILHETE } from "./conta.mjs";
import { COOKIE as PAINEL } from "./convidado.mjs";
import { seguir } from "./porta.mjs";
import { COOKIE as SESSAO, irPara, lerCookie, mesmoSite } from "./sessao.mjs";
import { carimbo } from "./visitante.mjs";

const LEVAR = ["accept", "content-type", "if-none-match"];
// o fetch já entrega o corpo descompactado e inteiro; estes cabeçalhos deixam de valer
const NAO_TRAZER = [
  "connection",
  "content-encoding",
  "content-length",
  "keep-alive",
  "set-cookie",
  "transfer-encoding",
];

const FORA = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/entrar#fora"><title>Fora do ar</title><p>O servidor está fora do ar. <a href="/entrar#fora">Continuar</a></p></html>`;

export default async function ponte(request, casa = process.env.CASA_URL) {
  const { pathname, search } = new URL(request.url);
  const leitura = request.method === "GET" || request.method === "HEAD";
  // a origem é conferida aqui, contra este endereço, e só então trocada pela do servidor de casa
  if (!leitura && !mesmoSite(request)) return new Response("Recusado", { status: 403 });
  try {
    const { origin } = new URL(casa);
    const headers = new Headers(LEVAR.map((n) => [n, request.headers.get(n)]).filter(([, v]) => v));
    if (!leitura) headers.set("origin", origin);
    const meus = [SESSAO, BILHETE, PAINEL]
      .map((n) => [n, lerCookie(request.headers.get("cookie"), n)])
      .filter(([, v]) => v);
    if (meus.length) headers.set("cookie", meus.map((x) => x.join("=")).join("; "));
    const visitante = carimbo(request.method, pathname + search, request.headers.get("x-real-ip"));
    if (visitante) headers.set("x-ponte-visitante", visitante);
    const r = await fetch(origin + pathname + search, {
      method: request.method,
      headers,
      body: leitura ? undefined : await request.arrayBuffer(),
      redirect: "manual",
      signal: AbortSignal.timeout(15e3),
    });
    if (r.status === 502 || r.status === 504) throw new Error("servidor de casa: " + r.status);
    // o servidor de casa confirma a sessão, mas a tela é a publicada aqui: assim ela não fica presa à versão de lá
    if (r.status === 200 && leitura && (pathname === "/" || pathname === "/index.html")) {
      await r.body?.cancel();
      return seguir();
    }
    const resposta = new Response(r.status === 304 || r.status === 204 ? null : r.body, { status: r.status });
    r.headers.forEach((v, k) => NAO_TRAZER.includes(k) || resposta.headers.set(k, v));
    r.headers.getSetCookie().forEach((c) => resposta.headers.append("set-cookie", c));
    return resposta;
  } catch (e) {
    console.error(e.message);
    if (pathname === "/api/dados" || pathname === "/api/painel")
      return Response.json({ erro: "banco" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    // 503, e não redirecionamento: assim o service worker entrega o aplicativo guardado, com os registros deste navegador
    if (leitura && (pathname === "/" || pathname === "/index.html"))
      return new Response(FORA, {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    return irPara("/entrar#fora");
  }
}
