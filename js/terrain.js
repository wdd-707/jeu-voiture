// Le relief, le sol (forêt, désert, roche, neige) et la route.
const Terrain = (() => {
  const { demi, nord, maille, graine } = REGLAGES.monde;
  // Le monde est un rectangle : la carte d'origine au sud, l'extension au nord (z négatif).
  const X0 = -demi, Z0 = -demi - nord, LX = 2 * demi, LZ = 2 * demi + nord, GX = LX / maille + 1, GZ = LZ / maille + 1;
  const W = REGLAGES.piste.demiLargeur, BORD = W + 0.9, TALUS = W + 3;
  const grille = new Float32Array(GX * GZ), proche = new Float32Array(GX * GZ).fill(1e9), cirque = new Float32Array(GX * GZ).fill(1e9); // cirque : distance au circuit d'origine seul

  // ---------- Régions ----------
  const VILLE = { x: 440, z: -1125, rx: 318, rz: 330 }, GLACE = -33; // la ville occupe un rectangle très arrondi ; altitude de la rivière gelée
  // Places et parkings : le terrain y est parfaitement plat. { x, z, r }
  // 0 = forêt, 1 = désert
  function desert(x, z) { return lisse(-70, 90, x * 0.75 + z * 0.55 + Bruit.fbm(x / 170, z / 170, 3, graine + 40) * 190 - 40); }
  const loinVille = (x, z) => (Math.cbrt(Math.abs((x - VILLE.x) / VILLE.rx) ** 3 + Math.abs((z - VILLE.z) / VILLE.rz) ** 3) - 1) * 320; // distance au bord de la ville, négative à l'intérieur
  // Sol de la ville : pente douce vers la montagne, petites ondulations.
  const PLATS = [];
  const ondule = (x, z) => 15.5 + 15 * lisse(-880, -1440, z) + 5 * Bruit.fbm(x / 230, z / 230, 2, graine + 71);
  function solVille(x, z) { let h = ondule(x, z); for (const p of PLATS) { const d = Math.max(Math.abs(x - p.x), Math.abs(z - p.z)); if (d < p.r + 45) h = melange(p.h ??= ondule(p.x, p.z), h, lisse(p.r, p.r + 45, d)); } return h; }
  function neige(x, z) { if (z > -760) return 0; const b = Bruit.fbm(x / 90, z / 90, 3, graine + 90); return lisse(-800, -930, z + b * 90) * lisse(45, 175, loinVille(x, z) + b * 70); }
  function ville(x, z) { return z > -760 ? 0 : 1 - lisse(-6, 38, loinVille(x, z)); }
  // Le temps qu'il fait : pluie en forêt, neige dans le nord, éclaircie sur la ville et la route qui y mène.
  function climat(x, z) {
    const n = z > -700 ? 0 : lisse(-790, -985, z) * lisse(50, 230, loinVille(x, z)), t = borner((z + 1300) / 900, 0, 1), beau = (1 - lisse(60, 250, Math.min(loinVille(x, z), Math.hypot(x - 440 - 25 * t, z - (-1300 + 900 * t)) - 170))) * lisse(-470, -620, z);
    return { pluie: (1 - lisse(.30, .72, desert(x, z))) * (1 - n) * (1 - beau), neige: n };
  }

  const VOLCAN = { x: 900, z: 2900, r: 2300, h: 1350 };
  function ancien(x, z) { // relief d'origine
    const d = desert(x, z), r = Math.hypot(x, z);
    let h = Bruit.fbm(x / 330, z / 330, 5, graine) * 40;
    const dune = 1 - Math.abs(Bruit.valeur(x / 85 + z / 260, z / 120, graine + 20));
    h = melange(h + Bruit.fbm(x / 60, z / 60, 3, graine + 5) * 5, h * 0.45 + dune * dune * 9 - 4, d);
    const bord = Math.max(Math.abs(x), Math.abs(z), r * 0.93);
    if (bord > 610) { // les montagnes ferment la carte
      const m = lisse(610, 1250, bord), crete = 1 - Math.abs(Bruit.fbm(x / 420, z / 420, 5, graine + 60) * 1.7);
      const vers = lisse(.72, .97, (x * VOLCAN.x + z * VOLCAN.z) / (r * Math.hypot(VOLCAN.x, VOLCAN.z))); // relief plus bas devant le volcan
      h += m * (1 - .78 * vers) * (60 + 260 * crete * crete * (0.45 + 0.55 * (Bruit.valeur(x / 900, z / 900, graine + 70) * 0.5 + 0.5)));
    }
    const v = Math.hypot(x - VOLCAN.x, z - VOLCAN.z) / VOLCAN.r;
    if (v < 1.3) {
      const c = Math.max(0, 1.3 - v) / 1.3, a = Math.atan2(x - VOLCAN.x, z - VOLCAN.z);
      const ravins = Bruit.valeur(Math.cos(a) * 9, Math.sin(a) * 9, 5) * 45 * Math.sin(Math.min(1, v) * Math.PI);
      h += VOLCAN.h * Math.pow(c, 2.1) * (v < 0.07 ? 0.985 + v * 0.2 : 1) + ravins;
    }
    return h;
  }
  const PIC = { x: -40, z: -1530, r: 385, h: 250 };
  function extension(x, z) { // relief du nord : collines, gorge, mont enneigé, chaîne alpine
    const d = desert(x, z), dv = loinVille(x, z), n = lisse(-820, -980, z) * lisse(45, 200, dv);
    let h = 8 + Bruit.fbm(x / 330, z / 330, 5, graine) * 34 + Bruit.fbm(x / 60, z / 60, 3, graine + 5) * 5;
    h += lisse(-1000, -1750, z) * lisse(420, 60, x) * 34 + lisse(-1500, -1950, z) * 16;
    h += n * (1 - Math.abs(Bruit.valeur(x / 34 + z / 90, z / 26, graine + 33))) ** 2 * .8; // congères
    // Le pic au centre du circuit des neiges : arêtes et couloirs
    const px = x - PIC.x, pz = z - PIC.z, tx = Bruit.fbm(x / 130, z / 130, 3, graine + 81), tz = Bruit.fbm(x / 130, z / 130, 3, graine + 82), v = Math.hypot(px / 1.1, pz) / PIC.r + tx * .22;
    if (v < 1) { const k = 1 - v, ar = 1 - Math.abs(Bruit.fbm(x / 150 + tx * .35, z / 150 + tz * .35, 4, graine + 83) * 2.1), pied = lisse(0, .35, k); h += PIC.h * Math.pow(k, 1.55) * (.55 + .55 * ar * ar) * pied + PIC.h * .10 * k + 16 * pied * Bruit.fbm(x / 42, z / 42, 4, graine + 85); }
    const bord = Math.max(Math.abs(x), -z - 1536);
    if (bord > 610) { const loin = lisse(-640, -900, z), m = lisse(610, melange(1250, 1500, loin), bord), n0 = melange(Bruit.fbm(x / 420, z / 420, 5, graine + 60), Bruit.fbm(x / 520, z / 520, 4, graine + 60) * .92, loin), crete = 1 - Math.abs(n0 * 1.7), alpin = lisse(-900, -1900, z); h += m * (60 + (260 + 300 * alpin) * crete * crete * (0.45 + 0.55 * (Bruit.valeur(x / 900, z / 900, graine + 70) * 0.5 + 0.5))); }
    if (dv < 130) h = melange(solVille(x, z), h, lisse(4, 130, dv)); // la ville
    const pont = 1 - lisse(40, 190, Math.hypot(x + 440, Math.max(0, Math.abs(z + 825) - 150))); h = melange(h, 15, pont); // les deux rives sont à la même hauteur au droit du pont
    // La gorge : rivière gelée entre deux falaises
    const ouvert = 1 - lisse(0, 150, x + (z + 826) ** 2 / 90 + Bruit.fbm(z / 40, x / 40, 2, 12) * 40), zc = -826 + 26 * Math.sin(x / 150 + 2.9), e = Math.abs(z - zc) + Bruit.fbm(x / 38, z / 38, 4, graine + 95) * 30;
    if (ouvert > 0 && e < 140) { const c = 1 - lisse(58, 112, e); h = melange(h, melange(h, GLACE - 5 + Bruit.fbm(x / 25, z / 25, 3, graine + 96) * 5, c), ouvert); }
    return e < 170 && x < 200 ? Math.max(h, GLACE) : h;
  }
  const naturel = (x, z) => z > -545 ? ancien(x, z) : z < -700 ? extension(x, z) : melange(ancien(x, z), extension(x, z), lisse(-545, -700, z));

  // ---------- Pont ----------
  const PONT = { r: null, s0: 0, s1: 0, demi: 9.3 }; // début et fin le long de la route du Nord, demi-largeur du tablier
  const surPont = (r, s, marge = 0) => r === PONT.r && s > PONT.s0 - marge && s < PONT.s1 + marge;

  function construire() {
    const [Rc, Rn] = Routes.liste; PONT.r = Rn; PONT.s0 = Rn.t.situer(-438, -704, -1).s; PONT.s1 = Rn.t.situer(-438, -950, -1).s;
    const G = 2 * demi / maille + 1, dz = nord / maille; // carte d'origine, calculée exactement comme avant
    // 1. Hauteur des routes. Chaque route rejoint en douceur la hauteur de celles qui sont prioritaires.
    Routes.circuit.poserSurRelief(ancien);
    for (const r of Routes.liste) { if (r === Rc) continue; const t = r.t; t.poserSurRelief(naturel); if (r.rue) for (let i = 0; i < t.N; i++) t.y[i] = naturel(t.x[i], t.z[i]);
      if (r === Rn) for (let i = 0; i < t.N; i++) { const s = i * t.pas, a = PONT.s0 - 8, b = PONT.s1 + 8, k = (s - a) / (b - a), ya = 15, dehors = Math.max(a - s, s - b); const yp = ya + (k > 0 && k < 1 ? 2.2 * Math.sin(k * Math.PI) ** 2 : 0); t.y[i] = melange(yp, t.y[i], lisse(0, 110, dehors)); }
      const y = Float32Array.from(t.y);
      if (!r.rue) for (let p = 0; p < 4; p++) { const c = Float32Array.from(y); for (let i = 0; i < t.N; i++) { let q = 0; for (let k = -12; k <= 12; k++) q += c[t.m(i + k)]; const s = i * t.pas; y[i] = r === Rn ? melange(c[i], q / 25, lisse(8, 90, Math.max(PONT.s0 - s, s - PONT.s1))) : q / 25; } }
      t.y.set(y); for (let i = 0; i < t.N; i++) { let q = null; for (const o of Routes.liste) if (o.rang < r.rang) { const p = o.t.situer(t.x[i], t.z[i], -1); if (!q || p.distance - o.W < q.distance - q.W) { q = p; q.W = o.W; } } if (q) y[i] = melange(q.y, t.y[i], lisse(r.rue ? q.W : 17, r.rue ? q.W + 20 : 95, q.distance)); }
      t.y.set(y); }
    // 2. Le relief d'origine, puis l'extension.
    const plusProche = (r, R, dist, idx) => { const t = r.t; for (let i = 0; i < t.N; i++) { const cx = Math.round((t.x[i] - X0) / maille), cz = Math.round((t.z[i] - Z0) / maille); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const gx = cx + a, gz = cz + b; if (gx < 0 || gz < 0 || gx >= GX || gz >= GZ) continue; const d = Math.hypot(gx * maille + X0 - t.x[i], gz * maille + Z0 - t.z[i]), k = gz * GX + gx; if (d < dist[k]) { dist[k] = d; idx[k] = i; } } } };
    const ic = new Int32Array(GX * GZ).fill(-1); plusProche(Rc, 18, cirque, ic);
    for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
      const x = gx * maille + X0, z = gz * maille + Z0, k = gz * GX + gx, poser = h => { if (ic[k] < 0) return h; const p = Routes.circuit.situer(x, z, ic[k]); cirque[k] = p.distance; return melange(p.y - 0.3, h, lisse(11, 64, p.distance)); };
      if (gz >= dz) { const h = poser(ancien(x, z)); ancienne[(gz - dz) * G + gx] = h; grille[k] = z > -545 ? h : poser(naturel(x, z)); } else grille[k] = poser(naturel(x, z));
      proche[k] = cirque[k];
    }
    // 3. Les nouvelles routes creusent ou comblent le terrain, sans toucher au ruban du circuit.
    const di = new Float32Array(GX * GZ), ii = new Int32Array(GX * GZ);
    for (const r of [...Routes.liste].reverse()) { if (r === Rc) continue; di.fill(1e9); ii.fill(-1); plusProche(r, r.rue ? 6 : 18, di, ii);
      for (let k = 0; k < di.length; k++) { if (ii[k] < 0) continue; const x = (k % GX) * maille + X0, z = Math.floor(k / GX) * maille + Z0, p = Routes.local(r, ii[k], x, z); proche[k] = Math.min(proche[k], p.distance);
        const pont = surPont(r, p.s, -3), vi = ville(x, z), a = melange(11, r.W + r.LT + .4, vi), b = melange(melange(64, 30, lisse(60, 10, Math.max(PONT.s0 - p.s, p.s - PONT.s1) + (r === Rn ? 0 : 1e4))), r.W + r.LT + 11, vi); if (pont) continue; if (vi > 0 && r.rang > 1) p.y = Routes.surface(r, ii[k], x, z, p.y);
        const f = 1 - lisse(a, b, p.distance), garde = lisse(8, 14, cirque[k]); grille[k] = melange(grille[k], p.y - .3 + .1 * vi + (r.LT > 2 ? .32 : .26) * vi * lisse(r.LT - 1.5, r.LT - .2, p.bord), f * garde); } }
    // Là où deux rues se touchent, le terrain reste sous les deux.
    for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) { const x = gx * maille + X0, z = gz * maille + Z0; if (z > -780 || loinVille(x, z) > 60) continue; const k = gz * GX + gx; Routes.voisines(x, z, (r, i) => { const p = Routes.local(r, i, x, z); if (p.bord < r.LT) grille[k] = Math.min(grille[k], Routes.surface(r, i, x, z, p.y) - .2 + (r.LT > 2 ? .32 : .26) * lisse(r.LT - 1.5, r.LT - .2, p.bord)); }); }
    // 4. Sous le pont, le terrain ne dépasse jamais du tablier.
    for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) { const x = gx * maille + X0, z = gz * maille + Z0; if (Math.abs(x + 438) > 24 || z > -690 || z < -965) continue; const p = Routes.nord.situer(x, z, -1); if (surPont(Rn, p.s, -2) && Math.abs(p.d) < 16) { const k = gz * GX + gx; grille[k] = Math.min(grille[k], p.y - 2.2 - 3.5 * lisse(0, 14, Math.min(p.s - PONT.s0, PONT.s1 - p.s))); } }
    Piste.preparer((x, z) => 1 - .34 * neige(x, z));
  }
  const ancienne = new Float32Array((2 * demi / maille + 1) ** 2); // relief d'avant l'extension : il sert à replanter exactement la même forêt

  function lireGrille(g, x0, z0, nx, nz, x, z) {
    const fx = borner((x - x0) / maille, 0, nx - 1.001), fz = borner((z - z0) / maille, 0, nz - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
    return u + v < 1 ? g[k] + (g[k + 1] - g[k]) * u + (g[k + nx] - g[k]) * v
      : g[k + nx + 1] + (g[k + nx] - g[k + nx + 1]) * (1 - u) + (g[k + 1] - g[k + nx + 1]) * (1 - v);
  }
  // Met le terrain à niveau sous un bâtiment (rectangle orienté), avec un talus autour. Les rues et leurs trottoirs ne bougent pas.
  const fige = new Float32Array(GX * GZ).fill(99); // distance au bâtiment qui a fixé ce point
  function aplanir(o, y, bord = 1.6, talus = 7) {
    const s = Math.sin(o.cap), c = Math.cos(o.cap), R = Math.hypot(o.L, o.l) + bord + talus;
    for (let gz = Math.floor((o.z - R - Z0) / maille); gz <= (o.z + R - Z0) / maille; gz++) for (let gx = Math.floor((o.x - R - X0) / maille); gx <= (o.x + R - X0) / maille; gx++) {
      if (gx < 0 || gz < 0 || gx >= GX || gz >= GZ) continue; const k = gz * GX + gx, x = gx * maille + X0, z = gz * maille + Z0, dx = x - o.x, dz = z - o.z, e = Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - o.L), Math.max(0, Math.abs(dx * c - dz * s) - o.l)), q = Routes.situer(x, z), rue = q.bord - q.r.LT; if (rue < -.2) continue;
      const sous = e <= bord + 1.3; if (sous ? fige[k] < e : fige[k] < 90) continue; grille[k] = melange(y, grille[k], sous ? 0 : lisse(bord + 1.3, bord + talus, e)); if (sous) fige[k] = e;
    }
  }
  // Au bord des trottoirs, le terrain part du niveau du trottoir puis s'en écarte peu à peu : ni butte sur les dalles, ni vide derrière.
  function border() {
    for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) { const x = gx * maille + X0, z = gz * maille + Z0; if (z > -780 || loinVille(x, z) > 20) continue; const k = gz * GX + gx, l = [];
      Routes.voisines(x, z, (r, i) => { const p = Routes.local(r, i, x, z), d = p.bord - r.LT; if (d < 6 && p.distance < 40) l.push([d, Routes.surface(r, i, x, z, p.y), r.LT, p.bord]); });
      for (const [d, y] of l) if (d >= -.2) { const e = Math.max(0, d); grille[k] = borner(grille[k], y - .02 - .10 * e, y + .07 + .13 * e); }
      for (const [d, y, LT, b] of l) if (d < 0) grille[k] = Math.min(grille[k], y - .2 + (LT > 2 ? .32 : .26) * lisse(LT - 1.5, LT - .2, b)); }
  }
  const relief = (x, z) => lireGrille(grille, X0, Z0, GX, GZ, x, z); // hauteur du terrain, sans la route
  const reliefAncien = (x, z) => lireGrille(ancienne, -demi, -demi, 2 * demi / maille + 1, 2 * demi / maille + 1, x, z);

  // Congère au bord des routes enneigées : hauteur à l'écart « e » du bord de l'asphalte.
  const profilCongere = e => e < .35 ? 0 : e < 1.5 ? lisse(.35, 1.5, e) : 1 - lisse(1.7, 3.6, e);
  const RALENTIS = []; // dos d'âne de la ville : { r, s }
  // Hauteur sous une roue, route comprise. « y » (facultatif) : altitude actuelle, pour distinguer dessus et dessous du pont.
  function sol(x, z, y) {
    const p = Routes.situer(x, z), r = p.r, d = Math.abs(p.d), bord = r.W + .9, talus = r.W + 3;
    if (surPont(r, p.s)) return d >= PONT.demi || (y !== undefined && y < p.y - 4) ? relief(x, z) : p.y + (d > r.W + .45 ? .16 : 0); // au-dessous du tablier, ou à côté : le vrai terrain
    if (y !== undefined && surPont(r, p.s, 14) && y < p.y - 5) return relief(x, z);
    if (z < -790 && z > -1460 && x > 120) { const h = Ville.dalle(x, z); if (h !== null) return h; }
    if (p.distance > r.W + 7.5 || p.bord >= Math.max(3, r.LT + .5)) return relief(x, z);
    if (z < -780) { const vi = ville(x, z);
      if (vi > .5) { let h = 0; if (p.bord <= 0) { for (const q of RALENTIS) if (q.r === r) h = Math.max(h, .085 * (1 - lisse(.5, 1.7, Math.abs(p.s - q.s)))); return p.y + h; } return p.bord < r.LT ? p.y + .15 * lisse(0, .22, p.bord) : melange(p.y + .15, relief(x, z), lisse(r.LT, r.LT + .5, p.bord)); }
      if (p.bord > .35) { const n = neige(x, z); if (n > .05) return melange(d <= bord ? p.y : melange(p.y, relief(x, z), borner((d - bord) / 2.1, 0, 1)), p.y, 0) + n * .16 * profilCongere(p.bord); } }
    return p.bord <= .9 ? p.y : melange(p.y, relief(x, z), (p.bord - .9) / 2.1);
  }

  // Y a-t-il une flaque sous cette roue ? (0 à 1) Même formule que dans le dessin de la route.
  let taches = null; const lireTaches = p => { taches = p; };
  function flaque(x, z, d) {
    if (!taches || Math.abs(d) > 6.2) return 0; const u = v => ((v % 1) + 1) % 1, i = Math.floor(u(x / 40 + .4) * 512), j = Math.floor(u(z / 40 + .4) * 512), plaq = taches[(j * 512 + i) * 4 + 1] / 255;
    return lisse(.545, .60, plaq * .72 + .07 + Math.exp(-(((Math.abs(d) - 1.9) / .7) ** 2)) * .05 + lisse(4, 6.4, Math.abs(d)) * .05) * (1 - desert(x, z)) * (z < -760 ? 1 - Math.max(neige(x, z), ville(x, z)) : 1);
  }
  // Plaque de verglas sous cette roue ? (0 à 1) Même formule que dans le dessin de la route.
  function verglas(x, z) {
    if (!taches || z > -760) return 0; const n = neige(x, z); if (n < .3) return 0; const u = v => ((v % 1) + 1) % 1, i = Math.floor(u(x / 61 + .7) * 512), j = Math.floor(u(z / 61 + .7) * 512);
    return lisse(.555, .61, taches[(j * 512 + i) * 4 + 1] / 255) * lisse(.3, .7, n);
  }

  // ---------- Affichage ----------
  const uniformes = { masque: { value: null }, masque2: { value: null } };
  const UV = p => `((${p} - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / vec2(${LX.toFixed(1)}, ${LZ.toFixed(1)}))`; // place d'un point du monde dans les masques
  const COUL_NEIGE = "mix(vec3(0.46, 0.52, 0.62), vec3(0.84, 0.88, 0.94), ne.a)"; // creux bleutés, crêtes claires

  function materiauSol(tex, details) {
    const m = new THREE.MeshLambertMaterial();
    if (details) m.defines = { ...m.defines, DETAILS: 1 };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniformes, { taches: { value: tex.taches } });
      for (const [n, t] of [["Herbe", tex.herbe], ["Foret", tex.foret], ["Sable", tex.sable], ["Roche", tex.roche], ["Neige", tex.neige]]) { s.uniforms["c" + n] = { value: t.c }; if (details) s.uniforms["n" + n] = { value: t.n }; }
      s.fragmentShader = s.fragmentShader.replace("void main() {", `
        uniform sampler2D masque, masque2, taches, cHerbe, cForet, cSable, cRoche, cNeige;
        #ifdef DETAILS
          uniform sampler2D nHerbe, nForet, nSable, nRoche, nNeige;
        #endif
        void main() {`)
      .replace("#include <map_fragment>", `
        vec3 N0 = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix));
        vec2 P = vMonde.xz; float loin = length(vMonde - cameraPosition);
        vec2 pm = ${UV("P")}; vec4 mq = texture2D(masque, pm);
        float dehors = step(0.5, max(abs(pm.x - 0.5), abs(pm.y - 0.5)));
        // Près de la ville, le sol du dehors prolonge celui du bord, puis change peu à peu.
        if (P.y < -760.0 && P.x > 0.0) dehors = smoothstep(0.0, 210.0, P.x - 768.0 + (texture2D(taches, P / 310.0).g - 0.5) * 160.0 * smoothstep(0.0, 60.0, P.x - 768.0));
        mq = mix(mq, vec4(smoothstep(-70.0, 90.0, P.x * 0.75 + P.y * 0.55 - 40.0), 1.0, 0.6, 1.0), dehors);
        float bio = P.y < -640.0 ? mix(texture2D(masque2, pm).r, smoothstep(-950.0, -1300.0, P.y + max(P.x - 768.0, 0.0) * 0.4), dehors) : 0.0;
        vec2 uh = P / 5.0, uf = P / 4.3, us = P / 6.5, ur = vec2(P.x * 0.75 + P.y * 0.66, vMonde.y * 1.15 + (P.x - P.y) * 0.22) / 11.0;
        vec2 dx = dFdx(P), dy = dFdy(P), rx = dFdx(ur), ry = dFdy(ur);
        vec4 gt = texture2D(taches, P / 78.0); float g1 = gt.r, g2 = gt.g, e2 = texture2D(taches, vMonde.xz / 700.0 + vMonde.y / 900.0).r;
        float pente0 = 1.0 - N0.y, base = mq.r + (g1 - 0.45) * 0.5;
        // Neige : calculée d'abord. Là où elle couvre tout, les autres matières ne sont même pas lues.
        float nei = 0.0, glace = 0.0, gravier0 = smoothstep(0.0, 0.30, mq.a + (g2 - 0.5) * 0.12); vec4 ne = vec4(0.5);
        if (bio > 0.01) { if (loin < 900.0) { ne = texture2D(cNeige, P / 6.1); if (loin < 260.0) ne.a = mix(ne.a, texture2D(cNeige, P / 31.0 + 0.3).a, 0.45); }
          nei = smoothstep(0.30, 0.62, bio + (g1 - 0.45) * 0.55 + (ne.a - 0.5) * 0.25 - gravier0 * mq.b * 0.10) * (1.0 - smoothstep(0.24, 0.42, pente0 - (g2 - 0.45) * 0.42)); }
        // On ne lit que les matières réellement visibles à cet endroit.
        bool net = loin < mix(mix(6000.0, 430.0, fogNear), 700.0, fogColor.r) && nei < 0.985, vert = base < 0.83 && net, ocre = base > 0.17 && net, roc = pente0 > 0.09 && net;
        vec4 a = vec4(0.30, 0.34, 0.17, 0.4), b = vec4(0.32, 0.28, 0.20, 0.4), c = vec4(0.66, 0.54, 0.41, 0.4), e = vec4(0.45, 0.42, 0.38, 0.4);
        if (vert) { a = textureGrad(cHerbe, uh, dx / 5.0, dy / 5.0); b = textureGrad(cForet, uf, dx / 4.3, dy / 4.3); }
        if (ocre) c = textureGrad(cSable, us, dx / 6.5, dy / 6.5);
        if (roc) { e = textureGrad(cRoche, ur, rx, ry); e.rgb = mix(e.rgb, textureGrad(cRoche, ur / 7.3, rx / 7.3, ry / 7.3).rgb, 0.45); }
        a.rgb *= 0.72 + g1 * 0.65; b.rgb *= 0.75 + g2 * 0.6; c.rgb *= 0.80 + g1 * 0.42;
        float pente = 1.0 - N0.y;
        float pF = clamp(mq.b * 1.25 + (b.a - a.a) * 0.9 + (g2 - 0.45) * 1.2 - 0.12, 0.0, 1.0); pF = smoothstep(0.35, 0.65, pF);
        float pS = smoothstep(0.38, 0.62, mq.r + (c.a - a.a) * 0.30 + (g1 - 0.45) * 0.5);
        float pR = smoothstep(0.42, 0.60, pente * 2.1 + (e.a - 0.45) * 0.35 + (g1 - 0.45) * 0.3);
        float gravier = (1.0 - smoothstep(0.0, 0.30, mq.a + (g2 - 0.5) * 0.12)) * (1.0 - pS);
        vec4 t = mix(mix(a, b, max(pF, gravier)), c, pS); t = mix(t, e, pR);
        t.rgb = t.rgb * t.rgb; t.rgb = mix(t.rgb, t.rgb * vec3(1.35, 1.22, 1.05) + 0.012, gravier * 0.7);
        float neige = smoothstep(430.0, 640.0, vMonde.y + (e2 - 0.5) * 260.0 - pente * 190.0);
        t.rgb = mix(t.rgb, vec3(0.80, 0.84, 0.90), neige);
        // Pays enneigé : la neige tient sur le plat, glisse des parois et s'éclaircit sous les arbres.
        if (bio > 0.01) {
          vec3 cn = ${COUL_NEIGE}; cn *= 0.90 + 0.16 * g2; t.rgb = mix(t.rgb * mix(1.0, 0.72, bio), cn, nei);
        }
        if (P.y < -640.0 && P.y > -1010.0 && vMonde.y < ${(GLACE + 1).toFixed(1)}) { // rivière gelée : glace sombre, fissures blanches, neige soufflée
          glace = 1.0 - smoothstep(${(GLACE + .12).toFixed(2)}, ${(GLACE + .45).toFixed(2)}, vMonde.y + (g1 - 0.5) * 0.5); vec4 k1 = texture2D(cRoche, P / 21.0), k2 = texture2D(cRoche, P / 7.7 + 0.3);
          float fente = max(1.0 - smoothstep(0.10, 0.34, k1.a), (1.0 - smoothstep(0.08, 0.26, k2.a)) * 0.6), poudre = smoothstep(0.42, 0.60, texture2D(taches, P / vec2(64.0, 27.0)).r + (ne.a - 0.5) * 0.25);
          vec3 gl = mix(vec3(0.045, 0.105, 0.135), vec3(0.13, 0.24, 0.28), g2); gl = mix(gl, vec3(0.52, 0.62, 0.68), fente * 0.8); t.rgb = mix(t.rgb, mix(gl, ${COUL_NEIGE}, poudre), glace); nei = mix(nei, poudre, glace); glace *= 1.0 - poudre;
        }
        diffuseColor.rgb = t.rgb;
        float ombreLoin = mix(1.0, mq.g, smoothstep(45.0, 75.0, loin));`)
      .replace("#include <normal_fragment_maps>", `
        float creux = 1.0;
        #ifdef DETAILS
        if (loin < 170.0) {
          vec4 q = vec4(0.5, 0.5, 1.0, 1.0);
          if (vert) q = max(pF, gravier) < 0.5 ? textureGrad(nHerbe, uh, dx / 5.0, dy / 5.0) : textureGrad(nForet, uf, dx / 4.3, dy / 4.3);
          if (ocre) q = mix(q, textureGrad(nSable, us, dx / 6.5, dy / 6.5), pS);
          if (roc) q = mix(q, textureGrad(nRoche, ur, rx, ry), pR);
          if (nei > 0.02) { vec4 q1 = texture2D(nNeige, P / 6.1), q2 = texture2D(nNeige, P / 31.0 + 0.3); q1.xy = q1.xy * 0.55 + q2.xy * 0.75 - 0.15; q = mix(q, q1, nei); }
          q = mix(q, vec4(0.5, 0.5, 1.0, 1.0), glace * 0.9);
          float force = 1.0 - smoothstep(90.0, 170.0, loin);
          normal = normalize(normal + (viewMatrix * vec4((q.x * 2.0 - 1.0) * force, 0.0, (q.y * 2.0 - 1.0) * force, 0.0)).xyz * 1.1);
          creux = mix(1.0, q.w, force);
        }
        #endif`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= ombreLoin;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * ambiance(N0) * creux * mix(0.55, 1.0, mq.g);
        if (nei > 0.02 && loin < 45.0) { // paillettes : quelques cristaux brillent selon l'angle de vue
          vec2 cz = floor(P * 34.0); float hz = fract(sin(dot(cz, vec2(127.1, 311.7))) * 43758.5); reflectedLight.directDiffuse += vec3(0.9, 0.95, 1.0) * nei * step(0.985, hz) * pow(0.5 + 0.5 * sin(hz * 900.0 + dot(vMonde - cameraPosition, vec3(1.7, 2.3, 1.1))), 18.0) * smoothstep(45.0, 8.0, loin) * 0.8; }`)
      .replace("#include <opaque_fragment>", `
        if (glace > 0.01) { vec3 vu = normalize(cameraPosition - vMonde), rf = reflect(-vu, normalize(vec3(N0.x, 1.0, N0.z) + vec3(g1 - 0.45, 0.0, g2 - 0.45) * 0.10)); float fr = 0.04 + 0.96 * pow(1.0 - clamp(vu.y, 0.0, 1.0), 4.0);
          vec3 im = mix(vec3(0.20, 0.22, 0.25), cielBase(rf), smoothstep(0.06, 0.30, rf.y + (g2 - 0.45) * 0.2)); outgoingLight = mix(outgoingLight, im, fr * glace * 0.9); }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => "sol" + (details ? 1 : 0);
    return m;
  }

  const dedans = (x, z, marge = 0) => x > X0 + marge && x < demi - marge && z > Z0 + marge && z < demi - marge;
  let carres = [];
  function maillageTerrain(materiau) {
    const pos = new Float32Array(GX * GZ * 3), nor = new Float32Array(GX * GZ * 3), H = (a, b) => grille[borner(b, 0, GZ - 1) * GX + borner(a, 0, GX - 1)];
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
      const k = j * GX + i, nx = H(i - 1, j) - H(i + 1, j), nz = H(i, j - 1) - H(i, j + 1), l = Math.hypot(nx, 2 * maille, nz), o = k * 3;
      pos[o] = i * maille + X0; pos[o + 1] = grille[k]; pos[o + 2] = j * maille + Z0; nor[o] = nx / l; nor[o + 1] = 2 * maille / l; nor[o + 2] = nz / l;
    }
    const P = new THREE.BufferAttribute(pos, 3), Nn = new THREE.BufferAttribute(nor, 3), groupe = new THREE.Group(), T = 32, v = new THREE.Vector3();
    for (let cz = 0; cz < GZ - 1; cz += T) for (let cx = 0; cx < GX - 1; cx += T) { // par carrés de 128 m, pour ne dessiner que le visible
      const boite = new THREE.Box3(); for (let j = cz; j <= cz + T; j++) for (let i = cx; i <= cx + T; i++) { const k = (j * GX + i) * 3; boite.expandByPoint(v.set(pos[k], pos[k + 1], pos[k + 2])); }
      boite.expandByScalar(maille); const sphere = boite.getBoundingSphere(new THREE.Sphere());
      // Trois finesses : les carrés lointains ont 4 puis 16 fois moins de triangles.
      const geos = [1, 2, 4].map(e => { const ind = new Uint32Array((T / e) ** 2 * 6); let n = 0; for (let j = cz; j < cz + T; j += e) for (let i = cx; i < cx + T; i += e) { const k = j * GX + i, b = k + e * GX; ind[n++] = k; ind[n++] = b; ind[n++] = k + e; ind[n++] = k + e; ind[n++] = b; ind[n++] = b + e; }
        const g = new THREE.BufferGeometry(); g.setAttribute("position", P); g.setAttribute("normal", Nn); g.setIndex(new THREE.BufferAttribute(ind, 1)); g.boundingBox = boite; g.boundingSphere = sphere; return g; });
      const mesh = new THREE.Mesh(geos[0], materiau); mesh.receiveShadow = true; groupe.add(mesh); const kb = (cx >> 6) + "," + (cz >> 6); if (!blocs.has(kb)) blocs.set(kb, []); carres.push({ bloc: kb, mesh, geos, x: (cx + T / 2) * maille + X0, z: (cz + T / 2) * maille + Z0 });
    }
    // Très loin, quatre carrés sont dessinés d'un coup.
    for (const c of carres) blocs.get(c.bloc).push(c);
    for (const [k, l] of blocs) { const g = new THREE.BufferGeometry(); g.setAttribute("position", P); g.setAttribute("normal", Nn); const ix = l.flatMap(c => Array.from(c.geos[2].index.array)); g.setIndex(ix); g.boundingBox = l.reduce((b, c) => b.union(c.geos[2].boundingBox), new THREE.Box3()); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); const mesh = new THREE.Mesh(g, materiau); mesh.receiveShadow = true; mesh.visible = false; groupe.add(mesh); blocs.set(k, { l, mesh }); }
    // Montagnes lointaines, avec des mailles plus grandes.
    const L = 5600, M = 56, n = Math.round(2 * L / M), av = 28, nz = n + av, p2 = [], i2 = [], n0x = n;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= n; i++) { const x = i * M - L, z = (j - av) * M - L; p2.push(x, naturel(x, z) - (dedans(x, z, -M) ? 9 : 0), z); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < n; i++) {
      const x = i * M - L, z = (j - av) * M - L; if (dedans(x + M / 2, z + M / 2, 1.6 * M)) continue;
      const k = j * (n + 1) + i; if (z > -700 || Math.max(Math.abs(x + M / 2) - 768, -z - M / 2 - 2304) > 1500) { i2.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); continue; }
      // Autour de l'extension, les crêtes sont proches : chaque maille est redécoupée en neuf.
      const D = 3, b = p2.length / 3; for (let v = 0; v <= D; v++) for (let u = 0; u <= D; u++) { const X = x + u * M / D, Z = z + v * M / D; p2.push(X, naturel(X, Z) - (dedans(X, Z, -20) ? 5 : 0), Z); } for (let v = 0; v < D; v++) for (let u = 0; u < D; u++) { const q = b + v * (D + 1) + u; i2.push(q, q + D + 1, q + 1, q + 1, q + D + 1, q + D + 2); }
    }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute("position", new THREE.Float32BufferAttribute(p2, 3)); g2.setIndex(i2); g2.computeVertexNormals();
    { const n = g2.attributes.normal, N0 = new THREE.Vector3(), nb = (nz + 1) * (n0x + 1); for (let i = nb; i < n.count; i++) { const x = p2[i * 3], z = p2[i * 3 + 2]; N0.set(naturel(x - 9, z) - naturel(x + 9, z), 18, naturel(x, z - 9) - naturel(x, z + 9)).normalize(); n.setXYZ(i, N0.x, N0.y, N0.z); } }
    groupe.add(new THREE.Mesh(g2, materiau));
    return groupe;
  }
  let vuX = 1e9, vuZ = 0, finesse = 1; const rubans = [], blocs = new Map(); function alleger(f) { if (f !== finesse) { finesse = f; vuX = 1e9; } }
  function suivre(camera) { // choisit la finesse de chaque carré selon la distance
    const { x, z } = camera.position; if (Math.hypot(x - vuX, z - vuZ) < 24) return; vuX = x; vuZ = z;
    const a = 400 * finesse, b = 820 * finesse; for (const c of carres) { c.d = Math.hypot(c.x - x, c.z - z); const g = c.geos[c.d < a ? 0 : c.d < b ? 1 : 2]; if (c.mesh.geometry !== g) c.mesh.geometry = g; }
    for (const { l, mesh } of blocs.values()) { mesh.visible = l.every(c => c.d > b); for (const c of l) c.mesh.visible = !mesh.visible; }
    for (const r of rubans) r.mesh.visible = Math.hypot(r.x - x, r.z - z) < 1300 * finesse;
  }

  // Relief très simplifié, visible uniquement dans le reflet de l'eau : sans lui, l'eau montrait le ciel à la place des collines.
  function maillageReflet() {
    const g = [], c = [], ind = [], ajout = (x, y, z, n) => { const d = desert(x, z), l = Math.max(0, n.dot(SOLEIL)) * 2.6, nei = lisse(430, 640, y), a = [melange(.105, .43, d), melange(.115, .29, d), melange(.040, .16, d)].map(v => melange(v, .8, Math.max(nei, neige(x, z) * (n.y > .8 ? 1 : .3)))); g.push(x, y, z); c.push(a[0] * (l + .5), a[1] * (l * .80 + .52), a[2] * (l * .58 + .56)); };
    const grillage = (n, nz, pas, orig, oz, h, saute) => { const b = g.length / 3, N = new THREE.Vector3(); for (let j = 0; j <= nz; j++) for (let i = 0; i <= n; i++) { const x = orig + i * pas, z = oz + j * pas; N.set(h(x - pas / 2, z) - h(x + pas / 2, z), pas, h(x, z - pas / 2) - h(x, z + pas / 2)).normalize(); ajout(x, h(x, z) - (distanceRoute(x, z) < 26 && !saute ? 1.6 : .3), z, N); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < n; i++) { if (saute && dedans(orig + (i + .5) * pas, oz + (j + .5) * pas, pas)) continue; const k = b + j * (n + 1) + i; ind.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } };
    grillage(96, 192, 16, X0, Z0, relief, false); grillage(56, 64, 200, -5600, -7200, naturel, true);
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(g, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); geo.setIndex(ind);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })); m.layers.set(1); m.frustumCulled = false; m.onBeforeRender = () => m.material.color.setScalar(1 - .70 * METEO.value - .38 * HIVER.value.r); return m;
  }

  // Matériau de la route : asphalte, lignes, traces de pneus, zones mouillées et reflets.
  function materiauRoute(tex, details, reflet) {
    const m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    m.defines = { ...m.defines, ...(details && { DETAILS: 1 }), ...(reflet.actif && { REFLET: 1 }) };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniformes, { cAsp: { value: tex.asphalte.c }, nAsp: { value: tex.asphalte.n }, cSab: { value: tex.sable.c }, cFor: { value: tex.foret.c }, cNeige: { value: tex.neige.c }, nNeige: { value: tex.neige.n }, taches: { value: tex.taches } }, reflet.uniformes);
      s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec4 route, route2, route3; varying vec4 vR, vR2, vR3; void main() { vR = route; vR2 = route2; vR3 = route3;");
      s.fragmentShader = s.fragmentShader.replace("void main() {", `
        varying vec4 vR; // écart latéral, distance, courbure, désert
        varying vec4 vR2; // distance au bord de la route qui croise, idem pour une route prioritaire, demi-largeur, neige
        varying vec4 vR3; // ville, distance au passage piéton, distance à la ligne de départ, pont
        uniform sampler2D masque, cAsp, nAsp, cSab, cFor, cNeige, nNeige, taches;
        #ifdef REFLET
          uniform sampler2D imageReflet; uniform mat4 matReflet; uniform vec3 centreReflet;
        #endif
        float bande(float x, float l){ float w = fwidth(x) + 0.004; return 1.0 - smoothstep(l - w, l + w, abs(x)); }
        void main() {`)
      .replace("#include <map_fragment>", `
        vec3 N1 = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix));
        if (vR2.y < 0.0) discard; // croisement : la route prioritaire garde son revêtement
        float d = vR.x, ad = abs(d), q = vR.y, sec = vR.w, nb = vR2.w, vil = vR3.x, ae = ad + 6.5 - vR2.z; vec2 P = vMonde.xz;
        float loin = length(vMonde - cameraPosition);
        vec4 mq = texture2D(masque, ${UV("P")});
        vec4 t = texture2D(cAsp, P / 2.6); float usure = texture2D(taches, P / 72.0).r, plaq = texture2D(taches, P / 40.0 + 0.4).g;
        vec3 col = mix(vec3(0.030), t.rgb * t.rgb, 0.72);
        col *= 0.75 + usure * 0.65;
        // Réparations rectangulaires de la chaussée
        vec2 cel = vec2(floor(q / 23.0), floor((d + 6.5) / 3.25)); float al = fract(sin(dot(cel, vec2(12.99, 78.23))) * 43758.5);
        col *= al > 0.90 ? 0.68 : (al < 0.08 ? 1.22 : 1.0);
        // Gomme déposée sur la trajectoire
        float gomme = (exp(-pow((ad - 1.9) / 0.55, 2.0)) + exp(-pow((ad - 3.6) / 0.6, 2.0)) * 0.5) * (0.35 + usure * 0.5);
        col *= 1.0 - gomme * 0.45 * (1.0 - 0.6 * vil);
        // Lignes peintes, un peu effacées
        float peinture = bande(ae - 5.95, 0.075) * (1.0 - vil) * step(-1.2, vR2.x) + bande(d, 0.065) * step(fract(q / 12.0), 0.42) * step(6.0, vR2.z) * step(4.0, abs(vR3.y));
        if (vil > 0.5) { // passages piétons, lignes « cédez le passage », plaques d'égout et caniveau
          if (abs(vR3.y) < 1.7) peinture = step(abs(fract(d / 1.0 + 0.5) - 0.5), 0.25) * step(ae, 6.2) * smoothstep(1.7, 1.66, abs(vR3.y));
          if (vR2.z > 4.0 && vR2.z < 5.0 && d > 0.0 && vR2.x > 9.0 && abs(vR3.y) > 6.0) peinture = max(peinture, max(bande(d - (vR2.z - 2.15), 0.05), step(vR2.z - 2.15, d) * bande((fract(q / 5.6) - 0.5) * 5.6, 0.05)));
          if (vR2.z > 5.0 && vR2.z < 6.0) peinture = max(peinture, bande(d, 0.055) * step(fract(q / 6.0), 0.5) * step(4.0, abs(vR3.y)) * step(1.0, vR2.x));
          if (vR2.z < 6.0 && vR2.z > 3.5 && vR2.y < 1.6 && d * vR3.z > 0.0) peinture = max(peinture, bande(vR2.y - 1.1, 0.22) * step(fract(d * 1.35), 0.6));
          float ci = floor(q / 27.0), hp = fract(sin(ci * 91.7 + vR2.z * 7.0) * 43758.5); vec2 pp = vec2(d - (hp > 0.5 ? 1.0 : -1.0) * vR2.z * 0.36, (fract(q / 27.0) - 0.3 - 0.4 * hp) * 27.0); float rp = length(pp);
          if (rp < 0.46) { float cadre = smoothstep(0.36, 0.38, rp), grav = step(0.5, fract(pp.x * 9.0)) * step(0.5, fract(pp.y * 9.0)); col = mix(vec3(0.050, 0.047, 0.044) * (0.6 + 0.9 * grav), vec3(0.022), cadre); peinture = 0.0; }
          vec2 gr = vec2(ae - 6.22, (fract(q / 27.0) - 0.75) * 27.0); if (abs(gr.x) < 0.20 && abs(gr.y) < 0.38) { col = vec3(0.075) * step(0.42, fract(gr.y * 9.0)) + 0.008; peinture = 0.0; }
          col *= 1.0 - 0.38 * smoothstep(5.7, 6.4, ae) * (0.5 + usure); }
        float dep = vR3.z; float damier = 0.0;
        if (dep >= 0.0 && dep < 1.6 && ad < 5.9 && vR2.z > 6.0) { damier = 1.0; float k = mod(floor(dep / 0.8) + floor((d + 8.0) / 0.8), 2.0); col = mix(vec3(0.03), vec3(0.62), k); }
        float efface = smoothstep(0.18, 0.55, t.a + usure * 0.55);
        col = mix(col, vec3(0.60, 0.59, 0.55) * (0.8 + 0.3 * t.a), clamp(peinture, 0.0, 1.0) * efface * 0.92);
        // Vibreurs rouges et blancs dans les virages
        float vib = (1.0 - vil) * (1.0 - smoothstep(0.1, 0.4, nb)) * step(0.0, vR2.x) * smoothstep(0.0045, 0.0060, abs(vR.z)) * smoothstep(6.40, 6.44, ad) * (1.0 - smoothstep(7.36, 7.40, ad));
        float alt = smoothstep(-0.06, 0.06, sin(q * 3.14159 / 1.5));
        col = mix(col, mix(vec3(0.42, 0.030, 0.018), vec3(0.62, 0.60, 0.56), alt) * (0.65 + 0.45 * t.a), vib);
        // Bas-côté : terre ou sable qui mord sur l'asphalte
        vec2 pdx = dFdx(P), pdy = dFdy(P); vec4 ts = vec4(0.6, 0.5, 0.38, 0.4), tf = vec4(0.32, 0.28, 0.2, 0.4); if (sec > 0.02) ts = textureGrad(cSab, P / 6.5, pdx / 6.5, pdy / 6.5); if (ae > 5.0) tf = textureGrad(cFor, P / 4.3, pdx / 4.3, pdy / 4.3); // bas-côté : lu seulement au bord
        vec3 bas = mix(tf.rgb * tf.rgb * vec3(1.25, 1.15, 1.0) + 0.008, ts.rgb * ts.rgb, sec);
        float mord = smoothstep(-0.5, 0.4, vR2.x) * (1.0 - vil) * (1.0 - vR3.w) * smoothstep(-0.25, 0.25, ae - mix(6.95, 6.6, sec) + (tf.a - 0.5) * 1.5 + (usure - 0.5) * 1.0) * (1.0 - vib);
        float voile = sec * smoothstep(0.70, 1.0, plaq * 0.8 + ad * 0.075) * 0.6;
        mord = max(mord, voile * (1.0 - vib) * (0.4 + 0.6 * ts.a));
        col = mix(col, bas, mord);
        // Eau : la rugosité sépare la route mouillée (lisse) de la route sèche (mate)
        
        float humide = smoothstep(0.30, 0.75, (1.0 - sec) * 0.62 + (texture2D(taches, P / 208.0 + 0.2).r - 0.5) * 1.6) * (1.0 - sec);
        float flaque = humide * smoothstep(0.545, 0.60, plaq * 0.72 + (0.5 - t.a) * 0.10 + humide * 0.10 + exp(-pow((ad - 1.9) / 0.7, 2.0)) * 0.05 + smoothstep(4.0, 6.4, ad) * 0.05) * (1.0 - vib) * (1.0 - mord) * (1.0 - smoothstep(5.9, 6.5, ad));
        humide *= 1.0 - max(vil * 0.80, nb); flaque *= 1.0 - max(vil * smoothstep(0.80, 0.70, plaq + usure * 0.2), nb);
        humide = max(humide, fogNear * 0.45 * (1.0 - sec)); humide *= 1.0 - mord * 0.7;
        // Route enneigée : deux sillons dégagés et mouillés par voie, neige tassée ailleurs, plaques de verglas, neige poussée par le vent.
        float couv = 0.0; vec4 ne = vec4(0.5);
        if (nb > 0.02) {
          ne = texture2D(cNeige, P / 3.3); float ga = (usure - 0.45) * 0.8, sillon = max(exp(-pow((ad - 2.0 - ga) / 0.62, 2.0)), exp(-pow((ad - 4.1 - ga * 0.6) / 0.60, 2.0))), biais = smoothstep(0.05, 0.65, nb);
          couv = smoothstep(0.36, 0.64, 0.66 - 0.72 * sillon + (plaq - 0.45) * 1.3 + (ne.a - 0.5) * 0.7 + smoothstep(4.7, 6.5, ae) * 1.1 - (1.0 - biais) * 0.9) * smoothstep(0.02, 0.20, nb);
          couv = mix(couv, couv * 0.45, vR3.w * (1.0 - smoothstep(5.6, 6.4, ae)));
          float verglas = biais * smoothstep(0.555, 0.61, texture2D(taches, P / 61.0 + 0.7).g) * (1.0 - smoothstep(5.2, 6.3, ae)); couv *= 1.0 - 0.80 * verglas;
          vec2 pv = vec2(P.x * 0.87 + P.y * 0.5, P.y * 0.87 - P.x * 0.5); float file = texture2D(taches, vec2(pv.x / 46.0 - fogFar * 0.115, pv.y / 7.0)).r * 0.6 + texture2D(taches, vec2(pv.x / 21.0 - fogFar * 0.21, pv.y / 3.6 + 0.4)).g * 0.4;
          float souffle = smoothstep(0.42, 0.74, file) * (0.22 + 0.68 * fogColor.g) * biais;
          col = mix(col, vec3(0.085, 0.125, 0.150) + 0.10 * smoothstep(0.35, 0.05, t.a), verglas * 0.75);
          humide = max(humide, biais * mix(0.72, 1.0, verglas) * (1.0 - couv)); flaque = max(flaque, verglas * 0.85 * (1.0 - couv)); col *= mix(1.0, 0.62, humide * (1.0 - verglas));
          vec3 cn = ${COUL_NEIGE}; cn *= mix(vec3(0.86, 0.87, 0.88), vec3(1.0), smoothstep(5.0, 7.0, ae)); col = mix(col, cn, couv); col = mix(col, vec3(0.80, 0.85, 0.92), souffle * (1.0 - couv * 0.6)); humide *= 1.0 - souffle * 0.8; flaque *= 1.0 - souffle; peinture *= 1.0 - couv; humide *= 1.0 - couv; }
        col *= mix(1.0, 0.52, humide * (1.0 - 0.6 * peinture));
        diffuseColor.rgb = col;
        float ombreLoin = mix(1.0, mq.g, smoothstep(45.0, 75.0, loin));`)
      .replace("#include <normal_fragment_maps>", `
        vec2 rel = vec2(0.0); float creux = 1.0;
        #ifdef DETAILS
        if (loin < 90.0) { vec4 nq = texture2D(nAsp, P / 2.6); float fo = 1.0 - smoothstep(25.0, 90.0, loin);
          rel = (nq.xy * 2.0 - 1.0) * fo; creux = mix(1.0, nq.w, fo);
          if (couv > 0.02) { vec4 qn = texture2D(nNeige, P / 3.3); rel = mix(rel, (qn.xy * 2.0 - 1.0) * fo * 2.2, couv); creux = mix(creux, mix(1.0, qn.w, fo), couv); }
          normal = normalize(normal + (viewMatrix * vec4(rel.x, 0.0, rel.y, 0.0)).xyz * mix(0.34, 0.03, flaque)); }
        #endif`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= ombreLoin;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * ambiance(N1) * creux * mix(0.6, 1.0, mq.g);`)
      .replace("#include <opaque_fragment>", `
        vec2 onde = vec2(0.0);
        if (fogNear > 0.05 && loin < 26.0) for (int k = 0; k < 2; k++) { // ronds dans l'eau, sous la pluie
          vec2 q2 = P * (k == 0 ? 3.1 : 4.7) + float(k) * 17.3, ce = floor(q2); float h0 = fract(sin(dot(ce, vec2(41.3, 289.1))) * 43758.5), ph = fract(fogFar * 1.5 + h0 * 7.0); vec2 f2 = fract(q2) - 0.5 - (vec2(h0, fract(h0 * 57.0)) - 0.5) * 0.4;
          float ra = length(f2); onde += normalize(f2 + 1e-4) * sin((ra - ph * 0.45) * 52.0) * smoothstep(0.09, 0.0, abs(ra - ph * 0.45)) * (1.0 - ph); }
        onde *= fogNear * max(flaque, humide * 0.5) * smoothstep(26.0, 12.0, loin);
        { // Ce que l'eau renvoie : le vrai décor près de la voiture ; plus loin, une estimation (arbres sombres en bas, ciel en haut)
          vec3 vu = normalize(cameraPosition - vMonde), nm = normalize(N1 + vec3(rel.x, 0.0, rel.y) * mix(0.30, 0.04, flaque) + vec3(onde.x, 0.0, onde.y) * 0.16), rf = reflect(-vu, nm);
          float fr = 0.05 + 0.95 * pow(1.0 - clamp(dot(vu, nm), 0.0, 1.0), 3.3), eau = max(flaque, humide * mix(0.45, 0.66, fogNear));
          float boise = 0.10 + 0.20 * mq.b + 0.05 * sin(P.x * 0.31) * sin(P.y * 0.27);
          vec3 fond = mix(vec3(0.36, 0.29, 0.20), vec3(0.085, 0.105, 0.060) * (1.0 - 0.62 * fogNear), 1.0 - sec); fond = mix(fond, vec3(0.26, 0.29, 0.33), nb); vec3 im = mix(fond, cielBase(rf) * vec3(0.72, 0.78, 0.86), smoothstep(boise, boise + 0.22, rf.y));
          #ifdef REFLET
            float portee = 1.0 - smoothstep(38.0, 75.0, distance(P, centreReflet.xz));
            if (eau * portee > 0.01) {
              vec4 pr = matReflet * vec4(vMonde, 1.0); vec2 ur = pr.xy / pr.w + rel * mix(0.022, 0.004, flaque) + onde * 0.022; vec3 vrai = texture2D(imageReflet, ur).rgb;
              if (flaque < 0.9) { // sur l'asphalte simplement mouillé, le reflet s'étire vers le bas, comme en vrai
                float et = 1.0 - flaque; vec3 so = vrai * 1.2; for (int k = 1; k < 4; k++) { float o = float(k) * 0.022 * et; so += min(texture2D(imageReflet, ur + vec2(rel.y * 0.01, o)).rgb, 6.0) + min(texture2D(imageReflet, ur - vec2(rel.x * 0.01, o)).rgb, 6.0); } vrai = so / 7.2; }
              im = mix(im, vrai, portee * smoothstep(0.0, 0.10, ur.y) * step(ur.y, 1.0));
            }
          #endif
          float lum = dot(reflectedLight.directDiffuse, vec3(1.0)) / max(dot(diffuseColor.rgb, vec3(1.0)), 0.001); // soleil présent ou ombre
          vec3 mi = normalize(vu + DIR_SOLEIL); float eclat = pow(max(dot(nm, mi), 0.0), mix(70.0, 900.0, flaque)) * mix(0.25, 14.0, flaque);
          outgoingLight = mix(outgoingLight, im, clamp(fr * mix(0.20, 1.65, eau), 0.0, 0.92) * (1.0 - couv * 0.9)) + vec3(1.0, 0.78, 0.52) * eclat * min(lum, 1.0) * (1.0 - fogNear) * (1.0 - 0.92 * fogColor.r) * (0.12 + eau) * (1.0 - mord) * (1.0 - couv);
        }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => "route" + (details ? 1 : 0) + (reflet.actif ? 1 : 0);
    return m;
  }

  // Un ruban par route. Le circuit d'origine garde exactement sa forme ; les nouvelles routes ont en plus des congères.
  const PASSAGES = []; // passages piétons : { r, s }
  function maillageRoute(materiau) { const g = new THREE.Group(); for (const r of Routes.liste) ruban(r, materiau, g); return g; }
  // +1 si l'on approche d'un carrefour prioritaire en avançant, -1 si l'on s'en éloigne : la ligne « cédez le passage » n'est peinte que sur la bonne voie.
  function sensCroisement(r, i) { const t = r.t, bord = j => { let m = 99; Routes.voisines(t.x[j], t.z[j], (o, k) => { if (o.rang < r.rang) m = Math.min(m, Routes.local(o, k, t.x[j], t.z[j]).bord); }); return m; }; return bord(t.m(i + 1)) < bord(t.m(i - 1)) ? 1 : -1; }
  function ruban(r, materiau, groupe) {
    const t = r.t, N = t.N, w = r.W, orig = r.rang === 0, nL = t.ferme ? N : N - 1, T = orig ? 40 : 80;
    const C = orig ? [[-TALUS, -0.75], [-BORD, -0.03], [-W, 0], [-3, 0.02], [0, 0.03], [3, 0.02], [W, 0], [BORD, -0.03], [TALUS, -0.75]]
      : [[-w - 4.4, -.8, 0], [-w - 2.7, -.35, .62], [-w - 1.6, -.12, 1], [-w - .9, -.03, .35], [-w, 0, 0], [-w * .46, .02, 0], [0, .03, 0], [w * .46, .02, 0], [w, 0, 0], [w + .9, -.03, .35], [w + 1.6, -.12, 1], [w + 2.7, -.35, .62], [w + 4.4, -.8, 0]], n = C.length;
    const pos = [], att = [], a2 = [], a3 = [];
    // Courbure lissée : elle décide de l'emplacement des vibreurs.
    const cb = Array.from({ length: N }, (_, i) => { let s = 0; for (let k = -6; k <= 6; k++) s += angleCourt(t.cap[t.m(i + k + 1)] - t.cap[t.m(i + k)]); return s / 13 / t.pas; });
    const passages = PASSAGES.filter(p => p.r === r).map(p => p.s), sNeiges = Piste.S_NEIGES;
    for (let i = 0; i <= nL; i++) { const j = t.ferme ? i % N : i, s = i * t.pas, X = t.x[j], Z = t.z[j], pont = surPont(r, s) ? 1 : 0, vi = Z < -780 ? ville(X, Z) : 0, ne = neige(X, Z), des = desert(X, Z), proches = []; Routes.voisines(X, Z, (o, k) => { if (o !== r) proches.push(o); });
      const pas = passages.length ? passages.reduce((m, p) => Math.abs(s - p) < Math.abs(m) ? s - p : m, 20) : 20, dep = r.rue ? sensCroisement(r, i) : orig ? s : r === PONT.r ? s - sNeiges : 1e3, bosse = .30 + .32 * (Bruit.valeur(s / 11, r.rang * 9, 7) * .5 + .5);
      for (const [d0, h, c] of C) { const lim = pont ? w + .5 : vi > .5 ? w + .06 : 99, d = borner(d0, -lim, lim), px = X - t.tz[j] * d, pz = Z + t.tx[j] * d; let tous = 20, prio = 20;
        if (proches.length) Routes.voisines(px, pz, (o, k) => { if (o === r) return; const b = Routes.local(o, k, px, pz).bord; tous = Math.min(tous, b); if (o.rang < r.rang) prio = Math.min(prio, b); });
        const cong = c ? c * bosse * ne * lisse(1.5, 6, tous) * (pont ? 0 : 1) * (1 + .3 * Bruit.valeur(px / 3.1, pz / 3.1, 6)) : 0;
        pos.push(px, (r.rang > 1 && Z < -780 ? Routes.surface(r, j, px, pz) : t.y[j]) + (d === d0 || Math.abs(d) <= w ? h * (vi > .5 ? lisse(0, 5, prio) : 1) : -.02) + cong, pz); att.push(d, s, cb[j], des); a2.push(tous, prio, w, ne); a3.push(vi, pas, dep, pont); }
    }
    const base = new THREE.BufferGeometry(), tout = [], debut = [];
    for (let i = 0; i < nL; i++) for (let c = 0; c < n - 1; c++) { const a = i * n + c; debut[i] ??= tout.length; if (att[a * 4] === att[a * 4 + 4] && att[(a + n) * 4] === att[(a + n) * 4 + 4]) continue; tout.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } debut[nL] = tout.length; // en ville, les accotements n'existent pas : pas de triangles vides
    base.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); base.setAttribute("route", new THREE.Float32BufferAttribute(att, 4)); base.setAttribute("route2", new THREE.Float32BufferAttribute(a2, 4)); base.setAttribute("route3", new THREE.Float32BufferAttribute(a3, 4)); base.setIndex(tout); base.computeVertexNormals();
    for (let i = 0; i < nL; i += T) {
      const g = new THREE.BufferGeometry(); for (const k of ["position", "normal", "route", "route2", "route3"]) g.setAttribute(k, base.attributes[k]);
      const f = Math.min(nL, i + T); g.setIndex(tout.slice(debut[i], debut[f]));
      const boite = new THREE.Box3(); for (let k = i * n; k < (f + 1) * n; k++) boite.expandByPoint(new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]));
      g.boundingBox = boite; g.boundingSphere = boite.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(g, materiau); mesh.receiveShadow = true; groupe.add(mesh); if (r.rue) rubans.push({ mesh, x: g.boundingSphere.center.x, z: g.boundingSphere.center.z });
    }
  }

  // Image « masque » : désert, ombre des arbres au loin, densité de forêt, proximité de la route.
  const iGrille = (x, z) => borner(Math.round((z - Z0) / maille), 0, GZ - 1) * GX + borner(Math.round((x - X0) / maille), 0, GX - 1);
  function creerMasque(arbres) {
    const TX = 512, m = LX / TX, TZ = Math.round(LZ / m), d = new Uint8Array(TX * TZ * 4), ombre = new Float32Array(TX * TZ).fill(1), foret = new Float32Array(TX * TZ);
    const sx = -SOLEIL.x / Math.hypot(SOLEIL.x, SOLEIL.z), sz = -SOLEIL.z / Math.hypot(SOLEIL.x, SOLEIL.z), pente = Math.hypot(SOLEIL.x, SOLEIL.z) / SOLEIL.y;
    for (const a of arbres) {
      const l = a.h * pente * 0.8, ci = Math.round((a.x - X0) / m), cj = Math.round((a.z - Z0) / m), R = Math.ceil((l + 5) / m);
      for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
        if (i < 0 || j < 0 || i >= TX || j >= TZ) continue;
        const dx = i * m + X0 - a.x, dz = j * m + Z0 - a.z, le = dx * sx + dz * sz, la = Math.abs(dx * sz - dz * sx), k = j * TX + i;
        if (le > -3 && le < l) ombre[k] *= 1 - 0.75 * Math.max(0, 1 - la / (a.h * 0.26)) * Math.min(1, (l - le) / l + 0.3);
        foret[k] += Math.max(0, 1 - Math.hypot(dx, dz) / 7) * 0.6;
      }
    }
    for (let j = 0; j < TZ; j++) for (let i = 0; i < TX; i++) {
      const k = j * TX + i, x = i * m + X0, z = j * m + Z0, g = proche[iGrille(x, z)];
      d[k * 4] = desert(x, z) * 255; d[k * 4 + 1] = Math.max(0.12, ombre[k]) * 255; d[k * 4 + 2] = Math.min(1, foret[k]) * 255; d[k * 4 + 3] = z < -790 && z > -1460 && x > 120 && Ville.dalle(x, z, 2) !== null ? 0 : borner((g - 6) / 26, 0, 1) * 255;
    }
    const image = (d, w, h) => { const t = new THREE.DataTexture(d, w, h); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    // Second masque : neige et ville.
    const NX = 256, NZ = 512, e = new Uint8Array(NX * NZ * 4); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = (i + .5) / NX * LX + X0, z = (j + .5) / NZ * LZ + Z0, k = (j * NX + i) * 4; if (z > -760) break; e[k] = neige(x, z) * 255; e[k + 1] = ville(x, z) * 255; }
    uniformes.masque2.value = image(e, NX, NZ); return uniformes.masque.value = image(d, TX, TZ);
  }
  function imageHauteurs() { const t = new THREE.DataTexture(grille, GX, GZ, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; }
  const distanceRoute = (x, z) => proche[iGrille(x, z)], distanceCircuit = (x, z) => cirque[iGrille(x, z)];

  return { X0, Z0, LX, LZ, UV, W, BORD, VILLE, GLACE, PONT, PLATS, aplanir, border, alleger, solVille, loinVille, PASSAGES, RALENTIS, surPont, flaque, verglas, lireTaches, construire, suivre, relief, reliefAncien, sol, desert, neige, ville, climat, distanceRoute, distanceCircuit, materiauSol, maillageTerrain, maillageReflet, materiauRoute, maillageRoute, creerMasque, imageHauteurs, uniformes };
})();
