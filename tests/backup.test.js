const test = require("node:test");
const assert = require("node:assert/strict");
const { fixture, setup, goTab, state } = require("./lib");

let T;
test.before(async () => (T = await setup()));
test.after(async () => {
  console.log("ERROS DE CONSOLE:", T.errors);
  await T.close();
});

/** Simula o seletor de pastas do Chrome devolvendo uma pasta ANINHADA (Trabalho/Equipe/PO) dentro do OPFS. */
const stubPicker = (p, opts = {}) =>
  p.evaluate(async (opts) => {
    const root = await navigator.storage.getDirectory();
    let d = root;
    for (const n of ["Trabalho", "Equipe", "PO"]) d = await d.getDirectoryHandle(n, { create: true });
    window.__picked = d;
    window.showDirectoryPicker = async () => {
      if (opts.abort) throw new DOMException("aborted", "AbortError");
      return d;
    };
  }, opts);

const readTree = (p, path = []) =>
  p.evaluate(async (path) => {
    let d = await navigator.storage.getDirectory();
    for (const n of path) d = await d.getDirectoryHandle(n);
    const out = {};
    for await (const [nm, e] of d.entries()) out[nm] = e.kind === "file" ? await (await e.getFile()).text() : "<dir>";
    return out;
  }, path);

test("backup em pasta aninhada + subpasta criada pelo aplicativo", async () => {
  const p = await T.open("/index.html", null);
  await stubPicker(p);
  await goTab(p, "cfg");
  await p.evaluate(() => abAdd());
  await p.waitForFunction(() => S.ab.dirs.length === 1 && S.ab.dirs[0].ok !== null);
  const d = await p.evaluate(() => S.ab.dirs[0]);
  assert.equal(d.ok, true, "teste de gravação na pasta aninhada: " + d.err);
  assert.equal(d.n, "PO");
  // arquivo de teste foi removido
  assert.deepEqual(Object.keys(await readTree(p, ["Trabalho", "Equipe", "PO"])), []);
  // subpasta nova (aninhada) criada automaticamente
  await p.evaluate(() => abSub(0, "Backups\\2026/Dezembro"));
  await p.evaluate(() => abRun(true));
  await p.waitForFunction(() => !ABR);
  const files = await readTree(p, ["Trabalho", "Equipe", "PO", "Backups", "2026", "Dezembro"]);
  const names = Object.keys(files);
  assert.equal(names.length, 1);
  assert.match(names[0], /^backup-produtividade-\d{4}-\d{2}-\d{2}\.json$/);
  const j = JSON.parse(files[names[0]]);
  assert.ok(j.diario.length > 10 && j.ent.length > 3);
  assert.equal(j.ab, undefined, "ajustes de pasta não vão no backup");
  assert.equal(await p.evaluate(() => S.ab.dirs[0].ok), true);
  assert.ok(await p.evaluate(() => S.bk > 0));
  await p.close();
});

test("erro real é mostrado (arquivo bloqueado) e não é engolido", async () => {
  const p = await T.open("/index.html", null);
  await stubPicker(p);
  await p.evaluate(() => abAdd());
  await p.waitForFunction(() => S.ab.dirs.length === 1 && S.ab.dirs[0].ok === true);
  // agora a pasta passa a recusar gravação
  await p.evaluate(() => {
    const orig = FileSystemDirectoryHandle.prototype.getFileHandle;
    FileSystemDirectoryHandle.prototype.getFileHandle = async function () {
      throw new DOMException("locked", "NoModificationAllowedError");
    };
    window.__restore = () => (FileSystemDirectoryHandle.prototype.getFileHandle = orig);
  });
  await p.evaluate(() => abRun(true));
  await p.waitForFunction(() => !ABR);
  const d = await p.evaluate(() => S.ab.dirs[0]);
  assert.equal(d.ok, false);
  assert.match(d.err, /em uso|bloqueado|antivírus/i);
  assert.match(d.err, /NoModificationAllowedError/);
  await goTab(p, "cfg");
  assert.match(await p.textContent("div.abe"), /NoModificationAllowedError/);
  assert.ok(await p.locator("#ab-ban").isVisible());
  await p.evaluate(() => __restore());
  await p.evaluate(() => abRun(true));
  await p.waitForFunction(() => !ABR);
  assert.equal(await p.evaluate(() => S.ab.dirs[0].ok), true);
  await p.close();
});

test("subpasta inválida é recusada; AbortError dá dica", async () => {
  const p = await T.open("/index.html", null);
  assert.equal(await p.evaluate(() => abSegs("a/b/c").join(",")), "a,b,c");
  assert.equal(await p.evaluate(() => abSegs("a/../b")), null);
  assert.equal(await p.evaluate(() => abSegs("a/b*")), null);
  assert.equal(await p.evaluate(() => abSegs("CON:")), null);
  await stubPicker(p, { abort: true });
  await goTab(p, "cfg");
  await p.evaluate(() => abAdd());
  await p.waitForTimeout(200);
  assert.match(await p.textContent("#ab-st"), /bloqueou|SUBPASTA/i);
  assert.equal(await p.evaluate(() => S.ab.dirs.length), 0);
  await p.close();
});

