const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require("playwright");

/* O caminho da produção inteiro: navegador → frente (Vercel) → servidor de casa, em processos separados e com conta de
   teste. A versão de casa pode ser outra: aqui há uma cópia marcada como antiga e, se houver, a instalada neste PC. */
const RAIZ = path.join(__dirname, "..");
const VERSAO = require("../package.json").version;
const INSTALADA = "/opt/controle-po/app";
const TEMPORARIA = "temporaria de teste";
const SENHA = "senha definitiva de teste";
const DELA = "senha escolhida por ela";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "producao-"));
let B, frente, base, hash;

function copiaAntiga() {
  const p = path.join(tmp, "antiga");
  for (const n of ["api", "servidor", "casa", "icons"])
    fs.cpSync(path.join(RAIZ, n), path.join(p, n), { recursive: true });
  for (const n of ["index.html", "entrar.html", "painel.html", "painel.js", "sw.js", "manifest.webmanifest"])
    fs.writeFileSync(
      path.join(p, n),
      fs
        .readFileSync(path.join(RAIZ, n), "utf8")
        .replaceAll(VERSAO, "0.0.1")
        .replace("function folha()", "function _()"),
    );
  for (const n of ["vercel.json", "package.json"]) fs.copyFileSync(path.join(RAIZ, n), path.join(p, n));
  return p;
}

