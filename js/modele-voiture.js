// Dessin des voitures. Ce sont des modèles originaux : la carrosserie est une surface lisse
// tendue sur des coupes successives, de l'arrière (z négatif) vers l'avant (z positif).
const ModeleVoiture = (() => {
  const RAYON = 0.335, AV = 1.30, AR = -1.24, ARCHE = 0.392;
  const COULEURS = [
    { nom: "Rouge braise", c: 0x9e0b0b, m: 0.25 }, { nom: "Bleu nuit", c: 0x0a2a6b, m: 0.55 }, { nom: "Argent", c: 0x9aa0a5, m: 0.85 },
    { nom: "Orange cuivre", c: 0xc2410a, m: 0.45 }, { nom: "Vert forêt", c: 0x0b3a24, m: 0.5 }, { nom: "Blanc craie", c: 0xc9c7c0, m: 0.0 },
    { nom: "Noir encre", c: 0x0b0c0e, m: 0.4 }, { nom: "Jaune soleil", c: 0xd99a06, m: 0.15 }
  ];
  const MODELES = [
    { nom: "Alizé", type: "Coupé grand tourisme", vitesse: 1, acceleration: 1, adherence: 1, aileron: 0,
      toit: [[-2.15, .84], [-1.8, .935], [-1.2, 1.085], [-.6, 1.215], [-.1, 1.255], [.3, 1.205], [.7, 1.03], [1.05, .85], [1.5, .765], [1.9, .665], [2.15, .55]],
      ceinture: [[-2.15, .78], [-1.7, .885], [-1.15, .895], [-.4, .83], [.5, .795], [1.2, .785], [1.7, .69], [2.15, .53]],
      large: [[-2.15, .85], [-1.6, .945], [-1.2, .965], [-.6, .90], [0, .872], [.6, .885], [1.25, .925], [1.7, .90], [2.0, .82], [2.15, .72]],
      parebrise: [.24, 1.02], lunette: [-1.62, -.62], vitre: [-1.08, .74], gb: .69, gt: .52 },
    { nom: "Sirocco R", type: "Piste, gros appui", vitesse: .965, acceleration: 1.04, adherence: 1.08, aileron: 1,
      toit: [[-2.15, .83], [-1.8, .90], [-1.3, 1.02], [-.7, 1.18], [-.2, 1.225], [.2, 1.185], [.65, 1.01], [1.05, .825], [1.5, .74], [1.9, .63], [2.15, .50]],
      ceinture: [[-2.15, .80], [-1.7, .90], [-1.15, .905], [-.4, .81], [.5, .775], [1.2, .79], [1.7, .67], [2.15, .49]],
      large: [[-2.15, .89], [-1.6, .985], [-1.2, 1.0], [-.6, .90], [0, .865], [.6, .895], [1.25, .965], [1.7, .94], [2.0, .87], [2.15, .78]],
      parebrise: [.18, 1.0], lunette: [-1.55, -.68], vitre: [-1.02, .70], gb: .67, gt: .50 },
    { nom: "Tramontane", type: "Moteur central, vitesse pure", vitesse: 1.045, acceleration: .98, adherence: .97, aileron: 0,
      toit: [[-2.15, .82], [-1.8, .885], [-1.2, .99], [-.6, 1.11], [0, 1.165], [.4, 1.12], [.85, .96], [1.25, .775], [1.6, .675], [1.95, .575], [2.15, .47]],
      ceinture: [[-2.15, .79], [-1.7, .875], [-1.15, .885], [-.4, .77], [.5, .715], [1.2, .755], [1.7, .625], [2.15, .46]],
      large: [[-2.15, .88], [-1.6, .975], [-1.2, .985], [-.6, .885], [0, .855], [.6, .885], [1.25, .945], [1.7, .92], [2.0, .85], [2.15, .75]],
      parebrise: [.32, 1.22], lunette: [-1.45, -.55], vitre: [-.86, .92], gb: .66, gt: .49 }
  ];
  const BAS = [[-2.15, .38], [-1.75, .23], [-1, .165], [1.2, .15], [1.9, .165], [2.15, .21]];

  function courbe(t, z) { // courbe lisse passant par les points donnés
    let i = 0; while (i < t.length - 2 && z > t[i + 1][0]) i++;
    const p = k => t[borner(k, 0, t.length - 1)], [z0, a] = p(i), [z1, b] = p(i + 1), h = z1 - z0, u = borner((z - z0) / h, 0, 1);
    const ta = i > 0 ? (b - p(i - 1)[1]) / (z1 - p(i - 1)[0]) : (b - a) / h, tb = i < t.length - 2 ? (p(i + 2)[1] - a) / (p(i + 2)[0] - z0) : (b - a) / h;
    const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * ta + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * tb;
  }

  function carrosserie(M, nz, nv) {
    const K = 12, pos = [], forme = [], ind = [], C = 2 * nv + 1;
    for (let i = 0; i <= nz; i++) {
      const s = i / nz * 2 - 1, z = 2.15 * Math.sin(s * Math.PI / 2 * 0.86) / Math.sin(Math.PI / 2 * 0.86) * (1 - 0) ;
      const w0 = courbe(M.large, z), ye0 = courbe(M.ceinture, z), yr0 = courbe(M.toit, z), yb0 = courbe(BAS, z);
      const rond = (d, R) => { const u = borner((R - d) / R, 0, 1); return Math.sqrt(Math.max(0, 1 - u * u)); };
      const bout = 2.15 - Math.abs(z), kv = rond(bout, z > 0 ? 0.13 : 0.10), kl = 0.80 + 0.20 * rond(bout, z > 0 ? 0.50 : 0.22);
      const cy = z > 0 ? 0.36 : 0.60, Y = y => cy + (y - cy) * kv, w = w0 * kl;
      const ye = ye0, yr = Math.max(yr0, ye0 + 0.005), h = yr - ye, yb = yb0, gb = Math.min(M.gb, w * .8), gt = Math.min(M.gt, w * .62);
      const P = [[0, yb], [w * .80, yb], [w * .945, yb + .05], [w * .985, yb + .19], [w, melange(yb, ye, .56)], [w * .988, melange(yb, ye, .82)], [w * .915, ye - .004],
        [melange(w * .915, gb, .72), ye + .012 + h * .02], [gb, ye + .018 + h * .12], [melange(gb, gt, .52), ye + .01 + h * .58], [gt, ye + h * .90], [gt * .52, ye + h * .985], [0, yr]];
      const demi = [];
      for (let k = 0; k <= nv; k++) {
        const v = k / nv * K, a = Math.min(K - 1, Math.floor(v)), t = v - a, q = j => j < 0 ? [-P[-j][0], P[-j][1]] : j > K ? [-P[2 * K - j][0], P[2 * K - j][1]] : P[j], p = [q(a - 1), q(a), q(a + 1), q(a + 2)];
        const c = e => 0.5 * (2 * p[1][e] + (p[2][e] - p[0][e]) * t + (2 * p[0][e] - 5 * p[1][e] + 4 * p[2][e] - p[3][e]) * t * t + (3 * p[1][e] - p[0][e] - 3 * p[2][e] + p[3][e]) * t * t * t);
        demi.push([c(0), Y(c(1)), v - 1]);
      }
      for (let k = 0; k < C; k++) { const g = k <= nv, [x, y, v] = demi[g ? k : 2 * nv - k]; pos.push(g ? -x : x, y, z); forme.push(v); }
    }
    for (let i = 0; i < nz; i++) for (let k = 0; k < C - 1; k++) { const a = i * C + k; ind.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("forme", new THREE.Float32BufferAttribute(forme, 1)); g.setIndex(ind); g.computeVertexNormals(); return g;
  }

  // La peinture, les vitres, les joints et les phares sont tracés pixel par pixel sur la surface :
  // les bords restent nets même de très près.
  function materiauCarrosserie(M, couleur, etat, avance) {
    const m = avance ? new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.03 }) : new THREE.MeshStandardMaterial();
    m.color.setHex(couleur.c); m.metalness = couleur.m; m.roughness = 0.42;
    const v2 = a => `vec2(${a[0].toFixed(3)}, ${a[1].toFixed(3)})`;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, etat);
      s.vertexShader = s.vertexShader.replace("void main() {", "attribute float forme; varying vec4 vF; void main() { vF = vec4(position, forme);");
      s.fragmentShader = s.fragmentShader.replace("void main() {", `
        varying vec4 vF; uniform float frein, phares;
        float boite(vec2 p, vec2 c, vec2 h, float r){ vec2 q = abs(p - c) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
        float plein(float d){ float w = max(fwidth(d), 0.0008); return 1.0 - smoothstep(-w, w, d); }
        float trait(float d, float l){ float w = max(fwidth(d), 0.0008); return (1.0 - smoothstep(l - w * 0.5, l + w, abs(d))) * min(1.0, 2.2 * l / w); }
        float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          float X = abs(vF.x), Yy = vF.y, Z = vF.z, S = vF.w;
          if (X > 0.45 && min(distance(vec2(Z, Yy), vec2(${AV.toFixed(2)}, ${RAYON})), distance(vec2(Z, Yy), vec2(${AR.toFixed(2)}, ${RAYON}))) < ${ARCHE}) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
          const vec2 PB = ${v2(M.parebrise)}, LU = ${v2(M.lunette)}, VI = ${v2(M.vitre)};
          float Sq = S * 0.24; // coordonnée de section ramenée à des mètres environ
          // Vitres : pare-brise, lunette arrière, vitres latérales
          float dPB = boite(vec2(Z, Sq), vec2((PB.x + PB.y) * 0.5, 2.64), vec2((PB.y - PB.x) * 0.5, 0.435), 0.05);
          float dLU = boite(vec2(Z, Sq), vec2((LU.x + LU.y) * 0.5, 2.64), vec2((LU.y - LU.x) * 0.5, 0.41), 0.09);
          float biais = (Sq - 1.75) * 0.55;
          float dVI = boite(vec2(Z + biais * step(Z, -0.3) * -0.9, Sq), vec2((VI.x + VI.y) * 0.5, 1.925), vec2((VI.y - VI.x) * 0.5, 0.195), 0.07);
          float dV = min(min(dPB, dLU), dVI);
          float vitre = plein(dV), joint = plein(dV - 0.022) * (1.0 - vitre);
          float montant = plein(abs(Z + 0.30) - 0.028) * plein(dVI); // montant de porte
          // Joints entre les panneaux
          float bas = step(1.35, S) * step(S, 7.0);
          float j = trait(Z - 0.70 + (S - 4.0) * 0.012, 0.0028) * bas + trait(Z + 0.46 + (S - 4.0) * 0.020, 0.0028) * bas + trait(S * 0.1 - 0.137, 0.0022) * step(-0.46, Z) * step(Z, 0.70);
          float capot = boite(vec2(X, Z), vec2(0.0, (PB.y + 1.74) * 0.5 + 0.03), vec2(0.60 - (Z - 1.2) * 0.10, (1.74 - PB.y) * 0.5), 0.10);
          j += trait(capot, 0.0028) * step(5.6, S) * step(PB.y - 0.03, Z);
          float coffre = boite(vec2(X, Z), vec2(0.0, -1.86), vec2(0.62, 0.20), 0.06); j += trait(coffre, 0.0028) * step(6.0, S) * step(Z, LU.x);
          j += trait(Z - 1.80, 0.0026) * step(S, 4.6) * step(0.55, X) + trait(Z + 1.76, 0.0026) * step(S, 5.0) * step(0.55, X);
          j += trait(distance(vec2(Z, S * 0.17), vec2(-0.86, 0.86)) - 0.075, 0.0024) * step(vF.x, 0.0) * step(S, 6.0); // trappe à essence
          j = clamp(j, 0.0, 1.0) * (1.0 - vitre);
          float poignee = plein(boite(vec2(Z, S * 0.17), vec2(-0.30, 0.80), vec2(0.085, 0.011), 0.010)) * step(S, 6.0);
          // Face avant : calandre, prises d'air, phares
          float av = step(1.55, Z), ar = step(Z, -1.72);
          float dCal = boite(vec2(X, Yy), vec2(0.0, 0.265), vec2(0.40 + (Yy - 0.265) * 0.6, 0.060), 0.03), dPr = boite(vec2(X + (Yy - 0.32) * 0.35, Yy), vec2(0.625, 0.300), vec2(0.115, 0.085), 0.035);
          float grille = plein(min(dCal, dPr)) * av, contourG = trait(min(dCal, dPr), 0.006) * av;
          vec2 nid = vec2(X * 46.0, Yy * 53.0); nid.x += 0.5 * mod(floor(nid.y), 2.0); float netN = 1.0 - smoothstep(0.25, 0.7, max(fwidth(nid.x), fwidth(nid.y))); float maille = mix(0.45, 1.0, netN) * smoothstep(0.30, 0.42, max(abs(fract(nid.x) - 0.5), abs(fract(nid.y) - 0.5)));
          float dPh = boite(vec2(X * 0.96 + (Z - 1.75) * 0.36, Z * 0.86 + (X - 0.66) * 0.55), vec2(0.655, 1.535), vec2(0.125, 0.115), 0.075);
          float phare = plein(dPh) * step(1.45, Z) * step(3.6, S) * step(S, 6.9), cPh = plein(dPh - 0.010) * (1.0 - phare) * step(1.45, Z) * step(3.6, S) * step(S, 6.9);
          vec2 lp = vec2(X * 0.96 + (Z - 1.75) * 0.36, Z * 0.86 + (X - 0.66) * 0.55) - vec2(0.655, 1.535);
          float led = phare * (plein(abs(dPh + 0.018) - 0.0065) * smoothstep(-0.10, 0.05, lp.y) + plein(min(length(lp - vec2(-0.045, 0.005)), length(lp - vec2(0.050, 0.005))) - 0.026));
          // Face arrière : bandeau lumineux, plaque, diffuseur
          float dBa = boite(vec2(X, Yy), vec2(0.0, 0.735), vec2(0.80, 0.052), 0.045), bandeau = plein(dBa) * ar;
          float feu = plein(boite(vec2(X, Yy), vec2(0.0, 0.742), vec2(0.765, 0.0085), 0.008)) * ar + plein(boite(vec2(X, Yy), vec2(0.655, 0.728), vec2(0.105, 0.0065), 0.006)) * ar;
          float plaque = plein(boite(vec2(X, Yy), vec2(0.0, 0.555), vec2(0.255, 0.058), 0.008)) * ar, creuxPl = plein(boite(vec2(X, Yy), vec2(0.0, 0.555), vec2(0.33, 0.085), 0.03)) * ar;
          float bouclier = plein(Yy - 0.425 - X * 0.03) * ar; float ailettes = smoothstep(0.32, 0.42, abs(fract(X * 5.2) - 0.5)) * bouclier;
          float jupe = plein(S - 1.12) * step(-1.7, Z) * step(Z, 1.62) + step(1.55, Z) * plein(Yy - 0.195);
          float noir = clamp(jupe + bouclier + grille + bandeau * 0.98 + creuxPl + phare, 0.0, 1.0);
          // Fines paillettes métalliques dans la peinture
          float pail = grain(floor(vF.xz * 900.0) + floor(Yy * 900.0)); float net = 1.0 - smoothstep(0.35, 1.1, max(fwidth(vF.x), max(fwidth(Yy), fwidth(Z))) * 900.0); // les paillettes disparaissent avant de scintiller
          vec3 peinture = diffuseColor.rgb * (1.0 + 0.24 * (pail - 0.5) * metalness * net);
          float ao = smoothstep(0.10, 0.42, Yy); // plus sombre vers le sol
          vec3 col = mix(peinture, vec3(0.012), noir);
          col = mix(col, vec3(0.055) * maille, grille); col = mix(col, vec3(0.05), contourG); col = mix(col, vec3(0.06), ailettes * 0.6);
          col = mix(col, vec3(0.62), plaque * (0.75 + 0.25 * step(0.5, fract(X * 16.0 + 0.25)) + 0.25 * step(0.030, abs(Yy - 0.555))));
          if (plaque > 0.5 && abs(Yy - 0.555) < 0.034 && X < 0.215) { vec2 lt = floor(vec2(vF.x * 23.0, 0.0)); float g0 = grain(lt + 3.0); vec2 fl = fract(vec2(vF.x * 23.0, (Yy - 0.521) / 0.068)); float bar = step(0.22, fl.x) * step(fl.x, 0.80) * (1.0 - step(0.40, fl.x) * step(fl.x, 0.62) * step(0.18, fl.y) * step(fl.y, g0 > 0.5 ? 0.42 : 0.82)); col = mix(col, vec3(0.02), bar * step(0.12, fract(X * 3.4 + 0.1))); }
          col = mix(col, vec3(0.16) * smoothstep(0.02, -0.05, dPh), phare * 0.8); col = mix(col, vec3(0.02), cPh);
          col = mix(col, vec3(0.006, 0.008, 0.010), vitre); col = mix(col, vec3(0.008), clamp(joint + montant + j * 0.92, 0.0, 1.0)); col = mix(col, vec3(0.03), poignee * 0.6);
          col *= mix(0.45, 1.0, ao); diffuseColor.rgb = col;
          float mat0 = clamp(jupe + bouclier + grille + creuxPl + joint + j, 0.0, 1.0), verre = clamp(vitre + phare + bandeau - feu, 0.0, 1.0);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(roughness, 0.62, mat0), 0.04, verre);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalness * (1.0 - clamp(mat0 + verre + noir + plaque, 0.0, 1.0));")
      .replace("#include <emissivemap_fragment>", `
          totalEmissiveRadiance += vec3(1.0, 0.94, 0.82) * led * (0.6 + 7.0 * phares);
          totalEmissiveRadiance += vec3(1.0, 0.018, 0.010) * feu * (1.6 + 13.0 * frein) + vec3(0.25, 0.004, 0.002) * bandeau * (0.10 + 0.8 * frein);`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          float occ = mix(0.35, 1.0, smoothstep(0.08, 0.60, Yy)); reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= mix(occ, 1.0, 0.35);
          ${avance ? "" : "reflectedLight.indirectSpecular += 0.0;"}`);
      if (avance) s.fragmentShader = s.fragmentShader.replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n material.clearcoat *= 1.0 - mat0;");
    };
    m.customProgramCacheKey = () => "voiture" + M.nom + avance; return m;
  }

  // Couleur constante sur une pièce, pour regrouper plusieurs pièces en un seul maillage.
  function teinter(g, hex) { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; }

  let pneuS, janteS, pneuG, janteG, etrierG, piecesG = {}, ferG = {};
  function roues() {
    const l = 0.135, R = RAYON, prof = [[.232, -l * .92], [.262, -l * 1.0], [.300, -l * 1.02], [R - .012, -l * .90], [R, -l * .72]];
    for (const r of [-.45, -.15, .15, .45]) prof.push([R, l * (r - .1)], [R - .009, l * (r - .07)], [R - .009, l * (r + .07)], [R, l * (r + .1)]);
    prof.push([R, l * .72], [R - .012, l * .90], [.300, l * 1.02], [.262, l], [.232, l * .92]);
    pneuG = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), 56).rotateZ(Math.PI / 2);
    // Jante vue de l'extérieur : le côté +x
    const j = [], met = 0x8d9296, som = 0x1a1b1d;
    const fut = [[.234, -.125], [.240, -.118], [.226, -.10], [.206, -.05], [.206, .07], [.226, .105], [.241, .122], [.241, .128], [.230, .126], [.222, .108]];
    j.push(teinter(new THREE.LatheGeometry(fut.map(p => new THREE.Vector2(p[0], -p[1])), 56).rotateZ(Math.PI / 2), met));
    for (let k = 0; k < 10; k++) for (const s of [-1, 1]) { // dix doubles branches
      const g = new THREE.BoxGeometry(.020, .178, .017, 1, 4, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + .089) / .178; p.setX(i, p.getX(i) + .078 + .028 * t * t); p.setZ(i, p.getZ(i) * (1.15 - .25 * t) + s * (.006 + .017 * t)); p.setY(i, p.getY(i) + .135); }
      g.computeVertexNormals(); j.push(teinter(g.rotateX(k / 10 * Math.PI * 2), met));
    }
    j.push(teinter(new THREE.CylinderGeometry(.052, .060, .034, 28).rotateZ(-Math.PI / 2).translate(.080, 0, 0), som), teinter(new THREE.CylinderGeometry(.026, .028, .012, 20).rotateZ(-Math.PI / 2).translate(.100, 0, 0), met));
    for (let k = 0; k < 5; k++) j.push(teinter(new THREE.CylinderGeometry(.0075, .0075, .010, 6).rotateZ(Math.PI / 2).translate(.098, .040, 0).rotateX(k * 1.2566), 0x33363a));
    j.push(teinter(new THREE.CylinderGeometry(.178, .178, .024, 44).rotateZ(Math.PI / 2).translate(.012, 0, 0), 0x55585a), teinter(new THREE.CylinderGeometry(.090, .090, .036, 28).rotateZ(Math.PI / 2).translate(.012, 0, 0), som));
    janteG = THREE.mergeGeometries(j);
    pneuS = new THREE.LatheGeometry([[.232, -l], [.300, -l], [R, -l * .72], [R, l * .72], [.300, l], [.232, l]].map(p => new THREE.Vector2(...p)), 22).rotateZ(Math.PI / 2);
    const js = [teinter(new THREE.CylinderGeometry(.215, .215, .02, 22).rotateZ(Math.PI / 2).translate(.03, 0, 0), 0x2a2c2e), teinter(new THREE.TorusGeometry(.228, .012, 4, 22).rotateY(Math.PI / 2).translate(.112, 0, 0), met)];
    for (let k = 0; k < 10; k++) js.push(teinter(new THREE.BoxGeometry(.02, .2, .034).translate(.085, .125, 0).rotateX(k / 10 * Math.PI * 2), met));
    janteS = THREE.mergeGeometries(js);
    etrierG = new THREE.TorusGeometry(.158, .030, 8, 14, 1.0).scale(1, 1, 1.5).rotateY(Math.PI / 2).rotateX(-.5).translate(.020, 0, 0);
  }
  function pieces(M) { // éléments noirs et métalliques ajoutés à la carrosserie
    const p = [], noir = 0x0b0b0c, carb = 0x141516, b = (l, h, q, x, y, z, c = noir) => teinter(new THREE.BoxGeometry(l, h, q).translate(x, y, z), c);
    p.push(b(1.36, .02, 3.5, 0, .195, 0), b(1.46, .016, .30, 0, .165, 1.93, carb));
    for (const s of [-1, 1]) {
      p.push(b(.05, .035, 1.75, s * .845, .165, .03, carb));
      for (const z of [AV, AR]) { // passages de roue
        const ext = courbe(M.large, z) * .985 - .004, g = new THREE.CylinderGeometry(ARCHE + .004, ARCHE + .004, ext - .43, 30, 1, true).rotateZ(Math.PI / 2).translate(s * (ext + .43) / 2, RAYON, z); g.index.array.reverse(); g.attributes.normal.array.forEach((v, i, a) => { a[i] = -v; }); p.push(teinter(g, 0x040404));
        p.push(teinter(new THREE.CircleGeometry(ARCHE + .004, 30).rotateY(s * Math.PI / 2).translate(s * .45, RAYON, z), 0x030303));
      }
      p.push(b(.12, .016, .03, s * .80, courbe(M.ceinture, .62) + .055, .62));
      for (const x of [.40, .52]) { p.push(teinter(new THREE.CylinderGeometry(.046, .046, .16, 24, 1, true).rotateX(Math.PI / 2).translate(s * x, .315, -2.10), 0x6f7376)); const f = new THREE.CircleGeometry(.044, 24).rotateY(Math.PI).translate(s * x, .315, -2.10); p.push(teinter(f, 0x050505)); p.push(teinter(new THREE.TorusGeometry(.046, .0055, 8, 28).translate(s * x, .315, -2.18), 0x9da1a4)); }
    }
    for (let k = -3; k <= 3; k++) p.push(b(.012, .10, .24, k * .105, .285, -2.05, carb));
    if (M.aileron) {
      const e = new THREE.Shape(); e.moveTo(-.16, 0); e.quadraticCurveTo(0, -.035, .15, .008); e.quadraticCurveTo(0, .012, -.16, .03); // profil d'aile
      const g = new THREE.ExtrudeGeometry(e, { depth: 1.62, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -.81).rotateY(-Math.PI / 2).translate(0, 1.19, -1.90); g.deleteAttribute("uv"); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); p.push(teinter(g, carb));
      for (const s of [-1, 1]) p.push(b(.012, .17, .36, s * .815, 1.18, -1.90, carb), teinter(new THREE.BoxGeometry(.018, .36, .10).rotateX(.25).translate(s * .46, 1.01, -1.80), noir));
    }
    return THREE.mergeGeometries(p.map(g => { g.morphAttributes = {}; return g; }));
  }
  function retros(M) {
    const p = []; for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(1, 20, 14).scale(.105, .062, .060), q = g.attributes.position; for (let i = 0; i < q.count; i++) if (q.getZ(i) < -.02) q.setZ(i, -.02 + (q.getZ(i) + .02) * .15); g.computeVertexNormals(); p.push(g.translate(s * .925, courbe(M.ceinture, .62) + .085, .62)); }
    return THREE.mergeGeometries(p);
  }

  const partages = {};
  function flamme(etat) {
    partages.flamme ||= new THREE.CylinderGeometry(.052, .004, 1, 18, 14, true).rotateX(Math.PI / 2).translate(0, 0, -.5).rotateY(0);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { turbo: etat.turbo, temps: etat.temps },
      vertexShader: `varying float vL; varying vec3 vN; varying vec3 vV; uniform float turbo, temps; void main(){ vL = -position.z; vec3 p = position; p.z *= 0.35 + turbo * (0.95 + 0.20 * sin(temps * 71.0) + 0.12 * sin(temps * 113.0)); p.xy *= (1.0 + 0.55 * sin(min(vL, 1.0) * 3.14)) * (0.7 + 0.3 * turbo); p.xy += vec2(sin(temps * 50.0 + vL * 9.0), cos(temps * 43.0 + vL * 8.0)) * 0.010 * vL; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * vec3(normal.xy, 0.0)); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vL; varying vec3 vN; varying vec3 vV; uniform float turbo, temps; void main(){ float c = pow(abs(dot(vN, vV)), 1.6); float dia = 0.65 + 0.35 * sin(vL * 26.0 - temps * 30.0);
        vec3 k = mix(vec3(0.55, 0.85, 1.6) * 9.0 * dia, vec3(0.16, 0.30, 1.5) * 4.0, smoothstep(0.0, 0.45, vL)); k = mix(k, vec3(1.7, 0.42, 0.08) * 3.0, smoothstep(0.42, 1.0, vL)); gl_FragColor = vec4(k * c * turbo * pow(clamp(1.0 - vL, 0.0, 1.0), 0.7), 1.0); }` });
    return new THREE.Mesh(partages.flamme, m);
  }

  function creer(modele, couleur, avance = true) {
    if (!pneuG) roues();
    const M = MODELES[modele] || MODELES[0], C = COULEURS[couleur] || COULEURS[0];
    M.fin ||= carrosserie(M, avance ? 116 : 64, avance ? 50 : 28); M.simple ||= carrosserie(M, 40, 18);
    piecesG[M.nom] ||= pieces(M); ferG[M.nom] ||= retros(M);
    partages.pneu ||= new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.86 });
    partages.jante ||= new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.30 });
    partages.pieces ||= new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.48 });
    partages.etrier ||= new THREE.MeshStandardMaterial({ color: 0xb48a08, roughness: 0.4 });
    partages.sol ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: "varying vec2 vP; void main(){ vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec2 vP; void main(){ vec2 q = abs(vP) * vec2(1.42, 2.65); vec2 e = max(q - vec2(0.72, 1.90), 0.0); float a = 1.0 - smoothstep(0.0, 0.62, length(e)); gl_FragColor = vec4(0.0, 0.0, 0.0, a * a * 0.88); }" });
    const etat = { frein: { value: 0 }, phares: { value: 0.5 }, turbo: { value: 0 }, temps: { value: 0 } };
    const groupe = new THREE.Group(), caisse = new THREE.Group(); groupe.add(caisse);
    const mat = materiauCarrosserie(M, C, etat, avance), corps = new THREE.Mesh(M.fin, mat);
    const retro = new THREE.Mesh(ferG[M.nom], partages.retro ||= new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: .22 }));
    caisse.add(corps, new THREE.Mesh(piecesG[M.nom], partages.pieces), retro);
    const flammes = [-1, 1].map(s => { const f = flamme(etat); f.position.set(s * .46, .315, -2.16); f.scale.set(1.5, 1.5, 1.25); caisse.add(f); return f; });
    const rs = [];
    for (const [z, av] of [[AV, 1], [AR, 0]]) for (const s of [-1, 1]) {
      const pivot = new THREE.Group(), cote = new THREE.Group(), tourne = new THREE.Group();
      pivot.position.set(s * (courbe(M.large, z) - .135), RAYON, z); if (s < 0) cote.rotation.y = Math.PI;
      const mp = new THREE.Mesh(pneuG, partages.pneu), mj = new THREE.Mesh(janteG, partages.jante); tourne.add(mp, mj); cote.add(tourne, new THREE.Mesh(etrierG, partages.etrier)); pivot.add(cote); groupe.add(pivot); rs.push({ pivot, tourne, av, s, mp, mj });
    }
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(2.84, 5.3).rotateX(-Math.PI / 2), partages.sol); sol.position.y = 0.035; groupe.add(sol);
    groupe.traverse(o => { if (o.isMesh && o !== sol && !flammes.includes(o)) { o.castShadow = true; o.receiveShadow = true; } if (o !== sol) o.layers.enable(1); });
    let angle = 0;
    // e : { x, y, z, cap, tangage, roulis, inclinaison, plongee, braquage, vitesse, frein, turbo }
    function poser(e, dt, temps, camera) {
      groupe.position.set(e.x, e.y, e.z); groupe.rotation.set(-e.tangage, e.cap, e.roulis, "YXZ");
      caisse.rotation.set(e.plongee || 0, 0, e.inclinaison || 0); caisse.position.y = Math.sin(temps * 47) * 0.0012 * Math.min(1, Math.abs(e.vitesse) / 20);
      angle += e.vitesse * dt / RAYON; for (const r of rs) { r.tourne.rotation.x = r.s < 0 ? -angle : angle; if (r.av) r.pivot.rotation.y = e.braquage; }
      etat.frein.value += ((e.frein ? 1 : 0) - etat.frein.value) * Math.min(1, dt * 18); etat.turbo.value += ((e.turbo ? 1 : 0) - etat.turbo.value) * Math.min(1, dt * 12); etat.temps.value = temps;
      for (const f of flammes) f.visible = etat.turbo.value > 0.02;
      if (camera) { const d = groupe.position.distanceToSquared(camera.position); corps.geometry = d < 26 * 26 ? M.fin : M.simple; const pres = d < 15 * 15; for (const r of rs) { r.mp.geometry = pres ? pneuG : pneuS; r.mj.geometry = pres ? janteG : janteS; } }
    }
    return { groupe, poser, etat };
  }
  return { creer, MODELES, COULEURS };
})();
