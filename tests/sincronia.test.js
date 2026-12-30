const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");

/* Dois computadores e o servidor de casa de verdade, com arquivos. Regra: nada some sem perguntar ou sem ficar
   guardado como ponto de restauração. */
let B, srv, base, pasta, s;
test.before(async () => {
  pasta = fs.mkdtempSync(path.join(os.tmpdir(), "po-sinc-"));
  Object.assign(process.env, {
    PASTA_DADOS: pasta,
    LOGIN_USUARIO: "po",
    SESSAO_SEGREDO: "s".repeat(64),
    LOGIN_TOTP_SEGREDO: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
    CHAVE_DADOS: "ab".repeat(32),
  });
  s = await import("../servidor/sessao.mjs");
  const h = await s.gerarHash("senha de teste boa");
  process.env.LOGIN_SENHA_HASH = `${h.sal}:${h.hash}`;
  const { criarServidor } = await import("../casa/servidor.mjs");
  srv = criarServidor();
  await new Promise((ok) => srv.listen(0, "localhost", ok));
  base = "http://localhost:" + srv.address().port;
  B = await chromium.launch();
});
test.after(async () => {
  await B?.close();
  srv.closeAllConnections();
  srv.close();
  fs.rmSync(pasta, { recursive: true });
});

const cookies = () => {
  const t = s.criarSessao(s.configuracao());
  const c = { domain: "localhost", path: "/", secure: true };
  return [
    { ...c, name: s.COOKIE, value: t, httpOnly: true },
    { ...c, name: "logado", value: "1" },
  ];
};
/** Um computador: navegador próprio, já com sessão. */
async function computador() {
  const ctx = await B.newContext({ serviceWorkers: "block" });
  await ctx.addCookies(cookies());
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  await p.goto(base + "/");
  await p.waitForFunction(() => NV.st === "ok");
  return p;
}
const ok = (p) => p.waitForFunction(() => NV.st === "ok" && !NV.sujo && !NV.busy);
const poe = (p, ...titulos) =>
  p.evaluate((L) => {
    delete S.demo;
    S.diario = [];
    S.ent = L.map((t, i) => ({ uid: "u" + i, id: "", tipo: "HU", status: "A fazer", titulo: t }));
    norm();
    save();
    draw();
  }, titulos);
const titulos = (p) => p.evaluate(() => S.ent.map((e) => e.titulo));
const zera = () => fs.rmSync(path.join(pasta, "registros.json"), { force: true });
async function noServidor() {
  const r = await fetch(base + "/api/dados", { headers: { cookie: `${s.COOKIE}=${s.criarSessao(s.configuracao())}` } });
  return (await r.json()).dados.ent.map((e) => e.titulo);
}
const pergunta = (p) => p.locator(".mdl", { hasText: "Duas versões" }).waitFor();
const fecha = (...L) => Promise.all(L.map((p) => p.context().close()));

test("começar vazio depois de dados ilegíveis traz a versão do servidor, sem apagar", async () => {
  zera();
  const p = await computador();
  await poe(p, "A", "B");
  await ok(p);
  await p.evaluate(() => {
    BROKEN = "{";
    recSave(JSON.stringify({ v: 3, diario: [], ent: [] }));
  });
  await p.waitForFunction(() => typeof NV === "object" && NV.st === "ok" && S.ent.length === 2);
  assert.deepEqual(await noServidor(), ["A", "B"]);
  await fecha(p);
});

test("gravação local falhou depois do envio: pergunta antes de trocar a versão do servidor", async () => {
  zera();
  const p = await computador();
  await poe(p, "velho");
  await ok(p);
  const antigo = await p.evaluate(() => localStorage.getItem(KEY));
  await poe(p, "IMPORTANTE");
  await ok(p);
  await p.evaluate((t) => localStorage.setItem(KEY, t), antigo); // o que ficou no disco é o texto de antes
  await p.reload();
  await pergunta(p);
  await p.click("text=Ficar com a do servidor");
  await ok(p);
  assert.deepEqual(await titulos(p), ["IMPORTANTE"]);
  assert.deepEqual(await noServidor(), ["IMPORTANTE"]);
  await fecha(p);
});

test("editado sem login: ao entrar de novo não diz que está sincronizado, pergunta", async () => {
  zera();
  const p = await computador();
  await poe(p, "um");
  await ok(p);
  await p.route("**/api/dados*", (r) => r.abort());
  await p.context().clearCookies({ name: "logado" });
  // a página abre pela cópia guardada; aqui a sessão continua valendo e só a marca de login some
  await p.reload();
  await p.waitForSelector("#nav button");
  await poe(p, "um", "sem login");
  await p.unroute("**/api/dados*");
  await p.context().addCookies(cookies());
  await p.reload();
  await pergunta(p);
  await p.click("text=Ficar com a deste navegador");
  await ok(p);
  assert.deepEqual(await noServidor(), ["um", "sem login"]);
  await fecha(p);
});

