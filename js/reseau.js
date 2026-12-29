// Partie entre amis. Les navigateurs se parlent directement (WebRTC, grâce à PeerJS) :
// celui qui crée la partie sert de relais entre les autres. Aucun serveur de jeu à louer.
class Reseau {
  constructor(evenements) { this.e = evenements; this.hote = false; this.code = null; this.clients = new Map(); this.id = 0;
    // Signe de vie toutes les 2 s : sans nouvelles pendant 12 s, on considère que l'autre est parti.
    setInterval(() => { if (!this.pair) return; const t = performance.now(); if (this.hote) { this.diffuser({ t: "vivant" }); for (const k of [...this.clients.values()]) if (t - k.vu > 12000) { this.clients.delete(k.id); k.fiable.close(); this.e.depart(k.id); } } else if (this.versHote) { this.envoyer({ t: "vivant" }); if (this.vu && t - this.vu > 12000) { this.fermer(); this.e.coupure(); } } }, 2000);
    addEventListener("pagehide", () => this.fermer());
  }
  options() {
    const s = new URLSearchParams(location.search).get("serveur"); // pour tester avec un serveur local
    if (s) { const [host, port] = s.split(":"); return { host, port: +port || 443, path: "/", secure: false, config: { iceServers: [] } }; } return {};
  }
  fermer() { clearTimeout(this.minuterie); this.ferme = true; this.vu = 0; this.pair && this.pair.destroy(); this.pair = null; this.clients.clear(); this.versHote = null; this.code = null; this.hote = false; }

  creer() {
    this.ferme = false; this.hote = true; this.id = 0; const L = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; this.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), n => L[n % L.length]).join("");
    const p = this.pair = new Peer("grand-virage-" + this.code.toLowerCase(), this.options()); let suivant = 1;
    p.on("open", () => this.e.pret(this.code)); p.on("disconnected", () => { if (!this.ferme) p.reconnect(); });
    p.on("error", x => { if (x.type === "unavailable-id") { this.fermer(); this.creer(); } else if (["network", "server-error", "socket-error", "browser-incompatible"].includes(x.type) && !this.clients.size) this.e.erreur(x.type); });
    p.on("connection", c => {
      if (c.label === "etat") { c.on("data", d => { const k = [...this.clients.values()].find(k => k.pair === c.peer); if (k) this.e.etats([d], k.id); }); c.on("open", () => { const k = [...this.clients.values()].find(k => k.pair === c.peer); if (k) k.rapide = c; else (this.attente ||= new Map()).set(c.peer, c); }); return; }
      c.on("data", m => {
        const client = this.clients.get(c.idJeu); if (client) client.vu = performance.now(); if (m.t === "vivant") return;
        if (m.t === "bonjour") {
          if (this.clients.size + 1 >= REGLAGES.course.maxVoitures) { c.send({ t: "plein" }); setTimeout(() => c.close(), 500); return; }
          const id = suivant++; this.clients.set(id, { id, pair: c.peer, fiable: c, rapide: this.attente && this.attente.get(c.peer), vu: performance.now() }); c.idJeu = id; this.e.arrivee(id, m);
        } else if (c.idJeu !== undefined) this.e.message(m, c.idJeu);
      });
      const fin = () => { if (this.clients.delete(c.idJeu)) this.e.depart(c.idJeu); }; c.on("close", fin); c.on("iceStateChanged", s => { if (s === "failed" || s === "closed") fin(); });
    });
  }
  rejoindre(code, profil) {
    this.ferme = false; this.hote = false; this.code = code; const p = this.pair = new Peer(this.options()); let ok = false;
    this.minuterie = setTimeout(() => { if (!ok && !this.ferme) this.e.erreur("delai"); }, 20000);
    p.on("error", x => { if (!ok) this.e.erreur(x.type); });
    p.on("open", () => {
      const adr = "grand-virage-" + code.toLowerCase(), c = this.versHote = p.connect(adr, { label: "jeu", reliable: true, serialization: "json" });
      c.on("open", () => { this.rapide = p.connect(adr, { label: "etat", reliable: false, serialization: "json" }); this.rapide.on("data", l => this.e.etats(l)); c.send({ t: "bonjour", ...profil }); });
      c.on("data", m => { ok = true; this.vu = performance.now(); if (m.t !== "vivant") this.e.message(m); }); const fin = () => { if (!this.ferme) { this.fermer(); this.e.coupure(ok); } }; c.on("close", fin); c.on("iceStateChanged", s => { if (s === "failed") fin(); });
    });
  }
  diffuser(m, sauf) { for (const k of this.clients.values()) if (k.id !== sauf && k.fiable.open) k.fiable.send(m); }
  envoyer(m, id) { if (this.hote) { const k = this.clients.get(id); k && k.fiable.send(m); } else if (this.versHote && this.versHote.open) this.versHote.send(m); }
  envoyerEtats(l) {
    if (this.hote) { for (const k of this.clients.values()) if (k.rapide && k.rapide.open && k.rapide.dataChannel.bufferedAmount < 60000) k.rapide.send(l.filter(e => e[0] !== k.id)); }
    else if (this.rapide && this.rapide.open && this.rapide.dataChannel.bufferedAmount < 60000) this.rapide.send(l[0]);
  }
}

