const test = require("node:test");
const assert = require("node:assert/strict");
const AXE = require("fs").readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const { setup, goTab } = require("./lib");

/* Busca de entregável, pausas configuráveis e feriados. */
let T;
test.before(async () => (T = await setup()));
test.after(async () => {
  await T.close();
  assert.deepEqual(T.errors, []);
});

const KEY = "po-controle-v2";
const item = (uid, id, tipo, titulo, mais = {}) => ({ uid, id, tipo, titulo, status: "A fazer", ...mais });
const dados = (mais = {}) => ({
  [KEY]: JSON.stringify({
    diario: [{ uid: "d1", data: "2026-01-05", tipo: "Atividade", atividade: "Trabalho", eu: "", hReal: 1 }],
    ent: [
      item("e1", "100", "Epic", "Cobrança"),
      item("e2", "2001", "HU", "Emissão de boleto", { pai: "e1" }),
      item("e3", "2002", "HU", "Segunda via da fatura", { pai: "e1" }),
      item("e4", "2003", "TS", "Boleto: fila de emissão", { status: "Concluído" }),
      item("e5", "3001", "Bug", "<b>Erro</b> no login"),
    ],
    ...mais,
  }),
});

test("busca: acha por nome sem acento, número, tipo e pai; os abertos vêm antes", async () => {
  const p = await T.open("/index.html", dados());
  const acha = (q) => p.evaluate((q) => achaLista(q).map((e) => e.uid), q);
  assert.deepEqual(await acha("emissao BOLETO"), ["e2", "e4"]);
  assert.deepEqual(await acha("2002"), ["e3"]);
  assert.deepEqual(await acha("#2002"), ["e3"]);
  assert.deepEqual(await acha("hu cobranca"), ["e2", "e3"]);
  assert.deepEqual(await acha("bug"), ["e5"]);
  assert.deepEqual(await acha("nada disso"), []);
  await p.close();
});

test("registrar horas: clicar, digitar e Enter escolhem o entregável; Escape não muda nada", async () => {
  const p = await T.open("/index.html", dados());
  await p.click(".ach");
  await p.keyboard.type("login");
  assert.equal(await p.locator(".ao").count(), 1);
  assert.equal(await p.locator(".ao b").count(), 0, "o título entra como texto");
  await p.evaluate(AXE);
  const v = await p.evaluate(async () => (await axe.run(".acha")).violations.map((x) => x.id));
  assert.deepEqual(v, []);
  await p.keyboard.press("Enter");
  assert.equal(await p.inputValue("#ql-e"), "e5");
  assert.ok(await p.locator("#ql-f").isHidden());
  // pelo teclado: a primeira letra no campo já abre a busca
  await p.focus("#ql-e");
  await p.keyboard.type("fatura");
  assert.equal(await p.inputValue("#ac-q"), "fatura");
  await p.keyboard.press("Escape");
  assert.equal(await p.inputValue("#ql-e"), "e5");
  assert.equal(await p.evaluate(() => document.activeElement.id), "ql-e");
  // um item concluído também pode ser escolhido, e não se perde quando a tela é refeita
  await p.click(".ach");
  await p.keyboard.type("fila");
  await p.keyboard.press("Enter");
  await p.evaluate(() => draw());
  assert.equal(await p.inputValue("#ql-e"), "e4");
  await p.fill("#ql-h", "1");
  await p.press("#ql-h", "Enter");
  await p.waitForFunction(() => S.diario[0].eu === "e4");
  await p.close();
});

test("ao descrever a atividade, sugere os entregáveis parecidos", async () => {
  const p = await T.open("/index.html", dados());
  await p.fill("#ql-t", "Reunião com o time sobre a emissão do boleto");
  assert.deepEqual(await p.locator("#ql-s button").allInnerTexts(), ["HU #2001 Emissão de boleto"]);
  await p.click("#ql-s button");
  assert.equal(await p.inputValue("#ql-e"), "e2");
  assert.ok(await p.locator("#ql-s").isHidden());
  await p.close();
});

test("tabelas: a célula de vínculo abre a busca, e o pai não aceita o próprio item", async () => {
  const p = await T.open("/index.html", dados());
  await goTab(p, "diario");
  await p.click('#tb td[data-c="eu"]');
  await p.keyboard.type("segunda via");
  await p.keyboard.press("Enter");
  assert.equal(await p.evaluate(() => S.diario[0].eu), "e3");
  assert.equal(await p.evaluate(() => document.activeElement.dataset.c), "eu", "a tabela retoma o foco");
  await p.keyboard.type("b"); // digitar na célula também abre
  assert.equal(await p.inputValue("#ac-q"), "b");
  await p.keyboard.press("Escape");
  await goTab(p, "ent");
  await p.click('#tb tr[data-i="0"] td[data-c="pai"]');
  assert.deepEqual((await p.locator(".ao .an1").allInnerTexts()).sort(), [
    "#2003 Boleto: fila de emissão",
    "#3001 <b>Erro</b> no login",
  ]);
  await p.keyboard.press("Escape");
  await p.close();
});

