/* Service worker do Yūdai Cards: guarda o app inteiro para funcionar offline.
   Para publicar uma versão nova, troque VERSAO (o cache antigo é apagado ao ativar)
   e, se criar arquivos novos, coloque-os em ARQUIVOS. */
const VERSAO = "v4";
const CACHE = "yudai-cards-" + VERSAO;
const ARQUIVOS = [
  "/", "/index.html", "/privacidade.html", "/manifest.json", "/css/app.css",
  "/js/app.js", "/js/instalar.js", "/js/core/pack.js", "/js/core/store.js", "/js/core/agenda.js", "/js/core/marcacao.js", "/js/core/apkg.js", "/js/ui/swipe.js", "/js/ui/conta.js", "/js/core/nuvem.js", "/js/core/nuvem-config.js", "/js/core/mescla.js",
  "/vendor/jszip.min.js", "/vendor/sql-wasm.js", "/vendor/sql-wasm.wasm", "/vendor/fzstd.js",
  "/img/logo.png", "/img/favicon-48.png", "/img/apple-touch-icon.png", "/img/icone-192.png", "/img/icone-512.png", "/img/icone-maskable-192.png", "/img/icone-maskable-512.png",
  "/packs/index.json", "/packs/japones/pack.json", "/packs/japones/cards.json", "/packs/japones/frases.json", "/packs/japones/kanji.json",
];
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(ARQUIVOS.map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => {})));
    self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("yudai-cards-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
// rede primeiro (sempre a versão mais nova); sem internet, usa o cache
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Firebase (gstatic, googleapis, firebaseapp…) e qualquer outro domínio passam direto, sem cache:
  // login e banco de dados precisam sempre falar com o servidor de verdade.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/__/")) return; // rotas internas do Firebase Auth, se um dia houver proxy
  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === "basic") { const c = await caches.open(CACHE); c.put(req, res.clone()); }
      return res;
    } catch (err) {
      const c = await caches.open(CACHE);
      return (await c.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? await c.match("/") : undefined) || Response.error();
    }
  })());
});
