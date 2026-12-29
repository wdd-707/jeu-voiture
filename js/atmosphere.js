// Ciel, brume et lumière du soleil. La même formule donne la couleur du ciel et
// celle de la brume : les montagnes lointaines se fondent donc naturellement dans l'horizon.
const SOLEIL = new THREE.Vector3(...REGLAGES.monde.soleil).normalize();

// Météo : 0 = soleil du désert, 1 = pluie sur la forêt. Partagée par tous les matériaux.
// (Dans les matériaux de Three.js, elle voyage dans les champs « near » et « far » du brouillard.)
const METEO = { value: 0 }, HORLOGE = { value: 0 };
// Hiver : r = neige (0 à 1), g = force du vent (bourrasques), b = luminosité du soir. Voyage dans la couleur du brouillard.
const HIVER = { value: new THREE.Color(0, 0, 0) };

const GLSL_CIEL = /* glsl */`
  uniform float fogNear, fogFar; uniform vec3 fogColor; // météo, temps qui passe, hiver
  const vec3 DIR_SOLEIL = vec3(${SOLEIL.toArray().map(v => v.toFixed(5)).join(",")});
  vec3 cielBase(vec3 d, float pluie) {
    float h = max(d.y, 0.0);
    vec3 c = mix(vec3(0.115, 0.235, 0.50), vec3(0.66, 0.67, 0.68), exp(-h * 5.5));
    c = mix(c, vec3(1.0, 0.74, 0.50), exp(-h * 11.0) * 0.45);
    float s = max(dot(d, DIR_SOLEIL), 0.0);
    c += vec3(1.0, 0.62, 0.32) * (0.38 * pow(s, 5.0) + 0.9 * pow(s, 48.0));
    vec3 g = mix(vec3(0.085, 0.100, 0.122), vec3(0.265, 0.300, 0.335), exp(-h * 3.2)) + vec3(0.10, 0.085, 0.06) * pow(s, 3.0);
    c = mix(c, g, pluie);
    vec3 hi = mix(vec3(0.300, 0.345, 0.405), vec3(0.560, 0.605, 0.655), exp(-h * 2.6)) + vec3(0.20, 0.17, 0.13) * pow(s, 4.0); // ciel d'hiver : voile clair, soleil diffus
    return mix(c, hi * (1.0 - 0.14 * fogColor.g), fogColor.r);
  }
  vec3 cielBase(vec3 d) { return cielBase(d, fogNear); }`;

// Brume « volumétrique » : dense près du sol, rare en altitude. On calcule la quantité de brume
// traversée entre la caméra et chaque point. Ce code remplace le brouillard simple de Three.js,
// pour tous les matériaux du jeu. vMonde (position dans le monde) sert aussi aux autres effets.
Object.assign(THREE.ShaderChunk, {
  fog_pars_vertex: `#ifdef USE_FOG
    varying vec3 vMonde;
  #endif`,
  fog_vertex: `#ifdef USE_FOG
    vMonde = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;
  #endif`,
  fog_pars_fragment: `#ifdef USE_FOG
    varying vec3 vMonde;
    ${GLSL_CIEL}
    // Lumière indirecte approchée : ciel au-dessus, sol éclairé en dessous. Bien moins coûteux qu'une vraie image du décor.
    vec3 ambiance(vec3 N) { return mix(mix(mix(vec3(0.095, 0.100, 0.085), vec3(0.235, 0.262, 0.290), N.y * 0.5 + 0.5), mix(vec3(0.24, 0.19, 0.14), vec3(0.43, 0.47, 0.56), N.y * 0.5 + 0.5) + vec3(0.14, 0.09, 0.05) * max(dot(N, DIR_SOLEIL), 0.0), 1.0 - fogNear), mix(vec3(0.36, 0.39, 0.43), vec3(0.50, 0.56, 0.64), N.y * 0.5 + 0.5) + vec3(0.13, 0.11, 0.08) * max(dot(N, DIR_SOLEIL), 0.0), fogColor.r); }
    vec3 brumer(vec3 c, vec3 p) {
      vec3 v = p - cameraPosition; float l = length(v); vec3 d = v / l;
      const float K = 0.016;
      float t = v.y * K;
      float moyenne = abs(t) > 0.001 ? (1.0 - exp(-t)) / t : 1.0;
      float densite = mix(0.00085, 0.0030, fogNear) * exp(-max(cameraPosition.y, -20.0) * K) * moyenne + mix(0.00009, 0.00062, fogNear) + fogColor.r * (0.00085 + 0.0030 * fogColor.g);
      vec3 b = cielBase(normalize(vec3(d.x, max(d.y, 0.0) * 0.6 + 0.02, d.z)));
      return mix(c, b, 1.0 - exp(-l * densite));
    }
  #endif`,
  fog_fragment: `#ifdef USE_FOG
    gl_FragColor.rgb = brumer(gl_FragColor.rgb, vMonde);
  #endif`
});

