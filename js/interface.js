// Menus, compteur, mini-carte et classement.
const Interface = (() => {
  const $ = id => document.getElementById(id);
  const temps = t => t == null ? "–" : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`;
  const stock = { lire(k, d) { try { const v = JSON.parse(localStorage.getItem("gv-" + k)); return v ?? d; } catch { return d; } }, ecrire(k, v) { try { localStorage.setItem("gv-" + k, JSON.stringify(v)); } catch {} } };
  const profil = Object.assign({ nom: "Pilote", modele: 0, couleur: 0 }, stock.lire("profil", {}));
  const hex = c => "#" + new THREE.Color(ModeleVoiture.COULEURS[c].c).multiplyScalar(1.5).getHexString();

  function choix(id, valeurs, depart, f) { // rangée de boutons dont un seul est actif
    const z = $(id); let v = depart; z.innerHTML = "";
    for (const [k, texte] of valeurs) { const b = document.createElement("button"); b.textContent = texte; b.dataset.v = k; b.onclick = () => { v = k; maj(); f && f(k); }; z.append(b); }
    const maj = () => { for (const b of z.children) b.setAttribute("aria-pressed", b.dataset.v === String(v)); }; maj();
    return { get valeur() { return v; }, set valeur(x) { v = x; maj(); } };
  }
  function volet(id) { for (const v of document.querySelectorAll("#menu > nav, #menu > .volet")) v.hidden = v.id !== id; $("menu").hidden = false; const h = $("menu").querySelector("h1"); h.hidden = id !== "accueil"; }

  // Mini-carte, deux modes : « tourne » (ta voiture reste au centre, pointée vers le haut) ou « fixe » (toute la piste, immobile).
  let trace = null, depart = null, modeCarte = "tourne"; const E = 360 / 1280, VUE = 330; // VUE : mètres visibles autour de la voiture en mode « tourne »
  function dessinerFond() { // le tracé est préparé une fois, en mètres : il reste net à toutes les échelles
    trace = new Path2D(); for (let i = 0; i <= Piste.N; i += 2) { const j = i % Piste.N; trace.lineTo(-Piste.x[j], -Piste.z[j]); } trace.closePath();
    const p = Piste.point(0, -24), q = Piste.point(0, 24); depart = new Path2D(); depart.moveTo(-p.x, -p.z); depart.lineTo(-q.x, -q.z);
  }
  function carte(voitures) {
    const g = $("carte").getContext("2d"), moi = voitures.find(p => p.moi), tourne = modeCarte === "tourne" && moi, k = tourne ? 176 / VUE : E, cx = 180, cy = tourne ? 222 : 180, cap = tourne ? moi.v.cap : 0, ox = tourne ? moi.v.x : 0, oz = tourne ? moi.v.z : 0, c = Math.cos(cap), s = Math.sin(cap);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 360, 360); g.save(); g.lineJoin = "round";
    if (tourne) { g.beginPath(); g.arc(180, 180, 176, 0, 7); g.fillStyle = "#0d1413a8"; g.fill(); g.clip(); }
    g.save(); g.translate(cx, cy); g.rotate(cap); g.scale(k, k); g.translate(ox, oz); g.strokeStyle = "#0009"; g.lineWidth = 15 / k; g.stroke(trace); g.strokeStyle = "#f2ead8"; g.lineWidth = (tourne ? 9 : 7) / k; g.stroke(trace); g.strokeStyle = "#c22a12"; g.lineWidth = 6 / k; g.stroke(depart); g.restore();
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
  return { $, temps, stock, profil, choix, volet, carte, reglerCarte, dessinerFond, message, compteur, classement, resultats, joueurs, hex };
})();
