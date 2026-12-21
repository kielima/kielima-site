// Service worker do treino. O app precisa abrir e rodar um treino inteiro
// sem rede (motel, academia), então os arquivos do app ficam em cache.
// Bump CACHE sempre que index.html/app.js/style.css/config.js mudarem,
// senão o app instalado continua servindo a versão antiga.
const CACHE = "treino-v2";
// "index.html" fica de fora de propósito: o Cloudflare redireciona (307)
// essa URL para "./", e o Chrome recusa uma navegação respondida pelo
// service worker com uma resposta redirecionada (mesmo caso do foguinho).
const ASSETS = [
  "./",
  "style.css",
  "app.js",
  "config.js",
  "manifest.json",
  "vendor/supabase-2.121.0.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith("treino-") && k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Dados e login do Supabase nunca passam pelo cache.
  if (url.hostname.endsWith("supabase.co")) return;

  // Fontes do Google: cache em segundo plano, para o app offline não perder a tipografia.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const rede = fetch(req).then((r) => { if (r.ok || r.type === "opaque") cache.put(req, r.clone()); return r; }).catch(() => cached);
        return cached || rede;
      })
    );
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Navegação com ?code= (volta do login do Google) vai sempre à rede.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((r) => (r.redirected ? fetch(r.url) : r))
        .catch(() => caches.match("./"))
    );
    return;
  }
  event.respondWith(caches.match(req).then((cached) => cached || fetch(req)));
});
