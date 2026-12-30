const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { setup } = require("./lib");

/* Painel da coordenação: só leitura, sem diário nem ausências, com os mesmos números do aplicativo. */
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const DONO = "senha definitiva do dono";
const DELA = "senha escolhida por ela";
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "painel-"));
let T, srv, base, s, c, g, P, hoje;
test.before(async () => {
  s = await import("../servidor/sessao.mjs");
  const h = await s.gerarHash("temporaria do dono");
  Object.assign(process.env, {
    LOGIN_USUARIO: "po",
    LOGIN_SENHA_HASH: h.sal + ":" + h.hash,
    SESSAO_SEGREDO: "s".repeat(64),
    CHAVE_DADOS: "ab".repeat(32),
    PASTA_DADOS: pasta,
  });
  delete process.env.LOGIN_TOTP_SEGREDO;
  c = await import("../servidor/conta.mjs");
  g = await import("../servidor/convidado.mjs");
  P = await import("../servidor/painel.mjs");
  hoje = P.hojeAqui();
  await c.definirConta(await c.conta(), DONO);
  const { criarServidor } = await import("../casa/servidor.mjs");
  srv = criarServidor();
  await new Promise((ok) => srv.listen(0, "localhost", ok));
  base = "http://localhost:" + srv.address().port;
  T = await setup();
});
test.after(async () => {
  await T.close();
  srv.close();
  fs.rmSync(pasta, { recursive: true });
});

const doDono = async () => `${s.COOKIE}=${s.criarSessao(await c.conta())}`;
const pede = (p, cookie, o = {}) =>
  fetch(base + p, { redirect: "manual", ...o, headers: { cookie: cookie || "", origin: base, ...o.headers } });
const form = (p, corpo, cookie) => pede(p, cookie, { method: "POST", body: new URLSearchParams(corpo) });
const recebe = (r, nome) =>
  r.headers
    .getSetCookie()
    .find((x) => x.startsWith(nome + "=") && !x.startsWith(nome + "=;"))
    ?.split(";")[0];
const vai = (r) => r.headers.get("location");
const grava = async (dados) => {
  const { banco } = await import("../servidor/banco.mjs");
  const { cifrar } = await import("../servidor/cofre.mjs");
  const db = banco();
  await db.gravarRegistros(
    (await db.lerRegistros()).rev,
    await cifrar(Buffer.from("ab".repeat(32), "hex"), JSON.stringify(dados)),
  );
};
const exemplo = () => ({
  meta: 8,
  ponto: { [hoje]: { min: 77 } },
  app: {
    urlItem: "https://exemplo.test/{id}",
    rel: { nome: "Pessoa", notas: { ["m" + hoje.slice(0, 8) + "01"]: { d: "Destaque um", n: "" } } },
  },
  cfg: { st: [{ n: "Bloqueado", c: "#c93a3a" }] },
  ent: [
    {
      uid: "a",
      id: "10",
      tipo: "HU",
      titulo: "Item <img src=x onerror=alert(1)>",
      status: "Bloqueado",
      bloqueio: "Falta acesso",
      obs: "SEGREDO-obs",
      doc: "https://exemplo.test/SEGREDO-doc",
    },
  ],
  diario: [
    {
      uid: "1",
      data: hoje,
      tipo: "Atividade",
      atividade: "SEGREDO-atividade",
      hReal: 2,
      eu: "a",
      bloqueio: "SEGREDO-linha",
    },
    {
      uid: "2",
      data: hoje,
      tipo: "Pausa ou ausência",
      atividade: "SEGREDO-Médico",
      hReal: 4,
      frente: "SEGREDO-frente",
    },
  ],
});
/** Cria o acesso e faz o primeiro acesso dela. Devolve o cookie. */
async function entraEla() {
  const temp = await g.criarConvidado("coordenacao");
  const r = await form("/api/entrar", { usuario: "coordenacao", senha: temp });
  const r2 = await form("/primeiro-acesso", { senha: DELA, repete: DELA }, recebe(r, c.COOKIE));
  assert.equal(vai(r2), "/painel");
  return recebe(r2, g.COOKIE);
}