// Ombre éteinte (ciel couvert) : on ne lit même pas l'image d'ombre.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/(float getShadow\(\s*sampler2D(?:Shadow)? shadowMap[^{]*\{)/g, "$1\n if (shadowIntensity < 0.01) return 1.0;\n");
// Les pièces de la voiture écrivent 0 dans le canal alpha : le flou de vitesse sait ainsi où elle est.
THREE.ShaderChunk.dithering_fragment += "\n#ifdef MASQUE_AUTO\n gl_FragColor.a = 0.0;\n#endif\n";

const Atmosphere = (() => {
  const SOMMETS_PLEIN = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  // Le ciel nuageux est peint une seule fois dans une image, puis réutilisé.
  function peindre(rendu, pluie, hiver = 0) {
    const image = new THREE.WebGLRenderTarget(3072, 768, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
    Outils.dessiner(rendu, image, new THREE.ShaderMaterial({
      vertexShader: SOMMETS_PLEIN, uniforms: { fogNear: { value: pluie }, fogFar: { value: 0 }, fogColor: { value: new THREE.Color(hiver, 0, 0) } },
      fragmentShader: `varying vec2 vUv; ${GLSL_CIEL}
        float h(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float fbm(vec3 p){ float s=0.0,a=0.5; for(int i=0;i<7;i++){ s+=a*n(p); p=p*2.07+3.1; a*=0.5; } return s; }
        void main(){
          float az = (vUv.x - 0.5) * 6.2831853, el = vUv.y * vUv.y * 1.5708;
          vec3 d = vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el));
          vec3 c = cielBase(d);
          vec2 q = d.xz / (d.y + 0.12);
          vec3 p = vec3(q.x * 0.9, 0.0, q.y * 0.9) + 40.0;
          float deforme = fbm(p * 0.7 + 9.0);
          float nu = smoothstep(0.50, 0.80, fbm(p + deforme * 1.3));
          float versSoleil = smoothstep(0.42, 0.85, fbm(p + deforme * 1.3 + vec3(DIR_SOLEIL.x, 0.0, DIR_SOLEIL.z) * 0.16));
          float voile = smoothstep(0.45, 0.9, fbm(vec3(q.x * 0.35, 5.0, q.y * 1.3) + 70.0)) * 0.35;
          float s = max(dot(d, DIR_SOLEIL), 0.0);
          vec3 clair = vec3(1.25, 1.10, 0.94) + vec3(1.6, 0.95, 0.5) * pow(s, 10.0);
          vec3 nuage = mix(clair, vec3(0.42, 0.45, 0.54), versSoleil * 0.85);
          float bord = smoothstep(0.015, 0.16, d.y);
          c = mix(c, clair, voile * bord);
          c = mix(c, nuage, nu * bord * 0.92);
          if (fogNear > 0.5) { // plafond de nuages bas : masses sombres et trouées plus claires
            float m = fbm(p * 0.55 + deforme * 1.8), fi = fbm(p * 1.9 + deforme * 2.4); c = cielBase(d);
            c *= mix(0.42, 1.55, smoothstep(0.26, 0.74, m * 0.72 + fi * 0.28)) * mix(1.0, 0.92, bord); c = mix(c, vec3(0.42, 0.45, 0.47), smoothstep(0.60, 0.82, m) * 0.55 * bord); c = mix(cielBase(d), c, smoothstep(0.0, 0.10, d.y)); }
          if (fogColor.r > 0.5) { // hiver : couches étirées par le vent, trouée pâle vers le soleil
            float m = fbm(vec3(q.x * 0.55 + deforme, 2.0, q.y * 1.4)), fi = fbm(p * 1.7 + deforme * 2.0); c = cielBase(d);
            c *= mix(0.72, 1.28, smoothstep(0.28, 0.72, m * 0.75 + fi * 0.25)); c = mix(c, vec3(0.80, 0.80, 0.79) + vec3(0.5, 0.42, 0.3) * pow(s, 14.0), smoothstep(0.52, 0.80, m) * 0.55 * bord); c = mix(cielBase(d), c, smoothstep(0.0, 0.14, d.y)); }
          gl_FragColor = vec4(c, 1.0);
        }`
    }));
    return image.texture;
  }

  function creer(rendu, scene, ombreHiver) {
    const uniforms = { ciel: { value: peindre(rendu, 0) }, orage: { value: peindre(rendu, 1) }, hiver: { value: peindre(rendu, 0, 1) }, disque: { value: 0 }, fogNear: METEO, fogFar: HORLOGE, fogColor: HIVER };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms,
      vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0); p.z = p.w * 0.999999; gl_Position = p; }`,
      fragmentShader: `varying vec3 vD; uniform sampler2D ciel, orage, hiver; uniform float disque; ${GLSL_CIEL}
        void main(){
          vec3 d = normalize(vD);
          float el = asin(clamp(d.y, 0.0, 1.0)) / 1.5708;
          vec2 uc = vec2(atan(d.x, d.z) / 6.2831853 + 0.5, sqrt(el) * 0.998 + 0.001); vec3 c = mix(textureLod(ciel, uc, 0.0).rgb, textureLod(orage, uc + vec2(fogFar * 0.0006, 0.0), 0.0).rgb, fogNear); if (fogColor.r > 0.003) c = mix(c, textureLod(hiver, uc + vec2(fogFar * 0.0009, 0.0), 0.0).rgb * (1.0 - 0.14 * fogColor.g), fogColor.r);
          c = mix(mix(vec3(0.20, 0.17, 0.12), vec3(0.42, 0.46, 0.51), fogColor.r), c, smoothstep(-0.06, -0.005, d.y));
          float s = dot(d, DIR_SOLEIL);
          c += disque * (1.0 - fogNear) * (1.0 - fogColor.r) * vec3(1.0, 0.8, 0.55) * 26.0 * smoothstep(0.99985, 0.99994, s);
          gl_FragColor = vec4(c, 1.0);
        }`
    }));
    dome.frustumCulled = false; dome.renderOrder = 50; // peint en dernier, seulement là où rien ne cache le ciel
     dome.layers.enable(1);
    scene.add(dome);
    scene.fog = new THREE.Fog(0xffffff, 0, 0);

    const soleil = new THREE.DirectionalLight(0xffd9ac, 9.5);
    soleil.castShadow = true; soleil.layers.enable(1);
    const R = 62, o = soleil.shadow.camera;
    o.left = o.bottom = -R; o.right = o.top = R; o.near = 1; o.far = 420;
    soleil.shadow.bias = -0.0005; soleil.shadow.normalBias = 0.05; soleil.shadow.radius = 2.2;
    scene.add(soleil, soleil.target);

    // L'ombre suit la voiture, par sauts d'un pixel d'ombre pour ne pas trembler.
    const base = new THREE.Matrix4().lookAt(SOLEIL, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), inverse = base.clone().invert(), c = new THREE.Vector3();
    function suivre(x, y, z) {
      const t = 2 * R / soleil.shadow.mapSize.x;
      c.set(x, y, z).applyMatrix4(inverse); c.x = Math.round(c.x / t) * t; c.y = Math.round(c.y / t) * t; c.applyMatrix4(base);
      soleil.target.position.copy(c); soleil.position.copy(c).addScaledVector(SOLEIL, 220);
      soleil.target.updateMatrixWorld();
    }
    // Lumière du décor (reflets et lumière indirecte), photographiée depuis le bord de la route.
    // Une photo par région : la carrosserie reflète la forêt en forêt, le désert dans le désert.
    const photos = [];
    function photographier(position, m = 0, h = 0) {
      uniforms.disque.value = 0; scene.environment = null; appliquer(m, h); const pmrem = new THREE.PMREMGenerator(rendu);
      photos.push(pmrem.fromScene(scene, 0, 0.5, 6000, { position, size: 256 }).texture); scene.environment = photos[0];
      pmrem.dispose(); uniforms.disque.value = 1;
    }
    // Le temps change selon l'endroit : soleil dans le désert, pluie et brume en forêt.
    const chaud = new THREE.Color(0xffd9ac), froid = new THREE.Color(0xb9c8d6), forcee = { v: null };
    const pale = new THREE.Color(0xf1ead9);
    function appliquer(m, h = 0) { METEO.value = scene.fog.near = m; HIVER.value.r = scene.fog.color.r = h; soleil.intensity = melange(melange(9.5, 1.25, m), 3.1, h); soleil.color.copy(chaud).lerp(froid, m).lerp(pale, h); // sous un ciel couvert il n'y a pas d'ombre nette : on ne la calcule plus
      soleil.shadow.intensity = (1 - lisse(.55, .95, m)) * (ombreHiver ? 1 - .35 * h : 1 - lisse(.45, .9, h)); soleil.shadow.autoUpdate = m < .95 && soleil.shadow.intensity > .01; }
    function regler(climat, dt, temps, immediat) { // climat : { pluie, neige }, voir Terrain.climat
      const but = forcee.v ?? climat.pluie, bh = forcee.h ?? climat.neige, k = immediat ? 1 : 1 - Math.exp(-dt * .55), vers = (a, b) => Math.abs(b - a) < .002 ? b : a + (b - a) * k; appliquer(vers(METEO.value, but), vers(HIVER.value.r, bh));
      // Le vent forcit et retombe : de temps en temps, une vraie tempête de neige.
      const v = Math.sin(temps * .071 + 1.2) * .5 + Math.sin(temps * .173) * .32 + Math.sin(temps * .41 + 2) * .18; HIVER.value.g = scene.fog.color.g = forcee.vent ?? HIVER.value.r * lisse(-.15, .75, v); HORLOGE.value = scene.fog.far = temps % 1000;
      if (photos.length > 1) scene.environment = photos[HIVER.value.r > .5 && photos[2] ? 2 : METEO.value > .5 ? 1 : 0]; scene.environmentIntensity = HIVER.value.r > .5 ? 1.05 : METEO.value > .5 ? 1.15 : melange(1, .45, Math.max(METEO.value, HIVER.value.r) * 2);
    }
    return { soleil, suivre, photographier, regler, appliquer, forcee };
  }
  return { creer };
})();
