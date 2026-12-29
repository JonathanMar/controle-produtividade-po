const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, goTab } = require("./lib");

/* Uso diário: registrar sem tropeços, com teclado, no celular e com a tela vazia. */
let T;
test.before(async () => (T = await setup()));
test.after(async () => {
  await T.close();
  assert.deepEqual(T.errors, []);
});

test("registro rápido: recusa mais de 24 h, guarda a frente e deixa o campo pronto para o próximo", async () => {
  const p = await T.open("/index.html", null);
  const n = await p.evaluate(() => S.diario.length);
  await p.fill("#ql-h", "80");
  await p.press("#ql-h", "Enter");
  assert.equal(await p.evaluate(() => S.diario.length), n);
  assert.equal(await p.getAttribute("#ql-h", "aria-invalid"), "true");
  assert.equal(await p.evaluate(() => document.activeElement.id), "ql-h");
  const frente = await p.evaluate(() => FR[0]);
  await p.selectOption("#ql-f", frente);
  await p.fill("#ql-h", "1:30");
  await p.fill("#ql-t", "Conversa com o time");
  await p.press("#ql-t", "Enter");
  await p.waitForFunction((n) => S.diario.length === n + 1, n);
  const r = await p.evaluate(() => S.diario[0]);
  assert.deepEqual([r.frente, r.atividade, r.hReal], [frente, "Conversa com o time", 1.5]);
  await p.waitForFunction(() => document.activeElement.id === "ql-t");
  assert.equal(await p.inputValue("#ql-f"), frente, "sugere a última frente");
  await p.selectOption("#ql-e", { index: 1 });
  assert.ok(await p.locator("#ql-f").isHidden(), "o entregável já tem frente");
  await p.close();
});

test("trocar o dia não apaga o que foi digitado, e o foco não se perde ao redesenhar", async () => {
  const p = await T.open("/index.html", null);
  await p.fill("#ql-t", "Pela metade");
  await p.locator("[onclick='dayGo(-1)']").first().focus();
  await p.keyboard.press("Enter");
  assert.equal(await p.inputValue("#ql-t"), "Pela metade");
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute("onclick")), "dayGo(-1)");
  await p.locator("#nav button").nth(1).focus();
  await p.keyboard.press("Enter");
  assert.ok(await p.evaluate(() => document.activeElement.matches("#nav .on")));
  await p.close();
});

test("tabela vazia: a mensagem aparece na tela e diz o que fazer", async () => {
  const p = await T.open("/index.html", null);
  for (const largura of [1366, 390]) {
    await p.setViewportSize({ width: largura, height: 800 });
    for (const k of ["diario", "ent"]) {
      await goTab(p, k);
      await p.evaluate((k) => ((Q[k] = "nada combina com isto"), refreshRows(k)), k);
      const c = await p.locator(".empty span").boundingBox();
      assert.ok(c.x >= 0 && c.x + c.width <= largura, `${k} em ${largura}: ${JSON.stringify(c)}`);
      await p.click(".empty button");
      assert.ok((await p.locator("#tb tr[data-i]").count()) > 0);
    }
  }
  await p.evaluate(() => {
    S.ent = [];
    draw();
  });
  assert.match(await p.locator(".empty").innerText(), /Nova linha/);
  await p.close();
});

test("celular: a aba atual fica visível, o registro vem antes das ferramentas e os filtros ficam recolhidos", async () => {
  const p = await T.open("/index.html", null);
  await p.setViewportSize({ width: 390, height: 844 });
  await goTab(p, "cfg");
  const aba = await p.locator("#nav .on").boundingBox();
  assert.ok(aba.x >= 0 && aba.x + aba.width <= 390, JSON.stringify(aba));
  assert.ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390);
  await goTab(p, "diario");
  assert.ok((await p.locator("#ql-h").boundingBox()).y < (await p.locator(".tbar").boundingBox()).y);
  assert.ok(await p.locator(".filters").isHidden());
  await p.click(".fd > summary");
  await p.fill(".search-field input", "a");
  assert.equal(await p.locator("#fn").innerText(), " (1 ativo)");
  await p.setViewportSize({ width: 1366, height: 800 });
  await p.waitForFunction(() => document.querySelector(".fd").open);
  await p.close();
});

