// Ce que les humains ont posé au bord de la route : arche de départ, panneaux de virage, bannières, pneus.
const Decor = (() => {
  function affiche(l, h, dessin) { const c = document.createElement("canvas"); c.width = l; c.height = h; dessin(c.getContext("2d"), l, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  const police = (t, g = 700) => `italic ${g} ${t}px "Barlow Condensed", "Arial Narrow", sans-serif`;

  // Objets légers percutés : ils basculent, volent et retombent.
  const mobiles = new Set(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
  function animer(dt) {
    for (const m of mobiles) {
      m.t += dt; m.v *= Math.exp(-dt * (m.roule ? 1.1 : 2.2)); m.d = (m.d || 0) + m.v * dt; m.angle = m.roule ? (m.angle || 0) + m.v * dt * 1.6 : Math.min(1.5, (m.angle || 0) + (1.5 + m.v * .5) * dt * (1 + (m.angle || 0) * 2)); m.vy = (m.vy ?? (m.saut || m.v * .22)) - 9.8 * dt; m.h = (m.h || 0) + m.vy * dt;
      const x = m.base.x + m.dx * m.d, z = m.base.z + m.dz * m.d, sol = Terrain.relief(x, z) - Terrain.relief(m.base.x, m.base.z) + (m.roule ? .33 - Math.min(.19, m.base.y - Terrain.relief(m.base.x, m.base.z)) - (m.base.y - Terrain.relief(m.base.x, m.base.z) - .14) : .05);
      if (m.h < sol) { m.h = sol; m.vy = m.vy < -1.5 ? -m.vy * .4 : 0; }
      m.poser(M1.makeTranslation(x, m.base.y + m.h, z).multiply(M2.makeRotationAxis(m.axe, m.angle)).multiply(new THREE.Matrix4().makeTranslation(-m.base.x, -m.base.y, -m.base.z))); if (m.t > 6 || (m.v < .15 && m.t > 1.2)) mobiles.delete(m);
    }
  }

  // Rend un objet instancié renversable : la voiture le percute, il vole et retombe.
  function renversable(maillage, n, M, o) { const base = new THREE.Vector3().setFromMatrixPosition(M), M0 = M.clone(); Vegetation.ajouterObstacle({ x: o.x, z: o.z, r: o.r || .3, y: base.y, masse: o.masse, surChoc: (dx, dz, v) => { maillage.frustumCulled = false; mobiles.add({ t: 0, base, axe: new THREE.Vector3(dz, 0, -dx).normalize(), dx, dz, v: Math.min(16, v * .6), poser(M4) { maillage.setMatrixAt(n, M4.clone().multiply(M0)); maillage.instanceMatrix.needsUpdate = true; } }); } }); }
  function creer(scene) {
    const metal = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.8, roughness: 0.45 }), noir = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.9 });
    const ajouter = (g, m, refl) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (refl) o.layers.enable(1); scene.add(o); return o; };

    // Arche de départ
    let banniere = null; for (const [R, S0] of [[Routes.circuit, 0], [Routes.nord, Piste.S_NEIGES]]) {
    const D = R.point(S0), arche = new THREE.Group(), L = 9.2, H = 6.4, barres = [];
    const barre = (a, b, r) => { const v = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, v.length(), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())); const m = a.clone().add(b).multiplyScalar(.5); barres.push(g.translate(m.x, m.y, m.z)); };
    const P = (x, y, z) => new THREE.Vector3(x, y, z), e = .32;
    for (const s of [-1, 1]) { for (const [a, b] of [[-e, -e], [e, -e], [e, e], [-e, e]]) barre(P(s * L + a, -1, b), P(s * L + a, H + 1.5, b), .045); for (let y = 0; y < H + 1; y += .64) for (const c of [-e, e]) { barre(P(s * L - e, y, c), P(s * L + e, y + .64, c), .022); barre(P(s * L + c, y, -e), P(s * L + c, y + .64, e), .022); } }
    for (const [y, c] of [[H, -e], [H, e], [H + 1.5, -e], [H + 1.5, e]]) barre(P(-L, y, c), P(L, y, c), .045);
    arche.add(new THREE.Mesh(THREE.mergeGeometries(barres), metal));
    const ban = banniere ||= affiche(2048, 170, (g, l, h) => { g.fillStyle = "#e8e2d4"; g.fillRect(0, 0, l, h); const c = h / 4; for (const x0 of [0, l - 8 * c]) for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#141617" : "#e8e2d4"; g.fillRect(x0 + i * c, j * c, c, c); } g.fillStyle = "#b3230f"; g.font = police(142); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(REGLAGES.nom.toUpperCase(), l / 2, h / 2 + 8); });
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(2 * L - .6, 1.42), new THREE.MeshStandardMaterial({ map: ban, roughness: .8 })); b.position.set(0, H + .75, s * (e + .05)); if (s < 0) b.rotation.y = Math.PI; arche.add(b); }
    arche.position.set(D.x, D.y, D.z); arche.rotation.y = D.cap; arche.traverse(o => { o.castShadow = true; o.layers.enable(1); }); scene.add(arche);
    for (const s of [-1, 1]) { const p = R.point(S0, s * L); Vegetation.ajouterObstacle({ x: p.x, z: p.z, r: .5 }); } }

    // Panneaux à chevrons à l'extérieur des virages serrés
    const chevron = affiche(256, 256, (g, l) => { g.fillStyle = "#17191a"; g.fillRect(0, 0, l, l); g.strokeStyle = "#f0ede2"; g.lineWidth = 46; g.beginPath(); g.moveTo(80, 24); g.lineTo(176, 128); g.lineTo(80, 232); g.stroke(); });
    const poses = []; let dernier = -99;
    for (const t of [Routes.circuit, Routes.nord, Routes.rive]) { dernier = -99; for (let i = 0; i < t.N; i++) {
      let c = 0; for (let k = -5; k <= 5; k++) c += angleCourt(t.cap[t.m(i + k + 1)] - t.cap[t.m(i + k)]); c /= 11 * t.pas;
      if (Math.abs(c) > .0088 && i - dernier >= 5) { const q = t.point(i * t.pas, c > 0 ? 11.2 : -11.2), autre = Routes.liste.some(r => r.t !== t && r.t.situer(q.x, q.z, -1).distance < r.W + 3.5); if (autre || (t !== Routes.circuit && Terrain.ville(q.x, q.z) > .02)) continue; dernier = i; poses.push({ i, gauche: c > 0, t }); }
    } }
    const pl = new THREE.BoxGeometry(1.0, 1.0, .05).translate(0, 1.35, 0), pied = new THREE.BoxGeometry(.08, 1.2, .08).translate(0, .4, -.05);
    const dos = new THREE.MeshStandardMaterial({ color: 0x55585a, roughness: .6, metalness: .5 }), devant = new THREE.MeshStandardMaterial({ map: chevron, roughness: .55 });
    const chutes = [];
    const A = new THREE.InstancedMesh(pl, [dos, dos, dos, dos, devant, dos], poses.length), B = new THREE.InstancedMesh(pied, metal, poses.length), o = new THREE.Object3D();
    poses.forEach((p, n) => { const q = p.t.point(p.i * p.t.pas, p.gauche ? 11.2 : -11.2); o.position.set(q.x, Terrain.relief(q.x, q.z), q.z); o.rotation.set(0, q.cap + Math.PI + (p.gauche ? .35 : -.35), 0); o.scale.setScalar(1);
      // Vu par le conducteur, le chevron doit pointer vers l'intérieur du virage.
      if (p.gauche) o.rotateZ(0); o.updateMatrix(); const M = o.matrix.clone(); if (p.gauche) { M.multiply(new THREE.Matrix4().makeTranslation(0, 1.35, 0)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI)).multiply(new THREE.Matrix4().makeTranslation(0, -1.35, 0)); } A.setMatrixAt(n, M); B.setMatrixAt(n, o.matrix);
      const mb = o.matrix.clone(), base = o.position.clone();
      Vegetation.ajouterObstacle({ x: q.x, z: q.z, r: .35, masse: 45, surChoc: (dx, dz, v) => mobiles.add({ t: 0, base, axe: new THREE.Vector3(dz, 0, -dx).normalize(), dx, dz, v: Math.min(16, v * .6), poser(M4) { A.setMatrixAt(n, M4.clone().multiply(M)); B.setMatrixAt(n, M4.clone().multiply(mb)); A.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true; } }) }); });
    for (const m of [A, B]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }

    // Grandes bannières (marques inventées)
    const pubs = [["TERRE & VENT", "#1f4a3c", "#efe6cf"], ["KORRIGAN PNEUS", "#d8a313", "#17191a"], ["OUED RADIO 94.6", "#7c2413", "#f2e4c8"], ["ATELIER BIELLE", "#22333f", "#e9dcc0"]];
    [120, 640, 1160, 1790, 2380, 3010, 3380].forEach((s, n) => {
      const [t, f, c] = pubs[n % 4], cote = n % 2 ? 1 : -1, q = Routes.circuit.point(s, cote * 15), y = Terrain.relief(q.x, q.z), g = new THREE.Group();
      const tex = affiche(1024, 256, (k, l, h) => { k.fillStyle = f; k.fillRect(0, 0, l, h); k.fillStyle = c; k.globalAlpha = .12; k.beginPath(); k.moveTo(0, h); k.lineTo(l * .38, 0); k.lineTo(l * .56, 0); k.lineTo(l * .18, h); k.fill(); k.globalAlpha = 1; k.font = police(150); k.textAlign = "center"; k.textBaseline = "middle"; k.fillText(t, l / 2, h / 2 + 10, l * .92); });
      const p = new THREE.Mesh(new THREE.BoxGeometry(9, 2.2, .12), [dos, dos, dos, dos, new THREE.MeshStandardMaterial({ map: tex, roughness: .7 }), dos]); p.position.y = 2.3; g.add(p);
      for (const x of [-3.8, 0, 3.8]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 4.4, 8), metal); m.position.set(x, 1.0, -.12); g.add(m); }
      g.position.set(q.x, y, q.z); g.rotation.y = q.cap + Math.PI + cote * .55; g.traverse(m => { m.castShadow = true; m.receiveShadow = true; m.layers.enable(1); }); scene.add(g); bannieres.push(g);
      for (const k of [-3.8, -1.9, 0, 1.9, 3.8]) Vegetation.ajouterObstacle({ x: q.x + Math.cos(g.rotation.y) * k, z: q.z - Math.sin(g.rotation.y) * k, r: .3 });
    });

    // Piles de pneus près du départ
    const pneu = new THREE.TorusGeometry(.33, .15, 10, 22).rotateX(Math.PI / 2), pos = []; for (const s of [-1, 1]) for (let k = 0; k < 16; k++) for (let y = 0; y < 3; y++) pos.push([Routes.circuit.point(-40 + k * .98 * 5.2, s * 12.2), y]);
    const T = new THREE.InstancedMesh(pneu, noir, pos.length), col = new THREE.Color();
    pos.forEach(([p, y], n) => { o.position.set(p.x, Terrain.relief(p.x, p.z) + .14 + y * .27, p.z); o.rotation.set(0, n, 0); o.updateMatrix(); T.setMatrixAt(n, o.matrix); T.setColorAt(n, y === 1 ? col.setRGB(28, 27, 25) : col.setRGB(1, 1, 1)); if (!y) Vegetation.ajouterObstacle({ x: p.x, z: p.z, r: .48, masse: 70, surChoc: (dx, dz, v) => { for (let k = 0; k < 3; k++) { const m = new THREE.Matrix4(), i = n + k; T.getMatrixAt(i, m); const a = (Math.random() - .5) * 1.1, X = dx * Math.cos(a) - dz * Math.sin(a), Z = dx * Math.sin(a) + dz * Math.cos(a);
        mobiles.add({ t: 0, base: new THREE.Vector3(p.x, Terrain.relief(p.x, p.z) + .14 + k * .27, p.z), axe: new THREE.Vector3(Z, 0, -X).normalize(), dx: X, dz: Z, v: v * (.55 + k * .22), saut: 1.5 + k * 1.4 + Math.random() * 2, roule: true, poser(M4) { T.setMatrixAt(i, M4.clone().multiply(m)); T.instanceMatrix.needsUpdate = true; } }); } } }); });
    T.castShadow = T.receiveShadow = true; T.computeBoundingSphere(); T.boundingSphere.radius += 25; scene.add(T); pneus = T;
  }
  const bannieres = []; let pneus = null; function suivre(camera) { const p = camera.position; if (pneus) pneus.visible = pneus.boundingSphere.distanceToPoint(p) < 260; for (const g of bannieres) g.visible = Math.hypot(g.position.x - p.x, g.position.z - p.z) < 420; }
  return { creer, animer, suivre, renversable };
})();
