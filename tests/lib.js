const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const fixture = (nome) => JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", nome), "utf8"));

const RAIZ = path.resolve(__dirname, "..");
// APP_FILE é lido a cada requisição para permitir testar variantes do aplicativo (ex.: versão pessoal)
const arquivoApp = () => process.env.APP_FILE || path.join(RAIZ, "index.html");

function serve() {
  const extra = process.env.STATIC_DIR || RAIZ;
  const srv = http.createServer((req, res) => {
    const u = req.url.split("?")[0];
    let f = u === "/" || u === "/index.html" ? arquivoApp() : null;
    if (!f && extra) {
      const p = path.join(extra, path.normalize(u));
      if (p.startsWith(extra) && fs.existsSync(p) && fs.statSync(p).isFile()) f = p;
    }
    if (!f) return ((res.statusCode = 404), res.end("404"));
    const ext = path.extname(f);
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript",
        ".json": "application/json",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
        ".png": "image/png",
      }[ext] || "application/octet-stream",
    );
    res.end(fs.readFileSync(f));
  });
  return new Promise((ok) =>
    srv.listen(0, "127.0.0.1", () => ok({ srv, base: "http://127.0.0.1:" + srv.address().port })),
  );
}

async function setup() {
  const { srv, base } = await serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 1500, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
    acceptDownloads: true,
  });
  const errors = [];
  const open = async (url = "/index.html", seed) => {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push("console.error: " + m.text());
    });
    if (seed !== undefined) {
      await p.addInitScript((s) => {
        if (sessionStorage.getItem("__seeded")) return;
        sessionStorage.setItem("__seeded", "1");
        localStorage.clear();
        if (s) for (const k in s) localStorage.setItem(k, s[k]);
      }, seed);
    }
    p.setDefaultTimeout(7000);
    await p.goto(base + url);
    await p.waitForSelector("#nav button");
    return p;
  };
  return { base, ctx, errors, open, close: async () => (await browser.close(), srv.close()) };
}

const goTab = (p, t) =>
  p.evaluate((t) => {
    tab = t;
    draw();
  }, t);
const rowsOrder = (p) => p.$$eval("#tb tr[data-i]", (t) => t.map((x) => +x.dataset.i));
const cellSel = (i, c) => `#tb tr[data-i="${i}"] td[data-c="${c}"]`;
const focusCell = (p, i, c) => p.locator(cellSel(i, c)).focus();
const act = (p) => p.evaluate(() => (GR.f ? { i: GR.f.i, c: GR.f.c } : null));
const val = (p, i, c) => p.evaluate(([i, c]) => S[tab][i][c], [i, c]);
const state = (p) => p.evaluate(() => JSON.parse(JSON.stringify({ d: S.diario.length, e: S.ent.length })));

module.exports = { fixture, setup, goTab, rowsOrder, cellSel, focusCell, act, val, state };