test("o dono cria o acesso com a senha dele, e a temporária só serve para criar a definitiva", async () => {
  const eu = await doDono();
  assert.equal(
    vai(await form("/conta", { acao: "painel", leitura: "coordenacao", senha: "errada" }, eu)),
    "/conta#atual",
  );
  assert.equal(await g.convidado(), null);
  assert.equal(vai(await form("/conta", { acao: "painel", leitura: "PO", senha: DONO }, eu)), "/conta#usuario");
  const html = await (await form("/conta", { acao: "painel", leitura: "coordenacao", senha: DONO }, eu)).text();
  const temp = /<code>([a-z2-9]{4}(?:-[a-z2-9]{4}){3})<\/code>/.exec(html)[1];
  const r = await form("/api/entrar", { usuario: "Coordenacao", senha: temp });
  assert.equal(vai(r), "/primeiro-acesso");
  assert.equal(recebe(r, g.COOKIE), undefined, "a temporária não abre o painel");
  const bilhete = recebe(r, c.COOKIE);
  assert.equal(vai(await form("/primeiro-acesso", { senha: temp, repete: temp }, bilhete)), "/primeiro-acesso#senha");
  const r2 = await form("/primeiro-acesso", { senha: DELA, repete: DELA }, bilhete);
  assert.equal(vai(r2), "/painel");
  assert.equal(recebe(r2, s.COOKIE), undefined, "nunca recebe a sessão do dono");
  assert.equal(vai(await form("/primeiro-acesso", { senha: DELA, repete: DELA }, bilhete)), "/entrar", "bilhete usado");
  assert.equal(vai(await form("/api/entrar", { usuario: "coordenacao", senha: temp })), "/entrar#erro");
  assert.equal(vai(await form("/api/entrar", { usuario: "coordenacao", senha: DELA })), "/painel");
  assert.equal(vai(await form("/api/entrar", { usuario: "po", senha: DONO })), "/", "o login do dono não mudou");
  assert.equal(vai(await form("/api/entrar", { usuario: "po", senha: DELA })), "/entrar#erro");
  assert.equal(vai(await form("/api/entrar", { usuario: "coordenacao", senha: DONO })), "/entrar#erro");
});

test("a sessão dela só abre o painel: nem registros, nem conta, nem aplicativo", async () => {
  await grava(exemplo());
  const ela = await entraEla();
  assert.equal((await pede("/api/painel", ela)).status, 200);
  assert.equal((await pede("/api/dados", ela)).status, 401);
  const put = { method: "PUT", body: JSON.stringify({ rev: 1, dados: { diario: [], ent: [] } }) };
  assert.equal((await pede("/api/dados", ela, put)).status, 401);
  assert.equal(vai(await pede("/", ela)), "/painel");
  assert.equal(vai(await pede("/conta", ela)), "/entrar");
  assert.equal(vai(await form("/conta", { acao: "painel-remover", senha: DELA }, ela)), "/entrar");
  // o valor do cookie dela no lugar do cookie do dono também não serve
  const valor = ela.split("=").slice(1).join("=");
  assert.equal((await pede("/api/dados", `${s.COOKIE}=${valor}`)).status, 401);
  const dele = (await doDono()).split("=").slice(1).join("=");
  assert.equal((await pede("/api/painel", `${g.COOKIE}=${dele}`)).status, 401);
  assert.equal((await pede("/api/painel", "")).status, 401);
  assert.equal((await pede("/api/painel", ela, { method: "POST" })).status, 405);
  assert.equal((await pede("/api/painel?p=__proto__", ela)).status, 400);
});

test("pela Vercel: a ponte leva o cookie dela e responde 503 com o servidor fora", async () => {
  await grava(exemplo());
  const ela = await entraEla();
  const { default: ponte } = await import("../servidor/ponte.mjs");
  const pela = (p, casa) =>
    ponte(new Request("https://site.exemplo.test" + p, { headers: { cookie: ela + "; outro=1" } }), casa);
  assert.equal((await (await pela("/api/painel?p=semana", base)).json()).numeros.horas, 2);
  assert.equal((await pela("/api/dados", base)).status, 401);
  assert.equal(vai(await pela("/", base)), "/painel");
  assert.equal((await pela("/api/painel", "http://localhost:1")).status, 503);
});

test("sair, senha nova e remoção derrubam a sessão dela; a temporária vence", async () => {
  await grava(exemplo());
  const entra = async (k) => (await pede("/api/painel", k)).status;
  let ela = await entraEla();
  await pede("/sair", ela);
  assert.equal(await entra(ela), 401, "cookie copiado antes de sair");
  ela = recebe(await form("/api/entrar", { usuario: "coordenacao", senha: DELA }), g.COOKIE);
  assert.equal(await entra(ela), 200);
  const eu = await doDono();
  await form("/conta", { acao: "painel", senha: DONO }, eu);
  assert.equal(await entra(ela), 401, "senha nova");
  ela = await entraEla();
  assert.equal(vai(await form("/conta", { acao: "painel-remover", senha: DONO }, eu)), "/conta#removido");
  assert.equal(await entra(ela), 401, "removida");
  assert.equal(vai(await form("/api/entrar", { usuario: "coordenacao", senha: DELA })), "/entrar#erro");
  assert.equal((await pede("/api/dados", eu)).status, 200, "o dono segue dentro");
  const velha = await g.criarConvidado("coordenacao", Date.now() - 8 * 864e5);
  assert.equal(vai(await form("/api/entrar", { usuario: "coordenacao", senha: velha })), "/entrar#erro");
});

