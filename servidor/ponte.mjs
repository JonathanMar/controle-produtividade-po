/* Ponte da Vercel para o servidor de casa: a conta e os registros continuam só lá, e aqui nada é guardado.
   Liga com a variável CASA_URL (o endereço HTTPS do servidor de casa). */
import { irPara, mesmoSite } from "./sessao.mjs";

const LEVAR = ["accept", "content-type", "cookie", "if-none-match"];
// o fetch já entrega o corpo descompactado e inteiro; estes cabeçalhos deixam de valer
const NAO_TRAZER = [
  "connection",
  "content-encoding",
  "content-length",
  "keep-alive",
  "set-cookie",
  "transfer-encoding",
];

export default async function ponte(request, casa = process.env.CASA_URL) {
  const { pathname, search } = new URL(request.url);
  const leitura = request.method === "GET" || request.method === "HEAD";
  // a origem é conferida aqui, contra este endereço, e só então trocada pela do servidor de casa
  if (!leitura && !mesmoSite(request)) return new Response("Recusado", { status: 403 });
  try {
    const { origin } = new URL(casa);
    const headers = new Headers(LEVAR.map((n) => [n, request.headers.get(n)]).filter(([, v]) => v));
    if (!leitura) headers.set("origin", origin);
    const r = await fetch(origin + pathname + search, {
      method: request.method,
      headers,
      body: leitura ? undefined : await request.arrayBuffer(),
      redirect: "manual",
      signal: AbortSignal.timeout(15e3),
    });
    if (r.status === 502 || r.status === 504) throw new Error("servidor de casa: " + r.status);
    const resposta = new Response(r.status === 304 || r.status === 204 ? null : r.body, { status: r.status });
    r.headers.forEach((v, k) => NAO_TRAZER.includes(k) || resposta.headers.set(k, v));
    r.headers.getSetCookie().forEach((c) => resposta.headers.append("set-cookie", c));
    return resposta;
  } catch (e) {
    console.error(e.message);
    if (pathname === "/api/dados")
      return Response.json({ erro: "banco" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    return irPara("/entrar#fora");
  }
}
