// Tous les nombres à ajuster sont ici. Unités : mètres, secondes, radians.
const REGLAGES = {
  nom: "Grand Virage",
  adresse: "https://wdd-707.github.io/jeu-voiture/", // utilisée pour les liens d'invitation

  monde: {
    demi: 768,          // la carte fait 2 × 768 = 1536 m de côté
    maille: 4,          // un point de relief tous les 4 m
    soleil: [-0.62, 0.40, 0.68], // direction du soleil (soleil bas)
    graine: 7           // changer ce nombre donne un autre relief et d'autres arbres
  },

  piste: { demiLargeur: 6.5, controles: 16 },

  conduite: {
    gravite: 9.81,
    acceleration: 11.5,     // m/s², à l'arrêt
    vitesseMax: 64,         // m/s (230 km/h)
    freinage: 21,
    marcheArriere: 11,
    empattement: 2.5,
    braquageMax: 0.56,
    adherence: 1.5,         // sur asphalte sec
    turboAcceleration: 11,
    turboVitesse: 17,       // m/s ajoutés à la vitesse maximale
    turboDuree: 3.6,        // secondes de turbo avec une réserve pleine
    turboRecharge: 13       // secondes pour recharger entièrement
  },

  course: { maxVoitures: 5, tours: 2 },

  // Chaque niveau de qualité : plus c'est haut, plus la carte graphique travaille.
  qualite: {
    bas:    { densite: 1.0, msaa: 0, ombre: 1024, reflet: 0,    herbe: 0,     arbres: 45,  ao: false, flou: 0, halo: 4, details: 0 },
    moyen:  { densite: 1.5, msaa: 2, ombre: 1536, reflet: 0.33, herbe: 5000,  arbres: 70,  ao: false, flou: 5, halo: 5, details: 1 },
    eleve:  { densite: 2.0, msaa: 4, ombre: 2048, reflet: 0.5, herbe: 14000, arbres: 110, ao: true,  flou: 8, halo: 6, details: 1 },
    ultra:  { densite: 2.0, msaa: 4, ombre: 4096, reflet: 0.75, herbe: 30000, arbres: 170, ao: true,  flou: 12, halo: 6, details: 1 }
  },
  images: { mini: 31, confort: 42 }, // sous « mini » images/s la résolution baisse ; au-dessus de « confort » elle remonte
  resolutionMini: 0.62,   // jamais en dessous de 62 % de la résolution de l'écran

  reseau: { envois: 20, retard: 0.12 } // messages par seconde ; retard d'affichage des amis (s)
};
