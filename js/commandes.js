// Clavier et boutons tactiles, réunis en une seule liste d'actions.
const Commandes = (() => {
  // On lit la position de la touche (KeyW, KeyA...), pas la lettre :
  // cela donne ZQSD sur un clavier AZERTY et WASD sur un QWERTY.
  const TOUCHES = {
    ArrowUp: "avancer", KeyW: "avancer",
    ArrowDown: "reculer", KeyS: "reculer",
    ArrowLeft: "gauche", KeyA: "gauche",
    ArrowRight: "droite", KeyD: "droite",
    Space: "frein", KeyR: "recommencer"
  };
  const appuis = new Set(); // touches et doigts actuellement appuyés, sous la forme "source:action"

  const actif = action => [...appuis].some(a => a.endsWith(":" + action));

  addEventListener("keydown", e => {
    const action = TOUCHES[e.code];
    if (!action || e.ctrlKey || e.metaKey || e.altKey) return;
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

  return { actif };
})();
