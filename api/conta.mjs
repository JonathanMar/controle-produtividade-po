/* Conta: trocar a senha e ligar ou desligar a verificação em duas etapas. Pede a senha de novo, porque a sessão pode ter ficado aberta. */
import { chaveProposta, conta, definirAutenticador, trocarSenha } from "../servidor/conta.mjs";
import { convidado, criarConvidado, removerConvidado } from "../servidor/convidado.mjs";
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
  aviso("usuario", "Escolha um usuário de 3 a 40 letras, números, ponto ou hífen, diferente do seu.") +
  aviso("removido", "Acesso da coordenação removido. Quem estava com o painel aberto já saiu.") +
  aviso("trocada", "Senha trocada. Os outros aparelhos vão pedir a senha nova.");
const trocar = (c) => `<form method="post" action="/conta">
<p><b>Trocar a senha</b></p>
<input name="usuario" autocomplete="username" value="${esc(c.usuario)}" readonly hidden />
<label>Senha atual
<input name="senha" type="password" autocomplete="current-password" required maxlength="200" /></label>
${camposSenhaNova("nova")}
<button name="acao" value="senha">Trocar a senha</button>
</form>`;
const dia = (t) => new Date(t).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const painel = (c, g) => `<form method="post" action="/conta">
<p><b>Painel da coordenação</b></p>
<p>Um login só de leitura, que abre os gráficos e os itens. Não mostra o seu diário nem pausas e ausências.</p>
${
  g
    ? `<p>Acesso de <b>${esc(g.usuario)}</b>: ${g.vencida ? "a senha temporária venceu; gere outra." : g.temporaria ? `esperando o primeiro acesso, até ${dia(g.ate)}.` : "ativo."}</p>`
    : ""
}
<input name="usuario" autocomplete="username" value="${esc(c.usuario)}" readonly hidden />
${
  g
    ? ""
    : `<label>Usuário para a coordenação
<input name="leitura" autocomplete="off" autocapitalize="none" required minlength="3" maxlength="40" pattern="[A-Za-z0-9][A-Za-z0-9.\\-]{2,39}" title="De 3 a 40 letras, números, ponto ou hífen" /></label>`
}
<label>Sua senha
<input name="senha" type="password" autocomplete="current-password" required maxlength="200" /></label>
<button name="acao" value="painel">${g ? "Gerar senha nova" : "Criar acesso"}</button>
${g ? '<button name="acao" value="painel-remover">Remover o acesso</button>' : ""}
<p><a href="/painel">Ver o painel</a></p>
</form>`;
const senhaCriada = (usuario, senha) => `<form>
<p><b>Acesso criado.</b> Envie estes dados para a coordenação, com o endereço que você usa para entrar:</p>
<p>Usuário: <b>${esc(usuario)}</b></p>
<p class="chave"><code>${senha}</code></p>
<p>Esta senha aparece só agora, vale por 7 dias e precisa ser trocada no primeiro acesso.</p>
<p><a href="/conta">Voltar</a></p>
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
      if (request.method !== "POST")
        return mostrar((c.totp ? desligar(c) : ligar(c, totp)) + trocar(c) + painel(c, await convidado()));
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
      if (d.get("acao") === "painel" || d.get("acao") === "painel-remover") {
        if (!(await credencialValida(c, c.usuario, d.get("senha") || ""))) return irPara("/conta#atual");
        await tentativa.acertou();
        if (d.get("acao") === "painel-remover") {
          await removerConvidado();
          return irPara("/conta#removido");
        }
        const usuario = (await convidado())?.usuario || (d.get("leitura") || "").trim();
        if (!/^[a-z0-9][a-z0-9.-]{2,39}$/i.test(usuario) || usuario.toLowerCase() === c.usuario.toLowerCase())
          return irPara("/conta#usuario");
        return mostrar(senhaCriada(usuario, await criarConvidado(usuario)));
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
