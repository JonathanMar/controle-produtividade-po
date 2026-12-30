/* Servidor de casa: o mesmo login e a mesma sincronização da Vercel, com os dados em arquivos deste computador.
   Escuta só em 127.0.0.1; quem publica com HTTPS é o Tailscale Funnel. As rotas e os cabeçalhos vêm do vercel.json. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import http from "node:http";
import { promisify } from "node:util";
import { gzip, gzipSync } from "node:zlib";
import codigo from "../api/codigo.mjs";
import conta from "../api/conta.mjs";
import dados from "../api/dados.mjs";
import entrar from "../api/entrar.mjs";
import painel from "../api/painel.mjs";
import primeiroAcesso from "../api/primeiro-acesso.mjs";
import sair from "../api/sair.mjs";
import { conta as contaEmVigor } from "../servidor/conta.mjs";
import porta from "../servidor/porta.mjs";
import { sessaoValida } from "../servidor/sessao.mjs";
import { lerCarimbo, rede } from "../servidor/visitante.mjs";

const comprimir = promisify(gzip);
const raiz = new URL("../", import.meta.url);
const API = {
  "/api/codigo": codigo,
  "/api/conta": conta,
  "/api/dados": dados,
  "/api/entrar": entrar,
  "/api/painel": painel,
  "/api/primeiro-acesso": primeiroAcesso,
  "/api/sair": sair,
};
// lista fechada: nada além disto é servido
const TIPOS = {
  "index.html": "text/html; charset=utf-8",
  "entrar.html": "text/html; charset=utf-8",
  "painel.html": "text/html; charset=utf-8",
  "painel.js": "text/javascript; charset=utf-8",
  "sw.js": "text/javascript; charset=utf-8",
  "manifest.webmanifest": "application/manifest+json",
  "icons/icon.svg": "image/svg+xml",
  "icons/icon-maskable.svg": "image/svg+xml",
  "icons/icon-192.png": "image/png",
  "icons/icon-512.png": "image/png",
  "icons/icon-maskable-512.png": "image/png",
};
const MAXIMO = 4 * 1024 * 1024 + 4096;
const MAXIMO_SEM_LOGIN = 8 * 1024;

const logado = async (req) => {
  try {
    return sessaoValida(await contaEmVigor(), req.headers.cookie);
  } catch {
    return false; // banco fora: a própria rota responde o erro
  }
};

export function criarServidor({ extra } = {}) {
  const vercel = JSON.parse(readFileSync(new URL("vercel.json", raiz), "utf8"));
  const cabecalhos = vercel.headers[0].headers.map((h) => [h.key, h.value]);
  const rotas = Object.fromEntries(vercel.rewrites.map((r) => [r.source, r.destination]));
  const arquivos = Object.fromEntries(
    Object.entries(TIPOS).map(([nome, tipo]) => {
      const corpo = readFileSync(new URL(nome, raiz));
      const etag = `"${createHash("sha256").update(corpo).digest("base64url").slice(0, 27)}"`;
      return ["/" + nome, { corpo, gz: tipo === "image/png" ? null : gzipSync(corpo), tipo, etag }];
    }),
  );
  arquivos["/"] = arquivos["/index.html"];

  async function responder(req, res) {
    cabecalhos.forEach(([k, v]) => res.setHeader(k, v));
    // corpo grande só para quem já entrou: sem login, ninguém ocupa a memória do computador
    const grava = req.method === "PUT" && req.url === "/api/dados";
    const maximo = grava && (await logado(req)) ? MAXIMO : MAXIMO_SEM_LOGIN;
    const partes = [];
    let tamanho = 0;
    for await (const p of req) {
      tamanho += p.length;
      if (tamanho > maximo) {
        res.writeHead(grava && maximo !== MAXIMO ? 401 : 413, { Connection: "close" }).end();
        return;
      }
      partes.push(p);
    }
    // o Funnel acrescenta o endereço de quem chama no fim de X-Forwarded-For; o que o visitante mandar não vale
    // quando quem liga é a ponte da Vercel, vale o endereço que ela assina
    const { "x-real-ip": _, "x-forwarded-host": __, "x-ponte-visitante": carimbo, ...h } = req.headers;
    const vizinho = (req.headers["x-forwarded-for"] || "").split(",").pop().trim() || req.socket.remoteAddress;
    h["x-real-ip"] = rede(lerCarimbo(carimbo, req.method, req.url) || vizinho);
    const pedido = new Request("http://" + (req.headers.host || "localhost") + req.url, {
      method: req.method,
      headers: Object.entries(h).filter(([, v]) => typeof v === "string"),
      body: partes.length ? Buffer.concat(partes) : undefined,
    });
    const envia = async (r) => {
      r.headers.forEach((v, k) => k !== "set-cookie" && res.setHeader(k, v));
      if (r.headers.getSetCookie().length) res.setHeader("set-cookie", r.headers.getSetCookie());
      let corpo = Buffer.from(await r.arrayBuffer());
      if (corpo.length > 2048 && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
        corpo = await comprimir(corpo);
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
      }
      res.writeHead(r.status).end(corpo);
    };
    const caminho = new URL(pedido.url).pathname;
    const especial = extra && (await extra(caminho));
    if (especial) return envia(especial);
    if (caminho === "/" || caminho === "/index.html") {
      const r = await porta(pedido);
      if (!r.headers.has("x-middleware-next")) return envia(r);
    }
    const destino = Object.hasOwn(rotas, caminho) ? rotas[caminho] : caminho;
    if (Object.hasOwn(API, destino)) return envia(await API[destino].fetch(pedido));
    if (!Object.hasOwn(arquivos, destino)) return void res.writeHead(404).end();
    if (req.method !== "GET" && req.method !== "HEAD") return void res.writeHead(405).end();
    const a = arquivos[destino];
    res.setHeader("ETag", a.etag);
    res.setHeader(
      "Cache-Control",
      ["/demo", "/entrar", "/painel"].includes(caminho) ? "no-cache" : "private, no-cache",
    );
    res.setHeader("Vary", "Accept-Encoding");
    if (req.headers["if-none-match"] === a.etag) return void res.writeHead(304).end();
    res.setHeader("Content-Type", a.tipo);
    const gz = a.gz && /\bgzip\b/.test(req.headers["accept-encoding"] || "");
    if (gz) res.setHeader("Content-Encoding", "gzip");
    res.end(gz ? a.gz : a.corpo);
  }

  const srv = http.createServer(
    { requestTimeout: 30e3, headersTimeout: 10e3, connectionsCheckingInterval: 5e3 },
    (req, res) =>
      responder(req, res).catch((e) => {
        console.error(e.message);
        if (!res.headersSent) res.writeHead(400);
        res.end();
      }),
  );
  srv.maxConnections = 400;
  return srv;
}

if (import.meta.main) {
  const porto = +(process.env.PORTA || 8787);
  criarServidor().listen(porto, "127.0.0.1", () => console.log("no ar em 127.0.0.1:" + porto));
  process.on("SIGTERM", () => process.exit(0));
}
