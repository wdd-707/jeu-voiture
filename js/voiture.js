// Physique d'une voiture : uniquement des calculs, aucun affichage.
// Conduite de type « arcade réaliste » : adhérence limitée, dérapages, transferts de masse, sauts.
class Voiture {
  constructor(modele = 0) {
    this.modele = modele; this.fiche = ModeleVoiture.MODELES[modele] || ModeleVoiture.MODELES[0];
    this.placer(0, 0);
  }

  // Où est la voiture : sur le parcours de course (piste) et sur la route la plus proche (route) ?
  situer() { const p = this.piste = Piste.situer(this.x, this.z, this.indice); this.indice = p.i; this.route = Routes.situer(this.x, this.z); return p; }
  placer(s, d, trace = Piste) { // pose la voiture sur le parcours (ou sur une route donnée), à la distance s du départ
    const p = trace.point(s, d);
    Object.assign(this, { x: p.x, z: p.z, y: p.y, cap: p.cap, vx: 0, vy: 0, vz: 0, rotation: 0, braquage: 0, tangage: 0, roulis: 0, inclinaison: 0, plongee: 0,
      vitesse: 0, lateral: 0, auSol: true, frein: false, turbo: false, derapage: 0, penteX: 0, penteZ: 0, indice: trace === Piste ? p.i : -1, surface: "asphalte", choc: 0, humide: 0, etourdi: 0, effort: 0, vPlongee: 0, vInclinaison: 0, impacts: [] });
    this.situer(); this.reserve ??= 1; this.turboBloque = false; this.solAvant = p.y;
  }

  // c : { gaz 0..1, frein 0..1, direction -1..1 (positif = gauche), main, turbo }
  avancerDe(dt, c) {
    // Juste après un gros choc, le moteur et les pneus répondent mal pendant un court instant.
    this.etourdi = Math.max(0, this.etourdi - dt); const sonne = Math.min(1, this.etourdi); if (sonne > 0) c = { ...c, gaz: c.gaz * (1 - 0.85 * sonne), direction: c.direction * (1 - 0.6 * sonne), turbo: false };
    const r = REGLAGES.conduite, F = this.fiche; this.situer(); const route = this.route; // piste : position sur le parcours de course ; route : position sur la route la plus proche
    const nord = this.z < -760, des = Terrain.desert(this.x, this.z), nei = nord ? Terrain.neige(this.x, this.z) : 0, vil = nord && Terrain.ville(this.x, this.z) > .5, glace = nord && this.z > -1010 && this.y < Terrain.GLACE + .5;
    const hors = !(vil && (route.bord < route.r.LT + .1 || Ville.dalle(this.x, this.z) !== null)) && !Terrain.surPont(route.r, route.s) && (route.distance > 20 || route.bord > 1.3);
    this.surface = glace ? "glace" : hors && nei > .5 ? "neige" : !hors ? "asphalte" : des > 0.5 ? "sable" : "herbe"; this.humide = hors ? 0 : (1 - des) * (1 - nei) * (vil ? .3 : 1); this.enneige = nei;
    // La neige et le verglas réduisent l'adhérence ; ailleurs, elle est exactement celle d'origine.
    const plaque = nei > .3 && !hors ? Terrain.verglas(this.x, this.z) : 0;
    const mu = r.adherence * F.adherence * (glace ? r.adherenceGlace : (hors ? (des > 0.5 ? 0.56 : 0.60) : 1 - 0.07 * this.humide) * (1 - r.perteNeige * nei * (hors ? .5 : 1)) * (1 - r.perteVerglas * plaque)); this.plaque = glace ? 1 : plaque;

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
      const oppose = 0.35 + (hors && !glace ? 1.6 + Math.abs(vl) * (des > 0.5 ? 0.125 : 0.095) : 0) + (k > 1 ? (k - 1) * 40 : 0) + (c.gaz || c.frein ? 0 : 1.6 * (1 - .85 * lisse(.12, .30, Math.hypot(this.penteX, this.penteZ)))) + (c.main ? 11 * mu / 1.5 : 0);
      // En pente, les pneus portent moins et ne peuvent pas pousser plus fort que leur adhérence : une côte trop raide ne se monte pas.
      const raide = lisse(0.10, 0.32, Math.hypot(this.penteX, this.penteZ)); if (raide > 0) { const max = mu * r.gravite / Math.sqrt(1 + this.penteX ** 2 + this.penteZ ** 2); a = melange(a, borner(a, -max, max * Math.max(0.35, 1 - 0.55 * k)), raide); }
      vl += a * dt; const o = oppose * dt; vl = Math.abs(vl) <= o && !c.gaz && !c.frein ? 0 : vl - Math.sign(vl) * Math.min(Math.abs(vl), o);

      const attenue = 1 / (1 + Math.pow(Math.abs(vl) / 21, 1.55));
      const cible = c.direction * r.braquageMax * attenue; this.braquage += (cible - this.braquage) * Math.min(1, dt * (Math.abs(cible) < Math.abs(this.braquage) ? 11 : 6.5));
      const prise = mu * r.gravite; let w = vl / r.empattement * Math.tan(this.braquage);
      const lim = prise * (c.main ? 1.55 : 1.06) / Math.max(4, Math.abs(vl)); w = borner(w, -lim, lim);
      this.rotation += (w - this.rotation) * Math.min(1, dt * (c.main ? 5 : 8) * (1 - 0.82 * sonne));
      this.cap += this.rotation * dt;
      // La vitesse garde sa direction : ce sont les pneus qui la ramènent dans l'axe, dans la limite de l'adhérence.
      const ox = sx, oz = cx; this.vx = ox * vl - oz * vt; this.vz = oz * vl + ox * vt;
      sx = Math.sin(this.cap); cx = Math.cos(this.cap); vl = this.vx * sx + this.vz * cx; vt = -this.vx * cx + this.vz * sx;
      const glisse = Math.abs(vt) > 2.2 ? 0.86 : 1; vt -= Math.sign(vt) * Math.min(Math.abs(vt), prise * (c.main ? 0.42 : Math.abs(vl) > 16 ? 1.04 : 1.12) * glisse * (1 - 0.5 * sonne) * dt);
      this.effort = Math.abs(this.rotation * vl) / prise;
      this.vx = sx * vl - cx * vt; this.vz = cx * vl + sx * vt;
    } else { this.cap += this.rotation * dt; this.rotation *= 1 - 0.4 * dt; }

