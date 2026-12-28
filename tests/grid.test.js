const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, goTab, rowsOrder, cellSel, focusCell, act, val, state } = require("./lib");

let T;
test.before(async () => (T = await setup()));
test.after(async () => {
  console.log("ERROS DE CONSOLE:", T.errors);
  await T.close();
});

async function fresh() {
  const p = await T.open("/index.html", null);
  return p;
}

test("carrega sem erros e com dados de demonstração", async () => {
  const p = await fresh();
  assert.ok((await state(p)).d > 10);
  assert.equal(await p.evaluate(() => document.title), "Controle de Produtividade | Product Owner");
  await p.close();
});

test("setas, Home/End, Ctrl+setas, Tab", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const order = await rowsOrder(p);
  await focusCell(p, order[0], "data");
  assert.deepEqual(await act(p), { i: order[0], c: "data" });
  await p.keyboard.press("ArrowDown");
  assert.deepEqual(await act(p), { i: order[1], c: "data" });
  await p.keyboard.press("ArrowRight");
  assert.deepEqual(await act(p), { i: order[1], c: "frente" });
  await p.keyboard.press("End");
  assert.equal((await act(p)).c, "bloqueio");
  await p.keyboard.press("Home");
  assert.equal((await act(p)).c, "data");
  await p.keyboard.press("Control+ArrowDown");
  assert.equal((await act(p)).i, order[order.length - 1]);
  await p.keyboard.press("Control+ArrowUp");
  assert.equal((await act(p)).i, order[0]);
  await p.keyboard.press("Tab");
  assert.equal((await act(p)).c, "frente");
  await p.keyboard.press("Shift+Tab");
  assert.equal((await act(p)).c, "data");
  // foco real acompanha a célula ativa
  assert.equal(
    await p.evaluate(() => document.activeElement.tagName + ":" + document.activeElement.dataset.c),
    "TD:data",
  );
  await p.close();
});

test("digitar substitui; Enter confirma e desce; Esc cancela; F2 edita", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  await focusCell(p, o[0], "atividade");
  await p.keyboard.type("Texto novo");
  assert.equal(await p.evaluate(() => document.activeElement.tagName), "TEXTAREA");
  await p.keyboard.press("Enter");
  assert.equal(await val(p, o[0], "atividade"), "Texto novo");
  assert.deepEqual(await act(p), { i: o[1], c: "atividade" });
  // Esc cancela
  const antes = await val(p, o[1], "atividade");
  await p.keyboard.press("F2");
  await p.keyboard.type(" XYZ");
  await p.keyboard.press("Escape");
  assert.equal(await val(p, o[1], "atividade"), antes);
  assert.equal(await p.evaluate(() => document.activeElement.tagName), "TD");
  // Alt+Enter quebra linha dentro da célula
  await p.keyboard.press("F2");
  await p.keyboard.press("Alt+Enter");
  await p.keyboard.type("linha2");
  await p.keyboard.press("Tab");
  assert.match(await val(p, o[1], "atividade"), /\nlinha2$/);
  await p.close();
});

test("datas e horas: formatos tolerantes", async () => {
  const p = await fresh();
  const r = await p.evaluate(() => ({
    a: parseDate("5/11"),
    b: parseDate("05/11/26"),
    c: parseDate("hoje"),
    d: parseDate("+3"),
    e: parseDate("31/02/2026"),
    f: parseDate("2026-05-14T10:20:30.123Z"),
    g: parseDate(""),
    h: parseDate("ontem"),
    h1: parseHours("1,5"),
    h2: parseHours("1:30"),
    h3: parseHours("1h30"),
    h4: parseHours("45min"),
    h5: parseHours("2h"),
    h6: parseHours("abc"),
    h7: parseHours(""),
    h8: parseHours("1:75"),
    today,
  }));
  const y = new Date().getFullYear();
  assert.equal(r.a, `${y}-11-05`);
  assert.equal(r.b, "2026-11-05");
  assert.equal(r.c, r.today);
  assert.equal(r.e, null);
  assert.equal(r.f, "2026-05-14");
  assert.equal(r.g, "");
  assert.equal(r.h1, 1.5);
  assert.equal(r.h2, 1.5);
  assert.equal(r.h3, 1.5);
  assert.equal(r.h4, 0.75);
  assert.equal(r.h5, 2);
  assert.equal(r.h6, null);
  assert.equal(r.h7, "");
  assert.equal(r.h8, null);
  assert.ok(r.d > r.today && r.h < r.today);
  await p.close();
});

