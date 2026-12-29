// Les routes. Chaque route est une ligne découpée en points espacés d'environ 3 m, fermée (circuit) ou ouverte.
//   Routes : toutes les routes du monde (pour le relief, la conduite et le dessin).
//   Piste  : le parcours de course choisi, toujours une boucle ; il emprunte une ou plusieurs routes.
function creerTrace(pts, longueur, ferme) { // pts : points régulièrement espacés
  const N = pts.length, pas = longueur / (ferme ? N : N - 1);
  const f = () => new Float32Array(N);
  const x = f(), z = f(), y = f(), tx = f(), tz = f(), cap = f(), courbure = f(), ligne = f(), vitesse = f();
  const m = ferme ? i => ((i % N) + N) % N : i => Math.max(0, Math.min(N - 1, i));

  for (let i = 0; i < N; i++) { x[i] = pts[i].x; z[i] = pts[i].z; }
  for (let i = 0; i < N; i++) {
    const a = m(i - 1), b = m(i + 1), dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz);
    tx[i] = dx / l; tz[i] = dz / l; cap[i] = Math.atan2(dx, dz);
  }

  // Hauteur de la route : le relief naturel, fortement lissé.
  function poserSurRelief(hauteurNaturelle) {
    let h = Array.from({ length: N }, (_, i) => hauteurNaturelle(x[i], z[i]));
    for (let passe = 0; passe < 3; passe++) {
      const r = 14, s = [];
      for (let i = 0; i < N; i++) { let t = 0; for (let k = -r; k <= r; k++) t += h[m(i + k)]; s[i] = t / (2 * r + 1); }
      h = s;
    }
    y.set(h);
  }

  // Trajectoire idéale des adversaires : on « tend » la ligne dans la largeur de la route,
  // puis on en déduit la vitesse possible dans chaque virage.
  function calculerTrajectoire(prise = () => 1) { // prise(i) : adhérence du sol, de 0 à 1
    const max = REGLAGES.piste.demiLargeur - 1.9;
    for (const k of [24, 12, 6, 3, 1]) for (let it = 0; it < 80; it++) for (let i = 0; i < N; i++) {
      const a = m(i - k), b = m(i + k);
      const mx = (x[a] - tz[a] * ligne[a] + x[b] - tz[b] * ligne[b]) / 2 - x[i];
      const mz = (z[a] + tx[a] * ligne[a] + z[b] + tx[b] * ligne[b]) / 2 - z[i];
      ligne[i] = borner(melange(ligne[i], mx * -tz[i] + mz * tx[i], 0.5), -max, max);
    }
    const k = 4;
    for (let i = 0; i < N; i++) {
      const p = j => [x[j] - tz[j] * ligne[j], z[j] + tx[j] * ligne[j]];
      const [ax, az] = p(m(i - k)), [bx, bz] = p(i), [cx, cz] = p(m(i + k));
      const c1 = Math.atan2(bx - ax, bz - az), c2 = Math.atan2(cx - bx, cz - bz);
      courbure[i] = angleCourt(c2 - c1) / (k * pas);
      vitesse[i] = Math.min(75, Math.sqrt(11.9 * prise(i) / Math.max(1e-4, Math.abs(courbure[i]))));
    }
    for (let i = 2 * N; i >= 0; i--) { // il faut freiner avant le virage
      const a = m(i), b = m(i + 1);
      vitesse[a] = Math.min(vitesse[a], Math.sqrt(vitesse[b] ** 2 + 2 * 13 * prise(a) * pas));
    }
  }

  // Position d'un point par rapport à la route. « indice » : dernier indice connu, pour chercher vite.
  // Résultat : i, s (distance depuis le départ), d (écart, positif à droite), y (hauteur de la route).
  function situer(px, pz, indice) {
    let mieux = Infinity, j = 0;
    const essai = i => { const d = (px - x[i]) ** 2 + (pz - z[i]) ** 2; if (d < mieux) { mieux = d; j = i; } };
    if (indice >= 0) for (let k = -10; k <= 10; k++) essai(m(indice + k));
    if (!(indice >= 0) || mieux > 1600) { mieux = Infinity; for (let i = 0; i < N; i += 4) essai(i); const c = j; for (let k = -4; k <= 4; k++) essai(m(c + k)); }
    const dx = px - x[j], dz = pz - z[j], le = borner(dx * tx[j] + dz * tz[j], -pas, pas);
    const v = m(j + (le > 0 ? 1 : -1));
    return { i: j, s: ferme ? (j * pas + le + longueur) % longueur : borner(j * pas + le, 0, longueur), d: dx * -tz[j] + dz * tx[j], y: melange(y[j], y[v], Math.abs(le) / pas), distance: Math.sqrt(mieux) };
  }

  // Point situé à la distance s du départ, décalé de d vers la droite.
  function point(s, d = 0) {
    const q = (ferme ? ((s % longueur) + longueur) % longueur : borner(s, 0, longueur)) / pas, i = Math.floor(q) % N, t = q - Math.floor(q), j = m(i + 1);
    return { x: melange(x[i], x[j], t) - tz[i] * d, z: melange(z[i], z[j], t) + tx[i] * d, y: melange(y[i], y[j], t), cap: cap[i] + angleCourt(cap[j] - cap[i]) * t, i };
  }

  const ecart = (a, b) => { if (!ferme) return a - b; let d = (a - b) % longueur; if (d > longueur / 2) d -= longueur; if (d < -longueur / 2) d += longueur; return d; };

  return { ferme, N, pas, longueur, x, y, z, tx, tz, cap, courbure, ligne, vitesse, m, poserSurRelief, calculerTrajectoire, situer, point, ecart };
}

