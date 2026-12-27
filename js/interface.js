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

  // Mini-carte : le tracé est dessiné une fois, les voitures à chaque image.
  const fond = document.createElement("canvas"); fond.width = fond.height = 360; const E = 360 / 1280;
  function dessinerFond() {
    const g = fond.getContext("2d"); g.lineJoin = "round"; g.beginPath(); for (let i = 0; i <= Piste.N; i += 3) { const j = i % Piste.N; g.lineTo(180 - Piste.x[j] * E, 180 - Piste.z[j] * E); } g.closePath();
    g.strokeStyle = "#0009"; g.lineWidth = 15; g.stroke(); g.strokeStyle = "#f2ead8"; g.lineWidth = 7; g.stroke();
    const p = Piste.point(0, -26), q = Piste.point(0, 26); g.strokeStyle = "#c22a12"; g.lineWidth = 6; g.beginPath(); g.moveTo(180 - p.x * E, 180 - p.z * E); g.lineTo(180 - q.x * E, 180 - q.z * E); g.stroke();
  }
  function carte(voitures) {
    const g = $("carte").getContext("2d"); g.clearRect(0, 0, 360, 360); g.drawImage(fond, 0, 0);
    for (const p of [...voitures].sort((a, b) => a.moi - b.moi)) { g.save(); g.translate(180 - p.v.x * E, 180 - p.v.z * E); g.rotate(-p.v.cap); g.fillStyle = hex(p.couleur); g.strokeStyle = p.moi ? "#fff" : "#000"; g.lineWidth = 3; g.beginPath(); const r = p.moi ? 15 : 11; g.moveTo(0, -r); g.lineTo(r * .72, r * .8); g.lineTo(0, r * .4); g.lineTo(-r * .72, r * .8); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  }
  let minuterie; function message(t, d = 2.5) { $("message").textContent = t; clearTimeout(minuterie); if (t && d) minuterie = setTimeout(() => { $("message").textContent = ""; }, d * 1000); }
  function compteur(v, rapport) { $("kmh").textContent = Math.round(Math.abs(v.vitesse) * 3.6); $("rapport").textContent = rapport || ""; $("turbo").firstElementChild.style.transform = `scaleX(${v.reserve.toFixed(3)})`; $("turbo").className = v.turbo ? "feu" : v.turboBloque ? "vide" : ""; }
  function classement(liste) { const z = $("classement"); z.innerHTML = ""; liste.forEach((p, i) => { const l = document.createElement("li"), n = document.createElement("b"), s = document.createElement("span"); if (p.moi) l.className = "moi"; n.textContent = `${i + 1}  ${p.nom}`; s.textContent = p.info || ""; l.append(n, s); z.append(l); }); }
  function resultats(liste) { const t = document.createElement("table"); liste.forEach((p, i) => { const r = t.insertRow(); if (p.moi) r.className = "moi"; r.insertCell().textContent = `${i + 1}. ${p.nom}`; r.insertCell().textContent = p.fini != null ? temps(p.fini) : "en course"; }); $("resultats").replaceChildren(t); }
  function joueurs(liste) { $("joueurs").replaceChildren(...liste.map(j => { const l = document.createElement("li"), i = document.createElement("i"), n = document.createElement("span"); i.style.background = hex(j.couleur); n.textContent = `${j.nom}, ${ModeleVoiture.MODELES[j.modele].nom}`; l.append(i, n); return l; })); }
  return { $, temps, stock, profil, choix, volet, carte, dessinerFond, message, compteur, classement, resultats, joueurs, hex };
})();