    this.x += this.vx * dt; this.z += this.vz * dt; this.vitesse = vl; this.lateral = vt;
    this.derapage = this.auSol ? Math.max(Math.abs(vt) - 0.8, c.main && Math.abs(vl) > 5 ? 2.5 : 0, c.frein > 0.8 && vl > 14 ? 0.8 : 0) : 0;
    this.frein = c.frein > 0 && avant > -0.5 || c.main;

    // Limite de la carte
    const L = REGLAGES.monde.demi - 14; for (const [p, v, a, b] of [["x", "vx", -L, L], ["z", "vz", Terrain.Z0 + 14, L]]) if (this[p] < a || this[p] > b) { this[p] = borner(this[p], a, b); this[v] *= -0.3; }

    // Hauteur : on mesure le sol sous les quatre roues.
    const h = (a, b) => Terrain.sol(this.x + sx * a - cx * b, this.z + cx * a + sx * b, this.y);
    const vg = h(1.3, -.8), vd = h(1.3, .8), rg = h(-1.24, -.8), rd = h(-1.24, .8), sol = (vg + vd + rg + rd) / 4;
    // Pente du sol sous la voiture, dans les deux directions, un peu lissée par la suspension.
    const av = (vg + vd - rg - rd) / 2 / 2.54, co = (vd + rd - vg - rg) / 2 / 1.6, li = Math.min(1, dt * 16); let px = av * sx - co * cx, pz = av * cx + co * sx; const rp = Math.hypot(px, pz); if (rp > 2.4) { px *= 2.4 / rp; pz *= 2.4 / rp; }
    this.penteX += (px - this.penteX) * li; this.penteZ += (pz - this.penteZ) * li;
    const G = r.gravite * 1.5 * dt; this.vy -= G; this.y += this.vy * dt; this.solAvant = sol;
    const enAir = !this.auSol;
    if (this.y <= sol + 0.004) {
      // Contact : le sol annule seulement la vitesse qui s'y enfonce. La gravité ralentit donc en montée, accélère en descente et tire vers le bas en dévers.
      const gx = this.penteX, gz = this.penteZ, m = 1 + gx * gx + gz * gz, e = (this.vy - gx * this.vx - gz * this.vz) / m;
      if (e < 0) { if (enAir && e < -3) { this.choc = Math.max(this.choc, borner(-e / 14, 0, 1)); this.plongeeVitesse = 0.6; } const h = Math.min(0, e + G / 3 / m); this.vx += gx * h; this.vz += gz * h; this.vy -= e; }
      this.y = sol; this.vy = Math.min(this.vy, gx * this.vx + gz * this.vz + 0.5);
    }
    this.auSol = this.y - sol < 0.16;
    const t = Math.min(1, dt * (this.auSol ? 14 : 1.2));
    this.tangage += (Math.atan2((vg + vd - rg - rd) / 2, 2.54) - this.tangage) * t; this.roulis += (Math.atan2((vg + rg - vd - rd) / 2, 1.6) - this.roulis) * t;
    // La caisse penche dans les virages et plonge au freinage.
    // Elle est montée sur des ressorts amortis : après un choc, elle oscille puis se calme.
    const acc = borner((vl - avant) / dt, -30, 30), bP = borner(-acc * 0.0021, -0.035, 0.05), bI = borner(this.rotation * vl * 0.0042, -0.078, 0.078);
    this.vPlongee += ((bP - this.plongee) * 95 - this.vPlongee * 11) * dt; this.plongee = borner(this.plongee + this.vPlongee * dt, -0.16, 0.20);
    this.vInclinaison += ((bI - this.inclinaison) * 80 - this.vInclinaison * 9.5) * dt; this.inclinaison = borner(this.inclinaison + this.vInclinaison * dt, -0.2, 0.2);
    this.choc *= Math.exp(-dt * 6);
    this.obstacles();
  }

  // ---------- Chocs ----------
  // La voiture est un rectangle rigide de 1400 kg. Un choc est une impulsion appliquée au point de contact :
  // elle change la vitesse ET la rotation, selon l'endroit touché. Presque toute l'énergie est absorbée
  // par la tôle qui se plie : la voiture s'arrête, elle ne rebondit pas.
  static get L() { return 2.10; } static get l() { return 0.92; }
  static rebond(v) { return 0.02 + 0.10 * Math.exp(-v / 3); } // part de vitesse rendue : 12 % à très faible allure, 2 % à grande vitesse

  // n : direction qui éloigne la voiture de l'obstacle ; (px, pz) : point touché ; autre : seconde voiture ; masse : obstacle mobile (kg)
  impulsion(px, pz, nx, nz, autre, masse = Infinity, frottement = 0.45) {
    const K = 1.95, a = this, b = autre, bouge = b && b.placer, rx = px - a.x, rz = pz - a.z, ra = rz * nx - rx * nz;
    let vx = a.vx + a.rotation * rz, vz = a.vz - a.rotation * rx, inv = 1 + ra * ra / K, qx = 0, qz = 0, rb = 0;
    if (b) { qx = px - b.x; qz = pz - b.z; rb = qz * nx - qx * nz; vx -= b.vx + (b.rotation || 0) * qz; vz -= b.vz - (b.rotation || 0) * qx; inv += 1 + rb * rb / K; } else if (masse < 1e6) inv += 1400 / masse;
    const vn = vx * nx + vz * nz; if (vn >= 0) return 0;
    const j = -(1 + Voiture.rebond(-vn)) * vn / inv, tx = -nz, tz = nx, vt = vx * tx + vz * tz, rt = rz * tx - rx * tz, jt = borner(-vt / (inv - ra * ra / K + rt * rt / K), -frottement * j, frottement * j);
    const appliquer = (v, s, X, Z) => { const ix = (nx * j + tx * jt) * s, iz = (nz * j + tz * jt) * s; v.vx += ix; v.vz += iz; v.rotation = borner(v.rotation + (Z * ix - X * iz) / K, -4.5, 4.5);
      const f = borner(j / 14, 0, 1), av = ix * Math.sin(v.cap) + iz * Math.cos(v.cap), co = ix * Math.cos(v.cap) - iz * Math.sin(v.cap);
      v.vPlongee += borner(-av * 0.17, -2.6, 2.6); v.vInclinaison += borner(co * 0.16, -2.2, 2.2); v.choc = Math.max(v.choc, f); if (j > 3.5) v.etourdi = Math.max(v.etourdi, borner(j / 13, 0, 1.25)); };
    appliquer(a, 1, rx, rz); if (bouge) appliquer(b, -1, qx, qz);
    return j;
  }
  obstacles() {
    const s = Math.sin(this.cap), c = Math.cos(this.cap);
    Vegetation.obstacles(this.x, this.z, o => {
      if (o.boite) { this.heurterBoite(o); return; } if (o.y !== undefined && this.y < o.y - 6) return;
      if (o.tombe) return; const dx = o.x - this.x, dz = o.z - this.z, av = dx * s + dz * c, co = dx * c - dz * s; // position de l'obstacle vue de la voiture (co : vers la gauche)
      const pa = borner(av, -Voiture.L, Voiture.L), pc = borner(co, -Voiture.l, Voiture.l); let ea = pa - av, ec = pc - co, d = Math.hypot(ea, ec); if (d >= o.r) return;
      let prof = o.r - d; if (d < 1e-4) { const xa = Voiture.L - Math.abs(av), xc = Voiture.l - Math.abs(co); if (xa < xc) { ea = -Math.sign(av) || 1; ec = 0; prof = xa + o.r; } else { ea = 0; ec = -Math.sign(co) || 1; prof = xc + o.r; } d = 1; }
      ea /= d; ec /= d; const nx = ea * s + ec * c, nz = ea * c - ec * s, px = this.x + pa * s + pc * c, pz = this.z + pa * c - pc * s, avant = Math.hypot(this.vx, this.vz);
      const j = this.impulsion(px, pz, nx, nz, null, o.masse), cede = o.masse && (j > 0.6 || (o.masse < 100 && avant > 1.2)); if (!cede) { this.x += nx * prof; this.z += nz * prof; }
      if (j > 0.8 || cede) { this.impacts.push({ x: px, z: pz, nx, nz, force: j, objet: o }); if (cede) Vegetation.renverser(o, -nx, -nz, avant); else if (o.h > 0) Vegetation.secouer(o, -nx, -nz, j); }
    });
  }
  // Mur, bâtiment ou voiture garée : rectangle fixe. Pour un mur continu, on repousse toujours perpendiculairement :
  // la voiture glisse le long au lieu d'accrocher les raccords.
  heurterBoite(o) {
    if (o.y !== undefined && Math.abs(this.y - o.y) > 3.5) return; const dx = this.x - o.x, dz = this.z - o.z, R = Voiture.L + .3; if (dx * dx + dz * dz > (Math.hypot(o.L, o.l) + R) ** 2) return;
    const sa = Math.sin(this.cap), ca = Math.cos(this.cap), sb = Math.sin(o.cap), cb = Math.cos(o.cap), c = Math.abs(sa * sb + ca * cb), s = Math.abs(ca * sb - sa * cb); let prof = 1e9, nx = 0, nz = 0;
    for (const [x, z, e, mien] of [[sb, cb, o.L + Voiture.L * c + Voiture.l * s, 1], [cb, -sb, o.l + Voiture.L * s + Voiture.l * c, 2], [sa, ca, Voiture.L + o.L * c + o.l * s, 0], [ca, -sa, Voiture.l + o.L * s + o.l * c, 0]]) { const d = dx * x + dz * z, p = e - Math.abs(d); if (p <= 0) return; if (o.mur ? mien === 2 : p < prof) { prof = p; const k = d < 0 ? -1 : 1; nx = x * k; nz = z * k; } }
    const co = Voiture.coins(this).map(p => ({ p, d: p[0] * nx + p[1] * nz })).sort((a, b) => a.d - b.d), plat = co[1].d - co[0].d < .06, px = plat ? (co[0].p[0] + co[1].p[0]) / 2 : co[0].p[0], pz = plat ? (co[0].p[1] + co[1].p[1]) / 2 : co[0].p[1];
    const j = this.impulsion(px, pz, nx, nz, null, Infinity, o.mur ? .18 : .4); this.x += nx * prof; this.z += nz * prof; if (j > .8) this.impacts.push({ x: px, z: pz, nx, nz, force: j, objet: o });
  }
  static coins(v) { const s = Math.sin(v.cap), c = Math.cos(v.cap); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [v.x + s * Voiture.L * a + c * Voiture.l * b, v.z + c * Voiture.L * a - s * Voiture.l * b]); }
  static heurter(a, b) { // choc entre deux voitures : échange de quantité de mouvement
    const dx = a.x - b.x, dz = a.z - b.z; if (dx * dx + dz * dz > 22 || Math.abs(a.y - b.y) > 1.5) return;
    const A = Voiture.coins(a), B = Voiture.coins(b); let prof = 1e9, nx = 0, nz = 0;
    for (const v of [a, b]) for (const [x, z] of [[Math.sin(v.cap), Math.cos(v.cap)], [Math.cos(v.cap), -Math.sin(v.cap)]]) { // recherche de l'axe où elles se chevauchent le moins
      const pa = A.map(p => p[0] * x + p[1] * z), pb = B.map(p => p[0] * x + p[1] * z), e = Math.min(Math.max(...pa) - Math.min(...pb), Math.max(...pb) - Math.min(...pa)); if (e <= 0) return;
      if (e < prof) { prof = e; const k = dx * x + dz * z < 0 ? -1 : 1; nx = x * k; nz = z * k; }
    }
    const dans = (p, v) => { const X = p[0] - v.x, Z = p[1] - v.z, s = Math.sin(v.cap), c = Math.cos(v.cap); return Math.abs(X * s + Z * c) <= Voiture.L + .02 && Math.abs(X * c - Z * s) <= Voiture.l + .02; };
    const t = [...A.filter(p => dans(p, b)), ...B.filter(p => dans(p, a))], px = t.length ? t.reduce((s, p) => s + p[0], 0) / t.length : (a.x + b.x) / 2, pz = t.length ? t.reduce((s, p) => s + p[1], 0) / t.length : (a.z + b.z) / 2;
    const m = b.placer ? .5 : .75; a.x += nx * prof * m; a.z += nz * prof * m; if (b.placer) { b.x -= nx * prof * .5; b.z -= nz * prof * .5; }
    const j = a.impulsion(px, pz, nx, nz, b, Infinity, 0.3); if (j > 0.8) a.impacts.push({ x: px, z: pz, nx, nz, force: j, voiture: true });
  }
}

