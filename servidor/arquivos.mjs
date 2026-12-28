/* Banco em arquivos, para um processo só. As operações são síncronas de propósito: nenhuma outra requisição entra no
   meio de "ler, comparar e gravar". Cada gravação vai para um arquivo temporário e troca o antigo de uma vez, então uma
   queda de energia deixa a versão anterior inteira. */
import { closeSync, fsyncSync, openSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function gravarInteiro(caminho, texto, modo = 0o600) {
  const tmp = caminho + ".tmp";
  const f = openSync(tmp, "w", modo);
  try {
    writeFileSync(f, texto);
    fsyncSync(f);
  } finally {
    closeSync(f);
  }
  renameSync(tmp, caminho);
}
function lerSeExiste(caminho) {
  try {
    return readFileSync(caminho, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
}

export const REGISTROS = "registros.json";

export function arquivos(pasta) {
  const lugar = (chave) => join(pasta, chave.replace(/[^\w-]/g, "-") + ".cofre");
  const registros = join(pasta, REGISTROS);
  const lerRegistros = () => JSON.parse(lerSeExiste(registros) ?? '{"rev":0,"d":null}');
  return {
    // com um processo só, a contagem em memória de quem chama já basta
    contar: async () => 0,
    esquecer: async () => {},
    ler: async (chave) => lerSeExiste(lugar(chave)),
    async criar(chave, valor) {
      if (lerSeExiste(lugar(chave)) !== null) return false;
      gravarInteiro(lugar(chave), valor);
      return true;
    },
    trocar: async (chave, valor) => gravarInteiro(lugar(chave), valor),
    lerRegistros: async () => lerRegistros(),
    async gravarRegistros(rev, d) {
      const atual = lerRegistros().rev;
      if (atual !== rev) return { ok: false, rev: atual };
      gravarInteiro(registros, JSON.stringify({ rev: rev + 1, d }));
      return { ok: true, rev: rev + 1 };
    },
  };
}
