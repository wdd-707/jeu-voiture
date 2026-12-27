// Boucle du jeu : lire les commandes, calculer la physique, dessiner.
(() => {
  const element = id => document.getElementById(id);
  let scene;
  try {
    scene = new Scene(element("jeu"));
  } catch (e) {
    console.error(e);
    element("erreur").textContent = "La 3D n'a pas pu démarrer. Active l'accélération matérielle dans les réglages du navigateur, puis recharge la page.";
    element("erreur").hidden = false;
    return;
  }

  const voiture = new Voiture();
  const pas = REGLAGES.affichage.pasPhysique;
  let avant = performance.now(), reste = 0, images = 0, debut = avant;

  function image(maintenant) {
    const dt = Math.max(0, Math.min(0.1, (maintenant - avant) / 1000));
    avant = maintenant;

    if (Commandes.actif("recommencer")) { voiture.recommencer(); scene.recentrer(voiture); }

    // La physique avance par pas fixes : la voiture se conduit pareil
    // sur un PC lent et sur un PC rapide.
    const commandes = {};
    for (const a of ["avancer", "reculer", "gauche", "droite", "frein"]) commandes[a] = Commandes.actif(a);
    for (reste += dt; reste >= pas; reste -= pas) voiture.avancerDe(pas, commandes);

    scene.dessiner(voiture, dt);
    element("kmh").textContent = Math.round(Math.abs(voiture.vitesse) * 3.6);

    images++;
    if (maintenant - debut >= 500) {
      element("ips").textContent = Math.round(images * 1000 / (maintenant - debut));
      images = 0; debut = maintenant;
    }
    requestAnimationFrame(image);
  }
  requestAnimationFrame(image);

  window.JEU = { voiture, scene }; // accessible dans la console (F12) pour les essais
})();
