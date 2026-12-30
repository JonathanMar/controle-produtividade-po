const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");

const RAIZ = path.resolve(__dirname, "..");
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), "po-casa-"));
const CHAVE = "cd".repeat(32);

test("arquivos: conta única, versão conferida e permissão restrita", async () => {
  const { banco } = await import("../servidor/banco.mjs");
  const p = pasta();
  const db = banco({ PASTA_DADOS: p });
  assert.equal(await db.ler("conta:x"), null);
  assert.equal(await db.criar("conta:x", "1"), true);
  assert.equal(await db.criar("conta:x", "2"), false);
  assert.equal(await db.ler("conta:x"), "1");
  assert.deepEqual(await db.lerRegistros(), { rev: 0, d: null });
  const r = await Promise.all([db.gravarRegistros(0, "a"), db.gravarRegistros(0, "b")]);
  assert.deepEqual(
    r.map((x) => x.ok),
    [true, false],
  );
  assert.deepEqual(await db.lerRegistros(), { rev: 1, d: "a" });
  for (const f of fs.readdirSync(p)) assert.equal(fs.statSync(path.join(p, f)).mode & 0o077, 0, f);
  fs.rmSync(p, { recursive: true });
});

test("backup: cifrado, conferido, com rodízio, e volta com a chave certa", async () => {
  const { banco } = await import("../servidor/banco.mjs");
  const { cifrar } = await import("../servidor/cofre.mjs");
  const { fazerBackup } = await import("../casa/backup.mjs");
  const [o, d] = [pasta(), pasta()];
  const k = Buffer.from(CHAVE, "hex");
  const db = banco({ PASTA_DADOS: o });
  assert.match(await fazerBackup(o, d, k), /nada a copiar/);
  const dados = { v: 3, diario: [{ atividade: "SIGILOSO" }], ent: [] };
  const inicio = new Date(2026, 0, 1, 12);
  for (let i = 0; i < 400; i++) {
    await db.gravarRegistros(i, await cifrar(k, JSON.stringify({ ...dados, i })));
    await fazerBackup(o, d, k, new Date(inicio.getTime() + i * 864e5));
  }
  assert.match(await fazerBackup(o, d, k), /sem mudanças/);
  const lista = fs.readdirSync(d).sort();
  assert.ok(lista.length >= 40 && lista.length <= 42, String(lista.length));
  assert.ok(lista.includes("registros-2026-06-30.cofre"), "guarda o último de cada mês");
  const ultimo = path.join(d, lista.at(-1));
  assert.doesNotMatch(fs.readFileSync(ultimo, "utf8"), /SIGILOSO/);

  const saida = path.join(d, "volta.json");
  const abre = (chave) =>
    spawnSync(process.execPath, [path.join(RAIZ, "casa/restaurar.mjs"), ultimo, saida], { input: chave + "\n" });
  assert.equal(abre("ab".repeat(32)).status, 1);
  assert.ok(!fs.existsSync(saida));
  const r = abre(CHAVE);
  assert.equal(r.status, 0, String(r.stderr));
  assert.equal(JSON.parse(fs.readFileSync(saida, "utf8")).i, 399);

  // registros estragados não viram backup
  await db.gravarRegistros(400, "estragado".repeat(20));
  await assert.rejects(fazerBackup(o, d, k));
  for (const p of [o, d]) fs.rmSync(p, { recursive: true });
});

test("servidor: só entrega a lista fechada, com os cabeçalhos de segurança", async () => {
  const { criarServidor } = await import("../casa/servidor.mjs");
  const srv = criarServidor();
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  const base = "http://127.0.0.1:" + srv.address().port;
  try {
    for (const p of [
      "/package.json",
      "/servidor/sessao.mjs",
      "/%2e%2e/etc/passwd",
      "/..%2fetc%2fpasswd",
      "/__proto__",
      "/casa/",
      "//x",
    ])
      assert.notEqual((await fetch(base + p, { redirect: "manual" })).status, 200, p);
    const r = await fetch(base + "/demo");
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-security-policy"), /default-src 'none'/);
    assert.match(r.headers.get("strict-transport-security"), /max-age/);
    const igual = await fetch(base + "/demo", { headers: { "if-none-match": r.headers.get("etag") } });
    assert.equal(igual.status, 304);
    const grande = await fetch(base + "/api/entrar", { method: "POST", body: "x".repeat(5e6) }).catch(() => ({
      status: 413,
    }));
    assert.equal(grande.status, 413);
  } finally {
    srv.closeAllConnections();
    srv.close();
  }
});

