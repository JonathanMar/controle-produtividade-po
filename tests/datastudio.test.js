const test = require("node:test");
const assert = require("node:assert");
const { setup } = require("./lib.js");

let t;
test.before(async () => (t = await setup()));
test.after(async () => t.close());

test("Data Studio: CSV com vírgula, cabeçalho válido, datas AAAAMMDD e minutos inteiros", async () => {
  const diario = [
    { data: "2026-11-17", atividade: '=Refinar "HU", parte 1\nfim', tipo: "Atividade", hReal: 1.5 },
    { data: "2026-11-17", atividade: "Café da manhã", tipo: "Pausa ou ausência", hReal: 0.25 },
  ];
  const ponto = { "2026-11-17": { p: [["08:00", "12:00"]], min: 240, obs: "" } };
  const p = await t.open("/index.html", { "po-controle-v2": JSON.stringify({ v: 3, diario, ent: [], ponto }) });
  const [cab, ...L] = (await p.evaluate(() => dsHoras())).trim().split("\n");
  assert.ok(cab.split(",").every((c) => /^[a-z_]\w*$/i.test(c)));
  assert.strictEqual(L.length, 3);
  assert.ok(L[0].startsWith(`20261117,Atividade,"'=Refinar 'HU', parte 1 fim"`));
  assert.ok(L[0].endsWith(",90,0,0,0,0"));
  assert.ok(L[1].endsWith(",0,15,0,0,0"));
  assert.ok(L[2].endsWith(",0,0,240,0,0"));
  await p.close();
});
