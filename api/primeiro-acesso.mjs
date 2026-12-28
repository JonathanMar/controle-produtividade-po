/* Primeiro acesso: com a senha temporária conferida, a pessoa cria a senha definitiva e cadastra o autenticador. */
import { readFileSync } from "node:fs";
import { conta, cookieSemBilhete, definirConta, totpDoBilhete } from "../servidor/conta.mjs";
import { qrSvg } from "../servidor/qr.mjs";
import { cookies, credencialValida, criarSessao, irPara, mesmoSite } from "../servidor/sessao.mjs";
import { conferir } from "../servidor/totp.mjs";

const MINIMO = 12;
const esc = (t) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// mesma aparência da tela de entrada (o vercel.json inclui o arquivo na função)
const estilo = /<style>[\s\S]*?<\/style>/.exec(readFileSync(new URL("../entrar.html", import.meta.url), "utf8"))[0];

const NOME = "Controle de Produtividade";
const endereco = (c, totp) => {
  const nome = [NOME, c.usuario].map(encodeURIComponent).join(":");
  return `otpauth://totp/${nome}?secret=${totp}&issuer=${encodeURIComponent(NOME)}`;
};

const pagina = (c, totp) => `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="color-scheme" content="light dark" />
<title>Primeiro acesso | Controle de Produtividade</title>
<link rel="icon" type="image/svg+xml" href="/icons/icon.svg" />
${estilo}
</head>
<body>
<main>
<header>
<img src="/icons/icon.svg" alt="" width="40" height="40" />
<div><h1>Primeiro acesso</h1><p>Crie sua senha e ligue o Google Authenticator</p></div>
</header>
<p class="msg" id="senha" role="alert">A senha nova precisa ter ao menos ${MINIMO} caracteres, ser igual nos dois campos e diferente da temporária.</p>
<p class="msg" id="codigo" role="alert">O código não confere. Leia o QR code de novo e veja se o relógio do celular está automático.</p>
<form method="post" action="/primeiro-acesso">
<input name="usuario" autocomplete="username" value="${esc(c.usuario)}" readonly hidden />
<label>Senha nova (mínimo de ${MINIMO} caracteres)
<input name="senha" type="password" autocomplete="new-password" required minlength="${MINIMO}" maxlength="200" /></label>
<label>Repita a senha nova
<input name="repete" type="password" autocomplete="new-password" required minlength="${MINIMO}" maxlength="200" /></label>
<p>No Google Authenticator, toque em <b>+</b>, em <b>Ler código QR</b> e aponte para a imagem:</p>
${qrSvg(endereco(c, totp), "QR code para o Google Authenticator")}
<details><summary>Não consegue ler o QR code?</summary>
<p>Toque em <b>+</b> e em <b>Inserir chave de configuração</b>. Use esta chave, com o tipo <b>Com base no horário</b>:</p>
<p class="chave"><code>${totp.match(/.{4}/g).join(" ")}</code></p>
<p><a href="${esc(endereco(c, totp))}">Está no celular? Abrir no autenticador</a></p>
</details>
<label>Código de 6 dígitos que apareceu
<input name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" title="Os 6 números que aparecem no aplicativo" required maxlength="7" /></label>
<button>Salvar e entrar</button>
</form>
</main>
</body>
</html>`;

export default {
  async fetch(request) {
    try {
      const c = await conta();
      const totp = totpDoBilhete(c, request.headers.get("cookie"));
      if (!totp) return irPara("/entrar", [cookieSemBilhete]);
      if (request.method !== "POST")
        return new Response(pagina(c, totp), {
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        });
      if (!mesmoSite(request)) return new Response("Recusado", { status: 403 });
      const d = new URLSearchParams((await request.text()).slice(0, 4096));
      const senha = d.get("senha") || "";
      if (senha.length < MINIMO || senha !== d.get("repete") || (await credencialValida(c, c.usuario, senha)))
        return irPara("/primeiro-acesso#senha");
      if (conferir(totp, d.get("codigo") || "") === null) return irPara("/primeiro-acesso#codigo");
      const nova = await definirConta(c, senha, totp);
      if (!nova) return irPara("/entrar", [cookieSemBilhete]);
      return irPara("/", [...cookies(criarSessao(nova)), cookieSemBilhete]);
    } catch (e) {
      console.error(e.message);
      return irPara("/entrar#fora");
    }
  },
};