// ---------- Le réseau routier ----------
const Routes = (() => {
  const V3 = (x, z) => new THREE.Vector3(x, 0, z), LARGE = REGLAGES.piste.demiLargeur;
  // Circuit d'origine. Rayon de la boucle dans 14 directions : les écarts créent les virages.
  const RAYONS = [520, 575, 470, 545, 575, 400, 300, 470, 580, 520, 330, 400, 590, 560];
  const boucle = new THREE.CatmullRomCurve3(RAYONS.map((r, i) => { const a = i / RAYONS.length * Math.PI * 2; return V3(Math.cos(a) * r, Math.sin(a) * r); }), true, "centripetal");
  boucle.arcLengthDivisions = 3000;
  const Lb = boucle.getLength(), Nb = Math.round(Lb / 3), circuit = creerTrace(boucle.getSpacedPoints(Nb).slice(0, Nb), Lb, true);

  // Route ouverte passant par des points donnés.
  function ouverte(points) { const c = new THREE.CatmullRomCurve3(points, false, "centripetal"); c.arcLengthDivisions = points.length * 220; const L = c.getLength(), n = Math.round(L / 3); return creerTrace(c.getSpacedPoints(n), L, false); }
  // Points de raccord : on part de la route existante (ou on y arrive) en s'en écartant très progressivement.
  const raccord = (t, s, cote, sens = 1) => [[0, 0], [14, .15], [28, .9], [42, 2.4], [56, 4.7]].map(([a, d]) => { const p = t.point(s + a * sens, d * cote); return V3(p.x, p.z); });

  const S_SORTIE = 1905, S_RETOUR = 3165;
  // Route du Nord : quitte le circuit en forêt, franchit le pont, fait le tour du mont enneigé, traverse la ville et retrouve le circuit.
  const nord = ouverte([...raccord(circuit, S_SORTIE, -1),
    ...[[-512, -345], [-482, -450], [-450, -580], [-438, -662], [-438, -690], [-438, -760], [-438, -830], [-438, -900], [-438, -962], [-438, -990], [-462, -1100], [-520, -1215], [-530, -1340], [-455, -1450], [-430, -1570], [-500, -1690], [-520, -1810], [-440, -1925], [-310, -1985], [-170, -1960], [-60, -2010], [70, -2075], [220, -2050], [330, -1960], [350, -1840], [430, -1740], [530, -1660], [545, -1550], [480, -1450], [447, -1350], [440, -1250], [440, -1100], [436, -960], [412, -830], [392, -700], [402, -585]].map(p => V3(...p)),
    ...raccord(circuit, S_RETOUR, -1, -1).reverse()]);
  const sPres = (t, x, z) => t.situer(x, z, -1).s;
  // Route des Rives : relie la ville au pont en longeant la gorge. Avec la route du Nord, elle ferme le circuit des neiges.
  const S_VILLE = sPres(nord, 437, -985), S_PONT = sPres(nord, -500, -1175);
  const rive = ouverte([...raccord(nord, S_VILLE, 1), ...[[411, -886], [370, -846], [305, -836], [240, -868], [180, -935], [105, -1010], [0, -1040], [-110, -1012], [-225, -990], [-335, -1030]].map(p => V3(...p)), ...raccord(nord, S_PONT, 1, -1).reverse()]);

  const liste = [ // l'ordre donne la priorité : aux croisements, la première route garde son revêtement
    { nom: "Circuit du Grand Virage", t: circuit, W: LARGE }, { nom: "Route du Nord", t: nord, W: LARGE }, { nom: "Route des Rives", t: rive, W: LARGE }
  ];
  // Rues de la ville
  const rue = (nom, W, pts) => liste.push({ nom, W, rue: true, t: ouverte(pts.map(p => V3(...p))) });
  rue("Rue de l'Église", 3.9, [[440.5, -1268], [405, -1266], [372, -1240], [356, -1190], [352, -1130], [358, -1070], [378, -1030], [405, -1012], [438, -1008]]);
  rue("Rue des Tilleuls", 3.9, [[441, -1300], [480, -1297], [515, -1275], [532, -1230], [536, -1170], [530, -1110], [518, -1060], [495, -1030], [470, -1022], [438, -1022]]);
  rue("Rue du Marché", 3.9, [[353, -1140], [385, -1143], [415, -1146], [440, -1147], [470, -1147], [505, -1144], [535, -1142]]);
  rue("Rue Basse", 3.5, [[440, -1085], [470, -1084], [498, -1087], [524, -1088]]);
  rue("Rue du Four", 3.5, [[354, -1200], [380, -1203], [410, -1206], [440, -1207]]);
  liste.forEach((r, i) => { r.rang = i; });

  // Recherche rapide de la route la plus proche : les points sont rangés dans des cases de 24 m.
  const C = 24, cases = new Map(), cle = (a, b) => a * 4096 + b;
  for (const r of liste) for (let i = 0; i < r.t.N; i++) { const k = cle(Math.floor(r.t.x[i] / C) + 2048, Math.floor(r.t.z[i] / C) + 2048); let l = cases.get(k); if (!l) cases.set(k, l = []); l.push(r.rang, i); }
  const LOIN = { distance: 999, d: 999, s: 0, i: 0, y: 0, r: liste[0], bord: 999 };
  // Pour chaque route voisine : f(route, indice du point le plus proche, distance²)
  function voisines(x, z, f) {
    const a = Math.floor(x / C) + 2048, b = Math.floor(z / C) + 2048, md = voisines.d, mi = voisines.i; md.fill(1e9);
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const l = cases.get(cle(a + u, b + v)); if (l) for (let k = 0; k < l.length; k += 2) { const t = liste[l[k]].t, i = l[k + 1], d = (x - t.x[i]) ** 2 + (z - t.z[i]) ** 2; if (d < md[l[k]]) { md[l[k]] = d; mi[l[k]] = i; } } }
    for (let k = 0; k < liste.length; k++) if (md[k] < 1e8) f(liste[k], mi[k], md[k]);
  }
  voisines.d = new Float64Array(liste.length); voisines.i = new Int32Array(liste.length);
  // Position par rapport à UNE route, à partir du point le plus proche. Au-delà d'une extrémité ouverte, la route n'existe plus.
  function local(r, i, x, z) {
    const t = r.t, dx = x - t.x[i], dz = z - t.z[i], le = dx * t.tx[i] + dz * t.tz[i], fin = !t.ferme && ((i === 0 && le < 0) || (i === t.N - 1 && le > 0)), l = borner(le, -t.pas, t.pas), v = t.m(i + (l > 0 ? 1 : -1)), d = dx * -t.tz[i] + dz * t.tx[i];
    return { r, i, s: i * t.pas + l, d, y: melange(t.y[i], t.y[v], Math.abs(l) / t.pas), distance: fin ? Math.hypot(dx, dz) : Math.min(Math.hypot(dx, dz), Math.abs(d) + (Math.abs(le) > t.pas ? 99 : 0)), bord: (fin ? Math.max(Math.abs(d), r.W + le * (i ? 1 : -1)) : Math.abs(d)) - r.W };
  }
  function situer(x, z) { let q = null; voisines(x, z, (r, i) => { const p = local(r, i, x, z); if (!q || (p.bord < q.bord - .01 && q.bord > 0)) q = p; }); return q || LOIN; }

  return { liste, circuit, nord, rive, voisines, local, situer, S_SORTIE, S_RETOUR, S_VILLE, S_PONT };
})();

