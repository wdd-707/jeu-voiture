// Physique d'une voiture : uniquement des calculs, aucun affichage.
// Conduite de type « arcade réaliste » : adhérence limitée, dérapages, transferts de masse, sauts.
class Voiture {
  constructor(modele = 0) {
    this.modele = modele; this.fiche = ModeleVoiture.MODELES[modele] || ModeleVoiture.MODELES[0];
    this.placer(0, 0);
  }

  placer(s, d) { // pose la voiture sur la route, à la distance s du départ
    const p = Piste.point(s, d);
    Object.assign(this, { x: p.x, z: p.z, y: p.y, cap: p.cap, vx: 0, vy: 0, vz: 0, rotation: 0, braquage: 0, tangage: 0, roulis: 0, inclinaison: 0, plongee: 0,
      vitesse: 0, lateral: 0, auSol: true, frein: false, turbo: false, derapage: 0, indice: p.i, surface: "asphalte", choc: 0, humide: 0 });
    this.reserve ??= 1; this.turboBloque = false; this.solAvant = p.y;
  }

  // c : { gaz 0..1, frein 0..1, direction -1..1 (positif = gauche), main, turbo }
  avancerDe(dt, c) {
    const r = REGLAGES.conduite, F = this.fiche, piste = Piste.situer(this.x, this.z, this.indice);
    this.indice = piste.i; this.piste = piste;
    const des = Terrain.desert(this.x, this.z), hors = piste.distance > 20 || Math.abs(piste.d) > Terrain.BORD + 0.4;
    this.surface = !hors ? "asphalte" : des > 0.5 ? "sable" : "herbe"; this.humide = hors ? 0 : 1 - des;
    const mu = r.adherence * F.adherence * (hors ? (des > 0.5 ? 0.56 : 0.60) : 1 - 0.07 * this.humide);

    let sx = Math.sin(this.cap), cx = Math.cos(this.cap), vl = this.vx * sx + this.vz * cx, vt = -this.vx * cx + this.vz * sx;
    const avant = vl;

    // Turbo : une réserve qui se vide quand on l'utilise et se recharge ensuite (un peu plus vite en dérapant).
    if (this.reserve <= 0.005) this.turboBloque = true; if (this.reserve > 0.16 || !c.turbo) this.turboBloque = false;
    this.turbo = !!c.turbo && !this.turboBloque && this.reserve > 0 && vl > 2 && this.auSol;
    this.reserve = borner(this.reserve + dt * (this.turbo ? -1 / r.turboDuree : (1 + Math.min(1.5, this.derapage * 0.25)) / r.turboRecharge), 0, 1);

    if (this.auSol) {
      const vmax = r.vitesseMax * F.vitesse + (this.turbo ? r.turboVitesse : 0), k = Math.max(0, vl) / vmax;
      let a = 0;
      if (c.gaz > 0) a += (vl < -0.5 ? r.freinage : r.acceleration * F.acceleration * Math.max(0, 1 - k * k * k) * Math.min(1, 1.25 - 0.45 * k)) * c.gaz * (hors ? 0.8 : 1);
      if (this.turbo) a += r.turboAcceleration * Math.max(0, 1 - k * k);
      if (c.frein > 0) a -= vl > 0.6 ? r.freinage * (mu / r.adherence) * c.frein : vl > -r.marcheArriere ? 7 * c.frein : 0;
      const oppose = 0.35 + (hors ? 1.6 + Math.abs(vl) * (des > 0.5 ? 0.125 : 0.095) : 0) + (k > 1 ? (k - 1) * 40 : 0) + (c.gaz || c.frein ? 0 : 1.6) + (c.main ? 11 * mu / 1.5 : 0);
      a -= Math.sin(this.tangage) * r.gravite * 0.7;
      vl += a * dt; const o = oppose * dt; vl = Math.abs(vl) <= o && !c.gaz && !c.frein ? 0 : vl - Math.sign(vl) * Math.min(Math.abs(vl), o);

      const attenue = 1 / (1 + Math.pow(Math.abs(vl) / 21, 1.55));
      const cible = c.direction * r.braquageMax * attenue; this.braquage += (cible - this.braquage) * Math.min(1, dt * (Math.abs(cible) < Math.abs(this.braquage) ? 11 : 6.5));
      const prise = mu * r.gravite; let w = vl / r.empattement * Math.tan(this.braquage);
      const lim = prise * (c.main ? 1.55 : 1.06) / Math.max(4, Math.abs(vl)); w = borner(w, -lim, lim);
      this.rotation += (w - this.rotation) * Math.min(1, dt * (c.main ? 5 : 8));
      this.cap += this.rotation * dt;
      // La vitesse garde sa direction : ce sont les pneus qui la ramènent dans l'axe, dans la limite de l'adhérence.
      const ox = sx, oz = cx; this.vx = ox * vl - oz * vt; this.vz = oz * vl + ox * vt;
      sx = Math.sin(this.cap); cx = Math.cos(this.cap); vl = this.vx * sx + this.vz * cx; vt = -this.vx * cx + this.vz * sx;
      const glisse = Math.abs(vt) > 2.2 ? 0.86 : 1; vt -= Math.sign(vt) * Math.min(Math.abs(vt), prise * (c.main ? 0.42 : 1.12) * glisse * dt);
      this.vx = sx * vl - cx * vt; this.vz = cx * vl + sx * vt;
    } else { this.cap += this.rotation * dt; this.rotation *= 1 - 0.4 * dt; }

    this.x += this.vx * dt; this.z += this.vz * dt; this.vitesse = vl; this.lateral = vt;
    this.derapage = this.auSol ? Math.max(Math.abs(vt) - 0.8, c.main && Math.abs(vl) > 5 ? 2.5 : 0, c.frein > 0.8 && vl > 14 ? 0.8 : 0) : 0;
    this.frein = c.frein > 0 && avant > -0.5 || c.main;

    // Limite de la carte
    const L = REGLAGES.monde.demi - 14; for (const [p, v] of [["x", "vx"], ["z", "vz"]]) if (Math.abs(this[p]) > L) { this[p] = Math.sign(this[p]) * L; this[v] *= -0.3; }

    // Hauteur : on mesure le sol sous les quatre roues.
    const h = (a, b) => Terrain.sol(this.x + sx * a - cx * b, this.z + cx * a + sx * b, this.indice);
    const vg = h(1.3, -.8), vd = h(1.3, .8), rg = h(-1.24, -.8), rd = h(-1.24, .8), sol = (vg + vd + rg + rd) / 4;
    const pente = borner((sol - this.solAvant) / dt, -30, 30); this.solAvant = sol;
    this.vy -= r.gravite * 1.5 * dt; this.y += this.vy * dt;
    const enAir = !this.auSol;
    if (this.y <= sol + 0.004) { if (enAir && this.vy < pente - 3) { this.choc = Math.max(this.choc, borner((pente - this.vy) / 14, 0, 1)); this.plongeeVitesse = 0.6; } this.y = sol; this.vy = Math.max(this.vy, borner(pente, -12, 9)); }
    this.auSol = this.y - sol < 0.16;
    const t = Math.min(1, dt * (this.auSol ? 14 : 1.2));
    this.tangage += (Math.atan2((vg + vd - rg - rd) / 2, 2.54) - this.tangage) * t; this.roulis += (Math.atan2((vg + rg - vd - rd) / 2, 1.6) - this.roulis) * t;
    // La caisse penche dans les virages et plonge au freinage.
    const acc = (vl - avant) / dt; this.plongee += (borner(-acc * 0.0021, -0.035, 0.05) - this.plongee) * Math.min(1, dt * 7);
    this.inclinaison += (borner(this.rotation * vl * 0.0030, -0.055, 0.055) - this.inclinaison) * Math.min(1, dt * 6);
    this.choc *= Math.exp(-dt * 6);
    this.obstacles();
  }

