/* QR code em SVG, feito aqui para a chave do autenticador nunca passar por um serviço externo.
   Só o necessário: bytes, correção de erro L, versões 1 a 10 (até 271 caracteres), máscara 0. */
const TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346]; // bytes por versão
const CORRECAO = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18]; // bytes de correção por bloco
const BLOCOS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4];
const ALINHAR = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

function vezes(a, b) {
  let r = 0;
  for (; b; b >>= 1) {
    if (b & 1) r ^= a;
    a = (a << 1) ^ (a & 128 ? 0x11d : 0);
  }
  return r;
}
function reedSolomon(dados, n) {
  let g = [1];
  for (let i = 0, raiz = 1; i < n; i++, raiz = vezes(raiz, 2))
    g = [...g, 0].map((c, k) => c ^ (k ? vezes(g[k - 1], raiz) : 0));
  const resto = Array(n).fill(0);
  for (const b of dados) {
    const f = b ^ resto.shift();
    resto.push(0);
    for (let i = 0; i < n; i++) resto[i] ^= vezes(g[i + 1], f);
  }
  return resto;
}
/** Bits de `valor` seguidos do resto da divisão pelo polinômio `g` (códigos BCH de formato e versão). */
function bch(valor, g, n) {
  let r = valor << n;
  for (let i = 31 - Math.clz32(r); i >= n; i--) if ((r >> i) & 1) r ^= g << (i - n);
  return (valor << n) | r;
}

/** Matriz de booleanos (true = escuro). */
export function qr(texto) {
  const bytes = [...Buffer.from(texto)];
  const util = (v) => TOTAL[v - 1] - CORRECAO[v - 1] * BLOCOS[v - 1];
  let v = 1;
  while (v <= 10 && bytes.length + (v < 10 ? 2 : 3) > util(v)) v++;
  if (v > 10) throw new Error("texto longo demais para o QR code");

  let bits = "0100" + bytes.length.toString(2).padStart(v < 10 ? 8 : 16, "0");
  bits += bytes.map((b) => b.toString(2).padStart(8, "0")).join("") + "0000";
  const dados = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let i = 0; dados.length < util(v); i++) dados.push(i % 2 ? 0x11 : 0xec);

  const nb = BLOCOS[v - 1],
    curto = Math.floor(dados.length / nb),
    curtos = nb - (dados.length % nb);
  const blocos = [];
  for (let i = 0, p = 0; i < nb; i++) blocos.push(dados.slice(p, (p += curto + (i >= curtos ? 1 : 0))));
  const correcoes = blocos.map((b) => reedSolomon(b, CORRECAO[v - 1]));
  const seq = [];
  for (const grupo of [blocos, correcoes])
    for (let i = 0; i < Math.max(...grupo.map((b) => b.length)); i++)
      for (const b of grupo) if (i < b.length) seq.push(b[i]);

  const n = 17 + 4 * v;
  const m = Array.from({ length: n }, () => Array(n).fill(null)); // null = livre para dados
  const poe = (l, c, x) => l >= 0 && c >= 0 && l < n && c < n && (m[l][c] = !!x);
  for (let i = 0; i < n; i++) m[6][i] = m[i][6] = i % 2 === 0;
  const pos = ALINHAR[v - 1];
  for (const l of pos)
    for (const c of pos) {
      if ((l === 6 && (c === 6 || c === n - 7)) || (l === n - 7 && c === 6)) continue;
      for (let y = -2; y <= 2; y++)
        for (let x = -2; x <= 2; x++) poe(l + y, c + x, Math.max(Math.abs(x), Math.abs(y)) !== 1);
    }
  for (const [l, c] of [
    [3, 3],
    [3, n - 4],
    [n - 4, 3],
  ])
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        const d = Math.max(Math.abs(x), Math.abs(y));
        poe(l + y, c + x, d !== 2 && d !== 4);
      }
  const formato = bch(0b01000, 0x537, 10) ^ 0x5412; // correção L, máscara 0
  for (let i = 0; i < 15; i++) {
    const b = (formato >> i) & 1;
    poe(i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, 8, b);
    poe(8, i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i, b);
  }
  poe(n - 8, 8, 1);
  if (v >= 7) {
    const versao = bch(v, 0x1f25, 12);
    for (let i = 0; i < 18; i++) {
      const b = (versao >> i) & 1,
        a = Math.floor(i / 3),
        z = n - 11 + (i % 3);
      poe(a, z, b);
      poe(z, a, b);
    }
  }
  let k = 0;
  for (let c = n - 1, sobe = true; c > 0; c -= 2, sobe = !sobe) {
    if (c === 6) c--;
    for (let i = 0; i < n; i++) {
      const l = sobe ? n - 1 - i : i;
      for (const x of [c, c - 1])
        if (m[l][x] === null) {
          const b = k < seq.length * 8 && (seq[k >> 3] >> (7 - (k & 7))) & 1;
          m[l][x] = !!b !== ((l + x) % 2 === 0);
          k++;
        }
    }
  }
  return m;
}

/** SVG com fundo branco e margem de 4 módulos, para ler também no tema escuro. */
export function qrSvg(texto, titulo) {
  const m = qr(texto),
    t = m.length + 8;
  const d = m.flatMap((l, y) => l.map((x, c) => (x ? `M${c + 4} ${y + 4}h1v1h-1z` : ""))).join("");
  return `<svg class="qr" role="img" aria-label="${titulo}" viewBox="0 0 ${t} ${t}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${t}v${t}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
