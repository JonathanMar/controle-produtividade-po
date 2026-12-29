/* Telas de conta geradas no servidor, com a mesma aparência da tela de entrada e sem JavaScript. */
import { readFileSync } from "node:fs";

export const esc = (t) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// o vercel.json inclui o arquivo nas funções que usam isto
const estilo = /<style>[\s\S]*?<\/style>/.exec(readFileSync(new URL("../entrar.html", import.meta.url), "utf8"))[0];

export const aviso = (id, texto) => `<p class="msg" id="${id}" role="alert">${texto}</p>`;

export const MINIMO = 12;
export const camposSenhaNova = (nome) => `<label>Senha nova (mínimo de ${MINIMO} caracteres)
<input name="${nome}" type="password" autocomplete="new-password" required minlength="${MINIMO}" maxlength="200" /></label>
<label>Repita a senha nova
<input name="repete" type="password" autocomplete="new-password" required minlength="${MINIMO}" maxlength="200" /></label>`;
/** A senha nova do formulário, ou null se for curta ou diferente nos dois campos. */
export function senhaNova(d, nome) {
  const s = d.get(nome) || "";
  return s.length >= MINIMO && s === d.get("repete") ? s : null;
}

export const tela = (titulo, subtitulo, corpo) =>
  new Response(
    `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="color-scheme" content="light dark" />
<title>${titulo} | Controle de Produtividade</title>
<link rel="icon" type="image/svg+xml" href="/icons/icon.svg" />
${estilo}
</head>
<body>
<main>
<header>
<img src="/icons/icon.svg" alt="" width="40" height="40" />
<div><h1>${titulo}</h1><p>${subtitulo}</p></div>
</header>
${corpo}
</main>
</body>
</html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
