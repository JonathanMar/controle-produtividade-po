/* Service worker: deixa o aplicativo abrir offline depois da primeira visita (só em https:// ou localhost).
   Estratégia: tenta a rede primeiro (para receber atualizações) e cai para o cache se estiver offline.
   Os DADOS do usuário nunca passam por aqui: ficam no localStorage/IndexedDB do navegador. */
const CACHE = "po-controle-v3.18.0";
const ARQUIVOS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        Promise.all(
          ARQUIVOS.map(async (a) => {
            const r = await fetch(a, { cache: "reload" });
            // sessão vencida: o servidor manda para a tela de entrada, que não pode ser guardada como o aplicativo
            if (!r.ok || r.redirected) throw new Error("não guardado: " + a);
            await c.put(a, r);
          }),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  // login e demonstração não passam pelo cache
  if (/^\/(api\/|entrar|primeiro-acesso|codigo|conta|sair|demo|painel)/.test(u.pathname)) return;
  e.respondWith(
    fetch(r)
      .then((res) => {
        // servidor de casa desligado: abre o aplicativo guardado, que salva aqui e envia quando ele voltar
        if (r.mode === "navigate" && [502, 503, 504].includes(res.status))
          return caches.match("./index.html").then((g) => g || res);
        // só guarda resposta normal do próprio site: um redirecionamento para tela de login não pode virar "o aplicativo"
        if (res.ok && !res.redirected) {
          const copia = res.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(r, copia)));
        }
        return res;
      })
      .catch(async () => {
        const guardado = await caches.match(r, { ignoreSearch: true });
        if (guardado) return guardado;
        // a página só substitui navegação; um ícone que falta não deve receber HTML no lugar
        return (r.mode === "navigate" && (await caches.match("./index.html"))) || Response.error();
      }),
  );
});
