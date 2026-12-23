/* Retour au menu des jeux, commun à tous les écrans télé.
   <script src="../commun/menu.js" data-jeu="kart"></script>
   Le jeu peut définir window.VILLERS_ETAT = () => "salle" | "menu" | "jeu" :
   - "salle" (salle d'attente) : bouton visible ; Échap ramène au menu ;
   - "menu" (choix du circuit, résultats…) : bouton visible ; Échap est laissé au jeu ;
   - "jeu" (partie en cours) : bouton caché ; la touche Origine (Home) demande confirmation.
   Sans VILLERS_ETAT, le jeu est considéré en salle d'attente. */
(function () {
  const script = document.currentScript, jeu = script && script.dataset.jeu;
  if (jeu) try { localStorage.setItem("villers_dernier", jeu); } catch (e) {}
  // salon (commun/salon.js) : la télé annonce son jeu, les téléphones déjà connectés la suivent sans rescanner
  if (jeu && window.VillersSalon) window.VillersSalon.ecran(jeu);
  const accueil = new URL("../", script ? script.src : location.href).href;
  // jeu ouvert depuis la balade : on y retourne, à l'endroit où l'on était
  const balade = !!(window.VillersSalon && jeu !== "villers" && window.VillersSalon.retour() === "villers"), rentrer = () => { if (balade) window.VillersSalon.rentrer(); else location.href = accueil; };
  const etat = () => { try { return (window.VILLERS_ETAT && window.VILLERS_ETAT()) || "salle"; } catch (e) { return "salle"; } };
  function partir() {
    if (etat() === "jeu" && !confirm(balade ? "Quitter la partie en cours et revenir à la balade ?" : "Quitter la partie en cours et revenir au menu des jeux ?")) return;
    rentrer();
  }
  const css = document.createElement("style");
  css.textContent = "#villers-menu{position:fixed;left:14px;top:14px;z-index:99999;display:flex;align-items:center;gap:8px;padding:10px 18px 10px 14px;border:0;border-radius:999px;background:rgba(10,20,40,.55);color:#fff;font:800 18px/1 system-ui,sans-serif;cursor:pointer;backdrop-filter:blur(4px);box-shadow:0 3px 10px #0004;transition:opacity .2s,transform .1s}"
    + "#villers-menu:hover,#villers-menu:focus-visible{background:rgba(10,20,40,.85);outline:3px solid #ffcc00}#villers-menu:active{transform:scale(.96)}#villers-menu.cache{opacity:0;pointer-events:none}#villers-menu small{opacity:.6;font-weight:600;font-size:13px}"
    + "#villers-alerte{position:fixed;left:50%;bottom:4vh;transform:translateX(-50%);z-index:99999;width:max-content;max-width:88vw;padding:16px 28px;border-radius:18px;background:#8f1d14;color:#fff;font:800 clamp(20px,1.7vw,32px)/1.3 system-ui,sans-serif;text-align:center;box-shadow:0 6px 24px #0008}#villers-alerte[hidden]{display:none}";
  const b = document.createElement("button");
  b.id = "villers-menu"; b.type = "button"; b.title = "Revenir au menu des jeux (Échap depuis la salle d'attente)";
  b.innerHTML = "<span aria-hidden=true>⌂</span> " + (balade ? "Retour à la balade" : "Menu des jeux") + " <small>Échap</small>";
  b.addEventListener("click", partir);
  // serveur local arrêté par mégarde (fenêtre noire fermée) : on le dit, la partie reprend dès qu'il est relancé
  const alerte = document.createElement("div"); alerte.id = "villers-alerte"; alerte.setAttribute("role", "status"); alerte.hidden = true;
  alerte.textContent = "Le serveur des jeux ne répond plus. Relance « Lancer Villers Jeux » : tout reprendra tout seul.";
  const poser = () => { document.head.appendChild(css); document.body.append(b, alerte); };
  if (document.body) poser(); else addEventListener("DOMContentLoaded", poser);
  setInterval(() => { const e = etat(); b.classList.toggle("cache", e === "jeu"); b.querySelector("small").hidden = e !== "salle"; alerte.hidden = !(window.VillersReseau && window.VillersReseau.perdu()); }, 300);
  // phase de capture : on lit l'état AVANT que le jeu ne traite la touche (sinon Échap « partie → salle » enchaînerait sur « salle → menu »)
  addEventListener("keydown", (e) => {
    if (e.repeat || e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.code === "Home") { e.preventDefault(); partir(); }
    else if (e.code === "Escape" && etat() === "salle") { e.preventDefault(); e.stopImmediatePropagation(); rentrer(); }
  }, true);
})();
