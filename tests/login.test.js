const test = require("node:test");
const assert = require("node:assert");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");
const jsQR = require("jsqr");
const { PNG } = require("pngjs");

const RAIZ = path.resolve(__dirname, "..");
const SENHA = "quatro palavras bem açucaradas";

function lerQr(png) {
  const { data, width, height } = PNG.sync.read(png);
  return jsQR(new Uint8ClampedArray(data), width, height)?.data;
}

/* O servidor de casa, de verdade: usa a mesma porta, as mesmas funções e as rotas do vercel.json. */
async function servidorLocal() {
  const { criarServidor } = await import("../casa/servidor.mjs");
  const s = await import("../servidor/sessao.mjs");
  // atalho só destes testes: entra sem gastar um código do autenticador
  const extra = (p) => p === "/teste-entrar" && s.irPara("/", s.cookies(s.criarSessao(s.configuracao())));
  const srv = criarServidor({ extra });
  await new Promise((ok) => srv.listen(0, "localhost", ok));
  return { srv, base: "http://localhost:" + srv.address().port };
}

/* Redis de mentira: só os comandos que o servidor usa. */
const redis = { h: {}, n: {}, s: {} };
async function redisLocal() {
  const cmd = {
    HMGET: ([k, ...f]) => f.map((x) => redis.h[k]?.[x] ?? null),
    GET: ([k]) => redis.s[k] ?? null,
    SET: ([k, v, nx]) => (nx === "NX" && k in redis.s ? null : ((redis.s[k] = v), "OK")),
    DEL: ([k]) => (delete redis.n[k], 1),
    EVAL: ([lua, , k, a, b]) => {
      if (lua.includes("INCR")) return (redis.n[k] = (redis.n[k] || 0) + 1);
      const rev = redis.h[k]?.rev || "0";
      if (rev !== a) return [0, rev];
      redis.h[k] = { rev: String(+rev + 1), d: b };
      return [1, redis.h[k].rev];
    },
  };
  const srv = http.createServer(async (req, res) => {
    const c = [];
    for await (const x of req) c.push(x);
    const [nome, ...arg] = JSON.parse(Buffer.concat(c));
    res.end(JSON.stringify({ result: cmd[nome](arg) }));
  });
  await new Promise((ok) => srv.listen(0, "localhost", ok));
  return { srv, url: "http://localhost:" + srv.address().port };
}

const TOTP = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // segredo de exemplo da RFC 6238
let V, B, R, codigoDe;
test.before(async () => {
  // usa o próprio script que gera a senha: prova que Python e Node chegam ao mesmo hash
  process.env.LOGIN_SENHA_HASH = execFileSync(
    "python3",
    ["-c", "import sys; from gerar_senha import hash_senha; print(hash_senha(sys.argv[1], bytes(range(16))))", SENHA],
    { cwd: path.join(RAIZ, "scripts"), encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } },
  );
  process.env.LOGIN_USUARIO = "po";
  process.env.SESSAO_SEGREDO = "s".repeat(64);
  process.env.LOGIN_TOTP_SEGREDO = TOTP;
  process.env.CHAVE_DADOS = "ab".repeat(32);
  R = await redisLocal();
  process.env.KV_REST_API_URL = R.url;
  process.env.KV_REST_API_TOKEN = "teste";
  const t = await import("../servidor/totp.mjs");
  codigoDe = (d = 0) => t.codigo(TOTP, t.passoDe() + d);
  V = await servidorLocal();
  B = await chromium.launch();
});
test.after(async () => (await B.close(), V.srv.close(), R.srv.close()));

const post = (corpo, extra = {}) =>
  fetch(V.base + "/api/entrar", {
    method: "POST",
    redirect: "manual",
    headers: { origin: V.base, "content-type": "application/x-www-form-urlencoded", ...extra },
    body: new URLSearchParams(corpo),
  });

