/* Abre um backup cifrado e gera o JSON que o aplicativo importa (Configuração > Importar backup).
   Uso: node casa/restaurar.mjs registros-AAAA-MM-DD.cofre saida.json   (pede a CHAVE_DADOS) */
import { readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { chaveDados, decifrar } from "../servidor/cofre.mjs";

const [, , entrada, saida] = process.argv;
if (!entrada || !saida) {
  console.error("Uso: node casa/restaurar.mjs <backup.cofre> <saida.json>");
  process.exit(2);
}
process.stderr.write("CHAVE_DADOS (não aparece ao digitar): ");
const mudo = new Writable({ write: (_, __, ok) => ok() });
const rl = createInterface({ input: process.stdin, output: mudo, terminal: process.stdin.isTTY });
const chave = chaveDados({ CHAVE_DADOS: await rl.question("") });
rl.close();
process.stderr.write("\n");
try {
  if (!chave) throw new Error("a chave tem 64 letras e números");
  const texto = await decifrar(chave, JSON.parse(readFileSync(entrada, "utf8")).d);
  writeFileSync(saida, texto, { mode: 0o600, flag: "wx" });
  const d = JSON.parse(texto);
  console.log(
    `${saida}: ${d.diario.length} lançamentos e ${d.ent.length} entregáveis. Sem cifra: apague depois de usar.`,
  );
} catch (e) {
  console.error(
    "Não abriu: " + (/authenticate|auth/i.test(e.message) ? "chave errada ou arquivo alterado" : e.message),
  );
  process.exit(1);
}
