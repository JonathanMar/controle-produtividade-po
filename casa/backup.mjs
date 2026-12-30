/* Backup diário: uma cópia cifrada (AES-256-GCM) por dia em que houve mudança. Antes de guardar, decifra e confere.
   Ficam as 30 mais novas e a última de cada um dos 12 meses mais recentes. Para abrir: casa/restaurar.mjs. */
import { readdirSync, readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { gravarInteiro, REGISTROS } from "../servidor/arquivos.mjs";
import { chaveDados, decifrar } from "../servidor/cofre.mjs";

export const FORMATO = "controle-po-1";
const NOME = /^registros-(\d{4}-\d{2})-\d{2}\.cofre$/;

export const ESTADO = "estado.json";
/** Faz o backup e deixa escrito quando rodou e no que deu: é o que o aplicativo e casa/conferir.sh mostram. */
export async function backupComEstado(origem, destino, chave, agora = new Date()) {
  const anota = (ok, resultado) =>
    gravarInteiro(join(destino, ESTADO), JSON.stringify({ quando: agora.toISOString(), ok, resultado }), 0o644);
  try {
    const resultado = await fazerBackup(origem, destino, chave, agora);
    anota(true, resultado);
    return resultado;
  } catch (e) {
    anota(false, e.message);
    throw e;
  }
}

export async function fazerBackup(origem, destino, chave, agora = new Date()) {
  const guardados = () =>
    readdirSync(destino)
      .filter((f) => NOME.test(f))
      .sort()
      .reverse();
  let atual;
  try {
    atual = JSON.parse(readFileSync(join(origem, REGISTROS), "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    if (guardados().length) throw new Error("os registros sumiram do servidor; os backups antigos continuam guardados");
    return "nada a copiar: ainda não há registros";
  }
  const [ultimo] = guardados();
  if (ultimo && JSON.parse(readFileSync(join(destino, ultimo), "utf8")).d === atual.d)
    return "sem mudanças desde " + ultimo;

  const nome = `registros-${agora.toLocaleDateString("sv-SE")}.cofre`;
  const conteudo = JSON.stringify({ formato: FORMATO, criado: agora.toISOString(), rev: atual.rev, d: atual.d });
  // a prova é feita no que vai para o disco
  const prova = JSON.parse(await decifrar(chave, JSON.parse(conteudo).d));
  if (!Array.isArray(prova.diario) || !Array.isArray(prova.ent)) throw new Error("conteúdo inesperado");
  gravarInteiro(join(destino, nome), conteudo, 0o644);

  const meses = new Set();
  guardados().forEach((f, i) => {
    const mes = NOME.exec(f)[1];
    const ultimoDoMes = !meses.has(mes);
    meses.add(mes);
    if (i >= 30 && !(ultimoDoMes && meses.size <= 12)) unlinkSync(join(destino, f));
  });
  return `${nome}: ${prova.diario.length} lançamentos e ${prova.ent.length} entregáveis conferidos`;
}

if (import.meta.main) {
  const chave = chaveDados();
  if (!chave) throw new Error("CHAVE_DADOS ausente");
  console.log(await backupComEstado(process.env.PASTA_DADOS, process.env.PASTA_BACKUP, chave));
}
