const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, goTab } = require("./lib");

/* Relatório para apresentar: números certos, só o que foi escolhido, e um PDF sem os botões do aplicativo. */
let T;
test.before(async () => (T = await setup()));
test.after(async () => {
  await T.close();
  assert.deepEqual(T.errors, []);
});

test("números, período anterior e seções batem com os registros", async () => {
  const p = await T.open("/index.html", null);
  await p.evaluate(() => {
    const E = (o) => ({ status: "A fazer", tipo: "HU", titulo: o.uid, ...o });
    const R = (data, hReal, o = {}) => ({ data, hReal, tipo: "Atividade", frente: FR[0], atividade: "x", ...o });
    S.pm = 3;
    S.p0 = "2026-03-01";
    S.p1 = "2026-03-31";
    S.ent = [
      E({ uid: "ep", tipo: "Epic", status: "Em andamento" }),
      E({ uid: "h1", pai: "ep", status: "Concluído", inicio: "2026-03-02", conclusao: "2026-03-10" }),
      E({ uid: "h2", pai: "ep", status: "Bloqueado", bloqueio: "Falta acesso" }),
      E({ uid: "h3", pai: "ep", status: "Cancelado" }),
    ];
    S.diario = [
      R("2026-03-03", 6, { eu: "h1" }),
      R("2026-03-04", 2, { tipo: "Reunião" }),
      R("2026-03-05", 4, { tipo: PA, atividade: "Médico" }),
      R("2026-02-28", 5),
      R("2026-01-31", 50),
    ];
    norm();
    tab = "rel";
    draw();
  });
  const t = await p.locator("#folha").innerText();
  assert.match(t, /8 horas trabalhadas em 2 dias, 25% em reuniões, com 1 entrega concluída/);
  assert.match(t, /antes: 5 h/);
  assert.match(t, /01\/02\/2026 a 28\/02\/2026/, "mês inteiro compara com mês inteiro");
  assert.match(t, /Falta acesso/);
  assert.match(t, /1 de 2/, "cancelado não conta no avanço");
  assert.doesNotMatch(
    t + (await p.inputValue("#rt")),
    /Médico|ausências/i,
    "ausência não vai para a coordenação sem querer",
  );
  await p.check("#rs-pausas");
  assert.match(await p.locator("#folha").innerText(), /4 h no período/);
  await p.uncheck("#rs-tempo");
  assert.equal(await p.locator(".fs-tempo").count(), 0);
  await p.close();
});

test("destaques ficam guardados por período e não executam HTML", async () => {
  const p = await T.open("/index.html", null);
  await goTab(p, "rel");
  await p.fill("#rl-d", "Primeiro <img src=x onerror=window.furou=1>\n- Segundo");
  await p.waitForFunction(() => /Segundo/.test(localStorage.getItem(KEY)));
  await p.reload();
  await goTab(p, "rel");
  assert.equal(await p.locator(".fn li").count(), 2);
  assert.equal(await p.locator("#folha img").count(), 0);
  assert.equal(await p.evaluate(() => window.furou), undefined);
  await p.click("text=Mês passado");
  assert.equal(await p.inputValue("#rl-d"), "");
  assert.ok(await p.evaluate(() => S.p0.endsWith("-01") && soma(S.p1, 1) === today.slice(0, 8) + "01"));
  await p.click("text=Semana passada");
  assert.ok(await p.evaluate(() => mon(S.p0) === S.p0 && days(S.p0, S.p1) === 6 && S.p1 < mon(today)));
  await p.click("text=Este mês");
  assert.match(await p.inputValue("#rl-d"), /Segundo/);
  await p.close();
});

test("impressão leva só a folha, e a cópia vai com tabelas e sem gráficos", async () => {
  const p = await T.open("/index.html", null);
  await goTab(p, "rel");
  await p.evaluate(() => {
    window.ClipboardItem = class {
      constructor(x) {
        this.x = x;
      }
    };
    Object.defineProperty(navigator, "clipboard", {
      value: { write: async ([i]) => (window.copiado = await i.x["text/html"].text()) },
    });
  });
  await p.click("text=Copiar formatado");
  await p.waitForFunction(() => window.copiado);
  const h = await p.evaluate(() => window.copiado);
  assert.match(h, /<table/);
  assert.match(h, /Horas trabalhadas: <b>/);
  assert.doesNotMatch(h, /fgr|fcs/);
  await p.emulateMedia({ media: "print" });
  assert.ok(await p.locator("#folha").isVisible());
  for (const x of ["#nav", ".rlp", ".per", "#ds-box", "#rt"]) assert.ok(await p.locator(x).first().isHidden(), x);
  await p.close();
});
