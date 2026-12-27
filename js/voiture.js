// Physique de la voiture : uniquement des calculs, aucun affichage.
// Modèle « bicyclette » : les deux roues avant sont remplacées par une seule,
// et la voiture tourne d'autant plus vite qu'elle roule vite et braque fort.
class Voiture {
  constructor() { this.recommencer(); }

  recommencer() {
    this.x = 0; this.z = 0;
    this.cap = 0;       // direction de la voiture ; 0 = vers les z positifs
    this.vitesse = 0;   // négative en marche arrière
    this.braquage = 0;  // positif = vers la gauche
  }

  avancerDe(dt, { avancer, reculer, gauche, droite, frein }) {
    const r = REGLAGES.voiture;

    if (frein) this.vitesse = Voiture.vers(this.vitesse, 0, r.freinAMain * dt);
    else if (avancer && !reculer) {
      this.vitesse = Voiture.vers(this.vitesse, r.vitesseMax, (this.vitesse < 0 ? r.freinage : r.acceleration) * dt);
    } else if (reculer && !avancer) {
      this.vitesse = Voiture.vers(this.vitesse, -r.vitesseMaxArriere, (this.vitesse > 0 ? r.freinage : r.acceleration) * dt);
    } else this.vitesse = Voiture.vers(this.vitesse, 0, r.ralentissement * dt);

    // À grande vitesse, les roues tournent moins : la voiture reste contrôlable.
    const attenuation = 1 / (1 + (this.vitesse / 14) ** 2);
    const cible = ((gauche ? 1 : 0) - (droite ? 1 : 0)) * r.braquageMax * attenuation;
    this.braquage += (cible - this.braquage) * Math.min(1, r.braquageVitesse * dt);

    this.cap += this.vitesse / r.empattement * Math.tan(this.braquage) * dt;
    this.x += Math.sin(this.cap) * this.vitesse * dt;
    this.z += Math.cos(this.cap) * this.vitesse * dt;
  }

  // Rapproche une valeur de sa cible, sans la dépasser.
  static vers(valeur, cible, pas) {
    return valeur < cible ? Math.min(cible, valeur + pas) : Math.max(cible, valeur - pas);
  }
}
