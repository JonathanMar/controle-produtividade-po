const test = require("node:test");
const assert = require("node:assert");
const { setup, goTab } = require("./lib.js");

const ABAS = ["dash", "diario", "ent", "hier", "rel", "cfg"];
let T;
test.before(async () => (T = await setup()));
test.after(async () => T.close());

/* Um backup importado é entrada não confiável. Em vez de escolher campos à mão, este teste percorre TODOS os campos
   do estado salvo, troca um de cada vez por um texto malicioso e confere que nenhum vira elemento HTML. */
test("backup malicioso: nenhum campo do estado vira HTML", async () => {
  const p = await T.open("/index.html", null);
  const r = await p.evaluate((abas) => {
    S.pm = 3; // período personalizado: p0 e p1 vêm do arquivo
    S.app.urlItem = "https://exemplo.test/{id}";
    S.ponto = { [today]: { p: [["08:00", "09:00"]], min: 60, obs: "o" } };
    S.ab = { on: false, t: "16:40", keep: 3, dirs: [{ n: "Pasta", sub: "a/b", ok: false, err: "erro" }], last: "x" };
    // poucos registros: a lista de campos é a mesma e cada desenho fica rápido
    S.diario = S.diario.slice(-6);
    S.ent = S.ent.slice(0, 4);
    norm();
    persist = () => {};
    const base = JSON.stringify(S);
    // curtos de propósito: vários textos são cortados na tela, o que esconderia um payload longo
    const ataques = ['"><img src=x class=XSS>', "<img src=x class=XSS>", "'><img src=x class=XSS>"];
    const campos = [];
    const vistos = new Set();
    (function anda(o, caminho) {
      for (const k in o) {
        const c = [...caminho, k];
        const molde = c.map((x) => (/^\d+$/.test(x) ? "*" : x)).join(".");
        if (o[k] && typeof o[k] === "object") anda(o[k], c);
        else if (!vistos.has(molde)) (vistos.add(molde), campos.push(c));
      }
    })(JSON.parse(base), []);
    const falhas = new Set();
    for (const c of campos)
      for (const a of ataques) {
        S = JSON.parse(base);
        c.slice(0, -1).reduce((o, k) => o[k], S)[c.at(-1)] = a;
        norm();
        for (const aba of abas) {
          tab = aba;
          try {
            draw();
          } catch (e) {
            falhas.add(c.join(".") + " quebrou a aba " + aba + ": " + e.message);
          }
          if (document.querySelector("img.XSS")) falhas.add(c.join(".") + " virou HTML na aba " + aba);
        }
      }
    return { campos: campos.length, falhas: [...falhas] };
  }, ABAS);
  assert.ok(r.campos > 60, "o teste precisa cobrir o estado inteiro; cobriu " + r.campos);
  assert.deepEqual(r.falhas, []);
  await p.close();
});

test("CSP: a página só fala com o próprio site e nenhuma origem externa liberada", async () => {
  const p = await T.open("/index.html", null);
  const csp = await p.getAttribute('meta[http-equiv="Content-Security-Policy"]', "content");
  for (const d of ["default-src 'none'", "connect-src 'self'", "form-action 'none'", "base-uri 'none'"])
    assert.ok(csp.includes(d), "faltou " + d);
  assert.doesNotMatch(csp, /https?:|\*|unsafe-eval/);
  await p.close();
});