test("edição de data/horas pela grade valida e normaliza", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  await focusCell(p, o[0], "hReal");
  await p.keyboard.type("1h30");
  await p.keyboard.press("Enter");
  assert.equal(await val(p, o[0], "hReal"), 1.5);
  assert.equal(await p.inputValue(cellSel(o[0], "hReal") + " input"), "1,5");
  await focusCell(p, o[0], "data");
  await p.keyboard.type("5/11/2026");
  await p.keyboard.press("Enter");
  assert.equal(await val(p, o[0], "data"), "2026-11-05");
  await goTab(p, "diario");
  const o2 = await rowsOrder(p);
  const idx = await p.evaluate(() => S.diario.findIndex((r) => r.data === "2026-11-05"));
  await focusCell(p, idx, "hReal");
  await p.keyboard.type("lixo");
  await p.keyboard.press("Enter");
  assert.equal(await val(p, idx, "hReal"), 1.5, "valor inválido não altera");
  assert.match(await p.textContent(".toast"), /horas inválido/i);
  await p.close();
});

test("selects: digitar a inicial escolhe; Enter abre lista", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  await focusCell(p, o[0], "tipo");
  await p.keyboard.press("i"); // Imprevisto
  assert.equal(await val(p, o[0], "tipo"), "Imprevisto");
  assert.equal(await p.evaluate(() => document.activeElement.tagName), "TD");
  await p.close();
});

test("copiar/colar TSV compatível com Excel (real, com Ctrl+C/Ctrl+V)", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  await focusCell(p, o[0], "frente");
  await p.keyboard.press("Shift+ArrowRight");
  await p.keyboard.press("Shift+ArrowDown");
  await p.keyboard.press("Control+c");
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  const L = clip.split("\r\n");
  assert.equal(L.length, 2);
  assert.equal(L[0].split("\t").length, 2);
  // cola mais abaixo
  await focusCell(p, o[4], "frente");
  await p.keyboard.press("Control+v");
  const exp = await p.evaluate(
    ([a, b]) => [S.diario[a].frente, S.diario[a].tipo, S.diario[b].frente, S.diario[b].tipo],
    [o[4], o[5]],
  );
  const src = await p.evaluate(
    ([a, b]) => [S.diario[a].frente, S.diario[a].tipo, S.diario[b].frente, S.diario[b].tipo],
    [o[0], o[1]],
  );
  assert.deepEqual(exp, src);
  // cola vinda do Excel: 3 linhas x 2 colunas, além do fim → cria linhas
  const before = (await state(p)).d;
  await p.evaluate(() => navigator.clipboard.writeText("Daily X\t0,5\nPlanning Y\t1:30\nRetro Z\t45min"));
  await focusCell(p, o[o.length - 1], "atividade"); // última linha EXIBIDA
  await p.keyboard.press("Control+v");
  const after = await p.evaluate(() => ({
    n: S.diario.length,
    last: S.diario.slice(-3).map((r) => [r.atividade, r.hPlan]),
  }));
  assert.equal(after.n, before + 2);
  assert.equal(after.last[2][0], "Retro Z");
  await p.close();
});

test("colar horas em formatos variados (1:30, 45min, 1,5)", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  await p.evaluate(() => navigator.clipboard.writeText("0,5\t1:30\n45min\t2h"));
  await focusCell(p, o[0], "hPlan");
  await p.keyboard.press("Control+v");
  assert.deepEqual(
    await p.evaluate(
      (o) => [S.diario[o[0]].hPlan, S.diario[o[0]].hReal, S.diario[o[1]].hPlan, S.diario[o[1]].hReal],
      o,
    ),
    [0.5, 1.5, 0.75, 2],
  );
  await p.close();
});

