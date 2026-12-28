// Garde le jeu sur l'appareil : il s'ouvre comme une application et marche sans réseau (sauf les parties entre amis).
// Rien à modifier ici : la liste des fichiers est lue dans index.html, et le « ?v= » de chaque adresse sépare les versions.
const CACHE = "grand-virage", PAGE = new URL("./", self.registration.scope).href;

// Télécharge d'abord tous les fichiers de la version en ligne, et ne remplace l'ancienne page qu'à la fin :
// une mise à jour coupée au milieu laisse donc l'ancienne version intacte.
async function garder(reponse) {
  const cache = await caches.open(CACHE), html = await reponse.clone().text(), adresses = new Set();
  const noter = (texte, motif, base) => { for (const [, a] of texte.matchAll(motif)) { const u = new URL(a, base); if (u.origin === location.origin) adresses.add(u.href); } };
  noter(html, /<(?:script|link)[^>]+(?:src|href)="(?!data:)([^"]+)"/g, PAGE);
  const prendre = async a => { let r = await cache.match(a); if (!r || !a.includes("?v=")) { r = await fetch(a, { cache: "no-cache" }); if (!r.ok) throw new Error(a + " : " + r.status); await cache.put(a, r.clone()); } return r; };
  for (const a of [...adresses]) { const r = await prendre(a); if (a.includes(".css")) noter(await r.text(), /url\(([^)]+)\)/g, a); if (a.includes(".webmanifest")) for (const i of (await r.json()).icons) adresses.add(new URL(i.src, a).href); }
  await Promise.all([...adresses].map(prendre));
  await cache.put(PAGE, reponse);
  for (const q of await cache.keys()) if (q.url !== PAGE && !adresses.has(q.url)) await cache.delete(q); // anciennes versions
}

self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(fetch(PAGE, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return garder(r); })); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  const q = e.request; if (q.method !== "GET" || !q.url.startsWith(PAGE)) return;
  if (q.mode === "navigate") { // la page : la version en ligne si le réseau répond en 4 s, sinon celle gardée
    const enLigne = fetch(PAGE, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r; });
    e.waitUntil(enLigne.then(r => garder(r.clone())).catch(() => {}));
    e.respondWith((async () => {
      const gardee = await caches.match(PAGE); if (!gardee) return enLigne.then(r => r.clone());
      return Promise.race([enLigne.then(r => r.clone()), new Promise(ok => setTimeout(ok, 4000, gardee))]).catch(() => gardee);
    })());
  } else e.respondWith(caches.match(q).then(r => r || fetch(q)));
});
