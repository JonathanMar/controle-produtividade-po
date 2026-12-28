const test = require("node:test");
const assert = require("node:assert");
const { setup } = require("./lib.js");

/* PDF mínimo com dados fictícios, no mesmo formato de texto (CID de 2 bytes + ToUnicode) do extrato. */
function pdf(linhas) {
  const chars = [...new Set(linhas.join(""))];
  const h = (n) => n.toString(16).padStart(4, "0");
  const lit = (t) =>
    [...t]
      .map((c) => {
        const n = chars.indexOf(c) + 1;
        return String.fromCharCode(n >> 8, n & 255)
          .replace(/[\\()]/g, "\\$&")
          .replace(/\r/g, "\\r");
      })
      .join("");
  const cmap = `beginbfchar\n${chars.map((c, i) => `<${h(i + 1)}> <${h(c.charCodeAt(0))}>`).join("\n")}\nendbfchar`;
  const body = linhas.map((l, i) => `BT /F1 9 Tf 1 0 0 1 2 ${-20 * (i + 1)} Tm (${lit(l)})' ET`).join("\n");
  const obj = (n, d, s) =>
    `${n} 0 obj\n<< ${d} ${s === undefined ? ">>" : `/Length ${s.length} >>\nstream\n${s}\nendstream`}\nendobj\n`;
  return Buffer.from(
    "%PDF-1.7\n" +
      obj(1, "/Type /Page /Contents 2 0 R /Resources << /Font << /F1 3 0 R >> >>") +
      obj(2, "", body) +
      obj(3, "/Type /Font /ToUnicode 4 0 R") +
      obj(4, "", cmap),
    "latin1",
  );
}
const extrato = pdf([
  "Extrato · novembro/2026",
  "Seg 16 Nenhum ponto registrado!",
  "Ter 17 8:00 AM 10:00 AM 10:15 AM 12:00 PM 1:00 PM 4:00 PM 07:45 -1:00 D 00:00 +4:10 PM-4:40 PM",
  "Sex 20 00:00 Feriado",
  "Seg 23 8:00 AM 9:00 AM 9:05 AM ??? 01:00 -2:00 D 00:00",
  "Previsto: 100:00 Trab.: 8:45 Saldo do mês: 00:00",
]);

let t;
test.before(async () => (t = await setup()));
test.after(async () => t.close());

test("ponto: importa o PDF, confere o total, compara com o Diário e desfaz", async () => {
  const p = await t.open("/index.html", { "po-controle-v2": JSON.stringify({ v: 3, diario: [], ent: [] }) });
  await p.setInputFiles('input[accept*="pdf"]', { name: "extrato.pdf", mimeType: "application/pdf", buffer: extrato });
  await p.waitForSelector("#pt-ok");
  assert.match(await p.locator(".mdl").innerText(), /3 dia\(s\), 8:45[\s\S]*Confere com o total/);
  await p.click("#pt-ok");
  const r = await p.evaluate(() => ({ ponto: S.ponto, diario: S.diario.map((x) => [x.data, x.atividade, x.hReal]) }));
  assert.deepStrictEqual(r.ponto["2026-11-17"].p.at(-1), ["16:10", "16:40"]);
  assert.strictEqual(r.ponto["2026-11-17"].min, 465);
  assert.deepStrictEqual(r.ponto["2026-11-23"].p[1], ["09:05", ""]);
  assert.deepStrictEqual(r.diario, [["2026-11-20", "Feriado", 8]]);
  assert.match(await p.locator("#pt-box").innerText(), /falta classificar 7:45/);
  await p.evaluate(() => undo());
  assert.strictEqual(await p.evaluate(() => Object.keys(S.ponto).length + S.diario.length), 0);
  await p.close();
});

test("ponto: arquivo que não é o extrato não altera nada", async () => {
  const p = await t.open("/index.html", {});
  await p.setInputFiles('input[accept*="pdf"]', {
    name: "x.pdf",
    mimeType: "application/pdf",
    buffer: pdf(["Nota fiscal"]),
  });
  await p.waitForSelector("text=Não encontrei marcações");
  assert.strictEqual(await p.evaluate(() => Object.keys(S.ponto).length), 0);
  await p.close();
});
