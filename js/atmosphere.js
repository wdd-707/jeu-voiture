// Ciel, brume et lumière du soleil. La même formule donne la couleur du ciel et
// celle de la brume : les montagnes lointaines se fondent donc naturellement dans l'horizon.
const SOLEIL = new THREE.Vector3(...REGLAGES.monde.soleil).normalize();

const GLSL_CIEL = /* glsl */`
  const vec3 DIR_SOLEIL = vec3(${SOLEIL.toArray().map(v => v.toFixed(5)).join(",")});
  vec3 cielBase(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 c = mix(vec3(0.115, 0.235, 0.50), vec3(0.66, 0.67, 0.68), exp(-h * 5.5));
    c = mix(c, vec3(1.0, 0.74, 0.50), exp(-h * 11.0) * 0.45);
    float s = max(dot(d, DIR_SOLEIL), 0.0);
    return c + vec3(1.0, 0.62, 0.32) * (0.38 * pow(s, 5.0) + 0.9 * pow(s, 48.0));
  }`;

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
    vec3 ambiance(vec3 N) { return mix(vec3(0.24, 0.19, 0.14), vec3(0.43, 0.47, 0.56), N.y * 0.5 + 0.5) + vec3(0.14, 0.09, 0.05) * max(dot(N, DIR_SOLEIL), 0.0); }
    vec3 brumer(vec3 c, vec3 p) {
      vec3 v = p - cameraPosition; float l = length(v); vec3 d = v / l;
      const float K = 0.016;
      float t = v.y * K;
      float moyenne = abs(t) > 0.001 ? (1.0 - exp(-t)) / t : 1.0;
      float densite = 0.00085 * exp(-max(cameraPosition.y, -20.0) * K) * moyenne + 0.00009;
      vec3 b = cielBase(normalize(vec3(d.x, max(d.y, 0.0) * 0.6 + 0.02, d.z)));
      return mix(c, b, 1.0 - exp(-l * densite));
    }
  #endif`,
  fog_fragment: `#ifdef USE_FOG
    gl_FragColor.rgb = brumer(gl_FragColor.rgb, vMonde);
  #endif`
});

const Atmosphere = (() => {
  const SOMMETS_PLEIN = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  // Le ciel nuageux est peint une seule fois dans une image, puis réutilisé.
  function peindre(rendu) {
    const image = new THREE.WebGLRenderTarget(3072, 768, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
    Outils.dessiner(rendu, image, new THREE.ShaderMaterial({
      vertexShader: SOMMETS_PLEIN,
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
          gl_FragColor = vec4(c, 1.0);
        }`
    }));
    return image.texture;
  }

  function creer(rendu, scene) {
    const uniforms = { ciel: { value: peindre(rendu) }, disque: { value: 0 } };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms,
      vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0); gl_Position = p; }`,
      fragmentShader: `varying vec3 vD; uniform sampler2D ciel; uniform float disque; ${GLSL_CIEL}
        void main(){
          vec3 d = normalize(vD);
          float el = asin(clamp(d.y, 0.0, 1.0)) / 1.5708;
          vec3 c = textureLod(ciel, vec2(atan(d.x, d.z) / 6.2831853 + 0.5, sqrt(el) * 0.998 + 0.001), 0.0).rgb;
          c = mix(vec3(0.20, 0.17, 0.12), c, smoothstep(-0.06, -0.005, d.y));
          float s = dot(d, DIR_SOLEIL);
          c += disque * vec3(1.0, 0.8, 0.55) * 26.0 * smoothstep(0.99985, 0.99994, s);
          gl_FragColor = vec4(c, 1.0);
        }`
    }));
    dome.frustumCulled = false; dome.renderOrder = -10; dome.layers.enable(1);
    scene.add(dome);
    scene.fog = new THREE.Fog(0xffffff, 1, 2);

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
    function photographier(position) {
      const pmrem = new THREE.PMREMGenerator(rendu);
      scene.environment = pmrem.fromScene(scene, 0, 0.5, 6000, { position, size: 256 }).texture;
      pmrem.dispose();
      uniforms.disque.value = 1;
    }
    return { soleil, suivre, photographier };
  }
  return { creer };
})();
