// Radio du jeu : les chansons choisies par le joueur, rangées en chaînes.
// Les fichiers restent dans la mémoire du navigateur (IndexedDB) : rien n'est envoyé sur Internet.
const Radio = (() => {
  const { $, stock } = Interface, MAX = 9, DEFAUT = [
    { id: "layali", nom: "Layali", genre: "Musique arabe", icone: "layali", couleur: "#ffb347" }, { id: "boulevard", nom: "Boulevard", genre: "Pop américaine", icone: "boulevard", couleur: "#ff5c8a" },
    { id: "platines", nom: "Double Platine", genre: "Mashups et remix", icone: "platines", couleur: "#19d3da" }, { id: "basse", nom: "Basse Fréquence", genre: "NCS et électro", icone: "basse", couleur: "#b9ff2e" },
    { id: "terrain", nom: "Tout-terrain", genre: "Autres", icone: "terrain", couleur: "#ff8a3d" }];
  const TEINTES = ["#2f6bff", "#c04dff", "#00c08b", "#ff3b1f"];
  let chaines = [], titres = [], base = null, son = null, jeu = null, prete;

  // ---------- Mémoire du navigateur ----------
  const ouvrirBase = () => new Promise((ok, non) => { const r = indexedDB.open("grand-virage-radio", 1); r.onupgradeneeded = () => { r.result.createObjectStore("chaines", { keyPath: "id" }); r.result.createObjectStore("titres", { keyPath: "id" }); r.result.createObjectStore("sons"); }; r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
  const op = (table, mode, f) => new Promise((ok, non) => { if (!base) return non(new Error("mémoire indisponible")); const t = base.transaction(table, mode), r = f(t.objectStore(table)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => non(t.error || new Error("mémoire pleine")); });
  async function charger() {
    try { base = await ouvrirBase(); chaines = await op("chaines", "readonly", s => s.getAll()); titres = await op("titres", "readonly", s => s.getAll()); } catch (e) { console.warn("Radio : mémoire du navigateur indisponible.", e); }
    if (!chaines.length) { chaines = DEFAUT.map((c, rang) => ({ ...c, rang })); if (base) for (const c of chaines) await op("chaines", "readwrite", s => s.put(c)).catch(() => {}); }
    chaines.sort((a, b) => a.rang - b.rang); titres.sort((a, b) => a.rang - b.rang); for (const c of chaines) if (c.image) c.url = URL.createObjectURL(c.image);
  }
  const garder = c => { const { url, ...r } = c; return op("chaines", "readwrite", s => s.put(r)).catch(() => {}); };
  const de = id => titres.filter(t => t.chaine === id), parId = id => chaines.find(c => c.id === id);
  const embleme = (c, z = document.createElement("span")) => { z.className = "embleme"; z.style.setProperty("--c", c.couleur); z.innerHTML = ""; if (c.url) { const i = new Image(); i.src = c.url; i.alt = ""; z.append(i); } else z.innerHTML = IconesRadio.dessiner(c.icone, c.couleur); return z; };

  // ---------- Lecture d'un fichier : titre et artiste (étiquettes ID3 des MP3), sinon le nom du fichier ----------
  async function etiquettes(f) {
    const nu = f.name.replace(/\.[^.]+$/, "").replace(/_/g, " ").replace(/\s*[\[(](official|lyrics?|audio|video|clip|ncs release|hd|hq|4k)[^\])]*[\])]/gi, "").replace(/^\d{1,3}[\s.-]+/, "").trim(), c = nu.split(/\s+[-–—]\s+/), r = { nom: c.length > 1 ? c.slice(1).join(" - ") : nu, artiste: c.length > 1 ? c[0] : "" };
    try {
      const t = new Uint8Array(await f.slice(0, 10).arrayBuffer()); if (String.fromCharCode(t[0], t[1], t[2]) !== "ID3") return r; const v = t[3], z7 = (d, i) => d[i] << 21 | d[i + 1] << 14 | d[i + 2] << 7 | d[i + 3], fin = Math.min(z7(t, 6), 400000), d = new Uint8Array(await f.slice(10, 10 + fin).arrayBuffer());
      for (let i = 0; i + 10 < d.length;) { const k = String.fromCharCode(d[i], d[i + 1], d[i + 2], d[i + 3]); if (!/^[A-Z0-9]{4}$/.test(k)) break; const n = v === 4 ? z7(d, i + 4) : (d[i + 4] << 24 | d[i + 5] << 16 | d[i + 6] << 8 | d[i + 7]) >>> 0; if (k === "TIT2" || k === "TPE1") { const x = d.subarray(i + 11, i + 10 + n), s = new TextDecoder(["windows-1252", "utf-16", "utf-16be", "utf-8"][d[i + 10]] || "utf-8").decode(x).replace(/\0+$/, "").split("\0")[0].trim(); if (s) r[k === "TIT2" ? "nom" : "artiste"] = s; } i += 10 + n; }
    } catch {} return r;
  }
  const duree = f => new Promise(ok => { const a = new Audio(), u = URL.createObjectURL(f), fin = v => { clearTimeout(m); URL.revokeObjectURL(u); a.removeAttribute("src"); ok(v); }, m = setTimeout(() => fin(0), 12000); a.preload = "metadata"; a.onloadedmetadata = () => fin(Number.isFinite(a.duration) ? a.duration : 210); a.onerror = () => fin(0); a.src = u; });
  async function importer(id, fichiers) {
    const l = [...fichiers], refus = []; let n = 0; if (!l.length) return; if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    for (const f of l) { etatAjout(`Ajout ${++n} sur ${l.length} : ${f.name}`, n / l.length); const d = await duree(f); if (!d) { refus.push(f.name); continue; }
      const t = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), chaine: id, ...await etiquettes(f), duree: d, taille: f.size, rang: Date.now() + n };
      try { await op("sons", "readwrite", s => s.put(new Blob([f], { type: f.type || "audio/mpeg" }), t.id)); await op("titres", "readwrite", s => s.put(t)); titres.push(t); emission(id, true); } catch { refus.push(f.name); etatAjout("Il n'y a plus assez de place sur cet appareil.", 0); break; } }
    peindreStudio(); peindrePastille(); const ok = l.length - refus.length; etatAjout((ok ? `${ok} ${ok > 1 ? "musiques ajoutées" : "musique ajoutée"}. ` : "") + (refus.length ? `Impossible de lire : ${refus.slice(0, 3).join(", ")}${refus.length > 3 ? "…" : ""}. Utilise des fichiers MP3, M4A, OGG ou WAV non protégés.` : ""), 0, 6000);
    if (ok && etatRadio.veut === null && stock.lire("radioChaine", 0) === 0) { etatRadio.veut = id; stock.ecrire("radioChaine", id); } // première musique ajoutée : elle passera dès le départ
    if (ok && etatRadio.veut === id && !etatRadio.titre && etatRadio.enJeu) jouer();
  }

  // ---------- Émission : chaque chaîne continue d'avancer pendant qu'on en écoute une autre, comme une vraie radio ----------
  const emissions = {}, heure = () => performance.now() / 1000;
  function emission(id, neuf) {
    const l = de(id); let e = emissions[id]; if (e && !neuf) return e; const vieux = e ? e.ordre.filter(t => l.includes(t)) : [], reste = l.filter(t => !vieux.includes(t)); for (let i = reste.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [reste[i], reste[j]] = [reste[j], reste[i]]; }
    return emissions[id] = { ordre: [...vieux, ...reste], debut: e ? e.debut : null };
  }
  function maintenant(id) { const e = emission(id), total = e.ordre.reduce((s, t) => s + t.duree, 0); if (!total) return null; if (e.debut === null) e.debut = heure(); let x = (heure() - e.debut) % total; for (const [i, t] of e.ordre.entries()) { if (x < t.duree) return { t, i, x }; x -= t.duree; } return { t: e.ordre[0], i: 0, x: 0 }; }
  function caler(id, i, x = 0) { const e = emission(id); e.debut = heure() - x - e.ordre.slice(0, i).reduce((s, t) => s + t.duree, 0); }

  // ---------- Son ----------
  const etatRadio = { veut: null, titre: null, enJeu: false, partie: false, pause: false }; // enJeu : la radio a le droit de jouer (après le premier geste) ; partie : on conduit
  let el = null, url = null, noeuds = null, volume = .7, jeton = 0, echecs = 0;
  function brancher() {
    if (noeuds || !son || !son.c) return; const c = son.c; el = new Audio(); el.preload = "auto"; const src = c.createMediaElementSource(el), f = c.createBiquadFilter(), g = c.createGain(), a = c.createAnalyser(); f.type = "lowpass"; f.frequency.value = 20000; f.Q.value = .5; g.gain.value = 0; a.fftSize = 256; a.smoothingTimeConstant = .72; src.connect(f).connect(g).connect(a).connect(c.destination); noeuds = { f, g, a, d: new Uint8Array(128) };
    el.onended = () => { if (!etatRadio.veut) return; const m = emission(etatRadio.veut), i = m.ordre.indexOf(etatRadio.titre); caler(etatRadio.veut, (i + 1) % Math.max(1, m.ordre.length)); jouer(); };
    el.onerror = () => { if (el.getAttribute("src") && ++echecs < 4) suivant(); };
  }
  function ambiance(k = .25) { if (!noeuds) return; const t = son.c.currentTime, on = etatRadio.enJeu && etatRadio.titre && son.actif && !essai; noeuds.g.gain.setTargetAtTime(on ? volume * (etatRadio.pause ? .45 : etatRadio.partie ? 1 : .8) : 0, t, k); noeuds.f.frequency.setTargetAtTime(etatRadio.pause ? 480 : 20000, t, .12); son.retrait(on && etatRadio.partie && !etatRadio.pause ? 1 - .42 * volume : 1); }
  function gresillement(t = .34) { if (!son || !son.c || !son.actif) return; const c = son.c, n = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = son.bruit; b.type = "bandpass"; b.Q.value = 1.6; b.frequency.setValueAtTime(900, n); b.frequency.exponentialRampToValueAtTime(3800, n + t * .5); b.frequency.exponentialRampToValueAtTime(1300, n + t); g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(.16 * volume, n + .02); g.gain.setValueAtTime(.16 * volume, n + t * .55); g.gain.exponentialRampToValueAtTime(.0001, n + t); s.connect(b).connect(g).connect(c.destination); s.start(n, Math.random()); s.stop(n + t + .02); }
  async function jouer() {
    const id = etatRadio.veut, k = ++jeton; brancher(); if (!id || !el) return; const m = maintenant(id); if (!m) { etatRadio.titre = null; el.pause(); ambiance(); peindrePastille(); return; }
    let b; try { b = await op("sons", "readonly", s => s.get(m.t.id)); } catch {} if (k !== jeton) return; if (!b) { if (++echecs < 4) suivant(); return; }
    if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); etatRadio.titre = m.t; el.src = url; const x = maintenant(id); if (x && x.t === m.t && x.x > 1.5) el.currentTime = x.x; try { if (etatRadio.enJeu) await el.play(); echecs = 0; } catch {} ambiance(.18); peindrePastille(true); peindreCentre();
    if ("mediaSession" in navigator && window.MediaMetadata) { navigator.mediaSession.metadata = new MediaMetadata({ title: m.t.nom, artist: m.t.artiste || parId(id).nom, album: "Radio " + parId(id).nom }); try { navigator.mediaSession.setActionHandler("nexttrack", suivant); } catch {} }
  }
  function regler(id) { // change de chaîne ; null = éteindre
    if (id && !parId(id)) id = null; const change = id !== etatRadio.veut; etatRadio.veut = id; stock.ecrire("radioChaine", id); if (!id) { jeton++; etatRadio.titre = null; ambiance(.08); if (el) { const k = jeton; setTimeout(() => { if (k === jeton) el.pause(); }, 400); } peindrePastille(true); return; }
    if (change) { echecs = 0; gresillement(); if (noeuds) noeuds.g.gain.setTargetAtTime(0, son.c.currentTime, .03); } jouer();
  }
  function suivant() { const id = etatRadio.veut; if (!id) return; const e = emission(id); if (!e.ordre.length) return; const i = Math.max(0, e.ordre.indexOf(etatRadio.titre)); caler(id, (i + 1) % e.ordre.length); gresillement(.16); jouer(); }

  // ---------- Pastille à l'écran ----------
  let barres = null, rideau;
  function peindrePastille(annonce) {
    const p = $("pastille"), c = parId(etatRadio.veut), t = etatRadio.titre; p.style.setProperty("--c", c ? c.couleur : "#93a3bd"); const z = p.querySelector(".embleme"); if (p.dataset.c !== (c ? c.id + (c.url || c.icone) : "0")) { embleme(c || { icone: "antenne", couleur: "#3b4c6e" }, z); p.dataset.c = c ? c.id + (c.url || c.icone) : "0"; }
    p.querySelector("b").textContent = c ? c.nom : "Radio"; p.querySelector("small").textContent = t ? t.nom + (t.artiste ? ` · ${t.artiste}` : "") : c ? "Aucune musique" : "Éteinte"; p.classList.toggle("joue", !!t);
    const l = $("lecteur"), e = l.querySelector(".embleme"); l.style.setProperty("--c", c ? c.couleur : "#ffb800"); l.classList.toggle("allume", !!c); l.classList.toggle("joue", !!t); if (c && e.dataset.c !== p.dataset.c) { embleme(c, e); e.dataset.c = p.dataset.c; } l.querySelector("b").textContent = c ? c.nom : "Radio"; l.querySelector("small").textContent = t ? t.nom + (t.artiste ? ` · ${t.artiste}` : "") : c ? "Ajoute tes musiques" : titres.length ? "Éteinte" : "Ajoute tes musiques"; $("radioSuivant").hidden = !t || de(c.id).length < 2;
    if (annonce) { p.classList.remove("annonce"); void p.offsetWidth; p.classList.add("annonce"); clearTimeout(rideau); rideau = setTimeout(() => p.classList.remove("annonce"), 5200); }
  }
  setInterval(() => { // les barres suivent vraiment la musique
    if (!etatRadio.enJeu || !noeuds || !etatRadio.titre || document.hidden) return; noeuds.a.getByteFrequencyData(noeuds.d); barres ||= [...document.querySelectorAll(".niveaux i")]; const B = [2, 5, 10, 19, 34]; barres.forEach((b, i) => { b.style.transform = `scaleY(${(.12 + .88 * (noeuds.d[B[i % 5]] / 255) ** 1.3).toFixed(2)})`; });
    if (roueOuverte) $("roue").style.setProperty("--pouls", (noeuds.d[2] / 255).toFixed(2));
  }, 66);

  // ---------- Roue de sélection ----------
  let roueOuverte = false, vise = 0, postes = [], attente, tOuvert = 0;
  const liste = () => [...chaines, { id: null, nom: "Éteindre", genre: "Radio coupée", icone: "eteinte", couleur: "#93a3bd" }];
  function construireRoue() {
    const L = liste(), z = $("postes"); z.innerHTML = ""; postes = L.map((c, i) => { const b = document.createElement("button"), a = i / L.length * 360; b.className = "poste"; b.style.setProperty("--ang", a + "deg"); b.style.setProperty("--n", i); b.style.setProperty("--c", c.couleur); b.append(embleme(c)); b.setAttribute("aria-label", c.nom); if (c.id && !de(c.id).length) b.classList.add("vide"); b.onpointerenter = e => { if (e.pointerType === "mouse") viser(i); }; b.onclick = () => { viser(i, true); if (!c.id || de(c.id).length) fermerRoue(); }; z.append(b); return b; });
    $("graduations").innerHTML = Array.from({ length: 120 }, (_, i) => `<path d="M0 ${-(i % 10 ? 141 : 136)}V-147" transform="rotate(${i * 3})"${i % 10 ? "" : ' class="grand"'}/>`).join("");
  }
  function viser(i, tout) {
    const L = liste(); i = (i + L.length) % L.length; const change = i !== vise || tout; vise = i; const c = L[i], r = $("roue"); r.style.setProperty("--c", c.couleur); const a = i / L.length * 360, av = viser.a || 0, k = ((a - av) % 360 + 540) % 360 - 180; viser.a = av + k; r.style.setProperty("--aiguille", viser.a + "deg"); postes.forEach((b, j) => b.classList.toggle("vise", j === i)); peindreCentre(); if (!change) return; if (son) son.tic("survol");
    clearTimeout(attente); const f = () => { if (c.id !== etatRadio.veut && (!c.id || de(c.id).length)) regler(c.id); peindreCentre(); }; tout ? f() : attente = setTimeout(f, 170);
  }
  function peindreCentre() { if (!roueOuverte) return; const c = liste()[vise], n = c.id ? de(c.id).length : 0, m = c.id && (c.id === etatRadio.veut && etatRadio.titre || (maintenant(c.id) || {}).t); $("roueNom").textContent = c.nom; $("roueGenre").textContent = c.genre; $("roueTitre").textContent = !c.id ? "" : m ? m.nom : "Cette chaîne est vide"; $("roueArtiste").textContent = m && m.artiste || ""; $("roueSuivant").hidden = n < 2; $("roueAjouter").hidden = !c.id || n > 0; }
  function ouvrirRoue() { if (roueOuverte || !jeu.peut()) return; if (son) son.demarrer(); roueOuverte = true; tOuvert = performance.now(); construireRoue(); viser.a = undefined; vise = -1; const i = liste().findIndex(c => c.id === etatRadio.veut); $("roue").hidden = false; viser(i < 0 ? 0 : i); clearTimeout(attente); document.body.classList.add("radio-ouverte"); gresillement(.12); }
  function fermerRoue() { if (!roueOuverte) return; roueOuverte = false; const r = $("roue"); r.classList.add("sort"); document.body.classList.remove("radio-ouverte"); setTimeout(() => { r.classList.remove("sort"); if (!roueOuverte) r.hidden = true; }, 210); document.activeElement && document.activeElement.blur(); }

  // ---------- Studio : gérer les chaînes et les musiques ----------
  let choisie = null, studio = false, avantStudio = null, essai = null;
  const mo = o => o > 1e9 ? (o / 1e9).toFixed(1).replace(".", ",") + " Go" : Math.max(1, Math.round(o / 1e6)) + " Mo", mn = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  let effacer; function etatAjout(t, k, d) { $("etatAjout").textContent = t; $("jaugeAjout").hidden = !k; $("jaugeAjout").firstElementChild.style.width = k * 100 + "%"; clearTimeout(effacer); if (d) effacer = setTimeout(() => etatAjout("", 0), d); }
  function peindreStudio() {
    if (!studio) return; const c = parId(choisie) || chaines[0]; choisie = c.id; const l = de(c.id), s = $("studio"); s.style.setProperty("--c", c.couleur); s.style.setProperty("--a", c.couleur);
    $("listeChaines").replaceChildren(...chaines.map(x => { const b = document.createElement("button"), t = document.createElement("span"), n = document.createElement("b"), g = document.createElement("small"), q = de(x.id).length; b.className = "chaine"; b.style.setProperty("--c", x.couleur); b.setAttribute("aria-pressed", x === c); n.textContent = x.nom; g.textContent = q ? `${q} ${q > 1 ? "musiques" : "musique"}` : "Vide"; t.append(n, g); b.append(embleme(x), t); b.onclick = () => { stopEssai(); choisie = x.id; etatAjout("", 0); peindreStudio(); }; return b; }));
    $("nouvelleChaine").hidden = chaines.length >= MAX; embleme(c, $("grandEmbleme")); if ($("nomChaine") !== document.activeElement) $("nomChaine").value = c.nom; if ($("genreChaine") !== document.activeElement) $("genreChaine").value = c.genre; $("iconeOrigine").hidden = !c.image; $("supprimerChaine").hidden = chaines.length < 2; $("supprimerChaine").textContent = "Supprimer la chaîne"; delete $("supprimerChaine").dataset.sur;
    $("compteChaine").textContent = l.length ? `${l.length} ${l.length > 1 ? "musiques" : "musique"}, ${Math.max(1, Math.round(l.reduce((a, t) => a + t.duree, 0) / 60))} min` : ""; const total = titres.reduce((a, t) => a + t.taille, 0); $("placeRadio").textContent = total ? `${mo(total)} utilisés sur cet appareil` : "Les musiques restent sur cet appareil.";
    $("vide").hidden = l.length > 0; $("titres").hidden = !l.length; $("titres").replaceChildren(...l.map(t => { const r = document.createElement("li"), j = document.createElement("button"), x = document.createElement("span"), n = document.createElement("b"), a = document.createElement("small"), d = document.createElement("time"), m = document.createElement("select"), o = document.createElement("button"); j.className = "ecouter"; j.setAttribute("aria-label", "Écouter " + t.nom); j.onclick = () => essayer(t, r); n.textContent = t.nom; a.textContent = t.artiste || "Artiste inconnu"; x.append(n, a); d.textContent = mn(t.duree);
      m.setAttribute("aria-label", "Changer de chaîne"); for (const q of chaines) { const e = document.createElement("option"); e.value = q.id; e.textContent = q.nom; e.selected = q === c; m.append(e); } m.onchange = async () => { const v = t.chaine; t.chaine = m.value; await op("titres", "readwrite", s => s.put(t)).catch(() => {}); emission(v, true); emission(t.chaine, true); if (etatRadio.titre === t) jouer(); peindreStudio(); };
      o.className = "retirer"; o.setAttribute("aria-label", "Retirer " + t.nom); o.onclick = async () => { stopEssai(); titres = titres.filter(q => q !== t); emission(t.chaine, true); if (etatRadio.titre === t) jouer(); peindreStudio(); await op("titres", "readwrite", s => s.delete(t.id)).catch(() => {}); await op("sons", "readwrite", s => s.delete(t.id)).catch(() => {}); }; r.append(j, x, d, m, o); return r; }));
  }
  function stopEssai() { if (!essai) return; essai.a.pause(); URL.revokeObjectURL(essai.u); essai.r.classList.remove("ecoute"); essai = null; ambiance(.15); }
  async function essayer(t, r) { const meme = essai && essai.t === t; stopEssai(); if (meme) return; const b = await op("sons", "readonly", s => s.get(t.id)).catch(() => null); if (!b) return; const u = URL.createObjectURL(b), a = new Audio(u); a.volume = volume; a.currentTime = Math.min(30, t.duree * .25); essai = { t, a, u, r }; ambiance(.05); r.classList.add("ecoute"); a.onended = stopEssai; a.play().catch(stopEssai); }
  function ouvrirStudio(id) { fermerRoue(); if (son) son.demarrer(); if (jeu.enPartie()) { avantStudio = true; jeu.pause(true); } else avantStudio = false; studio = true; choisie = id || choisie || etatRadio.veut || chaines[0].id; $("studio").hidden = false; Interface.balayer($("studio")); etatAjout("", 0); peindreStudio(); }
  function fermerStudio() { stopEssai(); studio = false; $("studio").hidden = true; Interface.balayer(); if (etatRadio.veut && !etatRadio.titre) jouer(); ambiance(); peindrePastille(); }

  async function icone(f) { const c = parId(choisie), i = new Image(), u = URL.createObjectURL(f); i.src = u; try { await i.decode(); } catch { etatAjout("Cette image ne peut pas être lue. Essaie un fichier JPG ou PNG.", 0, 5000); return; } const k = document.createElement("canvas"); k.width = k.height = 320; const q = Math.min(i.naturalWidth, i.naturalHeight), g = k.getContext("2d"); g.drawImage(i, (i.naturalWidth - q) / 2, (i.naturalHeight - q) / 2, q, q, 0, 0, 320, 320); URL.revokeObjectURL(u); c.image = await new Promise(r => k.toBlob(r, "image/webp", .88)); if (c.url) URL.revokeObjectURL(c.url); c.url = URL.createObjectURL(c.image);
    const p = document.createElement("canvas"); p.width = p.height = 12; const h = p.getContext("2d"); h.drawImage(k, 0, 0, 12, 12); const d = h.getImageData(0, 0, 12, 12).data; let m = -1, vu = null; for (let j = 0; j < d.length; j += 4) { const a = Math.max(d[j], d[j + 1], d[j + 2]), b = Math.min(d[j], d[j + 1], d[j + 2]), s = (a - b) * (a > 90); if (s > m) { m = s; vu = [d[j], d[j + 1], d[j + 2]]; } } if (m > 40) { const e = 245 / Math.max(...vu); vu = vu.map(v => v * e); const L = .3 * vu[0] + .59 * vu[1] + .11 * vu[2], q = L < 135 ? (135 - L) / (255 - L) : 0; c.couleur = "#" + vu.map(v => Math.min(255, Math.round(v + (255 - v) * q)).toString(16).padStart(2, "0")).join(""); } garder(c); peindreStudio(); peindrePastille(); } // la chaîne prend la couleur dominante de l'image

  function installer(o) { // o : { son, peut(), enPartie(), pause(b), ralenti }
    son = o.son; jeu = o; volume = stock.lire("radioVolume", .7); etatRadio.veut = stock.lire("radioChaine", null);
    $("boutonRadio").onclick = () => titres.length ? ouvrirRoue() : ouvrirStudio(); $("radioSuivant").onclick = suivant; $("pastille").onclick = () => roueOuverte ? fermerRoue() : ouvrirRoue(); $("roue").onclick = e => { if (e.target.matches("#roue, .voile, .cadran") && performance.now() - tOuvert > 250) fermerRoue(); }; $("roueSuivant").onclick = suivant; $("roueAjouter").onclick = () => ouvrirStudio(liste()[vise].id); $("roueGerer").onclick = () => ouvrirStudio(liste()[Math.max(0, vise)].id);
    for (const b of document.querySelectorAll("[data-radio]")) b.onclick = () => ouvrirStudio(); $("fermerStudio").onclick = fermerStudio;
    $("fichiers").onchange = e => { const f = [...e.target.files]; importer(choisie, f); e.target.value = ""; }; $("ajouterMusiques").onclick = $("vide").onclick = () => $("fichiers").click(); $("fichierIcone").onchange = e => { if (e.target.files[0]) icone(e.target.files[0]); e.target.value = ""; }; $("changerIcone").onclick = $("grandEmblemeB").onclick = () => $("fichierIcone").click();
    $("iconeOrigine").onclick = () => { const c = parId(choisie), d = DEFAUT.find(x => x.id === c.id); delete c.image; if (c.url) URL.revokeObjectURL(c.url); delete c.url; if (d) c.couleur = d.couleur; garder(c); peindreStudio(); peindrePastille(); };
    const nommer = (z, k, m) => { $(z).oninput = () => { const c = parId(choisie); c[k] = $(z).value.slice(0, m); garder(c); }; $(z).onchange = () => { const c = parId(choisie); c[k] = $(z).value.trim() || (k === "nom" ? "Ma chaîne" : ""); garder(c); peindreStudio(); peindrePastille(); }; }; nommer("nomChaine", "nom", 22); nommer("genreChaine", "genre", 28);
    $("nouvelleChaine").onclick = () => { const c = { id: "c" + Date.now().toString(36), nom: "Ma chaîne", genre: "", icone: "antenne", couleur: TEINTES[chaines.length % TEINTES.length], rang: Date.now() }; chaines.push(c); garder(c); choisie = c.id; peindreStudio(); $("nomChaine").focus(); $("nomChaine").select(); };
    $("supprimerChaine").onclick = async () => { const b = $("supprimerChaine"), c = parId(choisie), l = de(c.id); if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = l.length ? `Confirmer : effacer aussi ses ${l.length} musiques` : "Confirmer la suppression"; return; } stopEssai(); titres = titres.filter(t => t.chaine !== c.id); chaines = chaines.filter(x => x !== c); if (etatRadio.veut === c.id) regler(null); choisie = chaines[0].id; peindreStudio(); for (const t of l) { await op("titres", "readwrite", s => s.delete(t.id)).catch(() => {}); await op("sons", "readwrite", s => s.delete(t.id)).catch(() => {}); } await op("chaines", "readwrite", s => s.delete(c.id)).catch(() => {}); };
    for (const v of document.querySelectorAll(".volumeRadio")) { v.value = volume; v.style.setProperty("--v", volume); v.oninput = () => { volume = +v.value; stock.ecrire("radioVolume", volume); for (const w of document.querySelectorAll(".volumeRadio")) { w.value = volume; w.style.setProperty("--v", volume); } if (essai) essai.a.volume = volume; ambiance(.05); }; }
    const s = $("studio"); for (const t of ["dragenter", "dragover"]) s.addEventListener(t, e => { e.preventDefault(); s.classList.add("depose"); }); for (const t of ["dragleave", "drop"]) s.addEventListener(t, e => { e.preventDefault(); if (t === "drop" || e.target === s) s.classList.remove("depose"); }); s.addEventListener("drop", e => importer(choisie, [...e.dataTransfer.files].filter(f => /^audio|^video\/mp4/.test(f.type) || /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(f.name))));
    // Clavier : T ouvre la roue (maintenir, choisir, relâcher — ou simple appui), flèches pour choisir, G pour le morceau suivant.
    addEventListener("keydown", e => { if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === "KeyT" && !e.repeat) { roueOuverte ? fermerRoue() : ouvrirRoue(); } else if (e.code === "KeyG" && !e.repeat && jeu.peut()) suivant(); else if (roueOuverte) { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code]; if (d) { viser(vise + d); e.preventDefault(); e.stopImmediatePropagation(); } else if (e.code === "Enter" || e.code === "Escape") { fermerRoue(); e.preventDefault(); e.stopImmediatePropagation(); } } }, true);
    addEventListener("keyup", e => { if (e.code === "KeyT" && roueOuverte && performance.now() - tOuvert > 320) fermerRoue(); });
    let tenu = {}; setInterval(() => { const m = navigator.getGamepads && [...navigator.getGamepads()].find(g => g && g.mapping === "standard"); if (!m || !etatRadio.partie) return; const p = m.buttons[14] && m.buttons[14].pressed || m.buttons[4] && m.buttons[4].pressed; if (p && !tenu.p) ouvrirRoue(); if (!p && tenu.p && roueOuverte) fermerRoue(); tenu.p = p; if (roueOuverte && Math.hypot(m.axes[2], m.axes[3]) > .5) { const n = liste().length, i = Math.round((Math.atan2(m.axes[2], -m.axes[3]) / (2 * Math.PI) + 1) * n) % n; if (i !== vise) viser(i); } const q = m.buttons[15] && m.buttons[15].pressed; if (q && !tenu.q && jeu.peut()) suivant(); tenu.q = q; }, 50);
    document.addEventListener("visibilitychange", () => { if (!el || !etatRadio.titre || !etatRadio.enJeu) return; if (document.hidden) el.pause(); else jouer(); });
    prete = charger().then(() => { if (etatRadio.veut && !parId(etatRadio.veut)) etatRadio.veut = null; peindrePastille(); if (etatRadio.enJeu && etatRadio.veut) jouer(); }); return prete;
  }
  function demarrer() { if (etatRadio.enJeu) return; etatRadio.enJeu = true; if (etatRadio.veut && parId(etatRadio.veut)) jouer(); } // au premier geste du joueur
  function enJeu(o) { etatRadio.partie = o; etatRadio.pause = false; $("pastille").hidden = !o; if (!o) fermerRoue(); ambiance(.3); peindrePastille(o && !!etatRadio.titre); } // la musique continue du menu à la route
  function pause(o) { etatRadio.pause = o; if (o) fermerRoue(); $("pastille").hidden = o || !etatRadio.partie; ambiance(.1); }
  // Pendant le choix, le temps ralentit (sauf en ligne, où tout le monde partage la même horloge).
  let vitesse = 1; const temps = dt => { const but = roueOuverte && jeu.ralenti() ? .16 : 1; vitesse += (but - vitesse) * (1 - Math.exp(-dt * 9)); if (Math.abs(vitesse - but) < .01) vitesse = but; return dt * vitesse; };
  return { installer, demarrer, enJeu, pause, temps, actualiser: ambiance, suivant, regler, ouvrirRoue, fermerRoue, ouvrirStudio, importer, get ouverte() { return roueOuverte; }, get studio() { return studio; }, get etat() { return { ...etatRadio, chaines, titres, lecture: el && !el.paused, position: el && el.currentTime }; } };
})();
