/* Conta: trocar a senha e ligar ou desligar a verificação em duas etapas. Pede a senha de novo, porque a sessão pode ter ficado aberta. */
import { chaveProposta, conta, definirAutenticador, trocarSenha } from "../servidor/conta.mjs";
import { codigoRepetido, tentar } from "../servidor/freio.mjs";
import { qrSvg } from "../servidor/qr.mjs";
import { cookies, credencialValida, criarSessao, irPara, mesmoSite, sessaoValida } from "../servidor/sessao.mjs";
import { aviso, camposSenhaNova, esc, MINIMO, senhaNova, tela } from "../servidor/tela.mjs";
import { conferir } from "../servidor/totp.mjs";

const NOME = "Controle de Produtividade";
const endereco = (c, totp) => {
  const nome = [NOME, c.usuario].map(encodeURIComponent).join(":");
  return `otpauth://totp/${nome}?secret=${totp}&issuer=${encodeURIComponent(NOME)}`;
};

const avisos =
  aviso("erro", "Senha ou código incorretos. Confira se o relógio do celular está automático e tente de novo.") +
  aviso("usado", "Esse código já foi usado. Espere o próximo aparecer no aplicativo.") +
  aviso("espera", "Muitas tentativas seguidas. Aguarde 15 minutos e tente de novo.") +
  aviso("atual", "A senha atual não confere. Nada mudou.") +
  aviso(
    "nova",
    `A senha nova precisa ter ao menos ${MINIMO} caracteres, ser igual nos dois campos e diferente da atual.`,
  ) +
  aviso("trocada", "Senha trocada. Os outros aparelhos vão pedir a senha nova.");
const trocar = (c) => `<form method="post" action="/conta">
<p><b>Trocar a senha</b></p>
<input name="usuario" autocomplete="username" value="${esc(c.usuario)}" readonly hidden />
<label>Senha atual
<input name="senha" type="password" autocomplete="current-password" required maxlength="200" /></label>
${camposSenhaNova("nova")}
<button name="acao" value="senha">Trocar a senha</button>
</form>`;
const campos = (c) => `
<input name="usuario" autocomplete="username" value="${esc(c.usuario)}" readonly hidden />
<label>Sua senha
<input name="senha" type="password" autocomplete="current-password" required maxlength="200" /></label>
<label>Código de 6 dígitos
<input name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" title="Os 6 números que aparecem no aplicativo" required maxlength="7" /></label>`;
const voltar = `<p><a href="/">Voltar ao aplicativo</a></p>`;

const ligar = (c, totp) => `${avisos}
<form method="post" action="/conta">
<p><b>Verificação em duas etapas: desativada.</b> Ative para o login pedir também um código do seu celular.</p>
<p>No Google Authenticator, toque em <b>+</b>, em <b>Ler código QR</b> e aponte para a imagem:</p>
${qrSvg(endereco(c, totp), "QR code para o Google Authenticator")}
<details><summary>Não consegue ler o QR code?</summary>
<p>Toque em <b>+</b> e em <b>Inserir chave de configuração</b>. Use esta chave, com o tipo <b>Com base no horário</b>:</p>
<p class="chave"><code>${totp.match(/.{4}/g).join(" ")}</code></p>
<p><a href="${esc(endereco(c, totp))}">Está no celular? Abrir no autenticador</a></p>
</details>${campos(c)}
<button name="acao" value="ativar">Ativar</button>
${voltar}
</form>`;
const desligar = (c) => `${avisos}
<form method="post" action="/conta">
<p><b>Verificação em duas etapas: ativada.</b> Para desativar, confirme a senha e um código do Google Authenticator.</p>${campos(c)}
<button name="acao" value="desativar">Desativar</button>
${voltar}
</form>`;

export default {
  async fetch(request) {
    try {
      const c = await conta();
      const cookie = request.headers.get("cookie");
      if (!sessaoValida(c, cookie)) return irPara("/entrar");
      const mostrar = (corpo) => tela("Conta", esc(c.usuario), corpo);
      if (c.fixa)
        return mostrar(
          `<form><p>O login deste endereço é definido nas configurações da hospedagem.</p>${voltar}</form>`,
        );
      const totp = c.totp || chaveProposta(c, cookie);
      if (request.method !== "POST") return mostrar((c.totp ? desligar(c) : ligar(c, totp)) + trocar(c));
      if (!mesmoSite(request)) return new Response("Recusado", { status: 403 });
      const tentativa = await tentar(request);
      if (tentativa.demais) return irPara("/conta#espera");
      const d = new URLSearchParams((await request.text()).slice(0, 4096));
      if (d.get("acao") === "senha") {
        if (!(await credencialValida(c, c.usuario, d.get("senha") || ""))) return irPara("/conta#atual");
        const nova = senhaNova(d, "nova");
        if (!nova || nova === d.get("senha")) return irPara("/conta#nova");
        await tentativa.acertou();
        return irPara("/conta#trocada", cookies(criarSessao(await trocarSenha(c, nova))));
      }
      // página antiga aberta em outra aba: mostra o estado atual em vez de fazer o contrário do pedido
      if (d.get("acao") !== (c.totp ? "desativar" : "ativar")) return irPara("/conta");
      const senhaOk = await credencialValida(c, c.usuario, d.get("senha") || "");
      const passo = conferir(totp, d.get("codigo") || "");
      if (!senhaOk || passo === null) return irPara("/conta#erro");
      if (await codigoRepetido(c, passo)) return irPara("/conta#usado");
      await tentativa.acertou();
      return irPara("/conta", cookies(criarSessao(await definirAutenticador(c, c.totp ? null : totp))));
    } catch (e) {
      console.error(e.message);
      return irPara("/entrar#fora");
    }
  },
};