/** Login completo sem navegador: senha e, se o servidor pedir, o código. Devolve para onde a pessoa vai. */
async function loga({ codigo, ...corpo }, extra) {
  const r = await post(corpo, extra);
  if (r.headers.get("location") !== "/codigo" || !codigo) return r.headers.get("location");
  const cookie = r.headers
    .getSetCookie()
    .find((c) => c.startsWith("__Host-bilhete"))
    .split(";")[0];
  const r2 = await fetch(V.base + "/codigo", {
    method: "POST",
    redirect: "manual",
    headers: { origin: V.base, cookie, ...extra },
    body: new URLSearchParams({ codigo }),
  });
  return r2.headers.get("location");
}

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
  assert.equal(await p.locator("[name=codigo]").count(), 0, "o login não mostra o campo do código");
  await entra(SENHA);
  await p.waitForURL(/codigo$/);
  await p.evaluate(fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"));
  assert.deepEqual(await p.evaluate(async () => (await axe.run()).violations.map((v) => v.id)), []);
  await p.fill("[name=codigo]", codigoDe());
  await p.click("form button");
  await p.waitForSelector("#nav button");
  assert.equal(new URL(p.url()).pathname, "/");
  assert.equal(await p.evaluate(() => DEMO), false);
  const c = (await ctx.cookies()).find((x) => x.name === "__Host-sessao");
  assert.ok(c.httpOnly && c.secure && c.sameSite === "Lax");
  await p.waitForFunction(() => NV.st === "ok");
  await p.click("#sair");
  await p.click("text=Só sair");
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
  assert.equal(s.sessaoValida({ ...c, totp: "A".repeat(32) }, ck(bom)), false);
  for (const ruim of ["", "a.b", "9999999999999.", undefined]) assert.equal(s.sessaoValida(c, ck(ruim)), false);
  assert.equal(s.sessaoValida(null, ck(bom)), false);
});

