// Guarda la app en el móvil para jugar sin conexión. Con red usa siempre la versión nueva.
const CACHE = "timesup-v1";
const ARCHIVOS = ["./", "index.html", "estilo.css", "app.js", "juego.js", "palabras.txt",
  "manifest.webmanifest", "icono-192.png", "icono-512.png"];

self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));

self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          const copia = r.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copia)));
        }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
