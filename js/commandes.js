// Clavier, boutons tactiles et manette, réunis en une seule liste d'actions.
const Commandes = (() => {
  // On lit la position de la touche (KeyW, KeyA...), pas la lettre :
  // cela donne ZQSD sur un clavier AZERTY et WASD sur un QWERTY.
  const TOUCHES = {
    ArrowUp: "avancer", KeyW: "avancer",
    ArrowDown: "reculer", KeyS: "reculer",
    ArrowLeft: "gauche", KeyA: "gauche",
    ArrowRight: "droite", KeyD: "droite",
    Space: "main", ShiftLeft: "turbo", ShiftRight: "turbo", KeyN: "turbo"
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
  return api;
})();
