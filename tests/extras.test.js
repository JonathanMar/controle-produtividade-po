const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { setup, goTab, focusCell, cellSel } = require("./lib");
const MT_TXT = "Lançado no entregável";

const RAIZ = path.resolve(__dirname, "..");
let T;
test.before(async () => (T = await setup()));
test.after(async () => {
  console.log("ERROS DE CONSOLE:", T.errors);
  await T.close();
});

test("Rotina de hoje adiciona os atalhos do dia uma única vez", async () => {
  const p = await T.open("/index.html", null);
  await p.evaluate(() => {
    S.app.presets = [
      {
        n: "Daily",
        k: "daily",
        frente: S.cfg.fr[0].n,
        tipo: S.cfg.dt[0].n,
        a: "Daily de teste",
        h: 0.5,
        l: "https://example.com/sala",
        dias: [0, 1, 2, 3, 4, 5, 6],
      },
    ];
    save();
  });
  await goTab(p, "diario");
  const antes = await p.evaluate(() => S.diario.filter((r) => r.atividade === "Daily de teste").length);
  await p.getByRole("button", { name: /Rotina de hoje/ }).click();
  const depois = await p.evaluate(() => S.diario.filter((r) => r.atividade === "Daily de teste" && r.data === today));
  assert.equal(antes, 0);
  assert.equal(depois.length, 1);
  assert.equal(depois[0].link, "https://example.com/sala");
  assert.equal(depois[0].hReal, 0.5);
  await p.getByRole("button", { name: /Rotina de hoje/ }).click(); // segunda vez: não duplica
  assert.equal(
    await p.evaluate(() => S.diario.filter((r) => r.atividade === "Daily de teste" && r.data === today).length),
    1,
  );
  await p.evaluate(() => undo()); // desfazer remove o registro
  assert.equal(await p.evaluate(() => S.diario.filter((r) => r.atividade === "Daily de teste").length), 0);
  await p.close();
});

test("link dos itens: modelo com {id}, rejeita esquemas perigosos", async () => {
  const p = await T.open("/index.html", null);
  await p.evaluate(() => appUrl("https://exemplo.test/itens/{id}/ver"));
  assert.equal(await p.evaluate(() => itemUrl("4321")), "https://exemplo.test/itens/4321/ver");
  assert.equal(await p.evaluate(() => itemUrl("../x")), ""); // ID inválido não vira link
  await p.evaluate(() => appUrl("javascript:alert(1)"));
  assert.equal(await p.evaluate(() => S.app.urlItem), "https://exemplo.test/itens/{id}/ver"); // mantém o anterior
  await p.evaluate(() => appUrl(""));
  assert.equal(await p.evaluate(() => itemUrl("4321")), "");
  await p.close();
});

test("exportar e importar ajustes não mexem nos registros", async () => {
  const p = await T.open("/index.html", null);
  await p.evaluate(() => {
    S.app.urlItem = "https://exemplo.test/{id}";
    save();
  });
  const [dl] = await Promise.all([p.waitForEvent("download"), p.evaluate(() => expAjustes())]);
  const j = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
  assert.deepEqual(Object.keys(j), ["app"]);
  assert.equal(j.app.urlItem, "https://exemplo.test/{id}");
  // em outro "computador" (dados zerados e ajustes diferentes) o arquivo restaura só os ajustes
  const q = await T.open("/index.html", null);
  const n0 = await q.evaluate(() => S.diario.length);
  await q.evaluate((t) => {
    importText(t, "ajustes");
  }, JSON.stringify(j));
  await q.waitForSelector(".mdl #mdl-y");
  await q.click("#mdl-y");
  await q.waitForFunction(() => S.app.urlItem === "https://exemplo.test/{id}");
  assert.equal(await q.evaluate(() => S.diario.length), n0);
  await p.close();
  await q.close();
});

test("dashboard mostra esforço por produto", async () => {
  const p = await T.open("/index.html", null);
  await goTab(p, "dash");
  assert.match(await p.locator("#m").innerText(), /Esforço por produto/);
  await p.close();
});

test("nenhuma requisição sai do computador (offline por construção)", async () => {
  const p = await T.ctx.newPage();
  const externas = [];
  p.on("request", (r) => {
    const u = new URL(r.url());
    if (!["127.0.0.1", "localhost"].includes(u.hostname) && !["data:", "blob:", "about:"].includes(u.protocol))
      externas.push(r.url());
  });
  await p.goto(T.base + "/index.html");
  await p.waitForSelector("#nav button");
  for (const t of ["dash", "diario", "ent", "hier", "rel", "cfg"]) await goTab(p, t);
  await p.waitForTimeout(300);
  assert.deepEqual(externas, []);
  const csp = await p.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]').content);
  assert.match(csp, /connect-src 'self'/);
  await p.close();
});

