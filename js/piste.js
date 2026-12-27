// Le tracé de la route : une boucle fermée, découpée en points espacés d'environ 3 m.
const Piste = (() => {
  // Rayon de la boucle dans 14 directions : les écarts créent les virages.
  const RAYONS = [520, 575, 470, 545, 575, 400, 300, 470, 580, 520, 330, 400, 590, 560];
  const points = RAYONS.map((r, i) => {
    const a = i / RAYONS.length * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
  });
  const courbe = new THREE.CatmullRomCurve3(points, true, "centripetal");
  courbe.arcLengthDivisions = 3000;
  const longueur = courbe.getLength(), N = Math.round(longueur / 3), pas = longueur / N;
  const pts = courbe.getSpacedPoints(N).slice(0, N);
  const f = () => new Float32Array(N);
  const x = f(), z = f(), y = f(), tx = f(), tz = f(), cap = f(), courbure = f(), ligne = f(), vitesse = f();
  const m = i => ((i % N) + N) % N;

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
  function calculerTrajectoire() {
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
      vitesse[i] = Math.min(75, Math.sqrt(12.5 / Math.max(1e-4, Math.abs(courbure[i]))));
    }
    for (let i = 2 * N; i >= 0; i--) { // il faut freiner avant le virage
      const a = m(i), b = m(i + 1);
      vitesse[a] = Math.min(vitesse[a], Math.sqrt(vitesse[b] ** 2 + 2 * 13 * pas));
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
    return { i: j, s: (j * pas + le + longueur) % longueur, d: dx * -tz[j] + dz * tx[j], y: melange(y[j], y[v], Math.abs(le) / pas), distance: Math.sqrt(mieux) };
  }

  // Point situé à la distance s du départ, décalé de d vers la droite.
  function point(s, d = 0) {
    const q = ((s % longueur) + longueur) % longueur / pas, i = Math.floor(q) % N, t = q - Math.floor(q), j = m(i + 1);
    return { x: melange(x[i], x[j], t) - tz[i] * d, z: melange(z[i], z[j], t) + tx[i] * d, y: melange(y[i], y[j], t), cap: cap[i] + angleCourt(cap[j] - cap[i]) * t, i };
  }

  const ecart = (a, b) => { let d = (a - b) % longueur; if (d > longueur / 2) d -= longueur; if (d < -longueur / 2) d += longueur; return d; };

  return { N, pas, longueur, x, y, z, tx, tz, cap, courbure, ligne, vitesse, m, poserSurRelief, calculerTrajectoire, situer, point, ecart };
})();