test("filtros: aceitam mais de uma opção, combinam entre si e funcionam pelo teclado", async () => {
  const p = await T.open("/index.html", null);
  await goTab(p, "ent");
  const vistos = () => p.evaluate(() => filteredRows("ent").map((r) => [r.status, r.tipo]));
  const conta = (f) => p.evaluate(`S.ent.filter(${f}).length`);
  await p.click("#ms-ent-status > summary");
  const [a, b] = await p.evaluate(() => [...new Set(S.ent.map((e) => e.status))]);
  await p.locator("#ms-ent-status").getByLabel(a, { exact: true }).check();
  await p.locator("#ms-ent-status").getByLabel(b, { exact: true }).check();
  assert.equal((await vistos()).length, await conta(`(e) => ${JSON.stringify([a, b])}.includes(e.status)`));
  assert.equal(new Set((await vistos()).map((x) => x[0])).size, 2);
  assert.equal(await p.locator("#ms-ent-status > summary").innerText(), "2 selecionados");
  assert.match(await p.getAttribute("#ms-ent-status > summary", "aria-label"), /Status: 2 selecionados$/);
  // refazer a tela não fecha o menu nem perde o que foi marcado
  await p.evaluate(() => draw());
  assert.equal(await p.locator("#ms-ent-status input:checked").count(), 2);
  assert.ok(await p.locator("#ms-ent-status .msp").isVisible());
  await p.keyboard.press("Escape");
  assert.ok(await p.locator("#ms-ent-status .msp").isHidden());
  assert.equal(await p.evaluate(() => document.activeElement.id), "ms-ent-status-s");
  // outro filtro restringe, e abrir um fecha o outro
  await p.click("#ms-ent-status > summary");
  await p.click("#ms-ent-tipo > summary");
  assert.equal(await p.locator(".ms[open]").count(), 1);
  await p.locator("#ms-ent-tipo").getByLabel("HU", { exact: true }).check();
  assert.ok((await vistos()).every(([s, t]) => [a, b].includes(s) && t === "HU"));
  assert.equal(await p.locator("#fn").textContent(), " (2 ativos)");
  await p.locator("#ms-ent-tipo").getByLabel("HU", { exact: true }).uncheck();
  assert.equal(await p.locator("#fn").textContent(), " (1 ativo)");
  await p.click("text=Limpar filtros");
  assert.equal((await vistos()).length, await conta("() => true"));
  // "Atenção" e "Ata" também somam
  assert.ok(
    await p.evaluate(() => {
      const n = (v) => ((F.ent = { atencao: v }), filteredRows("ent").map((r) => r.uid));
      const x = n(["Sem prazo"]),
        y = n(["Sem link do Docs"]);
      F.diario = { ata: ["Com ata", "Sem ata"] };
      return (
        n(["Sem prazo", "Sem link do Docs"]).length === new Set([...x, ...y]).size &&
        filteredRows("diario").length === S.diario.length
      );
    }),
  );
  await p.close();
});

test("cronômetro no Diário: registro rápido, linha de hoje, linha antiga e esquecido ligado", async () => {
  const p = await T.open("/index.html", null);
  await goTab(p, "diario");
  const passa = (min) => p.evaluate((m) => ((S.tm.t0 -= m * 60e3), persist()), min);
  // meio-dia, para o teste não depender da hora em que roda
  await p.evaluate(() => {
    const agora = Date.now.bind(Date),
      dif = new Date(today + "T12:00").getTime() - agora();
    Date.now = () => agora() + dif;
  });
  const n = await p.evaluate(() => S.diario.length);
  // atividade avulsa
  const frente = await p.evaluate(() => FR[1]);
  await p.selectOption("#ql-f", frente);
  await p.fill("#ql-t", "Análise do funil");
  await p.click(".ql >> text=Cronômetro");
  assert.match(await p.locator("#tmr").innerText(), /Análise do funil/);
  await passa(30);
  await p.click("#tmr button");
  await p.waitForFunction((n) => S.diario.length === n + 1, n);
  const nova = await p.evaluate(() => S.diario[0]);
  assert.deepEqual([nova.atividade, nova.frente, nova.hReal], ["Análise do funil", frente, 0.5]);
  // a linha de hoje soma, e desfazer volta
  const linha = (uid) => p.locator(`#tb tr[data-i="${uid}"] [data-act="tm"]`);
  await linha(0).click();
  assert.equal(await p.locator("#tb .tmon").count(), 1);
  await passa(60);
  await p.locator("#tb .tmon").click();
  await p.waitForFunction(() => S.diario[0].hReal === 1.5);
  assert.equal(await p.locator("#tb .tmon").count(), 0);
  assert.equal(await p.evaluate(() => S.diario.length), n + 1);
  await p.evaluate(() => undo());
  assert.equal(await p.evaluate(() => S.diario[0].hReal), 0.5);
  // a linha de outro dia não muda: vira uma nova hoje, com o mesmo tipo
  const [i, antes] = await p.evaluate(() => {
    const i = S.diario.findIndex((r) => r.data < today && r.tipo === "Reunião");
    return [i, { ...S.diario[i] }];
  });
  await p.evaluate((i) => tmLinha(S.diario[i].uid), i);
  await passa(15);
  await p.evaluate(() => tmStop());
  const [hoje, velha] = await p.evaluate((u) => [S.diario[0], S.diario.find((r) => r.uid === u)], antes.uid);
  assert.deepEqual([hoje.tipo, hoje.atividade, hoje.hReal], ["Reunião", antes.atividade, 0.25]);
  assert.equal(velha.hReal, antes.hReal);
  assert.equal(hoje.data, await p.evaluate(() => today));
  // esquecido ligado: pergunta; desistir mantém ligado, 0 descarta
  const m = await p.evaluate(() => S.diario.length);
  await p.evaluate(() => tmLinha(S.diario[0].uid));
  await passa(14 * 60);
  await p.click("#tmr button");
  await p.keyboard.press("Escape");
  assert.ok(await p.locator("#tmr").isVisible());
  await p.click("#tmr button");
  await p.fill("#mdl-i", "0");
  await p.keyboard.press("Enter");
  await p.waitForFunction(() => document.getElementById("tmr").hidden);
  assert.equal(await p.evaluate(() => S.diario.length), m);
  await p.close();
});
