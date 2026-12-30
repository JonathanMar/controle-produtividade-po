/* Resumo que a coordenação vê. Tudo é calculado aqui e só sai o que está escrito neste arquivo: o diário, as pausas e
   ausências, as observações e o ponto nunca chegam ao navegador dela. Horas só por semana ou por período, porque um
   dia zerado já contaria uma ausência. As contas são as mesmas do aplicativo (tests/painel.test.js compara). */
const PAUSA = "Pausa ou ausência";
const REUNIAO = "Reunião";
const MANUAL = "Lançado no entregável";
const num = (v) => parseFloat(v) || 0;
const r1 = (v) => Math.round(v * 100) / 100;
const txt = (v, n = 300) => String(v ?? "").slice(0, n);
const ehDia = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
const url = (v) => /^https?:\/\//.test(v || "");

export function soma(d, n) {
  const x = new Date(d + "T12:00Z");
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const segunda = (d) => soma(d, -((new Date(d + "T12:00Z").getUTCDay() + 6) % 7));
const mes = (d) => d.slice(0, 8) + "01";
export const hojeAqui = (agora = new Date()) => agora.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

/** Períodos aceitos: [início, fim, início anterior, fim anterior, chave dos textos do relatório]. */
export function periodo(nome, hoje) {
  const s = segunda(hoje);
  const m = mes(hoje);
  const ma = mes(soma(m, -1));
  const mesAntes = (p0, p1) => {
    const fim = soma(p0, -1);
    const alvo = mes(fim).slice(0, 8) + p1.slice(8);
    return [mes(fim), soma(p1, 1).endsWith("-01") || alvo > fim ? fim : alvo];
  };
  const t = mes(soma(ma, -1));
  const n = dias(t, hoje) + 1;
  const P = {
    semana: [s, hoje, soma(s, -7), soma(hoje, -7), "s" + s],
    "semana-passada": [soma(s, -7), soma(s, -1), soma(s, -14), soma(s, -8), "s" + soma(s, -7)],
    mes: [m, hoje, ...mesAntes(m, hoje), "m" + m],
    "mes-passado": [ma, soma(m, -1), ...mesAntes(ma, soma(m, -1)), "m" + ma],
    trimestre: [t, hoje, soma(t, -n), soma(t, -1), ""],
  };
  return Object.hasOwn(P, nome) ? P[nome] : undefined;
}

export function resumir(dados, nome, hoje = hojeAqui()) {
  const p = periodo(nome, hoje);
  if (!p) return null;
  const [de, ate, antesDe, antesAte, chave] = p;
  const E = dados.ent.filter((e) => typeof e.uid === "string");
  const por = new Map(E.map((e) => [e.uid, e]));
  // horas de trabalho: as do diário, menos pausas e ausências, mais as lançadas direto no entregável
  const H = [
    ...dados.diario.filter((r) => r.tipo !== PAUSA && ehDia(r.data)),
    ...E.flatMap((e) =>
      (Array.isArray(e.hLog) ? e.hLog : [])
        .filter((x) => ehDia(x?.d))
        .map((x) => ({ data: x.d, hReal: x.h, frente: e.frente, tipo: MANUAL, eu: e.uid })),
    ),
  ];
  const entre = (a, b) => H.filter((r) => r.data >= a && r.data <= b);
  const total = (L) => L.reduce((s, r) => s + num(r.hReal), 0);
  const aberto = (e) => !["Concluído", "Cancelado"].includes(e.status);
  const feitos = (a, b) => E.filter((e) => e.status === "Concluído" && e.conclusao >= a && e.conclusao <= b);
  const numeros = (a, b) => {
    const D = entre(a, b);
    const h = total(D);
    return {
      horas: r1(h),
      entregas: feitos(a, b).length,
      reunioes: h ? Math.round((total(D.filter((r) => r.tipo === REUNIAO)) / h) * 100) : 0,
      foraDoPlano: r1(total(D.filter((r) => r.tipo === "Imprevisto" || r.planejada === "Não"))),
    };
  };

  const D = entre(de, ate);
  const agrupa = (f) => {
    const m = new Map();
    D.forEach((r) => m.set(f(r), (m.get(f(r)) || 0) + num(r.hReal)));
    const L = [...m].filter(([, h]) => h > 0).sort((a, b) => b[1] - a[1]);
    const resto = L.length > 8 ? L.splice(7) : [];
    if (resto.length) L.push(["Outros", resto.reduce((s, x) => s + x[1], 0)]);
    return L.map(([n, h]) => ({ nome: txt(n, 80), horas: r1(h) }));
  };
  const noItem = new Map();
  D.forEach((r) => r.eu && noItem.set(r.eu, (noItem.get(r.eu) || 0) + num(r.hReal)));
  const doDiario = new Map();
  dados.diario.forEach((r) => r.eu && r.tipo !== PAUSA && doDiario.set(r.eu, (doDiario.get(r.eu) || 0) + num(r.hReal)));
  const horasDe = (e) => r1(num(e.hReal) + (doDiario.get(e.uid) || 0));

  const modelo = dados.app?.urlItem;
  const item = (e) => {
    const id = txt(e.id, 30);
    const comLink = url(modelo) && /^[A-Za-z0-9][\w.-]{0,29}$/.test(id);
    const c = encodeURIComponent(id);
    return {
      id,
      titulo: txt(e.titulo || "(sem título)"),
      tipo: txt(e.tipo, 40),
      link: !comLink ? "" : modelo.includes("{id}") ? modelo.replace("{id}", c) : modelo + c,
    };
  };
  const cor = (e) => (dados.cfg?.st || []).find((x) => x?.n === e.status)?.c;
  const status = (e) => ({ status: txt(e.status, 60), cor: /^#[0-9a-f]{6}$/i.test(cor(e)) ? cor(e) : "" });
  const prazo = (e) => (ehDia(e.prazo) ? e.prazo : "");

  // doze semanas terminando na do fim do período
  const semanas = Array.from({ length: 12 }, (_, i) => {
    const a = soma(segunda(ate), -7 * (11 - i));
    const S = entre(a, soma(a, 6));
    const re = total(S.filter((r) => r.tipo === REUNIAO));
    return {
      inicio: a,
      foco: r1(total(S) - re),
      reunioes: r1(re),
      entregas: feitos(a, soma(a, 6)).length,
      noPeriodo: soma(a, 6) >= de && a <= ate,
    };
  });

  const filhos = new Map();
  E.forEach((e) => e.pai && filhos.set(e.pai, [...(filhos.get(e.pai) || []), e]));
  const abaixo = (u, visto = new Set()) =>
    visto.has(u) ? [] : (visto.add(u), (filhos.get(u) || []).flatMap((f) => [f, ...abaixo(f.uid, visto)]));
  const grupo = (e) => ["Epic", "Feature"].includes(e.tipo);
  const andamento = E.filter(
    (e) => ["Em andamento", "Em Desenvolvimento", "Bloqueado"].includes(e.status) && !(grupo(e) && filhos.has(e.uid)),
  );
  const bloqueado = (e) => aberto(e) && (e.status === "Bloqueado" || !!String(e.bloqueio || "").trim());
  const vencido = (e) => aberto(e) && prazo(e) && e.prazo < hoje;
  const porPrazo = (a, b) => (a.prazo < b.prazo ? -1 : 1);
  const concluidos = feitos(de, ate);
  const nota = dados.app?.rel?.notas?.[chave];
  const antes = numeros(antesDe, antesAte);
  return {
    hoje,
    de,
    ate,
    antesDe,
    antesAte,
    nome: txt(dados.app?.rel?.nome, 80),
    equipe: txt(dados.app?.rel?.equipe, 80),
    destaques: txt(nota?.d, 4000),
    passos: txt(nota?.n, 4000),
    numeros: numeros(de, ate),
    antes: antes.horas || antes.entregas ? antes : null,
    situacao: {
      andamento: andamento.length,
      bloqueados: E.filter(bloqueado).length,
      vencidos: E.filter(vencido).length,
    },
    semanas,
    frentes: agrupa((r) => r.frente || "Sem frente"),
    tipos: agrupa((r) => r.tipo || "Sem tipo"),
    produtos: agrupa((r) => String(por.get(r.eu)?.produto || "").trim() || "Sem produto"),
    status: [...new Set(E.filter((e) => aberto(e) && !(grupo(e) && filhos.has(e.uid))).map((e) => e.status))]
      .map((s) => {
        const L = E.filter((e) => e.status === s && !(grupo(e) && filhos.has(e.uid)));
        return { ...status(L[0]), itens: L.length };
      })
      .sort((a, b) => b.itens - a.itens),
    apoio: E.filter((e) => bloqueado(e) || vencido(e)).map((e) => ({
      ...item(e),
      bloqueado: bloqueado(e),
      motivo: txt(e.bloqueio),
      prazo: prazo(e),
      atraso: vencido(e) ? dias(e.prazo, hoje) : 0,
    })),
    concluidos: [...concluidos]
      .sort((a, b) => (a.conclusao < b.conclusao ? 1 : -1))
      .map((e) => ({ ...item(e), produto: txt(e.produto, 120), conclusao: e.conclusao, horas: horasDe(e) })),
    andamento: andamento.map((e) => ({
      ...item(e),
      ...status(e),
      prazo: prazo(e),
      horas: horasDe(e),
      plano: r1(num(e.hPlan)),
    })),
    epics: E.filter((e) => e.tipo === "Epic" && e.status !== "Cancelado")
      .map((e) => {
        const T = abaixo(e.uid);
        const I = T.filter((x) => !grupo(x) && x.status !== "Cancelado");
        return {
          e,
          total: I.length,
          prontos: I.filter((x) => x.status === "Concluído").length,
          horas: r1([e, ...T].reduce((s, x) => s + (noItem.get(x.uid) || 0), 0)),
        };
      })
      .filter((x) => x.total && (aberto(x.e) || x.horas || concluidos.includes(x.e)))
      .map(({ e, ...x }) => ({ ...item(e), ...x })),
    prazos: E.filter((e) => aberto(e) && prazo(e) && e.prazo >= hoje && e.prazo <= soma(hoje, 21))
      .sort(porPrazo)
      .map((e) => ({ ...item(e), ...status(e), prazo: e.prazo })),
  };
}