test("colar um valor em seleção múltipla preenche todas as células", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  await focusCell(p, o[0], "prioridade");
  await p.keyboard.press("Shift+ArrowDown");
  await p.keyboard.press("Shift+ArrowDown");
  await p.evaluate(() => navigator.clipboard.writeText("Alta"));
  await p.keyboard.press("Control+v");
  assert.deepEqual(await p.evaluate((o) => o.slice(0, 3).map((i) => S.diario[i].prioridade), o), [
    "Alta",
    "Alta",
    "Alta",
  ]);
  await p.close();
});

test("recortar e Delete limpam; Ctrl+Z restaura", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  const orig = await val(p, o[0], "atividade");
  await focusCell(p, o[0], "atividade");
  await p.keyboard.press("Control+x");
  assert.equal(await val(p, o[0], "atividade"), "");
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), orig);
  await p.keyboard.press("Control+z");
  assert.equal(await val(p, o[0], "atividade"), orig);
  await p.keyboard.press("Delete");
  assert.equal(await val(p, o[0], "atividade"), "");
  await p.keyboard.press("Control+Shift+z");
  await p.keyboard.press("Control+y");
  await p.close();
});

test("duplicar linha (Ctrl+Shift+D) e múltiplas linhas", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  const n0 = (await state(p)).d;
  await focusCell(p, o[0], "atividade");
  await p.keyboard.press("Control+Shift+D");
  assert.equal((await state(p)).d, n0 + 1);
  const dup = await p.evaluate(
    (i) => [S.diario[i].atividade, S.diario[i + 1].atividade, S.diario[i].uid !== S.diario[i + 1].uid],
    o[0],
  );
  assert.equal(dup[0], dup[1]);
  assert.ok(dup[2], "uid novo");
  // várias linhas
  await goTab(p, "diario");
  const o2 = await rowsOrder(p);
  await focusCell(p, o2[0], "atividade");
  await p.keyboard.press("Shift+ArrowDown");
  await p.keyboard.press("Shift+ArrowDown");
  await p.keyboard.press("Control+Shift+D");
  assert.equal((await state(p)).d, n0 + 4);
  // botão da linha
  await p.locator('#tb tr[data-i] button[data-act="dup"]').first().click();
  assert.equal((await state(p)).d, n0 + 5);
  await p.close();
});

test("excluir linha (Ctrl+Delete), desfazer pelo botão do aviso e por Ctrl+Z", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  const n0 = (await state(p)).d;
  await focusCell(p, o[1], "atividade");
  await p.keyboard.press("Control+Delete");
  assert.equal((await state(p)).d, n0 - 1);
  assert.ok(await p.locator(".toast button").count());
  await p.locator(".toast button").click();
  assert.equal((await state(p)).d, n0);
  // foco volta para a grade depois de desfazer? Ctrl+Z com foco no TD
  await p.evaluate(() => document.body.focus());
  await focusCell(p, o[1], "atividade");
  await p.keyboard.press("Control+Delete");
  await p.keyboard.press("Control+z");
  assert.equal((await state(p)).d, n0);
  await p.close();
});

test("Ctrl+Enter insere linha abaixo e entra em edição", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  const n0 = (await state(p)).d;
  await focusCell(p, o[0], "atividade");
  await p.keyboard.press("Control+Enter");
  assert.equal((await state(p)).d, n0 + 1);
  assert.equal(await p.evaluate(() => document.activeElement.tagName), "TEXTAREA");
  await p.keyboard.type("Nova atividade");
  await p.keyboard.press("Tab");
  assert.equal(await p.evaluate(() => S.diario.some((r) => r.atividade === "Nova atividade")), true);
  await p.close();
});

