// Image finale : scène en haute dynamique, puis occlusion ambiante, flou de vitesse,
// halo lumineux, tons « cinéma » ACES. Le reflet de la route est une seconde vue de la scène.
class Rendu {
  constructor(canvas, q) {
    this.q = q; this.echelle = 1; this.plafond = 1;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false, depth: false });
    r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.echelle = .8; this.flou = true;
    this.reflet = { actif: q.reflet > 0, uniformes: { imageReflet: { value: null }, matReflet: { value: new THREE.Matrix4() }, centreReflet: { value: new THREE.Vector3() } } };
    this.camReflet = new THREE.PerspectiveCamera(); this.camReflet.layers.set(1);
    this.avant = new THREE.Matrix4(); this.VP = new THREE.Matrix4(); this.exposition = 0.80;
    this.creerPasses(); this.redimensionner(); addEventListener("resize", () => this.redimensionner());
  }

  creerPasses() {
    const V = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
    const M = (uniforms, f, defines = {}) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), vertexShader: V, fragmentShader: "varying vec2 vUv;\n" + f, defines, blending: THREE.NoBlending, depthTest: false, depthWrite: false });
    const v2 = () => new THREE.Vector2();
    // Halo : on garde ce qui est très lumineux, on réduit l'image plusieurs fois, puis on la ré-étale.
    this.mReduire = M({ t: null, px: v2(), premier: 0 }, `uniform sampler2D t; uniform vec2 px; uniform float premier;
      vec3 l(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, 40.0); if (premier > 0.5) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(1.3, 3.2, m); c /= 1.0 + m * 0.03; } return c; }
      void main(){ gl_FragColor = vec4(l(vec2(0)) * 0.25 + (l(vec2(-1,-1)) + l(vec2(1,-1)) + l(vec2(-1,1)) + l(vec2(1,1))) * 0.125 + (l(vec2(-2,0)) + l(vec2(2,0)) + l(vec2(0,-2)) + l(vec2(0,2))) * 0.0625, 1.0); }`);
    this.mEtaler = M({ t: null, px: v2() }, `uniform sampler2D t; uniform vec2 px; vec3 l(float x, float y){ return texture2D(t, vUv + vec2(x, y) * px).rgb; }
      void main(){ gl_FragColor = vec4((l(0.,0.) * 4.0 + (l(-1.,0.) + l(1.,0.) + l(0.,-1.) + l(0.,1.)) * 2.0 + l(-1.,-1.) + l(1.,-1.) + l(-1.,1.) + l(1.,1.)) / 16.0 * 0.92, 1.0); }`);
    this.mEtaler.blending = THREE.AdditiveBlending; this.mEtaler.transparent = true;
    // Occlusion ambiante : les coins et les dessous reçoivent moins de lumière.
    this.mAO = M({ prof: null, invP: new THREE.Matrix4(), P: new THREE.Matrix4(), taille: v2() }, `uniform sampler2D prof; uniform mat4 invP, P; uniform vec2 taille;
      vec3 pos(vec2 u){ u = (floor(u * taille) + 0.5) / taille; vec4 p = invP * vec4(vec3(u, texture2D(prof, u).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
      void main(){ vec3 p = pos(vUv); if (p.z < -110.0) { gl_FragColor = vec4(1.0); return; }
        vec2 e = 1.0 / taille; vec3 a = pos(vUv + vec2(e.x, 0.0)) - p, b = p - pos(vUv - vec2(e.x, 0.0)), c = pos(vUv + vec2(0.0, e.y)) - p, d = p - pos(vUv - vec2(0.0, e.y));
        vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
        float br = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) * 6.2831853, o = 0.0; float R = 0.75;
        float ry = R * P[1][1] / -p.z * 0.5; ry = min(ry, 0.16);
        for (int i = 0; i < 11; i++) { float k = (float(i) + 0.6) / 11.0, an = br + float(i) * 2.4; vec2 u = vUv + vec2(cos(an) * taille.y / taille.x, sin(an)) * ry * k; vec3 q = pos(u) - p; float l = dot(q, q); o += max(dot(q, n) - 0.02 - 0.004 * -p.z, 0.0) / (l + 0.06) * max(0.0, 1.0 - l / (R * R * 2.0)); }
        gl_FragColor = vec4(vec3(clamp(1.0 - o * 0.32, 0.0, 1.0)), 1.0); }`);
    this.mFinal = M({ scene: null, halo: null, prof: null, ao: null, px: v2(), invVP: new THREE.Matrix4(), avant: new THREE.Matrix4(), force: 0, expo: 0.8, temps: 0, meteo: 0, hiver: 0, objectif: 0, aspect: 1.8 }, `
      uniform sampler2D scene, halo, prof, ao; uniform mat4 invVP, avant; uniform float force, expo, temps, meteo, hiver, objectif, aspect; uniform vec2 px;
      vec3 aces(vec3 c){ // courbe de film ACES : garde des détails dans les zones très claires et très sombres
        const mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        c = A * c; c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081); return clamp(B * c, 0.0, 1.0); }
      vec3 monde(vec2 u, float d){ vec4 p = invVP * vec4(vec3(u, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
      // Quelques gouttes sur l'objectif : chacune agit comme une petite loupe, glisse, puis disparaît.
      vec3 gouttes(vec2 uv){ vec2 g = uv * vec2(aspect, 1.0) * 7.0, i = floor(g), f = fract(g); float h = fract(sin(dot(i, vec2(12.99, 78.23))) * 43758.5), t = temps * (0.10 + h * 0.08) + h * 13.0, n = floor(t), p = fract(t), h2 = fract(sin(dot(i + n * 3.7, vec2(39.3, 11.1))) * 43758.5), h3 = fract(h2 * 91.7);
        if (h2 > 0.20 * objectif) return vec3(0.0); vec2 c = vec2(0.3 + 0.4 * h3, 0.62 - p * p * 0.30 + 0.1 * h), d = (f - c) * vec2(1.0, 0.86); float r = (0.07 + 0.11 * h3) * smoothstep(0.0, 0.04, p) * (1.0 - smoothstep(0.75, 1.0, p)), l = length(d); if (l > r) return vec3(0.0); float m = smoothstep(r, r * 0.75, l); return vec3(-d / max(r, 0.01) * 0.045 * m, m * (0.10 + 0.25 * pow(l / r, 4.0))); }
      void main(){
        vec3 c; vec3 go = objectif > 0.01 ? gouttes(vUv) : vec3(0.0);
        if (go.z > 0.0) { c = texture2D(scene, vUv + go.xy).rgb * (1.0 + go.z * 0.6); } else {
        #if FLOU > 0
          vec4 ici = texture2D(scene, vUv); c = ici.rgb;
          if (force > 0.0 && ici.a > 0.5) { // à l'arrêt, ou sur la voiture elle-même : rien à calculer
            vec3 p = monde(vUv, texture2D(prof, vUv).r); vec4 a = avant * vec4(p, 1.0); vec2 v = (vUv - (a.xy / a.w * 0.5 + 0.5)) * force; float l = length(v); v *= min(1.0, 0.055 / max(l, 1e-5));
            if (l > 0.0012) { float s = 1.0, g = (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) - 0.5) * 0.6;
              for (int i = 0; i < FLOU; i++) { vec4 q = texture2D(scene, vUv + v * ((float(i) + 0.5 + g) / float(FLOU) - 0.5)); float w = step(0.5, q.a); c += min(q.rgb, 30.0) * w; s += w; } c /= s; } }
        #else
          c = texture2D(scene, vUv).rgb;
        #endif
        }
        #ifdef AO
          float o = 0.0; for (int y = 0; y < 3; y++) for (int x = 0; x < 3; x++) o += texture2D(ao, vUv + (vec2(x, y) - 1.0) * px * 2.0).r; c *= mix(1.0, o / 9.0, 0.85);
        #endif
        c += texture2D(halo, vUv).rgb * 0.13;
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.55;
        c = aces(c * expo * mix(mix(1.55, 2.75, meteo), 1.72, hiver));
        c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, mix(1.12, 0.98, meteo)); // couleurs chaudes au soleil, retenues sous la pluie
        c = mix(c, c * c * (3.0 - 2.0 * c), mix(0.16, 0.34, meteo)); c = mix(c, c * vec3(0.93, 1.0, 1.05), meteo * 0.8); // contraste, puis teinte froide
        c = mix(c, mix(c, c * c * (3.0 - 2.0 * c), 0.22) * vec3(0.95, 1.0, 1.045), hiver); // hiver : bleuté, plus contrasté
       
        c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c += (fract(sin(dot(gl_FragCoord.xy + fract(temps) * 61.0, vec2(12.9898, 78.233))) * 43758.5) - 0.5) * 0.004;
        gl_FragColor = vec4(c, dot(c, vec3(0.299, 0.587, 0.114))); }`, { FLOU: this.q.flou, ...(this.q.ao && { AO: 1 }) });
    // Dernière étape : lisser les bords en escalier (FXAA), agrandir à la taille de l'écran, puis redonner du piqué.
    this.mNet = M({ t: null, px: v2(), pique: 0.5 }, `uniform sampler2D t; uniform vec2 px; uniform float pique;
      vec4 T(vec2 u){ return texture2D(t, u); }
      void main(){
        vec4 m = T(vUv), a = T(vUv + vec2(-1, -1) * px), b = T(vUv + vec2(1, -1) * px), c = T(vUv + vec2(-1, 1) * px), d = T(vUv + vec2(1, 1) * px);
        float mi = min(m.a, min(min(a.a, b.a), min(c.a, d.a))), ma = max(m.a, max(max(a.a, b.a), max(c.a, d.a))); vec3 col = m.rgb;
        if (ma - mi > max(0.035, ma * 0.11)) {
          vec2 dir = vec2(-((a.a + b.a) - (c.a + d.a)), (a.a + c.a) - (b.a + d.a)); float re = max((a.a + b.a + c.a + d.a) * 0.03125, 0.0078);
          dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + re), -8.0, 8.0) * px;
          vec4 A = 0.5 * (T(vUv - dir / 6.0) + T(vUv + dir / 6.0)), B = A * 0.5 + 0.25 * (T(vUv - dir * 0.5) + T(vUv + dir * 0.5)); col = B.a < mi || B.a > ma ? A.rgb : B.rgb;
        }
        vec3 bas = min(col, min(min(a.rgb, b.rgb), min(c.rgb, d.rgb))), haut = max(col, max(max(a.rgb, b.rgb), max(c.rgb, d.rgb)));
        vec3 f = sqrt(clamp(min(bas, 1.0 - haut) / max(haut, 1e-3), 0.0, 1.0)) * -mix(0.08, 0.17, pique);
        gl_FragColor = vec4(clamp((col + (a.rgb + b.rgb + c.rgb + d.rgb) * f) / (1.0 + 4.0 * f), 0.0, 1.0), 1.0); }`);
  }

  redimensionner() {
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.q.densite)); // relu à chaque fois : la densité change avec le zoom ou l'écran
    this.r.setSize(innerWidth, innerHeight, false); const t = this.r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(64, Math.round(t.x * this.echelle)), h = Math.max(64, Math.round(t.y * this.echelle));
    for (const c of [this.cible, this.cNet, this.cAO, this.cReflet, ...(this.halo || [])]) c && c.dispose();
    const HF = { type: THREE.HalfFloatType, depthBuffer: false };
    this.cible = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.q.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    this.cNet = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
    this.halo = []; for (let i = 0, a = w >> 2, b = h >> 2; i < this.q.halo - 1 && Math.min(a, b) > 6; i++, a >>= 1, b >>= 1) this.halo.push(new THREE.WebGLRenderTarget(a, b, HF));
    if (this.q.ao) this.cAO = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false });
    if (this.q.reflet) { this.cReflet = new THREE.WebGLRenderTarget(Math.round(w * this.q.reflet), Math.round(h * this.q.reflet), { type: THREE.HalfFloatType }); this.reflet.uniformes.imageReflet.value = this.cReflet.texture; }
    this.largeur = w; this.hauteur = h;
  }

  // Tous les effets sont compilés pendant le chargement, en parallèle : sinon le jeu se fige en entrant dans une nouvelle région.
  async preparer(scene, camera) {
    const r = this.r, avant = r.getRenderTarget(); r.setRenderTarget(this.cible); const l = [r.compileAsync(scene, camera)]; if (this.cReflet) { r.setRenderTarget(this.cReflet); l.push(r.compileAsync(scene, this.camReflet)); } r.setRenderTarget(avant);
    await Promise.race([Promise.all(l), new Promise(f => setTimeout(f, 45000))]);
  }
  // Une image où tout est visible : elle prépare aussi les ombres et envoie les modèles à la carte graphique.
  chauffer(scene, camera) {
    const l = []; scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine) { l.push([o, o.visible, o.count, o.frustumCulled]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count = Math.max(1, Math.min(o.count, 1)); } });
    const r = this.r, c = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }), a = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = true; r.setRenderTarget(c); r.render(scene, camera); r.shadowMap.autoUpdate = false; r.render(scene, this.camReflet); r.shadowMap.autoUpdate = a; r.setRenderTarget(null); c.dispose();
    for (const [o, v, n, f] of l) { o.visible = v; o.frustumCulled = f; if (o.isInstancedMesh) o.count = n; }
  }

  // Le miroir : une caméra symétrique sous le plan de la route.
  dessinerReflet(scene, camera, v) {
    const c = this.camReflet, n = new THREE.Vector3(Math.sin(v.roulis) * -1, 1, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), v.cap), f = new THREE.Vector3(Math.sin(v.cap), 0, Math.cos(v.cap));
    n.addScaledVector(f, -Math.tan(v.tangage)).normalize(); const o = new THREE.Vector3(v.x, v.y + 0.01, v.z);
    const pos = camera.getWorldPosition(new THREE.Vector3()), vue = pos.clone().sub(o); if (vue.dot(n) < 0.1) return;
    const miroir = p => p.clone().addScaledVector(n, -2 * p.dot(n)), dir = camera.getWorldDirection(new THREE.Vector3());
    c.position.copy(o).add(miroir(vue)); c.up.copy(miroir(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion)).negate()); c.up.negate(); c.lookAt(c.position.clone().add(miroir(dir))); c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix);
    const T = this.reflet.uniformes.matReflet.value; T.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // On coupe ce qui est sous la route.
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, o).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), m = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(cp.x) + m[8]) / m[0], (Math.sign(cp.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); cp.multiplyScalar(2 / cp.dot(q)); m[2] = cp.x; m[6] = cp.y; m[10] = cp.z + 1; m[14] = cp.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.reflet.uniformes.centreReflet.value.copy(o); this.r.shadowMap.autoUpdate = false; Vegetation.pourReflet(true); this.r.setRenderTarget(this.cReflet); this.r.clear(); this.r.render(scene, c); Vegetation.pourReflet(false); this.r.shadowMap.autoUpdate = true;
  }

  image(scene, camera, v, matAuto, dt, temps) {
    const r = this.r, D = (c, m) => Outils.dessiner(r, c, m); r.info.reset(); camera.updateMatrixWorld();
    // Dans le désert la route est sèche : pas de reflet à calculer.
    const sec = v && Math.min(Terrain.desert(v.x, v.z), Terrain.desert(v.x + Math.sin(v.cap) * 110, v.z + Math.cos(v.cap) * 110)) > .97; this.nImage = (this.nImage || 0) + 1;
    if (this.q.reflet && v && !sec && (this.coupe || this.nImage % this.niveau.reflet === 0)) this.dessinerReflet(scene, camera, v);
    r.setRenderTarget(this.cible); r.clear(); r.render(scene, camera);
    let src = this.cible; this.halo.forEach((h, i) => { const u = this.mReduire.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.premier.value = i ? 0 : 1; D(h, this.mReduire); src = h; });
    r.autoClear = false; for (let i = this.halo.length - 1; i > 0; i--) { const u = this.mEtaler.uniforms; u.t.value = this.halo[i].texture; u.px.value.set(1 / this.halo[i].width, 1 / this.halo[i].height); D(this.halo[i - 1], this.mEtaler); } r.autoClear = true;
    if (this.q.ao) { const u = this.mAO.uniforms; u.prof.value = this.cible.depthTexture; u.P.value.copy(camera.projectionMatrix); u.invP.value.copy(camera.projectionMatrixInverse); u.taille.value.set(this.largeur, this.hauteur); D(this.cAO, this.mAO); }
    this.VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const u = this.mFinal.uniforms;
    u.scene.value = this.cible.texture; u.halo.value = this.halo[0].texture; u.prof.value = this.cible.depthTexture; u.ao.value = this.cAO && this.cAO.texture; u.px.value.set(1 / this.largeur, 1 / this.hauteur);
    u.invVP.value.copy(this.VP).invert(); u.avant.value.copy(this.coupe ? this.VP : this.avant); this.coupe = false;     u.force.value = dt > 0 && this.flou && v && Math.hypot(v.vx, v.vz) > 3 ? 0.42 * Math.min(1.6, (1 / 60) / dt) : 0; u.expo.value = this.exposition; u.meteo.value = METEO.value; u.hiver.value = HIVER.value.r; u.objectif.value = METEO.value * (this.vueInterieure ? .7 : 0); u.aspect.value = this.largeur / this.hauteur; u.temps.value = temps % 1000; D(this.cNet, this.mFinal); this.avant.copy(this.VP);
    const n = this.mNet.uniforms; n.t.value = this.cNet.texture; n.px.value.set(1 / this.largeur, 1 / this.hauteur); n.pique.value = this.echelle < .95 ? .45 : .2; D(null, this.mNet);
  }

  // Le jeu s'adapte à l'appareil : d'abord la résolution, puis les distances d'affichage. Il remonte quand il y a de la marge.
  get niveau() { return REGLAGES.allegement[this.rang || 0]; }
  // Menu et garage : la voiture est montrée à la netteté maximale, puis on revient au réglage de conduite.
  vitrine(o) { let e; if (o && this.base === undefined && !this.vitrineOff) { this.base = this.echelle; e = 1; } else if (!o && this.base !== undefined) { e = this.base; this.base = undefined; } if (e && Math.abs(e - this.echelle) > .01) { this.echelle = e; this.redimensionner(); } }
  sansVitrine() { this.vitrine(false); this.vitrineOff = true; }
  regler(nettete) { this.base = undefined; this.mini = REGLAGES.nettete[nettete] || .55; this.stable = 0; this.attente = 4; this.echelle = Math.max(this.mini, .85); this.rang = this.rang ?? this.q.rang ?? 0; this.redimensionner(); }
  surveiller(part) { // part : images obtenues / images demandées
    const { mini, confort } = REGLAGES.images, max = REGLAGES.allegement.length - 1; let e = this.echelle, r = this.rang;
    if (part < mini) { this.stable = 0; this.attente = Math.min(60, this.attente * 2); const fort = part < mini * .7;
      if (e > .72 && e > this.mini) e -= fort ? .15 : .08; else if (r < max) r += 1; else e -= .08; if (fort && r < max) r += 1; }
    else if (part > confort && ++this.stable >= this.attente) { this.stable = 0; if (e < .72) e += .06; else if (r > (this.q.rang || 0)) r -= 1; else e += .06; }
    e = borner(e, this.mini, 1); this.rang = r; if (Math.abs(e - this.echelle) > .01) { this.echelle = e; this.redimensionner(); }
  }
}
