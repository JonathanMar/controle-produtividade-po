/* A parte da Vercel, neste computador, só para hml e testes: o mesmo middleware.ts na frente do servidor de casa, com os
   arquivos e cabeçalhos que iriam para o ar. Assim hml tem duas partes, como a produção, e elas podem ter versões
   diferentes. O que .vercelignore não libera responde 404, como lá. */
import { readFileSync } from "node:fs";
import http from "node:http";
import { extname } from "node:path";
import middleware, { config } from "../middleware.ts";

const raiz = new URL("../", import.meta.url);
const ler = (nome) => readFileSync(new URL(nome, raiz));
const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};
const inteiro = (fonte) => new RegExp("^" + fonte + "$");

/** Usa process.env.CASA_URL, como na Vercel. */
export function criarFrente() {
  const vercel = JSON.parse(ler("vercel.json"));
  const rotas = Object.fromEntries(vercel.rewrites.map((r) => [r.source, r.destination]));
  const cabecalhos = vercel.headers.map((h) => [inteiro(h.source), h.headers]);
  const passa = config.matcher.map((m) => inteiro(m.replace("/:path*", "(/.*)?")));
  const publicados = String(ler(".vercelignore"))
    .split("\n")
    .filter((l) => l.startsWith("!/"))
    .map((l) => l.slice(1).trim());
  const publicado = (c) => publicados.some((p) => c === p || c.startsWith(p + "/"));

  return http.createServer(async (req, res) => {
    try {
      const partes = [];
      for await (const p of req) partes.push(p);
      const pedido = new Request("http://" + req.headers.host + req.url, {
        method: req.method,
        headers: Object.entries({ ...req.headers, "x-real-ip": "127.0.0.1" }).filter(([, v]) => typeof v === "string"),
        body: partes.length ? Buffer.concat(partes) : undefined,
      });
      const caminho = new URL(pedido.url).pathname;
      for (const [fonte, lista] of cabecalhos)
        if (fonte.test(caminho)) lista.forEach((h) => res.setHeader(h.key, h.value));
      if (passa.some((m) => m.test(caminho))) {
        const r = await middleware(pedido);
        if (!r.headers.has("x-middleware-next")) {
          r.headers.forEach((v, k) => k !== "set-cookie" && res.setHeader(k, v));
          if (r.headers.getSetCookie().length) res.setHeader("set-cookie", r.headers.getSetCookie());
          return void res.writeHead(r.status).end(Buffer.from(await r.arrayBuffer()));
        }
      }
      const arquivo = caminho === "/" ? "/index.html" : (rotas[caminho] ?? caminho);
      if (!publicado(arquivo) || !TIPOS[extname(arquivo)]) return void res.writeHead(404).end();
      const corpo = ler("." + arquivo);
      res.setHeader("Content-Type", TIPOS[extname(arquivo)]);
      res.end(corpo);
    } catch (e) {
      if (e.code !== "ENOENT") console.error(e.message);
      if (!res.headersSent) res.writeHead(e.code === "ENOENT" ? 404 : 500);
      res.end();
    }
  });
}

if (import.meta.main) {
  const porto = +(process.env.PORTA || 8788);
  criarFrente().listen(porto, "127.0.0.1", () => console.log("frente no ar em 127.0.0.1:" + porto));
  process.on("SIGTERM", () => process.exit(0));
}
