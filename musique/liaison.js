/* La liaison entre la télé (jeu.js) et la fenêtre « Régie » (regie.js).
   Même ordinateur : BroadcastChannel. Autre ordinateur ou tablette : le réseau commun (net2.js), ouvert seulement si on le demande.
   Chaque côté répète son état entier (la télé son « ordre » numéroté, la régie son « suivi ») : un message perdu ou une page rechargée
   ne bloque donc jamais la partie. */
const nom = (code) => "villers-musique-regie-" + code, PREFIXE = "villers-musique-regie-";
const recu = (f) => (m) => { if (m && typeof m === "object") f(m); };

export function coteTele(code, surMessage) {
  const bc = new BroadcastChannel(nom(code)); let hub = null; const f = recu(surMessage); bc.onmessage = (e) => f(e.data);
  const L = { envoyer(m) { bc.postMessage(m); if (hub) hub.sendAll(m, true); },
    loin() { if (hub) return; hub = window.Net2Hub(code, { onJoin() {}, onLeave() {}, onStatus() {}, onMsg: (pid, m) => f(m) }, { prefix: PREFIXE }); try { sessionStorage.setItem("villers_regie_loin", code); } catch (e) { /* */ } } };
  try { if (sessionStorage.getItem("villers_regie_loin") === code) L.loin(); } catch (e) { /* */ } return L;
}
export function coteRegie(code, id, loin, surMessage) {
  const f = recu(surMessage);
  if (loin) { const l = window.Net2Link(code, id, { onMsg: f, onStatus() {}, onLink() {}, onRtt() {} }, { prefix: PREFIXE }); return { envoyer: (m) => l.send(m, true) }; }
  const bc = new BroadcastChannel(nom(code)); bc.onmessage = (e) => f(e.data); return { envoyer: (m) => bc.postMessage(m) };
}
