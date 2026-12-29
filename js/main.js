// Chef d'orchestre : chargement, menus, déroulement des courses et boucle du jeu.
(async () => {
  const { $, profil, stock, choix, volet, message } = Interface;
  const PAS = 1 / 60, params = new URLSearchParams(location.search), souffler = () => new Promise(r => setTimeout(r, 0));
  const NOMS_IA = ["Yasmine", "Théo", "Inès", "Karim", "Louise", "Sacha"];

  // ---------- Qualité ----------
  const TACTILE = matchMedia("(pointer: coarse)").matches;
  function deviner() {
    if (TACTILE) return "bas";
    try { const g = document.createElement("canvas").getContext("webgl2"), e = g.getExtension("WEBGL_debug_renderer_info"), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension("WEBGL_lose_context")?.loseContext(); return /RTX|GTX|Radeon (RX|Pro)|Apple M|Arc/i.test(n) ? "eleve" : /swiftshader|llvmpipe|basic render|Intel.*(HD|UHD|Iris)/i.test(n) ? "bas" : "moyen"; } catch { return "moyen"; }
  }
  const voulue = params.get("qualite") || stock.lire("qualite2", "auto"), nomQ = REGLAGES.qualite[voulue] ? voulue : deviner(), q = { ...REGLAGES.qualite[nomQ] }; if (TACTILE && nomQ === "bas") q.densite = 1.7; // téléphone : écran très fin, la résolution s'ajuste ensuite toute seule

  ModeleVoiture.leger = nomQ === "bas";
  let rendu; const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.4, 9000);
  // La traînée avance déjà vers l'étape suivante pendant que la page travaille : l'animation est confiée à la carte graphique, elle ne se fige pas.
  const peindre = () => Promise.race([new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))), new Promise(r => setTimeout(r, 80))]), PALIERS = [0, 8, 22, 38, 50, 60, 72, 78, 82, 90, 94, 100];
  async function etape(t, a, f) { const b = PALIERS[PALIERS.indexOf(a) + 1] || 100; $("etape").textContent = t; $("pourcent").textContent = a; $("avance").style.transform = `translateX(${a + (b - a) * .8 - 100}%)`; await peindre(); await peindre(); return f(); }
  { const i = new Image(); i.src = `assets/ouverture/${innerWidth > innerHeight ? "plan" : "haut"}1.webp`; await Promise.race([i.decode().catch(() => {}), new Promise(r => setTimeout(r, 1500))]); $("chargement").classList.add("ouvre"); await peindre(); } // la première image est là avant de commencer le travail
  try { rendu = new Rendu($("jeu"), q); } catch (e) { console.error(e); $("etape").textContent = "La 3D n'a pas pu démarrer. Active l'accélération matérielle dans les réglages du navigateur, puis recharge la page."; return; }
  try { await Promise.race([Promise.all(["500", "600", "italic 700", "italic 900"].map(p => document.fonts.load(p + " 20px 'Barlow Condensed'"))), new Promise(r => setTimeout(r, 1500))]); } catch {}

  const tex = await etape("Fabrication des matières", 8, () => Textures.fabriquer(rendu.r, nomQ === "bas" ? 512 : 1024, { bas: 2, moyen: 4 }[nomQ] || 8));
  await etape("Relief et tracé de la route", 22, () => { Terrain.construire(); Terrain.lireTaches(tex.pixels); });
  const plantes = await etape("Plantation de la forêt", 38, () => { const l = Vegetation.placer(); Ville.dessinerAtlas(); Ville.placer(); return l; });
  const ciel = await etape("Ciel et nuages", 50, () => Atmosphere.creer(rendu.r, scene, q.msaa > 0));
  ciel.soleil.shadow.mapSize.set(q.ombre, q.ombre);
  await etape("Construction du paysage", 60, () => { Terrain.creerMasque(plantes.filter(o => o.h > 0)); scene.add(Terrain.maillageTerrain(Terrain.materiauSol(tex, q.details))); scene.add(Terrain.maillageRoute(Terrain.materiauRoute(tex, q.details, rendu.reflet))); if (q.reflet) scene.add(Terrain.maillageReflet()); });
  await etape("Arbres, rochers et herbe", 72, () => { Vegetation.creer(rendu.r, scene, tex, q); Decor.creer(scene); });
  await etape("Le pont et la ville", 78, () => { Bati.preparer(tex); const e = Ville.dessinerAtlas(), m = Bati.materiau(tex, q.details, e); Ville.creer(scene, m, Bati.materiau(tex, q.details, e, true)); Pont.creer(scene, m); });
  const effets = new Effets(scene, tex, q), son = new Son(), avance = true;
  await etape("Préparation des effets", 82, () => { Vegetation.suivre(camera, 0); return rendu.preparer(scene, camera); });
  await etape("Lumière et reflets", 90, () => { for (const [t, s, m, h] of [[Routes.circuit, 18, 0, 0], [Routes.circuit, 1755, 1, 0], [Routes.nord, Routes.nord.situer(-440, -1925, -1).s, 0, 1]]) { const p = t.point(s), l = new THREE.Vector3(p.x, p.y + 1.6, p.z); camera.position.copy(l); Vegetation.suivre(camera, 0); ciel.suivre(p.x, p.y, p.z); scene.updateMatrixWorld(true); ciel.photographier(l, m, h); } });

  // ---------- État de la partie ----------
  let etat = "menu", mode = "menu", tours = 2, chrono = 0, participants = [], moi = null, config = null, enPause = false, camMode = 0, manuel = false, temps = 0, secousse = 0, rotationMenu = 0, tFini = 0;

  function retirer(p) { scene.remove(p.vue.groupe); participants.splice(participants.indexOf(p), 1); }
  function vider() { while (participants.length) retirer(participants[0]); moi = null; effets.effacer(); }
  const grille = n => [-9 - n * 7.5, n % 2 ? 2.7 : -2.7];
  function ajouter(d, n) { // d : { id, nom, modele, couleur, type: "moi" | "ia" | "distant" }
    const [s, l] = grille(n), v = d.type === "distant" ? new VoitureDistante(d.modele, s, l) : new Voiture(d.modele); if (v.placer) v.placer(s, l);
    const p = { ...d, v, moi: d.type === "moi", suivi: new Suivi(), vue: ModeleVoiture.creer(d.modele, d.couleur, avance && d.type === "moi"), avant: { x: v.x, y: v.y, z: v.z, cap: v.cap }, fini: null };
    if (d.type === "ia") p.pilote = new Pilote(v, d.niveau, n); if (p.moi) moi = p; scene.add(p.vue.groupe); participants.push(p); v.piste = Piste.situer(v.x, v.z, v.indice); v.route = Routes.situer(v.x, v.z); return p;
  }
  // Points de départ de la balade : [route, distance]
  const DEPARTS = { desert: () => [Routes.circuit, 60], foret: () => [Routes.circuit, 1840], pont: () => [Routes.nord, Terrain.PONT.s0 - 90], neige: () => [Routes.nord, Routes.nord.situer(-505, -1705, -1).s], ville: () => [Routes.nord, Routes.nord.situer(480, -1440, -1).s] };
  let lieu = null;
  function demarrer(c) { // c : { mode: "course" | "libre", parcours, depart, tours, voitures }
    config = c; vider(); mode = c.mode; Piste.choisir(c.parcours); Interface.dessinerFond(c.mode === "libre"); lieu = null; tours = c.tours; c.voitures.forEach((d, n) => ajouter(d, n)); if (mode === "libre" && DEPARTS[c.depart]) { const [t, s] = DEPARTS[c.depart](); participants.forEach((p, n) => { if (!p.v.placer) return; p.v.placer(s - grille(n)[0] * -1 * (n ? 1 : 0), grille(n)[1] * (n ? 1 : .9), t); Object.assign(p.avant, { x: p.v.x, y: p.v.y, z: p.v.z, cap: p.v.cap }); }); } chrono = 0; tFini = 0; etat = mode === "libre" ? "course" : "compte"; compte = 4.2; dernierBip = 9;
    $("menu").hidden = true; $("pause").hidden = true; Interface.balayer(); Radio.enJeu(true); rendu.vitrine(false); $("tableau").hidden = false; $("boutons").hidden = false; $("place").hidden = $("classement").hidden = mode === "libre"; $("chronos").hidden = false; enPause = false; Commandes.enJeu = true; Commandes.toutRelacher(); document.activeElement && document.activeElement.blur(); placerCamera(1); rendu.coupe = true; $("compte").textContent = "";
    if (mode === "libre") message("La carte est à toi : quitte la route quand tu veux", 4);
  }
  let compte = 0, dernierBip = 9;
  function menu(v = "accueil") {
    etat = "menu"; mode = "menu"; Radio.enJeu(false); vider(); Piste.choisir("origine"); ajouter({ id: 0, ...profil, type: "moi" }, 0); moi.v.placer(26, 1.2); $("tableau").hidden = $("boutons").hidden = $("pause").hidden = true; Commandes.enJeu = false; enPause = false; $("compte").textContent = ""; message(""); volet(v); rendu.vitrine(true); placerCamera(1); rendu.coupe = true;
  }

  // ---------- Menus ----------
  const nIA = choix("nbIA", [0, 1, 2, 3, 4].map(n => [n, n]), stock.lire("ia", 4), v => stock.ecrire("ia", v)), nTours = choix("nbTours", [1, 2, 3, 5].map(n => [n, n]), REGLAGES.course.tours), niveau = choix("niveau", [[.84, "Facile"], [.93, "Moyen"], [1.01, "Difficile"]], stock.lire("niveau", .93), v => stock.ecrire("niveau", v), Interface.force);
  const PARCOURS = Object.entries(Piste.parcours).map(([k, p]) => [k, p.nom]), notes = { origine: "Désert et forêt.", neiges: "Ville, montagne enneigée et rives de la gorge.", tour: "Toute la carte, par le pont, la neige et la ville." }, noter = v => { for (const id of ["noteParcours", "noteParcoursAmis"]) $(id).textContent = notes[v]; };
  const parcours = choix("parcours", PARCOURS, stock.lire("parcours", "tour"), v => { stock.ecrire("parcours", v); noter(v); parcoursAmis.valeur = v; }, Interface.carteParcours), parcoursAmis = choix("parcoursAmis", PARCOURS, parcours.valeur, noter, Interface.carteParcours); noter(parcours.valeur);
  const depart = choix("depart", [["desert", "Désert"], ["foret", "Forêt"], ["pont", "Pont"], ["neige", "Neige"], ["ville", "Ville"]], stock.lire("depart", "pont"), v => stock.ecrire("depart", v), Interface.carteLieu);
  const nIAamis = choix("nbIAamis", [0, 1, 2, 3].map(n => [n, n]), 0, () => majSalon()), nToursAmis = choix("nbToursAmis", [1, 2, 3, 5].map(n => [n, n]), 2);
  choix("qualite", [["auto", "Auto"], ["bas", "Bas"], ["moyen", "Moyen"], ["eleve", "Élevé"], ["ultra", "Ultra"]], voulue, v => { stock.ecrire("qualite2", v); if (!reseau.pair) location.href = location.pathname + (location.protocol === "file:" ? "" : location.search.replace(/[?&]qualite=\w+/, "")); });
  const nettete = stock.lire("nettete", "auto"); rendu.regler(nettete); choix("nettete", [["fluide", "Fluidité"], ["auto", "Auto"], ["max", "Maximum"]], nettete, v => { stock.ecrire("nettete", v); rendu.regler(v); });
  const modeCarte = stock.lire("carte", "tourne"); Interface.reglerCarte(modeCarte); choix("modeCarte", [["tourne", "Tourne avec moi"], ["fixe", "Fixe"]], modeCarte, v => { stock.ecrire("carte", v); Interface.reglerCarte(v); });
  son.actif = stock.lire("son", true); const reglerSon = choix("sonActif", [[true, "Activé"], [false, "Coupé"]], son.actif, v => { if (v !== son.actif) son.basculer(); stock.ecrire("son", v); });
  rendu.flou = stock.lire("flou", true); choix("flou", [[true, "Oui"], [false, "Non"]], rendu.flou, v => { rendu.flou = v; stock.ecrire("flou", v); });
  $("noteQualite").textContent = `Niveau utilisé : ${{ bas: "bas", moyen: "moyen", eleve: "élevé", ultra: "ultra" }[nomQ]}. Tous les niveaux ont les mêmes effets, plus ou moins fins. Changer recharge la page. La résolution s'adapte toute seule pour rester fluide.`;
  const prises = () => reseau.pair ? gens.map(g => g.couleur) : [profil.couleur];
  const ia = (n, base = 10) => Array.from({ length: n }, (_, i) => ({ id: base + i, nom: NOMS_IA[i], modele: (profil.modele + i + 1) % 3, couleur: [1, 7, 5, 4, 6, 3, 2, 0].filter(c => !prises().includes(c))[i], type: "ia", niveau: niveau.valeur * (1 - i * .012) }));
  const solo = () => demarrer({ mode: "course", parcours: parcours.valeur, tours: nTours.valeur, voitures: [...ia(nIA.valeur), { id: 0, ...profil, type: "moi" }] });
  const balade = () => demarrer({ mode: "libre", depart: depart.valeur, tours: 0, voitures: [{ id: 0, ...profil, type: "moi" }] });
  $("partir").onclick = () => { son.demarrer(); solo(); }; $("balade").onclick = () => { son.demarrer(); balade(); };
  document.querySelectorAll("[data-aller]").forEach(b => b.onclick = () => { volet(b.dataset.aller); if (b.dataset.aller === "garage") garage(); }); document.querySelectorAll(".retour").forEach(b => b.onclick = () => volet("accueil"));

  function garage() {
    const M = ModeleVoiture.MODELES[profil.modele]; $("nomVoiture").textContent = M.nom; $("typeVoiture").textContent = M.type; $("fiche").innerHTML = [["Vitesse", M.vitesse], ["Accélération", M.acceleration], ["Tenue de route", M.adherence]].map(([n, v]) => `<dt>${n}</dt><dd aria-label="${Math.round(v * 100)}">${Array.from({ length: 14 }, (_, i) => { const p = Math.round(borner((v - .9) / .2, 0, 1) * 10 + 4); return `<i class="${i < p ? i > 9 ? "plein haut" : "plein" : ""}" style="--n:${i}"></i>`; }).join("")}</dd>`).join(""); $("nomCouleur").textContent = ModeleVoiture.COULEURS[profil.couleur].nom;
    choix("modeles", ModeleVoiture.MODELES.map((m, i) => [i, m.nom]), profil.modele, v => { profil.modele = v; changer(); });
    $("couleurs").replaceChildren(...ModeleVoiture.COULEURS.map((c, i) => { const b = document.createElement("button"); b.style.background = Interface.hex(i); b.setAttribute("aria-label", c.nom); b.title = c.nom; b.setAttribute("aria-pressed", i === profil.couleur); b.onclick = () => { profil.couleur = i; changer(); }; return b; }));
  }
  function changer() { stock.ecrire("profil", profil); const r = rotationMenu; menu("garage"); rotationMenu = r; garage(); }

  // ---------- Partie entre amis ----------
  let gens = [], enCours = false;
  const fiche = j => ({ id: j.id, nom: String(j.nom || "Pilote").slice(0, 14), modele: borner(j.modele | 0, 0, 2), couleur: borner(j.couleur | 0, 0, 7) });
  const reseau = new Reseau({
    pret(code) { gens = [fiche({ id: 0, ...profil })]; $("codeSalon").textContent = code; $("lien").value = (location.protocol === "file:" ? REGLAGES.adresse : location.origin + location.pathname) + "?partie=" + code; salon(true); },
    arrivee(id, m) { const j = fiche({ ...m, id }), pris = gens.map(g => g.couleur); if (pris.includes(j.couleur)) j.couleur = [0, 1, 7, 4, 2, 3, 5, 6].find(c => !pris.includes(c)); gens.push(j); message(`${j.nom} arrive`); if (enCours && mode === "libre") { reseau.diffuser({ t: "ajout", j }, id); ajouter({ ...j, type: "distant" }, participants.length % 5); envoyerDepart(id); } majSalon(); },
    depart(id) { const j = gens.find(g => g.id === id); gens = gens.filter(g => g.id !== id); reseau.diffuser({ t: "parti", id }); partir(id, j); majSalon(); },
    message(m, de) {
      if (reseau.hote) { if (m.t === "fini") { noterArrivee(de, m.temps); reseau.diffuser({ t: "fini", id: de, temps: m.temps }, de); } return; }
      if (m.t === "plein") { reseau.fermer(); echec("Cette partie est déjà complète."); }
      else if (m.t === "salon") { reseau.id = m.toi; gens = m.gens.map(fiche); enCours = m.enCours; $("codeSalon").textContent = reseau.code; if (m.retour || etat === "menu") { if (etat !== "menu") menu("salon"); salon(false); } }
      else if (m.t === "depart") { enCours = true; demarrer({ mode: m.mode, parcours: m.parcours, depart: m.depart, tours: m.tours, voitures: m.voitures.map(v => ({ ...fiche(v), type: v.id === reseau.id ? "moi" : "distant" })) }); }
      else if (m.t === "ajout" && etat !== "menu") ajouter({ ...fiche(m.j), type: "distant" }, participants.length % 5);
      else if (m.t === "parti") { partir(m.id, gens.find(g => g.id === m.id)); gens = gens.filter(g => g.id !== m.id); }
      else if (m.t === "fini") noterArrivee(m.id, m.temps);
    },
    etats(l, de) { for (const e of l) { if (!Array.isArray(e) || e.length < 15 || !e.every(Number.isFinite)) continue; if (de !== undefined) e[0] = de; const p = participants.find(p => p.id === e[0]); if (p && p.type === "distant") { p.v.recevoir(e); p.etat = e; } } },
    erreur(t) { reseau.fermer(); echec(t === "peer-unavailable" ? "Cette partie n'existe pas ou n'existe plus. Demande un nouveau lien." : t === "delai" ? "Pas de réponse. Vérifie le code, ou essaie un autre réseau : certains Wi-Fi d'école bloquent ces connexions." : "Le service de mise en relation ne répond pas. Vérifie ta connexion, puis réessaie."); },
    coupure() { echec("La partie est terminée : la personne qui l'a créée est partie."); }
  });
  function partir(id, j) { const p = participants.find(p => p.id === id); if (p && etat !== "menu") { retirer(p); message(`${j ? j.nom : "Un joueur"} a quitté la partie`); } }
  function echec(t) { enCours = false; menu("amis"); message(""); $("tableau").hidden = true; $("amis").querySelector("p").textContent = t; boutonsAmis(false); }
  function boutonsAmis(occupe) { $("creer").disabled = $("rejoindre").disabled = occupe; $("creer").textContent = occupe ? "Connexion en cours…" : "Créer une partie"; }
  function salon(hote) { volet("salon"); boutonsAmis(false); document.querySelectorAll(".hote").forEach(e => e.hidden = !hote); $("attente").hidden = hote; $("attente").textContent = enCours ? "Une course est en cours. Tu participeras à la prochaine." : "En attente du départ, lancé par la personne qui a créé la partie."; majSalon(); }
  function majSalon() { const n = Math.min(nIAamis.valeur, REGLAGES.course.maxVoitures - gens.length); Interface.joueurs([...gens, ...(reseau.hote ? ia(Math.max(0, n)) : [])]); if (reseau.hote) for (const g of gens) if (g.id) reseau.envoyer({ t: "salon", gens, toi: g.id, enCours }, g.id); }
  let departAmis;
  function envoyerDepart(id) { const m = { ...departAmis, voitures: participants.map(p => ({ ...fiche(p) })) }; id === undefined ? reseau.diffuser(m) : reseau.envoyer(m, id); }
  function lancer(modeA) { son.demarrer(); enCours = true; const n = modeA === "libre" ? 0 : Math.max(0, Math.min(nIAamis.valeur, REGLAGES.course.maxVoitures - gens.length)); departAmis = { t: "depart", mode: modeA, parcours: parcoursAmis.valeur, depart: depart.valeur, tours: nToursAmis.valeur };
    demarrer({ mode: modeA, parcours: parcoursAmis.valeur, depart: depart.valeur, tours: nToursAmis.valeur, voitures: [...ia(n), ...gens.map(g => ({ ...g, type: g.id === 0 ? "moi" : "distant" }))] }); envoyerDepart(); }
  $("lancer").onclick = () => lancer("course"); $("lancerBalade").onclick = () => lancer("libre");
  const lireNom = () => { profil.nom = $("nom").value.trim().slice(0, 14) || "Pilote"; stock.ecrire("profil", profil); }; $("nom").value = profil.nom; $("nom").onchange = lireNom;
  $("creer").onclick = () => { son.demarrer(); lireNom(); boutonsAmis(true); enCours = false; reseau.creer(); };
  $("rejoindre").onclick = () => { const c = $("code").value.trim().toUpperCase(); if (!/^[A-Z0-9]{5}$/.test(c)) { $("amis").querySelector("p").textContent = "Le code contient 5 lettres ou chiffres."; return; } son.demarrer(); lireNom(); boutonsAmis(true); enCours = false; reseau.rejoindre(c, profil); };
  $("copier").onclick = async () => { try { await navigator.clipboard.writeText($("lien").value); } catch { $("lien").select(); document.execCommand("copy"); } $("copier").textContent = "Lien copié"; setTimeout(() => { $("copier").textContent = "Copier le lien"; }, 1800); };
  $("quitterSalon").onclick = () => { reseau.fermer(); enCours = false; menu(); };

  function noterArrivee(id, t) { const p = participants.find(p => p.id === id); if (p && p.fini === null && Number.isFinite(t)) p.fini = t; if (!$("pause").hidden && moi && moi.fini !== null) Interface.resultats(ordre()); }
  const progression = p => p.type === "distant" ? p.v.avancee : p.suivi.progression(p.v);
  const ordre = () => [...participants].sort((a, b) => a.fini !== null || b.fini !== null ? (a.fini ?? 1e9) - (b.fini ?? 1e9) : progression(b) - progression(a));

  // ---------- Pause ----------
  function pause(o) { if (etat === "menu") return; const fini = moi.fini !== null && mode === "course"; enPause = o; Radio.pause(o); $("pause").hidden = !o; $("titrePause").textContent = fini ? (ordre()[0] === moi ? "Victoire !" : "Arrivée") : "Pause"; $("reprendre").textContent = fini ? "Continuer à rouler" : "Reprendre"; $("resultats").hidden = !fini; if (fini) { Interface.resultats(ordre()); message(""); } $("recommencer").textContent = reseau.pair ? "Retour au salon" : "Recommencer"; $("recommencer").hidden = !!reseau.pair && !reseau.hote; if (o) $("reprendre").focus(); else document.activeElement.blur(); }
  $("reprendre").onclick = () => pause(false); $("boutonPause").onclick = () => pause(true); $("sortir").onclick = () => { reseau.fermer(); enCours = false; menu(); };
  $("recommencer").onclick = () => { if (reseau.pair) { enCours = false; menu("salon"); for (const g of gens) if (g.id) reseau.envoyer({ t: "salon", gens, toi: g.id, enCours, retour: true }, g.id); salon(true); } else demarrer(config); };
  for (const k of ["Escape", "KeyP"]) Commandes.quand(k, () => { if (etat !== "menu" && !Radio.studio && !Radio.ouverte) pause(!enPause); });
  Commandes.quand("KeyC", () => { camMode = (camMode + 1) % 4; rendu.coupe = true; }); Commandes.quand("KeyM", () => { const a = son.basculer(); Radio.actualiser(); reglerSon.valeur = a; stock.ecrire("son", a); message(a ? "Son activé" : "Son coupé", 1.2); });
  Commandes.quand("KeyR", () => { if (etat === "course" && moi && !enPause) { if (mode === "libre") { const q = Routes.liste.map(r => ({ t: r.t, ...r.t.situer(moi.v.x, moi.v.z, -1) })).sort((a, b) => a.distance - b.distance)[0]; moi.v.placer(q.s, 0, q.t); } else moi.v.placer(moi.suivi.retour(moi.v), 0); moi.suivi.avant = null; Object.assign(moi.avant, { x: moi.v.x, y: moi.v.y, z: moi.v.z, cap: moi.v.cap }); rendu.coupe = true; } });

  // ---------- Physique ----------
  const ARRET = { gaz: 0, frein: 1, direction: 0, main: true, turbo: false };
  function calculer(dt) {
    const locales = participants.filter(p => p.type !== "distant"), toutes = participants.map(p => p.v), c = Commandes.lire();
    if (etat === "compte") { const a = Math.ceil(compte - .2); compte -= dt; const b = Math.ceil(compte - .2); if (b !== a && b >= 0 && b < 4) { $("compte").textContent = b || "Partez"; son.bip(b ? 440 : 880, b ? .15 : .5); } if (compte <= .2) { etat = "course"; setTimeout(() => { $("compte").textContent = ""; }, 700); } }
    if (etat === "course") chrono += dt;
    for (const p of locales) {
      const v = p.v; Object.assign(p.avant, { x: v.x, y: v.y, z: v.z, cap: v.cap }); let k;
      if (etat !== "course") k = ARRET; else if (p.moi) k = enPause ? { ...ARRET, main: false, frein: .4 } : c; else k = p.pilote.commandes(dt, temps, toutes, progression(p) - progression(moi), p.suivi);
      if (p.fini !== null && !p.moi) k = { ...k, gaz: Math.min(k.gaz, .45), turbo: false };
      v.avancerDe(dt, k); if (p.moi) p.gaz = k.gaz;
      if (mode === "course") { p.suivi.mettreAJour(v, chrono, tours); if (p.suivi.fini !== null && p.fini === null) { p.fini = p.suivi.fini; if (!$("pause").hidden && moi.fini !== null) Interface.resultats(ordre()); if (reseau.pair && (p.moi || reseau.hote)) reseau.hote ? reseau.diffuser({ t: "fini", id: p.id, temps: p.fini }) : reseau.envoyer({ t: "fini", temps: p.fini }); if (p.moi) { tFini = 2.2; message(ordre()[0] === p ? "Victoire !" : `Arrivée : ${ordre().indexOf(p) + 1}e place`, 3); } } }
    }
    for (let i = 0; i < locales.length; i++) { for (let j = i + 1; j < locales.length; j++) Voiture.heurter(locales[i].v, locales[j].v); for (const p of participants) if (p.type === "distant") Voiture.heurter(locales[i].v, p.v); }
    for (const p of locales) { for (const i of p.v.impacts) if (Math.hypot(i.x - camera.position.x, i.z - camera.position.z) < 160) effets.choc(i, p.v); p.v.impacts.length = 0; }
    if (tFini > 0 && (tFini -= dt) <= 0) pause(true);
  }

  // ---------- Caméra ----------
  const cam = { cap: 0, y: 0, d: 6 }; const A = new THREE.Vector3(), B = new THREE.Vector3();
  // Dans les menus, on fait tourner la voiture en glissant dessus ; elle continue un peu sur son élan.
  const vueMenu = { x: 0, y: 0, r: 8 }, tourne = { a: 0, v: 0, doigt: null, x: 0, t: 0 }; { const z = $("jeu"); z.addEventListener("pointerdown", e => { if (etat !== "menu") return; tourne.doigt = e.pointerId; tourne.x = e.clientX; tourne.v = 0; tourne.t = e.timeStamp; z.setPointerCapture(e.pointerId); }); z.addEventListener("pointermove", e => { if (e.pointerId !== tourne.doigt) return; const d = -(e.clientX - tourne.x) * .0075, s = Math.max(.008, (e.timeStamp - tourne.t) / 1000); tourne.a += d; tourne.v = borner(d / s, -5, 5); tourne.x = e.clientX; tourne.t = e.timeStamp; }); for (const t of ["pointerup", "pointercancel"]) z.addEventListener(t, () => { tourne.doigt = null; }); }
  function placerCamera(dt, e = moi && moi.v) {
    if (!moi) return; const v = moi.v;
    if (etat === "menu") {
      rotationMenu += dt < 1 && tourne.doigt === null ? dt * .10 : 0; const pas = dt >= 1 ? 1 : 1 - Math.exp(-dt * 7); if (tourne.doigt === null) { tourne.a += tourne.v * Math.min(dt, .1); tourne.v *= Math.exp(-Math.min(dt, .1) * 2.4); }
      // La voiture entière tient toujours dans la partie de l'écran que le menu laisse libre : on recule et on décale la caméra pour cela.
      const L = Interface.libre(), tv = Math.tan(19 * Math.PI / 180), th = tv * innerWidth / innerHeight, but = { x: (L.g + L.d) / innerWidth - 1, y: 1 - (L.h + L.b) / innerHeight, r: borner(Math.max(5.7 / (2 * th * (L.d - L.g) / innerWidth), 2.6 / (2 * tv * (L.b - L.h) / innerHeight)), 7, 30) };
      for (const k of ["x", "y", "r"]) vueMenu[k] += (but[k] - vueMenu[k]) * pas;
      const a = v.cap + .62 + Math.sin(rotationMenu) * .55 + tourne.a, r = vueMenu.r; camera.fov = 38; camera.position.set(v.x + Math.sin(a) * r, v.y + 1.12 + (r - 7) * .06, v.z + Math.cos(a) * r); B.set(Math.cos(a), 0, -Math.sin(a)); A.set(v.x, v.y + .60 - r * vueMenu.y * tv, v.z).addScaledVector(B, -r * vueMenu.x * th); camera.lookAt(A); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); return;
    }
    const vit = Math.abs(v.vitesse), vise = Math.hypot(v.vx, v.vz) > 4 && v.vitesse > 0 ? e.cap + angleCourt(Math.atan2(v.vx, v.vz) - e.cap) * .45 : e.cap;
    if (dt >= 1) { cam.cap = e.cap; cam.y = e.y; cam.d = 5.6; } cam.cap += angleCourt(vise - cam.cap) * (1 - Math.exp(-dt * 6)); cam.y += (e.y - cam.y) * (1 - Math.exp(-dt * 11));
    cam.d += (5.35 + Math.min(1, vit / 70) * .9 + (v.turbo ? .75 : 0) - cam.d) * (1 - Math.exp(-dt * 3)); if (v.choc > .25) cam.d = Math.max(4.1, cam.d - v.choc * dt * 14); /* au choc, la caméra continue sur sa lancée */ secousse += ((v.turbo ? .010 : 0) + v.choc * .30 + (v.surface !== "asphalte" ? vit * .0011 : vit * .00010) - secousse) * Math.min(1, dt * 12);
    const hx = Math.sin(temps * 61) * secousse, hy = Math.sin(temps * 53 + 1) * secousse, s = Math.sin(e.cap), c = Math.cos(e.cap); let fov = 56 + Math.min(1, vit / 75) * 13 + (v.turbo ? 8 : 0); if (camera.aspect < 1) fov += 14;
    const re = Commandes.regard(dt >= 1 ? 0 : dt), libre = Math.min(1, Math.abs(re.a) / .7 + Math.abs(re.h) * 1.6); // 0 = caméra normale, 1 = on tourne autour de la voiture
    if (camMode < 2) { const d = cam.d * (camMode ? 1.45 : 1) * Math.cos(re.h) * (1 - .06 * libre), h = melange(camMode ? 2.6 : 1.72, camMode ? 1.9 : 1.15, libre) + Math.sin(re.h) * cam.d, S = Math.sin(cam.cap + re.a), C = Math.cos(cam.cap + re.a), vise = 3.4 * (1 - libre), hv = melange(.98, .62, libre); camera.position.set(e.x - S * d + hx, cam.y + h + hy, e.z - C * d); const sol = Terrain.sol(camera.position.x, camera.position.z, e.y) + .55; if (camera.position.y < sol) camera.position.y = sol; A.set(e.x + S * vise + hx, cam.y + hv + hy, e.z + C * vise); camera.up.set(0, 1, 0); camera.lookAt(A); }
    else { const f = camMode === 2 ? .62 : 2.25, h = camMode === 2 ? 1.17 : .55, t = v.tangage; camera.position.set(e.x + s * f, e.y + h + Math.sin(t) * f + hy * .4, e.z + c * f); const s2 = Math.sin(e.cap + re.a), c2 = Math.cos(e.cap + re.a); A.set(camera.position.x + s2 * 10, e.y + h - .25 + Math.sin(t) * (f + 10) * Math.cos(re.a) - Math.sin(re.h) * 6 + hy, camera.position.z + c2 * 10); camera.up.set(-Math.sin(v.roulis) * c, 1, Math.sin(v.roulis) * s); camera.lookAt(A); camera.up.set(0, 1, 0); fov += 6; }
    camera.fov += (fov - camera.fov) * (dt >= 1 ? 1 : 1 - Math.exp(-dt * 4)); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }

  // ---------- Boucle ----------
  let lenteur = 0, reste = 0, avant = performance.now(), envoi = 0, nImages = 0, depuis = avant, hud = 0;
  function avancer(dt) { // fait vivre le monde pendant dt secondes
    temps += dt; const gele = enPause && !reseau.pair && moi.fini === null; if (!gele && etat !== "menu") { for (reste += dt; reste >= PAS; reste -= PAS) calculer(PAS); }
    for (const p of participants) if (p.type === "distant") p.v.avancer(dt);
    envoi += dt; if (reseau.pair && etat !== "menu" && envoi > 1 / REGLAGES.reseau.envois) { envoi = 0; const t = performance.now() / 1000, l = participants.filter(p => p.type !== "distant").map(p => VoitureDistante.coder(p.id, p.v, p.suivi, t)); if (reseau.hote) { for (const p of participants) if (p.etat) { l.push(p.etat); p.etat = null; } } reseau.envoyerEtats(l); }
    return gele ? 0 : dt;
  }
  function dessiner(dt) {
    const k = reste / PAS; let eMoi = null;
    for (const p of participants) {
      const v = p.v, e = p.type === "distant" || etat === "menu" ? v : { ...v, x: melange(p.avant.x, v.x, k), y: melange(p.avant.y, v.y, k), z: melange(p.avant.z, v.z, k), cap: p.avant.cap + angleCourt(v.cap - p.avant.cap) * k }; if (p.moi) eMoi = e;
      if (Math.hypot(e.x - p.avant.x, e.z - p.avant.z) > 15) { e.x = v.x; e.y = v.y; e.z = v.z; e.cap = v.cap; }
      p.vue.poser(e, dt, temps, camera); if (dt > 0 && etat !== "menu" && Math.hypot(v.x - camera.position.x, v.z - camera.position.z) < 130) effets.voiture(p.id, v, dt);
    }
    if (dt > 0 || etat === "menu") placerCamera(dt || 1e-3, eMoi); moi.vue.groupe.visible = camMode < 2 || etat === "menu";
    Vegetation.animer(dt); Decor.animer(dt); Decor.suivre(camera); Terrain.suivre(camera); Pont.suivre(camera); Ville.suivre(camera); ciel.regler(Terrain.climat(moi.v.x, moi.v.z), dt || .016, temps, rendu.coupe); for (const p of participants) p.vue.etat.phares.value = melange(.45, 1, Math.max(METEO.value, HIVER.value.r)); Vegetation.suivre(camera, temps); rendu.vueInterieure = camMode > 1; moi.v.moi = true; effets.mettreAJour(dt, rendu.hauteur, moi.v, camera); const d = camera.getWorldDirection(B); ciel.suivre(camera.position.x + d.x * 34, moi.v.y, camera.position.z + d.z * 34);
    son.conduire(moi.v, moi.gaz || 0, etat !== "menu" && !enPause); scene.updateMatrixWorld(); rendu.image(scene, camera, eMoi, moi.vue.groupe.matrixWorld, etat === "menu" ? 0 : dt, temps);
    if (etat !== "menu") Interface.carte(participants); // à chaque image, pour tourner sans saccade
    if (etat !== "menu" && (hud += dt) > .07) { hud = 0; afficher(); }
  }
  function afficher() {
    Interface.compteur(moi.v, son.rapport);
    { const v = moi.v, l = v.z > -560 ? "" : Terrain.surPont(v.route.r, v.route.s) ? "Pont des Gorges" : Terrain.ville(v.x, v.z) > .5 ? Ville.NOM : v.y < Terrain.GLACE + 1 ? "Rivière gelée" : Terrain.neige(v.x, v.z) > .6 ? "Hautes Neiges" : null; if (l !== null && l !== lieu) { if (l && lieu !== null && etat === "course") message(l, 2.2); lieu = l; } }
    if (mode === "libre") { $("tours").textContent = "Balade libre"; $("temps").textContent = ""; $("meilleur").textContent = `Route : ${Math.max(0, Math.round(Terrain.distanceRoute(moi.v.x, moi.v.z)))} m`; return; }
    const o = ordre(), i = o.indexOf(moi), s = moi.suivi; $("place").innerHTML = `<b>${i + 1}</b><span>/${o.length}</span>`; $("tours").textContent = `Tour ${borner(s.tour, 1, tours)}/${tours}`; $("temps").textContent = Interface.temps(moi.fini ?? chrono); $("meilleur").textContent = s.temps.length ? `Meilleur tour ${Interface.temps(Math.min(...s.temps))}` : "";
    const g = progression(moi); Interface.classement(o.map(p => { const e = (progression(p) - g) / Math.max(18, Math.abs(moi.v.vitesse)); return { nom: p.nom, moi: p.moi, info: p.moi ? "" : p.fini !== null ? "arrivé" : (e > 0 ? "+" : "−") + Math.abs(e).toFixed(1) + " s" }; }));
    if (s.manque && moi.fini === null) message("Point de passage manqué : appuie sur R pour y revenir", 1);
  }
  function alleger() { const n = rendu.niveau; Ville.alleger(n); Vegetation.alleger(n.arbres); Terrain.alleger(n.sol); }
  alleger(); let lentMenu = 0, prochaine = 0, repit = 2, cadence = stock.lire("cadence", 60); choix("cadence", [[30, "30"], [60, "60"], [240, "Max"]], cadence, v => { stock.ecrire("cadence", v); cadence = v; });
  function image(t) {
    if (!manuel) requestAnimationFrame(image); if (manuel) return;
    // Pas plus d'images que demandé : un écran à 120 Hz ferait chauffer l'appareil pour rien. Le menu et la pause se contentent de 30.
    const voulu = etat === "menu" || enPause ? Math.min(REGLAGES.images.menu, cadence) : cadence; if (t < prochaine - 2.5) return; prochaine = Math.max(prochaine + 1000 / voulu, t - 4);
    const dt = Math.min(.1, Math.max(0, (t - avant) / 1000)); avant = t; if (manuel) return; dessiner(avancer(Radio.temps(dt))); nImages++;
    if (t - depuis > 1000) { const ips = nImages * 1000 / (t - depuis); $("ips").textContent = `${Math.round(ips)} images/s · netteté ${Math.round(rendu.echelle * 100)} %${rendu.rang ? " · allégé " + rendu.rang : ""} · ${{ bas: "bas", moyen: "moyen", eleve: "élevé", ultra: "ultra" }[nomQ]} · v${REGLAGES.version}`; if (!document.hidden && t - depuis < 2500) {
        if (etat !== "menu" && !enPause && --repit < 0) { rendu.surveiller(ips / Math.min(cadence, 60)); alleger(); } if (etat === "menu" || enPause) repit = 2; if (etat === "menu") { lentMenu = ips < 21 ? lentMenu + 1 : 0; if (lentMenu === 3) rendu.sansVitrine(); } lenteur = ips < 27 && rendu.echelle <= rendu.mini + .01 ? lenteur + 1 : 0;
        if (lenteur === 6 && voulue === "auto" && nomQ !== "bas") message("Le jeu est lent ici : tu peux choisir Netteté > Fluidité dans les réglages", 5);
      } nImages = 0; depuis = t; }
  }
  // Onglet caché pendant une partie entre amis : le jeu continue au ralenti pour ne pas bloquer les autres.
  setInterval(() => { if (document.hidden && reseau.pair && etat !== "menu") { const t = performance.now(); let d = Math.min(1.5, (t - avant) / 1000); avant = t; while (d > 0) { avancer(Math.min(.1, d)); d -= .1; } } }, 250);

  Radio.installer({ son, peut: () => !enPause && !Radio.studio && $("chargement").hidden, enPartie: () => etat !== "menu", pause: o => pause(o), ralenti: () => !reseau.pair });
  menu(); await etape("Derniers réglages", 94, async () => {
    const essais = ModeleVoiture.MODELES.flatMap((_, k) => [true, false].map(m => ModeleVoiture.creer(k, 0, m))); for (const e of essais) scene.add(e.groupe); // les voitures de course, pour préparer leurs effets
    await rendu.preparer(scene, camera); rendu.chauffer(scene, camera); for (const e of essais) scene.remove(e.groupe);
   rendu.image(scene, camera, moi.v, moi.vue.groupe.matrixWorld, 0, 0); dessiner(1e-3); });
  // Écran titre : on entre d'un geste. Ce geste donne aussi au navigateur le droit de jouer la radio dès le menu.
  $("avance").style.transform = "none"; $("pourcent").textContent = 100; $("etape").textContent = "Prêt";
  const reveil = () => { son.demarrer(); Radio.demarrer(); }; for (const n of ["click", "keydown"]) addEventListener(n, reveil, { once: true });
  if (!params.has("direct")) {
    $("chargement").classList.add("pret"); $("entrer").hidden = false; $("menu").hidden = true;
    await new Promise(ok => { const z = $("chargement"), touche = e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || /^(F\d+|Shift|Control|Alt|Meta|AudioVolume.*)$/.test(e.key)) return; e.preventDefault(); e.stopImmediatePropagation(); reveil(); fin(); }, manette = setInterval(() => { if (navigator.getGamepads && [...navigator.getGamepads()].some(g => g && g.buttons.some(b => b.pressed))) fin(); }, 60), fin = () => { clearInterval(manette); removeEventListener("keydown", touche, true); z.onclick = null; ok(); }; addEventListener("keydown", touche, true); z.onclick = fin; });
    son.tic("depart");
  }
  $("chargement").classList.add("part"); setTimeout(() => { $("chargement").hidden = true; }, 900); $("menu").hidden = false; volet("accueil");
  const invite = (params.get("partie") || "").toUpperCase(); if (invite) { volet("amis"); $("code").value = invite; $("amis").querySelector("p").textContent = "Un ami t'invite. Choisis ton nom, puis clique sur Rejoindre."; }
  avant = performance.now(); requestAnimationFrame(image);

  // Accès depuis la console (F12) et pour les essais automatiques.
  window.JEU = { meteo: ciel.forcee, get regard() { return Commandes.regard(0); }, get moi() { return moi; }, get participants() { return participants; }, get etat() { return etat; }, get chrono() { return chrono; }, demarrer, solo, balade, menu, avancer, dessiner, rendu, camera, scene, reseau, son, ordre, ia, profil, alleger, recadrer() { reste = 0; placerCamera(1); rendu.coupe = true; }, arreter() { manuel = true; }, reprendre() { manuel = false; avant = performance.now(); requestAnimationFrame(image); }, set vue(n) { camMode = n; }, pilote(n = 1) { moi.pilote = new Pilote(moi.v, n, 9); const l = Commandes.lire; Commandes.lire = () => moi.pilote ? moi.pilote.commandes(PAS, temps, participants.map(p => p.v), 0, moi.suivi) : l(); } };
})();
