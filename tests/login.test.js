const test = require("node:test");
const assert = require("node:assert");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");

const RAIZ = path.resolve(__dirname, "..");
const VERCEL = JSON.parse(fs.readFileSync(path.join(RAIZ, "vercel.json"), "utf8"));
const SENHA = "quatro palavras bem açucaradas";
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".svg": "image/svg+xml" };

/* Imita a Vercel com as peças reais: porta (middleware), rewrites e cabeçalhos do vercel.json, funções de api/. */
async function vercelLocal() {
  const porta = (await import("../servidor/porta.mjs")).default;
  const api = {
    "/api/entrar": (await import("../api/entrar.mjs")).default,
    "/api/sair": (await import("../api/sair.mjs")).default,
  };
  const srv = http.createServer(async (req, res) => {
    const base = "http://" + req.headers.host;
    const corpo = [];
    for await (const x of req) corpo.push(x);
    const pedido = new Request(base + req.url, {
      method: req.method,
      headers: req.headers,
      body: corpo.length ? Buffer.concat(corpo) : undefined,
    });
    const envia = async (r) => {
      res.statusCode = r.status;
      r.headers.forEach((v, k) => k !== "set-cookie" && res.setHeader(k, v));
      if (r.headers.getSetCookie().length) res.setHeader("set-cookie", r.headers.getSetCookie());
      res.end(Buffer.from(await r.arrayBuffer()));
    };
    let p = new URL(pedido.url).pathname;
    if (p === "/" || p === "/index.html") {
      const r = porta(pedido);
      if (!r.headers.has("x-middleware-next")) return envia(r);
    }
    p = VERCEL.rewrites.find((r) => r.source === p)?.destination || p;
    if (api[p]) return envia(await api[p].fetch(pedido));
    const f = path.join(RAIZ, p === "/" ? "index.html" : path.normalize(p));
    if (!fs.existsSync(f)) return ((res.statusCode = 404), res.end());
    // HSTS fica de fora: o teste roda em http
    for (const h of VERCEL.headers[0].headers) if (!/^Strict/.test(h.key)) res.setHeader(h.key, h.value);
    res.setHeader("Content-Type", TIPOS[path.extname(f)] || "application/octet-stream");
    res.end(fs.readFileSync(f));
  });
  await new Promise((ok) => srv.listen(0, "localhost", ok));
  return { srv, base: "http://localhost:" + srv.address().port };
}

let V, B;
test.before(async () => {
  // usa o próprio script que gera a senha: prova que Python e Node chegam ao mesmo hash
  process.env.LOGIN_SENHA_HASH = execFileSync(
    "python3",
    ["-c", "import sys; from gerar_senha import hash_senha; print(hash_senha(sys.argv[1], bytes(range(16))))", SENHA],
    { cwd: path.join(RAIZ, "scripts"), encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } },
  );
  process.env.LOGIN_USUARIO = "po";
  process.env.SESSAO_SEGREDO = "s".repeat(64);
  V = await vercelLocal();
  B = await chromium.launch();
});
test.after(async () => (await B.close(), V.srv.close()));

const post = (corpo, extra = {}) =>
  fetch(V.base + "/api/entrar", {
    method: "POST",
    redirect: "manual",
    headers: { origin: V.base, "content-type": "application/x-www-form-urlencoded", ...extra },
    body: new URLSearchParams(corpo),
  });

test("sem login: o endereço principal leva à entrada, e a demo abre com dados fictícios", async () => {
  const ctx = await B.newContext();
  const p = await ctx.newPage();
  const erros = [];
  p.on("pageerror", (e) => erros.push(e.message));
  p.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  for (const u of ["/", "/index.html"]) {
    await p.goto(V.base + u);
    assert.equal(new URL(p.url()).pathname, "/entrar");
  }
  await p.evaluate(require("fs").readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"));
  assert.deepEqual(await p.evaluate(async () => (await axe.run()).violations.map((v) => v.id)), []);
  await p.setViewportSize({ width: 390, height: 700 });
  assert.ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390);
  await p.click("text=Ver demo sem login");
  assert.equal(new URL(p.url()).pathname, "/demo");
  assert.match(await p.locator("#m").innerText(), /demonstração: os dados são fictícios/);
  assert.ok(await p.evaluate(() => S.ent.length > 5 && S.diario.length > 5));
  assert.ok(await p.locator("#sair").isHidden());
  assert.deepEqual(erros, []);
  await ctx.close();
});