test("banco refeito com o mesmo número de versão não é trocado em silêncio", async () => {
  zera();
  const p = await computador();
  await poe(p, "deste");
  await ok(p);
  const q = await computador();
  zera();
  await poe(q, "do outro");
  await q.evaluate(() => Object.assign(NV, { rev: 0, srv: "", sujo: true }));
  await q.evaluate(() => nvSync());
  await ok(q);
  assert.equal(await q.evaluate(() => NV.rev), await p.evaluate(() => NV.rev));
  await poe(p, "deste, mudado");
  await pergunta(p);
  assert.deepEqual(await noServidor(), ["do outro"]);
  await fecha(p, q);
});

test("resposta do envio perdida: não acusa conflito com a própria gravação", async () => {
  zera();
  const p = await computador();
  await poe(p, "primeiro");
  await ok(p);
  let perdeu = 0;
  await p.route("**/api/dados", async (r) => {
    if (r.request().method() !== "PUT" || perdeu++) return r.continue();
    await r.fetch();
    await r.abort();
  });
  await poe(p, "segundo");
  await p.waitForFunction(() => NV.st === "off");
  await poe(p, "segundo", "terceiro");
  await ok(p);
  assert.equal(await p.locator(".mdl").count(), 0);
  assert.deepEqual(await noServidor(), ["segundo", "terceiro"]);
  await fecha(p);
});

test("aba parada recebe as novidades sozinha, e a consulta sem novidade não baixa os registros", async () => {
  zera();
  const a = await computador();
  await poe(a, "um");
  await ok(a);
  const b = await computador();
  const curta = await b.evaluate(async () => (await nvPede({ rev: NV.rev })).json());
  assert.deepEqual(Object.keys(curta).sort(), ["igual", "rev"]);
  await poe(a, "um", "dois");
  await ok(a);
  await b.evaluate(() => nvOlha());
  await b.waitForFunction(() => S.ent.length === 2);
  await fecha(a, b);
});

test("dados de exemplo: avisa que não sobem e o primeiro registro pode começar o diário de verdade", async () => {
  zera();
  const p = await computador();
  assert.match(await p.locator("#sub").innerText(), /nada é enviado/);
  await p.fill("#ql-t", "Trabalho de verdade");
  await p.fill("#ql-h", "2");
  await p.press("#ql-h", "Enter");
  await p.click("#mdl-y");
  await ok(p);
  await p.waitForFunction(() => NV.rev > 0);
  assert.deepEqual(await p.evaluate(() => [S.demo, S.diario.length, S.diario[0].atividade]), [
    undefined,
    1,
    "Trabalho de verdade",
  ]);
  await fecha(p);
});

test("backup automático e virada do dia não interrompem quem está digitando", async () => {
  zera();
  const ctx = await B.newContext({ serviceWorkers: "block" });
  await ctx.addCookies(cookies());
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date(2026, 11, 30, 23, 58) });
  await p.goto(base + "/");
  await p.waitForSelector("#nav button");
  await p.fill("#ql-t", "Reunião com ");
  await p.focus("#ql-t");
  const hoje = await p.evaluate(() => today);
  await p.clock.runFor(180e3);
  assert.notEqual(await p.evaluate(() => today), hoje);
  await p.keyboard.type("cliente");
  assert.equal(await p.inputValue("#ql-t"), "Reunião com cliente");
  await p.evaluate(() => (ab().dirs = [{ id: "x", n: "x", sub: "", ok: null }]) && abRun(false));
  await p.keyboard.type(" novo");
  assert.equal(await p.inputValue("#ql-t"), "Reunião com cliente novo");
  await ctx.close();
});

test("importação com tipos trocados abre, e hora inválida não entra na soma", async () => {
  const ctx = await B.newContext();
  const p = await ctx.newPage();
  await p.goto(base + "/demo");
  const r = await p.evaluate(() => {
    S.diario = [
      { data: today, atividade: 123, hReal: "1,5" },
      { data: today, atividade: null, hReal: -3 },
      { data: today, atividade: "x", hReal: "1e9" },
    ];
    norm();
    draw();
    return S.diario.map((x) => [x.atividade, x.hReal]);
  });
  assert.deepEqual(r, [
    ["123", 1.5],
    [null, ""],
    ["x", ""],
  ]);
  await ctx.close();
});

test("Diário com 600 linhas abre rápido", async () => {
  const ctx = await B.newContext();
  const p = await ctx.newPage();
  await p.goto(base + "/demo");
  const ms = await p.evaluate(() => {
    S.diario = Array.from({ length: 600 }, (_, i) => ({ data: today, atividade: "Linha " + i, hReal: 1 }));
    norm();
    tab = "diario";
    const t = performance.now();
    draw();
    return performance.now() - t;
  });
  assert.ok(ms < 8000, Math.round(ms) + " ms"); // antes: mais de 20 s
  await ctx.close();
});