test("entrada: recusa outro site, freia tentativas e fica fechada sem configuração", async () => {
  assert.equal((await post({ usuario: "po", senha: SENHA }, { origin: "https://outro.test" })).status, 403);
  const ip = { "x-forwarded-for": "203.0.113.7" };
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

test("autenticador: vetores da RFC 6238, igual ao script, e código não vale duas vezes nem sem a senha", async () => {
  const t = await import("../servidor/totp.mjs");
  for (const [s, c] of [
    [59, "287082"],
    [1111111109, "081804"],
    [20000000000, "353130"],
  ]) {
    assert.equal(t.codigo(TOTP, Math.floor(s / 30)), c);
    const py = execFileSync(
      "python3",
      [
        "-B",
        "-c",
        "import sys; from gerar_senha import codigo; print(codigo(sys.argv[1], int(sys.argv[2])//30))",
        TOTP,
        s,
      ],
      { cwd: path.join(RAIZ, "scripts"), encoding: "utf8" },
    );
    assert.equal(py.trim(), c);
  }
  assert.equal(t.conferir(TOTP, "287082", 59e3 + 90e3), null, "código antigo");
  const ip = { "x-forwarded-for": "203.0.113.9" };
  const tenta = (d) => loga(d, ip);
  // +1: passo ainda não usado pelos outros testes
  const codigo = codigoDe(1);
  assert.equal(await tenta({ usuario: "po", senha: SENHA }), "/codigo");
  assert.match(await tenta({ usuario: "po", senha: "errada", codigo }), /#erro/);
  assert.equal(await tenta({ usuario: "po", senha: SENHA, codigo }), "/");
  assert.match(await tenta({ usuario: "po", senha: SENHA, codigo }), /#usado/);

  // só com a senha: o bilhete não é sessão, sem ele não há tela de código, e os palpites acabam
  const outro = { "x-forwarded-for": "203.0.113.10" };
  const r = await post({ usuario: "po", senha: SENHA }, outro);
  const cookie = r.headers.getSetCookie()[0].split(";")[0];
  const vai = async (u, h, op) =>
    (await fetch(V.base + u, { redirect: "manual", headers: h, ...op })).headers.get("location");
  assert.equal(await vai("/", { cookie }), "/entrar");
  assert.equal(await vai("/primeiro-acesso", { cookie }), "/entrar");
  assert.equal(await vai("/codigo", {}), "/entrar");
  const palpite = () =>
    vai(
      "/codigo",
      { cookie, origin: V.base, ...outro },
      { method: "POST", body: new URLSearchParams({ codigo: "12345" }) },
    );
  for (let i = 0; i < 4; i++) assert.equal(await palpite(), "/codigo#erro");
  assert.equal(await palpite(), "/entrar#espera");
  assert.match((await post({ usuario: "po", senha: SENHA }, outro)).headers.get("location"), /#espera/);
});

test("nuvem: sincroniza entre computadores, cifra no banco, trata conflito e limpa ao sair", async () => {
  redis.h = {};
  const computador = async () => {
    const ctx = await B.newContext();
    const p = await ctx.newPage();
    await p.goto(V.base + "/teste-entrar");
    await p.waitForFunction(() => NV.st === "ok");
    return p;
  };
  const muda = (p, titulo) =>
    p.evaluate((t) => {
      delete S.demo;
      S.diario = [];
      S.ent = [{ uid: "x1", id: "77", tipo: "HU", status: "A fazer", titulo: t }];
      norm();
      save();
      draw();
    }, titulo);
  const titulo = (p) => p.evaluate(() => S.ent[0]?.titulo);
  const ok = (p) => p.waitForFunction(() => NV.st === "ok" && !NV.sujo, null, { timeout: 10000 });

  const a = await computador();
  assert.equal(redis.h["po:dados"], undefined, "dados de exemplo não sobem");
  await muda(a, "TITULO SIGILOSO");
  await ok(a);
  assert.doesNotMatch(Buffer.from(redis.h["po:dados"].d, "base64").toString("latin1"), /SIGILOSO/);

  const b = await computador();
  assert.equal(await titulo(b), "TITULO SIGILOSO");

  // B grava; A, sem saber, também muda: A precisa escolher
  await muda(b, "de B");
  await ok(b);
  await muda(a, "de A");
  await a.click("text=Ficar com a deste navegador");
  await ok(a);
  assert.ok(await a.evaluate(() => sdb("readonly", (x) => x.getAll()).then((L) => L.some((x) => /de B/.test(x.json)))));
  // B está limpo: recebe sem perguntar
  await b.reload();
  await ok(b);
  assert.equal(await titulo(b), "de A");

  // aberto já sem contato com a nuvem: o que muda ali também fica pendente e é enviado depois
  await b.route("**/api/dados", (r) => r.abort());
  await b.reload();
  await b.waitForFunction(() => NV.st === "off");
  await muda(b, "aberto sem rede");
  await b.reload();
  await b.waitForFunction(() => NV.st === "off" && NV.sujo);
  await b.unroute("**/api/dados");
  await b.evaluate(() => nvSync());
  await ok(b);
  assert.equal(redis.h["po:dados"].rev, "4");

  // sem rede: salva aqui e envia depois
  await b.context().setOffline(true);
  await muda(b, "sem rede");
  await b.waitForFunction(() => NV.st === "off");
  await b.context().setOffline(false);
  await b.evaluate(() => nvSync());
  await ok(b);

  await b.click("#sair");
  await b.click("text=Apagar daqui e sair");
  await b.waitForURL(/entrar/);
  assert.ok(!(await b.evaluate(() => JSON.stringify(localStorage))).includes("sem rede"));
  await a.context().close();
  await b.context().close();
});

test("api/dados: exige sessão, mesma origem, formato válido e versão atual", async () => {
  const s = await import("../servidor/sessao.mjs");
  const cookie = `${s.COOKIE}=${s.criarSessao(s.configuracao())}`;
  const dados = { diario: [], ent: [] };
  const put = (corpo, h = {}) =>
    fetch(V.base + "/api/dados", {
      method: "PUT",
      headers: { cookie, origin: V.base, ...h },
      body: JSON.stringify(corpo),
    });
  redis.h = {};
  assert.equal((await fetch(V.base + "/api/dados")).status, 401);
  assert.equal((await put({ rev: 0, dados }, { cookie: "" })).status, 401);
  assert.equal((await put({ rev: 0, dados }, { origin: "https://outro.test" })).status, 403);
  for (const ruim of [null, {}, { rev: 0 }, { rev: "0", dados }, { rev: 0, dados: { diario: [1], ent: [] } }])
    assert.equal((await put(ruim)).status, 400);
  assert.equal((await put({ rev: 0, dados })).status, 200);
  assert.equal((await put({ rev: 0, dados })).status, 409);
  redis.h["po:dados"].d = "A" + redis.h["po:dados"].d.slice(1).replace(/^./, (c) => (c === "B" ? "C" : "B"));
  assert.equal((await fetch(V.base + "/api/dados", { headers: { cookie } })).status, 503, "conteúdo adulterado");
  const k = process.env.CHAVE_DADOS;
  delete process.env.CHAVE_DADOS;
  try {
    assert.equal((await fetch(V.base + "/api/dados", { headers: { cookie } })).status, 501);
  } finally {
    process.env.CHAVE_DADOS = k;
  }
});

test("primeiro acesso só pede a senha nova; as duas etapas se ligam e desligam na conta", async () => {
  const t = await import("../servidor/totp.mjs");
  const nova = "minha senha definitiva";
  delete process.env.LOGIN_TOTP_SEGREDO;
  redis.s = {};
  redis.n = {};
  const ctx = await B.newContext({ viewport: { width: 390, height: 800 } });
  try {
    const p = await ctx.newPage();
    await p.goto(V.base + "/primeiro-acesso");
    assert.equal(new URL(p.url()).pathname, "/entrar", "sem a senha temporária não abre");
    const temporaria = async () => {
      await p.fill("[name=usuario]", "po");
      await p.fill("[name=senha]", SENHA);
      await p.click("button");
    };
    await temporaria();
    assert.equal(new URL(p.url()).pathname, "/primeiro-acesso");
    await p.evaluate(fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"));
    assert.deepEqual(await p.evaluate(async () => (await axe.run()).violations.map((v) => v.id)), []);
    assert.ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390);
    const bilhete = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
    // o bilhete não vale como sessão
    for (const u of ["/", "/api/dados"])
      assert.notEqual((await fetch(V.base + u, { headers: { cookie: bilhete }, redirect: "manual" })).status, 200);

    assert.equal(await p.locator(".qr").count(), 0);
    const salva = async (senha, repete) => {
      await p.fill("[name=senha]", senha);
      await p.fill("[name=repete]", repete);
      await p.click("button");
    };
    await salva(SENHA, SENHA);
    assert.match(p.url(), /#senha$/, "não aceita repetir a temporária");
    await salva(nova, nova + "x");
    assert.match(p.url(), /#senha$/);
    assert.deepEqual(redis.s, {}, "nada gravado antes de conferir");
    await salva(nova, nova);
    assert.equal(new URL(p.url()).pathname, "/");
    assert.ok(await p.locator("#sair").isVisible());

    const vai = (d) => loga(d, { "x-forwarded-for": "203.0.113.20" });
    assert.match(await vai({ usuario: "po", senha: SENHA }), /#erro/, "temporária morta");
    assert.equal(await vai({ usuario: "po", senha: nova }), "/", "sem duas etapas, basta a senha");
    const cookiesDe = async () => (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
    const antiga = await cookiesDe();

    // ativa pela tela de Configuração
    assert.equal((await fetch(V.base + "/conta", { redirect: "manual" })).headers.get("location"), "/entrar");
    await p.evaluate(() => {
      tab = "cfg";
      draw();
    });
    await p.click('a[href="/conta"]');
    assert.equal(new URL(p.url()).pathname, "/conta");
    await p.evaluate(fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"));
    assert.deepEqual(await p.evaluate(async () => (await axe.run()).violations.map((v) => v.id)), []);
    assert.ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390);
    const lido = lerQr(await p.locator(".qr").screenshot()); // leitor independente
    await p.click("summary");
    const chave = (await p.locator(".chave").innerText()).replace(/\s/g, "");
    assert.match(chave, /^[A-Z2-7]{32}$/);
    assert.equal(
      lido,
      `otpauth://totp/Controle%20de%20Produtividade:po?secret=${chave}&issuer=Controle%20de%20Produtividade`,
    );
    const etapas = p.locator("form").first();
    const confirma = async (senha, codigo) => {
      await etapas.locator("[name=senha]").fill(senha);
      await p.fill("[name=codigo]", codigo);
      await etapas.locator("button").click();
    };
    await confirma("senha errada aqui", t.codigo(chave, t.passoDe()));
    assert.match(p.url(), /#erro$/);
    await confirma(nova, t.codigo(chave, t.passoDe() + 50));
    assert.match(p.url(), /#erro$/);
    assert.equal(await vai({ usuario: "po", senha: nova }), "/", "nada ligado antes de conferir");
    // se o código virar daqui até desativar, o "anterior" seria este mesmo, já usado: perto da virada, espera ela passar
    const falta = 30e3 - (Date.now() % 30e3);
    if (falta < 10e3) await new Promise((ok) => setTimeout(ok, falta + 50));
    await confirma(nova, t.codigo(chave, t.passoDe()));
    assert.match(await etapas.innerText(), /duas etapas: ativada/);
    assert.doesNotMatch(JSON.stringify(redis.s), new RegExp(chave));
    assert.equal(await vai({ usuario: "po", senha: nova }), "/codigo", "agora exige código");
    assert.equal(await vai({ usuario: "po", senha: nova, codigo: t.codigo(chave, t.passoDe() + 1) }), "/");
    const outra = await fetch(V.base + "/", { headers: { cookie: antiga }, redirect: "manual" });
    assert.equal(outra.headers.get("location"), "/entrar", "as outras sessões caem");

    // de outro site não muda nada; pela tela desativa
    const forjado = { method: "POST", redirect: "manual", body: "acao=desativar" };
    const deFora = { cookie: await cookiesDe(), origin: "https://outro.test" };
    assert.equal((await fetch(V.base + "/conta", { ...forjado, headers: deFora })).status, 403);
    await confirma(nova, t.codigo(chave, t.passoDe() - 1));
    assert.match(await etapas.innerText(), /duas etapas: desativada/);
    assert.equal(await vai({ usuario: "po", senha: nova }), "/");
    const velho = await fetch(V.base + "/primeiro-acesso", { headers: { cookie: bilhete }, redirect: "manual" });
    assert.match(velho.headers.get("location"), /entrar/, "bilhete não serve de novo");

    // banco fora do ar: ninguém entra
    const url = process.env.KV_REST_API_URL;
    process.env.KV_REST_API_URL = "http://localhost:1";
    try {
      const cookie = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
      const r = await fetch(V.base + "/", { headers: { cookie }, redirect: "manual" });
      assert.match(r.headers.get("location"), /#fora/);
      assert.match(await vai({ usuario: "po", senha: SENHA }), /#fora/);
    } finally {
      process.env.KV_REST_API_URL = url;
    }
  } finally {
    process.env.LOGIN_TOTP_SEGREDO = TOTP;
    await ctx.close();
  }
});

test("QR code: todos os tamanhos aceitos são lidos por um leitor independente", async () => {
  const { qr } = await import("../servidor/qr.mjs");
  for (let n = 1; n <= 271; n += 3) {
    const texto = Array.from({ length: n }, (_, i) => String.fromCharCode(33 + ((i * 37 + n) % 90))).join("");
    const m = qr(texto);
    const t = (m.length + 8) * 4;
    const px = new Uint8ClampedArray(t * t * 4).fill(255);
    for (let y = 0; y < t; y++)
      for (let x = 0; x < t; x++) if (m[(y >> 2) - 4]?.[(x >> 2) - 4]) px.fill(0, (y * t + x) * 4, (y * t + x) * 4 + 3);
    assert.equal(jsQR(px, t, t)?.data, texto, n + " caracteres");
  }
  assert.throws(() => qr("x".repeat(272)));
});

test("ponte da Vercel: entra com a conta de casa, grava em casa e recusa outro site", async () => {
  const { default: ponte } = await import("../servidor/ponte.mjs");
  // sal próprio: os códigos que os outros testes já usaram não contam aqui
  const h = await (await import("../servidor/sessao.mjs")).gerarHash(SENHA);
  process.env.LOGIN_SENHA_HASH = `${h.sal}:${h.hash}`;
  process.env.LOGIN_TOTP_SEGREDO = TOTP;
  redis.s = {};
  redis.n = {};
  redis.h = {};
  let casa = V.base;
  const srv = http.createServer(async (req, res) => {
    const c = [];
    for await (const x of req) c.push(x);
    if (req.url === "/entrar")
      return res.setHeader("content-type", "text/html").end(fs.readFileSync(path.join(RAIZ, "entrar.html")));
    const url = "http://" + req.headers.host + req.url;
    const corpo = c.length ? Buffer.concat(c) : undefined;
    const r = await ponte(new Request(url, { method: req.method, headers: req.headers, body: corpo }), casa);
    // como a Vercel: "siga" entrega o arquivo publicado
    if (r.headers.get("x-middleware-next")) {
      res.setHeader("x-publicado", "1").setHeader("content-type", "text/html");
      return res.end(fs.readFileSync(path.join(RAIZ, "index.html")));
    }
    r.headers.forEach((v, k) => k !== "set-cookie" && res.setHeader(k, v));
    if (r.headers.getSetCookie().length) res.setHeader("set-cookie", r.headers.getSetCookie());
    res.writeHead(r.status).end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((ok) => srv.listen(0, "localhost", ok));
  const base = "http://localhost:" + srv.address().port;
  const ctx = await B.newContext();
  try {
    const p = await ctx.newPage();
    await p.goto(base);
    assert.equal(p.url(), base + "/entrar");
    await p.fill("[name=usuario]", "po");
    await p.fill("[name=senha]", SENHA);
    await p.click("form button");
    await p.waitForURL(base + "/codigo");
    await p.fill("[name=codigo]", codigoDe());
    await p.click("form button");
    await p.waitForSelector("#nav button");
    assert.equal(p.url(), base + "/");
    const grava = () =>
      p.evaluate(async () => {
        const { rev } = await (await fetch("/api/dados")).json();
        const dados = { diario: [{ id: "ponte" }], ent: [] };
        const r = await fetch("/api/dados", { method: "PUT", body: JSON.stringify({ rev, dados }) });
        return [r.status, (await (await fetch("/api/dados")).json()).dados?.diario[0]?.id];
      });
    assert.deepEqual(await grava(), [200, "ponte"]);

    const cookie = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
    const pede = (u, op) => fetch(base + u, { redirect: "manual", ...op });
    const put = { method: "PUT", body: "{}", headers: { cookie, origin: "https://outro.test" } };
    assert.equal((await pede("/api/dados", put)).status, 403);
    const comSessao = await pede("/", { headers: { cookie } });
    assert.equal(comSessao.headers.get("x-publicado"), "1", "a tela é a publicada, não a do servidor de casa");
    const semSessao = await pede("/");
    assert.equal(semSessao.headers.get("x-publicado"), null);
    assert.equal(semSessao.headers.get("location"), "/entrar");
    assert.equal((await pede("/api/dados")).status, 401);

    casa = "http://localhost:1"; // computador de casa desligado
    // 503 com a saída para o login: é o sinal para o service worker abrir o aplicativo guardado
    const fora = await pede("/", { headers: { cookie } });
    assert.equal(fora.status, 503);
    assert.match(await fora.text(), /url=\/entrar#fora/);
    assert.equal((await pede("/conta", { headers: { cookie } })).headers.get("location"), "/entrar#fora");
    assert.equal((await pede("/api/dados", { headers: { cookie } })).status, 503);
  } finally {
    await ctx.close();
    srv.closeAllConnections();
    srv.close();
  }
});

test("sair encerra a sessão no servidor: um cookie copiado não serve mais", async () => {
  const { encerrarSessao: encerra } = await import("../servidor/conta.mjs");
  const s = await import("../servidor/sessao.mjs");
  redis.s = {};
  const nova = (t) => `${s.COOKIE}=${s.criarSessao(s.configuracao(), Date.now() + t)}`;
  const [esta, outra] = [nova(0), nova(5)];
  const dados = async (cookie) => (await fetch(V.base + "/api/dados", { headers: { cookie } })).status;
  assert.equal(await dados(esta), 200);
  await fetch(V.base + "/sair", { headers: { cookie: esta }, redirect: "manual" });
  assert.equal(await dados(esta), 401);
  assert.equal(await dados(outra), 200, "os outros aparelhos continuam");
  assert.ok(!JSON.stringify(redis.s).includes(esta.split(".")[1]), "guarda só o resumo");
  const L = [nova(10), nova(15)];
  await Promise.all(L.map((cookie) => (async () => encerra(cookie))()));
  for (const c of L) assert.equal(await dados(c), 401, "dois ao mesmo tempo");
  const n = JSON.stringify(redis.s).length;
  await fetch(V.base + "/sair", { headers: { cookie: s.COOKIE + "=inventado" }, redirect: "manual" });
  assert.equal(JSON.stringify(redis.s).length, n, "cookie inválido não ocupa espaço");
});

test("conta: troca a senha com a atual e derruba as outras sessões", async () => {
  const totp = process.env.LOGIN_TOTP_SEGREDO;
  delete process.env.LOGIN_TOTP_SEGREDO;
  redis.s = {};
  redis.n = {};
  const ctx = await B.newContext({ viewport: { width: 390, height: 800 } });
  const ip = { "x-forwarded-for": "203.0.113.31" };
  try {
    const p = await ctx.newPage();
    await p.goto(V.base + "/entrar");
    assert.equal(await p.evaluate(() => document.activeElement.name), "usuario");
    await p.fill("[name=usuario]", "po");
    await p.fill("[name=senha]", SENHA);
    await p.click("form button");
    await p.fill("[name=senha]", "primeira senha boa");
    await p.fill("[name=repete]", "primeira senha boa");
    await p.click("button");
    await p.waitForSelector("#nav button");
    const antiga = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
    await p.goto(V.base + "/conta");
    await p.evaluate(fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"));
    assert.deepEqual(await p.evaluate(async () => (await axe.run()).violations.map((v) => v.id)), []);
    assert.ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390);
    const f = p.locator("form", { has: p.locator("[name=nova]") });
    const troca = async (atual, nova, repete = nova) => {
      await f.locator("[name=senha]").fill(atual);
      await f.locator("[name=nova]").fill(nova);
      await f.locator("[name=repete]").fill(repete);
      await f.locator("button").click();
      return new URL(p.url()).hash;
    };
    assert.equal(await troca("não é esta aqui", "segunda senha boa"), "#atual");
    assert.equal(await troca("primeira senha boa", "segunda senha boa", "segunda senha má"), "#nova");
    assert.equal(await troca("primeira senha boa", "primeira senha boa"), "#nova");
    assert.equal(await troca("primeira senha boa", "segunda senha boa"), "#trocada");
    assert.ok(await p.locator("#trocada").isVisible());
    assert.equal((await fetch(V.base + "/api/dados", { headers: { cookie: antiga } })).status, 401);
    assert.match(await loga({ usuario: "po", senha: "primeira senha boa" }, ip), /#erro/);
    assert.equal(await loga({ usuario: "po", senha: "segunda senha boa" }, ip), "/");
  } finally {
    process.env.LOGIN_TOTP_SEGREDO = totp;
    await ctx.close();
  }
});

test("código: trocar de rede não rende mais palpites", async () => {
  const s = await import("../servidor/sessao.mjs");
  const h = await s.gerarHash(SENHA);
  process.env.LOGIN_SENHA_HASH = `${h.sal}:${h.hash}`;
  redis.s = {};
  redis.n = {};
  const r = await post({ usuario: "po", senha: SENHA }, { "x-forwarded-for": "2001:db8:a::1" });
  const cookie = r.headers.getSetCookie()[0].split(";")[0];
  const palpite = async (n) =>
    (
      await fetch(V.base + "/codigo", {
        method: "POST",
        redirect: "manual",
        headers: { cookie, origin: V.base, "x-forwarded-for": `2001:db8:b${n}::1` },
        body: new URLSearchParams({ codigo: "12345" }),
      })
    ).headers.get("location");
  for (let i = 0; i < 10; i++) assert.equal(await palpite(i), "/codigo#erro");
  assert.equal(await palpite(99), "/entrar#espera");
});

test("ponte: o freio vale para o visitante, e não para a Vercel inteira", async () => {
  const { default: ponte } = await import("../servidor/ponte.mjs");
  const { carimbo, lerCarimbo, rede } = await import("../servidor/visitante.mjs");
  process.env.PONTE_SEGREDO = "ef".repeat(32);
  redis.n = {};
  const site = "https://ponte.test";
  const tenta = async (ip, senha) => {
    const headers = { origin: site, host: "ponte.test", "x-real-ip": ip };
    const body = new URLSearchParams({ usuario: "po", senha });
    return (await ponte(new Request(site + "/api/entrar", { method: "POST", headers, body }), V.base)).headers.get(
      "location",
    );
  };
  try {
    for (let i = 0; i < 5; i++) assert.equal(await tenta("203.0.113.41", "errada"), "/entrar#erro");
    assert.equal(await tenta("203.0.113.41", "errada"), "/entrar#espera");
    assert.equal(await tenta("203.0.113.42", SENHA), "/codigo", "o dono entra de outro endereço");
    // o carimbo não aceita outra rota, outro segredo, atraso nem repetição
    const k = carimbo("POST", "/api/entrar", "203.0.113.7");
    assert.equal(lerCarimbo(k, "POST", "/codigo"), null);
    assert.equal(lerCarimbo(k.replace("203.0.113.7", "203.0.113.8"), "POST", "/api/entrar"), null);
    assert.equal(lerCarimbo(k, "POST", "/api/entrar", { PONTE_SEGREDO: "0".repeat(64) }), null);
    assert.equal(lerCarimbo(k, "POST", "/api/entrar", process.env, Date.now() + 61e3), null);
    assert.equal(lerCarimbo(k, "POST", "/api/entrar"), "203.0.113.7");
    assert.equal(lerCarimbo(k, "POST", "/api/entrar"), null);
    assert.equal(rede("2001:db8:1:1::5"), rede("2001:db8:1:1:9::7"));
  } finally {
    delete process.env.PONTE_SEGREDO;
  }
  assert.equal(carimbo("POST", "/", "203.0.113.7"), null, "sem segredo, nada muda");
});

test("servidor: sem login, corpo grande é recusado", async () => {
  const grande = "x".repeat(20 * 1024);
  const pede = (u, method, h) => fetch(V.base + u, { method, body: grande, headers: { origin: V.base, ...h } });
  assert.equal((await pede("/api/entrar", "POST")).status, 413);
  assert.equal((await pede("/api/dados", "PUT")).status, 401);
});

test("servidor de casa desligado: o aplicativo guardado abre com os registros daqui", async () => {
  const ctx = await B.newContext();
  let fora = false;
  const srv = http.createServer((req, res) => {
    if (fora) return res.writeHead(503, { "content-type": "text/html" }).end("fora");
    const u = req.url === "/" ? "/index.html" : req.url;
    const f = path.join(RAIZ, u);
    if (!fs.existsSync(f)) return res.writeHead(404).end();
    const tipo = { ".js": "text/javascript", ".html": "text/html" }[path.extname(f)] || "application/octet-stream";
    res.writeHead(200, { "content-type": tipo }).end(fs.readFileSync(f));
  });
  await new Promise((ok) => srv.listen(0, "localhost", ok));
  try {
    const p = await ctx.newPage();
    await p.goto("http://localhost:" + srv.address().port + "/");
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise((ok) => navigator.serviceWorker.addEventListener("controllerchange", ok, { once: true }));
      delete S.demo;
      S.ent[0].titulo = "MEU REGISTRO";
      save();
    });
    fora = true;
    await p.reload();
    await p.waitForSelector("#nav button");
    assert.equal(await p.evaluate(() => S.ent[0].titulo), "MEU REGISTRO");
  } finally {
    await ctx.close();
    srv.closeAllConnections();
    srv.close();
  }
});