test("PWA: manifesto válido, ícones existem e o app abre offline após a 1ª visita", async () => {
  const m = JSON.parse(fs.readFileSync(path.join(RAIZ, "manifest.webmanifest"), "utf8"));
  assert.ok(m.name && m.start_url && m.icons.length >= 3);
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(RAIZ, i.src)), "ícone ausente: " + i.src);
  assert.ok(fs.statSync(path.join(RAIZ, "sw.js")).size > 100);

  // service worker só roda em https:// ou localhost
  const base = T.base.replace("127.0.0.1", "localhost");
  const p = await T.ctx.newPage();
  await p.goto(base + "/index.html");
  await p.waitForSelector("#nav button");
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload(); // já controlada pelo service worker
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await T.ctx.setOffline(true);
  try {
    await p.reload();
    await p.waitForSelector("#nav button");
    assert.equal(await p.evaluate(() => document.title), "Controle de Produtividade | Product Owner");
  } finally {
    await T.ctx.setOffline(false);
  }
  await p.close();
});

test("H. real. (manual) conta como horas do dia em que foi cadastrada", async () => {
  const p = await T.open("/index.html", null);
  await goTab(p, "ent");
  const i = await p.evaluate(() => S.ent.findIndex((e) => !e.hReal && e.tipo == "HU"));
  assert.ok(i >= 0);
  const antes = await p.evaluate(() => {
    DD = today;
    return {
      hoje: stats()
        .D.filter((r) => r.data == today)
        .reduce((s, r) => s + r.hReal, 0),
      p: S.p0 + "|" + S.p1,
    };
  });
  await p.evaluate(() => {
    S.p0 = today;
    S.p1 = today;
  });
  await focusCell(p, i, "hReal");
  await p.keyboard.type("2,5");
  await p.keyboard.press("Enter");
  const e1 = await p.evaluate((i) => ({ h: S.ent[i].hReal, log: S.ent[i].hLog, tot: hrE(S.ent[i]) }), i);
  assert.equal(e1.h, 2.5);
  assert.equal(e1.tot, 2.5);
  assert.equal(e1.log.length, 1);
  assert.equal(e1.log[0].h, 2.5);
  const hoje = await p.evaluate(() => ({
    t: stats()
      .D.filter((r) => r.data == today)
      .reduce((s, r) => s + r.hReal, 0),
    hP: stats().hP,
    tipo: stats()
      .D.filter((r) => r.man)
      .map((r) => r.tipo),
  }));
  assert.equal(hoje.t, antes.hoje + 2.5); // entrou nas horas de hoje
  assert.equal(hoje.hP, hoje.t); // e no total do período
  assert.deepEqual(hoje.tipo, [MT_TXT]);
  // aparece no "Meu dia"
  await goTab(p, "dash");
  assert.match(await p.locator("#m").innerText(), /Inclui 2,5 h lançadas direto em Entregáveis/);
  // aumentar de novo soma no mesmo dia; diminuir desconta do lançamento mais recente
  await p.evaluate((i) => {
    applyEdit("ent", i, "hReal", 4);
  }, i);
  assert.deepEqual(await p.evaluate((i) => S.ent[i].hLog, i), [{ d: await p.evaluate(() => today), h: 4 }]);
  await p.evaluate((i) => {
    applyEdit("ent", i, "hReal", 1);
  }, i);
  assert.equal(await p.evaluate((i) => S.ent[i].hLog[0].h, i), 1);
  await p.evaluate((i) => {
    applyEdit("ent", i, "hReal", "");
  }, i);
  assert.deepEqual(await p.evaluate((i) => S.ent[i].hLog, i), []);
  // totais do entregável (manual + diário) não mudam de regra
  await p.evaluate((i) => {
    applyEdit("ent", i, "hReal", 3);
  }, i);
  assert.equal(await p.evaluate((i) => hrE(S.ent[i]) - hd(S.ent[i].uid), i), 3);
  // desfazer volta ao estado anterior, com o registro do dia junto
  await p.evaluate(() => {
    save();
    undo();
  });
  await p.close();
});

test("horas manuais: dados importados são validados e cópias não herdam o registro", async () => {
  const hoje = new Date().toISOString().slice(0, 10);
  const p = await T.open("/index.html", null);
  await p.evaluate(
    ([hoje]) => {
      const e = S.ent.find((x) => x.tipo == "HU");
      e.hReal = 2;
      e.hLog = [
        { d: "2026-01-05", h: 1 },
        { d: "<img src=x>", h: 9 },
        { d: hoje, h: -3 },
        null,
        { d: "2026-01-06", h: "x" },
        { d: "2026-01-07", h: 5 },
      ];
      norm();
    },
    [hoje],
  );
  const log = await p.evaluate(() => S.ent.find((x) => x.tipo == "HU").hLog);
  assert.deepEqual(log, [
    { d: "2026-01-05", h: 1 },
    { d: "2026-01-07", h: 1 },
  ]); // soma nunca passa das horas manuais (2)
  const copia = await p.evaluate(() => {
    const e = S.ent.find((x) => x.tipo == "HU");
    return cloneRow("ent", e);
  });
  assert.equal(copia.hReal, "");
  assert.deepEqual(copia.hLog, []);
  await p.close();
});

