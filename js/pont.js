// Le Pont des Gorges : un pont en arc métallique de 246 m entre la forêt et le pays enneigé.
// Tablier en béton, poutres en I, deux arcs avec suspentes et contreventement, piles, garde-corps, glissières et lampadaires.
const Pont = (() => {
  const { V, Macon } = Bati;
  let groupe = null, details = null, milieu = null;
  function creer(scene, materiau) {
    const { PONT } = Terrain, t = Routes.nord, K = Bati.K, L = PONT.s1 - PONT.s0, P0 = t.point(PONT.s0), S = new Macon(), D = new Macon(), D9 = 9.3, W = REGLAGES.piste.demiLargeur;
    // Repère local : z avance le long du pont, x vers la gauche, y = altitude.
    for (const m of [S, D]) m.M.makeRotationY(P0.cap).setPosition(P0.x, 0, P0.z);
    const Y = z => t.point(PONT.s0 + borner(z, 0, L)).y, sol = z => { const p = t.point(PONT.s0 + z); return Math.min(Terrain.relief(p.x + 7, p.z), Terrain.relief(p.x - 7, p.z)); };
    const BET = [.92, .91, .88], SOMBRE = [.62, .61, .59], ROUGE = [.42, .070, .045], GRIS = [.34, .36, .38], ACIER = [.55, .57, .58];
    const pas = 8, n = Math.round(L / pas), e = L / n;

    // Tablier : dalle, trottoirs, poutres de rive, entretoises et longerons
    for (let i = 0; i < n; i++) { const a = i * e, b = a + e, ya = Y(a), yb = Y(b);
      S.quad(V(-D9, ya - .42, b), V(-D9, ya - .42, a), V(D9, ya - .42, a), V(D9, yb - .42, b), K.beton, SOMBRE, [0, 0, e, 18.6]);
      for (const s of [-1, 1]) { const q = (x0, y0, x1, y1, c, te) => { const p = [V(s * x0, ya + y0, a), V(s * x0, yb + y0, b), V(s * x1, yb + y1, b), V(s * x1, ya + y1, a)]; if (s < 0) p.reverse(); const lar = Math.hypot(x1 - x0, y1 - y0); S.quad(...p, c, te, s < 0 ? [a, 0, b, lar] : [a, 0, b, lar]); };
        q(6.95, -.06, 6.95, .16, K.beton, SOMBRE); q(6.95, .16, D9, .16, K.pave, BET); q(D9, .16, D9, .34, K.beton, BET); q(D9 + .02, .34, D9 + .28, .34, K.beton, BET); q(D9 + .28, .34, D9 + .28, -.62, K.beton, BET);
        S.poutre(V(s * 8.5, ya - 1.25, a), V(s * 8.5, yb - 1.25, b), .55, 1.65, K.metal, ROUGE, "I"); S.poutre(V(s * 3, ya - .72, a), V(s * 3, yb - .72, b), .30, .55, K.metal, ROUGE, "I"); }
      S.poutre(V(-10.2, ya - 1.15, a), V(10.2, ya - 1.15, a), .42, 1.1, K.metal, ROUGE, "I");
      if (i % 2 === 0) for (const s of [-1, 1]) S.poutre(V(s * 8.3, ya - 1.9, a), V(-s * 8.3, yb - 1.9, b), .16, .16, K.metal, ROUGE); // contreventement sous le tablier
    }
    // Arcs : naissance sous le tablier, sommet 34 m au-dessus de la route
    const z0 = 26, z1 = L - 26, zm = L / 2, hs = Y(zm) + 34, hb = Y(z0) - 13, arc = z => { const u = (z - zm) / (zm - z0); return hs - (hs - hb) * u * u; }, X = 10.6, N = 36;
    for (const s of [-1, 1]) {
      for (let i = 0; i < N; i++) { const a = z0 + (z1 - z0) * i / N, b = z0 + (z1 - z0) * (i + 1) / N, ep = z => 1.55 + .9 * Math.abs((z - zm) / (zm - z0)) ** 2; S.poutre(V(s * X, arc(a), a), V(s * X, arc(b), b), 1.0, ep((a + b) / 2), K.metal, ROUGE); if (i % 3 === 0) S.poutre(V(s * X, arc(a) - ep(a) * .56, a - .12), V(s * X, arc(a) + ep(a) * .56, a - .12), 1.12, .34, K.metal, ROUGE); }
      for (let i = 1; i < n; i++) { const z = i * e, h = arc(z), y = Y(z); if (z < z0 + 4 || z > z1 - 4) continue;
        if (h > y + 1.5) { for (const d of [-.16, .16]) S.fil([V(s * X, y - .7, z + d), V(s * X, h - .6, z + d)], .062, Bati.LISSE, [.30, .31, .32], 5); S.boite(s * X, y - 1.1, z, .5, .55, .7, K.metal, ROUGE); } // suspentes
        else if (h < y - 2.2) S.poutre(V(s * X, h + .6, z), V(s * X, y - .9, z), .6, .6, K.metal, ROUGE, "I"); }
    }
    // Contreventement supérieur : le conducteur passe sous une succession de portiques
    const hautes = []; for (let z = zm; arc(z) > Y(z) + 8.2; z -= 12) hautes.unshift(z); for (let z = zm + 12; arc(z) > Y(z) + 8.2; z += 12) hautes.push(z);
    hautes.forEach((z, i) => { S.poutre(V(-X, arc(z), z), V(X, arc(z), z), .5, .75, K.metal, ROUGE, "I"); const q = hautes[i + 1]; if (q) { S.poutre(V(-X, arc(z), z), V(0, arc((z + q) / 2), (z + q) / 2), .26, .30, K.metal, ROUGE); S.poutre(V(X, arc(z), z), V(0, arc((z + q) / 2), (z + q) / 2), .26, .30, K.metal, ROUGE); S.poutre(V(0, arc((z + q) / 2), (z + q) / 2), V(-X, arc(q), q), .26, .30, K.metal, ROUGE); S.poutre(V(0, arc((z + q) / 2), (z + q) / 2), V(X, arc(q), q), .26, .30, K.metal, ROUGE); } });
    // Piles et culées en béton
    for (const z of [z0 - 3, z1 + 3]) { const y = Y(z), bas = sol(z) - 4; for (const s of [-1, 1]) { S.cylindre(s * X, bas, z, 2.9, 2.0, y - 14 - bas, K.beton, BET, 12, false); S.boite(s * X, y - 14.4, z, 5, 2.6, 6.4, K.beton, BET); S.boite(s * 8.4, y - 11.8, z + (z < zm ? -1.6 : 1.6), 1.7, 9.8, 1.7, K.beton, BET, "argd"); } S.boite(0, y - 13.6, z, 17, 1.5, 2.2, K.beton, BET); S.boite(0, y - 2.7, z + (z < zm ? -1.6 : 1.6), 20.5, 1.0, 2.2, K.beton, BET); }
    for (const [z, s] of [[-3.2, -1], [L + 3.2, 1]]) { const y = Y(z), bas = Math.min(sol(borner(z, 6, L - 6)), y - 9) - 3; S.boite(0, bas, z, 19.4, y - .45 - bas, 6.2, K.beton, BET, "argd"); for (const c of [-1, 1]) { S.boite(c * 9.45, y - 7, z + s * 5, .6, 7.35, 17, K.beton, BET); S.boite(c * 9.45, y + .3, z - s * 2.4, 1.0, 1.25, 1.6, K.pierre, [1, 1, 1]); S.boite(c * 9.45, y + 1.55, z - s * 2.4, 1.25, .16, 1.85, K.beton, BET); } }

    // Détails, affichés seulement de près
    const G = 7.32; // position de la glissière
    for (const s of [-1, 1]) {
      const deb = -26, fin = L + 26; // la glissière déborde sur les deux rives
      for (let z = deb; z <= fin + .1; z += 4) D.boite(s * G + s * .09, (z < 0 || z > L ? Terrain.relief(...Object.values(monde(z, s * G))) - .5 : Y(z)), z, .10, (z < 0 || z > L ? Y(z) + .74 - Terrain.relief(...Object.values(monde(z, s * G))) + .5 : .78), .14, Bati.LISSE, GRIS);
      for (let z = deb; z < fin - .1; z += 4) { const a = Y(z), b = Y(z + 4); for (const [h0, h1, x0, x1] of [[.46, .56, 0, -.06], [.56, .62, -.06, 0], [.62, .68, 0, -.06], [.68, .80, -.06, 0]]) { const p = [V(s * (G + x0), a + h0, z), V(s * (G + x0), b + h0, z + 4), V(s * (G + x1), b + h1, z + 4), V(s * (G + x1), a + h1, z)]; if (s > 0) p.reverse(); D.quad(...p, Bati.LISSE, ACIER, [0, 0, 4, .1]); } D.boite(s * (G - .065), a + .55, z + 2, .012, .12, .05, Bati.LAMPE, s > 0 ? [.55, .07, .03] : [.5, .45, .38], s > 0 ? "g" : "d"); }
      for (let i = 0; i < n; i++) { const a = i * e, b = a + e, ya = Y(a) + .34, yb = Y(b) + .34, x = s * 9.42; D.poutre(V(x, ya + 1.0, a), V(x, yb + 1.0, b), .10, .07, K.metal, GRIS); D.poutre(V(x, ya + .12, a), V(x, yb + .12, b), .05, .05, K.metal, GRIS); for (let k = 0; k < 4; k++) { const z = a + k * e / 4, y = melange(ya, yb, k / 4); D.boite(x, y, z, .08, 1.0, .08, K.metal, GRIS, "argd"); for (let q = 1; q < 7; q++) D.boite(x, y + .12, z + q * e / 28, .022, .88, .022, Bati.LISSE, GRIS, "ad"); } }
      // Lampadaires, un sur deux de chaque côté
      for (let z = 14 + (s > 0 ? 16 : 0); z < L; z += 32) lampadaire(D, s * 8.9, Y(z) + .16, z, -s, materiau);
    }
    for (const z of [.4, 26, L - 26, L - .4]) { D.boite(0, Y(z) - .01, z, 2 * W + .5, .032, .34, Bati.LISSE, [.10, .10, .105], "har"); for (let k = -16; k <= 16; k++) D.boite(k * .39, Y(z) + .022, z + (k % 2 ? .05 : -.05), .20, .008, .24, K.metal, [.42, .43, .45], "h"); } // joints de dilatation
    for (const [z, r] of [[-7, Math.PI], [L + 7, 0]]) { const y = Terrain.relief(...Object.values(monde(z, r ? 10.4 : -10.4))); D.pousser(r ? 10.4 : -10.4, 0, z, r); D.boite(-1.0, y - .4, 0, .09, 3.0, .09, Bati.LISSE, GRIS); D.boite(1.0, y - .4, 0, .09, 3.0, .09, Bati.LISSE, GRIS); D.boite(0, y + 1.5, .06, 2.7, .95, .05, Bati.LISSE, [.30, .16, .07]); Ville.panneau(D, "pont", 0, y + 1.975, .095, 2.56, .82); D.tirer(); }
    function monde(z, x) { const c = Math.cos(P0.cap), s = Math.sin(P0.cap); return { x: P0.x + x * c + z * s, z: P0.z - x * s + z * c }; }

    groupe = new THREE.Group(); const a = S.mesh(materiau), b = details = D.mesh(materiau); a.layers.enable(1); groupe.add(a, b); scene.add(groupe); const c = monde(L / 2, 0); milieu = V(c.x, Y(L / 2), c.z);
    // Chocs : glissières de chaque côté, sur toute la longueur
    for (const s of [-1, 1]) for (let z = -26; z < L + 26 - .1; z += 6) { const l = Math.min(6, L + 26 - z), q = monde(z + l / 2, s * (G + .22)); Vegetation.ajouterBoite({ x: q.x, z: q.z, cap: P0.cap, L: l / 2 + .05, l: .22, y: Y(z), mur: true }); }
    return { S: S.triangles, D: D.triangles };
  }
  // Mât avec crosse et lanterne ; sens : côté de la route
  function lampadaire(b, x, y, z, sens, _, h = 7.6, porte = 2.1) {
    const M = [.10, .11, .115], K = Bati.K; b.cylindre(x, y, z, .15, .13, .5, Bati.LISSE, M, 8, false); b.cylindre(x, y + .5, z, .085, .06, h - 1.3, Bati.LISSE, M, 8, false);
    const c = new THREE.QuadraticBezierCurve3(V(x, y + h - .8, z), V(x, y + h + .1, z), V(x + sens * porte, y + h, z)); b.fil(c.getPoints(6), .045, Bati.LISSE, M, 5); b.boite(x + sens * (porte + .2), y + h - .07, z, .78, .11, .26, Bati.LISSE, M); b.boite(x + sens * (porte + .22), y + h - .10, z, .56, .03, .18, Bati.LAMPE, [1, .82, .55], "bargd");
  }
  function suivre(camera) { if (!groupe) return; const d = Math.hypot(camera.position.x - milieu.x, camera.position.z - milieu.z); groupe.visible = d < 1500; details.visible = d < 330; }
  return { creer, suivre, lampadaire };
})();