test("celular: a busca cabe na tela e fecha tocando fora", async () => {
  const p = await T.open("/index.html", dados());
  await p.setViewportSize({ width: 390, height: 800 });
  await p.click(".ach");
  const b = await p.locator(".acha").boundingBox();
  assert.ok(b.x >= 0 && b.x + b.width <= 390 && b.y + b.height < 480, JSON.stringify(b));
  await p.mouse.click(200, 700);
  assert.equal(await p.locator(".acha").count(), 0);
  await p.close();
});

test("pausas: as de Configuração valem no registro e na rotina", async () => {
  const p = await T.open("/index.html", dados());
  await p.evaluate(() => (today = "2026-12-30"));
  assert.equal(await p.evaluate(() => "pausas" in S.app || "fer" in S.app), false, "abrir não muda os dados");
  await goTab(p, "cfg");
  await p.fill(".cal .cl:nth-of-type(1) .ch", "0:20");
  await p.press(".cal .cl:nth-of-type(1) .ch", "Tab");
  await p.locator(".cal .cl").first().getByLabel("Rotina").check();
  await p.click("text=+ Nova pausa");
  await p.keyboard.type("Almoço");
  await p.keyboard.press("Tab");
  const L = await p.evaluate(() => S.app.pausas.map((x) => [x.n, Math.round(x.h * 60), x.rot]));
  assert.deepEqual(L[0], ["Café da manhã", 20, true]);
  assert.deepEqual(L.at(-1), ["Almoço", 15, false]);
  await goTab(p, "dash");
  assert.equal(await p.inputValue("#pa-h"), "0:20");
  await p.selectOption("#pa-m", "Almoço");
  assert.equal(await p.inputValue("#pa-h"), "0:15");
  await p.evaluate(() => routine());
  assert.equal(await p.evaluate(() => S.diario.filter((r) => isPa(r) && r.atividade == "Café da manhã").length), 1);
  await p.evaluate(() => routine());
  assert.equal(await p.evaluate(() => S.diario.filter(isPa).length), 1, "não repete");
  await p.close();
});

test("feriados: datas nacionais certas, e dia de feriado não conta como dia útil", async () => {
  const p = await T.open("/index.html", dados());
  // conferidas com a lista pública da BrasilAPI
  const r = await p.evaluate(() =>
    ["2024-03-29", "2025-03-04", "2026-06-04", "2027-02-08", "2030-04-19", "2023-11-20", "2026-12-24"].map(feriado),
  );
  assert.deepEqual(r, [
    "Sexta-feira Santa",
    "Carnaval (terça)",
    "Corpus Christi",
    "Carnaval (segunda)",
    "Sexta-feira Santa",
    "",
    "",
  ]);
  const uteis = () => p.evaluate(() => ((today = "2026-12-30"), wdays("2026-12-21", "2026-12-27")));
  assert.deepEqual(await uteis(), ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"]);
  await goTab(p, "cfg");
  await p.fill("#fe-d", "2025-12-24");
  await p.fill("#fe-n", "Véspera <i>");
  await p.check("#fe-a");
  await p.click("text=+ Adicionar feriado");
  assert.equal(await p.locator(".cal i").count(), 0);
  assert.deepEqual(await uteis(), ["2026-12-21", "2026-12-22", "2026-12-23"], "repete todo ano");
  await p.locator('.fl input[value="Natal"]').uncheck();
  assert.ok((await uteis()).includes("2026-12-25"), "desmarcado volta a ser dia útil");
  await p.evaluate(() => ((DD = "2026-12-24"), (tab = "dash"), draw()));
  assert.match(await p.locator(".hero .st").innerText(), /Feriado: Véspera/);
  await p.reload();
  assert.equal(await p.evaluate(() => feriado("2026-12-24")), "Véspera <i>", "fica guardado");
  await goTab(p, "cfg");
  await p.click('.cal [aria-label="Excluir Véspera <i>"]');
  assert.equal(await p.evaluate(() => feriado("2026-12-24")), "");
  await p.getByLabel("Usar os feriados nacionais").uncheck();
  assert.equal(await p.evaluate(() => feriado("2026-09-07")), "");
  await p.close();
});