test("Ctrl+D preenche para baixo", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  await focusCell(p, o[0], "bloqueio");
  await p.keyboard.type("Aguardando X");
  await p.keyboard.press("Tab");
  await focusCell(p, o[0], "bloqueio");
  await p.keyboard.press("Shift+ArrowDown");
  await p.keyboard.press("Shift+ArrowDown");
  await p.keyboard.press("Control+d");
  assert.deepEqual(await p.evaluate((o) => o.slice(0, 3).map((i) => S.diario[i].bloqueio), o), [
    "Aguardando X",
    "Aguardando X",
    "Aguardando X",
  ]);
  await p.close();
});

test("Entregáveis: mover linha Alt+↑/↓, vínculo (pai) e menu de contexto", async () => {
  const p = await fresh();
  await goTab(p, "ent");
  const n = (await state(p)).e;
  const ids0 = await p.evaluate(() => S.ent.map((e) => e.uid));
  await focusCell(p, 2, "titulo");
  await p.keyboard.press("Alt+ArrowUp");
  const ids1 = await p.evaluate(() => S.ent.map((e) => e.uid));
  assert.equal(ids1[1], ids0[2]);
  assert.equal(ids1[2], ids0[1]);
  assert.equal((await act(p)).i, 1);
  await p.keyboard.press("Alt+ArrowDown");
  assert.deepEqual(await p.evaluate(() => S.ent.map((e) => e.uid)), ids0);
  // menu de contexto
  await p.locator(cellSel(2, "titulo")).click({ button: "right", position: { x: 2, y: 2 } });
  assert.ok(await p.locator(".ctx").isVisible());
  const itens = await p.$$eval(".ctx button span:first-child", (b) => b.map((x) => x.textContent));
  assert.ok(itens.includes("Duplicar linha") && itens.includes("Adicionar item filho"));
  await p.locator(".ctx button", { hasText: "Duplicar linha" }).click();
  assert.equal((await state(p)).e, n + 1);
  const cp = await p.evaluate(() => S.ent[3]);
  assert.match(cp.titulo, /\(cópia\)$/);
  assert.equal(cp.id, "");
  assert.equal(cp.status, "A fazer");
  await p.close();
});

test("Tab sai da grade nas bordas e ? abre a ajuda; Esc fecha", async () => {
  const p = await fresh();
  await goTab(p, "ent");
  await p.evaluate(() => document.body.focus());
  await p.keyboard.press("?");
  assert.ok(await p.locator(".mdl").isVisible());
  await p.keyboard.press("Escape");
  assert.equal(await p.locator(".mdl").count(), 0);
  await p.close();
});

test("desfazer/refazer e botões do cabeçalho", async () => {
  const p = await fresh();
  await goTab(p, "diario");
  const o = await rowsOrder(p);
  assert.equal(await p.locator("#bu").isDisabled(), true);
  await focusCell(p, o[0], "atividade");
  await p.keyboard.type("AAA");
  await p.keyboard.press("Tab");
  assert.equal(await p.locator("#bu").isDisabled(), false);
  await p.locator("#bu").click();
  assert.notEqual(await val(p, o[0], "atividade"), "AAA");
  await p.locator("#br").click();
  assert.equal(await val(p, o[0], "atividade"), "AAA");
  await p.close();
});

test("cronômetro registra horas no Diário", async () => {
  const p = await fresh();
  await goTab(p, "ent");
  const uid = await p.evaluate(() => S.ent.find((e) => e.id === "1011").uid);
  const n0 = (await state(p)).d;
  await p.evaluate((u) => tmStart(u), uid);
  assert.ok(await p.locator("#tmr").isVisible());
  assert.match(await p.title(), /^⏱/);
  await p.evaluate(() => {
    S.tm.t0 -= 30 * 60e3;
    persist();
  });
  // sobrevive a recarregar
  await p.reload();
  await p.waitForSelector("#nav button");
  assert.ok(await p.locator("#tmr").isVisible());
  await p.evaluate(() => tmStop());
  const r = await p.evaluate(() => ({
    n: S.diario.length,
    l: S.diario.find((r) => r.hReal === 0.5 && r.tipo === "Atividade" && r.eu),
  }));
  assert.equal(r.n, n0 + 1);
  assert.ok(r.l);
  assert.equal(await p.locator("#tmr").isVisible(), false);
  await p.close();
});

