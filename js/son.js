// Tous les sons sont fabriqués en direct : moteur, vent, pneus, turbo, chocs.
class Son {
  constructor() { this.actif = true; }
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
  basculer() { this.actif = !this.actif; if (this.c) this.sortie.gain.setTargetAtTime(this.actif ? .5 : 0, this.c.currentTime, .05); return this.actif; }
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
  tic(genre) { // sons des menus : un déclic, un choix, un retour, un départ
    if (!this.c || !this.actif) return; const c = this.c, t = c.currentTime, [f0, f1, d, v] = { survol: [1500, 1150, .035, .05], choix: [520, 900, .07, .16], retour: [620, 300, .09, .15], depart: [130, 420, .30, .34] }[genre], o = c.createOscillator(), g = c.createGain(), k = c.createBiquadFilter(); o.type = genre === "survol" ? "triangle" : "sawtooth"; k.type = "lowpass"; k.frequency.value = 2600;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(k).connect(g).connect(this.sortie); o.start(t); o.stop(t + d + .02);
    if (genre !== "survol") { const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.bruit; b.type = "bandpass"; b.Q.value = .8; b.frequency.setValueAtTime(genre === "retour" ? 3200 : 900, t); b.frequency.exponentialRampToValueAtTime(genre === "retour" ? 700 : 4200, t + d * 1.3); a.gain.setValueAtTime(v * .8, t); a.gain.exponentialRampToValueAtTime(.001, t + d * 1.4); s.connect(b).connect(a).connect(this.sortie); s.start(t); s.stop(t + d * 1.5); }
  }
  bip(f, d = .14) { if (!this.c) return; const t = this.c.currentTime, o = this.c.createOscillator(), g = this.c.createGain(); o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.sortie); o.start(); o.stop(t + d); }
}