// Voiture d'un ami : on reçoit sa position 20 fois par seconde et on la lisse entre deux messages.
class VoitureDistante {
  constructor(modele, s, d) { const v = new Voiture(modele); v.placer(s, d); Object.assign(this, { x: v.x, y: v.y, z: v.z, cap: v.cap, tangage: 0, roulis: 0, vx: 0, vz: 0, braquage: 0, vitesse: 0, reserve: 1, indice: v.indice, surface: "asphalte", humide: 0, derapage: 0, auSol: true, choc: 0, inclinaison: 0, plongee: 0 }); this.tampon = []; this.decalage = null; this.tour = 0; this.avancee = -1e6; }
  static coder(id, v, suivi, temps) {
    const a = (x, n = 100) => Math.round(x * n) / n, f = (v.frein ? 1 : 0) | (v.turbo ? 2 : 0) | (v.auSol ? 4 : 0) | (v.surface === "asphalte" ? 0 : v.surface === "sable" ? 8 : v.surface === "neige" ? 32 : v.surface === "glace" ? 64 : 16);
    return [id, a(temps, 1000), a(v.x), a(v.y), a(v.z), a(angleCourt(v.cap), 1000), a(v.tangage, 1000), a(v.roulis, 1000), a(v.vx), a(v.vz), a(v.braquage), f, a(v.derapage, 10), suivi ? suivi.tour : 0, a(suivi ? suivi.progression(v) : 0, 10)];
  }
  recevoir(e) {
    const ici = performance.now() / 1000, d = ici - e[1]; if (this.decalage === null || Math.abs(d - this.decalage) > 2) { this.decalage = d; this.tampon.length = 0; } else this.decalage = Math.min(d, this.decalage + 0.002);
    const t = this.tampon; if (t.length && e[1] <= t[t.length - 1][1]) return; t.push(e); if (t.length > 30) t.shift();
  }
  avancer(dt) {
    const t = this.tampon; if (!t.length) return; const m = performance.now() / 1000 - this.decalage - REGLAGES.reseau.retard; while (t.length > 2 && t[1][1] < m) t.shift();
    const a = t[0], b = t[1] || a, l = b[1] - a[1], k = l > 0 ? borner((m - a[1]) / l, 0, 1) : 1, plus = borner(m - b[1], 0, 0.35), M = i => melange(a[i], b[i], k);
    const capAv = this.cap; let x = M(2) + b[8] * plus, z = M(4) + b[9] * plus; const loin = Math.hypot(x - this.x, z - this.z) > 12, r = loin ? 1 : Math.min(1, dt * 22);
    this.x += this.vx * dt * (loin ? 0 : 1); this.z += this.vz * dt * (loin ? 0 : 1); this.x += (x - this.x) * r; this.z += (z - this.z) * r; this.y += (M(3) - this.y) * r;
    this.cap += angleCourt(a[5] + angleCourt(b[5] - a[5]) * k - this.cap) * r; this.tangage = M(6); this.roulis = M(7); this.vx = M(8); this.vz = M(9); this.braquage = M(10);
    const f = b[11]; this.frein = !!(f & 1); this.turbo = !!(f & 2); this.auSol = !!(f & 4); this.surface = f & 8 ? "sable" : f & 16 ? "herbe" : f & 32 ? "neige" : f & 64 ? "glace" : "asphalte"; this.derapage = b[12]; this.tour = b[13]; this.avancee = b[14];
    this.vitesse = this.vx * Math.sin(this.cap) + this.vz * Math.cos(this.cap); this.piste = Piste.situer(this.x, this.z, this.indice); this.indice = this.piste.i; this.route = Routes.situer(this.x, this.z); this.enneige = this.z < -760 ? Terrain.neige(this.x, this.z) : 0; this.humide = this.surface === "asphalte" ? (1 - Terrain.desert(this.x, this.z)) * (1 - this.enneige) * (this.z < -760 && Terrain.ville(this.x, this.z) > .5 ? .3 : 1) : 0; this.rotation = dt > 0 ? melange(this.rotation || 0, borner(angleCourt(this.cap - capAv) / dt, -3, 3), .2) : 0; this.effort = Math.abs(this.rotation * this.vitesse) / 14.7; this.inclinaison = borner(this.rotation * this.vitesse * .0042, -.078, .078); this.plongee = 0;
  }
}
