// Conducteurs de l'ordinateur : ils suivent la trajectoire idéale, freinent avant les virages,
// évitent les autres voitures et utilisent leur turbo en ligne droite.
class Pilote {
  constructor(voiture, niveau, n) { this.v = voiture; this.niveau = niveau; this.ecart = 0; this.voie = (n % 2 ? 1 : -1) * 0.7; this.bloque = 0; this.alea = Bruit.alea(n * 77 + 5); this.phase = n * 1.7; }
  commandes(dt, temps, autres, avance, suivi) { // avance : distance d'avance sur le joueur (négative = retard)
    const v = this.v, vit = Math.max(0, v.vitesse), s = v.piste ? v.piste.s : 0, N = REGLAGES.course, vue = 7 + vit * 0.42;
    let evite = 0, gene = 1e9;
    for (const a of autres) {
      if (a === v || !a.piste) continue; const e = Piste.ecart(a.piste.s, s), l = a.piste.d - (v.piste ? v.piste.d : 0);
      if (e > 0 && e < 8 + Math.max(0, vit - (a.vitesse || 0)) * 1.4 && Math.abs(l) < 2.6) { evite += (l > 0 ? -1 : 1) * (2.7 - Math.abs(l)) * 1.6; if (Math.abs(l) < 1.7) gene = Math.min(gene, (a.vitesse || 0) + e * 0.6); }
      else if (Math.abs(e) < 5 && Math.abs(l) < 2.6) evite += (l > 0 ? -1 : 1) * 0.8;
    }
    this.ecart += (evite - this.ecart) * Math.min(1, dt * 3);
    const i = Math.round((s + vue) / Piste.pas), ligne = Piste.ligne[Piste.m(i)] + this.voie + this.ecart + Math.sin(temps * 0.35 + this.phase) * 0.35;
    const c = Piste.point(s + vue, borner(ligne, -4.7, 4.7)), an = angleCourt(Math.atan2(c.x - v.x, c.z - v.z) - v.cap);
    // Niveau de l'adversaire, avec un léger ajustement pour garder la course serrée.
    const forme = this.niveau * borner(1 - avance / 2600, 0.93, 1.05);
    let but = 1e9; for (let k = 0; k <= 5; k++) but = Math.min(but, Piste.vitesse[Piste.m(Math.round((s + vit * 0.09 * k) / Piste.pas))]); but = Math.min(but * forme, gene);
    // Un peu trop large, ou côte à côte avec quelqu'un : on lève le pied au lieu de sortir de la route.
    const large = v.piste ? Math.abs(v.piste.d) : 0; if (large > 5.2) but *= .93; if (Math.abs(this.ecart) > .8) but *= .97; if (large > 8) but = Math.min(but, 19);
    const e = but - vit, droit = Math.abs(an) < 0.06 && e > 6;
    this.turboOn = droit && (this.turboOn || v.reserve > 0.75 + 0.2 * Math.sin(this.phase)) && v.reserve > 0.03;
    this.bloque = vit < 2.5 ? this.bloque + dt : 0;
    if (this.bloque > 2.6) { this.bloque = 0; v.placer(s + 4, this.voie * 2); }
    this.perdu = suivi && suivi.manque ? (this.perdu || 0) + dt : 0; if (this.perdu > 1.2) { this.perdu = 0; v.placer(suivi.retour(v), this.voie * 2); suivi.avant = null; } // point de passage manqué : il y retourne
    return { gaz: e > 0 ? borner(e * 0.6, 0.15, 1) * (0.86 + 0.14 * this.niveau) : 0, frein: e < -1.2 ? borner(-e * 0.22, 0, 1) : 0, direction: borner(an * (1.9 + vit * 0.055), -1, 1), main: false, turbo: this.turboOn };
  }
}
