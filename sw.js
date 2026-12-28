/* Service worker: deixa o aplicativo abrir offline depois da primeira visita (só em https:// ou localhost).
   Estratégia: tenta a rede primeiro (para receber atualizações) e cai para o cache se estiver offline.
   Os DADOS do usuário nunca passam por aqui: ficam no localStorage/IndexedDB do navegador. */
const CACHE = "po-controle-v3.5.0";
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
      .then((c) => c.addAll(ARQUIVOS))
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
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(r)
      .then((res) => {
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
