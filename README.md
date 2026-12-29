# Grand Virage

Jeu de course en monde ouvert, en 3D, jouable dans le navigateur : contre l'ordinateur, entre amis, ou en balade libre.

**[Jouer dans le navigateur](https://wdd-707.github.io/jeu-voiture/)**

## Le jeu

- Une carte de 1,5 km sur 3 km : désert, forêt sous la pluie, gorge et rivière gelée, montagne enneigée et ville. On peut quitter la route quand on veut.
- Trois parcours en boucle, avec départ, tours, chronos et classement :
  - **Origine** (3,5 km) : désert et forêt ;
  - **Neiges** (4 km) : la ville, le tour du mont enneigé et les rives de la gorge ;
  - **Grand tour** (6,7 km) : toute la carte, par le Pont des Gorges, la neige et la ville.
- Jusqu'à 4 adversaires contrôlés par l'ordinateur, sur 3 niveaux.
- Jusqu'à 5 voitures dans une partie entre amis, par un simple lien.
- **Talsint**, une vraie ville : grande avenue, deux boulevards, une vingtaine de rues et ruelles, vieux quartier, commerces, lotissements, places, parc et parkings. Environ 360 voitures garées, faites avec les modèles de course.
- Une physique des pentes : la voiture ralentit en montée, accélère en descente et n'escalade plus les parois.
- Une météo par région : soleil bas dans le désert, pluie et brume en forêt, neige et bourrasques dans le nord, éclaircie sur la ville.
- Une adhérence par sol : la route enneigée, le verglas et la rivière gelée glissent plus que l'asphalte.
- 3 voitures originales, 8 couleurs, et un turbo qui se vide et se recharge.

## Commandes

| Action | Clavier | Manette |
|---|---|---|
| Accélérer, freiner, tourner | Flèches ou ZQSD | Gâchettes et stick gauche |
| Turbo | Maj ou N | A |
| Frein à main (dérapage) | Espace | B |
| Revenir sur la route | R | X |
| Changer de vue | C | Y |
| Tourner la caméra | Glisser à deux doigts sur le pavé tactile, ou cliquer-glisser | Stick droit |
| Voir l'avant de la voiture | V (maintenue) | |
| Son | M | |
| Radio (maintenir ou appuyer) | T | Croix gauche ou LB (maintenue), stick droit pour choisir |
| Musique suivante | G | Croix droite |
| Pause | Échap ou P | Start |

Sur téléphone, des boutons apparaissent à l'écran.

La mini-carte tourne avec la voiture ; on peut la rendre fixe dans « Réglages et commandes ».

## Radio

La radio joue dans les menus comme sur la route. Bouton « Radio » de l'accueil, de la pause ou des réglages : cinq chaînes de départ, jusqu'à neuf en tout, avec leur nom, leur icône et leurs musiques (MP3, M4A, OGG, WAV). Les fichiers restent dans le navigateur de l'appareil : ils ne sont ni envoyés, ni présents dans ce dépôt.

## Installer sur téléphone

- Android (Chrome, Brave, Edge) : ouvrir le lien, puis « Installer l'application » dans le menu du jeu.
- iPhone : ouvrir le lien dans Safari, puis Partager > « Sur l'écran d'accueil ».

Le jeu s'ouvre alors en plein écran et fonctionne sans réseau, sauf les parties entre amis. Il se met à jour seul quand il y a du réseau.

## Jouer avec des amis

1. « Course avec des amis », puis « Créer une partie ».
2. Copier le lien et l'envoyer.
3. Quand tout le monde est dans le salon, lancer la course. On peut compléter avec des ordinateurs.

Les navigateurs se connectent directement entre eux (WebRTC). Le serveur public gratuit de PeerJS sert seulement à les mettre en relation. La personne qui crée la partie doit garder son onglet ouvert.

## Techniques d'affichage

| Technique | Où |
|---|---|
| Matières procédurales (asphalte, sable, roche), relief par normales, rugosité | `js/textures.js`, `js/terrain.js` |
| Route mouillée et reflet plan | `js/terrain.js`, `js/rendu.js` |
| Brume volumétrique, ciel, soleil bas et ombres douces | `js/atmosphere.js` |
| Carrosserie courbe, vernis, phares | `js/modele-voiture.js` |
| Poussière, embruns, pluie et impacts au sol | `js/effets.js` |
| Occlusion ambiante, flou de vitesse, halo, tons ACES | `js/rendu.js` |
| Pays enneigé : neige, glace, congères, verglas, neige soufflée | `js/terrain.js` |
| Flocons, poudreuse, ornières dans la neige | `js/effets.js` |
| Matières de construction (crépi, brique, pierre, tuiles, métal...) en une seule image à couches | `js/textures.js`, `js/bati.js` |
| Forêt (rameaux dessinés feuille par feuille), herbe, rochers | `js/vegetation.js` |

Quatre niveaux de qualité, avec les mêmes effets, plus ou moins fins. Le réglage « Netteté » fixe la résolution minimale ; le pourcentage utilisé est affiché en haut à droite.

Le jeu s'adapte à l'appareil : il mesure ses images par seconde, puis baisse d'abord la résolution, ensuite les distances d'affichage (`allegement` dans `js/reglages.js`). Il remonte quand il y a de la marge. Les images par seconde sont limitées à 60 (réglable : 30, 60 ou Max), pour ne pas faire chauffer les téléphones à 120 Hz.

## Physique des chocs

Chaque voiture est un rectangle rigide de 1400 kg. Un choc est une impulsion appliquée au point de contact : elle change la vitesse et la rotation, et presque toute l'énergie est absorbée (2 à 12 % de rebond). Les cactus, panneaux et pneus sont renversés.

## Autres fichiers

| Fichier | Rôle |
|---|---|
| `js/reglages.js` | Tous les nombres à ajuster : vitesse, adhérence, turbo, qualité |
| `js/piste.js` | Réseau de routes, parcours de course et trajectoire idéale |
| `js/bati.js` | Outil qui assemble murs, poutres et toits, et leur matériau |
| `js/pont.js` | Le Pont des Gorges |
| `js/menu.js` | Menus : transitions, petits sons, navigation au clavier et à la manette |
| `js/radio.js` | Radio : stockage des musiques, lecture, roue de sélection, gestion des chaînes |
| `js/radio-icones.js` | Icônes dessinées des chaînes |
| `js/ville.js` | Talsint : une cinquantaine de bâtiments types, implantation par quartier, trottoirs, mobilier, voitures garées |
| `js/voiture.js` | Physique et suivi des tours |
| `js/ia.js` | Adversaires |
| `js/reseau.js` | Parties entre amis |
| `js/main.js` | Déroulement du jeu |
| `manifest.webmanifest`, `sw.js`, `js/application.js` | Application installable et mode hors ligne |

## Avancement

- [x] Monde, voitures, physique, turbo
- [x] Courses contre l'ordinateur
- [x] Parties entre amis
- [x] Extension : pont, pays enneigé et ville
- [ ] Une voiture qui apprend à conduire seule

## Images d'ouverture

`assets/ouverture/` et `assets/vues/` sont des photos prises dans le jeu en qualité ultra. L'adresse `?direct` saute l'écran titre (pratique pour les essais).

## Licences

Three.js et PeerJS (MIT), police Barlow Condensed (OFL). Les voitures, le décor, les matières et les sons sont créés par le code du jeu.
