// Installation du jeu comme application (téléphone ou ordinateur). Sans effet si on ouvre index.html par double-clic.
(() => {
  if (!/^https?:$/.test(location.protocol) || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(e => console.warn("Mode hors ligne indisponible :", e.message));

  const bouton = document.getElementById("installer"), aide = document.getElementById("aideInstaller");
  const installee = navigator.standalone || matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (installee) return;
  let demande = null;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); demande = e; bouton.hidden = false; }); // Chrome, Edge, Brave, Samsung
  addEventListener("appinstalled", () => { bouton.hidden = aide.hidden = true; });
  if (apple) bouton.hidden = false; // sur iPhone, seul Safari peut installer, à la main
  bouton.onclick = async () => {
    if (demande) { demande.prompt(); await demande.userChoice; demande = null; bouton.hidden = true; }
    else aide.hidden = !aide.hidden;
  };
})();