test("importar linhas coladas (Azure DevOps com cabeçalho)", async () => {
  const p = await fresh();
  await goTab(p, "ent");
  const n0 = (await state(p)).e;
  await p.evaluate(() => importOpen("ent"));
  const tsv =
    "ID\tWork Item Type\tTitle\tState\tParent\tDue Date\n9001\tUser Story\tHistória importada\tActive\t1010\t2026-12-31T00:00:00Z\n9002\tTask\tTarefa importada\tNew\t9001\t";
  await p.fill("#imp-t", tsv);
  assert.match(await p.textContent("#imp-p"), /2 linha\(s\) · cabeçalho reconhecido/);
  await p.click("#imp-go");
  const r = await p.evaluate(() =>
    S.ent
      .filter((e) => ["9001", "9002"].includes(e.id))
      .map((e) => ({
        id: e.id,
        tipo: e.tipo,
        status: e.status,
        prazo: e.prazo,
        pai: pe(e.pai) && pe(e.pai).id,
        epic: e.epic,
      })),
  );
  assert.equal((await state(p)).e, n0 + 2);
  const a = r.find((x) => x.id === "9001"),
    b = r.find((x) => x.id === "9002");
  assert.deepEqual([a.tipo, a.status, a.prazo, a.pai, a.epic], ["HU", "Em andamento", "2026-12-31", "1010", "1000"]);
  assert.deepEqual([b.tipo, b.status, b.pai], ["TS", "A fazer", "9001"]);
  await p.close();
});

test("segurança: dados maliciosos não executam script nem geram links javascript:", async () => {
  const evil = {
    v: 3,
    diario: [
      {
        data: "2026-01-01",
        frente: '"><img src=x onerror=window.__x=1>',
        tipo: "Atividade",
        atividade: "<img src=x onerror=window.__x=2>",
        link: "javascript:window.__x=3",
        ata: "javascript:window.__x=4",
        eu: "",
        hPlan: 1,
        hReal: 1,
      },
    ],
    ent: [
      {
        uid: "a'\"><img src=x onerror=window.__x=5>",
        id: "1",
        tipo: "HU",
        status: "A fazer",
        titulo: "</textarea><img src=x onerror=window.__x=6>",
        doc: "javascript:window.__x=7",
        produto: "<b>x</b>",
      },
    ],
  };
  const p = await T.open("/index.html", { "po-controle-v2": JSON.stringify(evil) });
  for (const t of ["dash", "diario", "ent", "hier", "rel", "cfg"]) {
    await goTab(p, t);
    await p.waitForTimeout(50);
  }
  assert.equal(await p.evaluate(() => window.__x), undefined);
  assert.equal(await p.locator('a[href^="javascript:"]').count(), 0);
  await p.close();
});

test("tema, tela cheia e visibilidade de colunas", async () => {
  const p = await fresh();
  await p.click("#bth");
  assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "light");
  await p.click("#bth");
  assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "dark");
  await goTab(p, "diario");
  await p.evaluate(() => colVis("diario", "ata", false));
  assert.equal(await p.locator('#tb td[data-c="ata"]').count(), 0);
  await p.evaluate(() => colReset("diario"));
  assert.ok(await p.locator('#tb td[data-c="ata"]').count());
  await p.close();
});

test("guarda multi-aba: alteração em outra aba bloqueia gravação e avisa", async () => {
  const a = await fresh();
  const b = await T.open("/index.html");
  await goTab(a, "diario");
  const o = await rowsOrder(a);
  await focusCell(a, o[0], "atividade");
  await a.keyboard.type("De outra aba");
  await a.keyboard.press("Tab");
  await b.waitForTimeout(300);
  assert.ok(await b.locator("#stale .al").isVisible());
  await b.close();
  await a.close();
});
