// Tous les nombres à ajuster sont ici. Unités : mètres, secondes, radians.
const REGLAGES = {
  nom: "Grand Virage",
  version: 17, // affichée en haut à droite : permet de vérifier que le navigateur a bien la dernière
  adresse: "https://wdd-707.github.io/jeu-voiture/", // utilisée pour les liens d'invitation

  monde: {
    demi: 768,          // la carte d'origine fait 2 × 768 = 1536 m de côté
    nord: 1536,         // longueur ajoutée au nord : gorge, montagne enneigée et ville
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
    perteNeige: 0.20,       // part d'adhérence perdue sur une route enneigée
    perteVerglas: 0.38,     // en plus, sur une plaque de verglas
    adherenceGlace: 0.24,   // part d'adhérence qui reste sur la rivière gelée
    turboAcceleration: 11,
    turboVitesse: 17,       // m/s ajoutés à la vitesse maximale
    turboDuree: 3.6,        // secondes de turbo avec une réserve pleine
    turboRecharge: 13       // secondes pour recharger entièrement
  },

  course: { maxVoitures: 5, tours: 2 },

  // Chaque niveau de qualité : plus c'est haut, plus la carte graphique travaille.
  qualite: {
    // Tous les niveaux ont tous les effets (reflets, relief, pluie, flou, vernis) : ils changent seulement de finesse.
    bas:    { rang: 1, pluie: 5000,  densite: 1.0, msaa: 0, ombre: 1024, reflet: 0.35, herbe: 4000,  arbres: 38,  loin: 210, ao: false, flou: 4,  halo: 4, details: 1 },
    moyen:  { pluie: 8000,  densite: 1.5, msaa: 0, ombre: 1536, reflet: 0.5,  herbe: 7500,  arbres: 50,  loin: 240, ao: false, flou: 5,  halo: 5, details: 1 },
    eleve:  { pluie: 13000, densite: 2.0, msaa: 4, ombre: 2048, reflet: 0.65, herbe: 14000, arbres: 80,  loin: 320, ao: true,  flou: 8,  halo: 6, details: 1 },
    ultra:  { pluie: 20000, densite: 2.0, msaa: 4, ombre: 4096, reflet: 0.8,  herbe: 30000, arbres: 120, loin: 450, ao: true,  flou: 12, halo: 6, details: 1 }
  },
  images: { mini: .74, confort: .93, menu: 30 }, // part des images/s demandées : sous « mini » le jeu s'allège, au-dessus de « confort » il s'enrichit
  nettete: { fluide: 0.42, auto: 0.55, max: 1 }, // résolution minimale selon le réglage choisi (1 = tous les pixels de l'écran)
  // Allègement automatique, du plus beau au plus rapide. ville : rayon des bâtiments complets ; loin : au-delà, bâtiments réduits aux murs et au toit ;
  // arbres : distance des arbres ; reflet : une image sur n ; voitures : distance des voitures garées ; sol : finesse du relief au loin.
  allegement: [
    { ville: 88, loin: 330, arbres: 1, reflet: 1, voitures: 330, sol: 1 },
    { ville: 74, loin: 230, arbres: .85, reflet: 1, voitures: 230, sol: .62 },
    { ville: 60, loin: 170, arbres: .72, reflet: 2, voitures: 170, sol: .55 },
    { ville: 48, loin: 130, arbres: .6, reflet: 3, voitures: 120, sol: .5 }
  ],

  reseau: { envois: 20, retard: 0.12 } // messages par seconde ; retard d'affichage des amis (s)
};
