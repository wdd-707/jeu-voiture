// Tous les sons sont fabriqués en direct : moteur, vent, pneus, turbo, chocs.
class Son {
  constructor() { this.actif = true; this.part = 1; }
  retrait(k) { this.part = k; if (this.c && this.actif) this.sortie.gain.setTargetAtTime(.5 * k, this.c.currentTime, .3); } // le moteur laisse un peu de place à la radio
  demarrer() { // le navigateur exige un clic avant de jouer du son
    if (this.c) { this.c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A();
    this.sortie = c.createGain(); this.sortie.gain.value = this.actif ? .5 : 0; const comp = c.createDynamicsCompressor(); this.sortie.connect(comp).connect(c.destination);
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.bruit = b;
    const souffle = (type, f, Q) => { const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = Q; g.gain.value = 0; s.connect(k).connect(g).connect(this.sortie); s.start(); return { k, g }; };
    this.vent = souffle("bandpass", 500, .5); this.pneus = souffle("bandpass", 950, 5); this.terre = souffle("lowpass", 320, .7); this.turbo = souffle("bandpass", 1500, .8); this.averse = souffle("highpass", 2600, .4);
    const m = this.moteur = { g: c.createGain(), f: c.createBiquadFilter(), o: [] }; m.g.gain.value = 0; m.f.type = "lowpass"; m.f.Q.value = 1.2; const w = c.createWaveShaper(), k = new Float32Array(257); for (let i = 0; i < 257; i++) k[i] = Math.tanh((i / 128 - 1) * 2.6); w.curve = k;
    for (const [t, r, v] of [["sawtooth", 1, .34], ["sawtooth", 1.503, .20], ["square", .5, .26], ["triangle", 2.01, .16]]) { const o = c.createOscillator(), g = c.createGain(); o.type = t; g.gain.value = v; o.connect(g).connect(w); o.start(); m.o.push([o, r]); }
    w.connect(m.f).connect(m.g).connect(this.sortie); this.regime = .2;
  }
  basculer() { this.actif = !this.actif; if (this.c) this.sortie.gain.setTargetAtTime(this.actif ? .5 * this.part : 0, this.c.currentTime, .05); return this.actif; }
  conduire(v, gaz, en) {
    if (!this.c) return; const t = this.c.currentTime, R = (p, x, k = .06) => p.setTargetAtTime(x, t, k), vit = Math.abs(v.vitesse);
    const lim = [0, 13, 23, 34, 46, 59, 90]; let r = 1; while (r < 6 && vit > lim[r]) r++; this.rapport = v.vitesse < -.5 ? "R" : r;
    const but = v.auSol ? .24 + .72 * borner((vit - lim[r - 1] * .55) / (lim[r] - lim[r - 1] * .55), 0, 1) : .95; this.regime += (but - this.regime) * .22; const f = 34 + this.regime * 118;
    for (const [o, k] of this.moteur.o) R(o.frequency, f * k, .03); R(this.moteur.f.frequency, 380 + this.regime * 1500 + gaz * 1500 + (v.turbo ? 1300 : 0)); R(this.moteur.g.gain, en ? .13 + gaz * .15 : 0);
    const hiver = HIVER.value.r * (.035 + .15 * HIVER.value.g); R(this.vent.g.gain, en ? Math.min(.30, (vit / 75) ** 2 * .30 + hiver) : hiver * .5); R(this.vent.k.frequency, 380 + vit * 11); const as = v.surface === "asphalte";
    R(this.averse.g.gain, METEO.value * (en ? .075 : .04), .4);
    R(this.pneus.g.gain, en && as ? borner(Math.max((v.derapage - .9) * .10, ((v.effort || 0) - .82) * .5 * Math.min(1, vit / 18)), 0, .26) * (1 - .5 * v.humide) : 0); R(this.pneus.k.frequency, 850 + Math.min(500, v.derapage * 60)); R(this.terre.g.gain, en && v.auSol ? (as ? .05 + v.humide * .10 + (v.enneige || 0) * .14 : v.surface === "neige" ? .38 : v.surface === "glace" ? .16 : .55) * Math.min(1, vit / 28) : 0); R(this.turbo.g.gain, en && v.turbo ? .24 : 0, .09);
    this.moteurBas = v.etourdi || 0;
    if (en && v.choc > .12 && !(this.dernier > t - .2)) { this.fracas(v.choc); this.dernier = t; const s = this.c.createBufferSource(), k = this.c.createBiquadFilter(), g = this.c.createGain(); s.buffer = this.bruit; k.type = "lowpass"; k.frequency.value = 500 + v.choc * 1200; g.gain.setValueAtTime(v.choc * .95, t); g.gain.exponentialRampToValueAtTime(.001, t + .32); s.connect(k).connect(g).connect(this.sortie); s.start(t, Math.random()); s.stop(t + .35); }
  }
  fracas(f) { // choc : coup sourd, tôle qui se froisse, débris
    const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(34, t + .16); g.gain.setValueAtTime(f * 1.1, t); g.gain.exponentialRampToValueAtTime(.001, t + .24); o.connect(g).connect(this.sortie); o.start(t); o.stop(t + .25);
    for (const [q, d, v] of [[2300, .16, .55], [3900, .42, .22], [1250, .30, .40]]) { const s = c.createBufferSource(), k = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.bruit; k.type = "bandpass"; k.frequency.value = q * (.85 + Math.random() * .3); k.Q.value = 2.2; a.gain.setValueAtTime(f * f * v, t + .008); a.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(k).connect(a).connect(this.sortie); s.start(t, Math.random()); s.stop(t + d + .02); }
  }
  // Sons des menus, inspirés d'une palette de vitesses : un choc très bref, un peu de métal, un corps grave. Aucun son électronique tenu.
  tic(genre) {
    if (!this.c || !this.actif) return; const c = this.c, t0 = c.currentTime + .002, var_ = .97 + Math.random() * .06; // jamais deux fois exactement le même
    const env = (t, v, d) => { const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .0012); g.gain.exponentialRampToValueAtTime(.0001, t + d); g.connect(this.sortie); return g; };
    const choc = (t, f, d, v, Q = 1.1) => { const s = c.createBufferSource(), k = c.createBiquadFilter(); s.buffer = this.bruit; k.type = "bandpass"; k.frequency.value = f * var_; k.Q.value = Q; s.connect(k).connect(env(t, v, d)); s.start(t, Math.random() * 1.5); s.stop(t + d + .02); };
    const onde = (t, f0, f1, d, v) => { const o = c.createOscillator(); o.frequency.setValueAtTime(f0 * var_, t); o.frequency.exponentialRampToValueAtTime(f1 * var_, t + d * .7); o.connect(env(t, v, d)); o.start(t); o.stop(t + d + .02); };
    const metal = (t, f, d, v) => { onde(t, f, f * .995, d, v); onde(t, f * 1.483, f * 1.476, d * .7, v * .55); onde(t, f * 2.17, f * 2.16, d * .45, v * .3); };
    const palette = (t, f, v) => { choc(t, f, .020, v * 5); metal(t, f * .56, .055, v * .30); onde(t, 430, 150, .055, v * .55); onde(t, 170, 80, .08, v * .30); }; // un cran de palette
    if (genre === "survol") { choc(t0, 3600, .011, .34, 1.6); onde(t0, 1250, 1050, .020, .045); }
    else if (genre === "choix") { palette(t0, 2900, .30); choc(t0 + .034, 2100, .015, .9); onde(t0 + .034, 330, 140, .05, .12); }
    else if (genre === "retour") { palette(t0, 1700, .26); }
    else { // valider : cran franc, coup grave, souffle qui part
      palette(t0, 2700, .42); palette(t0 + .052, 2000, .34); onde(t0 + .05, 118, 44, .36, .30); onde(t0 + .05, 260, 92, .20, .20);
      const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(), t = t0 + .05; s.buffer = this.bruit; k.type = "bandpass"; k.Q.value = .7; k.frequency.setValueAtTime(420, t); k.frequency.exponentialRampToValueAtTime(3400, t + .30); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.55, t + .16); g.gain.exponentialRampToValueAtTime(.0001, t + .46); s.connect(k).connect(g).connect(this.sortie); s.start(t, Math.random()); s.stop(t + .48); }
  }
  bip(f, d = .14) { if (!this.c) return; const t = this.c.currentTime, o = this.c.createOscillator(), g = this.c.createGain(); o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.sortie); o.start(); o.stop(t + d); }
}