test("instaladores: scripts válidos e programas baixados fixados por SHA-256", () => {
  execFileSync("bash", ["-n", path.join(RAIZ, "casa/hml.sh")]);
  execFileSync("bash", ["-n", path.join(RAIZ, "casa/conferir.sh")]);
  for (const nome of ["casa/instalar.sh", "casa/drive.sh"]) {
    const f = path.join(RAIZ, nome);
    execFileSync("bash", ["-n", f]);
    const t = fs.readFileSync(f, "utf8");
    assert.match(t, /^(NODE|RCLONE)_SHA=[0-9a-f]{64}$/m);
    assert.match(t, /sha256sum -c/);
  }
});

test("backup: deixa escrito quando rodou, e registros sumidos são falha, não sucesso", async () => {
  const { banco } = await import("../servidor/banco.mjs");
  const { cifrar } = await import("../servidor/cofre.mjs");
  const { backupComEstado } = await import("../casa/backup.mjs");
  const [o, d] = [pasta(), pasta()];
  const k = Buffer.from(CHAVE, "hex");
  const estado = () => JSON.parse(fs.readFileSync(path.join(d, "estado.json"), "utf8"));
  await backupComEstado(o, d, k);
  assert.equal(estado().ok, true);
  await banco({ PASTA_DADOS: o }).gravarRegistros(0, await cifrar(k, JSON.stringify({ diario: [], ent: [] })));
  await backupComEstado(o, d, k);
  assert.match(estado().resultado, /conferidos/);
  fs.rmSync(path.join(o, "registros.json"));
  await assert.rejects(backupComEstado(o, d, k), /sumiram/);
  assert.equal(estado().ok, false);
  assert.ok(Math.abs(Date.now() - new Date(estado().quando)) < 60e3);
  assert.equal(fs.readdirSync(d).filter((f) => f.endsWith(".cofre")).length, 1);
  for (const p of [o, d]) fs.rmSync(p, { recursive: true });
});

test("instalador: atualiza sem mexer na conta e volta para a versão anterior", { skip: process.arch !== "x64" }, () => {
  const D = pasta();
  const opt = path.join(D, "opt/controle-po");
  const node = /^NODE=(.*)$/m.exec(fs.readFileSync(path.join(RAIZ, "casa/instalar.sh"), "utf8"))[1];
  // o Node desta máquina no lugar do baixado: o teste não usa a rede
  fs.mkdirSync(path.join(opt, `versoes/node-${node}/bin`), { recursive: true });
  fs.symlinkSync(process.execPath, path.join(opt, `versoes/node-${node}/bin/node`));
  const { SUDO_USER: _, ...env } = process.env;
  const roda = (...a) =>
    spawnSync("bash", [path.join(RAIZ, "casa/instalar.sh"), ...a], { env: { ...env, DESTDIR: D }, encoding: "utf8" });
  const conta = () => fs.readFileSync(path.join(D, "etc/controle-po/env"), "utf8");
  const app = () => fs.readlinkSync(path.join(opt, "app"));
  try {
    const r = roda("PessoaTeste");
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Senha temporária: +\S{19}/);
    const [c1, v1] = [conta(), app()];
    assert.equal(roda("--voltar").status, 1, "ainda não há versão anterior");
    spawnSync("sleep", ["1.1"]);
    assert.equal(roda().status, 0);
    assert.notEqual(app(), v1);
    const volta = roda("--voltar");
    assert.equal(volta.status, 0, volta.stderr);
    assert.equal(app(), v1);
    assert.equal(conta(), c1);
    assert.match(fs.readFileSync(path.join(D, "etc/systemd/system/controle-po.service"), "utf8"), /PASTA_BACKUP=/);
  } finally {
    fs.rmSync(D, { recursive: true });
  }
});
