// Service worker : met le site en cache pour un chargement rapide / hors ligne.
// Les appels à Supabase ne sont jamais mis en cache.
const CACHE = "nouvel-an-v3";
const FICHIERS = ["./", "index.html", "app.js", "config.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Réseau d'abord (pour avoir la dernière version), cache en secours
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copie = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copie));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