test("retenção apaga só arquivos de backup antigos e restaurar da pasta funciona", async () => {
  const p = await T.open("/index.html", null);
  await stubPicker(p);
  await p.evaluate(() => abAdd());
  await p.waitForFunction(() => S.ab.dirs.length === 1 && S.ab.dirs[0].ok === true);
  await p.evaluate(async () => {
    const dir = window.__picked;
    for (const n of ["2020-01-01", "2020-01-02", "2020-01-03"]) {
      const w = await (await dir.getFileHandle(`backup-produtividade-${n}.json`, { create: true })).createWritable();
      await w.write(JSON.stringify({ diario: [{ data: "2020-01-01", atividade: "ANTIGO " + n }], ent: [] }));
      await w.close();
    }
    const w = await (await dir.getFileHandle("minhas-anotacoes.txt", { create: true })).createWritable();
    await w.write("não apagar");
    await w.close();
    S.ab.keep = 2;
  });
  await p.evaluate(() => abRun(true));
  await p.waitForFunction(() => !ABR);
  const names = Object.keys(await readTree(p, ["Trabalho", "Equipe", "PO"])).sort();
  assert.equal(names.includes("minhas-anotacoes.txt"), true, "não apaga arquivos que não são backups");
  assert.equal(names.filter((n) => n.startsWith("backup-")).length, 2);
  assert.equal(names.includes("backup-produtividade-2020-01-01.json"), false);
  // restaurar de um arquivo antigo
  await p.evaluate(() => abRestore(0));
  await p.waitForSelector(".mdl .rs");
  await p.locator('.mdl .rs[data-n="backup-produtividade-2020-01-03.json"]').click();
  await p.waitForSelector(".mdl #mdl-y");
  await p.click("#mdl-y");
  await p.waitForFunction(() => S.diario.length === 1);
  assert.equal(await p.evaluate(() => S.diario[0].atividade), "ANTIGO 2020-01-03");
  assert.ok(await p.evaluate(() => S.ab.dirs.length === 1), "ajustes de pasta preservados");
  // desfazer volta aos dados anteriores
  await p.evaluate(() => undo());
  assert.ok((await state(p)).d > 10);
  await p.close();
});

test("pontos de restauração internos e importação de arquivo/texto", async () => {
  const p = await T.open("/index.html", null);
  await p.evaluate(async () => {
    await snapPut("Teste", "p");
  });
  await goTab(p, "cfg");
  await p.waitForSelector("#snap-l .snr");
  assert.ok(await p.locator("#snap-l .snr").count());
  // importar texto inválido preserva dados
  const n0 = (await state(p)).d;
  await p.evaluate(() => {
    importText("{isto não é json", "x");
  });
  await p.waitForSelector(".mdl #mdl-y");
  await p.click("#mdl-y");
  assert.equal((await state(p)).d, n0);
  await p.evaluate(() => {
    importText('{"diario":[],"ent":[]}', "vazio");
  });
  await p.waitForSelector(".mdl #mdl-y");
  await p.click("#mdl-y"); // confirmar
  await p.waitForFunction(() => S.diario.length === 0);
  // restaurar o ponto criado (que tem os dados completos)
  await p.evaluate(async () => {
    const L = await sdb("readonly", (s) => s.getAll());
    const x = L.filter((y) => y.label === "Teste")[0];
    importText(x.json, "ponto");
  });
  await p.waitForSelector(".mdl #mdl-y");
  await p.click("#mdl-y");
  await p.waitForFunction(() => S.diario.length > 10);
  await p.close();
});

test("exportar baixa arquivo JSON válido", async () => {
  const p = await T.open("/index.html", null);
  const [dl] = await Promise.all([p.waitForEvent("download"), p.evaluate(() => exp())]);
  assert.match(dl.suggestedFilename(), /^backup-produtividade-\d{4}-\d{2}-\d{2}\.json$/);
  const txt = require("fs").readFileSync(await dl.path(), "utf8");
  const j = JSON.parse(txt);
  assert.ok(j.diario.length && j.ent.length);
  assert.equal(j.ab, undefined);
  await p.close();
});

test("migração: dados no formato do arquivo original abrem sem perda", async () => {
  // fixture anônima no formato que a versão original gravava em localStorage ("po-controle-v2")
  const legado = fixture("legado-formato-original.json");
  const p = await T.open("/index.html", { "po-controle-v2": JSON.stringify(legado) });
  const depois = await p.evaluate(() =>
    JSON.parse(JSON.stringify({ d: S.diario, e: S.ent, cfg: S.cfg, meta: S.meta })),
  );
  assert.equal(depois.d.length, legado.diario.length);
  assert.equal(depois.e.length, legado.ent.length);
  // todo texto de atividade/título preservado
  assert.deepEqual(depois.d.map((r) => r.atividade).sort(), legado.diario.map((r) => r.atividade).sort());
  assert.deepEqual(depois.e.map((r) => r.titulo).sort(), legado.ent.map((r) => r.titulo).sort());
  // horas totais idênticas
  const soma = (a) => a.reduce((s, r) => s + (parseFloat(r.hReal) || 0), 0);
  assert.equal(soma(depois.d), soma(legado.diario));
  // vínculos (pai/eu) continuam apontando para itens existentes
  const U = new Set(depois.e.map((e) => e.uid));
  assert.ok(depois.e.every((e) => !e.pai || U.has(e.pai)));
  assert.ok(depois.d.every((r) => !r.eu || U.has(r.eu)));
  assert.ok(depois.d.every((r) => /^[\w-]{1,40}$/.test(r.uid)));
  // o aplicativo abre todas as abas sem erro
  for (const t of ["dash", "diario", "ent", "hier", "rel", "cfg"]) await goTab(p, t);
  assert.ok(await p.evaluate(() => Array.isArray(S.app.presets)));
  await p.close();
});
