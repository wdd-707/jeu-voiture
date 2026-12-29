// Arbres, cactus, buissons, rochers et herbe.
// Près de la caméra : vrais modèles 3D. Au loin : une image de l'arbre, bien moins coûteuse.
const Vegetation = (() => {
  const objets = []; // tout ce qui a une position : { type, x, y, z, e (échelle), a (angle), r (rayon de choc), h }
  const cases = new Map(), CASE = 16, cle = (x, z) => Math.floor(x / CASE) * 10007 + Math.floor(z / CASE);
  const TYPES = ["sapin", "sapin2", "feuillu", "feuillu2", "cactus", "buisson", "arbuste", "rocher", "rocher2", "sapinN", "sapinN2", "givre", "arbusteN", "rocherN", "rocherN2", "souche"];

  function placer() {
    const al = Bruit.alea(REGLAGES.monde.graine * 991), D = REGLAGES.monde.demi - 6;
    let relief = Terrain.reliefAncien; // la carte d'origine est replantée à l'identique
    const pente = (x, z) => Math.hypot(relief(x + 2, z) - relief(x - 2, z), relief(x, z + 2) - relief(x, z - 2)) / 4;
    const ajouter = (type, x, z, e, r, h, masse) => objets.push({ type, x, z, masse, y: Terrain.relief(x, z) - 0.12, e, a: al() * 6.283, r, h, teinte: 0.8 + al() * 0.4 });
    for (let gz = -D; gz < D; gz += 8.5) for (let gx = -D; gx < D; gx += 8.5) {
      const x = gx + (al() - 0.5) * 8, z = gz + (al() - 0.5) * 8, c = al(), k = al(), e = al();
      const dr = Terrain.distanceCircuit(x, z), des = Terrain.desert(x, z), p = pente(x, z);
      if (dr < 13.5 || p > 0.75) continue;
      if (des < 0.5) {
        const dens = lisse(-0.22, 0.20, Bruit.fbm(x / 120, z / 120, 3, 88)) * (1 - des * 1.7);
        if (c < dens * 0.66 + 0.03) {
          const sap = Bruit.valeur(x / 150, z / 150, 99) > -0.15 ? 0.86 : 0.22;
          if (k < sap) ajouter(al() < 0.55 ? "sapin" : "sapin2", x, z, 0.7 + e * 0.75, 0.42, 14 * (0.7 + e * 0.75));
          else ajouter(al() < 0.55 ? "feuillu" : "feuillu2", x, z, 0.75 + e * 0.55, 0.42, 10 * (0.75 + e * 0.55));
        } else if (c > 0.985) ajouter("rocher", x, z, 0.6 + e * 1.1, 1.0 * (0.6 + e * 1.1), 0);
        else if (c > 0.80 && dens > .12) ajouter("arbuste", x, z, 0.65 + e * 0.9, 0, 0); else if (c > .95) ajouter("arbuste", x, z, .6 + e * .5, 0, 0);
      } else {
        if (c < 0.016) ajouter("cactus", x, z, 0.75 + e * 0.6, 0.38, 0, 420);
        else if (c < 0.12) ajouter("buisson", x, z, 0.5 + e * 0.6, 0, 0);
        else if (c < 0.145) { const t = 0.4 + e * e * 2.6; ajouter(k < 0.5 ? "rocher" : "rocher2", x, z, t, t * 1.0, 0); }
      }
    }
    const gardes = objets.filter(o => o.z > -545 && Terrain.distanceRoute(o.x, o.z) > 12.5); objets.length = 0; objets.push(...gardes);
    relief = Terrain.relief; planterNord(Bruit.alea(REGLAGES.monde.graine * 1777), pente);
    for (const o of objets) if (o.r > 0) ajouterObstacle(o);
    return objets;
  }
  const planter = (type, x, z, e, r = .42, teinte = 1, c = null, h = { sapin: 14, sapin2: 15.5, sapinN: 14, sapinN2: 15.5, feuillu: 10, feuillu2: 12, givre: 10 }[type] || 0) => { const o = { type, x, z, y: Terrain.sol(x, z) - .12, e, a: (x * 7.3 + z * 3.1) % 6.283, r, h: h * e, teinte, c }; objets.push(o); if (r > 0) ajouterObstacle(o); return o; };
  // L'extension : forêt mélangée au sud de la gorge, sapins enneigés au nord, prairies autour de la ville.
  function planterNord(al, pente) {
    const D = REGLAGES.monde.demi - 6, ajouter = (type, x, z, e, r, h, enfonce = .12) => objets.push({ type, x, z, y: Terrain.relief(x, z) - enfonce, e, a: al() * 6.283, r, h, teinte: 0.8 + al() * 0.4 });
    for (let gz = Terrain.Z0 + 6; gz < -545; gz += 8.5) for (let gx = -D; gx < D; gx += 8.5) {
      const x = gx + (al() - .5) * 8, z = gz + (al() - .5) * 8, c = al(), k = al(), e = al(), dr = Terrain.distanceRoute(x, z), y = Terrain.relief(x, z); if (z > -545 || dr < 13.5 || y < Terrain.GLACE + 3 || Terrain.ville(x, z) > .03) continue;
      const p = pente(x, z); if (p > .85) continue; const n = Terrain.neige(x, z), des = Terrain.desert(x, z), clair = lisse(10, 90, Terrain.loinVille(x, z));
      const dens = lisse(-.26, .16, Bruit.fbm(x / 120, z / 120, 3, 88)) * (.25 + .75 * clair) * (1 - lisse(95, 150, y + Bruit.valeur(x / 40, z / 40, 3) * 18)) * (1 - des) * (1 - lisse(.5, .85, p));
      if (n > .45) {
        if (c < dens * .60 + .012) { const E = .68 + e * .75; if (k < .90) ajouter(al() < .58 ? "sapinN" : "sapinN2", x, z, E, .42, 14 * E); else ajouter("givre", x, z, .7 + e * .5, .4, 10 * (.7 + e * .5)); }
        else if (c > .982) ajouter(k < .5 ? "rocherN" : "rocherN2", x, z, .5 + e * e * 2, .5 + e * e * 2, 0);
        else if (c > .966 && y > 90) ajouter("rocherN2", x, z, .8 + e * 2.4, .8 + e * 2.4, 0);
        else if (c > .86 && y < 120) ajouter("arbusteN", x, z, .55 + e * .7, 0, 0);
        else if (c > .851 && dens > .3) { ajouter("souche", x, z, .8 + e * .4, .5, 0, -.12); const o = objets[objets.length - 1]; for (const q of [-1.7, 1.7]) ajouterObstacle({ x: x + Math.cos(o.a) * q * o.e, z: z - Math.sin(o.a) * q * o.e, r: .45 }); }
      } else if (des > .5) { if (c < .08) ajouter("buisson", x, z, .5 + e * .6, 0, 0); else if (c < .1) ajouter("rocher", x, z, .4 + e * e * 2, .4 + e * e * 2, 0); }
      else if (c < dens * .60 + .02) { const mel = n > .12 && al() < n * 1.6; if (k < .72) ajouter(mel ? "sapinN2" : al() < .55 ? "sapin" : "sapin2", x, z, .7 + e * .75, .42, 14 * (.7 + e * .75)); else ajouter(mel ? "givre" : al() < .55 ? "feuillu" : "feuillu2", x, z, .75 + e * .55, .42, 10 * (.75 + e * .55)); }
      else if (c > .985) ajouter("rocher", x, z, .5 + e, .5 + e, 0); else if (c > .86) ajouter("arbuste", x, z, .6 + e * .8, 0, 0);
    }
  }
  function ajouterObstacle(o) { const c = cle(o.x, o.z); if (!cases.has(c)) cases.set(c, []); cases.get(c).push(o); }
  // Obstacle rectangulaire (mur, bâtiment, voiture garée) : { x, z, cap, L (demi-longueur), l (demi-largeur), y, mur }. Rangé dans toutes les cases qu'il touche.
  function ajouterBoite(o) { o.boite = true; const s = Math.abs(Math.sin(o.cap)), c = Math.abs(Math.cos(o.cap)), ex = o.L * s + o.l * c, ez = o.L * c + o.l * s; for (let i = Math.floor((o.x - ex) / CASE); i <= Math.floor((o.x + ex) / CASE); i++) for (let j = Math.floor((o.z - ez) / CASE); j <= Math.floor((o.z + ez) / CASE); j++) { const k = i * 10007 + j; if (!cases.has(k)) cases.set(k, []); cases.get(k).push(o); } return o; }
  let tour = 0;
  function obstacles(x, z, f) {
    tour++; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = cases.get(cle(x + a * CASE, z + b * CASE)); if (l) for (const o of l) { if (o.boite) { if (o.vuAu === tour) continue; o.vuAu = tour; } f(o); } }
  }

  // Objets en mouvement : un cactus renversé tombe, un arbre percuté vibre.
  const animes = new Set(), axe = new THREE.Vector3(), Qa = new THREE.Quaternion(); let rafraichir = false;
  function renverser(o, dx, dz, v) { if (o.surChoc) { o.tombe = true; o.surChoc(dx, dz, v); return; } o.tombe = true; o.anim = { t: 0, dx, dz, angle: 0, w: borner(v * 0.16, 0.8, 4), chute: true }; animes.add(o); }
  function secouer(o, dx, dz, force) { if (!o.type) return; o.anim = { t: 0, dx, dz, angle: 0, a: borner(force * 0.0032, 0.004, 0.05) }; animes.add(o); }
  function animer(dt) {
    for (const o of animes) { const a = o.anim; a.t += dt;
      if (a.chute) { a.w += Math.sin(a.angle + 0.12) * 4.2 * dt; a.angle += a.w * dt; if (a.angle > 1.5) { a.angle = 1.5; a.w *= -0.18; if (Math.abs(a.w) < 0.25) animes.delete(o); } }
      else { a.angle = a.a * Math.exp(-a.t * 2.6) * Math.sin(a.t * 17); if (a.t > 2.2) { a.angle = 0; animes.delete(o); } }
      rafraichir = true; if (o.loin && !animes.has(o)) { o.loin.setMatrixAt(o.rang, matrice(o)); o.loin.instanceMatrix.needsUpdate = true; } }
  }

  // ---------- Images de branches, dessinées au démarrage ----------
  function toile(l, h, dessin) {
    const c = document.createElement("canvas"); c.width = l; c.height = h; dessin(c.getContext("2d"), l, h);
    // On étale la couleur sous les zones transparentes, pour éviter un liseré noir.
    const g = c.getContext("2d"); g.globalCompositeOperation = "destination-over"; g.globalAlpha = 0.012; g.fillStyle = "#33401d"; g.fillRect(0, 0, l, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const al = Bruit.alea(4242);
  // Sapin : à gauche un rameau vu du dessus, à droite le rideau d'aiguilles qui pend sous la branche.
  const imageSapin = (neige = 0) => toile(1024, 1024, (g, l, h) => {
    const al = Bruit.alea(neige ? 4243 : 4242), blanc = (x, y, r, v) => { g.fillStyle = `hsla(${212 - v * 8},${26 - v * 14}%,${76 + v * 20}%,${.62 + v * .36})`; g.beginPath(); g.ellipse(x, y, r, r * (.55 + v * .3), v * 3, 0, 6.3); g.fill(); };
    const aig = (x, y, a, L, v) => { g.strokeStyle = `hsl(${104 + v * 30},${15 + v * 11}%,${15 + v * 19}%)`; g.lineWidth = 2.1 + v * .9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); };
    const brin = (x0, y0, a, L, long, courbe, clair) => { // petite tige garnie d'aiguilles serrées, plus claires au bout
      let x = x0, y = y0; const n = Math.round(L / 3.1); for (let i = 0; i < n; i++) { const t = i / n; a += courbe / n; const X = x + Math.cos(a) * 3.1, Y = y + Math.sin(a) * 3.1; g.strokeStyle = "#3b2a1c"; g.lineWidth = 3.4 * (1 - t) + 1; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); x = X; y = Y;
        for (const c of [-1, 1]) for (let q = 0; q < 2; q++) aig(x, y, a + c * (.55 + al() * .55), long * (.75 + al() * .45) * (1 - t * .45), borner(al() * .55 + t * .35 * clair, 0, 1)); }
      if (neige) { x = x0; y = y0; const dessus = clair >= 1 ? .97 : .55; for (let i = 0; i < n * .8; i++) { const t = i / (n * .8), X = x0 + Math.cos(a - courbe * .5) * L * t, Y = y0 + Math.sin(a - courbe * .5) * L * t; if (al() < dessus * neige) { const e = clair >= 1 ? 1 : .7; blanc(X + (al() - .5) * long * .7, Y + (al() - .5) * long * .7, long * (.20 + al() * .30) * (1.1 - t * .6) * e, al()); if (al() < .3) blanc(X + (al() - .5) * long * 1.1, Y + (al() - .5) * long * 1.1, long * (.10 + al() * .14) * (1 - t * .5), al()); }; } }
    };
    const W = l / 2, cx = W / 2; // rameau
    for (let i = 0; i < 21; i++) { const t = i / 21, y = h * (.985 - t * .90), R = W * .47 * Math.pow(1 - t, .62) * (.72 + al() * .34) + 14; for (const c of [-1, 1]) { const a = -Math.PI / 2 + c * (1.02 - t * .30 + (al() - .5) * .22); brin(cx, y, a, R, 19, -c * .35, 1); if (R > 90) for (const f of [.42, .70]) { const X = cx + Math.cos(a) * R * f, Y = y + Math.sin(a) * R * f; for (const e of [-1, 1]) brin(X, Y, a + e * .75, R * .30, 16, 0, 1); } } }
    brin(cx, h, -Math.PI / 2, h * .97, 20, 0, 1);
    g.save(); g.beginPath(); g.rect(W + 4, 0, W - 4, h); g.clip(); // rideau
    for (let i = 0; i < 27; i++) { const x = W + 14 + (i + al() * .8) / 27 * (W - 28), t = Math.abs((x - W) / W - .32), L = h * (.80 - t * .75) * (.55 + al() * .5); brin(x, 6, Math.PI / 2 + (al() - .5) * .30, L, 17, (al() - .5) * .3, .8); if (L > 160) for (const f of [.3, .55]) brin(x, 6 + L * f, Math.PI / 2 + (al() < .5 ? -1 : 1) * .55, L * .32, 15, 0, 1); }
    g.restore(); g.strokeStyle = "#33251a"; g.lineWidth = 9; g.beginPath(); g.moveTo(W + 6, 8); g.lineTo(l - 40, 8); g.stroke();
  });
  // Arbre d'hiver : deux rameaux nus couverts de givre.
  const imageGivre = () => toile(1024, 1024, (g, l, h) => { const al = Bruit.alea(991);
    for (const m of [0, 1]) { const W = l / 2, cx = W * (m + .5); g.save(); g.beginPath(); g.rect(W * m + 3, 0, W - 6, h); g.clip();
      const tige = (x, y, a, L, ep, niv) => { const n = Math.max(3, Math.round(L / 26)), k = (al() - .5) * .9; for (let i = 0; i < n; i++) { const t = i / n; a += k / n + (al() - .5) * .22; const X = x + Math.cos(a) * L / n, Y = y + Math.sin(a) * L / n, e = Math.max(2.2, ep * (1 - t * .7)); g.lineCap = "round"; g.strokeStyle = `hsl(28,${12 + al() * 8}%,${17 + al() * 8}%)`; g.lineWidth = e; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); g.strokeStyle = `hsla(208,22%,${84 + al() * 12}%,.9)`; g.lineWidth = Math.max(1.6, e * .62); g.beginPath(); g.moveTo(x, y - e * .42); g.lineTo(X, Y - e * .42); g.stroke(); x = X; y = Y;
          if (niv < 4 && al() < [.95, .85, .75, .55][niv]) tige(x, y, a + (al() < .5 ? 1 : -1) * (.42 + al() * .55), L * (.34 + al() * .16) * (1.2 - t * .5), ep * .55, niv + 1); } };
      tige(cx, h - 2, -Math.PI / 2, h * .82, 11, 0); tige(cx, h * .86, -Math.PI / 2 - .6, h * .42, 8, 1); tige(cx, h * .80, -Math.PI / 2 + .6, h * .42, 8, 1); g.restore(); } });
  // Feuillus : deux rameaux ramifiés, avec de vraies feuilles pointues à deux tons, réparties le long des tiges.
  const imageFeuilles = () => toile(1024, 1024, (g, l, h) => {
    const feuille = (x, y, a, L, v) => {
      const H = 78 + v * 14 + (al() - .5) * 14, S = 22 + v * 13, li = 14 + v * 19; g.save(); g.translate(x, y); g.rotate(a);
      for (const c of [-1, 1]) { g.fillStyle = `hsl(${H},${S}%,${li + c * 2.6}%)`; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * .22, c * L * .40, L * .66, c * L * .34, L, 0); g.closePath(); g.fill(); }
      g.strokeStyle = `hsla(${H - 6},30%,${li + 13}%,.55)`; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.lineTo(L * .92, 0); g.stroke(); g.restore();
    };
    for (const m of [0, 1]) { const W = l / 2, cx = W * (m + .5), F = [];
      const tige = (x, y, a, L, ep, niv) => { const n = Math.max(3, Math.round(L / 34)), k = (al() - .5) * .8; for (let i = 0; i < n; i++) { const t = i / n; a += k / n + (al() - .5) * .14; const X = x + Math.cos(a) * L / n, Y = y + Math.sin(a) * L / n; g.strokeStyle = "#3d2f22"; g.lineWidth = Math.max(1, ep * (1 - t * .7)); g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); x = X; y = Y;
          if (niv < 2 && i > 0 && al() < (niv ? .20 : .72)) tige(x, y, a + (i % 2 ? 1 : -1) * (.55 + al() * .45), L * (niv ? .34 : .28) * (1.25 - t * .6), ep * .5, niv + 1);
          if (niv > 0 || t > .45) for (const c of [-1, 1]) if (al() < .86) F.push([x, y, a + c * (.55 + al() * .75)]); } F.push([x, y, a]); };
      g.save(); g.beginPath(); g.rect(W * m + 3, 0, W - 6, h); g.clip(); tige(cx, h - 2, -Math.PI / 2, h * .80, 10, 0); tige(cx, h * .84, -Math.PI / 2 - .72, h * .22, 6, 1); tige(cx, h * .78, -Math.PI / 2 + .72, h * .22, 6, 1);
      F.sort(() => al() - .5); F.forEach(([x, y, a], i) => { const ex = x + Math.cos(a) * 60, ey = y + Math.sin(a) * 60; if (ex < W * m + 14 || ex > W * (m + 1) - 14 || ey < 10 || al() < .18) return; feuille(x, y, a, 44 + al() * 22, i / F.length * .60 + al() * .40); }); g.restore(); }
  });
  const imageBuisson = (givre = 0) => toile(256, 256, (g, l) => {
    const al = Bruit.alea(givre ? 733 : 4244);
    for (let i = 0; i < 150; i++) {
      const a = -Math.PI / 2 + (al() - 0.5) * 2.5, L = l * (0.45 + al() * 0.5), v = al();
      g.strokeStyle = givre && v > .3 ? `hsl(208,${14 + v * 10}%,${72 + v * 24}%)` : `hsl(${38 + v * 24},${22 + v * 16}%,${20 + v * 26}%)`; g.lineWidth = 1 + al() * 1.6; g.beginPath(); g.moveTo(l / 2 + (al() - 0.5) * 24, l);
      const x = l / 2 + Math.cos(a) * L * 0.55, y = l + Math.sin(a) * L; g.quadraticCurveTo(l / 2 + Math.cos(a) * L * 0.2, l + Math.sin(a) * L * 0.6, x, y); g.stroke();
      for (let k = 0; k < 4; k++) { const f = 0.45 + al() * 0.55, X = melange(l / 2, x, f), Y = melange(l, y, f); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + (al() - 0.5) * 34, Y - al() * 24); g.stroke(); }
    }
  });

  // ---------- Modèles ----------
  // Une « carte » : petit morceau de feuillage plié, avec des normales orientées vers l'extérieur.
  // Pour alléger avec la distance sans que ça se voie, une carte sur deux rétrécit pendant que l'autre s'élargit :
  // « ancre » est le point vers lequel la carte se contracte, « garde » son agrandissement (0 = elle disparaît).
  function cartes(liste, niv = 0) {
    const p = [], n = [], u = [], ind = [], an = [], ga = [], co = [], v = new THREE.Vector3(), k = new THREE.Vector3();
    for (const [rang, c] of liste.entries()) {
      // Niveau 0 : tout. Niveau 1 : une paire sur deux, élargie. Niveau 2 : une paire sur quatre, encore plus large.
      const paire = Math.floor(rang / 2), cime = c.cime, gA = cime ? 1 : c.boule ? 1.40 : c.rideau ? 1.45 : 1.55, gB = cime ? 1 : c.boule ? 1.36 : 1.45, dansA = cime || paire % 2 === 0, dansB = cime || paire % 4 === 0; if (niv === 1 && !dansA || niv === 2 && !dansB) continue;
      const garde = niv === 0 ? (dansA ? gA : 0) : niv === 1 ? (dansB ? gB : 0) : 1, taille = niv === 0 ? 1 : niv === 1 ? gA : gA * gB;
      const b = p.length / 3, m = niv ? 1 : c.plis || 2, z = c.zone || [0, 1], tn = c.ton || [1, 1, 1];
      for (let j = 0; j <= m; j++) for (let i = 0; i <= 1; i++) {
        const t = j / m; v.copy(c.o).addScaledVector(c.v, t).addScaledVector(c.u, i - 0.5); v.y -= c.chute * t * t;
        if (c.boule) k.copy(c.o).addScaledVector(c.v, 0.5); else { k.copy(c.o).addScaledVector(c.v, t); k.y -= c.chute * t * t; }
        an.push(k.x, k.y, k.z); ga.push(garde); if (niv) v.sub(k).multiplyScalar(taille).add(k);
        p.push(v.x, v.y, v.z); u.push(z[0] + (z[1] - z[0]) * i, c.envers ? 1 - t : t); { const o = c.ombre ? melange(c.ombre[0], c.ombre[1], t) : 1; co.push(tn[0] * o, tn[1] * o, tn[2] * o); }
        const q = c.n ? c.n(v) : v; n.push(q.x, q.y, q.z);
      }
      for (let j = 0; j < m; j++) { const a = b + j * 2; ind.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(co, 3)); if (niv < 2) { g.setAttribute("ancre", new THREE.Float32BufferAttribute(an, 3)); g.setAttribute("garde", new THREE.Float32BufferAttribute(ga, 1)); } g.setIndex(ind); return g;
  }
  function tronc(h, r0, r1, courbe = 0, cotes = 9, etages = 6) {
    const g = new THREE.CylinderGeometry(r1, r0, h, cotes, etages, true).translate(0, h / 2, 0), p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h, e = 1 + 0.7 * Math.pow(1 - t, 8); p.setXYZ(i, p.getX(i) * e + Math.sin(t * 3) * courbe, p.getY(i), p.getZ(i) * e + Math.sin(t * 2.2) * courbe); u.setXY(i, u.getX(i), u.getY(i) * h / 2.2); }
    g.computeVertexNormals(); return g;
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // Un tronçon de branche courbe et effilée, entre deux points.
  function branche(a, b, r0, r1, bosse, cotes = 6) { const c = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, .5).add(bosse), b), g = new THREE.TubeGeometry(c, 5, 1, cotes, false), p = g.attributes.position, q = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const t = Math.floor(i / (cotes + 1)) / 5; c.getPoint(t, q); const R = melange(r0, r1, t); p.setXYZ(i, q.x + (p.getX(i) - q.x) * R, q.y + (p.getY(i) - q.y) * R, q.z + (p.getZ(i) - q.z) * R); } return { g, c }; }
  function sapin(g0, H, large, clairseme = 0) {
    const a = Bruit.alea(g0), L = [], E = 21, bois = [tronc(H * .96, .27, .03)];
    for (let e = 0; e < E; e++) {
      const t = (e + a() * .5) / E, y = H * (.10 + .84 * t), prof = Math.pow(1 - t, .82) * (.90 + .18 * Math.sin(e * 2.1 + g0)), n = t < .35 ? 7 : t < .75 ? 6 : 5;
      for (let k = 0; k < n; k++) {
        if (a() < clairseme * (t < .4 ? 1 : .4)) continue; // quelques branches manquent, comme sur un vrai arbre
        const A = k / n * 6.283 + e * 2.4 + a() * .55, R = large * prof * (.72 + a() * .46) + .30, c = Math.cos(A), s = Math.sin(A), pente = .30 * t + .06 - (1 - t) * .16, v = .82 + a() * .34, ton = [v * (.94 + a() * .12), v, v * (.90 + a() * .22)];
        const o = V(c * .06, y, s * .06), dir = V(c * R, R * pente, s * R), nor = q => V(q.x * .95, .42 + t * .35 + (q.y - y) * .35, q.z * .95).normalize(), om = [.42 + t * .22, 1.10 + t * .12];
        L.push({ o, v: dir, u: V(-s, .10 * (a() - .5), c).multiplyScalar(R * .80 + .26), chute: R * .26, zone: [.004, .496], plis: 3, ton, ombre: om, n: nor });
        if (t < .86) { const H2 = R * .46 + .16, o2 = o.clone().addScaledVector(dir, .10); // rideau vertical sous la branche : l'arbre reste touffu vu de côté
          L.push({ rideau: true, o: o2.clone().addScaledVector(dir, .46), v: V((a() - .5) * .2, -H2, (a() - .5) * .2), u: dir.clone().multiplyScalar(.95), chute: 0, zone: [.505, .995], envers: true, plis: 1, ton: ton.map(x => x * .84), ombre: [.86 + t * .2, .74 + t * .2], n: nor }); }
      }
    }
    for (let k = 0; k < 4; k++) { const A = k * .785, c = Math.cos(A), s = Math.sin(A); L.push({ cime: true, o: V(0, H * .84, 0), v: V(0, H * .185, 0), u: V(c, 0, s).multiplyScalar(1.05), chute: 0, zone: [.004, .496], ton: [1, 1.05, 1], n: () => V(0, 1, 0) }); }
    return { bois: THREE.mergeGeometries(bois), feuilles: cartes(L), boisS: tronc(H * .94, .27, .04, 0, 5, 2), feuillesS: cartes(L, 1), bois2: tronc(H * .94, .30, .05, 0, 3, 1), feuilles2: cartes(L, 2) };
  }
  // Feuillu : le tronc se divise en grosses branches, puis en branches fines qui portent les rameaux.
  function feuillu(g0, H, R, elance = 1) {
    const a = Bruit.alea(g0), L = [], gros = [], fin = [], pied = H * (.24 + a() * .08), tete = V((a() - .5) * .5, H * .60, (a() - .5) * .5), centre = V(tete.x * .6, H * .64, tete.z * .6), rayV = H * .36 * elance;
    const t0 = branche(V(0, -.3, 0), tete, .23, .09, V((a() - .5) * .5, 0, (a() - .5) * .5), 9); { const p = t0.g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 1.2) { const e = 1 + .55 * Math.pow(1 - Math.max(0, y) / 1.2, 3); p.setX(i, p.getX(i) * e); p.setZ(i, p.getZ(i) * e); } } } gros.push(t0.g);
    const rameau = (o, dir, t) => { // un bouquet : deux ou trois cartes croisées dans le sens de la branche
      const n = 3; for (let k = 0; k < n; k++) { const d = dir.clone().add(V(a() - .5, (a() - .35) * .9, a() - .5).multiplyScalar(.85)).normalize(), T = t * (.85 + a() * .4), v = d.multiplyScalar(T), u = V(a() - .5, a() - .5, a() - .5).cross(v).normalize().multiplyScalar(T * .66), prof = borner(o.clone().add(v).sub(centre).divide(V(R, rayV, R)).length(), 0, 1.15), val = .80 + a() * .38, chaud = a();
        const m = a() < .5 ? 0 : 1; L.push({ boule: true, o: o.clone().addScaledVector(v, -.12), v, u, chute: T * .16, zone: [m * .5 + .004, m * .5 + .496], ton: [val * (.90 + chaud * .26), val, val * (.80 + chaud * .10)], ombre: [.20 + .42 * prof, .42 + .62 * prof], n: q => q.clone().sub(centre).multiply(V(1 / R, .8 / rayV, 1 / R)).add(V(0, .35, 0)).normalize() }); } };
    const N = 7; for (let k = 0; k < N; k++) {
      const A = k * 2.4 + a() * .6, h = k / (N - 1), dep = t0.c.getPoint(borner((pied + (H * .56 - pied) * h) / (H * .60), 0, .97)), ray = R * (.95 - .55 * h * h) * (.72 + a() * .32), fi = centre.clone().add(V(Math.cos(A) * ray * .80, rayV * (-.42 + 1.18 * h + (a() - .5) * .25), Math.sin(A) * ray * .80));
      const B = branche(dep, fi, 0.085 - .035 * h, .026, V(0, -.35 + a() * .5, 0), 6); gros.push(B.g); rameau(fi, fi.clone().sub(dep).normalize(), 1.45);
      for (let q = 0; q < 8; q++) { const t = .26 + q * .098 + a() * .04, p = B.c.getPoint(t), A2 = A + (q % 2 ? 1 : -1) * (.75 + a() * .6), l = R * .34 * (.75 + a() * .5), f2 = p.clone().add(V(Math.cos(A2) * l, l * (.15 + a() * .75), Math.sin(A2) * l)); fin.push(branche(p, f2, .035, .012, V(0, .08, 0), 4).g); const d = f2.clone().sub(p).normalize(); rameau(f2, d, 1.25); if (a() < .8) rameau(p.clone().lerp(f2, .5), d, 1.10); }
    }
    for (let k = 0; k < 12; k++) { const A = a() * 6.28, q = a() * .62; rameau(centre.clone().add(V(Math.cos(A) * R * q, rayV * (.62 + a() * .22), Math.sin(A) * R * q)), V(Math.cos(A) * .5, 1, Math.sin(A) * .5), 1.3); }
    return { bois: THREE.mergeGeometries([...gros, ...fin].map(g => g.index ? g.toNonIndexed() : g)), feuilles: cartes(L), boisS: THREE.mergeGeometries(gros.map(g => g.index ? g.toNonIndexed() : g)), feuillesS: cartes(L, 1), bois2: tronc(H * .72, .24, .08, .1, 4, 2), feuilles2: cartes(L, 2) };
  }
  function arbuste(g0) { // sous-bois : boule basse de rameaux
    const a = Bruit.alea(g0), L = []; for (let k = 0; k < 16; k++) { const A = k * 2.4, i = .35 + a() * .75, d = V(Math.cos(A) * Math.cos(i), Math.sin(i), Math.sin(A) * Math.cos(i)), T = .85 + a() * .55, v = d.multiplyScalar(T), m = k % 2, w = .75 + a() * .4; L.push({ boule: true, o: V(Math.cos(A) * .12, -.05, Math.sin(A) * .12), v, u: V(-Math.sin(A), (a() - .5) * .5, Math.cos(A)).multiplyScalar(T * .62), chute: .12, zone: [m * .5 + .004, m * .5 + .496], ton: [w, w, w * .85], ombre: [.30, 1], n: q => V(q.x, .7, q.z).normalize() }); }
    return cartes(L);
  }
  function cactus(tours = 24) {
    const parts = [], cote = (h, r) => { const g = new THREE.CapsuleGeometry(r, h, tours > 12 ? 4 : 2, tours).translate(0, h / 2 + r, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const e = 1 + 0.10 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 12); p.setX(i, p.getX(i) * e); p.setZ(i, p.getZ(i) * e); } g.computeVertexNormals(); return g; };
    parts.push(cote(4.0, 0.28).translate(0, -0.3, 0));
    for (const [y, c, h] of [[1.5, 1, 1.4], [2.1, -1, 1.1]]) {
      parts.push(cote(0.62, 0.17).rotateZ(-c * Math.PI / 2).translate(c * 0.05, y, 0), cote(h, 0.18).translate(c * 0.86, y - 0.18, 0));
    }
    return THREE.mergeGeometries(parts);
  }
  function rocher(g0, detail = 6) {
    let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute("uv"); g.deleteAttribute("normal"); g = THREE.mergeVertices(g, 1e-4);
    const p = g.attributes.position, a = Bruit.alea(g0), plans = Array.from({ length: 15 }, () => ({ n: V(a() - 0.5, a() - 0.35, a() - 0.5).normalize(), d: 0.62 + a() * 0.3 }));
    for (let i = 0; i < p.count; i++) {
      const v = V(p.getX(i), p.getY(i), p.getZ(i));
      for (const q of plans) { const e = v.dot(q.n) - q.d; if (e > 0) v.addScaledVector(q.n, -e * 0.94); } // facettes taillées
      const b = Bruit.fbm(v.x * 3 + v.y * 1.7, v.z * 3 - v.y * 2.3, 4, g0); v.multiplyScalar(1.12 + b * 0.16); p.setXYZ(i, v.x * 1.25, v.y * 0.85 + 0.22, v.z);
    }
    g.computeVertexNormals(); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(p.count * 2), 2)); return g;
  }

  // ---------- Matériaux ----------
  const Q = { arbres: 50, loin: 230, allege: 1 }; // distances du réglage choisi, et part gardée par l'allègement automatique
  function alleger(f) { if (f !== Q.allege) { Q.allege = f; rafraichir = true; } }
  const PRES = { value: 50 }, MI = { value: 110 }, LOIN = { value: 230 }; // frontières : modèle complet, modèle allégé, image
  const couper = (s, test) => { s.uniforms.pres = PRES; s.uniforms.mi = MI; s.uniforms.loin = LOIN; s.vertexShader = s.vertexShader.replace("void main() {", "uniform float pres, mi, loin; void main() { float eloi = distance(instanceMatrix[3].xz, cameraPosition.xz);").replace("#include <project_vertex>", `#include <project_vertex>\n if (${test}) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`); };
  function feuillage(map, niveau = -1, neige = 0) {
    const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.38, side: THREE.DoubleSide, vertexColors: true });
    m.onBeforeCompile = s => {
      if (niveau === 2) couper(s, "eloi <= mi || eloi > loin");
      if (niveau === 0 || niveau === 1) { const bout = niveau ? "mi" : "pres"; couper(s, niveau ? "eloi <= pres || eloi > mi" : "eloi > pres"); s.vertexShader = s.vertexShader.replace("uniform float pres", "uniform float fogNear, fogFar; attribute vec3 ancre; attribute float garde; uniform float pres").replace("#include <begin_vertex>", "float mo = smoothstep(" + bout + " * 0.66, " + bout + " * 0.98, eloi); vec3 transformed = ancre + (position - ancre) * (garde > 0.5 ? mix(1.0, garde, mo) : 1.0 - mo); { float ph = instanceMatrix[3].x * .31 + instanceMatrix[3].z * .23, f = mix(.55, 1.5, fogNear) * (1.0 - smoothstep(pres * 0.6, pres, eloi)); transformed.xz += vec2(sin(fogFar * 1.1 + ph), cos(fogFar * .9 + ph)) * .0042 * position.y * f; transformed += vec3(sin(fogFar * 3.1 + ancre.x * 2.0 + ph), sin(fogFar * 2.6 + ancre.z * 2.3), cos(fogFar * 2.9 + ancre.y * 1.7)) * .020 * f; }"); }
      if (neige) s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n { float ny = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix)).y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.86, 0.94) * vColor.g, 0.50 * smoothstep(0.15, 0.85, ny + diffuseColor.g * 0.5)); }");
      s.fragmentShader = s.fragmentShader
        // Au loin, les feuilles deviennent plus fines qu'un pixel : on renforce leur opacité pour que l'arbre reste touffu.
        .replace("#include <alphatest_fragment>", "{ vec2 te = vMapUv * vec2(textureSize(map, 0)); vec2 a1 = dFdx(te), a2 = dFdy(te); diffuseColor.a *= 1.0 + 0.13 * max(0.0, 0.5 * log2(max(dot(a1, a1), dot(a2, a2)))); }\n#include <alphatest_fragment>")
        .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;")
        // Les feuilles laissent passer un peu de soleil quand on les voit à contre-jour.
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          vec3 sv = normalize((viewMatrix * vec4(DIR_SOLEIL, 0.0)).xyz); float contre = pow(max(dot(-normalize(vViewPosition), sv), 0.0), 3.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.10, 1.32, 0.50) * (contre * 0.9 + 0.06) * (1.0 - 0.93 * fogNear) * (1.0 - 0.95 * fogColor.r);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * ambiance(normalize(inverseTransformDirection(normal, viewMatrix)));`);
    };
    m.customProgramCacheKey = () => "feuillage" + niveau + (neige ? "n" : ""); return m;
  }
  function triplan(tex, neige = 0) { // roche projetée sur trois axes : pas de coutures
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    m.onBeforeCompile = s => {
      s.uniforms.cR = { value: tex.roche.c }; s.uniforms.nR = { value: tex.roche.n };
      s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform sampler2D cR, nR; void main() {")
        .replace("#include <map_fragment>", `vec3 N0 = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix)); vec3 w = pow(abs(N0), vec3(4.0)); w /= w.x + w.y + w.z; vec3 Q = vMonde / 3.4;
          vec3 cr = texture2D(cR, Q.zy).rgb * w.x + texture2D(cR, Q.xz).rgb * w.y + texture2D(cR, Q.xy).rgb * w.z; diffuseColor.rgb *= cr * cr * 1.15;${neige ? "float hn = smoothstep(0.30, 0.55, N0.y + (cr.g - 0.45) * 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.85, 0.92), hn);" : ""}`)
        .replace("#include <normal_fragment_maps>", `vec4 a1 = texture2D(nR, Q.zy), a2 = texture2D(nR, Q.xz), a3 = texture2D(nR, Q.xy);
          vec3 pn = vec3(0.0, a1.y - 0.5, a1.x - 0.5) * w.x + vec3(a2.x - 0.5, 0.0, a2.y - 0.5) * w.y + vec3(a3.x - 0.5, a3.y - 0.5, 0.0) * w.z;
          normal = normalize(normal + (viewMatrix * vec4(pn, 0.0)).xyz * 2.0); float creux = a1.w * w.x + a2.w * w.y + a3.w * w.z;`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          reflectedLight.indirectDiffuse *= creux; reflectedLight.indirectSpecular *= creux * 0.5;`);
    };
    m.customProgramCacheKey = () => "triplan" + neige; return m;
  }

  // Photographie d'un arbre, utilisée à grande distance.
  function photographier(rendu, geo, mats, H, L, blanc) {
    const s = new THREE.Scene(), c = new THREE.OrthographicCamera(-L / 2, L / 2, H, 0, 0.1, 60); c.position.set(0, 0, 30);
    geo.bois && s.add(new THREE.Mesh(geo.bois, new THREE.MeshBasicMaterial({ color: 0x4a382a })));
    s.add(new THREE.Mesh(geo.feuilles, new THREE.MeshBasicMaterial({ map: mats.map, alphaTest: 0.30, side: THREE.DoubleSide, vertexColors: true, color: blanc ? new THREE.Color(1.5, 1.6, 1.75) : 0xffffff })));
    const r = new THREE.WebGLRenderTarget(256, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2 });
    const ancienne = rendu.getClearColor(new THREE.Color()).clone(); rendu.setClearColor(0x1b2410, 0); rendu.setRenderTarget(r); rendu.clear(); rendu.render(s, c); rendu.setRenderTarget(null); rendu.setClearColor(ancienne, 1);
    return r.texture;
  }
  function materiauImage(map) {
    return new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, proche: { value: 80 }, amb: { value: new THREE.Color(0.62, 0.68, 0.78) }, fogNear: METEO, fogFar: HORLOGE, fogColor: HIVER }, fog: false, defines: { USE_FOG: "" },
      vertexShader: `uniform float proche; varying vec2 vUv; varying float vC; varying vec3 vT; attribute vec3 teinte; varying vec3 vMonde;
        void main(){ vec3 b = instanceMatrix[3].xyz; float e = length(instanceMatrix[1].xyz); vec3 v = b - cameraPosition; float l = length(v.xz); vec3 dr = normalize(vec3(-v.z, 0.0, v.x));
          vec3 p = b + (dr * position.x + vec3(0.0, position.y, 0.0)) * e; vUv = uv; vT = teinte; vMonde = p;
          vec2 s = normalize(vec2(${SOLEIL.x.toFixed(4)}, ${SOLEIL.z.toFixed(4)})); vC = dot(dr.xz, s) * (uv.x - 0.5) * 2.0 - dot(normalize(v.xz), s) * 0.55;
          gl_Position = l < proche ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `#include <fog_pars_fragment>
        uniform sampler2D map; uniform vec3 amb; varying vec2 vUv; varying float vC; varying vec3 vT;
        void main(){ vec4 t = texture2D(map, vUv); if (t.a < 0.30) discard; vec3 c = t.rgb / max(t.a, 0.5) * vT; float hh = vUv.y;
          float so = clamp(vC * 0.8 + 0.38, 0.0, 1.0) * (0.35 + 0.65 * hh);
          vec3 r = c * mix(amb * (0.32 + 0.55 * hh) + vec3(2.7, 2.15, 1.45) * so, vec3(0.235, 0.262, 0.290) * (0.45 + 0.75 * hh) + 0.12 * so, fogNear); r = mix(r, c * (vec3(0.44, 0.50, 0.57) * (0.45 + 0.70 * hh) + vec3(0.62, 0.58, 0.50) * so), fogColor.r);
          gl_FragColor = vec4(brumer(r, vMonde), 1.0); }`
    });
  }

  let proches = {}, loins = [], grandes = [], herbe = null, distance = 80;
  const M = new THREE.Matrix4(), Qr = new THREE.Quaternion(), Y = V(0, 1, 0), P = V(0, 0, 0), S = V(1, 1, 1), couleur = new THREE.Color();
  const teindre = o => o.c ? couleur.setRGB(o.c[0] * o.teinte, o.c[1] * o.teinte, o.c[2] * o.teinte) : couleur.setScalar(o.teinte), matrice = o => { Qr.setFromAxisAngle(Y, o.a); if (o.anim && o.anim.angle) Qr.premultiply(Qa.setFromAxisAngle(axe.set(o.anim.dz, 0, -o.anim.dx).normalize(), o.anim.angle)); return M.compose(P.set(o.x, o.y, o.z), Qr, S.setScalar(o.e)); };

  const images = [], niveaux = {}, ombres = {}, portee = t => t === "buisson" || t === "arbuste" || t === "arbusteN" ? 95 : Math.min(200, LOIN.value);
  function paquets(liste) { const p = new Map(); for (const o of liste) { const nord = o.z < -545, T = nord ? 512 : 256, c = nord + "," + Math.floor(o.x / T) + "," + Math.floor(o.z / T); if (!p.has(c)) p.set(c, []); p.get(c).push(o); } return p.values(); }
  // Un paquet trop lointain pour être distingué dans la brume n'est pas dessiné. Vu depuis la carte d'origine, rien n'y change.
  const lots = []; function lot(m, liste, max) { const c = m.boundingSphere; lots.push({ m, x: c.center.x, z: c.center.z, r: c.radius, max, nord: liste[0].z < -545 }); }
  function trier(camera) { const { x, z } = camera.position, sud = z > -545, brume = Math.max(METEO.value, HIVER.value.r); for (const l of lots) { const d = Math.hypot(l.x - x, l.z - z) - l.r; l.m.visible = (sud && !l.nord || d < l.max * (1 - .35 * brume)) && d < l.max * (.45 + .55 * Q.allege); if (l.miroir ??= l.m.layers.mask & 2) l.m.layers.mask = d < 260 ? 3 : 1; } }
  // Dans le reflet de la route, tous les arbres sont des images : invisible à l'œil, et bien plus rapide.
  function pourReflet(oui) { for (const m of images) m.uniforms.proche.value = oui ? 0 : LOIN.value; }

  function creer(rendu, scene, tex, q) {
    Q.arbres = q.arbres; Q.loin = q.loin; distance = PRES.value = q.arbres; MI.value = q.arbres * 2.2; LOIN.value = q.loin;
    const ecorce = new THREE.MeshLambertMaterial();
    ecorce.onBeforeCompile = s => { s.uniforms.cE = { value: tex.ecorce.c }; s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vU; void main() { vU = uv;");
      s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec2 vU; uniform sampler2D cE; void main() {").replace("#include <map_fragment>", "vec3 ec = texture2D(cE, vU * vec2(1.0, 0.8)).rgb; ec *= ec; diffuseColor.rgb *= mix(vec3(dot(ec, vec3(0.33))), ec, 0.55) * 0.62;").replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * ambiance(normalize(inverseTransformDirection(normal, viewMatrix)));"); };
    ecorce.customProgramCacheKey = () => "ecorce";
    const ecorces = [0, 1, 2].map(k => { const m = ecorce.clone(), f = ecorce.onBeforeCompile; m.onBeforeCompile = s => { couper(s, ["eloi > pres", "eloi <= pres || eloi > mi", "eloi <= mi || eloi > loin"][k]); f(s); s.vertexShader = s.vertexShader.replace("void main() { vU = uv;", "void main() {").replace("float eloi =", "vU = uv; float eloi ="); }; m.customProgramCacheKey = () => "ecorce" + k; return m; });
    const iS = imageSapin(), iF = imageFeuilles(), aiguilles = [0, 1, 2].map(k => feuillage(iS, k)), feuilles = [0, 1, 2].map(k => feuillage(iF, k)), brousse = feuillage(imageBuisson()), roche = triplan(tex);
    const iSN = imageSapin(1), iG = imageGivre(), aigN = [0, 1, 2].map(k => feuillage(iSN, k, 1)), givre = [0, 1, 2].map(k => feuillage(iG, k)), rocheN = triplan(tex, 1);
    const boisN = new THREE.MeshLambertMaterial({ color: 0x4a3a2c }); boisN.onBeforeCompile = s => { s.uniforms.cE = { value: tex.ecorce.c }; s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vU; void main() { vU = uv;"); s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec2 vU; uniform sampler2D cE; void main() {").replace("#include <map_fragment>", "vec3 N0 = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix)), ec = texture2D(cE, vU * vec2(2.0, 1.0)).rgb; diffuseColor.rgb = mix(ec * ec * 0.7, vec3(0.80, 0.85, 0.92), smoothstep(0.30, 0.55, N0.y + (ec.g - 0.3) * 0.5));").replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * ambiance(N0);"); }; boisN.customProgramCacheKey = () => "boisN";
    const vertCactus = new THREE.MeshStandardMaterial({ color: 0x5d6d3a, roughness: 0.8 });
    const arbres = { sapin: [sapin(3, 14, 2.9, .06), aiguilles, 14.6, 7.4], sapin2: [sapin(8, 15.5, 2.35, .22), aiguilles, 16, 7.4], feuillu: [feuillu(5, 10, 3.6), feuilles, 11.8, 11], feuillu2: [feuillu(12, 12, 2.9, 1.12), feuilles, 13.8, 11],
      sapinN: [sapin(31, 14, 2.9, .10), aigN, 14.6, 7.4], sapinN2: [sapin(18, 15.5, 2.25, .26), aigN, 16, 7.4], givre: [feuillu(25, 10, 3.3, 1.05), givre, 11.8, 11] };
    const touffe = []; for (let k = 0; k < 5; k++) { const A = k * 1.26, c = Math.cos(A), s = Math.sin(A); touffe.push({ o: V(c * 0.1, -0.05, s * 0.1), v: V(c * 0.35, 1.05, s * 0.35), u: V(-s, 0, c).multiplyScalar(1.4), chute: 0, n: () => V(c * 0.3, 1, s * 0.3).normalize() }); }
    const vegArb = arbuste(9), couche = () => { const t = tronc(6.4, .34, .22, .15, 10, 5).translate(0, -3.2, 0).rotateZ(Math.PI / 2 - .05).translate(0, .24, 0), b = [t]; for (const [x, a, l] of [[-1.2, .9, 1.1], [.6, -.7, .8], [1.9, 1.4, .6]]) b.push(branche(V(x, .3, 0), V(x + l * .5, .3 + l * Math.cos(a), l * Math.sin(a)), .07, .02, V(0, .1, 0), 5).g); return THREE.mergeGeometries(b); }, soucheG = couche(), autres = { arbusteN: [cartes(touffe), feuillage(imageBuisson(1), -1), cartes(touffe)], rocherN: [rocher(52), rocheN, rocher(52, 2)], rocherN2: [rocher(64), rocheN, rocher(64, 2)], souche: [soucheG, boisN, soucheG], arbuste: [vegArb, feuillage(iF, -1), vegArb], cactus: [cactus(), vertCactus, cactus(7)], buisson: [cartes(touffe), brousse, cartes(touffe)], rocher: [rocher(21), roche, rocher(21, 2)], rocher2: [rocher(37), roche, rocher(37, 2)] };

    const instances = (geo, mat, max, ombre = true) => { const m = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.castShadow = ombre; m.pres = 0;
      // Seuls les objets proches (rangés en premier) projettent une ombre.
      m.onBeforeShadow = () => { m.total = m.count; m.count = m.pres; }; m.onAfterShadow = () => { m.count = m.total; };
      m.receiveShadow = true; m.count = 0; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); scene.add(m); return m; };
    for (const t of TYPES) {
      if (arbres[t]) {
        const [g, mat, H, L] = arbres[t], cree = (ge, ma, max) => { const m = instances(ge, ma, max, false); m.onBeforeShadow = m.onAfterShadow = () => {}; return m; };
        // Trois niveaux de détail, remplis seulement avec les arbres que la caméra peut voir.
        niveaux[t] = [[cree(g.bois, ecorces[0], 160), cree(g.feuilles, mat[0], 160)], [cree(g.boisS, ecorces[1], 420), cree(g.feuillesS, mat[1], 420)], [cree(g.bois2, ecorces[2], 1300), cree(g.feuilles2, mat[2], 1300)]];
        // Les ombres ont leur propre liste (tous les arbres proches, même derrière la caméra), invisible à l'écran.
        const o1 = cree(q.msaa ? g.feuillesS : g.feuilles2, new THREE.MeshLambertMaterial({ map: mat[0].map, alphaTest: .38, side: THREE.DoubleSide }), 260), o2 = cree(q.msaa ? g.boisS : g.bois2, new THREE.MeshLambertMaterial(), 260); for (const m of [o1, o2]) { m.castShadow = true; m.receiveShadow = false; m.onBeforeShadow = () => { m.count = m.vrai || 0; }; m.onAfterShadow = () => { m.count = 0; }; } ombres[t] = [o1, o2];
        const liste = objets.filter(o => o.type === t), plan = new THREE.PlaneGeometry(L, H).translate(0, H / 2, 0);
        // Les images lointaines sont regroupées par carrés de 256 m, pour ignorer ceux qui sont hors champ.
        const im = materiauImage(photographier(rendu, g, mat[0], H, L, t.startsWith("sapinN"))); im.uniforms.proche.value = LOIN.value;
        for (const l of paquets(liste)) {
          const geo = plan.clone(), m = new THREE.InstancedMesh(geo, im, l.length), te = new Float32Array(l.length * 3);
          l.forEach((o, i) => { m.setMatrixAt(i, matrice(o)); teindre(o).toArray(te, i * 3); }); geo.setAttribute("teinte", new THREE.InstancedBufferAttribute(te, 3));
          m.computeBoundingSphere(); m.boundingSphere.radius += 6; m.layers.enable(1); scene.add(m); loins.push(m); lot(m, l, 1250); if (!images.includes(im)) images.push(im);
        }
      } else {
        const [g, base0, gLoin] = autres[t], mat = base0.clone(), f0 = base0.onBeforeCompile; mat.onBeforeCompile = (s, r) => { f0 && f0(s, r); s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\n if (distance(instanceMatrix[3].xz, cameraPosition.xz) >= ${portee(t).toFixed(1)}) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`); }; mat.customProgramCacheKey = () => "pres" + t + base0.customProgramCacheKey(); proches[t] = [instances(g, mat, 420)];
        // Au loin : une version simple, toujours présente. Plus rien n'apparaît d'un coup.
        const ml = base0.clone(), avant = base0.onBeforeCompile; ml.customProgramCacheKey = () => "loin" + t + base0.customProgramCacheKey();
        ml.onBeforeCompile = (s, r) => { avant && avant(s, r); s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
          if (distance(instanceMatrix[3].xz, cameraPosition.xz) < ${portee(t).toFixed(1)}) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`); };
        for (const l of paquets(objets.filter(o => o.type === t))) { const m = new THREE.InstancedMesh(gLoin, ml, l.length); l.forEach((o, i) => { m.setMatrixAt(i, matrice(o)); m.setColorAt(i, teindre(o)); o.loin = m; o.rang = i; }); m.computeBoundingSphere(); m.boundingSphere.radius += 6; scene.add(m); lot(m, l, t.startsWith("rocher") ? 620 : t.startsWith("arbuste") ? (q.rang ? 170 : 300) : 480); }
      }
    }
    if (q.herbe) creerHerbe(scene, q);
  }

  // L'herbe : des milliers de touffes placées par la carte graphique autour de la caméra.
  function creerHerbe(scene, q) {
    const p = [], n = [], ind = [], a = Bruit.alea(77);
    for (let b = 0; b < 9; b++) {
      const A = a() * 6.283, r = a() * 0.22, x = Math.cos(A) * r, z = Math.sin(A) * r, h = 0.22 + a() * 0.30, B = a() * 6.283, l = 0.013 + a() * 0.010, c = Math.cos(B) * l, s = Math.sin(B) * l, px = Math.cos(A) * h * 0.45, pz = Math.sin(A) * h * 0.45, k = p.length / 3;
      p.push(x - c, 0, z - s, x + c, 0, z + s, x + px * 0.35 - c * 0.7, h * 0.6, z + pz * 0.35 - s * 0.7, x + px * 0.35 + c * 0.7, h * 0.6, z + pz * 0.35 + s * 0.7, x + px, h, z + pz);
      for (let i = 0; i < 5; i++) n.push(0, 1, 0); ind.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
    }
    const T = q.herbe > 20000 ? 90 : q.herbe > 8000 ? 80 : 66, g = new THREE.InstancedBufferGeometry(), base = new Float32Array(q.herbe * 3);
    for (let i = 0; i < q.herbe; i++) base.set([a() * T, a() * T, a()], i * 3);
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ind); g.setAttribute("base", new THREE.InstancedBufferAttribute(base, 3)); g.instanceCount = q.herbe;
    const u = { hauteurs: { value: Terrain.imageHauteurs() }, masque: Terrain.uniformes.masque, masque2: Terrain.uniformes.masque2, temps: { value: 0 }, centre: { value: V(0, 0, 0) } };
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace("void main() {", `attribute vec3 base; uniform sampler2D hauteurs, masque, masque2; uniform float temps; uniform vec3 centre; varying vec2 vH;
        float hh(vec2 p){ vec2 f = (p - vec2(${Terrain.X0.toFixed(1)}, ${Terrain.Z0.toFixed(1)})) / ${REGLAGES.monde.maille.toFixed(1)}; ivec2 i = ivec2(floor(f)); vec2 r = fract(f);
          float a = texelFetch(hauteurs, i, 0).r, b = texelFetch(hauteurs, i + ivec2(1,0), 0).r, c = texelFetch(hauteurs, i + ivec2(0,1), 0).r, d = texelFetch(hauteurs, i + ivec2(1,1), 0).r;
          return r.x + r.y < 1.0 ? a + (b-a)*r.x + (c-a)*r.y : d + (c-d)*(1.0-r.x) + (b-d)*(1.0-r.y); }
        void main() {`).replace("#include <begin_vertex>", `
        const float T = ${T.toFixed(1)};
        vec2 b = base.xy + T * floor((centre.xz - base.xy) / T + 0.5);
        vec4 mq = textureLod(masque, ${Terrain.UV("b")}, 0.0);
        float bruit = fract(sin(dot(floor(b / 7.0), vec2(12.9, 78.2))) * 4375.5);
        float e = (1.0 - smoothstep(0.35, 0.62, mq.r + bruit * 0.12)) * smoothstep(0.05, 0.22, mq.a) * (1.0 - 0.72 * mq.b) * (0.65 + base.z * 0.8) * (0.7 + bruit * 0.6);
        e *= 1.0 - smoothstep(T * 0.34, T * 0.49, distance(b, centre.xz)); if (b.y < -760.0) { vec4 m2 = textureLod(masque2, ${Terrain.UV("b")}, 0.0); e *= (1.0 - smoothstep(0.2, 0.5, m2.r)) * mix(1.0, 0.55, m2.g); } if (e < 0.2) e = 0.0;
        float an = base.z * 40.0; mat2 ro = mat2(cos(an), -sin(an), sin(an), cos(an));
        vec3 transformed = position * e; transformed.xz = ro * transformed.xz;
        float vent = sin(temps * 1.9 + b.x * 0.25 + b.y * 0.17) * 0.6 + sin(temps * 4.3 + b.x * 0.9) * 0.25; transformed.xz += vec2(0.16, 0.10) * vent * transformed.y;
        vH = vec2(clamp(position.y * 2.4, 0.0, 1.0), base.z); transformed += vec3(b.x, hh(b) - 0.02, b.y);`);
      s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec2 vH; void main() {")
        .replace("#include <map_fragment>", "diffuseColor.rgb = mix(vec3(0.030, 0.040, 0.012), mix(vec3(0.17, 0.20, 0.055), vec3(0.32, 0.26, 0.11), vH.y * vH.y), vH.x);")
        .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;")
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          vec3 sv = normalize((viewMatrix * vec4(DIR_SOLEIL, 0.0)).xyz); reflectedLight.directDiffuse *= 1.0 + 1.2 * (1.0 - fogNear) * vH.x * pow(max(dot(-normalize(vViewPosition), sv), 0.0), 3.0); reflectedLight.indirectDiffuse += diffuseColor.rgb * ambiance(vec3(0.0, 1.0, 0.0));`);
    };
    herbe = new THREE.Mesh(g, m); herbe.frustumCulled = false; herbe.receiveShadow = true; herbe.uniformes = u; scene.add(herbe);
  }

  let dernier = V(1e9, 0, 0), capVu = 9, paves = null;
  function suivre(camera, temps) {
    if (herbe) { herbe.uniformes.temps.value = temps; const d = camera.getWorldDirection(V(0, 0, 0)); herbe.uniformes.centre.value.copy(camera.position).addScaledVector(d, herbe.uniformes.masque ? 18 : 0); }
    const d3 = camera.getWorldDirection(axe), cap = Math.atan2(d3.x, d3.z);
    if (dernier.distanceTo(camera.position) < 6 && Math.abs(angleCourt(cap - capVu)) < .12 && !rafraichir) return;
    { const f = Q.allege; PRES.value = Q.arbres * f; MI.value = Q.arbres * 2.2 * f; LOIN.value = Q.loin * (.4 + .6 * f); } rafraichir = false; dernier.copy(camera.position); capVu = cap; trier(camera);
    const sx = Math.sin(cap), cz = Math.cos(cap), demi = Math.min(1.5, Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.max(1, camera.aspect)) + .30), cosV = Math.cos(demi), R2 = (LOIN.value + 8) ** 2;
    if (!paves) { paves = new Map(); for (const o of objets) { const c = Math.floor(o.x / 96) * 1000 + Math.floor(o.z / 96); if (!paves.has(c)) paves.set(c, []); paves.get(c).push(o); } }
    const liste = [], np = Math.ceil((LOIN.value + 8) / 96), ax = Math.floor(dernier.x / 96), az = Math.floor(dernier.z / 96);
    for (let i = -np; i <= np; i++) for (let j = -np; j <= np; j++) for (const o of paves.get((ax + i) * 1000 + az + j) || []) { const dx = o.x - dernier.x, dz = o.z - dernier.z, d = dx * dx + dz * dz; if (d > R2) continue; o.d2 = d; o.vu = d < 700 || dx * sx + dz * cz > cosV * Math.sqrt(d); liste.push(o); } liste.sort((a, b) => a.d2 - b.d2); // les plus proches d'abord : ils cachent les suivants, qui ne sont pas calculés
    const n = {}, na = {}, no = {}; for (const t of TYPES) { n[t] = 0; na[t] = [0, 0, 0]; no[t] = 0; }
    const poser = (l, i) => { for (const m of l) { m.setMatrixAt(i, M); m.setColorAt(i, couleur); } };
    for (const pres of [true, false]) { for (const o of liste) { if (o.d2 < 105 * 105 !== pres) continue;
      if (o.h > 0) { const d = Math.sqrt(o.d2), N = niveaux[o.type]; let pret = false; const prep = () => { if (!pret) { matrice(o); teindre(o); pret = true; } };
        if (o.vu) for (let k = 0; k < 3; k++) { const a = k ? (k === 1 ? PRES.value : MI.value) - 7 : -1, b = [PRES.value, MI.value, LOIN.value][k] + 7; if (d >= a && d <= b && na[o.type][k] < N[k][0].instanceMatrix.count) { prep(); poser(N[k], na[o.type][k]++); } }
        if (pres && o.d2 < 80 * 80 && no[o.type] < 260) { prep(); for (const m of ombres[o.type]) m.setMatrixAt(no[o.type], M); no[o.type]++; } continue; }
      const r = portee(o.type) + 7; if (o.d2 > r * r) continue; const l = proches[o.type], i = n[o.type]; if (i >= l[0].instanceMatrix.count) continue; matrice(o); teindre(o); poser(l, i); n[o.type]++;
    } if (pres) for (const t of TYPES) for (const m of proches[t] || []) m.pres = n[t]; }
    const envoyer = (m, c) => { m.count = c; m.visible = c > 0; for (const [a, k] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); if (c) { a.addUpdateRange(0, c * k); a.needsUpdate = true; } } };
    for (const t of TYPES) { for (const m of proches[t] || []) envoyer(m, n[t]); if (niveaux[t]) { niveaux[t].forEach((l, k) => l.forEach(m => envoyer(m, na[t][k]))); for (const m of ombres[t]) { envoyer(m, no[t]); m.vrai = no[t]; m.count = 0; } } }
  }
  return { dessins: () => [imageSapin(), imageFeuilles()], placer, planter, ajouterObstacle, ajouterBoite, obstacles, creer, suivre, alleger, pourReflet, renverser, secouer, animer, objets };
})();
