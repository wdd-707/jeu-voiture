// Le relief, le sol (forêt, désert, roche, neige) et la route.
const Terrain = (() => {
  const { demi, maille, graine } = REGLAGES.monde, G = 2 * demi / maille + 1;
  const W = REGLAGES.piste.demiLargeur, BORD = W + 0.9, TALUS = W + 3;
  const grille = new Float32Array(G * G), proche = new Float32Array(G * G).fill(1e9);

  // 0 = forêt, 1 = désert
  function desert(x, z) { return lisse(-70, 90, x * 0.75 + z * 0.55 + Bruit.fbm(x / 170, z / 170, 3, graine + 40) * 190 - 40); }

  const VOLCAN = { x: 900, z: 2900, r: 2300, h: 1350 };
  function naturel(x, z) {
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

  function construire() {
    Piste.poserSurRelief(naturel); Piste.calculerTrajectoire();
    const idx = new Int32Array(G * G).fill(-1), R = 18;
    for (let i = 0; i < Piste.N; i++) {
      const cx = Math.round((Piste.x[i] + demi) / maille), cz = Math.round((Piste.z[i] + demi) / maille);
      for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
        const gx = cx + a, gz = cz + b; if (gx < 0 || gz < 0 || gx >= G || gz >= G) continue;
        const d = Math.hypot(gx * maille - demi - Piste.x[i], gz * maille - demi - Piste.z[i]), k = gz * G + gx;
        if (d < proche[k]) { proche[k] = d; idx[k] = i; }
      }
    }
    for (let gz = 0; gz < G; gz++) for (let gx = 0; gx < G; gx++) {
      const x = gx * maille - demi, z = gz * maille - demi, k = gz * G + gx;
      let h = naturel(x, z);
      if (idx[k] >= 0) { const p = Piste.situer(x, z, idx[k]); proche[k] = p.distance; h = melange(p.y - 0.3, h, lisse(11, 64, p.distance)); }
      grille[k] = h;
    }
  }

  function relief(x, z) { // hauteur du terrain, sans la route
    const fx = borner((x + demi) / maille, 0, G - 1.001), fz = borner((z + demi) / maille, 0, G - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * G + i;
    return u + v < 1 ? grille[k] + (grille[k + 1] - grille[k]) * u + (grille[k + G] - grille[k]) * v
      : grille[k + G + 1] + (grille[k + G] - grille[k + G + 1]) * (1 - u) + (grille[k + 1] - grille[k + G + 1]) * (1 - v);
  }
  function sol(x, z, indice) { // hauteur sous une roue, route comprise
    const p = Piste.situer(x, z, indice), d = Math.abs(p.d);
    if (p.distance > 14 || d >= TALUS) return relief(x, z);
    return d <= BORD ? p.y : melange(p.y, relief(x, z), (d - BORD) / (TALUS - BORD));
  }

  // Y a-t-il une flaque sous cette roue ? (0 à 1) Même formule que dans le dessin de la route.
  let taches = null; const lireTaches = p => { taches = p; };
  function flaque(x, z, d) {
    if (!taches || Math.abs(d) > 6.2) return 0; const u = v => ((v % 1) + 1) % 1, i = Math.floor(u(x / 40 + .4) * 512), j = Math.floor(u(z / 40 + .4) * 512), plaq = taches[(j * 512 + i) * 4 + 1] / 255;
    return lisse(.545, .60, plaq * .72 + .07 + Math.exp(-(((Math.abs(d) - 1.9) / .7) ** 2)) * .05 + lisse(4, 6.4, Math.abs(d)) * .05) * (1 - desert(x, z));
  }

  // ---------- Affichage ----------
  const uniformes = { masque: { value: null } };

  function materiauSol(tex, details) {
    const m = new THREE.MeshLambertMaterial();
    if (details) m.defines = { ...m.defines, DETAILS: 1 };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniformes, { taches: { value: tex.taches } });
      for (const [n, t] of [["Herbe", tex.herbe], ["Foret", tex.foret], ["Sable", tex.sable], ["Roche", tex.roche]]) { s.uniforms["c" + n] = { value: t.c }; if (details) s.uniforms["n" + n] = { value: t.n }; }
      s.fragmentShader = s.fragmentShader.replace("void main() {", `
        uniform sampler2D masque, taches, cHerbe, cForet, cSable, cRoche;
        #ifdef DETAILS
          uniform sampler2D nHerbe, nForet, nSable, nRoche;
        #endif
        void main() {`)
      .replace("#include <map_fragment>", `
        vec3 N0 = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix));
        vec2 P = vMonde.xz; float loin = length(vMonde - cameraPosition);
        vec4 mq = texture2D(masque, P / ${(2 * demi).toFixed(1)} + 0.5);
        float dehors = step(${demi.toFixed(1)}, max(abs(P.x), abs(P.y)));
        mq = mix(mq, vec4(smoothstep(-70.0, 90.0, P.x * 0.75 + P.y * 0.55 - 40.0), 1.0, 0.6, 1.0), dehors);
        vec2 uh = P / 5.0, uf = P / 4.3, us = P / 6.5, ur = vec2(P.x * 0.75 + P.y * 0.66, vMonde.y * 1.15 + (P.x - P.y) * 0.22) / 11.0;
        vec2 dx = dFdx(P), dy = dFdy(P), rx = dFdx(ur), ry = dFdy(ur);
        vec4 gt = texture2D(taches, P / 78.0); float g1 = gt.r, g2 = gt.g, e2 = texture2D(taches, vMonde.xz / 700.0 + vMonde.y / 900.0).r;
        float pente0 = 1.0 - N0.y, base = mq.r + (g1 - 0.45) * 0.5;
        // On ne lit que les matières réellement visibles à cet endroit.
        bool net = loin < mix(6000.0, 430.0, fogNear), vert = base < 0.83 && net, ocre = base > 0.17 && net, roc = pente0 > 0.09 && net;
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
          float force = 1.0 - smoothstep(90.0, 170.0, loin);
          normal = normalize(normal + (viewMatrix * vec4((q.x * 2.0 - 1.0) * force, 0.0, (q.y * 2.0 - 1.0) * force, 0.0)).xyz * 1.1);
          creux = mix(1.0, q.w, force);
        }
        #endif`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= ombreLoin;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * ambiance(N0) * creux * mix(0.55, 1.0, mq.g);`);
    };
    m.customProgramCacheKey = () => "sol" + (details ? 1 : 0);
    return m;
  }

  function maillageTerrain(materiau) {
    const pos = new Float32Array(G * G * 3), nor = new Float32Array(G * G * 3);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const k = j * G + i, g = (a, b) => grille[borner(b, 0, G - 1) * G + borner(a, 0, G - 1)];
      pos.set([i * maille - demi, grille[k], j * maille - demi], k * 3);
      const nx = g(i - 1, j) - g(i + 1, j), nz = g(i, j - 1) - g(i, j + 1), l = Math.hypot(nx, 2 * maille, nz);
      nor.set([nx / l, 2 * maille / l, nz / l], k * 3);
    }
    const P = new THREE.BufferAttribute(pos, 3), Nn = new THREE.BufferAttribute(nor, 3), groupe = new THREE.Group(), T = 32;
    for (let cz = 0; cz < G - 1; cz += T) for (let cx = 0; cx < G - 1; cx += T) { // par carrés, pour ne dessiner que le visible
      const ind = [], boite = new THREE.Box3();
      for (let j = cz; j < cz + T; j++) for (let i = cx; i < cx + T; i++) {
        const k = j * G + i; ind.push(k, k + G, k + 1, k + 1, k + G, k + G + 1);
        boite.expandByPoint(new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]));
      }
      boite.expandByScalar(maille);
      const g = new THREE.BufferGeometry(); g.setAttribute("position", P); g.setAttribute("normal", Nn); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ind), 1));
      g.boundingBox = boite; g.boundingSphere = boite.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(g, materiau); mesh.receiveShadow = true; groupe.add(mesh);
    }
    // Montagnes lointaines, avec des mailles plus grandes.
    const L = 5600, M = 56, n = Math.round(2 * L / M), p2 = [], i2 = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = i * M - L, z = j * M - L, b = Math.max(Math.abs(x), Math.abs(z));
      p2.push(x, naturel(x, z) - (b < demi + M ? 9 : 0), z);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * M - L, z = j * M - L; if (Math.max(Math.abs(x + M / 2), Math.abs(z + M / 2)) < demi - 1.6 * M) continue;
      const k = j * (n + 1) + i; i2.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
    }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute("position", new THREE.Float32BufferAttribute(p2, 3)); g2.setIndex(i2); g2.computeVertexNormals();
    groupe.add(new THREE.Mesh(g2, materiau));
    return groupe;
  }

  // Relief très simplifié, visible uniquement dans le reflet de l'eau : sans lui, l'eau montrait le ciel à la place des collines.
  function maillageReflet() {
    const g = [], c = [], ind = [], ajout = (x, y, z, n) => { const d = desert(x, z), l = Math.max(0, n.dot(SOLEIL)) * 2.6, nei = lisse(430, 640, y), a = [melange(.105, .43, d), melange(.115, .29, d), melange(.040, .16, d)].map(v => melange(v, .8, nei)); g.push(x, y, z); c.push(a[0] * (l + .5), a[1] * (l * .80 + .52), a[2] * (l * .58 + .56)); };
    const grillage = (n, pas, orig, h, saute) => { const b = g.length / 3, N = new THREE.Vector3(); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = orig + i * pas, z = orig + j * pas; N.set(h(x - pas / 2, z) - h(x + pas / 2, z), pas, h(x, z - pas / 2) - h(x, z + pas / 2)).normalize(); ajout(x, h(x, z) - (distanceRoute(x, z) < 26 && !saute ? 1.6 : .3), z, N); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (saute && Math.max(Math.abs(orig + (i + .5) * pas), Math.abs(orig + (j + .5) * pas)) < demi - pas) continue; const k = b + j * (n + 1) + i; ind.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } };
    grillage(96, 16, -demi, relief, false); grillage(56, 200, -5600, naturel, true);
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(g, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); geo.setIndex(ind);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })); m.layers.set(1); m.frustumCulled = false; m.onBeforeRender = () => m.material.color.setScalar(1 - .70 * METEO.value); return m;
  }

  // Matériau de la route : asphalte, lignes, traces de pneus, zones mouillées et reflets.
  function materiauRoute(tex, details, reflet) {
    const m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    m.defines = { ...m.defines, ...(details && { DETAILS: 1 }), ...(reflet.actif && { REFLET: 1 }) };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniformes, { cAsp: { value: tex.asphalte.c }, nAsp: { value: tex.asphalte.n }, cSab: { value: tex.sable.c }, cFor: { value: tex.foret.c }, taches: { value: tex.taches } }, reflet.uniformes);
      s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec4 route; varying vec4 vR; void main() { vR = route;");
      s.fragmentShader = s.fragmentShader.replace("void main() {", `
        varying vec4 vR; // écart latéral, distance, courbure, désert
        uniform sampler2D masque, cAsp, nAsp, cSab, cFor, taches;
        #ifdef REFLET
          uniform sampler2D imageReflet; uniform mat4 matReflet; uniform vec3 centreReflet;
        #endif
        float bande(float x, float l){ float w = fwidth(x) + 0.004; return 1.0 - smoothstep(l - w, l + w, abs(x)); }
        void main() {`)
      .replace("#include <map_fragment>", `
        vec3 N1 = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix));
        float d = vR.x, ad = abs(d), q = vR.y, sec = vR.w; vec2 P = vMonde.xz;
        float loin = length(vMonde - cameraPosition);
        vec4 mq = texture2D(masque, P / ${(2 * demi).toFixed(1)} + 0.5);
        vec4 t = texture2D(cAsp, P / 2.6); float usure = texture2D(taches, P / 72.0).r, plaq = texture2D(taches, P / 40.0 + 0.4).g;
        vec3 col = mix(vec3(0.030), t.rgb * t.rgb, 0.72);
        col *= 0.75 + usure * 0.65;
        // Réparations rectangulaires de la chaussée
        vec2 cel = vec2(floor(q / 23.0), floor((d + 6.5) / 3.25)); float al = fract(sin(dot(cel, vec2(12.99, 78.23))) * 43758.5);
        col *= al > 0.90 ? 0.68 : (al < 0.08 ? 1.22 : 1.0);
        // Gomme déposée sur la trajectoire
        float gomme = (exp(-pow((ad - 1.9) / 0.55, 2.0)) + exp(-pow((ad - 3.6) / 0.6, 2.0)) * 0.5) * (0.35 + usure * 0.5);
        col *= 1.0 - gomme * 0.45;
        // Lignes peintes, un peu effacées
        float peinture = bande(ad - 5.95, 0.075) + bande(d, 0.065) * step(fract(q / 12.0), 0.42);
        float dep = q; float damier = 0.0;
        if (dep < 1.6 && ad < 5.9) { damier = 1.0; float k = mod(floor(q / 0.8) + floor((d + 8.0) / 0.8), 2.0); col = mix(vec3(0.03), vec3(0.62), k); }
        float efface = smoothstep(0.18, 0.55, t.a + usure * 0.55);
        col = mix(col, vec3(0.60, 0.59, 0.55) * (0.8 + 0.3 * t.a), clamp(peinture, 0.0, 1.0) * efface * 0.92);
        // Vibreurs rouges et blancs dans les virages
        float vib = smoothstep(0.0045, 0.0060, abs(vR.z)) * smoothstep(6.40, 6.44, ad) * (1.0 - smoothstep(7.36, 7.40, ad));
        float alt = smoothstep(-0.06, 0.06, sin(q * 3.14159 / 1.5));
        col = mix(col, mix(vec3(0.42, 0.030, 0.018), vec3(0.62, 0.60, 0.56), alt) * (0.65 + 0.45 * t.a), vib);
        // Bas-côté : terre ou sable qui mord sur l'asphalte
        vec2 pdx = dFdx(P), pdy = dFdy(P); vec4 ts = vec4(0.6, 0.5, 0.38, 0.4), tf = vec4(0.32, 0.28, 0.2, 0.4); if (sec > 0.02) ts = textureGrad(cSab, P / 6.5, pdx / 6.5, pdy / 6.5); if (ad > 5.0) tf = textureGrad(cFor, P / 4.3, pdx / 4.3, pdy / 4.3); // bas-côté : lu seulement au bord
        vec3 bas = mix(tf.rgb * tf.rgb * vec3(1.25, 1.15, 1.0) + 0.008, ts.rgb * ts.rgb, sec);
        float mord = smoothstep(-0.25, 0.25, ad - mix(6.95, 6.6, sec) + (tf.a - 0.5) * 1.5 + (usure - 0.5) * 1.0) * (1.0 - vib);
        float voile = sec * smoothstep(0.70, 1.0, plaq * 0.8 + ad * 0.075) * 0.6;
        mord = max(mord, voile * (1.0 - vib) * (0.4 + 0.6 * ts.a));
        col = mix(col, bas, mord);
        // Eau : la rugosité sépare la route mouillée (lisse) de la route sèche (mate)
        
        float humide = smoothstep(0.30, 0.75, (1.0 - sec) * 0.62 + (texture2D(taches, P / 208.0 + 0.2).r - 0.5) * 1.6) * (1.0 - sec);
        float flaque = humide * smoothstep(0.545, 0.60, plaq * 0.72 + (0.5 - t.a) * 0.10 + humide * 0.10 + exp(-pow((ad - 1.9) / 0.7, 2.0)) * 0.05 + smoothstep(4.0, 6.4, ad) * 0.05) * (1.0 - vib) * (1.0 - mord) * (1.0 - smoothstep(5.9, 6.5, ad));
        humide = max(humide, fogNear * 0.45 * (1.0 - sec)); humide *= 1.0 - mord * 0.7;
        col *= mix(1.0, 0.52, humide * (1.0 - 0.6 * peinture));
        diffuseColor.rgb = col;
        float ombreLoin = mix(1.0, mq.g, smoothstep(45.0, 75.0, loin));`)
      .replace("#include <normal_fragment_maps>", `
        vec2 rel = vec2(0.0); float creux = 1.0;
        #ifdef DETAILS
        if (loin < 90.0) { vec4 nq = texture2D(nAsp, P / 2.6); float fo = 1.0 - smoothstep(25.0, 90.0, loin);
          rel = (nq.xy * 2.0 - 1.0) * fo; creux = mix(1.0, nq.w, fo);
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
          vec3 fond = mix(vec3(0.36, 0.29, 0.20), vec3(0.085, 0.105, 0.060) * (1.0 - 0.62 * fogNear), 1.0 - sec), im = mix(fond, cielBase(rf) * vec3(0.72, 0.78, 0.86), smoothstep(boise, boise + 0.22, rf.y));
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
          outgoingLight = mix(outgoingLight, im, clamp(fr * mix(0.20, 1.65, eau), 0.0, 0.92)) + vec3(1.0, 0.78, 0.52) * eclat * min(lum, 1.0) * (1.0 - fogNear) * (0.12 + eau) * (1.0 - mord);
        }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => "route" + (details ? 1 : 0) + (reflet.actif ? 1 : 0);
    return m;
  }

  function maillageRoute(materiau) {
    const C = [[-TALUS, -0.75], [-BORD, -0.03], [-W, 0], [-3, 0.02], [0, 0.03], [3, 0.02], [W, 0], [BORD, -0.03], [TALUS, -0.75]], n = C.length;
    const { N } = Piste, pos = [], att = [], groupe = new THREE.Group(), T = 40;
    // Courbure lissée : elle décide de l'emplacement des vibreurs.
    const cb = Array.from({ length: N }, (_, i) => { let s = 0; for (let k = -6; k <= 6; k++) s += angleCourt(Piste.cap[Piste.m(i + k + 1)] - Piste.cap[Piste.m(i + k)]); return s / 13 / Piste.pas; });
    for (let i = 0; i <= N; i++) { const j = i % N; for (const [d, h] of C) {
      pos.push(Piste.x[j] - Piste.tz[j] * d, Piste.y[j] + h, Piste.z[j] + Piste.tx[j] * d);
      att.push(d, i * Piste.pas, cb[j], desert(Piste.x[j], Piste.z[j]));
    } }
    const base = new THREE.BufferGeometry(), tout = [];
    for (let i = 0; i < N; i++) for (let c = 0; c < n - 1; c++) { const a = i * n + c; tout.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
    base.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); base.setAttribute("route", new THREE.Float32BufferAttribute(att, 4)); base.setIndex(tout); base.computeVertexNormals();
    for (let i = 0; i < N; i += T) {
      const g = new THREE.BufferGeometry(); for (const k of ["position", "normal", "route"]) g.setAttribute(k, base.attributes[k]);
      const deb = i * (n - 1) * 6, fin = Math.min(N, i + T) * (n - 1) * 6; g.setIndex(tout.slice(deb, fin));
      const boite = new THREE.Box3(); for (let k = i * n; k <= Math.min(N, i + T) * n; k++) boite.expandByPoint(new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]));
      g.boundingBox = boite; g.boundingSphere = boite.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(g, materiau); mesh.receiveShadow = true; groupe.add(mesh);
    }
    return groupe;
  }

  // Image « masque » : désert, ombre des arbres au loin, densité de forêt, proximité de la route.
  function creerMasque(arbres) {
    const T = 512, m = 2 * demi / T, d = new Uint8Array(T * T * 4), ombre = new Float32Array(T * T).fill(1), foret = new Float32Array(T * T);
    const sx = -SOLEIL.x / Math.hypot(SOLEIL.x, SOLEIL.z), sz = -SOLEIL.z / Math.hypot(SOLEIL.x, SOLEIL.z), pente = Math.hypot(SOLEIL.x, SOLEIL.z) / SOLEIL.y;
    for (const a of arbres) {
      const l = a.h * pente * 0.8, ci = Math.round((a.x + demi) / m), cj = Math.round((a.z + demi) / m), R = Math.ceil((l + 5) / m);
      for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
        if (i < 0 || j < 0 || i >= T || j >= T) continue;
        const dx = i * m - demi - a.x, dz = j * m - demi - a.z, le = dx * sx + dz * sz, la = Math.abs(dx * sz - dz * sx), k = j * T + i;
        if (le > -3 && le < l) ombre[k] *= 1 - 0.75 * Math.max(0, 1 - la / (a.h * 0.26)) * Math.min(1, (l - le) / l + 0.3);
        foret[k] += Math.max(0, 1 - Math.hypot(dx, dz) / 7) * 0.6;
      }
    }
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const k = j * T + i, x = i * m - demi, z = j * m - demi;
      const g = proche[borner(Math.round((z + demi) / maille), 0, G - 1) * G + borner(Math.round((x + demi) / maille), 0, G - 1)];
      d[k * 4] = desert(x, z) * 255; d[k * 4 + 1] = Math.max(0.12, ombre[k]) * 255; d[k * 4 + 2] = Math.min(1, foret[k]) * 255; d[k * 4 + 3] = borner((g - 6) / 26, 0, 1) * 255;
    }
    const t = new THREE.DataTexture(d, T, T); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    uniformes.masque.value = t;
    return t;
  }
  function imageHauteurs() {
    const t = new THREE.DataTexture(grille, G, G, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t;
  }
  const distanceRoute = (x, z) => proche[borner(Math.round((z + demi) / maille), 0, G - 1) * G + borner(Math.round((x + demi) / maille), 0, G - 1)];

  return { flaque, lireTaches, G, W, BORD, construire, relief, sol, desert, distanceRoute, materiauSol, maillageTerrain, maillageReflet, materiauRoute, maillageRoute, creerMasque, imageHauteurs, uniformes };
})();
