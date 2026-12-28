const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const RAIZ = path.resolve(__dirname, "..");
const le = (f) => fs.readFileSync(path.join(RAIZ, f), "utf8");

test("versão: package.json, aplicativo, service worker e CHANGELOG concordam", () => {
  const v = JSON.parse(le("package.json")).version;
  assert.equal(le("index.html").match(/APP_VERSION = "([^"]+)"/)[1], v);
  // sem trocar o nome do cache, quem já instalou continua com arquivos antigos offline
  assert.equal(le("sw.js").match(/po-controle-v([\d.]+)/)[1], v);
  assert.equal(le("CHANGELOG.md").match(/^## \[(\d[^\]]*)\]/m)[1], v);
});

test("publicação: cabeçalhos de segurança presentes", () => {
  const h = Object.fromEntries(JSON.parse(le("vercel.json")).headers[0].headers.map((x) => [x.key, x.value]));
  assert.match(h["Content-Security-Policy"], /default-src 'none'.*frame-ancestors 'none'/);
  assert.doesNotMatch(h["Content-Security-Policy"], /https?:|\*|unsafe-eval/);
  assert.equal(h["X-Content-Type-Options"], "nosniff");
  assert.equal(h["Referrer-Policy"], "same-origin");
  assert.match(h["Strict-Transport-Security"], /max-age=\d{8}/);
});

test("publicação: o middleware consegue carregar os módulos do login na Vercel", () => {
  // sem "type": "module" no pacote enviado, a Vercel compila middleware.ts para CommonJS e "/" responde 500
  assert.equal(JSON.parse(le("package.json")).type, "module");
  assert.match(le(".vercelignore"), /^!\/package\.json$/m);
});

/* O repositório é público: barra o que já vazou na versão original (organização do Azure DevOps, links de reunião,
   documentos) e arquivos de backup com registros reais. */
test("repositório sem dados pessoais: links internos, e-mails, segredos e backups", () => {
  const arquivos = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { cwd: RAIZ, encoding: "utf8" })
    .split("\n")
    .filter((f) => f && fs.existsSync(path.join(RAIZ, f)));
  assert.ok(arquivos.length > 20);
  const proibidos = arquivos.filter(
    (f) => f.endsWith(".pdf") || /^(backup-produtividade|ajustes-|dados-ilegiveis|\.env)/i.test(path.basename(f)),
  );
  assert.deepEqual(proibidos, []);
  const regras = {
    "organização do Azure DevOps": /dev\.azure\.com\/(?!SUA-ORG\b)[\w-]+|[\w-]+\.visualstudio\.com/i,
    "sala do Google Meet": /meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}/i,
    "arquivo do Google": /(docs|drive)\.google\.com\/[\w/]*\/d\/[\w-]{20,}/i,
    "e-mail": /[\w.+-]+@(?!example\.|exemplo\.)[a-z\d-]+(\.[a-z\d-]+)*\.(com|br|net|org)\b/i,
    "chave ou token": /-----BEGIN [A-Z ]*PRIVATE KEY|\bgh[pousr]_\w{30,}|\bAKIA[A-Z\d]{16}\b|\bsk-[\w-]{20,}/,
  };
  const achados = [];
  for (const f of arquivos) {
    if (/\.(png|jpe?g)$|^package-lock\.json$|^docs\/licencas-fontes\//.test(f)) continue;
    le(f)
      .split("\n")
      .forEach((l, i) => {
        for (const r in regras) if (regras[r].test(l)) achados.push(`${f}:${i + 1} ${r}`);
      });
  }
  assert.deepEqual(achados, []);
});
