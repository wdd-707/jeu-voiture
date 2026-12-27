// Tous les nombres à ajuster sont ici. Unités : mètres, secondes, radians.
const REGLAGES = {
  voiture: {
    vitesseMax: 45,        // m/s (45 m/s = 162 km/h)
    vitesseMaxArriere: 10, // m/s
    acceleration: 12,      // m/s²
    freinage: 28,          // m/s²
    freinAMain: 40,        // m/s²
    ralentissement: 4,     // m/s², quand on n'appuie sur rien
    braquageMax: 0.55,     // angle maximal des roues avant
    braquageVitesse: 5,    // rapidité de réponse du volant
    empattement: 2.6       // distance entre les roues avant et arrière
  },
  camera: { distance: 8, hauteur: 3.6, souplesse: 5 },
  affichage: {
    densiteMax: 1.5,       // baisser à 1 si le jeu est lent
    pasPhysique: 1 / 60    // durée d'un calcul de physique
  }
};
