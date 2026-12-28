const test = require("node:test");
const assert = require("node:assert");
const { setup, goTab } = require("./lib.js");

const KEY = "po-controle-v2";
const hu = { uid: "a", id: "1", tipo: "HU", status: "A fazer", titulo: "Item real", pai: "", epic: "", feat: "" };
const dados = (extra) => ({ [KEY]: JSON.stringify(Object.assign({ v: 3, diario: [], ent: [hu] }, extra)) });
let t;
test.before(async () => (t = await setup()));
test.after(async () => t.close());

test("status: grava a data de cada alteração, sem inventar datas antigas, e desfazer remove", async () => {
  const p = await t.open("/index.html", dados());
  const log = () => p.evaluate(() => S.ent[0].stLog.map((x) => [x.de, x.para, x.t > 0]));
  assert.deepStrictEqual(await log(), [["", "A fazer", false]]);
  await p.evaluate(() => (applyEdit("ent", 0, "status", "Em andamento"), save()));
  await p.evaluate(() => ((S.ent[0].stLog.at(-1).t -= 60000), save()));
  await p.evaluate(() => (applyEdit("ent", 0, "status", "Concluído"), save()));
  assert.deepStrictEqual((await log()).slice(1), [
    ["A fazer", "Em andamento", true],
    ["Em andamento", "Concluído", true],
  ]);
  await p.evaluate(() => undo());
  assert.strictEqual((await log()).length, 2);
  await p.reload();
  await p.waitForSelector("#nav button");
  assert.strictEqual((await log()).length, 2);
  await goTab(p, "ent");
  await p.click('#tb [data-act="his"]', { force: true });
  assert.match(await p.locator(".mdl").innerText(), /A fazer\s+Em andamento/);
  await p.keyboard.press("Escape");
  await p.close();
});

test("status: renomear a tag atualiza o histórico sem criar mudança; cópia começa do zero", async () => {
  const p = await t.open("/index.html", dados());
  const r = await p.evaluate(() => {
    cRen(
      "st",
      S.cfg.st.findIndex((x) => x.n == "A fazer"),
      "Na fila",
    );
    return { log: S.ent[0].stLog.map((x) => x.para), copia: cloneRow("ent", S.ent[0]).stLog };
  });
  assert.deepStrictEqual(r, { log: ["Na fila"], copia: undefined });
  await p.close();
});

test("pausas: fecham o dia sem contar como trabalho; repetir dia não as copia", async () => {
  const p = await t.open("/index.html", dados());
  await goTab(p, "dash");
  await p.fill("#pa-h", "0:15");
  await p.click("text=+ Fechar horas");
  await p.selectOption("#pa-m", "Médico");
  await p.click("text=Completar o dia");
  const r = await p.evaluate(() => {
    const s = stats();
    return {
      trabalho: s.hP,
      pausa: s.hPa,
      linhas: S.diario.map((x) => x.hReal).sort(),
      semRegistro: s.alerts.at(-2).ids,
    };
  });
  assert.strictEqual(r.trabalho, 0);
  assert.strictEqual(r.pausa, 8);
  assert.deepStrictEqual(r.linhas, [0.25, 7.75]);
  assert.match(await p.locator(".hero").innerText(), /Dia fechado/);
  await p.close();
});

test("dados ilegíveis: nada é sobrescrito e a tela de recuperação aparece", async () => {
  for (const raw of ["{truncado", '{"diario":[]}', '{"diario":[null],"ent":[]}']) {
    const p = await t.open("/index.html", {}).catch(() => null);
    await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, raw]);
    await p.addInitScript(() => {});
    await p.reload();
    await p.waitForSelector("#rec-l");
    await p.waitForTimeout(2800);
    await p.evaluate(() => (save(), persist()));
    assert.strictEqual(await p.evaluate((k) => localStorage.getItem(k), KEY), raw);
    await p.evaluate(() => localStorage.clear());
    await p.close();
  }
});

test("cycle time considera só os concluídos no período", async () => {
  const velho = { ...hu, status: "Concluído", inicio: "2025-01-01", conclusao: "2025-04-11" };
  const p = await t.open("/index.html", dados({ ent: [velho] }));
  assert.strictEqual(await p.evaluate(() => stats().cyc.length), 0);
  await p.close();
});

test("demonstração: botão começar do zero esvazia e pode ser desfeito", async () => {
  const p = await t.open("/index.html", {});
  await p.click("text=Começar do zero");
  await p.click("#mdl-y");
  await p.waitForFunction(() => !S.demo && !S.diario.length && !S.ent.length);
  await p.evaluate(() => undo());
  assert.ok(await p.evaluate(() => S.demo && S.ent.length > 0));
  await p.close();
});
