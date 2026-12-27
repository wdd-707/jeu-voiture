// Clavier, boutons tactiles et manette, réunis en une seule liste d'actions.
const Commandes = (() => {
  // On lit la position de la touche (KeyW, KeyA...), pas la lettre :
  // cela donne ZQSD sur un clavier AZERTY et WASD sur un QWERTY.
  const TOUCHES = {
    ArrowUp: "avancer", KeyW: "avancer",
    ArrowDown: "reculer", KeyS: "reculer",
    ArrowLeft: "gauche", KeyA: "gauche",
    ArrowRight: "droite", KeyD: "droite",
    Space: "main", ShiftLeft: "turbo", ShiftRight: "turbo", KeyN: "turbo", KeyV: "regarder"
  };
  const appuis = new Set(); // touches et doigts actuellement appuyés, sous la forme "source:action"

  const ecouteurs = {}; // touches à effet unique : pause, vue, son...
  const actif = action => [...appuis].some(a => a.endsWith(":" + action));

  addEventListener("keydown", e => {
    const action = TOUCHES[e.code];
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === "INPUT") return;
    if (!e.repeat && ecouteurs[e.code]) ecouteurs[e.code]();
    if (!action || !api.enJeu) return;
    e.preventDefault();
    appuis.add(e.code + ":" + action);
  });
  addEventListener("keyup", e => appuis.delete(e.code + ":" + TOUCHES[e.code]));

  const toutRelacher = () => {
    appuis.clear();
    document.querySelectorAll("#boutons .appuye").forEach(b => b.classList.remove("appuye"));
  };
  addEventListener("blur", toutRelacher);
  document.addEventListener("visibilitychange", () => { if (document.hidden) toutRelacher(); });

  document.querySelectorAll("#boutons button").forEach(bouton => {
    const nom = id => "doigt" + id + ":" + bouton.dataset.action;
    bouton.addEventListener("pointerdown", e => {
      e.preventDefault();
      bouton.setPointerCapture(e.pointerId);
      appuis.add(nom(e.pointerId));
      bouton.classList.add("appuye");
    });
    const relacher = e => { appuis.delete(nom(e.pointerId)); bouton.classList.remove("appuye"); };
    bouton.addEventListener("pointerup", relacher);
    bouton.addEventListener("pointercancel", relacher);
    bouton.addEventListener("contextmenu", e => e.preventDefault());
  });

  // Ce que la voiture doit faire. La direction au clavier est progressive.
  function lire() {
    const c = { gaz: +actif("avancer"), frein: +actif("reculer"), direction: actif("gauche") - actif("droite"), main: actif("main"), turbo: actif("turbo") };
    const m = navigator.getGamepads && [...navigator.getGamepads()].find(g => g && g.mapping === "standard");
    if (m) {
      const x = Math.abs(m.axes[0]) > 0.12 ? -m.axes[0] : 0; if (x) c.direction = Math.sign(x) * Math.pow(Math.abs(x), 1.4);
      c.gaz = Math.max(c.gaz, m.buttons[7].value); c.frein = Math.max(c.frein, m.buttons[6].value); c.main ||= m.buttons[1].pressed; c.turbo ||= m.buttons[0].pressed;
      for (const [n, code] of [[2, "KeyR"], [3, "KeyC"], [9, "Escape"]]) { const p = m.buttons[n].pressed; if (p && !avant[n] && ecouteurs[code]) ecouteurs[code](); avant[n] = p; }
    }
    return c;
  }
  const avant = {}, api = { lire, enJeu: false, quand: (code, f) => { ecouteurs[code] = f; }, toutRelacher };

  // ---------- Regard libre : tourner autour de la voiture ----------
  // Pavé tactile (glisser à deux doigts), souris ou doigt sur l'écran (glisser), manette (stick droit), touche V (vue de l'avant).
  // Dès qu'on lâche, la caméra revient toute seule à sa place.
  const regard = { a: 0, h: 0, tenu: false, defile: 0 }, zone = document.getElementById("jeu"); let doigt = null, px = 0, py = 0;
  const tourner = (dx, dy, k) => { regard.a = angleCourt(regard.a - dx * k); regard.h = borner(regard.h + dy * k * .7, -.12, 1.05); };
  zone.addEventListener("pointerdown", e => { if (!api.enJeu || doigt !== null) return; doigt = e.pointerId; px = e.clientX; py = e.clientY; zone.setPointerCapture(doigt); });
  zone.addEventListener("pointermove", e => { if (e.pointerId !== doigt) return; regard.tenu = true; tourner(e.clientX - px, e.clientY - py, .0062); px = e.clientX; py = e.clientY; });
  const lacher = e => { if (e.pointerId === doigt) { doigt = null; regard.tenu = false; } }; for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) zone.addEventListener(t, lacher);
  zone.addEventListener("contextmenu", e => e.preventDefault());
  addEventListener("wheel", e => { // sans cela, glisser à deux doigts ferait « page précédente » dans le navigateur
    if (!api.enJeu || e.target.closest(".volet")) return; e.preventDefault(); if (e.ctrlKey) return; const u = e.deltaMode ? 16 : 1; tourner(-borner(e.deltaX * u, -120, 120), -borner(e.deltaY * u, -120, 120), .0052); regard.defile = .8;
  }, { passive: false });
  api.regard = dt => { // appelé à chaque image
    const m = navigator.getGamepads && [...navigator.getGamepads()].find(g => g && g.mapping === "standard"), x = m && Math.abs(m.axes[2]) > .15 ? m.axes[2] : 0, y = m && Math.abs(m.axes[3]) > .15 ? m.axes[3] : 0, V = actif("regarder"), vers = (a, h, v) => { const k = 1 - Math.exp(-dt * v); regard.a += angleCourt(a - regard.a) * k; regard.h += (h - regard.h) * k; };
    regard.defile = Math.max(0, regard.defile - dt); if (V) vers(Math.PI, .02, 9); else if (x || y) vers(-x * Math.PI, borner(y * .9, -.12, 1), 8); else if (!regard.tenu && !regard.defile) { vers(0, 0, 3.6); if (Math.abs(regard.a) + Math.abs(regard.h) < .002) regard.a = regard.h = 0; }
    return regard;
  };
  return api;
})();