  cercles() { const s = Math.sin(this.cap), c = Math.cos(this.cap); return [[this.x + s * 1.15, this.z + c * 1.15], [this.x - s * 1.15, this.z - c * 1.15]]; }

  pousser(nx, nz, enfonce, rebond, levier) { // recule d'un obstacle et corrige la vitesse
    this.x += nx * enfonce; this.z += nz * enfonce; const v = this.vx * nx + this.vz * nz; if (v >= 0) return;
    this.vx -= nx * v * (1 + rebond); this.vz -= nz * v * (1 + rebond); this.vx *= 0.93; this.vz *= 0.93;
    this.choc = Math.max(this.choc, borner(-v / 16, 0, 1)); this.rotation += borner(levier * v * 0.06, -1.6, 1.6);
  }
  obstacles() {
    const cs = this.cercles();
    Vegetation.obstacles(this.x, this.z, o => { cs.forEach(([x, z], i) => {
      const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), R = 0.92 + o.r; if (d >= R || d < 1e-3) return;
      const nx = dx / d, nz = dz / d, cote = nx * Math.cos(this.cap) - nz * Math.sin(this.cap); this.pousser(nx, nz, R - d, 0.25, cote * (i ? 1 : -1));
    }); });
  }
  static heurter(a, b, bMobile) { // choc entre deux voitures ; bMobile = false pour une voiture pilotée ailleurs
    if (Math.abs(a.x - b.x) > 6 || Math.abs(a.z - b.z) > 6 || Math.abs(a.y - b.y) > 1.6) return;
    const A = a.cercles(), B = b.cercles ? b.cercles() : Voiture.prototype.cercles.call(b);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const dx = A[i][0] - B[j][0], dz = A[i][1] - B[j][1], d = Math.hypot(dx, dz); if (d >= 1.84 || d < 1e-3) continue;
      const nx = dx / d, nz = dz / d, e = 1.84 - d, v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz, p = bMobile ? 0.5 : 1;
      a.x += nx * e * p; a.z += nz * e * p; if (bMobile) { b.x -= nx * e * p; b.z -= nz * e * p; }
      if (v < 0) { const q = -v * 0.62; a.vx += nx * q; a.vz += nz * q; a.choc = Math.max(a.choc, borner(-v / 16, 0, 1)); if (bMobile) { b.vx -= nx * q; b.vz -= nz * q; b.choc = Math.max(b.choc, borner(-v / 16, 0, 1)); } }
    }
  }
}

