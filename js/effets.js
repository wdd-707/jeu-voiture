// Poussière, fumée des pneus, projections d'eau et traces au sol.
class Effets {
  constructor(scene, max = 700) {
    this.max = max; this.n = 0; this.p = Array.from({ length: max }, () => ({ vie: 0 }));
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(max * 3); this.info = new Float32Array(max * 4); this.teinte = new Float32Array(max * 3);
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3)); g.setAttribute("info", new THREE.BufferAttribute(this.info, 4)); g.setAttribute("teinte", new THREE.BufferAttribute(this.teinte, 3));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: { USE_FOG: "" }, uniforms: { hauteur: { value: 800 } },
      vertexShader: `attribute vec4 info; attribute vec3 teinte; uniform float hauteur; varying vec4 vI; varying vec3 vT; varying vec3 vMonde; void main(){ vI = info; vT = teinte; vMonde = position; vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = info.y <= 0.0 ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * mv; gl_PointSize = min(420.0, info.x * hauteur * projectionMatrix[1][1] / max(0.3, -mv.z)); }`,
      fragmentShader: `#include <fog_pars_fragment>
        varying vec4 vI; varying vec3 vT;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){ vec2 q = gl_PointCoord - 0.5; float c = cos(vI.z), s = sin(vI.z); vec2 r = mat2(c, -s, s, c) * q; float b = n(r * 5.0 + vI.w * 40.0) * 0.6 + n(r * 11.0 + vI.w * 90.0) * 0.4;
          float a = smoothstep(0.5, 0.05, length(q) + (b - 0.5) * 0.38) * vI.y; if (a < 0.004) discard; vec3 l = vT * (1.0 + (-q.y) * 0.7 + (b - 0.5) * 0.5); gl_FragColor = vec4(brumer(l, vMonde), a); }` }));
    this.points.frustumCulled = false; scene.add(this.points);

    const N = 900; this.N = N; this.t = 0; this.traces = new Map(); this.tp = new Float32Array(N * 12); this.ta = new Float32Array(N * 4);
    const h = new THREE.BufferGeometry(), ind = []; for (let i = 0; i < N; i++) ind.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    h.setAttribute("position", new THREE.BufferAttribute(this.tp, 3)); h.setAttribute("force", new THREE.BufferAttribute(this.ta, 1)); h.setIndex(ind);
    this.rubans = new THREE.Mesh(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: "attribute float force; varying float f; void main(){ f = force; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", fragmentShader: "varying float f; void main(){ gl_FragColor = vec4(0.012, 0.011, 0.010, f); }" }));
    this.rubans.frustumCulled = false; this.rubans.renderOrder = 1; scene.add(this.rubans);
  }
  emettre(x, y, z, vx, vy, vz, taille, croit, vie, alpha, c) {
    const p = this.p[this.n = (this.n + 1) % this.max]; Object.assign(p, { x, y, z, vx, vy, vz, taille, croit, vie, duree: vie, alpha, c, a: Math.random() * 6.28, g: Math.random() });
  }
  // Appelé pour chaque voiture proche de la caméra.
  voiture(id, v, dt) {
    const s = Math.sin(v.cap), c = Math.cos(v.cap), vit = Math.hypot(v.vx, v.vz), h = () => Math.random() - 0.5;
    for (const k of [-1, 1]) {
      const x = v.x - s * 1.3 - c * k * 0.78, z = v.z - c * 1.3 + s * k * 0.78, y = v.y + 0.12, cle = id + ":" + k;
      if (v.auSol) {
        if (v.surface !== "asphalte" && vit > 4) { const t = v.surface === "sable"; if (Math.random() < dt * Math.min(46, vit * 1.7) * (t ? 1 : 0.55)) this.emettre(x + h() * .3, y, z + h() * .3, v.vx * .28 + h() * 2, 1.0 + Math.random() * 1.6, v.vz * .28 + h() * 2, .7, t ? 3.0 : 1.9, t ? 1.7 : 1.1, t ? .42 : .26, t ? [.78, .60, .40] : [.40, .33, .23]); }
        else if (v.derapage > 1.2) { if (Math.random() < dt * 40) this.emettre(x, y, z, v.vx * .22 + h(), .7 + Math.random() * .7, v.vz * .22 + h(), .6, 2.8, 1.4, Math.min(.34, v.derapage * .07), [.86, .85, .84]); }
        if (v.humide > .6 && v.surface === "asphalte" && vit > 13 && Math.random() < dt * vit * 0.75) this.emettre(x, y, z, v.vx * .45 + h() * 2.4, 1.0 + Math.random() * 1.5, v.vz * .45 + h() * 2.4, .45, 2.2, .75, .17, [.82, .86, .92]);
      }
      const f = v.auSol && v.surface === "asphalte" ? borner((v.derapage - .7) * .22, 0, .55) : 0, d = this.traces.get(cle);
      if (f > .03) {
        const vx = v.vx / (vit || 1), vz = v.vz / (vit || 1), a = [x - vz * .12, v.y + .045, z + vx * .12, x + vz * .12, v.y + .045, z - vx * .12];
        if (d && Math.hypot(d.x - x, d.z - z) < 4) { if (Math.hypot(d.x - x, d.z - z) > .5) { const i = this.t = (this.t + 1) % this.N; this.tp.set(d.a, i * 12); this.tp.set(a, i * 12 + 6); this.ta.set([d.f, d.f, f, f], i * 4); this.traces.set(cle, { x, z, a, f }); this.sale = true; } }
        else this.traces.set(cle, { x, z, a, f });
      } else if (d) this.traces.delete(cle);
    }
  }
  mettreAJour(dt, hauteur) {
    this.points.material.uniforms.hauteur.value = hauteur / 2;
    this.p.forEach((p, i) => {
      if (p.vie > 0) { p.vie -= dt; const f = Math.exp(-dt * 1.3); p.vx *= f; p.vy = p.vy * f + .15 * dt; p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.taille += p.croit * dt; }
      const t = p.vie > 0 ? p.vie / p.duree : 0; this.info[i * 4 + 1] = t > 0 ? p.alpha * Math.min(1, (1 - t) * 9) * t : 0; if (t <= 0) return;
      this.pos.set([p.x, p.y, p.z], i * 3); this.info[i * 4] = p.taille; this.info[i * 4 + 2] = p.a; this.info[i * 4 + 3] = p.g; this.teinte.set(p.c, i * 3);
    });
    const a = this.points.geometry.attributes; a.position.needsUpdate = a.info.needsUpdate = a.teinte.needsUpdate = true;
    if (this.sale) { this.rubans.geometry.attributes.position.needsUpdate = this.rubans.geometry.attributes.force.needsUpdate = true; this.sale = false; }
  }
  effacer() { this.ta.fill(0); this.traces.clear(); this.sale = true; for (const p of this.p) p.vie = 0; }
}