async function ligaCasa(app) {
  const dados = fs.mkdtempSync(path.join(tmp, "dados-"));
  // porta livre: abre uma, anota e fecha
  const porta = await new Promise((ok) => {
    const s = require("node:net").createServer();
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
  const proc = spawn(process.execPath, [path.join(app, "casa/servidor.mjs")], {
    stdio: ["ignore", "pipe", "inherit"],
    env: {
      PORTA: String(porta),
      PASTA_DADOS: dados,
      LOGIN_USUARIO: "po",
      LOGIN_SENHA_HASH: hash,
      SESSAO_SEGREDO: "s".repeat(64),
      CHAVE_DADOS: "ab".repeat(32),
    },
  });
  await new Promise((ok, erro) => {
    proc.stdout.once("data", ok);
    proc.once("exit", () => erro(new Error("o servidor de casa não subiu")));
  });
  process.env.CASA_URL = "http://127.0.0.1:" + porta;
  return () => new Promise((ok) => (proc.once("exit", ok), proc.kill()));
}

test.before(async () => {
  const h = await (await import("../servidor/sessao.mjs")).gerarHash(TEMPORARIA);
  hash = h.sal + ":" + h.hash;
  B = await chromium.launch();
  frente = (await import("../casa/frente.mjs")).criarFrente();
  await new Promise((ok) => frente.listen(0, "localhost", ok));
  base = "http://localhost:" + frente.address().port;
});
test.after(async () => {
  await B?.close();
  frente?.closeAllConnections();
  frente?.close();
  delete process.env.CASA_URL;
  fs.rmSync(tmp, { recursive: true });
});

const entra = async (p, usuario, senha) => {
  await p.goto(base + "/entrar");
  await p.fill("[name=usuario]", usuario);
  await p.fill("[name=senha]", senha);
  await p.click("form button");
};
const primeira = async (p, senha) => {
  await p.waitForURL("**/primeiro-acesso");
  await p.fill("[name=senha]", senha);
  await p.fill("[name=repete]", senha);
  await p.click("form button");
};
async function aparelho(o = {}) {
  const p = await (await B.newContext({ viewport: { width: 1366, height: 768 }, ...o })).newPage();
  p.erros = [];
  p.on("pageerror", (e) => p.erros.push(e.message));
  return p;
}

async function percorre(app) {
  const desliga = await ligaCasa(app);
  const abertos = [];
  const novo = async (o) => (abertos.push(await aparelho(o)), abertos.at(-1));
  try {
    const p = await novo();
    await p.goto(base + "/");
    assert.equal(p.url(), base + "/entrar", "sem login, só a entrada");
    await entra(p, "po", TEMPORARIA);
    await primeira(p, SENHA);
    await p.waitForSelector("#nav button");
    assert.equal(await p.evaluate(() => APP_VERSION), VERSAO, "depois do login, a tela é a versão publicada");
    await p.evaluate(() => {
      delete S.demo;
      S.diario = [];
      S.ent = [];
      save();
      tab = "diario";
      draw();
    });
    await p.fill("#ql-t", "Registro de ponta a ponta");
    await p.fill("#ql-h", "1");
    await p.click("text=+ Registrar horas");
    // espera o envio terminar antes de abrir o segundo aparelho
    await p.waitForFunction(() => NV.st === "ok" && NV.rev > 0 && !NV.sujo);
    const noServidor = await p.evaluate(async () => (await (await fetch("/api/dados")).json()).dados);
    assert.equal(noServidor.diario[0].atividade, "Registro de ponta a ponta");
    await p.evaluate(() => {
      tab = "rel";
      draw();
    });
    assert.match(await p.locator(".folha").innerText(), /1 hora trabalhada/, "relatório novo com o registro");

    const cel = await novo({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await entra(cel, "po", SENHA);
    await cel.waitForFunction(() => S.diario.some((r) => r.atividade === "Registro de ponta a ponta"));
    await cel.evaluate(() => {
      tab = "diario";
      draw();
    });
    assert.equal(await cel.locator("tr.ct").count(), 1, "no celular, em cartão");

    if (fs.existsSync(path.join(app, "painel.html"))) {
      await p.goto(base + "/conta");
      const f = p.locator("form", { has: p.locator("[name=leitura]") });
      await f.locator("[name=leitura]").fill("coordenacao");
      await f.locator("[name=senha]").fill(SENHA);
      await f.locator("button").click();
      const temp = await p.locator("code").innerText();
      const ela = await novo();
      await entra(ela, "coordenacao", temp);
      await primeira(ela, DELA);
      await ela.waitForSelector(".nums");
      assert.match(await ela.locator(".nums").innerText(), /1 h/);
      assert.equal(await ela.evaluate(async () => (await fetch("/api/dados")).status), 401);
      await ela.goto(base + "/");
      await ela.waitForURL("**/painel");
    }
    for (const x of abertos) assert.deepEqual(x.erros, []);
  } finally {
    for (const x of abertos) await x.context().close();
    await desliga();
  }
}

test("produção: login, tela, registro, relatório, celular e painel", () => percorre(RAIZ));
test("produção: com o servidor de casa em versão antiga, a tela continua a publicada", () => percorre(copiaAntiga()));
test(
  "produção: com a versão instalada neste computador",
  { skip: !fs.existsSync(INSTALADA) && "nada instalado aqui" },
  () => percorre(INSTALADA),
);

test("produção: com o computador de casa desligado, a entrada avisa e a demo abre", async () => {
  process.env.CASA_URL = "http://127.0.0.1:1";
  const p = await aparelho();
  await entra(p, "po", SENHA);
  await p.waitForURL("**/entrar#fora");
  assert.ok(await p.locator("#fora").isVisible());
  await p.goto(base + "/demo");
  await p.waitForSelector("#nav button");
  await p.context().close();
});

test("produção: tudo que as páginas pedem está publicado", async () => {
  for (const c of ["/entrar", "/demo", "/painel", "/painel.js", "/sw.js", "/manifest.webmanifest", "/icons/icon.svg"])
    assert.equal((await fetch(base + c)).status, 200, c);
  for (const c of ["/package.json", "/tests/lib.js", "/casa/hml.sh", "/README.md"])
    assert.equal((await fetch(base + c)).status, 404, c);
  assert.match((await fetch(base + "/entrar")).headers.get("content-security-policy"), /default-src 'none'/);
});
