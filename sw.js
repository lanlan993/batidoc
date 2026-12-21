// Kazdom — service worker : rend l'application installable et ouvre l'écran même sans réseau.
// Toujours le réseau d'abord (les mises à jour arrivent tout de suite) ; la copie locale ne sert qu'hors connexion.
// « no-cache » : le navigateur redemande toujours au serveur si le fichier a changé (sinon il gardait l'ancien jusqu'à 10 minutes).
// Ne touche jamais aux données (Supabase, Stripe, autres sites) : seulement les fichiers du site.
const CACHE = "kazdom-v2";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png"]))); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  const frais = r.mode === "navigate" ? fetch(r.url, { cache: "no-cache", credentials: "same-origin" }) : fetch(new Request(r, { cache: "no-cache" }));
  e.respondWith(frais.then((rep) => {
    if (rep.ok) { const copie = rep.clone(); caches.open(CACHE).then((c) => c.put(r, copie)); }
    return rep;
  }).catch(() => caches.match(r, { ignoreSearch: r.mode === "navigate" }).then((m) => m || (r.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
});
