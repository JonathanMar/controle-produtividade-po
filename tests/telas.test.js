const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { setup } = require("./lib");

/* Tamanhos de tela: do celular pequeno ao monitor grande. */
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const APP = "file://" + path.join(__dirname, "..", "index.html");
let T;
test.before(async () => (T = await setup()));
test.after(() => T.close());

async function abre(width, height, toque) {
  const ctx = await T.ctx.browser().newContext({ viewport: { width, height }, hasTouch: toque, isMobile: toque });
  const p = await ctx.newPage();
  p.erros = [];
  p.on("pageerror", (e) => p.erros.push(e.message));
  await p.goto(APP);
  await p.waitForSelector("#nav button");
  return p;
}
const vai = (p, k) =>
  p.evaluate((k) => {
    tab = k;
    draw();
  }, k);
const largura = (p) => p.evaluate(() => document.documentElement.scrollWidth);

test("nenhuma área passa da largura da tela, e o menu inteiro fica visível", async () => {
  await Promise.all(
    [
      [320, 640, true],
      [360, 740, true],
      [390, 844, true],
      [667, 375, true],
      [768, 1024, true],
      [1024, 768, true],
      [1366, 768, false],
      [1920, 1080, false],
    ].map(async ([w, h, toque]) => {
      const p = await abre(w, h, toque);
      for (const k of await p.evaluate(() => TABS.map((t) => t[0]))) {
        await vai(p, k);
        if (w <= 760 && (k === "diario" || k === "ent")) await p.locator(".rs button").nth(1).tap();
        assert.ok((await largura(p)) <= w, `${k} em ${w}: ${await largura(p)}`);
        for (const b of await p.locator("#nav button").all()) {
          const c = await b.boundingBox();
          assert.ok(c.x >= 0 && c.x + c.width <= w + 1, `menu em ${w}`);
          if (toque) assert.ok(c.height >= 40, `menu baixo em ${w}`);
        }
      }
      assert.deepEqual(p.erros, []);
      await p.context().close();
    }),
  );
});

test("celular: o cartão abre, edita com as regras da tabela e mostra o novo valor no resumo", async () => {
  const p = await abre(390, 844, true);
  await vai(p, "ent");
  const alvo = await p.evaluate(() => S.ent.findIndex((e) => e.status !== "Concluído" && e.tipo === "HU"));
  const c = p.locator(`#tb tr[data-i="${alvo}"]`);
  assert.equal(await c.locator("[data-c]").count(), 0, "fechado, só o essencial");
  await c.locator(".rs button").tap();
  assert.equal(await c.locator(".rs button").getAttribute("aria-expanded"), "true");
  await c.getByLabel("Status", { exact: true }).selectOption("Concluído");
  assert.ok(await p.evaluate((i) => S.ent[i].conclusao === today, alvo), "a conclusão entra sozinha");
  assert.match(await c.locator(".rs button").innerText(), /Concluído/);
  await p.evaluate(() => draw());
  assert.ok(await c.locator('[data-c="titulo"]').isVisible(), "continua aberto quando a tela é refeita");
  await c.locator(".rs button").tap();
  assert.equal(await c.locator("[data-c]").count(), 0);
  await p.context().close();
});

test("celular: linha nova já vem aberta e à vista; registrar horas não tira a pessoa do lugar", async () => {
  const p = await abre(390, 844, true);
  await vai(p, "diario");
  await p.fill("#ql-t", "Conversa com o time");
  await p.fill("#ql-h", "1");
  await p.tap("text=+ Registrar horas");
  assert.equal(await p.locator("tr.ab").count(), 0);
  assert.match(await p.locator("#tb").innerText(), /Conversa com o time/);
  // o título do dia soma o que está nele, sem pausas
  const [tela, conta] = await p.evaluate(() => [
    document.querySelector("tr.dia span").textContent,
    nh(S.diario.filter((r) => r.data == today && r.tipo != PA).reduce((s, r) => s + num(r.hReal), 0)) + " h",
  ]);
  assert.equal(tela, conta);
  await p.tap("text=Nova linha");
  const c = await p.locator("tr.ab").boundingBox();
  assert.ok(c && c.y < 844 && c.y + c.height > 0, JSON.stringify(c));
  assert.deepEqual(p.erros, []);
  await p.context().close();
});

test("celular: cartões e menu acessíveis, e girar a tela troca cartões por tabela", async () => {
  const p = await abre(390, 844, true);
  for (const k of ["diario", "ent", "cfg"]) {
    await vai(p, k);
    if (k !== "cfg") await p.locator(".rs button").first().tap();
    await p.evaluate(AXE);
    const v = await p.evaluate(async () =>
      (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map(
        (x) => x.id + " " + x.nodes[0].html.slice(0, 160),
      ),
    );
    assert.deepEqual(v, [], k);
  }
  await vai(p, "diario");
  await p.setViewportSize({ width: 1024, height: 768 });
  await p.waitForFunction(() => !document.querySelector("tr.ct") && document.querySelector("#tb td.actions"));
  await p.context().close();
});

test("notebook: ferramentas em uma linha, e a tabela do Diário aparece sem rolar", async () => {
  const p = await abre(1366, 768, false);
  await vai(p, "diario");
  assert.ok((await p.locator(".tbar").boundingBox()).height < 50);
  assert.ok((await p.locator("#tb tr").nth(1).boundingBox()).y < 768);
  await p.click(".mo > summary");
  assert.ok(await p.locator("text=CSV completo").isVisible());
  await p.keyboard.press("Escape");
  assert.ok(await p.locator("text=CSV completo").isHidden());
  await p.click(".mo > summary");
  await p.click("h1");
  assert.ok(await p.locator("text=CSV completo").isHidden(), "clicar fora fecha");
  await p.context().close();
});
