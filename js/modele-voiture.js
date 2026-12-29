// Dessin des voitures. Ce sont des modèles originaux : la carrosserie est une surface lisse
// tendue sur des coupes successives, de l'arrière (z négatif) vers l'avant (z positif).
const ModeleVoiture = (() => {
  const RAYON = 0.352, AV = 1.30, AR = -1.24, ARCHE = 0.402, ZF = 1.94, ZR = -2.00;
  const COULEURS = [
    { nom: "Rouge braise", c: 0x9e0b0b, m: 0.25 }, { nom: "Bleu nuit", c: 0x0a2a6b, m: 0.55 }, { nom: "Argent", c: 0x9aa0a5, m: 0.85 },
    { nom: "Orange cuivre", c: 0xc2410a, m: 0.45 }, { nom: "Vert forêt", c: 0x0b3a24, m: 0.5 }, { nom: "Blanc craie", c: 0xc9c7c0, m: 0.0 },
    { nom: "Noir encre", c: 0x0b0c0e, m: 0.4 }, { nom: "Jaune soleil", c: 0xd99a06, m: 0.15 }
  ];
  // Chaque modèle est décrit par quelques profils : hauteur du toit, ligne d'épaule, largeur, plus ses options.
  const MODELES = [
    { nom: "Alizé", type: "Coupé grand tourisme", vitesse: 1, acceleration: 1, adherence: 1, aileron: 0, prise: .8, capot: 1,
      toit: [[-2.0, .865], [-1.75, .895], [-1.2, 1.03], [-.6, 1.165], [-.1, 1.205], [.3, 1.16], [.75, .97], [1.08, .80], [1.5, .725], [1.94, .635]],
      ceinture: [[-2.0, .80], [-1.6, .865], [-1.2, .875], [-.5, .79], [.4, .745], [1.0, .755], [1.35, .76], [1.94, .60]],
      large: [[-2.0, .90], [-1.6, .955], [-1.24, .972], [-.7, .90], [0, .862], [.6, .88], [1.3, .945], [1.7, .93], [1.94, .90]],
      parebrise: [.24, 1.05], lunette: [-1.66, -.62], vitre: [-1.02, .76], gb: .69, gt: .50 },
    { nom: "Sirocco R", type: "Piste, gros appui", vitesse: .965, acceleration: 1.04, adherence: 1.08, aileron: 1, prise: 1, capot: 2,
      toit: [[-2.0, .85], [-1.75, .875], [-1.3, .975], [-.7, 1.135], [-.2, 1.18], [.2, 1.145], [.68, .96], [1.05, .785], [1.5, .70], [1.94, .60]],
      ceinture: [[-2.0, .81], [-1.6, .885], [-1.2, .895], [-.5, .77], [.4, .73], [1.0, .765], [1.35, .775], [1.94, .57]],
      large: [[-2.0, .94], [-1.6, .995], [-1.24, 1.012], [-.7, .905], [0, .858], [.6, .89], [1.3, .985], [1.7, .97], [1.94, .93]],
      parebrise: [.18, 1.02], lunette: [-1.58, -.68], vitre: [-.98, .71], gb: .67, gt: .49 },
    { nom: "Tramontane", type: "Moteur central, vitesse pure", vitesse: 1.045, acceleration: .98, adherence: .97, aileron: 0, prise: 1.25, capot: 0,
      toit: [[-2.0, .835], [-1.75, .855], [-1.2, .945], [-.6, 1.075], [0, 1.13], [.4, 1.085], [.88, .915], [1.28, .775], [1.6, .665], [1.94, .545]],
      ceinture: [[-2.0, .79], [-1.6, .855], [-1.2, .87], [-.5, .74], [.4, .70], [1.0, .765], [1.35, .785], [1.94, .53]],
      large: [[-2.0, .93], [-1.6, .985], [-1.24, 1.0], [-.7, .89], [0, .85], [.6, .885], [1.3, .965], [1.7, .945], [1.94, .91]],
      parebrise: [.32, 1.25], lunette: [-1.50, -.55], vitre: [-.82, .94], gb: .66, gt: .48 }
  ];
  // Variantes de ville : mêmes carrosseries, mêmes matières et mêmes roues que les voitures de course, avec d'autres silhouettes.
  const VILLE = [
    { nom: "Mistral", aileron: 0, prise: .6, capot: 1, // compacte à hayon
      toit: [[-2.0, .90], [-1.86, 1.05], [-1.55, 1.27], [-.95, 1.395], [-.3, 1.425], [.25, 1.375], [.72, 1.14], [1.02, .945], [1.5, .845], [1.94, .655]],
      ceinture: [[-2.0, .82], [-1.6, .90], [-1.2, .915], [-.5, .875], [.4, .85], [1.0, .845], [1.35, .815], [1.94, .605]],
      large: [[-2.0, .88], [-1.6, .925], [-1.24, .938], [-.7, .895], [0, .875], [.6, .885], [1.3, .925], [1.7, .91], [1.94, .87]], parebrise: [.30, .98], lunette: [-1.93, -1.52], vitre: [-1.36, .74], gb: .73, gt: .565 },
    { nom: "Bora", aileron: 0, prise: .6, capot: 1, // break familial
      toit: [[-2.0, .91], [-1.90, 1.08], [-1.70, 1.255], [-1.1, 1.355], [-.4, 1.385], [.2, 1.33], [.70, 1.09], [1.02, .915], [1.5, .815], [1.94, .645]],
      ceinture: [[-2.0, .82], [-1.6, .885], [-1.2, .89], [-.5, .845], [.4, .815], [1.0, .82], [1.35, .80], [1.94, .60]],
      large: [[-2.0, .90], [-1.6, .94], [-1.24, .955], [-.7, .895], [0, .87], [.6, .885], [1.3, .935], [1.7, .92], [1.94, .885]], parebrise: [.26, .98], lunette: [-1.95, -1.66], vitre: [-1.52, .72], gb: .72, gt: .55 },
    { nom: "Autan", aileron: 0, prise: .7, capot: 1, // tout-chemin
      toit: [[-2.0, .97], [-1.88, 1.17], [-1.62, 1.44], [-1.0, 1.575], [-.3, 1.60], [.28, 1.55], [.76, 1.29], [1.05, 1.06], [1.5, .945], [1.94, .69]],
      ceinture: [[-2.0, .88], [-1.6, .985], [-1.2, 1.0], [-.5, .975], [.4, .95], [1.0, .945], [1.35, .90], [1.94, .63]],
      large: [[-2.0, .92], [-1.6, .965], [-1.24, .98], [-.7, .935], [0, .915], [.6, .925], [1.3, .965], [1.7, .945], [1.94, .90]], parebrise: [.34, 1.02], lunette: [-1.93, -1.54], vitre: [-1.42, .78], gb: .765, gt: .60 },
    { nom: "Zéphyr", aileron: 0, prise: .7, capot: 1, // berline à coffre
      toit: [[-2.0, .895], [-1.75, .935], [-1.45, 1.00], [-1.0, 1.235], [-.45, 1.365], [.1, 1.355], [.62, 1.12], [1.0, .905], [1.5, .80], [1.94, .645]],
      ceinture: [[-2.0, .82], [-1.6, .885], [-1.2, .89], [-.5, .835], [.4, .805], [1.0, .815], [1.35, .795], [1.94, .60]],
      large: [[-2.0, .90], [-1.6, .945], [-1.24, .96], [-.7, .895], [0, .87], [.6, .885], [1.3, .935], [1.7, .92], [1.94, .885]], parebrise: [.22, .97], lunette: [-1.44, -.62], vitre: [-1.12, .68], gb: .71, gt: .535 }
  ];
  const BAS = [[-2.0, .30], [-1.75, .235], [-1, .165], [1.2, .15], [1.7, .155], [1.94, .175]];

  function courbe(t, z) { // courbe lisse passant par les points donnés
    let i = 0; while (i < t.length - 2 && z > t[i + 1][0]) i++;
    const p = k => t[borner(k, 0, t.length - 1)], [z0, a] = p(i), [z1, b] = p(i + 1), h = z1 - z0, u = borner((z - z0) / h, 0, 1);
    const ta = i > 0 ? (b - p(i - 1)[1]) / (z1 - p(i - 1)[0]) : (b - a) / h, tb = i < t.length - 2 ? (p(i + 2)[1] - a) / (p(i + 2)[0] - z0) : (b - a) / h;
    const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * ta + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * tb;
  }

  // ---------- Formes creusées ou en relief ----------
  // Les mêmes contours servent à creuser la tôle (ici) et à la peindre (dans le matériau, plus bas).
  const boite = (x, y, cx, cy, hx, hy, r) => { const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
  const creux = (d, bord = .016) => 1 - lisse(-bord, 0, d); // 1 à l'intérieur, 0 dehors, avec un bord net
  const F = {
    calandre: (x, y) => boite(x, y, 0, .300, .47 + (y - .30) * .8, .082, .03), ecope: (x, y) => boite(x + (y - .34) * .30, y, .735, .335, .118, .118, .035),
    fente: (x, y) => boite(x, y - x * x * .03, 0, .468, .40, .011, .01), phare: (x, y) => boite(x, y - (x - .62) * .20, .645, .553, .185, .030 + (x - .62) * .05, .022),
    feu: (x, y) => boite(x, y + (x - .5) * .03, .56, .715, .315, .036, .026), plaque: (x, y) => boite(x, y, 0, .555, .30, .085, .03), diffuseur: (x, y) => boite(x, y, 0, .335, .70 + (y - .33) * .4, .085, .03), sortie: (x, y) => boite(x + (y - .47) * .25, y, .825, .47, .042, .105, .025),
    flanc: (z, y, M) => boite(z + (y - .54) * .55, y, -.70, .545, .15 * M.prise, .105, .05), ouie: (z, y) => boite(z - (y - .50) * .35, y, .80, .505, .035, .115, .02), aeration: (x, z) => boite(x, z + (x - .34) * .35, .34, 1.33, .15, .10, .03)
  };

  function sculpter(M, p, zone, S, fin, trous = fin) { // déplace un point de la surface ; p = [x, y, z]
    const c = p[0] < 0 ? -1 : 1, x = Math.abs(p[0]), y = p[1], z = p[2]; let dx = 0, dy = 0, dz = 0;
    // Ailes élargies autour des roues, avec une lèvre
    for (const zr of [AV, AR]) { const d = Math.hypot(z - zr, y - RAYON); if (x > .5 && S < 6.2) dx += (.030 * Math.exp(-(((d - .415) / .075) ** 2)) + .020 * Math.exp(-((Math.max(0, d - .40) / .22) ** 2))) * lisse(.12, .30, y); }
    if (zone === 0) {
      const porte = lisse(-1.0, -.55, z) * (1 - lisse(.62, .92, z));
      if (S < 6) { // flanc : pli vif en haut, joue creuse au milieu, bas de caisse qui ressort
        dx += .020 * Math.max(0, 1 - Math.abs(S - 4.75) / .55) * lisse(-1.95, -1.2, z) * (1 - lisse(1.3, 1.9, z)); dx -= .046 * porte * Math.exp(-(((S - 2.9) / .95) ** 2)); dx += .026 * porte * Math.exp(-(((S - 1.45) / .28) ** 2));
      }
      if (trous && S > .8 && S < 5.6) { dx -= .085 * creux(F.flanc(z, y, M), .022); dx -= .035 * creux(F.ouie(z, y), .014); }
      if (S > 6 && z > M.parebrise[1]) { // capot nervuré
        dy += .020 * Math.max(0, 1 - Math.abs(x - .40 - (1.9 - z) * .10) / .055) * lisse(M.parebrise[1], M.parebrise[1] + .15, z); dy -= .014 * Math.exp(-((x / .24) ** 2)) * lisse(M.parebrise[1], M.parebrise[1] + .3, z);
        if (trous && M.capot) dy -= .034 * creux(F.aeration(x, z), .02);
      }
      if (z < -1.62 && S > 5.4) dy += .050 * lisse(-1.62, -1.99, z) ** 2; // becquet
      if (S > 9.4 && z < .2 && z > -1.5) dy -= .012 * Math.exp(-((x / .16) ** 2)); // toit à double bossage
    } else if (zone === 1) {
      dz -= (y - .36) * (y > .36 ? .30 : .10); // la face avant est inclinée
      dz += .022 * Math.max(0, 1 - Math.abs(y - .425 - x * .03) / .030); // arête du pare-chocs
      if (trous) { dz -= .13 * creux(F.calandre(x, y), .018) + .14 * creux(F.ecope(x, y), .018) + .020 * creux(F.fente(x, y), .008) + .032 * creux(F.phare(x, y), .010); }
    } else {
      dz -= Math.max(0, y - .62) * .30; dz += Math.max(0, .45 - y) * .42; // l'arrière surplombe, le bas remonte
      dz -= .018 * Math.max(0, 1 - Math.abs(y - .640) / .024);
      if (trous) { dz += .030 * creux(F.feu(x, y), .010) + .035 * creux(F.plaque(x, y), .014) + .12 * creux(F.diffuseur(x, y), .018) + .06 * creux(F.sortie(x, y), .012); }
    }
    const X = x + dx, Z = z + dz, a = z > 0 ? .245 * lisse(1.55, 2.02, z) : .13 * lisse(1.6, 2.05, -z); // vue de dessus : avant en ogive
    p[0] = c * Math.max(0, X); p[1] = y + dy; p[2] = Z - Math.sign(z) * a * Math.pow(Math.min(1, x / .95), 2.4);
  }

  function carrosserie(M, nz, nv, nc, fin) {
    const K = 12, pos = [], lisseP = [], avant = [], forme = [], zoneA = [], ind = [], C = 2 * nv + 1;
    const section = z => {
      const w = courbe(M.large, z), ye = courbe(M.ceinture, z), yr = Math.max(courbe(M.toit, z), ye + .005), yb = courbe(BAS, z), h = yr - ye, gb = Math.min(M.gb, w * .8), gt = Math.min(M.gt, w * .62);
      const P = [[0, yb], [w * .82, yb], [w * .955, yb + .045], [w * .985, yb + .17], [w, melange(yb, ye, .56)], [w * .995, melange(yb, ye, .84)], [w * .925, ye - .002],
        [melange(w * .925, gb, .72), ye + .012 + h * .02], [gb, ye + .018 + h * .12], [melange(gb, gt, .52), ye + .01 + h * .58], [gt, ye + h * .90], [gt * .52, ye + h * .985], [0, yr]], demi = [];
      for (let k = 0; k <= nv; k++) {
        const v = k / nv * K, a = Math.min(K - 1, Math.floor(v)), t = v - a, q = j => j < 0 ? [-P[-j][0], P[-j][1]] : j > K ? [-P[2 * K - j][0], P[2 * K - j][1]] : P[j], p = [q(a - 1), q(a), q(a + 1), q(a + 2)];
        const c = e => .5 * (2 * p[1][e] + (p[2][e] - p[0][e]) * t + (2 * p[0][e] - 5 * p[1][e] + 4 * p[2][e] - p[3][e]) * t * t + (3 * p[1][e] - p[0][e] - 3 * p[2][e] + p[3][e]) * t * t * t); demi.push([Math.max(0, c(0)), c(1), v - 1]);
      }
      return Array.from({ length: C }, (_, k) => { const g = k <= nv, [x, y, v] = demi[g ? k : 2 * nv - k]; return [g ? -x : x, y, v]; });
    };
    const rangee = (sec, z, zone, e = 1, cy = 0) => { for (const [x0, y0, S] of sec) { const x = x0 * e, y = cy + (y0 - cy) * e, p = [x, y, z]; avant.push(x, y, z); sculpter(M, p, zone, S, fin); pos.push(...p); if (fin) { const q = [x, y, z]; sculpter(M, q, zone, S, fin, false); lisseP.push(...q); } forme.push(S); zoneA.push(zone); } };
    // Bouchon : la face avant (ou arrière) se resserre vers son centre, avec un bord arrondi puis une surface presque plate.
    const bouchon = (z, sens, prof, cy, zone) => { const sec = section(z), l = []; for (let k = 1; k <= nc; k++) { const t = Math.pow(k / nc, 1.25), b = Math.min(1, t / .10); l.push([z + sens * prof * Math.sqrt(1 - (1 - b) ** 2), 1 - t]); } if (sens < 0) l.reverse(); for (const [Z, e] of l) rangee(sec, Z, zone, e, cy); };
    bouchon(ZR, -1, .10, .56, 2); for (let i = 0; i <= nz; i++) { const z = melange(ZR, ZF, i / nz); rangee(section(z), z, 0); } bouchon(ZF, 1, .12, .37, 1);
    const L = pos.length / 3 / C; for (let i = 0; i < L - 1; i++) for (let k = 0; k < C - 1; k++) { const a = i * C + k; ind.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("dessin", new THREE.Float32BufferAttribute(avant, 3)); g.setAttribute("forme", new THREE.Float32BufferAttribute(forme, 1)); g.setAttribute("zone", new THREE.Float32BufferAttribute(zoneA, 1)); g.setIndex(ind); g.computeVertexNormals();
    if (fin) { // autour des creux, la tôle garde les normales de la surface intacte : pas de reflets déformés sur les bords
      const h = new THREE.BufferGeometry(); h.setAttribute("position", new THREE.Float32BufferAttribute(lisseP, 3)); h.setIndex(ind); h.computeVertexNormals(); const a = g.attributes.normal.array, b = h.attributes.normal.array;
      for (let i = 0; i < pos.length; i += 3) if (Math.abs(pos[i] - lisseP[i]) + Math.abs(pos[i + 1] - lisseP[i + 1]) + Math.abs(pos[i + 2] - lisseP[i + 2]) < 1e-4) for (let k = 0; k < 3; k++) a[i + k] = b[i + k];
    }
    return g;
  }

  // La peinture, les vitres, les joints et les phares sont tracés pixel par pixel sur la surface :
  // les bords restent nets même de très près.
  function materiauCarrosserie(M, couleur, etat, avance) {
    const m = avance ? new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.03 }) : new THREE.MeshStandardMaterial();
    m.color.setHex(couleur.c); m.metalness = couleur.m; m.roughness = avance ? 0.40 : 0.24;
    const v2 = a => `vec2(${a[0].toFixed(3)}, ${a[1].toFixed(3)})`;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, etat);
      s.vertexShader = s.vertexShader.replace("void main() {", `attribute vec3 dessin; attribute float forme, zone; varying vec4 vF; varying vec4 vP; varying vec3 vOeil; void main() { vF = vec4(dessin, forme); vP = vec4(position, zone); { mat4 mo = modelMatrix;
 #ifdef USE_INSTANCING
 mo = mo * instanceMatrix;
 #endif
 vOeil = transpose(mat3(mo)) * (cameraPosition - mo[3].xyz); }`);
      s.fragmentShader = s.fragmentShader.replace("void main() {", `
        varying vec4 vF; varying vec4 vP; varying vec3 vOeil; uniform float frein, phares;
        float boite(vec2 p, vec2 c, vec2 h, float r){ vec2 q = abs(p - c) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
        float plein(float d){ float w = max(fwidth(d), 0.0008); return 1.0 - smoothstep(-w, w, d); }
        float trait(float d, float l){ float w = max(fwidth(d), 0.0008); return (1.0 - smoothstep(l - w * 0.5, l + w, abs(d))) * min(1.0, 2.2 * l / w); }
        float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float nid(vec2 p){ p.x += 0.5 * mod(floor(p.y), 2.0); vec2 f = abs(fract(p) - 0.5); float n = 1.0 - smoothstep(0.25, 0.7, max(fwidth(p.x), fwidth(p.y))); return mix(0.35, smoothstep(0.28, 0.44, max(f.x * 0.9 + f.y * 0.35, f.y)), n); }
        void main() {
          float X = abs(vF.x), Yy = vF.y, Z = vF.z, S = vF.w, zav = step(0.5, vP.w) * step(vP.w, 1.5), zar = step(1.5, vP.w), corps = 1.0 - zav - zar;
          if (abs(vP.x) > 0.47 && min(distance(vP.zy, vec2(${AV.toFixed(2)}, ${RAYON})), distance(vP.zy, vec2(${AR.toFixed(2)}, ${RAYON}))) < ${ARCHE}) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
          const vec2 PB = ${v2(M.parebrise)}, LU = ${v2(M.lunette)}, VI = ${v2(M.vitre)};
          float Sq = S * 0.24;
          float dPB = boite(vec2(Z, Sq), vec2((PB.x + PB.y) * 0.5, 2.64), vec2((PB.y - PB.x) * 0.5, 0.435), 0.05);
          float dLU = boite(vec2(Z, Sq), vec2((LU.x + LU.y) * 0.5, 2.64), vec2((LU.y - LU.x) * 0.5, 0.41), 0.09);
          float biais = (Sq - 1.75) * 0.55, dVI = boite(vec2(Z + biais * step(Z, -0.3) * -0.9, Sq), vec2((VI.x + VI.y) * 0.5, 1.925), vec2((VI.y - VI.x) * 0.5, 0.195), 0.05);
          float dV = min(min(dPB, dLU), dVI), vitre = plein(dV) * corps, joint = plein(dV - 0.020) * corps * (1.0 - vitre), montant = plein(abs(Z + 0.30) - 0.024) * plein(dVI) * corps;
          // Joints entre les panneaux
          float bas = step(1.15, S) * step(S, 7.0) * corps;
          float j = trait(Z - 0.73 - (S - 4.0) * 0.020, 0.0030) * bas + trait(Z + 0.47 + (S - 4.0) * 0.030, 0.0030) * bas + trait(S * 0.1 - 0.122, 0.0022) * step(-0.52, Z) * step(Z, 0.72) * corps;
          float capot = boite(vec2(X, Z), vec2(0.0, (PB.y + 1.90) * 0.5 + 0.02), vec2(0.63 - (Z - 1.2) * 0.12, (1.86 - PB.y) * 0.5), 0.08); j += trait(capot, 0.0030) * step(5.4, S) * step(PB.y - 0.03, Z) * corps;
          float coffre = boite(vec2(X, Z), vec2(0.0, -1.80), vec2(0.64, 0.17), 0.05); j += trait(coffre, 0.0028) * step(6.0, S) * step(Z, LU.x) * corps;
          j += trait(Z - 1.735, 0.0028) * step(S, 5.4) * step(0.55, X) * corps + trait(Z + 1.70, 0.0028) * step(S, 5.4) * step(0.55, X) * corps;
          j += trait(distance(vec2(Z, S * 0.17), vec2(-1.02, 0.93)) - 0.070, 0.0024) * step(vF.x, 0.0) * step(S, 6.0) * corps + trait(Yy - 0.625, 0.0022) * zar * step(0.31, X) + trait(Yy - 0.44 - X * 0.03, 0.0020) * zav * step(0.88, X);
          j = clamp(j, 0.0, 1.0) * (1.0 - vitre);
          float dPg = boite(vec2(Z, S * 0.17), vec2(-0.30, 0.76), vec2(0.082, 0.012), 0.010), poignee = trait(dPg, 0.0022) * step(S, 6.0) * corps;
          // Creux de la tôle : mêmes contours que dans la fonction sculpter()
          float dCal = boite(vec2(X, Yy), vec2(0.0, 0.300), vec2(0.47 + (Yy - 0.30) * 0.8, 0.082), 0.03), dEc = boite(vec2(X + (Yy - 0.34) * 0.30, Yy), vec2(0.735, 0.335), vec2(0.118, 0.118), 0.035);
          float grille = plein(dCal - 0.005) * zav, ecope = plein(dEc - 0.005) * zav, fente = plein(boite(vec2(X, Yy - X * X * 0.03), vec2(0.0, 0.468), vec2(0.40, 0.011), 0.01)) * zav, tour = trait(min(dCal, dEc) - 0.011, 0.0060) * zav;
          float dPh = boite(vec2(X, Yy - (X - 0.62) * 0.20), vec2(0.645, 0.553), vec2(0.185, 0.030 + (X - 0.62) * 0.05), 0.022), phare = plein(dPh) * zav;
          float dFl = boite(vec2(Z + (Yy - 0.54) * 0.55, Yy), vec2(-0.70, 0.545), vec2(${(.15 * M.prise).toFixed(3)}, 0.105), 0.05), flanc = plein(dFl - 0.005) * corps * step(0.8, S) * step(S, 5.6);
          float dOu = boite(vec2(Z - (Yy - 0.50) * 0.35, Yy), vec2(0.80, 0.505), vec2(0.035, 0.115), 0.02), ouie = plein(dOu - 0.004) * corps * step(0.8, S) * step(S, 5.6);
          float aer = ${M.capot ? "plein(boite(vec2(X, Z + (X - 0.34) * 0.35), vec2(0.34, 1.33), vec2(0.15, 0.10), 0.03) - 0.005) * corps * step(6.0, S)" : "0.0"};
          float dFe = boite(vec2(X, Yy + (X - 0.5) * 0.03), vec2(0.56, 0.715), vec2(0.315, 0.036), 0.026), bloc = plein(dFe) * zar, barre = plein(boite(vec2(X, Yy), vec2(0.0, 0.727), vec2(0.30, 0.013), 0.01)) * zar;
          float niche = plein(boite(vec2(X, Yy), vec2(0.0, 0.555), vec2(0.30, 0.085), 0.03)) * zar, plaque = plein(boite(vec2(X, Yy), vec2(0.0, 0.555), vec2(0.255, 0.056), 0.008)) * zar;
          float diff = plein(Yy - 0.425 - X * 0.02) * zar, sortie = plein(boite(vec2(X + (Yy - 0.47) * 0.25, Yy), vec2(0.825, 0.47), vec2(0.042, 0.105), 0.025) - 0.005) * zar;
          // Éclairage : deux projecteurs carrés et une signature lumineuse en bas ; à l'arrière, un contour et trois traits
          vec2 lp = vec2(X - 0.645, Yy - (X - 0.62) * 0.20 - 0.553);
          float proj = max(plein(boite(lp, vec2(-0.075, 0.004), vec2(0.026, 0.013), 0.004)), max(plein(boite(lp, vec2(-0.008, 0.004), vec2(0.026, 0.014), 0.004)), plein(boite(lp, vec2(0.059, 0.005), vec2(0.026, 0.015), 0.004)))) * phare;
          float sig = plein(abs(dPh + 0.0065) - 0.0028) * phare * smoothstep(0.012, -0.006, lp.y);
          float feu = (plein(abs(dFe + 0.0085) - 0.0032) + plein(abs(Yy + (X - 0.5) * 0.03 - 0.715) - 0.0030) * step(0.33, X) * step(X, 0.80)) * bloc + plein(boite(vec2(X, Yy), vec2(0.0, 0.727), vec2(0.30, 0.0035), 0.003)) * zar;
          float jupe = plein(S - 0.92) * corps * step(Z, 1.60) + plein(Yy - 0.205) * (zav + corps * step(1.60, Z)) , carb = clamp(jupe + diff, 0.0, 1.0)${M.capot === 2 ? " + plein(1.92 - Sq) * step(Z, PB.x) * step(LU.y, Z) * corps * (1.0 - vitre)" : ""};
          float trou = clamp(grille + ecope + fente + flanc + ouie + aer + sortie + niche * (1.0 - plaque), 0.0, 1.0), noir = clamp(carb + trou + bloc + barre + phare, 0.0, 1.0);
          float net = 1.0 - smoothstep(0.35, 1.1, max(fwidth(vF.x), max(fwidth(Yy), fwidth(Z))) * 900.0), pail = grain(floor(vF.xz * 900.0) + floor(Yy * 900.0));
          vec3 peinture = diffuseColor.rgb * (1.0 + 0.24 * (pail - 0.5) * metalness * net);
          // Fibre de carbone : petits carreaux alternés
          vec2 cf = (zav + zar > 0.5 ? vF.xy : vF.zy) * 85.0; float nc = 1.0 - smoothstep(0.25, 0.7, max(fwidth(cf.x), fwidth(cf.y))), tis = mix(0.5, step(0.5, fract((floor(cf.x) + floor(cf.y)) * 0.5)), nc);
          vec3 col = mix(peinture, vec3(0.012), noir); col = mix(col, vec3(0.010) + 0.022 * tis, clamp(carb, 0.0, 1.0) * (1.0 - trou));
          col = mix(col, vec3(0.050) * nid(vec2(X * 34.0, Yy * 40.0)) + 0.003, clamp(grille + ecope, 0.0, 1.0)); col = mix(col, vec3(0.035) * step(0.55, fract(Yy * 30.0 + Z * 6.0)) + 0.004, clamp(flanc + ouie, 0.0, 1.0)); col = mix(col, vec3(0.045) * step(0.5, fract((Z + X * 0.35) * 24.0)) + 0.004, aer);
          col = mix(col, vec3(0.035), tour);
          col = mix(col, vec3(0.62), plaque * (0.85 + 0.15 * step(0.030, abs(Yy - 0.555))));
          if (plaque > 0.5 && abs(Yy - 0.555) < 0.034 && X < 0.215) { float g0 = grain(vec2(floor(vF.x * 23.0), 0.0) + 3.0); vec2 fl = fract(vec2(vF.x * 23.0, (Yy - 0.521) / 0.068)); float bar = step(0.22, fl.x) * step(fl.x, 0.80) * (1.0 - step(0.40, fl.x) * step(fl.x, 0.62) * step(0.18, fl.y) * step(fl.y, g0 > 0.5 ? 0.42 : 0.82)); col = mix(col, vec3(0.02), bar * step(0.12, fract(X * 3.4 + 0.1))); }
          col = mix(col, vec3(0.020, 0.021, 0.024), phare); col = mix(col, vec3(0.20), proj); col = mix(col, vec3(0.045, 0.002, 0.002), bloc + barre);
          // Derrière les vitres teintées : sièges, tableau de bord, et le jour qui traverse d'un côté à l'autre.
          vec3 dedans = vec3(0.006, 0.008, 0.010); float jour = 0.0;
          if (vitre > 0.01) { vec3 o = vP.xyz, di = normalize(o - vOeil); float bloque = 0.0, yT = ${Math.max(...M.toit.map(t => t[1])).toFixed(3)};
            for (int k = 0; k < 2; k++) { float zs = k == 0 ? -0.02 : -0.80, ts = (zs - o.z) / (abs(di.z) < 1e-3 ? 1e-3 : di.z); vec3 h = o + di * ts; if (ts > 0.0 && abs(h.x) < 0.64) { float si = max(plein(boite(vec2(abs(h.x) - 0.34, h.y), vec2(0.0, yT - 0.62), vec2(0.23, 0.30), 0.10)), plein(boite(vec2(abs(h.x) - 0.34, h.y), vec2(0.0, yT - 0.235), vec2(0.115, 0.075), 0.05))); if (bloque < 0.5) dedans = mix(dedans, vec3(0.030, 0.028, 0.026) * (0.55 + 0.9 * smoothstep(yT - 0.7, yT - 0.2, h.y)), si); bloque = max(bloque, si); } }
            float tx = (sign(di.x) * 0.70 - o.x) / (abs(di.x) < 1e-3 ? 1e-3 : di.x); vec3 e = o + di * tx; jour = (1.0 - bloque) * step(0.0, tx) * smoothstep(yT - 0.50, yT - 0.44, e.y) * (1.0 - smoothstep(yT - 0.13, yT - 0.08, e.y)) * step(VI.x, e.z) * step(e.z, VI.y + 0.1) * smoothstep(0.03, 0.05, abs(e.z + 0.30)); }
          col = mix(col, dedans, vitre); col = mix(col, vec3(0.006), clamp(joint + montant + j * 0.94 + poignee * 0.8, 0.0, 1.0));
          col *= mix(0.42, 1.0, smoothstep(0.12, 0.40, Yy)); diffuseColor.rgb = col;
          float mat0 = clamp(carb * 0.8 + trou + joint + j, 0.0, 1.0), verre = clamp(vitre + phare + bloc + barre, 0.0, 1.0) * (1.0 - proj);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(roughness, 0.55, mat0), 0.05, verre);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalness * (1.0 - clamp(mat0 + verre + noir + plaque, 0.0, 1.0));")
      .replace("#include <emissivemap_fragment>", `
          #ifdef USE_FOG
          totalEmissiveRadiance += vitre * jour * cielBase(normalize(vec3(0.3, 0.12, 0.5))) * vec3(0.20, 0.235, 0.23);
          #endif
          totalEmissiveRadiance += vec3(1.0, 0.96, 0.88) * (sig * (1.2 + 6.0 * phares) + proj * (0.25 + 7.0 * phares * phares));
          totalEmissiveRadiance += vec3(1.0, 0.020, 0.010) * feu * (2.2 + 4.0 * phares + 14.0 * frein) + vec3(0.30, 0.004, 0.002) * bloc * (0.10 + 0.9 * frein);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          if (fogNear > 0.05) { // gouttes de pluie posées sur la tôle et les vitres
            vec2 gp = (S > 6.0 ? vF.xz : vF.zy) * 62.0, gi = floor(gp), gf = fract(gp) - 0.5; float gh = grain(gi + 5.0), gr = 0.12 + 0.26 * gh; vec2 gd = gf - (vec2(grain(gi), grain(gi + 9.0)) - 0.5) * 0.35;
            float gn = 1.0 - smoothstep(0.30, 0.9, max(fwidth(gp.x), fwidth(gp.y))), gm = smoothstep(gr, gr * 0.5, length(gd)) * step(0.35, gh) * gn * fogNear; normal = normalize(normal + vec3(gd * 2.6, 0.0) * gm); }`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          float occ = mix(0.32, 1.0, smoothstep(0.08, 0.60, Yy)) * (1.0 - 0.75 * trou); reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= mix(occ, 1.0, 0.25) * (1.0 - 0.7 * trou);`);
      if (avance) s.fragmentShader = s.fragmentShader.replace("#include <clearcoat_normal_fragment_maps>", "clearcoatNormal = normal;").replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n material.clearcoat *= 1.0 - mat0;");
    };
    m.customProgramCacheKey = () => "voiture" + M.nom + avance; return m;
  }

  // Couleur constante sur une pièce, pour regrouper plusieurs pièces en un seul maillage.
  function teinter(g, hex) { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; }

  const api = { leger: false }; // leger : carrosserie allégée pour les petites cartes graphiques
  let pneuS, janteS, pneuL, janteL, pneuG, janteG, etrierG, piecesG = {}, ferG = {};
  function roues() {
    const l = 0.142, R = RAYON, prof = [[.250, -l * .92], [.280, -l * 1.0], [.318, -l * 1.02], [R - .012, -l * .90], [R, -l * .72]];
    for (const r of [-.45, -.15, .15, .45]) prof.push([R, l * (r - .1)], [R - .009, l * (r - .07)], [R - .009, l * (r + .07)], [R, l * (r + .1)]);
    prof.push([R, l * .72], [R - .012, l * .90], [.318, l * 1.02], [.280, l], [.250, l * .92]);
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
    janteG = THREE.mergeGeometries(j).scale(1.05, 1.078, 1.078);
    pneuS = new THREE.LatheGeometry([[.250, -l], [.318, -l], [R, -l * .72], [R, l * .72], [.318, l], [.250, l]].map(p => new THREE.Vector2(...p)), 16).rotateZ(Math.PI / 2);
    const js = [teinter(new THREE.CylinderGeometry(.215, .215, .02, 22).rotateZ(Math.PI / 2).translate(.03, 0, 0), 0x2a2c2e), teinter(new THREE.TorusGeometry(.228, .012, 4, 22).rotateY(Math.PI / 2).translate(.112, 0, 0), met)];
    for (let k = 0; k < 10; k++) js.push(teinter(new THREE.BoxGeometry(.02, .2, .034).translate(.085, .125, 0).rotateX(k / 10 * Math.PI * 2), met));
    janteS = THREE.mergeGeometries(js).scale(1.05, 1.078, 1.078);
    // De loin : un pneu et un disque, sans branches.
    pneuL = new THREE.LatheGeometry([[.250, -l], [R, -l], [R, l], [.250, l]].map(p => new THREE.Vector2(...p)), 10).rotateZ(Math.PI / 2); janteL = teinter(new THREE.CylinderGeometry(.262, .262, .02, 10).rotateZ(Math.PI / 2).translate(.105, 0, 0), 0x5a5e61);
    etrierG = new THREE.TorusGeometry(.158, .030, 8, 14, 1.0).scale(1, 1, 1.5).rotateY(Math.PI / 2).rotateX(-.5).translate(.020, 0, 0);
  }
  function pieces(M) { // éléments noirs et métalliques ajoutés à la carrosserie
    const p = [], noir = 0x0b0b0c, carb = 0x141516, b = (l, h, q, x, y, z, c = noir) => teinter(new THREE.BoxGeometry(l, h, q).translate(x, y, z), c);
    const zav = x => ZF + .12 - .245 * Math.pow(Math.min(1, Math.abs(x) / .95), 2.4), zar = x => ZR - .10 + .13 * Math.pow(Math.min(1, Math.abs(x) / .95), 2.4);
    p.push(b(1.36, .02, 3.5, 0, .195, 0));
    // Lame avant et diffuseur : ils suivent la courbe du pare-chocs
    const lame = (z0, z1, l, y, h, c) => { const f = new THREE.Shape(), n = 16; for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * l; f[i ? "lineTo" : "moveTo"](x, z1(x)); } for (let i = n; i >= 0; i--) { const x = (i / n * 2 - 1) * l; f.lineTo(x, z0(x)); } const g = new THREE.ExtrudeGeometry(f, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y + h, 0); return teinter(g, c); };
    p.push(lame(x => zav(x) - .30, x => zav(x) + (M.aileron ? .085 : .045), .93, .125, .016, carb));
    for (const s of [-1, 1]) {
      for (const x of [.30, .62]) p.push(b(.012, .035, .10, s * x, .155, zav(x) - .02, noir)); // supports de la lame
      p.push(teinter(new THREE.BoxGeometry(.075, .022, 1.72).rotateZ(s * .10).translate(s * .915, .150, .03), carb), b(.012, .055, .26, s * .955, .175, -.70, carb)); // bas de caisse et ailette
      if (M.aileron) for (const y of [.40, .50]) p.push(teinter(new THREE.BoxGeometry(.10, .008, .15).rotateZ(-s * .20).rotateY(s * .55).translate(s * .878, y, zav(.86) - .04), carb)); // canards
      for (const [z, k] of [[AV, .985], [AR, .985]]) { // passages de roue
        const ext = courbe(M.large, z) * k + .038, g = new THREE.CylinderGeometry(ARCHE + .004, ARCHE + .004, ext - .43, 34, 1, true).rotateZ(Math.PI / 2).translate(s * (ext + .43) / 2, RAYON, z); g.index.array.reverse(); g.attributes.normal.array.forEach((v, i, a) => { a[i] = -v; }); p.push(teinter(g, 0x040404), teinter(new THREE.CircleGeometry(ARCHE + .004, 30).rotateY(s * Math.PI / 2).translate(s * .45, RAYON, z), 0x030303));
      }
      p.push(teinter(new THREE.BoxGeometry(.15, .013, .032).rotateZ(s * .28).translate(s * .80, courbe(M.ceinture, .66) + .052, .66), noir)); // bras de rétroviseur
      p.push(teinter(new THREE.BoxGeometry(.008, .006, .46).rotateY(s * .0 + .95).translate(s * .22 + .08, courbe(M.toit, M.parebrise[1]) + .012, M.parebrise[1] + .02), noir)); // essuie-glace
      for (const x of M.capot === 0 ? [.09] : [.44, .56]) { const e = M.capot === 0 ? .060 : .046, y = M.capot === 0 ? .43 : .315, z = zar(x) + (M.capot === 0 ? -.01 : .03); p.push(teinter(new THREE.CylinderGeometry(e, e, .20, 28, 1, true).rotateX(Math.PI / 2).translate(s * x, y, z + .06), 0x5f6366), teinter(new THREE.CircleGeometry(e * .97, 26).rotateY(Math.PI).translate(s * x, y, z + .02), 0x040404), teinter(new THREE.TorusGeometry(e, .006, 8, 30).translate(s * x, y, z - .04), 0xa9adb0)); }
    }
    for (const x of [-.36, -.22, -.075, .075, .22, .36]) p.push(teinter(new THREE.BoxGeometry(.012, .125, .26).translate(x, .285, zar(x) + .09), carb)); // ailettes du diffuseur
    p.push(b(.030, .020, .018, 0, .30, zar(0) + .02, 0x5a0804)); // feu de brouillard
    if (M.aileron) {
      const e = new THREE.Shape(); e.moveTo(-.16, 0); e.quadraticCurveTo(0, -.035, .15, .008); e.quadraticCurveTo(0, .012, -.16, .03); // profil d'aile
      const g = new THREE.ExtrudeGeometry(e, { depth: 1.62, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -.81).rotateY(-Math.PI / 2).translate(0, 1.165, -1.95); g.deleteAttribute("uv"); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); p.push(teinter(g, carb));
      for (const s of [-1, 1]) p.push(b(.012, .17, .36, s * .815, 1.155, -1.95, carb), teinter(new THREE.BoxGeometry(.018, .36, .10).rotateX(.30).translate(s * .46, .985, -1.84), noir));
    }
    return THREE.mergeGeometries(p.map(g => { g.morphAttributes = {}; return g; }));
  }
  function retros(M) {
    const p = []; for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(1, 20, 14).scale(.105, .062, .060), q = g.attributes.position; for (let i = 0; i < q.count; i++) if (q.getZ(i) < -.02) q.setZ(i, -.02 + (q.getZ(i) + .02) * .15); g.computeVertexNormals(); p.push(g.translate(s * .935, courbe(M.ceinture, .66) + .085, .66)); }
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
    if (avance) M.fin ||= api.leger ? carrosserie(M, 104, 66, 24, true) : carrosserie(M, 150, 96, 34, true); M.moyen ||= carrosserie(M, 70, 48, 16, true); M.simple ||= carrosserie(M, 34, 20, 6, false);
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
    const mat = materiauCarrosserie(M, C, etat, avance), corps = new THREE.Mesh(avance ? M.fin : M.moyen, mat);
    const retro = new THREE.Mesh(ferG[M.nom], partages.retro ||= new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: .22 }));
    // Une version simple de la carrosserie sert pour l'ombre et pour le reflet : même silhouette, vingt fois moins de calculs.
    const ombre = new THREE.Mesh(M.simple, partages.ombre ||= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), miroir = new THREE.Mesh(M.simple, mat); ombre.castShadow = true;
    caisse.add(ombre, miroir, corps, new THREE.Mesh(piecesG[M.nom], partages.pieces), retro);
    const flammes = [-1, 1].map(s => { const f = flamme(etat); f.position.set(s * (M.capot === 0 ? .09 : .50), M.capot === 0 ? .43 : .315, -2.10); f.scale.set(1.5, 1.5, 1.25); caisse.add(f); return f; });
    const rs = [];
    for (const [z, av] of [[AV, 1], [AR, 0]]) for (const s of [-1, 1]) {
      const pivot = new THREE.Group(), cote = new THREE.Group(), tourne = new THREE.Group();
      pivot.position.set(s * (courbe(M.large, z) - .128), RAYON, z); if (s < 0) cote.rotation.y = Math.PI;
      const mp = new THREE.Mesh(pneuG, partages.pneu), mj = new THREE.Mesh(janteG, partages.jante); tourne.add(mp, mj); cote.add(tourne, new THREE.Mesh(etrierG, partages.etrier)); pivot.add(cote); groupe.add(pivot); rs.push({ pivot, tourne, av, s, mp, mj });
    }
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(2.84, 5.3).rotateX(-Math.PI / 2), partages.sol); sol.position.y = 0.035; groupe.add(sol);
    groupe.traverse(o => { if (o.isMesh && o !== sol && !flammes.includes(o)) { o.castShadow = true; o.receiveShadow = true; } if (o !== sol) o.layers.enable(1); }); corps.castShadow = false; corps.layers.set(0); ombre.layers.set(0); ombre.receiveShadow = false; miroir.layers.set(1); miroir.castShadow = false;
    groupe.traverse(o => { if (o.isMesh && o.material && !o.material.isShaderMaterial && !(o.material.defines && o.material.defines.MASQUE_AUTO)) { o.material.defines = { ...o.material.defines, MASQUE_AUTO: 1 }; o.material.needsUpdate = true; } });
    let angle = 0;
    // e : { x, y, z, cap, tangage, roulis, inclinaison, plongee, braquage, vitesse, frein, turbo }
    function poser(e, dt, temps, camera) {
      groupe.position.set(e.x, e.y, e.z); groupe.rotation.set(-e.tangage, e.cap, e.roulis, "YXZ");
      caisse.rotation.set(e.plongee || 0, 0, e.inclinaison || 0); caisse.position.y = Math.sin(temps * 47) * 0.0012 * Math.min(1, Math.abs(e.vitesse) / 20);
      angle += e.vitesse * dt / RAYON; for (const r of rs) { r.tourne.rotation.x = r.s < 0 ? -angle : angle; if (r.av) r.pivot.rotation.y = e.braquage; }
      etat.frein.value += ((e.frein ? 1 : 0) - etat.frein.value) * Math.min(1, dt * 18); etat.turbo.value += ((e.turbo ? 1 : 0) - etat.turbo.value) * Math.min(1, dt * 12); etat.temps.value = temps;
      for (const f of flammes) f.visible = etat.turbo.value > 0.02;
      if (camera) { const d = groupe.position.distanceToSquared(camera.position); corps.geometry = d < 11 * 11 && avance ? M.fin : d < 45 * 45 ? M.moyen : M.simple; miroir.visible = d < 60 * 60; const pres = d < 15 * 15; for (const r of rs) { r.mp.geometry = pres ? pneuG : pneuS; r.mj.geometry = pres ? janteG : janteS; } }
    }
    return { groupe, poser, etat };
  }

  // ---------- Voitures en stationnement ----------
  // Les vraies carrosseries, dessinées par lots (une seule commande par modèle), avec trois finesses selon la distance.
  const TEINTES = [0x9aa0a5, 0x9aa0a5, 0x0b0c0e, 0x25282b, 0x55595c, 0xc9c7c0, 0xc9c7c0, 0x0a2a6b, 0x1d3f63, 0x7e0a0a, 0x0b3a24, 0x5b4a35, 0xc2410a, 0xd99a06, 0x6d8791, 0x8a7a63];
  function creerParc(scene, liste) { // liste : { x, y, z, cap, tangage, modele (0 à 6), teinte }
    if (!pneuG) roues(); const T = [...VILLE, ...MODELES], n = liste.length, etat = { frein: { value: 0 }, phares: { value: .12 }, turbo: { value: 0 }, temps: { value: 0 } }, lots = [], M4 = () => new THREE.Matrix4();
    const lot = (g, m, max, o = {}) => { const i = new THREE.InstancedMesh(g, m, Math.max(1, max)); i.count = 0; i.visible = false; i.frustumCulled = false; i.receiveShadow = !o.ombre; i.castShadow = !!o.ombre; if (o.couleur) i.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, max) * 3), 3); if (o.reflet) i.layers.enable(1); scene.add(i); lots.push(i); return i; };
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .9, roughness: .30 }), noir = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .25, roughness: .48 }), pneu = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: .86 }), etr = new THREE.MeshStandardMaterial({ color: 0x55585a, roughness: .4, metalness: .6 }), vide = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), retroM = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: .22 });
    const sol = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: "varying vec2 vP; void main(){ vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 vP; void main(){ vec2 q = abs(vP) * vec2(1.42, 2.65); vec2 e = max(q - vec2(0.72, 1.90), 0.0); float a = 1.0 - smoothstep(0.0, 0.62, length(e)); gl_FragColor = vec4(0.0, 0.0, 0.0, a * a * 0.90); }" });
    const modeles = T.map((M, k) => { const mes = liste.filter(v => v.modele === k); if (!mes.length) return null; const blanc = { c: 0xffffff, m: .45 }, fin = materiauCarrosserie(M, blanc, etat, true), std = materiauCarrosserie(M, blanc, etat, false), c = mes.length;
      const simple = M.simple ||= carrosserie(M, 34, 20, 6, false), loin = carrosserie(M, 16, 12, 3, false);
      return { M, mes, pres: lot(M.moyen ||= carrosserie(M, 70, 48, 16, true), fin, Math.min(c, 12), { couleur: true }), mi: lot(simple, std, c, { couleur: true, reflet: true }), loin: lot(loin, std, c, { couleur: true }), pieces: lot(piecesG[M.nom] ||= pieces(M), noir, Math.min(c, 30)), retro: lot(ferG[M.nom] ||= retros(M), retroM, Math.min(c, 40)), ombre: lot(loin, vide, Math.min(c, 40), { ombre: true }) }; }).filter(Boolean);
    const rp = lot(pneuG, pneu, 80), rj = lot(janteG, metal, 80), re = lot(etrierG, etr, 80), sp = lot(pneuS, pneu, n * 4), sj = lot(janteS, metal, n * 4), lp = lot(pneuL, pneu, n * 4), lj = lot(janteL, metal, n * 4), so = lot(new THREE.PlaneGeometry(2.84, 5.3).rotateX(-Math.PI / 2).translate(0, .035, 0), sol, n); so.receiveShadow = false;
    const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, "YXZ"), un = new THREE.Vector3(1, 1, 1), col = new THREE.Color(), R = M4();
    for (const m of modeles) for (const v of m.mes) { v.M = M4().compose(new THREE.Vector3(v.x, v.y, v.z), q.setFromEuler(e.set(-(v.tangage || 0), v.cap, v.roulis || 0)), un); v.roues = []; for (const [z, av] of [[AV, 1], [AR, 0]]) for (const s of [-1, 1]) v.roues.push(v.M.clone().multiply(M4().makeRotationY((s < 0 ? Math.PI : 0) + (av ? v.braque || 0 : 0)).setPosition(s * (courbe(m.M.large, z) - .128), RAYON, z))); }
    const parc = { portee: 330 }; let vx = 1e9, vz = 0, vc = 9;
    function suivre(camera) {
      const { x, z } = camera.position, d3 = camera.getWorldDirection(un.clone()), cap = Math.atan2(d3.x, d3.z); if (Math.hypot(x - vx, z - vz) < 1.6 && Math.abs(angleCourt(cap - vc)) < .1) return; vx = x; vz = z; vc = cap;
      etat.phares.value = .10 + .28 * Math.max(METEO.value, HIVER.value.r); for (const l of lots) l.count = 0; const mettre = (l, M, c) => { if (l.count >= l.instanceMatrix.count) return false; l.setMatrixAt(l.count, M); if (c !== undefined) l.setColorAt(l.count, col.setHex(c)); l.count++; return true; };
      for (const m of modeles) { const vus = []; for (const v of m.mes) { v.d = Math.hypot(v.x - x, v.z - z); if (v.d < parc.portee) vus.push(v); } vus.sort((a, b) => a.d - b.d);
        for (const v of vus) { if (v.d < 62) mettre(m.ombre, v.M); if (v.d > 9 && ((v.x - x) * d3.x + (v.z - z) * d3.z) / v.d < .15) continue; // derrière la caméra : seule l'ombre compte
          if (v.d < 15 && mettre(m.pres, v.M, v.teinte)) { } else mettre(v.d < 75 ? m.mi : m.loin, v.M, v.teinte); if (v.d < 48) mettre(m.pieces, v.M); if (v.d < 90) mettre(m.retro, v.M); if (v.d < 120) mettre(so, v.M);
          for (const r of v.roues) if (v.d < 14 && rp.count < 80) { mettre(rp, r); mettre(rj, r); mettre(re, r); } else if (v.d < 34) { mettre(sp, r); mettre(sj, r); } else if (v.d < 160) { mettre(lp, r); mettre(lj, r); } } }
      for (const l of lots) { l.visible = l.count > 0; if (l.count) { l.instanceMatrix.clearUpdateRanges(); l.instanceMatrix.addUpdateRange(0, l.count * 16); l.instanceMatrix.needsUpdate = true; if (l.instanceColor) l.instanceColor.needsUpdate = true; } }
    }
    return Object.assign(parc, { suivre, liste, noms: T.map(m => m.nom) });
  }
  return Object.assign(api, { creer, creerParc, MODELES, VILLE, COULEURS, TEINTES });
})();