// ---------- Les parcours de course ----------
const Piste = (() => {
  const { circuit, nord, rive } = Routes, api = {};
  // Une boucle faite de morceaux de routes : [route, début, fin]. On la redécoupe en points réguliers.
  function boucle(morceaux) {
    const p = []; for (const [t, a, b] of morceaux) for (let s = a; s < b; s += 1.5) p.push(t.point(s));
    const cum = [0]; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; cum.push(cum[i] + Math.hypot(q.x - p[i].x, q.z - p[i].z)); }
    const L = cum[p.length], n = Math.round(L / 3), pts = []; for (let i = 0, k = 0; i < n; i++) { const s = i * L / n; while (cum[k + 1] < s) k++; const t = (s - cum[k]) / (cum[k + 1] - cum[k]), q = p[(k + 1) % p.length]; pts.push({ x: melange(p[k].x, q.x, t), z: melange(p[k].z, q.z, t), y: 0 }); }
    return creerTrace(pts, L, true);
  }
  const S_NEIGES = nord.situer(440, -1335, -1).s; // départ du circuit des neiges : l'entrée nord de la ville
  const parcours = {
    origine: { nom: "Origine", t: circuit },
    neiges: { nom: "Neiges", t: boucle([[nord, S_NEIGES, Routes.S_VILLE], [rive, 0, rive.longueur], [nord, Routes.S_PONT, S_NEIGES]]) },
    tour: { nom: "Grand tour", t: boucle([[circuit, 0, Routes.S_SORTIE], [nord, 0, nord.longueur], [circuit, Routes.S_RETOUR, circuit.longueur]]) }
  };
  function choisir(nom) { const p = parcours[nom] || parcours.origine; Object.assign(api, p.t, { nom: parcours[nom] ? nom : "origine", titre: p.nom }); }
  // Hauteurs et trajectoires, une fois le relief connu.
  function preparer(prise) { for (const [k, p] of Object.entries(parcours)) { const t = p.t; if (k !== "origine") for (let i = 0; i < t.N; i++) t.y[i] = Routes.situer(t.x[i], t.z[i]).y; t.calculerTrajectoire(k === "origine" ? undefined : i => prise(t.x[i], t.z[i])); } }
  choisir("origine");
  return Object.assign(api, { parcours, choisir, preparer, S_NEIGES });
})();
