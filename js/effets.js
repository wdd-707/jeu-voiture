// Poussière, fumée des pneus, projections d'eau et traces au sol.
class Effets {
  constructor(scene, tex, q) {
    const max = q.details ? 1500 : 800; this.dose = q.details ? 1 : .55; this.emis = new Map();
    this.max = max; this.n = 0; this.p = Array.from({ length: max }, () => ({ vie: 0 }));
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(max * 3); this.info = new Float32Array(max * 4); this.teinte = new Float32Array(max * 3); this.age = new Float32Array(max * 2);
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3)); g.setAttribute("info", new THREE.BufferAttribute(this.info, 4)); g.setAttribute("teinte", new THREE.BufferAttribute(this.teinte, 3)); g.setAttribute("age", new THREE.BufferAttribute(this.age, 2));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: { USE_FOG: "" }, uniforms: { hauteur: { value: 800 }, fumee: { value: tex.fumee }, fogNear: METEO, fogFar: HORLOGE, fogColor: HIVER },
      vertexShader: `attribute vec4 info; attribute vec3 teinte; attribute vec2 age; uniform float hauteur; varying vec4 vI; varying vec3 vT; varying vec3 vMonde; varying vec3 vA;
        void main(){ vI = info; vT = teinte; vMonde = position; vec4 mv = viewMatrix * vec4(position, 1.0); float l = -mv.z; vI.y *= info.w < 0.0 ? 1.0 : smoothstep(0.5 + info.x * 0.12, 1.8 + info.x * 0.45, l); vA = vec3(age.x, (position.y - age.y) / max(info.x, 0.01), 0.0);
          gl_Position = vI.y <= 0.003 ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * mv; gl_PointSize = clamp(info.x * hauteur * projectionMatrix[1][1] / max(0.3, l), info.w < 0.0 ? 1.4 : 1.0, info.w < 0.0 && teinte.r < 2.0 && age.x >= 0.0 && info.x < 0.045 ? 5.0 : 560.0); }`,
      fragmentShader: `#include <fog_pars_fragment>
        varying vec4 vI; varying vec3 vT; varying vec3 vA; uniform sampler2D fumee;
        void main(){ vec2 q = gl_PointCoord - 0.5; q.y = -q.y;
          if (vI.w < 0.0) { float a = smoothstep(0.5, 0.22, length(q)) * vI.y; if (a < 0.02) discard; gl_FragColor = vec4(brumer(vT * (vT.r > 2.0 ? 1.0 : mix(1.0, 0.42, fogNear)) * (0.75 + q.y), vMonde), a); return; } // éclats et gouttes
          float c = cos(vI.z), s = sin(vI.z); vec2 r = mat2(c, s, -s, c) * q; float cote = floor(vI.w * 3.99); vec2 u = (clamp(r + 0.5, 0.01, 0.99) + vec2(mod(cote, 2.0), floor(cote * 0.5))) * 0.5; vec4 t = texture2D(fumee, u);
          // Le nuage se déchire en vieillissant, au lieu de simplement pâlir ; il s'estompe aussi au contact du sol.
          float ero = vA.x * 0.55, a = smoothstep(ero, ero + 0.60, t.a) * vI.y * smoothstep(-0.02, 0.22, vA.y + q.y); if (a < 0.004) discard;
          vec2 nr = mat2(c, -s, s, c) * (t.rg * 2.0 - 1.0); vec3 n = normalize(vec3(nr, 0.65)), sv = normalize((viewMatrix * vec4(DIR_SOLEIL, 0.0)).xyz), haut = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float so = dot(n, sv) * 0.5 + 0.5, contre = pow(max(-sv.z, 0.0), 3.0) * (1.0 - t.a) * 1.3; so = so * so;
          vec3 l = mix(vec3(0.46, 0.49, 0.55) * (0.72 + 0.28 * dot(n, haut)) + vec3(1.35, 1.06, 0.76) * (0.22 + 0.85 * so + contre), vec3(0.33, 0.36, 0.39) * (0.80 + 0.35 * dot(n, haut)), fogNear); l = mix(l, vec3(0.56, 0.60, 0.66) * (0.84 + 0.30 * dot(n, haut)) + vec3(0.16, 0.14, 0.11) * so, fogColor.r);
          gl_FragColor = vec4(brumer(vT * l, vMonde), a); }` }));
    this.points.frustumCulled = false; this.points.renderOrder = 55; scene.add(this.points);

    // ---------- Pluie ----------
    // Des milliers de traits très fins, à toutes les distances. Un trait n'est jamais plus fin qu'un pixel :
    // les gouttes lointaines deviennent plutôt plus transparentes, et forment un rideau au lieu de scintiller.
    const al = Bruit.alea(5), hasard = (n, k) => { const t = new Float32Array(n * k); for (let i = 0; i < n * k; i++) t[i] = al(); return t; }, NP = q.pluie, gp = new THREE.InstancedBufferGeometry();
    gp.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); gp.setIndex([0, 1, 2, 1, 3, 2]); gp.setAttribute("goutte", new THREE.InstancedBufferAttribute(hasard(NP, 4), 4)); gp.instanceCount = NP;
    const uP = { fogNear: METEO, fogFar: HORLOGE, fogColor: HIVER, vent: { value: new THREE.Vector3() }, pixel: { value: .001 }, centre: { value: new THREE.Vector3() }, plan: { value: new THREE.Vector3(0, 1, 0) } };
    this.uPluie = uP;
    this.pluie = new THREE.Mesh(gp, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uP,
      vertexShader: `attribute vec4 goutte; uniform float fogNear, fogFar, pixel; uniform vec3 vent; varying float a; varying vec2 t; void main(){
        vec3 B = goutte.w < 0.35 ? vec3(15.0, 11.0, 15.0) : vec3(48.0, 24.0, 48.0); float vit = 8.5 + goutte.w * 3.5, raf = 1.0 + 0.45 * sin(fogFar * 0.7);
        vec3 ch = vec3(1.9 * raf, -vit, 1.1 * raf), p = goutte.xyz * B + vec3(1.9, -vit, 1.1) * fogFar + vec3(0.0); p = mod(p - cameraPosition, B) - B * 0.5; float l = length(p);
        vec3 dir = (ch - vent * 0.75) * 0.021, w = p + cameraPosition, cote = normalize(cross(dir, p)); float lv = 0.0011 + 0.0007 * goutte.x, la = max(lv, 0.62 * l * pixel);
        w += dir * (position.y - 0.5) + cote * la * position.x; t = vec2(position.x, position.y);
        a = fogNear * min(1.0, lv / la * 1.9) * smoothstep(B.x * 0.5, B.x * 0.28, l) * smoothstep(0.5, 1.6, l) * (0.55 + 0.45 * goutte.y); gl_Position = a < 0.012 ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: "varying float a; varying vec2 t; void main(){ float k = smoothstep(0.0, 0.25, t.y) * smoothstep(1.0, 0.55, t.y) * (1.0 - t.x * t.x * 0.7); gl_FragColor = vec4(vec3(0.46, 0.50, 0.54) * (0.8 + 0.5 * t.y), a * 0.55 * k); }" }));
    // Impacts : petites couronnes d'eau qui jaillissent du sol autour de la voiture.
    const NI = Math.round(NP / 7), gi = new THREE.InstancedBufferGeometry(); gi.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); gi.setIndex([0, 1, 2, 1, 3, 2]); gi.setAttribute("goutte", new THREE.InstancedBufferAttribute(hasard(NI, 4), 4)); gi.instanceCount = NI;
    this.impacts = new THREE.Mesh(gi, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uP,
      vertexShader: `attribute vec4 goutte; uniform float fogNear, fogFar, pixel; uniform vec3 centre, plan; varying float a; varying float ph; varying vec2 t; float h(vec2 p){ return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5); }
        void main(){ float cy = fogFar * (2.6 + goutte.w) + goutte.z * 9.0, n = floor(cy); ph = fract(cy); vec2 b = vec2(h(goutte.xy + n), h(goutte.yx - n)) * 30.0; b = b + 30.0 * floor((centre.xz - b) / 30.0 + 0.5);
          float y = centre.y - ((b.x - centre.x) * plan.x + (b.y - centre.z) * plan.z) / plan.y + 0.015; vec3 w = vec3(b.x, y, b.y), v = w - cameraPosition; float l = length(v); vec3 co = normalize(vec3(-v.z, 0.0, v.x)); float T = (0.035 + 0.055 * goutte.w) * (0.35 + 0.9 * ph);
          w += co * position.x * max(T, l * pixel * 0.8) + vec3(0.0, position.y * max(T * 1.25, l * pixel), 0.0); t = position.xy; a = fogNear * (1.0 - ph) * smoothstep(15.0, 9.0, distance(b, centre.xz)) * step(0.4, l); gl_Position = a < 0.02 ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: "varying float a; varying float ph; varying vec2 t; void main(){ float x = abs(t.x), b = 0.22 + 0.62 * t.y, k = (1.0 - smoothstep(0.0, 0.20, abs(x - b))) * (1.0 - t.y) + (1.0 - smoothstep(0.0, 0.16, t.y)) * (1.0 - x) * 0.8 + (1.0 - smoothstep(0.03, 0.16, length(vec2(x, (t.y - 0.25 - 0.6 * ph) * 0.8)))) * 0.9; gl_FragColor = vec4(0.52, 0.57, 0.61, min(k, 1.0) * a * 0.55); }" }));
    // ---------- Neige ----------
    // Flocons portés par le vent. « derive » est le chemin parcouru par l'air : il avance plus vite pendant les bourrasques.
    const NF = Math.round(NP * .8), gf = new THREE.InstancedBufferGeometry(); gf.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); gf.setIndex([0, 1, 2, 1, 3, 2]); gf.setAttribute("goutte", new THREE.InstancedBufferAttribute(hasard(NF, 4), 4)); gf.instanceCount = NF;
    uP.derive = { value: new THREE.Vector3() }; uP.air = { value: new THREE.Vector3() };
    this.flocons = new THREE.Mesh(gf, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uP,
      vertexShader: `attribute vec4 goutte; uniform float fogFar, pixel; uniform vec3 fogColor, vent, derive, air; varying float a; varying vec2 t; void main(){
        vec3 B = goutte.w < 0.45 ? vec3(14.0, 10.0, 14.0) : vec3(46.0, 26.0, 46.0); float k = 0.75 + 0.5 * goutte.z; vec3 p = goutte.xyz * B + derive * k; p.xz += vec2(sin(fogFar * (0.9 + goutte.x) + goutte.y * 40.0), cos(fogFar * (0.7 + goutte.y) + goutte.x * 40.0)) * 0.45;
        p = mod(p - cameraPosition, B) - B * 0.5; float l = length(p); vec3 dir = (air * k - vent * 0.8) * 0.013; float r = 0.008 + 0.016 * goutte.y * goutte.y, la = max(r, 0.75 * l * pixel); vec3 vu = p / max(l, 0.01), d = dir - vu * dot(dir, vu); float ld = length(d); vec3 ax = ld > 1e-4 ? d / ld : vec3(0.0, 1.0, 0.0), co = normalize(cross(ax, vu));
        vec3 w = p + cameraPosition + ax * position.y * (la + ld * 0.5) + co * position.x * la; t = position.xy; a = fogColor.r * min(1.0, r / la * 1.8) * smoothstep(B.x * 0.5, B.x * 0.30, l) * smoothstep(0.35, 1.3, l) * (0.42 + 0.58 * step(goutte.x, 0.45 + 0.55 * fogColor.g)) / (1.0 + ld * 2.2 / la * 0.25); gl_Position = a < 0.012 ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: "varying float a; varying vec2 t; void main(){ float r = length(t); gl_FragColor = vec4(vec3(0.86, 0.90, 0.95), a * (1.0 - smoothstep(0.35, 1.0, r))); }" }));
    for (const m of [this.pluie, this.impacts, this.flocons]) { m.frustumCulled = false; m.renderOrder = 60; scene.add(m); }

    const N = 5000; this.N = N; this.t = 0; this.traces = new Map(); this.tp = new Float32Array(N * 12); this.ta = new Float32Array(N * 4); this.tc = new Float32Array(N * 12);
    const h = new THREE.BufferGeometry(), ind = []; for (let i = 0; i < N; i++) ind.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    h.setAttribute("position", new THREE.BufferAttribute(this.tp, 3)); h.setAttribute("force", new THREE.BufferAttribute(this.ta, 1)); h.setAttribute("ton", new THREE.BufferAttribute(this.tc, 3)); h.setIndex(ind); for (const k of ["position", "force", "ton"]) h.attributes[k].setUsage(THREE.DynamicDrawUsage);
    this.rubans = new THREE.Mesh(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: "attribute float force; attribute vec3 ton; varying float f; varying float b; varying vec3 t; void main(){ f = force; t = ton; b = mod(float(gl_VertexID), 2.0) * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", fragmentShader: `varying float f; varying float b; varying vec3 t; void main(){ float x = abs(b); if (t.b > 0.6 && t.r < 0.5) { // ornière dans la neige : fond tassé et sombre, bourrelets clairs de chaque côté
        float fond = 1.0 - smoothstep(0.50, 0.66, x), bord = smoothstep(0.56, 0.74, x) * (1.0 - smoothstep(0.80, 1.0, x)); gl_FragColor = vec4(mix(vec3(0.94, 0.96, 1.0), t * (0.86 + 0.14 * cos(b * 22.0)), fond), f * max(fond, bord * 0.8)); return; }
        gl_FragColor = vec4(t, f * (1.0 - smoothstep(0.72, 1.0, x)) * (0.72 + 0.28 * cos(b * 14.0))); }` }));
    this.rubans.frustumCulled = false; this.rubans.renderOrder = 1; scene.add(this.rubans);
  }
  emettre(x, y, z, vx, vy, vz, taille, croit, vie, alpha, c, poids = 0, sol = y - .12) {
    const p = this.p[this.n = (this.n + 1) % this.max]; Object.assign(p, { x, y, z, vx, vy, vz, taille, croit, vie, duree: vie, alpha, c, poids, sol: poids ? Terrain.sol(x, z, y) + .02 : sol, a: Math.random() * 6.28, g: Math.random() });
  }
  // Appelé pour chaque voiture proche de la caméra.
  voiture(id, v, dt) {
    const s = Math.sin(v.cap), c = Math.cos(v.cap), vit = Math.hypot(v.vx, v.vz), h = () => Math.random() - 0.5, route = v.surface === "asphalte", sable = v.surface === "sable", neige = v.surface === "neige", glace = v.surface === "glace", blanche = route && (v.enneige || 0) > .4;
    // « virage » : à quel point les pneus sont sollicités sur le côté (0 = tranquille, 1 = limite d'adhérence)
    const virage = borner(((v.effort || 0) - .55) / .5, 0, 1) * Math.min(1, vit / 14), ext = (v.rotation || 0) > 0 ? 1 : -1; // côté extérieur du virage : 1 = droite
    for (const k of [-1, 1]) {
      const x = v.x - s * 1.3 - c * k * 0.80, z = v.z - c * 1.3 + s * k * 0.80, y = v.y + 0.12, cle = id + ":" + k, charge = k === ext ? 1 : .55; // la roue extérieure porte plus de poids
      if (v.auSol && vit > 2) {
        // Tout est réparti selon la distance parcourue : la traînée est continue, quelle que soit la vitesse ou la fluidité.
        const m = this.emis.get(cle) || { a: 0, b: 0, c: 0 }; this.emis.set(cle, m); const pas = vit * dt * this.dose * (v.moi ? 1 : .55), jet = (virage * 5.5 + Math.min(4.5, v.derapage)) * ext, gx = -c * jet, gz = s * jet; m.a += pas; m.b += pas; m.c += pas;
        const le = () => Math.random() * vit * dt, X = q => x - v.vx / vit * q + h() * .25, Z = q => z - v.vz / vit * q + h() * .25;
        if (!route) {
          const co = neige || glace ? [.96, .99, 1.04] : sable ? [.80, .61, .40] : [.36, .29, .20], f = (glace ? .30 : neige ? 1.15 : sable ? 1 : .55) * (.55 + Math.min(1, vit / 18) * .6 + virage * .7 * charge + Math.min(.6, v.derapage * .12));
          while (m.a > .85) { m.a -= .85; const q = le(); this.emettre(X(q), y, Z(q), v.vx * .26 + h() * 1.6 + gx, 0.9 + Math.random() * 1.6 + vit * .034, v.vz * .26 + h() * 1.6 + gz, .45 + Math.random() * .3, 1.6 + vit * .054, 1.5 + Math.random() * 1.2, Math.min(.54, .39 * f), co); } // volute dense
          while (m.b > 2.6) { m.b -= 2.6; const q = le(); this.emettre(X(q), y + .3, Z(q), v.vx * .12 + h() * 1.5 + gx * .4 + 1.0, .5 + Math.random() * .7, v.vz * .12 + h() * 1.5 + gz * .4 + .6, 1.3, 2.1, 3.2 + Math.random() * 1.6, .16 * f, co, 0, y - .1); } // voile qui reste en l'air
          while (m.c > (virage > .3 ? .45 : 1.1)) { m.c -= virage > .3 ? .45 : 1.1; this.emettre(x + h() * .2, y, z + h() * .2, v.vx * .45 + h() * 4 + gx, 1.8 + Math.random() * 3, v.vz * .45 + h() * 4 + gz, .03 + Math.random() * .045, 0, .9, 1, neige || glace ? [.90, .95, 1.0] : sable ? [.42, .30, .18] : [.13, .09, .05], 9.8); } // grains et mottes
        } else if (blanche) { // poudreuse soulevée sur la route enneigée
          const F = Math.min(1, vit / 30), b = HIVER.value.g; while (m.a > .8) { m.a -= .8; const q = le(); this.emettre(X(q), y, Z(q), v.vx * .30 + h() * 1.6 + gx * .8 + 1.5 * b, .4 + Math.random() * .9 + vit * .018, v.vz * .30 + h() * 1.6 + gz * .8 + .8 * b, .34 + Math.random() * .25, 1.5 + vit * .048, 1.1 + Math.random() * .9, (.07 + .17 * F) * (1 + virage * .9 * charge), [.96, .99, 1.04]); }
          while (m.b > 2.2) { m.b -= 2.2; const q = le(); this.emettre(X(q), y + .35, Z(q), v.vx * .14 + h() * 1.4 + 2 * b, .4 + Math.random() * .5, v.vz * .14 + h() * 1.4 + b, 1.2, 2.2, 2.2 + Math.random() * 1.3, .05 + .10 * F, [.96, .99, 1.04], 0, y - .1); }
          while (m.c > (virage > .3 ? .5 : 1.4)) { m.c -= virage > .3 ? .5 : 1.4; this.emettre(x + h() * .25, y, z + h() * .25, v.vx * .5 + h() * 3 + gx, 1.0 + Math.random() * 2.2, v.vz * .5 + h() * 3 + gz, .02 + Math.random() * .035, 0, .8, .95, [.92, .96, 1.0], 9.8); }
        } else if (v.humide > .6) {
          const fl = Terrain.flaque(x, z, v.piste ? v.piste.d - 0 + k * .8 : 0), F = Math.min(1, vit / 26), rouge = v.frein ? .5 : .14; // les feux arrière teintent les embruns
          if (vit > 6) { while (m.a > .75) { m.a -= .75; const q = le(); this.emettre(X(q), y + .1, Z(q), v.vx * .40 + h() * 1.8 + gx * .7, .5 + Math.random() * 1.0 + vit * .026, v.vz * .40 + h() * 1.8 + gz * .7, .28 + Math.random() * .2, 1.2 + vit * .044, .55 + Math.random() * .45, .045 + .085 * F, [.95 + rouge * .5, .98, 1.02]); }
            while (m.b > 2.4) { m.b -= 2.4; const q = le(); this.emettre(X(q), y + .5, Z(q), v.vx * .22 + h() + 1.2, .5 + Math.random() * .6, v.vz * .22 + h() + .7, 1.1, 2.3, 1.6 + Math.random() * .9, .035 + .055 * F, [.95, .98, 1.02], 0, y - .1); } // brume d'eau
            while (m.c > .32) { m.c -= .32; this.emettre(x + h() * .25, y, z + h() * .25, v.vx * (.45 + Math.random() * .35) + h() * 2.6 + gx, 1.2 + Math.random() * 2.2 + vit * .05, v.vz * (.45 + Math.random() * .35) + h() * 2.6 + gz, .014 + Math.random() * .026, 0, .7, .75, [1.0, 1.05, 1.1], 9.8); } }
          if (fl > .62 && vit > 7) for (let n = Math.ceil(2 * this.dose); n--;) { // gerbe d'eau quand la roue traverse une flaque
            const la = (2.2 + Math.random() * 3.8) * F * 1.5 + 1, ax = -c * k * la, az = s * k * la, av = 1.3 * Math.random(); this.emettre(x + s * av, y, z + c * av, v.vx * .55 + ax, 1.6 + Math.random() * 2.6 * (.5 + F), v.vz * .55 + az, .18, 2.2 + F * 1.8, .38 + Math.random() * .30, .16 * fl, [1.05, 1.08, 1.12]);
            for (let e = 0; e < 5; e++) this.emettre(x + s * av, y, z + c * av, v.vx * .6 + ax * (.6 + Math.random()) + h() * 2, 2 + Math.random() * 4 * (.5 + F), v.vz * .6 + az * (.6 + Math.random()) + h() * 2, .018 + Math.random() * .034, 0, .9, .85, [1.1, 1.15, 1.2], 9.8); }
        } else {
          if (v.humide < .3 && vit > 22) while (m.b > 1.5) { m.b -= 1.5; const q = le(); this.emettre(X(q), y, Z(q), v.vx * .25 + h() * 2, .4 + Math.random() * .7, v.vz * .25 + h() * 2, .6, 2.8, 1.3 + Math.random(), .055, [.78, .60, .41]); } // sable posé sur la route
        }
        if (route) { // fumée des pneus
          const fumee = Math.max(v.derapage > .8 ? Math.min(1, v.derapage * .22) : 0, virage * .42 * charge) * (v.humide > .6 ? .25 : 1);
          if (fumee > .12) for (let n = Math.random() < dt * 60 * Math.min(1, fumee + .3) ? 1 : 0; n--;) this.emettre(x, y, z, v.vx * .18 + h() + gx * .3, .5 + Math.random() * .8, v.vz * .18 + h() + gz * .3, .45, 2.3, 1.8 + Math.random() * .8, fumee * .62, [.84, .83, .82]);
        } else m.d = 0;
      }
      // Traces : gomme noire sur la route (dérapage, virage serré, gros freinage), ornières dans la terre et le sable.
      const f = !v.auSol || vit < .8 ? 0 : neige ? .74 : glace ? .22 + virage * .3 : blanche ? .34 + virage * .22 : !route ? (sable ? .40 : .46) + virage * .2 : borner(Math.max((v.derapage - .45) * .26, (virage - .25) * .55 * charge, v.frein && vit > 13 ? .30 : 0), 0, .68) * (v.humide > .6 ? .5 : 1), d = this.traces.get(cle);
      if (f > .03) {
        const vx = v.vx / (vit || 1), vz = v.vz / (vit || 1), L = neige ? .19 : route ? .125 : .15; if (d && Math.hypot(d.x - x, d.z - z) < .45) continue;
        const Y = Terrain.sol(x, z, v.y) + .035, a = [x - vz * L, Y, z + vx * L, x + vz * L, Y, z - vx * L], t = neige ? [.44, .52, .63] : glace ? [.62, .70, .76] : blanche ? [.26, .30, .36] : route ? [.010, .009, .009] : sable ? [.17, .105, .052] : [.050, .036, .020];
        if (d && Math.hypot(d.x - x, d.z - z) < 4) { const i = this.t = (this.t + 1) % this.N; this.tp.set(d.a, i * 12); this.tp.set(a, i * 12 + 6); this.ta.set([d.f, d.f, f, f], i * 4); this.tc.set([...t, ...t, ...t, ...t], i * 12); (this.neuf ||= []).push(i); }
        this.traces.set(cle, { x, z, a, f });
      } else if (d) this.traces.delete(cle);
    }
  }
  // Choc : étincelles et éclats contre une voiture ou un rocher, écorce et feuilles contre un arbre.
  choc(i, v) {
    const f = borner(i.force / 12, .12, 1), h = () => Math.random() - .5, o = i.objet, y = v.y + .55, n = Math.round(10 + f * 34), arbre = o && o.h > 0;
    for (let k = 0; k < n; k++) { const e = 2 + Math.random() * 7 * f; this.emettre(i.x, y + h() * .5, i.z, i.nx * e + h() * 5 * f + v.vx * .3, 1 + Math.random() * 4.5 * f, i.nz * e + h() * 5 * f + v.vz * .3, .05 + Math.random() * .06, 0, .7 + Math.random() * .9, 1, arbre ? (k % 3 ? [.16, .10, .055] : [.42, .30, .17]) : k % 2 ? [.03, .03, .032] : [.35, .36, .38], 9.8); }
    if (!arbre && !(o && o.masse)) for (let k = 0; k < n; k++) this.emettre(i.x, y, i.z, i.nx * 3 + h() * 9 + v.vx * .4, 1 + Math.random() * 4, i.nz * 3 + h() * 9 + v.vz * .4, .035, 0, .25 + Math.random() * .4, 1, [9, 4.6, 1.4], 9.8);
    for (let k = 0; k < 3 + f * 8; k++) this.emettre(i.x + h(), y + h() * .4, i.z + h(), h() * 3 + i.nx * 2, .5 + Math.random(), h() * 3 + i.nz * 2, .5, 2.2, 1.1, .55 * f, arbre ? [.38, .32, .24] : [.60, .56, .50]);
    if (arbre) for (let k = 0; k < 14 + f * 46; k++) { const a = Math.random() * 6.28, R = Math.random() * o.h * .24; this.emettre(o.x + Math.cos(a) * R, o.y + o.h * (.38 + Math.random() * .45), o.z + Math.sin(a) * R, h() * 1.4, -.2, h() * 1.4, .07 + Math.random() * .06, 0, 3.4 + Math.random() * 2, 1, Math.random() < .3 ? [.42, .34, .08] : [.16, .24, .05], 1.1); }
  }
  mettreAJour(dt, hauteur, v, camera) {
    this.pluie.visible = this.impacts.visible = METEO.value > .02; const u = this.uPluie, hi = HIVER.value; this.flocons.visible = hi.r > .02;
    { const b = hi.g, r = 1 + .25 * Math.sin(HORLOGE.value * 1.7); u.air.value.set((2.2 + 8.5 * b) * r, -1.35 - 1.1 * b, (1.2 + 4.2 * b) * r); u.derive.value.addScaledVector(u.air.value, dt); if (v && dt > 0 && hi.r > .5 && camera && (this.rafale = (this.rafale || 0) + dt) > (.20 - .13 * b) / this.dose) { // neige soulevée du sol par le vent
        this.rafale = 0; const a = Math.atan2(camera.position.x - v.x, camera.position.z - v.z) + Math.PI + (Math.random() - .5) * 1.7, d = 9 + Math.random() * 34, X = v.x + Math.sin(a) * d, Z = v.z + Math.cos(a) * d, Y = Terrain.sol(X, Z); this.emettre(X, Y + .5, Z, 4 + 7 * b, .10, 2.2 + 3.5 * b, 3 + Math.random() * 3, 1.0, 2.2, (.07 + .16 * b) * hi.r, [.97, 1.0, 1.05], 0, Y - .3); } } if (camera) u.pixel.value = 2 * Math.tan(camera.fov * Math.PI / 360) / hauteur;
    if (v) { u.vent.value.set(v.vx, 0, v.vz); u.centre.value.set(v.x, v.y, v.z); u.plan.value.set(Math.cos(v.cap) * -Math.sin(v.roulis) - Math.sin(v.cap) * Math.tan(v.tangage), 1, Math.sin(v.cap) * Math.sin(v.roulis) - Math.cos(v.cap) * Math.tan(v.tangage));
      if (dt > 0 && METEO.value > .5 && camera && (this.voile = (this.voile || 0) + dt) > .16 / this.dose) { this.voile = 0; const a = Math.atan2(camera.position.x - v.x, camera.position.z - v.z) + Math.PI + (Math.random() - .5) * 1.5, d = 14 + Math.random() * 30, X = v.x + Math.sin(a) * d, Z = v.z + Math.cos(a) * d, Y = Terrain.sol(X, Z); this.emettre(X, Y + .9, Z, 3.2, .05, 1.9, 5 + Math.random() * 3, .7, 3.4, .13 * METEO.value, [.95, .98, 1], 0, Y - .3); } } // nappes de brume poussées par le vent
    this.points.material.uniforms.hauteur.value = hauteur / 2;
    this.p.forEach((p, i) => {
      if (p.vie > 0) { p.vie -= dt; const f = Math.exp(-dt * (p.poids ? .35 : 1.3)); p.vx *= f; p.vy = p.vy * f + (p.poids ? -p.poids : .15) * dt; if (p.poids && p.y < p.sol && p.vy < 0) { p.y = p.sol; p.vy *= -.28; p.vx *= .55; p.vz *= .55; } p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.taille += p.croit * dt; p.croit *= Math.exp(-dt * .9); if (!p.poids) p.a += (p.g - .5) * dt * .9; }
      const t = p.vie > 0 ? p.vie / p.duree : 0; this.info[i * 4 + 1] = t > 0 ? p.alpha * Math.min(1, (1 - t) * (p.poids ? 12 : 11)) * (p.poids ? Math.min(1, t * 4) : Math.min(1, t * 1.8)) : 0; this.age[i * 2] = 1 - t; this.age[i * 2 + 1] = p.sol; if (t <= 0) return;
      this.pos.set([p.x, p.y, p.z], i * 3); this.info[i * 4] = p.taille; this.info[i * 4 + 2] = p.a; this.info[i * 4 + 3] = p.poids ? -1 : p.g; this.teinte.set(p.c, i * 3);
    });
    const a = this.points.geometry.attributes; a.position.needsUpdate = a.info.needsUpdate = a.teinte.needsUpdate = a.age.needsUpdate = true;
    if (this.neuf || this.sale) for (const [k, n] of [["position", 12], ["force", 4], ["ton", 12]]) { const b = this.rubans.geometry.attributes[k]; b.clearUpdateRanges(); if (!this.sale) for (const i of this.neuf) b.addUpdateRange(i * n, n); b.needsUpdate = true; }
    this.neuf = null; this.sale = false;
  }
  effacer() { this.ta.fill(0); this.traces.clear(); this.sale = true; for (const p of this.p) p.vie = 0; }
}