test("demo não lê nem altera os registros reais do mesmo navegador", async () => {
  const ctx = await B.newContext();
  const p = await ctx.newPage();
  await p.goto(V.base + "/entrar");
  const real = JSON.stringify({ v: 3, diario: [{ data: "2026-01-05", atividade: "REGISTRO REAL" }], ent: [] });
  await p.evaluate((r) => localStorage.setItem("po-controle-v2", r), real);
  await p.goto(V.base + "/demo");
  assert.doesNotMatch(await p.evaluate(() => JSON.stringify(S)), /REGISTRO REAL/);
  await p.evaluate(async () => {
    await snapPut("teste", "p");
    S.diario = [];
    S.ent = [];
    save();
    draw();
  });
  assert.equal(await p.evaluate(() => localStorage.getItem("po-controle-v2")), real);
  assert.deepEqual(await p.evaluate(() => Object.keys(localStorage)), ["po-controle-v2"]);
  const bancos = await p.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  assert.ok(!bancos.includes("po-snap") && !bancos.includes("po-bk"), bancos.join());
  await p.reload();
  assert.ok(await p.evaluate(() => S.ent.length > 5), "recarregar devolve os dados fictícios");
  await ctx.close();
});

test("login: senha errada avisa, senha certa abre o aplicativo e Sair encerra", async () => {
  const ctx = await B.newContext();
  const p = await ctx.newPage();
  const entra = async (senha) => {
    await p.fill("[name=usuario]", "PO");
    await p.fill("[name=senha]", senha);
    await p.click("form button");
  };
  await p.goto(V.base + "/");
  await entra("errada");
  await p.waitForURL(/entrar#erro/);
  assert.ok(await p.locator("#erro").isVisible());
  await entra(SENHA);
  await p.waitForSelector("#nav button");
  assert.equal(new URL(p.url()).pathname, "/");
  assert.equal(await p.evaluate(() => DEMO), false);
  const c = (await ctx.cookies()).find((x) => x.name === "__Host-sessao");
  assert.ok(c.httpOnly && c.secure && c.sameSite === "Lax");
  await p.click("#sair");
  await p.waitForURL(/entrar/);
  await p.goto(V.base + "/");
  assert.equal(new URL(p.url()).pathname, "/entrar");
  await ctx.close();
});

test("sessão: cookie forjado, vencido ou de antes da troca de senha não entra", async () => {
  const s = await import("../servidor/sessao.mjs");
  const c = s.configuracao();
  const ck = (t) => `x=1; ${s.COOKIE}=${t}`;
  const bom = s.criarSessao(c);
  assert.equal(s.sessaoValida(c, ck(bom)), true);
  assert.equal(s.sessaoValida(c, ck(bom.replace(/^\d/, "9"))), false);
  assert.equal(s.sessaoValida(c, ck(s.criarSessao(c, Date.now() - 31 * 864e5))), false);
  assert.equal(s.sessaoValida({ ...c, hash: "0".repeat(128) }, ck(bom)), false);
  for (const ruim of ["", "a.b", "9999999999999.", undefined]) assert.equal(s.sessaoValida(c, ck(ruim)), false);
  assert.equal(s.sessaoValida(null, ck(bom)), false);
});

test("entrada: recusa outro site, freia tentativas e fica fechada sem configuração", async () => {
  assert.equal((await post({ usuario: "po", senha: SENHA }, { origin: "https://outro.test" })).status, 403);
  const ip = { "x-real-ip": "203.0.113.7" };
  for (let i = 0; i < 5; i++)
    assert.match((await post({ usuario: "po", senha: "x" + i }, ip)).headers.get("location"), /#erro/);
  const r = await post({ usuario: "po", senha: SENHA }, ip);
  assert.match(r.headers.get("location"), /#espera/);
  assert.equal(r.headers.get("set-cookie"), null);
  const seg = process.env.SESSAO_SEGREDO;
  delete process.env.SESSAO_SEGREDO;
  try {
    const f = await post({ usuario: "po", senha: SENHA });
    assert.match(f.headers.get("location"), /#config/);
    assert.equal((await fetch(V.base + "/", { redirect: "manual" })).status, 303);
  } finally {
    process.env.SESSAO_SEGREDO = seg;
  }
});
