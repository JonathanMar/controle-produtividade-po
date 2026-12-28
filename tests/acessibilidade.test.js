const test = require("node:test");
const assert = require("node:assert");
const { setup, goTab } = require("./lib.js");

const ABAS = ["dash", "diario", "ent", "hier", "rel", "cfg"];
const AXE = require.resolve("axe-core/axe.min.js");
let T;
test.before(async () => (T = await setup()));
test.after(async () => T.close());

for (const tema of ["light", "dark"])
  test(`axe (WCAG 2.2 A/AA) sem violações em todas as abas, tema ${tema}`, async () => {
    const p = await T.open("/index.html", { "po-tema": tema });
    // com link configurado a Hierarquia ganha mais um elemento interativo por linha
    await p.evaluate(() => (S.app.urlItem = "https://exemplo.test/{id}"));
    await p.addScriptTag({ path: AXE }).catch(() => {});
    if (!(await p.evaluate(() => !!window.axe))) await p.evaluate(require("fs").readFileSync(AXE, "utf8"));
    for (const aba of ABAS) {
      await goTab(p, aba);
      const v = await p.evaluate(async () => {
        const r = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] });
        return r.violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes[0].html.slice(0, 120)}`);
      });
      assert.deepEqual(v, [], "aba " + aba);
    }
    await p.close();
  });

test("teclado: os botões de importar arquivo recebem foco", async () => {
  const p = await T.open("/index.html", null);
  for (const aba of ["dash", "cfg"]) {
    await goTab(p, aba);
    const presos = await p.evaluate(() =>
      [...document.querySelectorAll('#m input[type="file"]')]
        .filter((i) => (i.focus(), document.activeElement !== i))
        .map((i) => i.closest("label").textContent),
    );
    assert.deepEqual(presos, [], "aba " + aba);
  }
  await p.close();
});

test("janelas: têm nome acessível e o Tab não escapa para a página atrás", async () => {
  const p = await T.open("/index.html", null);
  const dentro = () => p.evaluate(() => !!document.activeElement.closest(".mdl"));
  for (const abre of ["void helpOpen()", "void askY('Confirma?')"]) {
    await p.evaluate(abre);
    assert.ok((await p.getAttribute(".mdl [role=dialog]", "aria-label"))?.trim(), "janela sem nome: " + abre);
    for (const tecla of ["Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab"]) {
      await p.keyboard.press(tecla);
      assert.ok(await dentro(), `${tecla} saiu da janela: ${abre}`);
    }
    await p.keyboard.press("Escape");
    assert.equal(await p.locator(".mdl").count(), 0);
  }
  await p.close();
});

test("celular (390 px): nenhuma aba estoura na horizontal, nem com o aviso de duas abas", async () => {
  const p = await T.open("/index.html", null);
  await p.setViewportSize({ width: 390, height: 844 });
  const mede = async (quando) => {
    for (const aba of ABAS) {
      await goTab(p, aba);
      const w = await p.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(w <= 390, `aba ${aba} com ${w}px (${quando})`);
    }
  };
  await mede("normal");
  await p.evaluate(() =>
    dispatchEvent(new StorageEvent("storage", { key: KEY, newValue: "{}", storageArea: localStorage })),
  );
  assert.ok(await p.locator("#stale button").first().isVisible());
  await mede("com aviso");
  await goTab(p, "hier");
  const estreitos = await p.$$eval(".nt", (L) => L.filter((x) => x.offsetWidth < 200).length);
  assert.equal(estreitos, 0, "títulos da Hierarquia espremidos");
  await p.close();
});