// Suivi de la course : la carte est ouverte, donc on vérifie le passage aux points de contrôle.
class Suivi {
  constructor() { this.tour = 0; this.prochain = 0; this.avant = null; this.temps = []; this.depart = 0; this.fini = null; }
  static get pas() { return Piste.longueur / REGLAGES.piste.controles; }
  mettreAJour(v, chrono, tours) {
    const p = v.piste; if (!p) return; const n = REGLAGES.piste.controles, e = Piste.ecart(p.s, this.prochain * Suivi.pas);
    if (this.avant !== null && this.avant < 0 && e >= 0 && e < 40 && p.distance < 26) {
      if (this.prochain === 0) { if (this.tour > 0) this.temps.push(chrono - this.depart); this.depart = chrono; this.tour++; if (tours && this.tour > tours && this.fini === null) this.fini = chrono; }
      this.prochain = (this.prochain + 1) % n; this.avant = Piste.ecart(p.s, this.prochain * Suivi.pas); this.manque = false;
    } else { this.avant = e; this.manque = e > 15 && e < Piste.longueur / 3; }
  }
  progression(v) { // distance totale parcourue dans l'ordre, pour le classement
    const n = REGLAGES.piste.controles, d = (this.prochain - 1 + n) % n;
    return (this.tour - 1) * Piste.longueur + d * Suivi.pas + (v.piste ? borner(Piste.ecart(v.piste.s, d * Suivi.pas), -60, Suivi.pas) : 0);
  }
  retour(v) { // où remettre la voiture : au plus près, sans dépasser le prochain point de contrôle
    const s = v.piste ? v.piste.s : 0, c = this.prochain * Suivi.pas; return Piste.ecart(s, c) > -8 || Piste.ecart(s, c) < -Suivi.pas - 40 ? c - 25 : s;
  }
}
