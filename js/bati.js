// Construction : un petit « maçon » qui assemble des murs, des poutres et des toits en un seul maillage,
// et l'unique matériau qui les habille (crépi, brique, béton, tuiles, métal, verre...).
const Bati = (() => {
  const VERRE = 20, LISSE = 21, LAMPE = 22, ENSEIGNE = 23, FEU = 24; // couches sans texture : vitrage, peinture lisse, lumière, image d'enseigne
  let rang = {};
  const V = (x, y, z) => new THREE.Vector3(x, y, z), n1 = V(0, 0, 0), a1 = V(0, 0, 0), b1 = V(0, 0, 0);

  class Macon {
    constructor(simple = false) { this.simple = simple; this.p = []; this.n = []; this.u = []; this.c = []; this.k = []; this.i = []; this.r = []; this.role = 0; this.M = new THREE.Matrix4(); this.pile = []; this.sol = 0; }
    pousser(x = 0, y = 0, z = 0, ry = 0) { this.pile.push(this.M.clone()); this.M.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); return this; }
    tirer() { this.M = this.pile.pop(); return this; }
    // Quatre coins, dans le sens inverse des aiguilles d'une montre vus de dehors. uv : [u0, v0, u1, v1] en mètres.
    quad(a, b, c, d, couche, teinte, uv, ombre = [1, 1, 1, 1]) {
      const M = this.M, q = this.p.length / 3, P = [a, b, c, d].map(p => p.clone().applyMatrix4(M)); n1.crossVectors(a1.subVectors(P[1], P[0]), b1.subVectors(P[3], P[0])); if (n1.lengthSq() < 1e-10) n1.crossVectors(a1.subVectors(P[2], P[1]), b1.subVectors(P[3], P[1])); n1.normalize();
      const L = a.distanceTo(b), H = a.distanceTo(d), [u0, v0, u1, v1] = uv || [0, 0, L, H], t = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      P.forEach((p, i) => { this.p.push(p.x, p.y, p.z); this.n.push(n1.x, n1.y, n1.z); this.u.push(t[i][0], t[i][1]); this.c.push(teinte[0] * ombre[i], teinte[1] * ombre[i], teinte[2] * ombre[i]); this.k.push(couche); this.r.push(this.role); });
      this.i.push(q, q + 1, q + 2, q, q + 2, q + 3); return this;
    }
    // Rectangle dans le plan local z, tourné vers +z.
    mur(x0, y0, x1, y1, z, couche, teinte, ombre) { return this.quad(V(x0, y0, z), V(x1, y0, z), V(x1, y1, z), V(x0, y1, z), couche, teinte, [x0, y0, x1, y1], ombre); }
    // Pavé droit centré en x et z, posé à la hauteur y. faces : lettres parmi h (haut) b (bas) a (avant) r (arrière) g d
    boite(x, y, z, lx, ly, lz, couche, teinte, faces = "hbargd") {
      const X = lx / 2, Z = lz / 2, A = V(x - X, y, z + Z), B = V(x + X, y, z + Z), C = V(x + X, y, z - Z), D = V(x - X, y, z - Z), h = p => p.clone().setY(y + ly), t = teinte, k = couche;
      for (const f of faces) f === "a" ? this.quad(A, B, h(B), h(A), k, t, [x - X, y, x + X, y + ly]) : f === "r" ? this.quad(C, D, h(D), h(C), k, t, [-x - X, y, X - x, y + ly]) : f === "d" ? this.quad(B, C, h(C), h(B), k, t, [-z - Z, y, Z - z, y + ly]) : f === "g" ? this.quad(D, A, h(A), h(D), k, t, [z - Z, y, z + Z, y + ly]) : f === "h" ? this.quad(h(A), h(B), h(C), h(D), k, t, [x - X, -z - Z, x + X, Z - z]) : this.quad(D, C, B, A, k, t, [x - X, z - Z, x + X, z + Z]);
      return this;
    }
    // Poutre entre deux points : section l × h. profil "I" : deux semelles et une âme.
    poutre(a, b, l, h, couche, teinte, profil) {
      const d = V(0, 0, 0).subVectors(b, a), L = d.length(); d.normalize(); const haut = Math.abs(d.y) > .97 ? V(1, 0, 0) : V(0, 1, 0), s = V(0, 0, 0).crossVectors(d, haut).normalize(), u = V(0, 0, 0).crossVectors(s, d).normalize();
      const boite = (cs, cu, w, e) => { const co = (i, j, p) => p.clone().addScaledVector(s, cs + i * w / 2).addScaledVector(u, cu + j * e / 2), f = (i0, j0, i1, j1, lar) => this.quad(co(i0, j0, a), co(i0, j0, b), co(i1, j1, b), co(i1, j1, a), couche, teinte, [0, 0, L, lar]); f(1, -1, 1, 1, e); f(-1, 1, -1, -1, e); f(1, 1, -1, 1, w); f(-1, -1, 1, -1, w); };
      if (profil === "I" && !this.simple) { const e = Math.max(.025, h * .07); boite(0, h / 2 - e / 2, l, e); boite(0, -h / 2 + e / 2, l, e); boite(0, 0, e * .8, h - 2 * e); } else boite(0, 0, l, h); return this;
    }
    cylindre(x, y, z, r0, r1, h, couche, teinte, n = 10, bouchon = true) {
      const P = (i, r, Y) => V(x + Math.sin(i / n * 6.2832) * r, Y, z + Math.cos(i / n * 6.2832) * r), T = 6.2832 * Math.max(r0, r1);
      for (let i = 0; i < n; i++) { const q = this.n.length; this.quad(P(i, r0, y), P(i + 1, r0, y), P(i + 1, r1, y + h), P(i, r1, y + h), couche, teinte, [i / n * T, y, (i + 1) / n * T, y + h]); [i, i + 1, i + 1, i].forEach((k, j) => { const d = V(Math.sin(k / n * 6.2832), (r0 - r1) / h, Math.cos(k / n * 6.2832)).normalize().transformDirection(this.M); this.n[q + j * 3] = d.x; this.n[q + j * 3 + 1] = d.y; this.n[q + j * 3 + 2] = d.z; });
        if (bouchon && i % 2 === 0) this.quad(V(x, y + h, z), P(i, r1, y + h), P(i + 1, r1, y + h), P(Math.min(n, i + 2), r1, y + h), couche, teinte, [0, 0, r1, r1]); } return this;
    }
    // Câble ou tuyau fin suivant une liste de points.
    fil(points, r, couche, teinte, n = 4) {
      for (let i = 0; i < points.length - 1; i++) { const a = points[i], b = points[i + 1], d = V(0, 0, 0).subVectors(b, a).normalize(), s = V(0, 0, 0).crossVectors(d, Math.abs(d.y) > .97 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), u = V(0, 0, 0).crossVectors(s, d), c = (k, p) => p.clone().addScaledVector(s, Math.cos(k / n * 6.2832) * r).addScaledVector(u, Math.sin(k / n * 6.2832) * r), L = a.distanceTo(b); for (let k = 0; k < n; k++) this.quad(c(k, a), c(k, b), c(k + 1, b), c(k + 1, a), couche, teinte, [0, 0, L, r]); } return this;
    }
    triangle(a, b, c, couche, teinte, uv) { const q = this.p.length / 3; this.quad(a, b, c, c, couche, teinte); if (uv) uv.forEach(([u, v], i) => { this.u[(q + i) * 2] = u; this.u[(q + i) * 2 + 1] = v; if (i === 2) { this.u[(q + 3) * 2] = u; this.u[(q + 3) * 2 + 1] = v; } }); this.i.length -= 3; return this; }
    get triangles() { return this.i.length / 3; }
    geo() {
      const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute("position", F(this.p, 3)); g.setAttribute("normal", F(this.n, 3)); g.setAttribute("uv", F(this.u, 2)); g.setAttribute("color", F(this.c, 3)); g.setAttribute("couche", F(this.k, 1)); if (this.avecRole) g.setAttribute("role", F(this.r, 1)); g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
    }
    mesh(materiau, ombre = true) { const m = new THREE.Mesh(this.geo(), materiau); m.castShadow = ombre; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
  }

  function preparer(tex) { rang = tex.bati.rang; }
  // varie : le modèle est partagé par plusieurs bâtiments ; chaque exemplaire apporte ses couleurs (mur, toit, volets, devanture) et son enseigne.
  function materiau(tex, details, enseignes, varie = false) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), T = tex.bati.tailles; if (details) m.defines = { ...m.defines, DETAILS: 1 }; if (varie) m.defines = { ...m.defines, VARIE: 1 };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { bC: { value: tex.bati.c }, bN: { value: tex.bati.n }, taches: { value: tex.taches }, enseignes: { value: enseignes || tex.taches } });
      s.vertexShader = s.vertexShader.replace("void main() {", `attribute float couche; flat varying float vK; varying vec2 vB;
#ifdef VARIE
attribute float role, ens; attribute vec3 tMur, tToit, tVolet, tDev;
#endif
void main() { vK = couche; vB = uv;`).replace("#include <color_vertex>", `#include <color_vertex>
#ifdef VARIE
 vColor.rgb *= role < 0.5 ? vec3(1.0) : role < 1.5 ? tMur : role < 2.5 ? tToit : role < 3.5 ? tVolet : role < 4.5 ? tDev : vec3(1.0); if (role > 4.5) vB += vec2(mod(ens, 2.0) * ${(764 / 2048).toFixed(6)}, -floor(ens / 2.0) * ${(114 / 2048).toFixed(6)});
#endif`);
      s.fragmentShader = s.fragmentShader.replace("void main() {", `precision highp sampler2DArray; uniform sampler2DArray bC, bN; uniform sampler2D taches, enseignes; flat varying float vK; varying vec2 vB; const float TA[${T.length}] = float[${T.length}](${T.map(t => t.toFixed(2)).join(",")});
        const float RU[${T.length}] = float[${T.length}](0.95, 0.88, 0.85, 0.78, 0.62, 0.72, 0.42, 0.72, 0.46, 0.80, 0.90, 0.45, 0.82);
        float hb(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main() {`)
      .replace("#include <map_fragment>", `
        vec3 NG = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix)); if (!gl_FrontFacing) NG = -NG; float loin = length(vMonde - cameraPosition); int K = int(vK + 0.5);
        vec2 ub = vB / (K < ${T.length} ? TA[K] : 1.0), dbx = dFdx(ub), dby = dFdy(ub); float emis = 0.0, verre = 0.0, creux = 1.0, rug = K < ${T.length} ? RU[K] : 0.38; vec2 rel = vec2(0.0); vec3 lueur = vec3(0.0);`)
      .replace("#include <color_fragment>", `
        vec3 teinte = vColor.rgb; float sale = texture2D(taches, vec2(vB.x, vB.y * 0.22 + vMonde.y * 0.05) / 9.0 + vMonde.xz / 90.0).g;
        if (K < ${T.length}) { vec4 t = textureGrad(bC, vec3(ub, vK), dbx, dby); diffuseColor.rgb = t.rgb * t.rgb * teinte;
          #ifdef DETAILS
            if (loin < 85.0) { vec4 q = textureGrad(bN, vec3(ub, vK), dbx, dby); float fo = 1.0 - smoothstep(45.0, 85.0, loin); rel = (q.xy * 2.0 - 1.0) * fo; creux = mix(1.0, q.w, fo); }
          #endif
          if (abs(NG.y) < 0.6) { diffuseColor.rgb *= 1.0 - 0.24 * smoothstep(0.46, 0.74, sale); // coulures et salissures
            if (K < 4) { float pied = smoothstep(-0.1, 1.5 + sale, vB.y); diffuseColor.rgb *= mix(vec3(0.66, 0.63, 0.57), vec3(1.0), pied); creux *= mix(0.70, 1.0, smoothstep(0.0, 1.8, vB.y)); } } // pied de mur : humidité, poussière et moins de lumière
        } else if (K == ${VERRE}) { verre = 1.0; diffuseColor.rgb = vec3(0.012, 0.015, 0.018) + teinte * 0.02; vec2 ce = floor(vMonde.xz * 0.7) + floor(vMonde.y / 2.8) * 7.0; float ec = hb(ce); if (ec > 0.80 && teinte.r > 0.35) emis = 0.45 * teinte.r; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.27, 0.23), step(0.35, teinte.r) * step(ec, 0.42) * smoothstep(0.30, 0.36, abs(fract(vB.x) - 0.5)) * 0.5);
          if (teinte.r > 0.35 && loin < 70.0) { // vraie profondeur derrière la vitre : murs, plafond, plancher et fond de la pièce
            vec3 ta = normalize(cross(vec3(0.0, 1.0, 0.0), NG)), vd = normalize(vMonde - cameraPosition), rd = vec3(dot(vd, ta) / 3.0, vd.y / 2.85, max(-dot(vd, NG), 0.02) / 4.2); vec2 pc = vec2(vB.x / 3.0 + 0.5, (vB.y - 0.45) / 2.85), pf = fract(pc); vec3 tt = vec3((step(0.0, rd.x) - pf.x) / (abs(rd.x) < 1e-4 ? 1e-4 : rd.x), (step(0.0, rd.y) - pf.y) / (abs(rd.y) < 1e-4 ? 1e-4 : rd.y), 1.0 / rd.z); float tm = min(tt.x, min(tt.y, tt.z)); vec3 hp = vec3(pf, 0.0) + rd * tm; float h0 = hb(floor(pc) + floor(vMonde.xz / 9.0)); vec3 mu = mix(vec3(0.42, 0.36, 0.28), vec3(0.34, 0.38, 0.38), h0), pi = tm == tt.y ? (rd.y > 0.0 ? vec3(0.55) : vec3(0.20, 0.13, 0.08)) : mu;
            if (tm == tt.z) { vec2 q = hp.xy; pi = mix(pi, vec3(0.10, 0.07, 0.05), step(abs(q.x - 0.25 - 0.4 * h0), 0.13) * step(q.y, 0.72)); pi = mix(pi, vec3(0.16, 0.22, 0.24) + 0.2 * h0, step(abs(q.x - 0.75 + 0.3 * h0), 0.12) * step(abs(q.y - 0.58), 0.11)); pi = mix(pi, vec3(0.13, 0.10, 0.09) + 0.12 * vec3(h0, 0.4 * h0, 0.2), step(abs(q.x - 0.62), 0.22) * step(q.y, 0.30)); }
            float allume = step(0.72, h0); lueur = pi * mix(vec3(0.10, 0.11, 0.12), vec3(1.0, 0.72, 0.42) * 0.85, allume) * (1.0 - 0.55 * hp.z) ; emis = 0.0; } } // rideaux et pièces éclairées
        else if (K == ${FEU}) { float te = mod(fogFar + (teinte.g > 0.5 ? 13.0 : 0.0), 26.0), al = teinte.r < 0.25 ? step(13.0, te) : teinte.r < 0.75 ? step(10.0, te) * step(te, 13.0) : step(te, 10.0); vec3 cf = teinte.r < 0.25 ? vec3(1.0, 0.05, 0.02) : teinte.r < 0.75 ? vec3(1.0, 0.45, 0.02) : vec3(0.05, 1.0, 0.35); diffuseColor.rgb = cf * 0.05; lueur = cf * al * 5.0; } // feux tricolores
        else if (K == ${LAMPE}) { diffuseColor.rgb = teinte * 0.4; emis = 1.0; }
        else if (K == ${ENSEIGNE}) { vec4 t = texture2D(enseignes, vB); diffuseColor.rgb = t.rgb * t.rgb * teinte; }
        else diffuseColor.rgb = teinte * (0.90 + 0.20 * sale);
        // Neige posée sur tout ce qui regarde le ciel, dans la région froide.
        if (vMonde.z < -760.0 && vMonde.z > -2300.0) { float fr = smoothstep(-790.0, -920.0, vMonde.z) * smoothstep(55.0, 175.0, (pow(dot(pow(abs((vMonde.xz - vec2(${Terrain.VILLE.x.toFixed(1)}, ${Terrain.VILLE.z.toFixed(1)})) / vec2(${Terrain.VILLE.rx.toFixed(1)}, ${Terrain.VILLE.rz.toFixed(1)})), vec2(3.0)), vec2(1.0)), 0.3333) - 1.0) * 320.0); if (fr > 0.01) { float po = fr * smoothstep(0.45, 0.80, NG.y + (sale - 0.45) * 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.83, 0.90), po); emis *= 1.0 - po; rel *= 1.0 - po; } }`)
      .replace("#include <normal_fragment_maps>", `{ vec3 ta = abs(NG.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), NG)), bi = cross(NG, ta); normal = normalize(normal + (viewMatrix * vec4(ta * rel.x + bi * rel.y, 0.0)).xyz * 0.9); }`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse += diffuseColor.rgb * ambiance(NG) * creux * mix(0.72, 1.0, smoothstep(-0.9, 0.2, NG.y));`)
      .replace("#include <opaque_fragment>", `
        outgoingLight += lueur; if (verre < 0.5 && rug < 0.94) { // brillance : soleil et ciel, selon la rugosité de la matière
          vec3 vu = normalize(cameraPosition - vMonde), nm = normalize(inverseTransformDirection(normal, viewMatrix)), mi = normalize(vu + DIR_SOLEIL); float li = 1.0 - rug, lum = min(1.0, dot(reflectedLight.directDiffuse, vec3(1.0)) / max(dot(diffuseColor.rgb, vec3(1.0)), 0.01)), fr = 0.04 + 0.5 * li * pow(1.0 - clamp(dot(vu, nm), 0.0, 1.0), 4.0);
          outgoingLight += vec3(1.0, 0.82, 0.60) * pow(max(dot(nm, mi), 0.0), mix(6.0, 140.0, li * li)) * li * li * 2.2 * lum * (1.0 - fogNear); if (loin < 90.0) { vec3 rf = reflect(-vu, nm); outgoingLight += cielBase(normalize(vec3(rf.x, max(rf.y, 0.03), rf.z))) * fr * li * creux * smoothstep(-0.25, 0.25, rf.y); } }
        float soir = max(fogNear, fogColor.r); outgoingLight += (K == ${LAMPE} ? teinte * mix(1.2, 5.5, soir) : vec3(1.0, 0.62, 0.30) * mix(0.35, 0.9, soir)) * emis;
        if (verre > 0.5) { vec3 vu = normalize(cameraPosition - vMonde), rf = reflect(-vu, NG); float fr = 0.07 + 0.93 * pow(1.0 - clamp(dot(vu, NG), 0.0, 1.0), 4.0); vec3 im = mix(vec3(0.17, 0.16, 0.14) * mix(1.0, 0.7, soir), cielBase(rf), smoothstep(-0.02, 0.16, rf.y + (hb(floor(vMonde.xz)) - 0.5) * 0.05 * step(0.35, teinte.r))); outgoingLight = mix(outgoingLight, im, clamp(fr * 1.6, 0.0, 0.92)); }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => "bati" + (details ? 1 : 0) + (varie ? "v" : ""); return m;
  }
  return { Macon, preparer, materiau, V, VERRE, LISSE, LAMPE, ENSEIGNE, FEU, get K() { return rang; } };
})();
