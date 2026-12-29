// Vie des menus : transition entre les écrans, petits sons, navigation au clavier et à la manette.
(() => {
  const { $ } = Interface, visible = e => !e.hidden && e.getClientRects().length > 0, son = () => window.JEU && JEU.son;
  const cadre = () => visible($("studio")) ? $("studio") : visible($("pause")) ? $("pause") : visible($("menu")) ? $("menu") : null; // l'écran où l'on navigue
  const cibles = c => [...c.querySelectorAll("button, input, select")].filter(e => !e.disabled && visible(e));

  // ---------- Sons ----------
  const sonne = (t, f) => { const s = son(); if (s) s.tic(t, f); };
  let survol = null; document.addEventListener("pointerover", e => { const b = e.pointerType === "mouse" && e.target.closest("button"); if (b && b !== survol && cadre() && cadre().contains(b)) sonne("survol"); survol = b || null; });
  document.addEventListener("click", e => { const b = e.target.closest("button"), c = cadre(); if (!b || !(c && c.contains(b)) && !b.closest("#menu, #pause, #studio, #roue")) return; if (son()) son().demarrer(); sonne(b.matches(".retour:not(.fort), #sortir, #quitterSalon") ? "retour" : b.matches(".fort") ? "depart" : "choix"); }, true);

  // ---------- Onglets des réglages ----------
  const onglets = [...document.querySelectorAll("[data-onglet]")], ouvrir = n => { for (const o of onglets) o.setAttribute("aria-selected", o.dataset.onglet === n); for (const p of document.querySelectorAll("[data-page]")) p.hidden = p.dataset.page !== n; };
  for (const o of onglets) o.onclick = () => ouvrir(o.dataset.onglet); ouvrir("image");

  // ---------- Navigation : la flèche va vers le bouton le plus proche dans sa direction ----------
  function aller(dx, dy) {
    const c = cadre(); if (!c) return; const l = cibles(c), a = l.includes(document.activeElement) ? document.activeElement : null; let but = null;
    if (!a) but = c.querySelector(".choix button[aria-pressed=true]") && visible(c.querySelector(".choix button[aria-pressed=true]")) ? c.querySelector(".choix button[aria-pressed=true]") : l.find(e => e.matches(".tuile")) || l.find(e => !e.matches(".retour")) || l[0];
    else { const r = a.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; let m = 1e9; for (const e of l) { if (e === a) continue; const q = e.getBoundingClientRect(), ex = dx ? q.x + q.width / 2 - x : Math.max(0, q.left - x, x - q.right), ey = dy ? q.y + q.height / 2 - y : Math.max(0, q.top - y, y - q.bottom), av = dx * ex + dy * ey; if (av < 6) continue; const n = av + 3 * (dx ? ey : ex); if (n < m) { m = n; but = e; } } }
    if (but) { but.focus({ focusVisible: true }); but.scrollIntoView({ block: "nearest" }); sonne("survol"); }
  }
  function retour() { if (visible($("studio"))) { $("fermerStudio").click(); return; } if (visible($("pause"))) return; const b = [...document.querySelectorAll("#menu .retour:not(.fort)")].find(visible); if (b) b.click(); }
  const FLECHES = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  addEventListener("keydown", e => { if (!cadre() || Radio.ouverte) return; const f = FLECHES[e.code], saisie = e.target.tagName === "INPUT" || e.target.tagName === "SELECT"; if (f && !(saisie && (f[0] || e.target.tagName === "SELECT"))) { e.preventDefault(); aller(...f); } else if (e.code === "Escape") { if (saisie) e.target.blur(); retour(); } else if (e.code === "Enter" && e.target.id === "code") $("rejoindre").click(); });
  let tenu = {}, prochain = 0; setInterval(() => { // manette : croix ou stick gauche, A pour valider, B pour revenir
    const m = navigator.getGamepads && [...navigator.getGamepads()].find(g => g && g.mapping === "standard"); if (!m) return; if (!cadre()) { tenu = { 0: true, 1: true }; return; }
    const p = i => m.buttons[i] && m.buttons[i].pressed, x = p(14) || m.axes[0] < -.55 ? -1 : p(15) || m.axes[0] > .55 ? 1 : 0, y = p(12) || m.axes[1] < -.55 ? -1 : p(13) || m.axes[1] > .55 ? 1 : 0, t = performance.now();
    if (x || y) { if (t > prochain) { aller(y ? 0 : x, y); prochain = t + (tenu.d ? 150 : 380); tenu.d = true; } } else { tenu.d = false; prochain = 0; }
    if (p(0) && !tenu[0]) { const a = document.activeElement; a && cadre().contains(a) ? a.click() : aller(1, 0); } if (p(1) && !tenu[1]) retour(); tenu[0] = p(0); tenu[1] = p(1);
  }, 60);

  // ---------- Compte à rebours : chaque chiffre frappe l'écran ----------
  new MutationObserver(() => { const c = $("compte"); c.classList.remove("coup"); if (c.textContent) { void c.offsetWidth; c.classList.add("coup"); } }).observe($("compte"), { childList: true });
})();