test("vindo da 3.14 já diferente do servidor: pergunta; se só a abertura completou campos, não", async () => {
  zera();
  const p = await computador();
  await poe(p, "do servidor");
  await ok(p);
  const antigo = (muda) =>
    p.evaluate((muda) => {
      const o = JSON.parse(localStorage.getItem(KEY));
      if (muda) o.ent[0].titulo = "só daqui";
      else delete o.ent[0].epic; // a abertura completa este campo
      STALE = true;
      localStorage.setItem(KEY, JSON.stringify(o));
      localStorage.setItem("po-nuvem", JSON.stringify({ rev: NV.rev, sujo: false }));
    }, muda);
  await antigo(false);
  await p.reload();
  await ok(p);
  assert.equal(await p.locator(".mdl").count(), 0);
  await antigo(true);
  await p.reload();
  await pergunta(p);
  assert.deepEqual(await noServidor(), ["do servidor"]);
  await p.click("text=Ficar com a do servidor");
  await ok(p);
  assert.ok(await p.evaluate(() => sdb("readonly", (x) => x.getAll()).then((L) => /só daqui/.test(JSON.stringify(L)))));
  await fecha(p);
});

test("novidade de outro computador não apaga o registro pela metade", async () => {
  zera();
  const a = await computador();
  await poe(a, "um");
  await ok(a);
  const b = await computador();
  await b.fill("#ql-t", "Reunião com fornecedor");
  await b.press("#ql-t", "Tab");
  await poe(a, "um", "dois");
  await ok(a);
  await b.evaluate(() => nvOlha());
  await b.waitForFunction(() => S.ent.length === 2);
  assert.equal(await b.evaluate(() => document.activeElement.id), "ql-h");
  await b.keyboard.type("1,5");
  await b.keyboard.press("Enter");
  await b.waitForFunction(() => S.diario.length === 1);
  assert.deepEqual(await b.evaluate(() => [S.diario[0].atividade, S.diario[0].hReal]), ["Reunião com fornecedor", 1.5]);
  assert.equal(await b.inputValue("#ql-t"), "", "depois de registrar, o formulário fica limpo");
  await fecha(a, b);
});

test("com alguém num campo, a novidade espera sem consultar o servidor sem parar", async () => {
  zera();
  const a = await computador();
  await poe(a, "um");
  await ok(a);
  const b = await computador();
  await b.evaluate(() => ((tab = "ent"), draw()));
  await b.focus(".search-field input");
  await poe(a, "um", "dois");
  await ok(a);
  let n = 0;
  b.on("request", (r) => r.url().includes("/api/dados") && n++);
  await b.evaluate(() => nvOlha());
  await b.waitForTimeout(6000);
  assert.ok(n <= 2, n + " consultas");
  await b.evaluate(() => document.activeElement.blur());
  await b.waitForFunction(() => S.ent.length === 2);
  await fecha(a, b);
});

test("dados de exemplo editados pela tabela não são trocados sem perguntar", async () => {
  zera();
  const p = await computador();
  await p.evaluate(() => {
    S.diario[0].atividade = "Trabalho meu";
    save();
  });
  const q = await computador();
  await poe(q, "do outro");
  await ok(q);
  await p.evaluate(() => void nvSync()); // a pergunta segura a sincronização: não espera por ela
  await pergunta(p);
  await p.click("text=Ficar com a deste navegador");
  await ok(p);
  const r = await fetch(base + "/api/dados", { headers: { cookie: `${s.COOKIE}=${s.criarSessao(s.configuracao())}` } });
  assert.equal((await r.json()).dados.diario[0].atividade, "Trabalho meu");
  await fecha(p, q);
});

test("primeiro envio com a resposta perdida não vira conflito", async () => {
  zera();
  const p = await computador();
  let perdeu = 0;
  await p.route("**/api/dados", async (r) => {
    if (r.request().method() !== "PUT" || perdeu++) return r.continue();
    await r.fetch();
    await r.abort();
  });
  await poe(p, "primeiro");
  await p.waitForFunction(() => NV.st === "off");
  await poe(p, "primeiro", "segundo");
  await ok(p);
  assert.equal(await p.locator(".mdl").count(), 0);
  assert.deepEqual(await noServidor(), ["primeiro", "segundo"]);
  await fecha(p);
});

test("horas por extenso são aceitas", async () => {
  const ctx = await B.newContext();
  const p = await ctx.newPage();
  await p.goto(base + "/demo");
  assert.deepEqual(
    await p.evaluate(() =>
      ["8 horas", "1 hora", "2 hrs", "1h30", "45min", "30 minutos", "1:75", "abc"].map(parseHours),
    ),
    [8, 1, 2, 1.5, 0.75, 0.5, null, null],
  );
  await ctx.close();
});
