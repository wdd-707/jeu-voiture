// Arbres, cactus, buissons, rochers et herbe.
// Près de la caméra : vrais modèles 3D. Au loin : une image de l'arbre, bien moins coûteuse.
const Vegetation = (() => {
  const objets = []; // tout ce qui a une position : { type, x, y, z, e (échelle), a (angle), r (rayon de choc), h }
  const cases = new Map(), CASE = 16, cle = (x, z) => Math.floor(x / CASE) * 10007 + Math.floor(z / CASE);
  const TYPES = ["sapin", "sapin2", "feuillu", "feuillu2", "cactus", "buisson", "rocher", "rocher2"];

  function placer() {
    const al = Bruit.alea(REGLAGES.monde.graine * 991), D = REGLAGES.monde.demi - 6;
    const pente = (x, z) => Math.hypot(Terrain.relief(x + 2, z) - Terrain.relief(x - 2, z), Terrain.relief(x, z + 2) - Terrain.relief(x, z - 2)) / 4;
    const ajouter = (type, x, z, e, r, h, masse) => objets.push({ type, x, z, masse, y: Terrain.relief(x, z) - 0.12, e, a: al() * 6.283, r, h, teinte: 0.8 + al() * 0.4 });
    for (let gz = -D; gz < D; gz += 8.5) for (let gx = -D; gx < D; gx += 8.5) {
      const x = gx + (al() - 0.5) * 8, z = gz + (al() - 0.5) * 8, c = al(), k = al(), e = al();
      const dr = Terrain.distanceRoute(x, z), des = Terrain.desert(x, z), p = pente(x, z);
      if (dr < 13.5 || p > 0.75) continue;
      if (des < 0.5) {
        const dens = lisse(-0.22, 0.20, Bruit.fbm(x / 120, z / 120, 3, 88)) * (1 - des * 1.7);
        if (c < dens * 0.66 + 0.03) {
          const sap = Bruit.valeur(x / 150, z / 150, 99) > -0.15 ? 0.86 : 0.22;
          if (k < sap) ajouter(e < 0.5 ? "sapin" : "sapin2", x, z, 0.7 + e * 0.75, 0.42, 13 * (0.7 + e * 0.75));
          else ajouter(e < 0.5 ? "feuillu" : "feuillu2", x, z, 0.75 + e * 0.55, 0.42, 9.5 * (0.75 + e * 0.55));
        } else if (c > 0.985) ajouter("rocher", x, z, 0.6 + e * 1.1, 1.0 * (0.6 + e * 1.1), 0);
        else if (c > 0.93) ajouter("buisson", x, z, 0.6 + e * 0.5, 0, 0);
      } else {
        if (c < 0.016) ajouter("cactus", x, z, 0.75 + e * 0.6, 0.38, 0, 420);
        else if (c < 0.12) ajouter("buisson", x, z, 0.5 + e * 0.6, 0, 0);
        else if (c < 0.145) { const t = 0.4 + e * e * 2.6; ajouter(k < 0.5 ? "rocher" : "rocher2", x, z, t, t * 1.0, 0); }
      }
    }
    for (const o of objets) if (o.r > 0) ajouterObstacle(o);
    return objets;
  }
  function ajouterObstacle(o) { const c = cle(o.x, o.z); if (!cases.has(c)) cases.set(c, []); cases.get(c).push(o); }
  function obstacles(x, z, f) {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = cases.get(cle(x + a * CASE, z + b * CASE)); if (l) for (const o of l) f(o); }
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
  const imageSapin = () => toile(256, 512, (g, l, h) => {
    const brin = (x0, y0, x1, y1, n, t) => {
      g.strokeStyle = "#4a3523"; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
      for (let i = 0; i < n; i++) for (const c of [-1, 1]) {
        const k = i / n, a = Math.atan2(dy, dx) + c * (0.65 + al() * 0.4), q = t * (0.75 + al() * 0.45) * (1 - k * 0.35), v = al();
        g.strokeStyle = `hsl(${88 + v * 34},${26 + v * 16}%,${13 + v * 17}%)`; g.lineWidth = 3 + al() * 1.6;
        g.beginPath(); g.moveTo(x0 + dx * k, y0 + dy * k); g.lineTo(x0 + dx * k + Math.cos(a) * q, y0 + dy * k + Math.sin(a) * q); g.stroke();
      }
    };
    for (let i = 0; i < 17; i++) { const y = h * (0.97 - i * 0.053), r = (1 - i / 19) * l * 0.47 * (0.8 + al() * 0.2); for (const c of [-1, 1]) brin(l / 2, y, l / 2 + c * r, y - r * 0.75, 30, 21); }
    brin(l / 2, h, l / 2, 6, 110, 20);
  });
  const imageFeuilles = () => toile(512, 512, (g, l) => {
    g.strokeStyle = "#3c2d1f";
    for (let i = 0; i < 16; i++) { const a = al() * 6.28, r = l * (0.2 + al() * 0.22); g.lineWidth = 2 + al() * 2; g.beginPath(); g.moveTo(l / 2, l / 2); g.quadraticCurveTo(l / 2 + Math.cos(a) * r * 0.5 + 12, l / 2 + Math.sin(a) * r * 0.5, l / 2 + Math.cos(a) * r, l / 2 + Math.sin(a) * r); g.stroke(); }
    for (let i = 0; i < 620; i++) {
      const a = al() * 6.28, r = Math.sqrt(al()) * l * 0.44, v = i / 620 * 0.7 + al() * 0.3;
      g.save(); g.translate(l / 2 + Math.cos(a) * r, l / 2 + Math.sin(a) * r); g.rotate(al() * 6.28);
      g.fillStyle = `hsl(${70 + al() * 32},${34 + v * 18}%,${12 + v * 23}%)`; g.beginPath(); g.ellipse(0, 0, 11 + al() * 5, 5.5 + al() * 2.5, 0, 0, 6.3); g.fill();
      g.strokeStyle = "rgba(190,200,120,.25)"; g.lineWidth = 1; g.beginPath(); g.moveTo(-11, 0); g.lineTo(11, 0); g.stroke(); g.restore();
    }
  });
  const imageBuisson = () => toile(256, 256, (g, l) => {
    for (let i = 0; i < 150; i++) {
      const a = -Math.PI / 2 + (al() - 0.5) * 2.5, L = l * (0.45 + al() * 0.5), v = al();
      g.strokeStyle = `hsl(${38 + v * 24},${22 + v * 16}%,${20 + v * 26}%)`; g.lineWidth = 1 + al() * 1.6; g.beginPath(); g.moveTo(l / 2 + (al() - 0.5) * 24, l);
      const x = l / 2 + Math.cos(a) * L * 0.55, y = l + Math.sin(a) * L; g.quadraticCurveTo(l / 2 + Math.cos(a) * L * 0.2, l + Math.sin(a) * L * 0.6, x, y); g.stroke();
      for (let k = 0; k < 4; k++) { const f = 0.45 + al() * 0.55, X = melange(l / 2, x, f), Y = melange(l, y, f); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + (al() - 0.5) * 34, Y - al() * 24); g.stroke(); }
    }
  });

  // ---------- Modèles ----------
  // Une « carte » : petit morceau de feuillage plié, avec des normales orientées vers l'extérieur.
  // Pour alléger avec la distance sans que ça se voie, une carte sur deux rétrécit pendant que l'autre s'élargit :
  // « ancre » est le point vers lequel la carte se contracte, « garde » son agrandissement (0 = elle disparaît).
  function cartes(liste, simple = false) {
    const p = [], n = [], u = [], ind = [], an = [], ga = [], v = new THREE.Vector3(), k = new THREE.Vector3();
    for (const [rang, c] of liste.entries()) {
      const garde = rang % 2 ? 0 : (c.boule ? 1.42 : 1.95); if (simple && !garde) continue;
      const b = p.length / 3, m = simple ? 1 : 2;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= 1; i++) {
        const t = j / m; v.copy(c.o).addScaledVector(c.v, t).addScaledVector(c.u, i - 0.5); v.y -= c.chute * t * t;
        if (c.boule) k.copy(c.o).addScaledVector(c.v, 0.5); else { k.copy(c.o).addScaledVector(c.v, t); k.y -= c.chute * t * t; }
        an.push(k.x, k.y, k.z); ga.push(garde); if (simple) v.sub(k).multiplyScalar(garde).add(k);
        p.push(v.x, v.y, v.z); u.push(i, t);
        const q = c.n ? c.n(v) : v; n.push(q.x, q.y, q.z);
      }
      for (let j = 0; j < m; j++) { const a = b + j * 2; ind.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); if (!simple) { g.setAttribute("ancre", new THREE.Float32BufferAttribute(an, 3)); g.setAttribute("garde", new THREE.Float32BufferAttribute(ga, 1)); } g.setIndex(ind); return g;
  }
  function tronc(h, r0, r1, courbe = 0, cotes = 9, etages = 6) {
    const g = new THREE.CylinderGeometry(r1, r0, h, cotes, etages, true).translate(0, h / 2, 0), p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h, e = 1 + 0.7 * Math.pow(1 - t, 8); p.setXYZ(i, p.getX(i) * e + Math.sin(t * 3) * courbe, p.getY(i), p.getZ(i) * e + Math.sin(t * 2.2) * courbe); u.setXY(i, u.getX(i), u.getY(i) * h / 2.2); }
    g.computeVertexNormals(); return g;
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function sapin(g0, H, large) {
    const a = Bruit.alea(g0), L = [], E = 17;
    for (let e = 0; e < E; e++) {
      const t = e / E, y = H * (0.13 + 0.80 * t), r = large * Math.pow(1 - t, 0.8) * (0.85 + a() * 0.3) + 0.35, n = t < 0.7 ? 8 : 6;
      for (let k = 0; k < n; k++) {
        const A = k / n * 6.283 + e * 1.7 + a() * 0.5, R = r * (0.8 + a() * 0.35), c = Math.cos(A), s = Math.sin(A);
        L.push({ o: V(c * 0.08, y, s * 0.08), v: V(c * R, R * (0.05 + t * 0.35), s * R), u: V(-s, 0.12 * (a() - 0.5), c).multiplyScalar(R * 0.78 + 0.3), chute: R * 0.30,
          n: q => V(q.x * 0.9, 0.55 + (q.y - y) * 0.4 + t * 0.4, q.z * 0.9).normalize() });
      }
    }
    for (let k = 0; k < 3; k++) { const A = k * 1.05, c = Math.cos(A), s = Math.sin(A); L.push({ o: V(0, H * 0.84, 0), v: V(0, H * 0.18, 0), u: V(c, 0, s).multiplyScalar(0.9), chute: 0, n: () => V(0, 1, 0) }); }
    return { bois: tronc(H * 0.93, 0.30, 0.04), feuilles: cartes(L), boisS: tronc(H * 0.93, 0.30, 0.04, 0, 5, 2), feuillesS: cartes(L, true) };
  }
  function feuillu(g0, H, R) {
    const a = Bruit.alea(g0), L = [], bois = [tronc(H * 0.62, 0.27, 0.13, 0.25)], C = V(0.15, H * 0.66, 0.1);
    for (let k = 0; k < 6; k++) { const A = k * 1.05 + a(), b = tronc(H * 0.25, 0.11, 0.035); b.rotateX(0.75 + a() * 0.35).rotateY(A).translate(0.1, H * (0.30 + 0.05 * k), 0.1); bois.push(b); }
    const boules = Array.from({ length: 7 }, (_, k) => k ? V((a() - 0.5) * R * 1.25, (a() - 0.4) * R * 0.95, (a() - 0.5) * R * 1.25) : V(0, 0.2, 0));
    for (let k = 0; k < 105; k++) {
      const b = boules[k % 7], th = a() * 6.283, y = a() * 1.7 - 0.7, s = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y))), r = R * 0.55 * (0.7 + a() * 0.35);
      const d = V(Math.cos(th) * s, y, Math.sin(th) * s), o = C.clone().add(b).addScaledVector(d, r), t = 1.15 + a() * 0.75;
      const v = V(a() - 0.5, a() - 0.2, a() - 0.5).normalize().multiplyScalar(t), u = V(a() - 0.5, a() - 0.5, a() - 0.5).cross(v).normalize().multiplyScalar(t);
      L.push({ boule: true, o: o.addScaledVector(v, -0.5), v, u, chute: 0.1, n: q => q.clone().sub(C).multiplyScalar(0.8).addScaledVector(d, 0.7).normalize() });
    }
    return { bois: THREE.mergeGeometries(bois), feuilles: cartes(L), boisS: tronc(H * 0.62, 0.27, 0.13, 0.25, 6, 3), feuillesS: cartes(L, true) };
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
  const PRES = { value: 60 }, LOIN = { value: 230 }; // frontières : modèle complet, modèle allégé, image
  const couper = (s, test) => { s.uniforms.pres = PRES; s.uniforms.loin = LOIN; s.vertexShader = s.vertexShader.replace("void main() {", "uniform float pres, loin; void main() { float eloi = distance(instanceMatrix[3].xz, cameraPosition.xz);").replace("#include <project_vertex>", `#include <project_vertex>\n if (${test}) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`); };
  function feuillage(map, niveau = -1) {
    const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.30, side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      if (niveau === 0) { couper(s, "eloi > pres"); s.vertexShader = s.vertexShader.replace("uniform float pres", "attribute vec3 ancre; attribute float garde; uniform float pres").replace("#include <begin_vertex>", "float mo = smoothstep(pres * 0.62, pres * 0.97, eloi); vec3 transformed = ancre + (position - ancre) * (garde > 0.5 ? mix(1.0, garde, mo) : 1.0 - mo);"); }
      if (niveau === 1) couper(s, "eloi <= pres || eloi > loin");
      s.fragmentShader = s.fragmentShader
        .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;")
        // Les feuilles laissent passer un peu de soleil quand on les voit à contre-jour.
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          vec3 sv = normalize((viewMatrix * vec4(DIR_SOLEIL, 0.0)).xyz); float contre = pow(max(dot(-normalize(vViewPosition), sv), 0.0), 3.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.5, 1.35, 0.55) * (contre * 1.1 + 0.10) * (1.0 - 0.93 * fogNear);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * ambiance(normalize(inverseTransformDirection(normal, viewMatrix)));`);
    };
    m.customProgramCacheKey = () => "feuillage" + niveau; return m;
  }
  function triplan(tex) { // roche projetée sur trois axes : pas de coutures
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    m.onBeforeCompile = s => {
      s.uniforms.cR = { value: tex.roche.c }; s.uniforms.nR = { value: tex.roche.n };
      s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform sampler2D cR, nR; void main() {")
        .replace("#include <map_fragment>", `vec3 N0 = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix)); vec3 w = pow(abs(N0), vec3(4.0)); w /= w.x + w.y + w.z; vec3 Q = vMonde / 3.4;
          vec3 cr = texture2D(cR, Q.zy).rgb * w.x + texture2D(cR, Q.xz).rgb * w.y + texture2D(cR, Q.xy).rgb * w.z; diffuseColor.rgb *= cr * cr * 1.15;`)
        .replace("#include <normal_fragment_maps>", `vec4 a1 = texture2D(nR, Q.zy), a2 = texture2D(nR, Q.xz), a3 = texture2D(nR, Q.xy);
          vec3 pn = vec3(0.0, a1.y - 0.5, a1.x - 0.5) * w.x + vec3(a2.x - 0.5, 0.0, a2.y - 0.5) * w.y + vec3(a3.x - 0.5, a3.y - 0.5, 0.0) * w.z;
          normal = normalize(normal + (viewMatrix * vec4(pn, 0.0)).xyz * 2.0); float creux = a1.w * w.x + a2.w * w.y + a3.w * w.z;`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          reflectedLight.indirectDiffuse *= creux; reflectedLight.indirectSpecular *= creux * 0.5;`);
    };
    m.customProgramCacheKey = () => "triplan"; return m;
  }

  // Photographie d'un arbre, utilisée à grande distance.
  function photographier(rendu, geo, mats, H, L) {
    const s = new THREE.Scene(), c = new THREE.OrthographicCamera(-L / 2, L / 2, H, 0, 0.1, 60); c.position.set(0, 0, 30);
    geo.bois && s.add(new THREE.Mesh(geo.bois, new THREE.MeshBasicMaterial({ color: 0x4a382a })));
    s.add(new THREE.Mesh(geo.feuilles, new THREE.MeshBasicMaterial({ map: mats.map, alphaTest: 0.30, side: THREE.DoubleSide })));
    const r = new THREE.WebGLRenderTarget(256, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2 });
    const ancienne = rendu.getClearColor(new THREE.Color()).clone(); rendu.setClearColor(0x1b2410, 0); rendu.setRenderTarget(r); rendu.clear(); rendu.render(s, c); rendu.setRenderTarget(null); rendu.setClearColor(ancienne, 1);
    return r.texture;
  }
  function materiauImage(map) {
    return new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, proche: { value: 80 }, amb: { value: new THREE.Color(0.62, 0.68, 0.78) }, fogNear: METEO, fogFar: HORLOGE }, fog: false, defines: { USE_FOG: "" },
      vertexShader: `uniform float proche; varying vec2 vUv; varying float vC; varying float vT; attribute float teinte; varying vec3 vMonde;
        void main(){ vec3 b = instanceMatrix[3].xyz; float e = length(instanceMatrix[1].xyz); vec3 v = b - cameraPosition; float l = length(v.xz); vec3 dr = normalize(vec3(-v.z, 0.0, v.x));
          vec3 p = b + (dr * position.x + vec3(0.0, position.y, 0.0)) * e; vUv = uv; vT = teinte; vMonde = p;
          vec2 s = normalize(vec2(${SOLEIL.x.toFixed(4)}, ${SOLEIL.z.toFixed(4)})); vC = dot(dr.xz, s) * (uv.x - 0.5) * 2.0 - dot(normalize(v.xz), s) * 0.55;
          gl_Position = l < proche ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `#include <fog_pars_fragment>
        uniform sampler2D map; uniform vec3 amb; varying vec2 vUv; varying float vC; varying float vT;
        void main(){ vec4 t = texture2D(map, vUv); if (t.a < 0.30) discard; vec3 c = t.rgb / max(t.a, 0.5) * vT; float hh = vUv.y;
          float so = clamp(vC * 0.8 + 0.38, 0.0, 1.0) * (0.35 + 0.65 * hh);
          vec3 r = c * mix(amb * (0.32 + 0.55 * hh) + vec3(2.7, 2.15, 1.45) * so, vec3(0.235, 0.262, 0.290) * (0.45 + 0.75 * hh) + 0.12 * so, fogNear);
          gl_FragColor = vec4(brumer(r, vMonde), 1.0); }`
    });
  }

  let proches = {}, loins = [], grandes = [], herbe = null, distance = 80;
  const M = new THREE.Matrix4(), Qr = new THREE.Quaternion(), Y = V(0, 1, 0), P = V(0, 0, 0), S = V(1, 1, 1), couleur = new THREE.Color();
  const matrice = o => { Qr.setFromAxisAngle(Y, o.a); if (o.anim && o.anim.angle) Qr.premultiply(Qa.setFromAxisAngle(axe.set(o.anim.dz, 0, -o.anim.dx).normalize(), o.anim.angle)); return M.compose(P.set(o.x, o.y, o.z), Qr, S.setScalar(o.e)); };

  const images = [], cellules = [], portee = t => t === "buisson" ? 95 : Math.min(200, LOIN.value);
  function paquets(liste, T = 256) { const p = new Map(); for (const o of liste) { const c = Math.floor(o.x / T) + "," + Math.floor(o.z / T); if (!p.has(c)) p.set(c, []); p.get(c).push(o); } return p.values(); }
  // Dans le reflet de la route, tous les arbres sont des images : invisible à l'œil, et bien plus rapide.
  function pourReflet(oui) { for (const m of images) m.uniforms.proche.value = oui ? 0 : LOIN.value; }

  function creer(rendu, scene, tex, q) {
    distance = PRES.value = q.arbres; LOIN.value = q.loin;
    const ecorce = new THREE.MeshLambertMaterial();
    ecorce.onBeforeCompile = s => { s.uniforms.cE = { value: tex.ecorce.c }; s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vU; void main() { vU = uv;");
      s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec2 vU; uniform sampler2D cE; void main() {").replace("#include <map_fragment>", "vec3 ec = texture2D(cE, vU).rgb; diffuseColor.rgb *= ec * ec;").replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * ambiance(normalize(inverseTransformDirection(normal, viewMatrix)));"); };
    ecorce.customProgramCacheKey = () => "ecorce";
    const ecorces = [0, 1].map(k => { const m = ecorce.clone(), f = ecorce.onBeforeCompile; m.onBeforeCompile = s => { couper(s, k ? "eloi <= pres || eloi > loin" : "eloi > pres"); f(s); s.vertexShader = s.vertexShader.replace("void main() { vU = uv;", "void main() {").replace("float eloi =", "vU = uv; float eloi ="); }; m.customProgramCacheKey = () => "ecorce" + k; return m; });
    const iS = imageSapin(), iF = imageFeuilles(), aiguilles = [feuillage(iS, 0), feuillage(iS, 1)], feuilles = [feuillage(iF, 0), feuillage(iF, 1)], brousse = feuillage(imageBuisson()), roche = triplan(tex);
    const vertCactus = new THREE.MeshStandardMaterial({ color: 0x5d6d3a, roughness: 0.8 });
    const arbres = { sapin: [sapin(3, 13, 2.7), aiguilles, 13.4, 6.4], sapin2: [sapin(8, 13, 2.1), aiguilles, 13.4, 6.4], feuillu: [feuillu(5, 9.5, 3.4), feuilles, 10.5, 9], feuillu2: [feuillu(12, 9.5, 2.9), feuilles, 10.5, 9] };
    const touffe = []; for (let k = 0; k < 5; k++) { const A = k * 1.26, c = Math.cos(A), s = Math.sin(A); touffe.push({ o: V(c * 0.1, -0.05, s * 0.1), v: V(c * 0.35, 1.05, s * 0.35), u: V(-s, 0, c).multiplyScalar(1.4), chute: 0, n: () => V(c * 0.3, 1, s * 0.3).normalize() }); }
    const autres = { cactus: [cactus(), vertCactus, cactus(7)], buisson: [cartes(touffe), brousse, cartes(touffe)], rocher: [rocher(21), roche, rocher(21, 2)], rocher2: [rocher(37), roche, rocher(37, 2)] };

    const instances = (geo, mat, max, ombre = true) => { const m = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.castShadow = ombre; m.pres = 0;
      // Seuls les objets proches (rangés en premier) projettent une ombre.
      m.onBeforeShadow = () => { m.total = m.count; m.count = m.pres; }; m.onAfterShadow = () => { m.count = m.total; };
      m.receiveShadow = true; m.count = 0; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); scene.add(m); return m; };
    for (const t of TYPES) {
      if (arbres[t]) {
        const [g, mat, H, L] = arbres[t], n = Math.round(60 + distance * distance / 65);
        proches[t] = [instances(g.bois, ecorces[0], n, false), instances(g.feuilles, mat[0], n, false)]; 
        const liste = objets.filter(o => o.type === t), plan = new THREE.PlaneGeometry(L, H).translate(0, H / 2, 0);
        // Les images lointaines sont regroupées par carrés de 256 m, pour ignorer ceux qui sont hors champ.
        const im = materiauImage(photographier(rendu, g, mat[0], H, L)); im.uniforms.proche.value = LOIN.value;
        // Modèle 3D allégé, présent partout : visible de 60 m jusqu'à plus de 200 m, il donne aussi toutes les ombres.
        for (const l of paquets(liste, 160)) for (const [ge, ma] of [[g.boisS, ecorces[1]], [g.feuillesS, mat[1]]]) { const m = new THREE.InstancedMesh(ge, ma, l.length); l.forEach((o, i) => { m.setMatrixAt(i, matrice(o)); m.setColorAt(i, couleur.setScalar(o.teinte)); }); m.computeBoundingSphere(); m.boundingSphere.radius += 5; m.castShadow = m.receiveShadow = true; scene.add(m); cellules.push(m); }
        for (const l of paquets(liste)) {
          const geo = plan.clone(), m = new THREE.InstancedMesh(geo, im, l.length), te = new Float32Array(l.length);
          l.forEach((o, i) => { m.setMatrixAt(i, matrice(o)); te[i] = o.teinte; }); geo.setAttribute("teinte", new THREE.InstancedBufferAttribute(te, 1));
          m.computeBoundingSphere(); m.boundingSphere.radius += 6; m.layers.enable(1); scene.add(m); loins.push(m); if (!images.includes(im)) images.push(im);
        }
      } else {
        const [g, base0, gLoin] = autres[t], mat = base0.clone(), f0 = base0.onBeforeCompile; mat.onBeforeCompile = (s, r) => { f0 && f0(s, r); s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\n if (distance(instanceMatrix[3].xz, cameraPosition.xz) >= ${portee(t).toFixed(1)}) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`); }; mat.customProgramCacheKey = () => "pres" + t + base0.customProgramCacheKey(); proches[t] = [instances(g, mat, 420)];
        // Au loin : une version simple, toujours présente. Plus rien n'apparaît d'un coup.
        const ml = base0.clone(), avant = base0.onBeforeCompile; ml.customProgramCacheKey = () => "loin" + t + base0.customProgramCacheKey();
        ml.onBeforeCompile = (s, r) => { avant && avant(s, r); s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
          if (distance(instanceMatrix[3].xz, cameraPosition.xz) < ${portee(t).toFixed(1)}) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`); };
        for (const l of paquets(objets.filter(o => o.type === t))) { const m = new THREE.InstancedMesh(gLoin, ml, l.length); l.forEach((o, i) => { m.setMatrixAt(i, matrice(o)); m.setColorAt(i, couleur.setScalar(o.teinte)); o.loin = m; o.rang = i; }); m.computeBoundingSphere(); m.boundingSphere.radius += 6; scene.add(m); }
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
    const u = { hauteurs: { value: Terrain.imageHauteurs() }, masque: Terrain.uniformes.masque, temps: { value: 0 }, centre: { value: V(0, 0, 0) } };
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace("void main() {", `attribute vec3 base; uniform sampler2D hauteurs, masque; uniform float temps; uniform vec3 centre; varying vec2 vH;
        float hh(vec2 p){ vec2 f = (p + ${REGLAGES.monde.demi.toFixed(1)}) / ${REGLAGES.monde.maille.toFixed(1)}; ivec2 i = ivec2(floor(f)); vec2 r = fract(f);
          float a = texelFetch(hauteurs, i, 0).r, b = texelFetch(hauteurs, i + ivec2(1,0), 0).r, c = texelFetch(hauteurs, i + ivec2(0,1), 0).r, d = texelFetch(hauteurs, i + ivec2(1,1), 0).r;
          return r.x + r.y < 1.0 ? a + (b-a)*r.x + (c-a)*r.y : d + (c-d)*(1.0-r.x) + (b-d)*(1.0-r.y); }
        void main() {`).replace("#include <begin_vertex>", `
        const float T = ${T.toFixed(1)};
        vec2 b = base.xy + T * floor((centre.xz - base.xy) / T + 0.5);
        vec4 mq = textureLod(masque, b / ${(2 * REGLAGES.monde.demi).toFixed(1)} + 0.5, 0.0);
        float bruit = fract(sin(dot(floor(b / 7.0), vec2(12.9, 78.2))) * 4375.5);
        float e = (1.0 - smoothstep(0.35, 0.62, mq.r + bruit * 0.12)) * smoothstep(0.05, 0.22, mq.a) * (1.0 - 0.72 * mq.b) * (0.65 + base.z * 0.8) * (0.7 + bruit * 0.6);
        e *= 1.0 - smoothstep(T * 0.34, T * 0.49, distance(b, centre.xz)); if (e < 0.2) e = 0.0;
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

  let dernier = V(1e9, 0, 0);
  function suivre(camera, temps) {
    if (herbe) { herbe.uniformes.temps.value = temps; const d = camera.getWorldDirection(V(0, 0, 0)); herbe.uniformes.centre.value.copy(camera.position).addScaledVector(d, herbe.uniformes.masque ? 18 : 0); }
    if (dernier.distanceTo(camera.position) < 6 && !rafraichir) return;
    rafraichir = false; dernier.copy(camera.position);
    for (const m of cellules) m.visible = m.boundingSphere.center.distanceTo(dernier) - m.boundingSphere.radius < LOIN.value + 8;
    const n = {}; for (const t of TYPES) n[t] = 0;
        for (const pres of [true, false]) { for (const o of objets) {
      const d2 = (o.x - dernier.x) ** 2 + (o.z - dernier.z) ** 2, r = (o.h > 0 ? distance : portee(o.type)) + 7; if (d2 > r * r || d2 < 105 * 105 !== pres) continue;
      const l = proches[o.type], i = n[o.type]; if (i >= l[0].instanceMatrix.count) continue;
      matrice(o); couleur.setRGB(o.teinte, o.teinte, o.teinte); for (const m of l) { m.setMatrixAt(i, M); m.setColorAt(i, couleur); } n[o.type]++;
    } if (pres) for (const t of TYPES) for (const m of proches[t]) m.pres = n[t]; }
    for (const t of TYPES) for (const m of proches[t]) { m.count = n[t]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
  return { placer, ajouterObstacle, obstacles, creer, suivre, pourReflet, renverser, secouer, animer, objets };
})();