// Suivi de la course : la carte est ouverte, donc on vérifie le passage aux points de contrôle.
class Suivi {
  constructor() { this.tour = 0; this.prochain = 0; this.avant = null; this.temps = []; this.depart = 0; this.fini = null; }
  static get pas() { return Piste.longueur / Suivi.n; }
  static get n() { return Math.max(REGLAGES.piste.controles, Math.round(Piste.longueur / 218)); } // un point de contrôle tous les 218 m
  mettreAJour(v, chrono, tours) {
    const p = v.piste; if (!p) return; const n = Suivi.n, e = Piste.ecart(p.s, this.prochain * Suivi.pas);
    if (this.avant !== null && this.avant < 0 && e >= 0 && e < 40 && p.distance < 40) {
      if (this.prochain === 0) { if (this.tour > 0) this.temps.push(chrono - this.depart); this.depart = chrono; this.tour++; if (tours && this.tour > tours && this.fini === null) this.fini = chrono; }
      this.prochain = (this.prochain + 1) % n; this.avant = Piste.ecart(p.s, this.prochain * Suivi.pas); this.manque = false;
    } else { this.avant = e; this.manque = e > 15 && e < Piste.longueur / 3; }
  }
  progression(v) { // distance totale parcourue dans l'ordre, pour le classement
    const n = Suivi.n, d = (this.prochain - 1 + n) % n;
    return (this.tour - 1) * Piste.longueur + d * Suivi.pas + (v.piste ? borner(Piste.ecart(v.piste.s, d * Suivi.pas), -60, Suivi.pas) : 0);
  }
  retour(v) { // où remettre la voiture : au plus près, sans dépasser le prochain point de contrôle
    const s = v.piste ? v.piste.s : 0, c = this.prochain * Suivi.pas; return Piste.ecart(s, c) > -8 || Piste.ecart(s, c) < -Suivi.pas - 40 ? c - 25 : s;
  }
}
