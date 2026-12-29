// Menus, compteur, mini-carte et classement.
const Interface = (() => {
  const $ = id => document.getElementById(id);
  const temps = t => t == null ? "–" : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`;
  const stock = { lire(k, d) { try { const v = JSON.parse(localStorage.getItem("gv-" + k)); return v ?? d; } catch { return d; } }, ecrire(k, v) { try { localStorage.setItem("gv-" + k, JSON.stringify(v)); } catch {} } };
  const profil = Object.assign({ nom: "Pilote", modele: 0, couleur: 0 }, stock.lire("profil", {}));
  const hex = c => "#" + new THREE.Color(ModeleVoiture.COULEURS[c].c).multiplyScalar(1.5).getHexString();

  function choix(id, valeurs, depart, f, deco) { // rangée de boutons dont un seul est actif
    const z = $(id); let v = depart; z.innerHTML = "";
    for (const [k, texte] of valeurs) { const b = document.createElement("button"); if (deco) deco(b, k, texte); else { const s = document.createElement("span"); s.textContent = texte; b.append(s); } b.dataset.v = k; b.onclick = () => { v = k; maj(); f && f(k); }; z.append(b); }
    const maj = () => { for (const b of z.children) b.setAttribute("aria-pressed", b.dataset.v === String(v)); }; maj();
    return { get valeur() { return v; }, set valeur(x) { v = x; maj(); } };
  }
  function volet(id) { for (const v of document.querySelectorAll("#menu > nav, #menu > .volet")) v.hidden = v.id !== id; const m = $("menu"), change = actuel !== id || m.hidden; m.hidden = false; m.classList.toggle("ouvert", id !== "accueil"); if (change && actuel) balayer($(id)); actuel = id;
    const p = $("pilote").children; p[0].style.background = hex(profil.couleur); p[1].textContent = profil.nom; p[2].textContent = ModeleVoiture.MODELES[profil.modele].nom; }
  let actuel = null, place = null, cleLibre = "";
  // Rectangle de l'écran que le menu laisse libre (g, d, h, b en pixels), pour y placer la voiture.
  function libre() {
    const c = actuel + innerWidth + "x" + innerHeight; if (c === cleLibre && place) return place; const W = innerWidth, H = innerHeight, R = { g: 0, d: W, h: 0, b: H }, haut = W < H;
    if (actuel === "accueil" || !actuel) { R.b = $("accueil").offsetTop || H * .6; R.h = haut ? $("marque").offsetHeight : H * .04; } else { const v = $(actuel); if (haut) R.b = v.offsetTop + 14; else R.g = v.offsetLeft + v.offsetWidth - 52; }
    if (R.b - R.h < 60 || R.d - R.g < 60) return { g: 0, d: W, h: 0, b: H }; cleLibre = c; return place = R;
  }
  // Des bandes de peinture traversent l'écran, dans la couleur du mode où l'on entre.
  function balayer(e) { const b = $("balayage"); b.style.setProperty("--a", e ? getComputedStyle(e).getPropertyValue("--a") : ""); b.classList.remove("joue"); void b.offsetWidth; b.classList.add("joue"); clearTimeout(balayer.t); balayer.t = setTimeout(() => b.classList.remove("joue"), 700); }
  // Carte d'un parcours : son tracé réel, avec un point qui en fait le tour quand il est choisi.
  function carteParcours(b, k, nom) { const t = Piste.parcours[k].t, P = []; let a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < t.N; i += 4) { const x = -t.x[i], z = -t.z[i]; P.push(x.toFixed(0) + " " + z.toFixed(0)); a = Math.min(a, x); c = Math.max(c, x); d = Math.min(d, z); e = Math.max(e, z); }
    const s = "M" + P.join("L") + "Z", r = Math.max(c - a, (e - d) * .9) * .045; b.innerHTML = `<svg viewBox="${a} ${d} ${c - a} ${e - d}" aria-hidden="true"><path pathLength="1" d="${s}"/><circle r="${r.toFixed(0)}"><animateMotion dur="9s" repeatCount="indefinite" path="${s}"/></circle></svg><span class="cartel"><b>${nom}</b><small>${(t.longueur / 1000).toFixed(1).replace(".", ",")} km</small></span>`; }
  const carteLieu = (b, k, nom) => { b.innerHTML = `<i class="photo vue-${k}"></i><span class="cartel"><b>${nom}</b></span>`; };
  const force = n => (b, k, nom) => { const i = [.84, .93, 1.01].indexOf(k) + 1; b.innerHTML = `<span><i class="force" style="display:block;width:${i * 9}px"></i>${nom}</span>`; };

  // Mini-carte, deux modes : « tourne » (ta voiture reste au centre, pointée vers le haut) ou « fixe » (toute la piste, immobile).
  let trace = null, routes = null, rues = null, depart = null, cadre = null, modeCarte = "tourne"; const VUE = 330; // VUE : mètres visibles autour de la voiture en mode « tourne »
  const ligne = (t, c = new Path2D()) => { for (let i = 0; i < t.N; i += 2) c[i ? "lineTo" : "moveTo"](-t.x[i], -t.z[i]); if (t.ferme) c.closePath(); else c.lineTo(-t.x[t.N - 1], -t.z[t.N - 1]); return c; };
  function dessinerFond(libre) { // les tracés sont préparés une fois par partie, en mètres : ils restent nets à toutes les échelles
    routes = new Path2D(); rues = new Path2D(); for (const r of Routes.liste) (r.rue ? rues : routes).addPath(ligne(r.t)); // les rues de la ville sont dessinées à part, plus sombres trace = libre ? null : ligne(Piste);
    const p = Piste.point(0, -24), q = Piste.point(0, 24); depart = new Path2D(); depart.moveTo(-p.x, -p.z); depart.lineTo(-q.x, -q.z);
    const L = libre ? Routes.liste.map(r => r.t) : [Piste], b = [1e9, -1e9, 1e9, -1e9]; for (const t of L) for (let i = 0; i < t.N; i++) { b[0] = Math.min(b[0], t.x[i]); b[1] = Math.max(b[1], t.x[i]); b[2] = Math.min(b[2], t.z[i]); b[3] = Math.max(b[3], t.z[i]); }
    cadre = { x: (b[0] + b[1]) / 2, z: (b[2] + b[3]) / 2, k: 316 / Math.max(b[1] - b[0], b[3] - b[2]) };
  }
  function carte(voitures) {
    const g = $("carte").getContext("2d"), moi = voitures.find(p => p.moi), tourne = modeCarte === "tourne" && moi, k = tourne ? 176 / VUE : cadre.k, cx = 180, cy = tourne ? 222 : 180, cap = tourne ? moi.v.cap : 0, ox = tourne ? moi.v.x : cadre.x, oz = tourne ? moi.v.z : cadre.z, c = Math.cos(cap), s = Math.sin(cap);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 360, 360); g.save(); g.lineJoin = "round";
    if (tourne) { g.beginPath(); g.arc(180, 180, 176, 0, 7); g.fillStyle = "#0d1413a8"; g.fill(); g.clip(); }
    g.save(); g.translate(cx, cy); g.rotate(cap); g.scale(k, k); g.translate(ox, oz); g.strokeStyle = tourne ? "#8f9bafb8" : "#8f9bafc0"; g.lineWidth = (tourne ? 5 : 1.8) / k; g.stroke(rues); g.strokeStyle = "#0009"; g.lineWidth = (tourne ? 15 : 13) / k; g.stroke(trace || routes); g.strokeStyle = trace ? "#a9b0a6b0" : "#f2ead8"; g.lineWidth = (tourne ? trace ? 5 : 8 : trace ? 3 : 5.5) / k; g.stroke(routes); if (trace) { g.strokeStyle = "#f2ead8"; g.lineWidth = (tourne ? 9 : 7) / k; g.stroke(trace); g.strokeStyle = "#c22a12"; g.lineWidth = 6 / k; g.stroke(depart); } g.restore();
    for (const p of [...voitures].sort((a, b) => a.moi - b.moi)) {
      const X = (ox - p.v.x) * k, Z = (oz - p.v.z) * k; let x = cx + X * c - Z * s, y = cy + X * s + Z * c;
      if (tourne && !p.moi) { const d = Math.hypot(x - 180, y - 180); if (d > 160) { x = 180 + (x - 180) * 160 / d; y = 180 + (y - 180) * 160 / d; } } // trop loin : affichée sur le bord, dans sa direction
      g.save(); g.translate(x, y); g.rotate(cap - p.v.cap); g.fillStyle = hex(p.couleur); g.strokeStyle = p.moi || tourne ? "#fff" : "#000"; g.lineWidth = p.moi ? 3 : 2; g.beginPath(); const r = p.moi ? 17 : 13; g.moveTo(0, -r); g.lineTo(r * .72, r * .8); g.lineTo(0, r * .4); g.lineTo(-r * .72, r * .8); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
    g.restore(); if (tourne) { g.beginPath(); g.arc(180, 180, 176, 0, 7); g.strokeStyle = "#f2ead866"; g.lineWidth = 4; g.stroke(); }
  }
  const reglerCarte = m => { modeCarte = m; };
  let minuterie; function message(t, d = 2.5) { $("message").textContent = t; clearTimeout(minuterie); if (t && d) minuterie = setTimeout(() => { $("message").textContent = ""; }, d * 1000); }
  function compteur(v, rapport) { $("kmh").textContent = Math.round(Math.abs(v.vitesse) * 3.6); $("rapport").textContent = rapport || ""; $("turbo").firstElementChild.style.transform = `scaleX(${v.reserve.toFixed(3)})`; $("turbo").className = v.turbo ? "feu" : v.turboBloque ? "vide" : ""; }
  function classement(liste) { const z = $("classement"); z.innerHTML = ""; liste.forEach((p, i) => { const l = document.createElement("li"), n = document.createElement("b"), s = document.createElement("span"); if (p.moi) l.className = "moi"; n.textContent = `${i + 1}  ${p.nom}`; s.textContent = p.info || ""; l.append(n, s); z.append(l); }); }
  function resultats(liste) { const t = document.createElement("table"); liste.forEach((p, i) => { const r = t.insertRow(); if (p.moi) r.className = "moi"; r.insertCell().textContent = `${i + 1}. ${p.nom}`; r.insertCell().textContent = p.fini != null ? temps(p.fini) : "en course"; }); $("resultats").replaceChildren(t); }
  function joueurs(liste) { $("joueurs").replaceChildren(...liste.map(j => { const l = document.createElement("li"), i = document.createElement("i"), n = document.createElement("span"); i.style.background = hex(j.couleur); n.textContent = `${j.nom}, ${ModeleVoiture.MODELES[j.modele].nom}`; l.append(i, n); return l; })); }
  return { balayer, libre, carteParcours, carteLieu, force: force(), get volet_() { return actuel; }, $, temps, stock, profil, choix, volet, carte, reglerCarte, dessinerFond, message, compteur, classement, resultats, joueurs, hex };
})();