test("nada do diário, das ausências, das observações ou do ponto sai do servidor", async () => {
  await grava(exemplo());
  const ela = await entraEla();
  for (const p of ["semana", "semana-passada", "mes", "mes-passado", "trimestre"]) {
    const r = await pede("/api/painel?p=" + p, ela);
    assert.equal(r.status, 200, p);
    assert.equal(r.headers.get("cache-control"), "no-store");
    const t = await r.text();
    assert.doesNotMatch(t, /SEGREDO|ausência|Médico|ponto|"diario"/i, p);
  }
  const d = await (await pede("/api/painel?p=mes", ela)).json();
  assert.equal(d.numeros.horas, 2, "a ausência não conta nem aparece como diferença");
  assert.equal(d.apoio[0].motivo, "Falta acesso");
  assert.equal(d.apoio[0].link, "https://exemplo.test/10");
  assert.equal(d.destaques, "Destaque um");
  assert.equal(d.dono, false);
});

test("os números são os mesmos do aplicativo", async () => {
  const p = await T.open("/index.html", null);
  const [dados, hojeApp] = await p.evaluate(() => {
    const e = S.ent.find((x) => x.id === "1011");
    e.hLog = [{ d: soma(today, -1), h: 1.5 }];
    e.hReal = 3;
    S.diario.push({ ...S.diario[0], uid: "pa", tipo: PA, data: today, hReal: 3 });
    S.diario.push({ ...S.diario[0], uid: "an", data: soma(today.slice(0, 8) + "01", -3), hReal: 7 });
    norm();
    return [JSON.parse(JSON.stringify(exportObj())), today];
  });
  for (const [nome, pm] of [
    ["semana", 1],
    ["mes", 2],
    ["semana-passada", 4],
    ["mes-passado", 5],
  ]) {
    const r = P.resumir(dados, nome, hojeApp);
    const app = await p.evaluate((pm) => {
      S.pm = pm;
      norm();
      const s = stats(),
        n = (s) => ({ horas: r1(s.hP), entregas: s.doneP.length, reunioes: pct(s.hR, s.hP), foraDoPlano: r1(s.hI) });
      const frentes = {};
      s.D.forEach((x) => (frentes[x.frente] = r1((frentes[x.frente] || 0) + num(x.hReal))));
      return {
        p0: S.p0,
        p1: S.p1,
        ant: relAntes(),
        n: n(s),
        a: n(noPeriodo(relAntes(), stats)),
        frentes,
        chave: relChave(),
      };
    }, pm);
    assert.deepEqual([r.de, r.ate], [app.p0, app.p1], nome);
    assert.deepEqual([r.antesDe, r.antesAte], app.ant, nome);
    assert.deepEqual(r.numeros, app.n, nome);
    if (r.antes) assert.deepEqual(r.antes, app.a, nome);
    assert.equal(P.periodo(nome, hojeApp)[4], app.chave, "mesmos destaques do relatório");
    assert.deepEqual(Object.fromEntries(r.frentes.map((x) => [x.nome, x.horas])), app.frentes, nome);
  }
  await p.close();
});

test("tela: desenha sem executar HTML, é acessível e cabe no celular", async () => {
  await grava(exemplo());
  const ela = await entraEla();
  const browser = T.ctx.browser();
  for (const [colorScheme, width] of [
    ["light", 1280],
    ["dark", 390],
  ]) {
    const ctx = await browser.newContext({ colorScheme, viewport: { width, height: 800 } });
    await ctx.addCookies([
      { name: g.COOKIE, value: ela.split("=").slice(1).join("="), url: base.replace("http:", "https:"), secure: true },
    ]);
    const p = await ctx.newPage();
    const erros = [];
    p.on("pageerror", (e) => erros.push(e.message));
    p.on("dialog", (d) => (erros.push("dialog"), d.dismiss()));
    await p.goto(base + "/painel");
    await p.waitForSelector(".nums");
    assert.equal(await p.locator("#painel img").count(), 0);
    assert.match(await p.locator("#painel").innerText(), /Falta acesso/);
    assert.ok(await p.locator("#voltar").isHidden());
    assert.ok(await p.locator("#sair").isVisible());
    assert.ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= width);
    // o CSP da página barra script injetado: o axe entra pelo contexto do Playwright
    await p.evaluate(AXE);
    const v = await p.evaluate(async () =>
      (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map(
        (x) => x.id + " " + x.nodes[0].html.slice(0, 120),
      ),
    );
    assert.deepEqual(v, []);
    await p.click("text=Mês passado");
    await p.waitForFunction(() => /Nenhuma hora registrada/.test(document.getElementById("painel").innerText));
    // removido o acesso, a próxima consulta leva para a entrada
    if (width === 390) {
      await g.removerConvidado();
      await p.click("text=Este mês");
      await p.waitForURL("**/entrar");
    }
    assert.deepEqual(erros, []);
    await ctx.close();
  }
});
