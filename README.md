# Jeu de voiture

Jeu de voiture jouable dans le navigateur, en JavaScript et Three.js.

**[Jouer dans le navigateur](https://wdd-707.github.io/jeu-voiture/)**

## Avancement

- [x] Environnement de travail et voiture d'essai
- [ ] Description du jeu
- [ ] Développement du jeu

## Jouer sur son ordinateur

Double-cliquer sur `index.html`. Il n'y a rien à installer.

| Action | Clavier |
|---|---|
| Accélérer, freiner, tourner | Flèches ou ZQSD |
| Frein à main | Espace |
| Recommencer | R |

Sur un écran tactile, des boutons apparaissent.

## Organisation

| Fichier | Rôle |
|---|---|
| `index.html` | La page du jeu |
| `css/style.css` | Apparence des textes et des boutons |
| `js/reglages.js` | Les nombres à ajuster : vitesse, freinage, caméra |
| `js/commandes.js` | Clavier et boutons tactiles |
| `js/voiture.js` | Physique de la voiture |
| `js/scene.js` | Affichage 3D |
| `js/main.js` | Boucle du jeu |
| `assets/` | Images, sons et modèles 3D |
| `lib/` | Three.js 0.188.0 (licence MIT) |
