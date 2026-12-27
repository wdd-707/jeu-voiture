// Poussière, fumée des pneus, projections d'eau et traces au sol.
class Effets {
  constructor(scene, max = 1000) {
    this.max = max; this.n = 0; this.p = Array.from({ length: max }, () => ({ vie: 0 }));
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(max * 3); this.info = new Float32Array(max * 4); this.teinte = new Float32Array(max * 3);
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3)); g.setAttribute("info", new THREE.BufferAttribute(this.info, 4)); g.setAttribute("teinte", new THREE.BufferAttribute(this.teinte, 3));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: { USE_FOG: "" }, uniforms: { hauteur: { value: 800 }, fogNear: METEO, fogFar: HORLOGE },
      vertexShader: `attribute vec4 info; attribute vec3 teinte; uniform float hauteur; varying vec4 vI; varying vec3 vT; varying vec3 vMonde; void main(){ vI = info; vT = teinte; vMonde = position; vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = info.y <= 0.0 ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * mv; gl_PointSize = min(420.0, info.x * hauteur * projectionMatrix[1][1] / max(0.3, -mv.z)); }`,
      fragmentShader: `#include <fog_pars_fragment>
        varying vec4 vI; varying vec3 vT;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){ vec2 q = gl_PointCoord - 0.5; float c = cos(vI.z), s = sin(vI.z); vec2 r = mat2(c, -s, s, c) * q; float b = n(r * 5.0 + vI.w * 40.0) * 0.6 + n(r * 11.0 + vI.w * 90.0) * 0.4;
          float a = smoothstep(0.5, 0.05, length(q) + (b - 0.5) * 0.38) * vI.y; if (a < 0.004) discard; vec3 l = vT * mix(1.0, 0.34, fogNear * step(vT.r, 2.0)) * (1.0 + (-q.y) * 0.7 + (b - 0.5) * 0.5); gl_FragColor = vec4(brumer(l, vMonde), a); }` }));
    this.points.frustumCulled = false; this.points.renderOrder = 55; scene.add(this.points);

    // Pluie : des traits placés par la carte graphique autour de la caméra, inclinés par la vitesse de la voiture.
    const NP = 3400, gp = new THREE.InstancedBufferGeometry(), ba = new Float32Array(NP * 4), al = Bruit.alea(5); for (let i = 0; i < NP * 4; i++) ba[i] = al();
    gp.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); gp.setIndex([0, 1, 2, 1, 3, 2]); gp.setAttribute("goutte", new THREE.InstancedBufferAttribute(ba, 4)); gp.instanceCount = NP;
    this.pluie = new THREE.Mesh(gp, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { fogNear: METEO, fogFar: HORLOGE, vent: { value: new THREE.Vector3() } },
      vertexShader: `attribute vec4 goutte; uniform float fogNear, fogFar; uniform vec3 vent; varying float a; varying float t; void main(){
        const vec3 B = vec3(26.0, 15.0, 26.0); vec3 ch = vec3(1.6, -13.0 - goutte.w * 4.0, 0.9); vec3 p = goutte.xyz * B + ch * fogFar; p = mod(p - cameraPosition, B) - B * 0.5; float l = length(p);
        vec3 dir = (ch - vent) * 0.030, w = p + cameraPosition; vec3 cote = normalize(cross(dir, p)) * (0.0016 + 0.0007 * l) * position.x; w += dir * (position.y - 0.5) + cote; t = position.y;
        a = fogNear * smoothstep(13.0, 6.0, l) * smoothstep(0.7, 2.4, l); gl_Position = a < 0.01 ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: "varying float a; varying float t; void main(){ gl_FragColor = vec4(0.50, 0.56, 0.62, a * 0.26 * sin(t * 3.14)); }" }));
    this.pluie.frustumCulled = false; this.pluie.renderOrder = 60; scene.add(this.pluie);

    const N = 5000; this.N = N; this.t = 0; this.traces = new Map(); this.tp = new Float32Array(N * 12); this.ta = new Float32Array(N * 4); this.tc = new Float32Array(N * 12);
    const h = new THREE.BufferGeometry(), ind = []; for (let i = 0; i < N; i++) ind.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    h.setAttribute("position", new THREE.BufferAttribute(this.tp, 3)); h.setAttribute("force", new THREE.BufferAttribute(this.ta, 1)); h.setAttribute("ton", new THREE.BufferAttribute(this.tc, 3)); h.setIndex(ind); for (const k of ["position", "force", "ton"]) h.attributes[k].setUsage(THREE.DynamicDrawUsage);
    this.rubans = new THREE.Mesh(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: "attribute float force; attribute vec3 ton; varying float f; varying float b; varying vec3 t; void main(){ f = force; t = ton; b = mod(float(gl_VertexID), 2.0) * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", fragmentShader: "varying float f; varying float b; varying vec3 t; void main(){ float x = abs(b); gl_FragColor = vec4(t, f * (1.0 - smoothstep(0.72, 1.0, x)) * (0.72 + 0.28 * cos(b * 14.0))); }" }));
    this.rubans.frustumCulled = false; this.rubans.renderOrder = 1; scene.add(this.rubans);
  }
  emettre(x, y, z, vx, vy, vz, taille, croit, vie, alpha, c, poids = 0) {
    const p = this.p[this.n = (this.n + 1) % this.max]; Object.assign(p, { x, y, z, vx, vy, vz, taille, croit, vie, duree: vie, alpha, c, poids, sol: poids ? Terrain.sol(x, z) + .03 : 0, a: Math.random() * 6.28, g: Math.random() });
  }
  // Appelé pour chaque voiture proche de la caméra.
  voiture(id, v, dt) {
    const s = Math.sin(v.cap), c = Math.cos(v.cap), vit = Math.hypot(v.vx, v.vz), h = () => Math.random() - 0.5, route = v.surface === "asphalte", sable = v.surface === "sable";
    // « virage » : à quel point les pneus sont sollicités sur le côté (0 = tranquille, 1 = limite d'adhérence)
    const virage = borner(((v.effort || 0) - .55) / .5, 0, 1) * Math.min(1, vit / 14), ext = (v.rotation || 0) > 0 ? 1 : -1; // côté extérieur du virage : 1 = droite
    for (const k of [-1, 1]) {
      const x = v.x - s * 1.3 - c * k * 0.80, z = v.z - c * 1.3 + s * k * 0.80, y = v.y + 0.12, cle = id + ":" + k, charge = k === ext ? 1 : .55; // la roue extérieure porte plus de poids
      if (v.auSol) {
        if (!route && vit > 2.5) {
          // Terre et sable : panache derrière la voiture, projeté vers l'extérieur dans les virages.
          const n = dt * Math.min(60, vit * 1.8) * (sable ? 1 : .6) * (.6 + virage * 1.6 * charge + Math.min(1.2, v.derapage * .25)), jet = (virage * 5 + Math.min(4, v.derapage)) * ext;
          for (let q = n; q > 0; q--) if (Math.random() < q) { this.emettre(x + h() * .4, y, z + h() * .4, v.vx * .30 + h() * 2 - c * jet, .8 + Math.random() * 1.8 + virage, v.vz * .30 + h() * 2 + s * jet, .55, sable ? 2.7 : 1.8, sable ? 1.9 : 1.2, sable ? .40 : .26, sable ? [.80, .62, .42] : [.40, .33, .23]);
            if (Math.random() < .35) this.emettre(x, y, z, v.vx * .5 + h() * 4 - c * jet, 2 + Math.random() * 2.5, v.vz * .5 + h() * 4 + s * jet, .07, 0, .8, .95, sable ? [.50, .36, .22] : [.16, .11, .06], 9.8); }
        } else if (route) {
          const fumee = Math.max(v.derapage > .8 ? Math.min(1, v.derapage * .22) : 0, virage * .42 * charge) * (v.humide > .6 ? .35 : 1);
          if (fumee > .12 && Math.random() < dt * 55 * Math.min(1, fumee + .3)) this.emettre(x, y, z, v.vx * .20 + h() - c * ext * virage * 2, .5 + Math.random() * .8, v.vz * .20 + h() + s * ext * virage * 2, .5, 2.6, 1.3, fumee * .42, [.88, .87, .86]);
          if (v.humide > .6 && vit > 11 && Math.random() < dt * vit * (.75 + virage)) this.emettre(x, y, z, v.vx * .45 + h() * 2.4 - c * ext * virage * 4, 1.0 + Math.random() * 1.6, v.vz * .45 + h() * 2.4 + s * ext * virage * 4, .45, 2.2, .75, .18, [.82, .86, .92]);
          else if (v.humide < .3 && vit > 24 && Math.random() < dt * vit * .16) this.emettre(x, y, z, v.vx * .25 + h() * 2, .4 + Math.random() * .7, v.vz * .25 + h() * 2, .6, 2.4, 1.3, .13, [.82, .66, .47]); // sable posé sur la route
        }
      }
      // Traces : gomme noire sur la route (dérapage, virage serré, gros freinage), ornières dans la terre et le sable.
      const f = !v.auSol || vit < .8 ? 0 : !route ? (sable ? .40 : .46) + virage * .2 : borner(Math.max((v.derapage - .45) * .26, (virage - .25) * .55 * charge, v.frein && vit > 13 ? .30 : 0), 0, .68) * (v.humide > .6 ? .5 : 1), d = this.traces.get(cle);
      if (f > .03) {
        const vx = v.vx / (vit || 1), vz = v.vz / (vit || 1), L = route ? .125 : .15; if (d && Math.hypot(d.x - x, d.z - z) < .45) continue;
        const Y = Terrain.sol(x, z, v.indice) + .035, a = [x - vz * L, Y, z + vx * L, x + vz * L, Y, z - vx * L], t = route ? [.010, .009, .009] : sable ? [.17, .105, .052] : [.050, .036, .020];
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
    for (let k = 0; k < 3 + f * 8; k++) this.emettre(i.x + h(), y + h() * .4, i.z + h(), h() * 3 + i.nx * 2, .5 + Math.random(), h() * 3 + i.nz * 2, .5, 2.2, 1.1, .30 * f, arbre ? [.38, .32, .24] : [.60, .56, .50]);
    if (arbre) for (let k = 0; k < 14 + f * 46; k++) { const a = Math.random() * 6.28, R = Math.random() * o.h * .24; this.emettre(o.x + Math.cos(a) * R, o.y + o.h * (.38 + Math.random() * .45), o.z + Math.sin(a) * R, h() * 1.4, -.2, h() * 1.4, .07 + Math.random() * .06, 0, 3.4 + Math.random() * 2, 1, Math.random() < .3 ? [.42, .34, .08] : [.16, .24, .05], 1.1); }
  }
  mettreAJour(dt, hauteur, v) {
    this.pluie.visible = METEO.value > .02; if (v) this.pluie.material.uniforms.vent.value.set(v.vx * .8, 0, v.vz * .8);
    this.points.material.uniforms.hauteur.value = hauteur / 2;
    this.p.forEach((p, i) => {
      if (p.vie > 0) { p.vie -= dt; const f = Math.exp(-dt * (p.poids ? .35 : 1.3)); p.vx *= f; p.vy = p.vy * f + (p.poids ? -p.poids : .15) * dt; if (p.poids && p.y < p.sol && p.vy < 0) { p.y = p.sol; p.vy *= -.28; p.vx *= .55; p.vz *= .55; } p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.taille += p.croit * dt; }
      const t = p.vie > 0 ? p.vie / p.duree : 0; this.info[i * 4 + 1] = t > 0 ? p.alpha * Math.min(1, (1 - t) * 9) * t : 0; if (t <= 0) return;
      this.pos.set([p.x, p.y, p.z], i * 3); this.info[i * 4] = p.taille; this.info[i * 4 + 2] = p.a; this.info[i * 4 + 3] = p.g; this.teinte.set(p.c, i * 3);
    });
    const a = this.points.geometry.attributes; a.position.needsUpdate = a.info.needsUpdate = a.teinte.needsUpdate = true;
    if (this.neuf || this.sale) for (const [k, n] of [["position", 12], ["force", 4], ["ton", 12]]) { const b = this.rubans.geometry.attributes[k]; b.clearUpdateRanges(); if (!this.sale) for (const i of this.neuf) b.addUpdateRange(i * n, n); b.needsUpdate = true; }
    this.neuf = null; this.sale = false;
  }
  effacer() { this.ta.fill(0); this.traces.clear(); this.sale = true; for (const p of this.p) p.vie = 0; }
}
