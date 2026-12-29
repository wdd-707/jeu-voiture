// Les matières (asphalte, herbe, sable, roche...) sont fabriquées par la carte graphique
// au démarrage, avec du bruit procédural : aucune photo à télécharger.
// Chaque matière donne deux images : couleur + hauteur, puis relief (normales) + rugosité + creux.
const Outils = (() => {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const carre = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  carre.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(carre);
  function dessiner(rendu, cible, materiau, couche = 0) {
    carre.material = materiau; materiau.depthTest = false; materiau.depthWrite = false;
    rendu.setRenderTarget(cible, couche); rendu.render(scene, camera); rendu.setRenderTarget(null);
  }
  return { dessiner };
})();

const Textures = (() => {
  const BRUIT = /* glsl */`
    varying vec2 vUv;
    float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
    float n(vec2 p, float P){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0);
      return mix(mix(h1(mod(i,P)),h1(mod(i+vec2(1,0),P)),f.x),mix(h1(mod(i+vec2(0,1),P)),h1(mod(i+vec2(1,1),P)),f.x),f.y); }
    float fbm(vec2 u, float P, int o){ float s=0.0,a=0.5; vec2 p=u*P; for(int i=0;i<8;i++){ if(i>=o)break; s+=a*n(p,P); p*=2.0; P*=2.0; a*=0.5; } return s; }
    // Cellules : distance au centre le plus proche, écart avec le second, hasard de la cellule.
    vec3 cel(vec2 u, float P){ vec2 p=u*P,i=floor(p),f=fract(p); float a=9.0,b=9.0,id=0.0;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,P),o=h2(c+7.0); float d=length(g+o-f); if(d<a){b=a;a=d;id=h1(c+3.7);}else if(d<b)b=d; }
      return vec3(a,b-a,id); }`;
  // Chaque fonction remplit c (couleur) et h (hauteur, 0 à 1).
  const RECETTES = {
    asphalte: { relief: 2.2, rugosite: "0.93 - h * 0.16", code: `
      vec3 g = cel(u, 150.0), g2 = cel(u + 0.37, 71.0);
      float tache = fbm(u, 6.0, 5);
      float pierre = smoothstep(0.55, 0.15, g.x), grosse = smoothstep(0.42, 0.18, g2.x) * step(0.55, g2.z);
      h = pierre * (0.35 + 0.5 * g.z) + grosse * 0.35 + fbm(u, 128.0, 3) * 0.25;
      c = vec3(0.040, 0.041, 0.043) * (0.65 + tache * 0.9) * (0.62 + 0.75 * h);
      c = mix(c, vec3(0.115, 0.11, 0.10), grosse * 0.5 * g2.z);
      vec2 w = u + (vec2(fbm(u, 16.0, 4), fbm(u + 0.5, 16.0, 4)) - 0.5) * 0.09;
      float f = 1.0 - smoothstep(0.0, 0.014, cel(w, 4.0).y);
      f *= smoothstep(0.50, 0.62, fbm(u + 0.21, 4.0, 3));
      h -= f * 0.7; c *= 1.0 - 0.75 * f;` },
    herbe: { relief: 3.0, rugosite: "0.95 - h * 0.1", code: `
      float a = fbm(u, 7.0, 5);
      float brin = fbm(u * vec2(1.0, 1.0) + vec2(a * 0.05), 90.0, 3), brin2 = 1.0 - abs(n(u * 160.0 + a * 4.0, 160.0) * 2.0 - 1.0);
      h = brin * 0.6 + brin2 * 0.4;
      c = mix(vec3(0.050, 0.068, 0.018), vec3(0.135, 0.155, 0.045), h);
      c = mix(c, vec3(0.21, 0.175, 0.075), smoothstep(0.45, 0.75, a) * 0.6);
      c *= 0.7 + 0.5 * brin2;` },
    foret: { relief: 3.2, rugosite: "0.96 - h * 0.12", code: `
      float a = fbm(u, 6.0, 6); vec3 l = cel(u + a * 0.02, 46.0), l2 = cel(u + 0.4 + a * 0.02, 83.0);
      float feuille = smoothstep(0.5, 0.2, l.x) * step(0.45, l.z), f2 = smoothstep(0.5, 0.2, l2.x) * step(0.4, l2.z);
      float aig = 1.0 - abs(n(vec2(u.x + u.y, u.y - u.x) * vec2(200.0, 40.0), 40.0) * 2.0 - 1.0);
      h = a * 0.5 + feuille * 0.3 + f2 * 0.2 + aig * 0.12;
      c = mix(vec3(0.045, 0.030, 0.018), vec3(0.105, 0.072, 0.042), a * 1.3);
      c = mix(c, mix(vec3(0.17, 0.085, 0.03), vec3(0.20, 0.14, 0.05), l.z), feuille * 0.75);
      c = mix(c, vec3(0.13, 0.075, 0.035), f2 * 0.6);
      c = mix(c, vec3(0.05, 0.075, 0.02), smoothstep(0.52, 0.72, fbm(u + 0.6, 5.0, 5)));
      c *= 0.55 + 0.7 * h;` },
    sable: { relief: 1.5, rugosite: "0.92", code: `
      float a = fbm(u, 4.0, 5);
      float r = sin((u.y * 26.0 + fbm(u, 5.0, 4) * 5.0) * 6.2831853) * 0.5 + 0.5;
      r = pow(r, 1.6); float grain = h1(floor(u * 1024.0));
      vec3 p = cel(u, 34.0); float caillou = smoothstep(0.20, 0.10, p.x) * step(0.86, p.z);
      h = r * 0.42 * smoothstep(0.35, 0.6, a) + a * 0.35 + grain * 0.10 + caillou * 0.5;
      c = mix(vec3(0.36, 0.225, 0.115), vec3(0.52, 0.36, 0.205), a * 0.6 + r * 0.3);
      c *= 0.86 + grain * 0.24; c = mix(c, vec3(0.26, 0.19, 0.13), caillou);` },
    roche: { relief: 5.0, rugosite: "0.88 - h * 0.12", code: `
      vec2 w = u + (vec2(fbm(u, 5.0, 5), fbm(u + 0.5, 5.0, 5)) - 0.5) * 0.16;
      vec3 k = cel(w, 5.0), k2 = cel(w + 0.3, 13.0); float a = fbm(w, 8.0, 7);
      float fente = smoothstep(0.0, 0.07, k.y), fente2 = smoothstep(0.0, 0.10, k2.y);
      float strate = fbm(vec2(u.x, u.y * 4.0 + a * 0.2), 8.0, 4);
      h = (0.35 + 0.3 * k.z + 0.25 * k2.z) * fente * (0.75 + 0.25 * fente2) + a * 0.35;
      c = mix(vec3(0.125, 0.108, 0.092), vec3(0.30, 0.255, 0.205), a * 0.8 + strate * 0.4 - 0.1);
      c *= (0.35 + 0.65 * fente) * (0.7 + 0.3 * fente2); c = mix(c, vec3(0.22, 0.135, 0.08), k.z * 0.35);` },
    neige: { relief: 1.7, rugosite: "0.90 - h * 0.2", code: `
      float a = fbm(u, 3.0, 5), w = fbm(u + 0.3, 6.0, 4), v = sin((u.y * 9.0 + u.x * 3.0 + w * 3.2) * 6.2831853) * 0.5 + 0.5;
      float cr = fbm(u + 0.6, 64.0, 3), gr = h1(floor(u * 1024.0)); vec3 mo = cel(u + (w - 0.5) * 0.05, 26.0); float motte = smoothstep(0.42, 0.05, mo.x) * step(0.72, mo.z);
      h = clamp(a * 0.62 + pow(v, 2.0) * 0.20 * smoothstep(0.35, 0.6, a) + cr * 0.16 + motte * 0.14 + gr * 0.05, 0.0, 1.0);
      c = mix(vec3(0.42, 0.49, 0.60), vec3(0.86, 0.90, 0.96), smoothstep(0.2, 0.75, h));` },
    ecorce: { relief: 5.0, rugosite: "0.95", code: `
      float a = fbm(u, 4.0, 5); vec3 k = cel(vec2(u.x + a * 0.05, u.y * 0.25 + a * 0.02) , 16.0);
      float s = 1.0 - abs(n(vec2(u.x * 24.0 + a * 5.0, u.y * 4.0), 24.0) * 2.0 - 1.0);
      h = smoothstep(0.0, 0.25, k.y) * 0.6 + s * 0.4;
      c = mix(vec3(0.030, 0.022, 0.016), vec3(0.135, 0.098, 0.068), h * 0.8 + a * 0.2);` }
  };

  // Matières de construction, empilées dans une seule image à plusieurs couches : toute la ville se dessine avec un seul matériau.
  // « taille » : côté du motif en mètres. Les couleurs proches du blanc sont ensuite teintées bâtiment par bâtiment.
  const BATI = [
    { nom: "crepi", taille: 2.4, relief: 2.0, code: `float a = fbm(u, 5.0, 5), g = fbm(u + 0.4, 90.0, 3), t = 1.0 - abs(n(u * vec2(60.0, 22.0) + a * 6.0, 2.0 * 1.0 + 58.0) * 2.0 - 1.0); h = g * 0.55 + a * 0.3 + t * 0.2; c = vec3(0.74 + 0.22 * a + 0.12 * (g - 0.5)); c *= mix(vec3(1.0), vec3(0.90, 0.86, 0.79), smoothstep(0.52, 0.78, fbm(u + 0.7, 4.0, 5)));` },
    { nom: "brique", taille: 1.68, relief: 4.0, code: `vec2 q = u * vec2(8.0, 24.0); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 i = vec2(mod(floor(q.x), 8.0), floor(q.y)), f = fract(q); float k = h1(i + 3.3), k2 = h1(i + 9.1); vec2 b = min(f, 1.0 - f) * vec2(0.21, 0.07); float m = smoothstep(0.003, 0.0065, min(b.x, b.y) + (fbm(u, 80.0, 2) - 0.4) * 0.003), a = fbm(u + k, 32.0, 4);
      h = m * (0.6 + 0.2 * k) + a * 0.25; c = mix(vec3(0.42, 0.40, 0.36) * (0.8 + a * 0.5), mix(vec3(0.33, 0.115, 0.070), vec3(0.47, 0.20, 0.115), k) * (0.65 + a * 0.75), m); c = mix(c, vec3(0.16, 0.085, 0.07), step(0.90, k2) * m * 0.8);` },
    { nom: "pierre", taille: 2.8, relief: 5.0, code: `vec2 w = u + (vec2(fbm(u, 6.0, 3), fbm(u + 0.5, 6.0, 3)) - 0.5) * 0.05; vec3 k = cel(vec2(w.x, w.y * 2.0), 9.0); float j = smoothstep(0.03, 0.15, k.y), a = fbm(u, 24.0, 5); h = j * (0.45 + 0.35 * k.z) + a * 0.3; c = mix(vec3(0.50, 0.46, 0.39) * (0.75 + 0.4 * a), mix(vec3(0.40, 0.36, 0.30), vec3(0.62, 0.56, 0.45), k.z) * (0.62 + a * 0.75), j);` },
    { nom: "beton", taille: 3.6, relief: 1.8, code: `float a = fbm(u, 4.0, 6), g = fbm(u + 0.3, 64.0, 3), co = smoothstep(0.30, 0.95, fbm(vec2(u.x, u.y * 0.25 + 0.1), 16.0, 4)); vec2 p = fract(u * vec2(2.0, 3.0)); float j = min(min(p.x, 1.0 - p.x) * 1.8, min(p.y, 1.0 - p.y) * 1.2), tr = length((abs(p - 0.5) - vec2(0.33, 0.28)) * vec2(1.8, 1.2)); vec3 bu = cel(u, 40.0); float bulle = smoothstep(0.16, 0.06, bu.x) * step(0.80, bu.z);
      h = 0.55 + g * 0.2 + a * 0.2 - bulle * 0.4 - smoothstep(0.014, 0.004, j) * 0.45 - smoothstep(0.022, 0.012, tr) * 0.5; c = vec3(0.47, 0.465, 0.45) * (0.72 + 0.5 * a + 0.12 * (g - 0.5)); c *= 1.0 - 0.30 * smoothstep(0.55, 0.85, co) - bulle * 0.35 - smoothstep(0.014, 0.004, j) * 0.45 - smoothstep(0.022, 0.012, tr) * 0.6;` },
    { nom: "tuile", taille: 1.8, relief: 7.0, code: `vec2 q = u * vec2(9.0, 5.0); vec2 i = floor(q), f = fract(q); float k = h1(mod(i, vec2(9.0, 5.0)) + 5.5), dem = step(0.5, f.x), x = abs(fract(f.x * 2.0) - 0.5) * 2.0, r = sqrt(max(0.0, 1.0 - x * x)), a = fbm(u, 40.0, 4), l = fbm(u + 0.5, 6.0, 5); h = mix(0.42 - r * 0.30, 0.45 + r * 0.45, dem) * (0.72 + 0.28 * f.y) - smoothstep(0.93, 1.0, f.y) * 0.3; h += a * 0.08;
      c = mix(vec3(0.27, 0.110, 0.070), vec3(0.45, 0.225, 0.135), k) * (0.55 + 0.35 * r * dem + 0.35 * a); c *= 0.75 + 0.25 * smoothstep(0.0, 0.12, f.y); c = mix(c, vec3(0.25, 0.23, 0.19), smoothstep(0.45, 0.72, l) * 0.60);` },
    { nom: "bois", taille: 1.4, relief: 3.0, code: `float x = u.x * 10.0, i = floor(x), f = fract(x), k = h1(vec2(i, 4.0)), v = n(vec2(u.x * 120.0 + k * 40.0 * 0.0, u.y * 6.0 + 0.0), 120.0), fi = fbm(vec2(u.x, u.y * 0.125) + vec2(0.0, 0.0), 80.0, 3), j = smoothstep(0.0, 0.05, min(f, 1.0 - f)); h = j * 0.7 + fi * 0.25; c = vec3(0.80, 0.78, 0.74) * (0.55 + 0.35 * fi + 0.22 * k + 0.10 * v) * (0.35 + 0.65 * j);` },
    { nom: "metal", taille: 1.5, relief: 2.0, code: `float a = fbm(u, 6.0, 6), g = fbm(u + 0.2, 48.0, 4), ro = smoothstep(0.56, 0.68, a * 0.75 + g * 0.35); vec2 p = fract(u * vec2(10.0, 4.0)) - 0.5; float riv = smoothstep(0.26, 0.18, length(p * vec2(0.15, 0.375) / 0.075)) * step(0.0, 1.0); h = 0.5 + riv * 0.32 + ro * (g - 0.3) * 0.5; c = vec3(0.86 + 0.14 * g) * (0.86 + 0.14 * smoothstep(0.3, 0.6, a)); c = mix(c, vec3(0.32, 0.155, 0.080) * (0.6 + 0.8 * g), ro * 0.85); c *= 1.0 - 0.25 * smoothstep(0.30, 0.24, length(p * vec2(0.15, 0.375) / 0.075)) * (1.0 - riv);` },
    { nom: "pave", taille: 2.4, relief: 2.6, code: `vec2 q = u * 6.0; q.x += mod(floor(q.y), 2.0) * 0.5; vec2 i = vec2(mod(floor(q.x), 6.0), floor(q.y)), f = fract(q); float k = h1(i + 2.2), b = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 0.4, j = smoothstep(0.003, 0.009, b), a = fbm(u, 30.0, 5), s = fbm(u + 0.4, 5.0, 5); h = j * (0.65 + 0.15 * k) + a * 0.2; c = vec3(0.40, 0.385, 0.36) * (0.70 + 0.22 * k + 0.45 * (a - 0.3)) * (0.75 + 0.45 * s); c = mix(vec3(0.115, 0.115, 0.085), c, j); vec3 ch = cel(u, 13.0); c *= 1.0 - 0.45 * smoothstep(0.10, 0.06, ch.x) * step(0.86, ch.z);` },
    { nom: "ardoise", taille: 1.6, relief: 3.4, code: `vec2 q = u * vec2(7.0, 8.0); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 i = vec2(mod(floor(q.x), 7.0), floor(q.y)), f = fract(q); float k = h1(i + 6.1), a = fbm(u, 36.0, 4); h = (0.35 + 0.4 * (1.0 - f.y) + 0.12 * k) * smoothstep(0.0, 0.04, min(f.x, 1.0 - f.x)) + a * 0.1; c = mix(vec3(0.085, 0.095, 0.115), vec3(0.175, 0.185, 0.20), k) * (0.65 + 0.7 * a) * (0.55 + 0.45 * smoothstep(0.0, 0.10, f.y));` },
    { nom: "haie", taille: 1.2, relief: 5.0, code: `vec3 l = cel(u + (fbm(u, 8.0, 3) - 0.5) * 0.03, 22.0), l2 = cel(u + 0.37, 34.0); float a = fbm(u, 7.0, 5), fe = smoothstep(0.62, 0.12, l.x), f2 = smoothstep(0.6, 0.15, l2.x); h = clamp(max(fe * (0.45 + 0.5 * l.z), f2 * (0.25 + 0.4 * l2.z)) + a * 0.15, 0.0, 1.0); c = mix(vec3(0.012, 0.022, 0.008), mix(vec3(0.055, 0.105, 0.028), vec3(0.13, 0.19, 0.05), l.z), smoothstep(0.15, 0.7, h)); c *= 0.7 + 0.6 * a;` },
    { nom: "gravier", taille: 1.6, relief: 3.4, code: `vec3 g = cel(u, 46.0), g2 = cel(u + 0.4, 83.0); float a = fbm(u, 5.0, 5), p = smoothstep(0.55, 0.12, g.x), p2 = smoothstep(0.55, 0.15, g2.x); h = max(p * (0.5 + 0.5 * g.z), p2 * 0.5); c = mix(vec3(0.20, 0.17, 0.13), mix(vec3(0.36, 0.32, 0.26), vec3(0.56, 0.52, 0.45), g.z), max(p, p2 * 0.6)) * (0.68 + 0.6 * a);` },
    { nom: "bardage", taille: 1.2, relief: 3.0, code: `float x = fract(u.x * 6.0), n1 = smoothstep(0.30, 0.38, x) * (1.0 - smoothstep(0.80, 0.88, x)), a = fbm(u, 5.0, 5), g = fbm(u + 0.3, 50.0, 3); h = n1 * 0.8 + g * 0.05; c = vec3(0.80) * (0.80 + 0.18 * n1 + 0.14 * (a - 0.4)); c *= 1.0 - 0.18 * smoothstep(0.5, 0.8, fbm(vec2(u.x, u.y * 0.25), 16.0, 4));` },
    { nom: "bitume", taille: 2.0, relief: 2.0, code: `vec3 g = cel(u, 90.0); float a = fbm(u, 6.0, 5); h = smoothstep(0.5, 0.1, g.x) * (0.4 + 0.5 * g.z); c = vec3(0.075, 0.073, 0.070) * (0.6 + a * 0.8) * (0.65 + h * 0.8);` }
  ];
  function empiler(rendu, taille, finesse) {
    const n = BATI.length, o = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: Math.min(finesse, rendu.capabilities.getMaxAnisotropy()), depthBuffer: false }, plan = new THREE.WebGLRenderTarget(taille, taille, { ...o, generateMipmaps: false, minFilter: THREE.LinearFilter, anisotropy: 1 });
    const A = new THREE.WebGLArrayRenderTarget(taille, taille, n, o), B = new THREE.WebGLArrayRenderTarget(taille, taille, n, o), sommets = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
    BATI.forEach((r, i) => { const fin = i === n - 1, code = `${BRUIT} void main(){ vec2 u = vUv; vec3 c = vec3(0.0); float h = 0.0; ${r.code} gl_FragColor = vec4(sqrt(clamp(c, 0.0, 1.0)), clamp(h, 0.0, 1.0)); }`, M = (f, uniforms = {}) => new THREE.ShaderMaterial({ vertexShader: sommets, fragmentShader: f, uniforms, blending: THREE.NoBlending });
      const m = M(code); Outils.dessiner(rendu, plan, m); A.texture.generateMipmaps = B.texture.generateMipmaps = fin; Outils.dessiner(rendu, A, m, i);
      Outils.dessiner(rendu, B, M(`varying vec2 vUv; uniform sampler2D t; float H(vec2 o){ return texture2D(t, vUv + o / ${taille}.0).a; } void main(){ float h = H(vec2(0)); vec2 g = vec2(H(vec2(-1,0)) - H(vec2(1,0)), H(vec2(0,-1)) - H(vec2(0,1))) * ${r.relief.toFixed(1)}; float m = 0.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) m += H(vec2(x, y) * 5.0); gl_FragColor = vec4(normalize(vec3(g, 1.0)).xy * 0.5 + 0.5, h, clamp(1.0 + (h - m / 25.0) * 1.7, 0.3, 1.0)); }`, { t: { value: plan.texture } }), i); });
    plan.dispose(); return { c: A.texture, n: B.texture, tailles: BATI.map(b => b.taille), rang: Object.fromEntries(BATI.map((b, i) => [b.nom, i])) };
  }

  function fabriquer(rendu, taille, finesse = 8) {
    const anis = Math.min(finesse, rendu.capabilities.getMaxAnisotropy()), resultat = {};
    const options = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: anis, depthBuffer: false };
    const sommets = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
    for (const [nom, r] of Object.entries(RECETTES)) {
      const A = new THREE.WebGLRenderTarget(taille, taille, options), B = new THREE.WebGLRenderTarget(taille, taille, options);
      // La couleur est stockée en racine carrée, pour garder des nuances dans les tons sombres.
      Outils.dessiner(rendu, A, new THREE.ShaderMaterial({ vertexShader: sommets, blending: THREE.NoBlending,
        fragmentShader: `${BRUIT} void main(){ vec2 u = vUv; vec3 c = vec3(0.0); float h = 0.0; ${r.code} gl_FragColor = vec4(sqrt(clamp(c, 0.0, 1.0)), clamp(h, 0.0, 1.0)); }` }));
      Outils.dessiner(rendu, B, new THREE.ShaderMaterial({ vertexShader: sommets, blending: THREE.NoBlending, uniforms: { t: { value: A.texture } },
        fragmentShader: `varying vec2 vUv; uniform sampler2D t; float H(vec2 o){ return texture2D(t, vUv + o / ${taille}.0).a; }
          void main(){ float h = H(vec2(0)); vec2 g = vec2(H(vec2(-1,0)) - H(vec2(1,0)), H(vec2(0,-1)) - H(vec2(0,1))) * ${r.relief.toFixed(1)};
            float m = textureLod(t, vUv, 4.0).a; float ao = clamp(1.0 + (h - m) * 1.6, 0.35, 1.0);
            gl_FragColor = vec4(normalize(vec3(g, 1.0)).xy * 0.5 + 0.5, clamp(${r.rugosite}, 0.0, 1.0), ao); }` }));
      resultat[nom] = { c: A.texture, n: B.texture };
    }
    // Grandes taches douces, calculées une fois : elles servent au sol et à l'eau sur la route.
    const T = new THREE.WebGLRenderTarget(512, 512, { ...options, anisotropy: 1 });
    Outils.dessiner(rendu, T, new THREE.ShaderMaterial({ vertexShader: sommets, blending: THREE.NoBlending, fragmentShader: `${BRUIT} void main(){ vec2 u = vUv; gl_FragColor = vec4(fbm(u, 8.0, 6), fbm(u + 0.37, 8.0, 6), fbm(u + 0.71, 24.0, 5), 1.0); }` }));
    resultat.taches = T.texture;
    resultat.pixels = new Uint8Array(512 * 512 * 4); rendu.readRenderTargetPixels(T, 0, 0, 512, 512, resultat.pixels); // copie lisible par la physique : où sont les flaques
    // Quatre volutes de fumée, avec leur relief : la poussière et les embruns prennent ainsi la lumière comme un vrai nuage.
    const S = new THREE.WebGLRenderTarget(512, 512, { ...options, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 1 });
    Outils.dessiner(rendu, S, new THREE.ShaderMaterial({ vertexShader: sommets, blending: THREE.NoBlending, fragmentShader: `${BRUIT}
      float bosse(vec2 p, float P){ return 1.0 - clamp(cel(p, P).x * 1.15, 0.0, 1.0); }
      float H(vec2 u, vec2 g){ vec2 q = u - 0.5, w = u + g * 0.37 + (vec2(fbm(u + g * 0.21, 4.0, 4), fbm(u + g * 0.21 + 0.5, 4.0, 4)) - 0.5) * 0.16; float b = bosse(w, 5.0) * 0.50 + bosse(w + 0.3, 11.0) * 0.27 + bosse(w + 0.7, 23.0) * 0.14 + fbm(w, 24.0, 3) * 0.12; float r = length(q) * 2.0; return max(0.0, (1.0 - r * r) * (0.35 + b * 1.05) - r * 0.10); }
      void main(){ vec2 g = floor(vUv * 2.0), u = fract(vUv * 2.0); float e = 0.012, h = H(u, g); vec2 d = vec2(H(u - vec2(e, 0.0), g) - H(u + vec2(e, 0.0), g), H(u - vec2(0.0, e), g) - H(u + vec2(0.0, e), g)) / (2.0 * e) * 0.34;
        vec3 n = normalize(vec3(d + (u - 0.5) * 0.9, 0.75)); gl_FragColor = vec4(n.xy * 0.5 + 0.5, h, smoothstep(0.0, 0.85, h) * smoothstep(0.5, 0.40, length(u - 0.5))); }` }));
    resultat.fumee = S.texture;
    resultat.bati = empiler(rendu, finesse > 4 ? taille : 512, finesse);
    return resultat;
  }
  return { fabriquer };
})();