test("link dos itens: ajuste padrão da versão pessoal vale até a pessoa limpar o campo", async () => {
  const f = fs
    .readFileSync(process.env.APP_FILE || path.join(RAIZ, "index.html"), "utf8")
    .replace(
      /const APP_DEFAULTS = \{[^}]*\};/,
      'const APP_DEFAULTS = { urlItem: "https://exemplo.test/org/_workitems/edit/{id}", presets: null };',
    );
  assert.ok(f.includes("exemplo.test/org"));
  const tmp = path.join(require("os").tmpdir(), "po-pessoal-" + process.pid + ".html");
  fs.writeFileSync(tmp, f);
  const anterior = process.env.APP_FILE;
  process.env.APP_FILE = tmp;
  try {
    const T2 = await setup();
    // dados já salvos pela versão genérica (urlItem vazio) passam a ter o link padrão
    const antigo = {
      diario: [],
      ent: [{ uid: "a1", id: "77", tipo: "HU", status: "A fazer", titulo: "X" }],
      app: { urlItem: "", presets: null },
    };
    const p = await T2.open("/index.html", { "po-controle-v2": JSON.stringify(antigo) });
    assert.equal(await p.evaluate(() => itemUrl("77")), "https://exemplo.test/org/_workitems/edit/77");
    await goTab(p, "ent");
    assert.equal(
      await p.locator(cellSel(0, "id") + " a.lka").getAttribute("href"),
      "https://exemplo.test/org/_workitems/edit/77",
    );
    // limpar de propósito desliga e continua desligado depois de recarregar
    await p.evaluate(() => appUrl(""));
    await p.reload();
    assert.equal(await p.evaluate(() => itemUrl("77")), "");
    await p.close();
    await T2.close();
  } finally {
    if (anterior === undefined) delete process.env.APP_FILE;
    else process.env.APP_FILE = anterior;
    fs.rmSync(tmp, { force: true });
  }
});

test("visual: fontes embutidas, barra do dia, horas com vírgula e ícones sem emoji", async () => {
  const p = await T.open("/index.html", null);
  await p.evaluate(() => {
    DD = today;
    S.meta = 8;
    S.diario = S.diario.filter((r) => r.data != today);
    S.diario.push({
      data: today,
      frente: S.cfg.fr[0].n,
      tipo: S.cfg.dt[0].n,
      atividade: "Teste visual",
      hReal: 2.5,
      hPlan: "",
      planejada: "",
      eu: "",
    });
    S.diario.push({
      data: today,
      frente: S.cfg.fr[1].n,
      tipo: S.cfg.dt[0].n,
      atividade: "Outro",
      hReal: 1,
      hPlan: "",
      planejada: "",
      eu: "",
    });
    draw();
  });
  await p.evaluate(() => document.fonts.ready);
  const f = await p.evaluate(() => ({
    ui: document.fonts.check('400 15px "Livro Sans"'),
    num: document.fonts.check('600 20px "Livro Num"'),
    familia: getComputedStyle(document.body).fontFamily,
  }));
  assert.ok(f.ui && f.num, "as fontes embutidas precisam carregar sem rede");
  assert.match(f.familia, /Livro Sans/);
  // barra do dia: segmentos por frente, meta marcada e número em formato brasileiro
  const d = await p.evaluate(() => ({
    seg: document.querySelectorAll(".dfill i").length,
    aria: document.querySelector(".dbar").getAttribute("aria-label"),
    grande: document.querySelector(".hnum b").textContent,
    tick: !!document.querySelector(".tick") && !!document.querySelector(".tklab"),
  }));
  assert.equal(d.seg, 2);
  assert.equal(d.grande, "3,5");
  assert.match(d.aria, /^3,5 de 8 horas/);
  assert.ok(d.tick);
  // sem emoji na interface (ícones SVG), em todas as abas
  for (const t of ["dash", "diario", "ent", "hier", "rel", "cfg"]) {
    await goTab(p, t);
    const emoji = await p.evaluate(() =>
      (document.body.innerText.match(/\p{Extended_Pictographic}/gu) || []).filter((c) => c !== "⚠" && c !== "✓"),
    );
    assert.deepEqual(emoji, [], "emoji encontrado na aba " + t);
  }
  // ícones do sprite existem para todos os usos
  const falta = await p.evaluate(() =>
    [...new Set([...document.querySelectorAll("use")].map((u) => u.getAttribute("href")))].filter(
      (h) => !document.querySelector(h),
    ),
  );
  assert.deepEqual(falta, []);
  // a cabeça da tabela não quebra em várias linhas (regressão de layout)
  await goTab(p, "ent");
  assert.ok((await p.evaluate(() => document.querySelector("#tv thead tr").getBoundingClientRect().height)) < 50);
  await p.close();
});
