/* Painel da coordenação: busca o resumo pronto em /api/painel e desenha. Não guarda nada neste navegador. */
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const nh = (v) => String(v).replace(".", ",");
  const data = (d) => (d ? d.split("-").reverse().join("/") : "sem prazo");
  const curta = (d) => data(d).slice(0, 5);
  const pl = (n, um, varios) => `${nh(n)} ${n === 1 ? um : varios}`;
  const PERIODOS = [...document.querySelectorAll("#per button")].map((b) => b.dataset.p);
  let atual = PERIODOS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "mes";
  let pedido = 0;
  let ultima = 0;

  const item = (e) => {
    const n = e.id ? (/^\d/.test(e.id) ? "#" : "") + esc(e.id) + " " : "";
    const id = !n
      ? ""
      : e.link
        ? `<a href="${esc(e.link)}" target="_blank" rel="noopener">${n}</a>`
        : `<span class="id">${n}</span>`;
    return id + esc(e.titulo);
  };
  const status = (e) =>
    `<span class="st"><i${e.cor ? ` style="background:${esc(e.cor)}"` : ""}></i>${esc(e.status)}</span>`;
  // ">" no começo do título alinha a coluna à direita
  const nomeCol = (c) => (c[0] === ">" ? c.slice(1) : c);
  const lista = (cab, L) =>
    `<table class="lista"><thead><tr>${cab.map((c) => `<th scope="col"${c[0] === ">" ? ' class="n"' : ""}>${nomeCol(c)}</th>`).join("")}</tr></thead><tbody>${L.map((l) => `<tr>${l.map((x, i) => `<td data-r="${nomeCol(cab[i])}"${cab[i][0] === ">" ? ' class="n"' : ""}>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const caixa = (classe, titulo, corpo, vazio) =>
    `<section class="${classe}"><h2>${titulo}</h2>${corpo || `<p class="mut">${vazio}</p>`}</section>`;
  const texto = (v) => {
    const L = v
      .split(/\r?\n/)
      .map((x) => x.replace(/^\s*[-*•]\s*/, "").trim())
      .filter(Boolean);
    return L.length > 1 ? `<ul>${L.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p>${esc(L[0] || "")}</p>`;
  };
  /** Barras em ordem, uma cor só: o que se compara é o tamanho. */
  const barras = (L, valor, unidade, total) =>
    L.length
      ? `<table class="barras"><tbody>${L.map((x) => `<tr><th scope="row">${x.cor === undefined ? esc(x.nome) : status(x)}</th><td><i style="width:${(x[valor] / L[0][valor]) * 100}%"></i></td><td class="n">${nh(x[valor])}${unidade}</td>${total ? `<td class="n mut">${Math.round((x[valor] / total) * 100)}%</td>` : ""}</tr>`).join("")}</tbody></table>`
      : "";
  function colunas(S, partes, unidade) {
    const soma = (s) => partes.reduce((t, [k]) => t + s[k], 0);
    const mx = Math.max(...S.map(soma), 1);
    const r = (v) => nh(Math.round(v * 100) / 100);
    const dica = (s) =>
      `Semana de ${curta(s.inicio)}\n` + partes.map(([k, nome]) => `${nome}: ${r(s[k])}${unidade}`).join("\n");
    return `<div class="cols" aria-hidden="true">${S.map(
      (s) =>
        `<div class="col${s.noPeriodo ? " on" : ""}" data-dica="${esc(dica(s))}"><b>${soma(s) ? r(soma(s)) : ""}</b>${[
          ...partes,
        ]
          .reverse()
          .map(([k, , c]) =>
            s[k] ? `<i class="${c}" style="height:${Math.max(2, Math.round((s[k] / mx) * 140))}px"></i>` : "",
          )
          .join("")}<span>${curta(s.inicio)}</span></div>`,
    ).join("")}</div><details><summary>Ver em tabela</summary>${lista(
      ["Semana de", ...partes.map(([, n]) => ">" + n)],
      S.map((s) => [data(s.inicio), ...partes.map(([k]) => r(s[k]) + unidade)]),
    )}</details>`;
  }

  function desenha(d) {
    const n = d.numeros;
    const a = d.antes;
    const s = d.situacao;
    const antes = (v) => (a ? `<small>antes: ${v}</small>` : "");
    $("quem").textContent = [d.nome ? d.nome + ", Product Owner" : "Product Owner", d.equipe]
      .filter(Boolean)
      .join(". ");
    $("datas").textContent = `${data(d.de)} a ${data(d.ate)}`;
    const frase = n.horas
      ? `${pl(n.horas, "hora trabalhada", "horas trabalhadas")}, ${n.reunioes}% em reuniões, com ${n.entregas ? pl(n.entregas, "entrega concluída", "entregas concluídas") : "nenhuma entrega concluída"}.`
      : "Nenhuma hora registrada neste período.";
    const hoje = `Hoje há ${pl(s.andamento, "item em andamento", "itens em andamento")}, ${s.bloqueados ? s.bloqueados + " com bloqueio" : "nenhum bloqueio"} e ${s.vencidos ? s.vencidos + " com prazo vencido" : "nenhum prazo vencido"}.`;
    $("painel").innerHTML = [
      `<section><h2>Resumo</h2><p class="frase">${frase} ${hoje}</p><div class="notas">${d.destaques.trim() ? `<div><h3>Destaques</h3>${texto(d.destaques)}</div>` : ""}${d.passos.trim() ? `<div><h3>Próximos passos</h3>${texto(d.passos)}</div>` : ""}</div></section>`,
      `<section class="nums" aria-label="Indicadores"><div><span>Horas trabalhadas</span><b>${nh(n.horas)} h</b>${antes(a && nh(a.horas) + " h")}</div><div><span>Entregas concluídas</span><b>${n.entregas}</b>${antes(a && a.entregas)}</div><div><span>Tempo em reuniões</span><b>${n.reunioes}%</b>${antes(a && a.reunioes + "%")}</div><div><span>Fora do planejado</span><b>${nh(n.foraDoPlano)} h</b>${antes(a && nh(a.foraDoPlano) + " h")}</div></section>`,
      caixa(
        "",
        "Precisa de apoio",
        d.apoio.length &&
          lista(
            ["Item", "Motivo", "Prazo"],
            d.apoio.map((e) => [
              item(e),
              [
                e.bloqueado && (e.motivo ? "Bloqueio: " + esc(e.motivo) : "Bloqueado"),
                e.atraso && `Vencido há ${pl(e.atraso, "dia", "dias")}`,
              ]
                .filter(Boolean)
                .join("<br>"),
              data(e.prazo),
            ]),
          ),
        "Nenhum item bloqueado ou com prazo vencido.",
      ),
      caixa(
        "m7",
        "Horas por semana",
        `<p class="leg"><span><i class="fo"></i>Foco</span><span><i class="re"></i>Reuniões</span><span>Cor forte: período escolhido</span></p>` +
          colunas(
            d.semanas,
            [
              ["foco", "Foco", "fo"],
              ["reunioes", "Reuniões", "re"],
            ],
            " h",
          ),
      ),
      caixa(
        "m5",
        "Entregas por semana",
        `<p class="leg"><span>Cor forte: período escolhido</span></p>` +
          colunas(d.semanas, [["entregas", "Entregas concluídas", "fo"]], ""),
      ),
      caixa("m6", "Tempo por frente", barras(d.frentes, "horas", " h", n.horas), "Sem horas no período."),
      caixa("m6", "Itens abertos por status", barras(d.status, "itens", ""), "Nenhum item aberto."),
      caixa("m6", "Tempo por tipo de atividade", barras(d.tipos, "horas", " h", n.horas), "Sem horas no período."),
      caixa("m6", "Tempo por produto", barras(d.produtos, "horas", " h", n.horas), "Sem horas no período."),
      caixa(
        "",
        "Avanço por Epic",
        d.epics.length &&
          lista(
            ["Epic", "Itens concluídos", ">", ">Horas no período"],
            d.epics.map((e) => [
              item(e),
              `<span class="medida"><i style="width:${(e.prontos / e.total) * 100}%"></i></span>`,
              `${e.prontos} de ${e.total}`,
              e.horas ? nh(e.horas) + " h" : "—",
            ]),
          ),
        "Nenhum Epic com itens vinculados.",
      ),
      caixa(
        "",
        "Em andamento",
        d.andamento.length &&
          lista(
            ["Item", "Status", "Prazo", ">Horas / plano"],
            d.andamento.map((e) => [
              item(e),
              status(e),
              data(e.prazo),
              nh(e.horas) + (e.plano ? " / " + nh(e.plano) : "") + " h",
            ]),
          ),
        "Nada em andamento.",
      ),
      caixa(
        "m7",
        "Entregas concluídas",
        d.concluidos.length &&
          lista(
            ["Item", "Produto", "Conclusão", ">Horas"],
            d.concluidos.map((e) => [item(e), esc(e.produto || "—"), data(e.conclusao), nh(e.horas) + " h"]),
          ),
        "Nenhuma entrega concluída no período.",
      ),
      caixa(
        "m5",
        "Prazos nos próximos 21 dias",
        d.prazos.length &&
          lista(
            ["Item", "Status", "Prazo"],
            d.prazos.map((e) => [item(e), status(e), data(e.prazo)]),
          ),
        "Nenhum prazo nos próximos 21 dias.",
      ),
    ].join("");
  }

  const avisa = (t) => (($("aviso").textContent = t), ($("aviso").hidden = !t));
  async function busca() {
    const meu = ++pedido;
    document
      .querySelectorAll("#per button")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.p === atual)));
    try {
      const r = await fetch("/api/painel?p=" + atual, { cache: "no-store" });
      if (r.status === 401) return location.replace("/entrar");
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      if (meu !== pedido) return; // a pessoa já escolheu outro período
      $("voltar").hidden = !d.dono;
      $("sair").hidden = !!d.dono;
      if (d.vazio) $("painel").innerHTML = "<section>Ainda não há registros no servidor.</section>";
      else desenha(d);
      ultima = Date.now();
      const h = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      $("quando").textContent = "Atualizado às " + h;
      avisa("");
    } catch {
      if (meu !== pedido) return;
      avisa("O servidor não respondeu. O painel tenta de novo sozinho em alguns minutos.");
      if (!ultima) $("painel").innerHTML = "";
    }
  }

  $("per").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    atual = b.dataset.p;
    history.replaceState(null, "", "#" + atual);
    busca();
  });
  const dica = $("dica");
  $("painel").addEventListener("pointermove", (e) => {
    const c = e.target.closest("[data-dica]");
    dica.hidden = !c;
    if (!c) return;
    dica.textContent = c.dataset.dica;
    dica.style.left = Math.min(e.clientX + 14, innerWidth - dica.offsetWidth - 8) + "px";
    dica.style.top = Math.max(8, e.clientY - dica.offsetHeight - 10) + "px";
  });
  $("painel").addEventListener("pointerleave", () => (dica.hidden = true));
  // se a tabela de um gráfico estiver aberta, espera: redesenhar fecharia
  const renova = (ms) =>
    !document.hidden && Date.now() - ultima > ms && !document.querySelector("#painel details[open]") && busca();
  setInterval(() => renova(290e3), 300e3);
  document.addEventListener("visibilitychange", () => renova(60e3));
  busca();
})();
