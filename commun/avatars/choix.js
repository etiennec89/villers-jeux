// Quels visages 3D pour les amis : les nouveaux avatars (commun/avatars/) ou les anciens modèles (kart/pilotes/<id>.glb) ?
//
// Pour changer le choix de TOUT LE MONDE, modifier ces deux lignes puis enregistrer dans git :
export const PAR_DEFAUT = "nouveaux";              // "nouveaux" ou "anciens"
export const PAR_AMI = { /* lucie: "anciens" */ };  // exceptions, ami par ami
//
// Sans toucher au code : le bouton « Personnages » du menu d'accueil règle la même chose, pour ce navigateur seulement.
// La télé envoie son choix aux téléphones (commun/salon.js) : ils montrent les mêmes visages qu'elle.
// Pour un essai rapide : ?anciens=1 (ou ?anciens=0) dans l'adresse d'un jeu l'emporte sur tout.
// Arrivés après les anciens modèles (décembre 2026) : ils n'existent qu'en nouveau style, quel que soit le réglage.
export const SANS_ANCIEN = new Set(["alice", "blandine", "juliette", "arnaudc", "solene", "thomas", "emeric"]);
const CLE = "villers_visages", VALIDES = ["nouveaux", "anciens"], bon = (v) => (VALIDES.includes(v) ? v : null);

/** Choix gardé dans ce navigateur : { tous: "nouveaux" | "anciens" | null, amis: { id: … } } */
export function lire() {
  let v = null; try { v = JSON.parse(localStorage.getItem(CLE)); } catch (e) { /* hors navigateur, navigation privée, texte abîmé */ }
  const amis = {}; if (v && v.amis && typeof v.amis === "object") for (const [id, s] of Object.entries(v.amis)) if (bon(s)) amis[id] = s;
  return { tous: bon(v && v.tous), amis };
}
const garder = (c) => { try { if (!c.tous && !Object.keys(c.amis).length) localStorage.removeItem(CLE); else localStorage.setItem(CLE, JSON.stringify(c)); } catch (e) { /* navigation privée */ } };

/** Style à utiliser pour un ami : adresse, puis choix du menu (ami, tous), puis réglage du dépôt (ami, tous). */
export function style(id, adresse = typeof location === "undefined" ? "" : location.search) {
  if (SANS_ANCIEN.has(id)) return "nouveaux";
  const q = new URLSearchParams(adresse); if (q.has("anciens")) return q.get("anciens") === "0" ? "nouveaux" : "anciens";
  const c = lire(); return c.amis[id] || c.tous || bon(PAR_AMI[id]) || bon(PAR_DEFAUT) || "nouveaux";
}
/** Portrait 2D assorti : nouvel avatar, ou portrait d'origine d'Etienne (Calvin, le robot, n'a que celui-là). */
const NOUVEAUX = new URL("portraits/", import.meta.url).href, ANCIENS = new URL("../../kart/persos/", import.meta.url).href;
export const portrait2D = (id, adresse) => (id !== "calvin" && style(id, adresse) === "nouveaux" ? NOUVEAUX : ANCIENS) + id + ".webp";
/** Même style pour tous ; efface les exceptions. */
export function choisirTous(s) { if (bon(s)) garder({ tous: s, amis: {} }); }
export function choisirAmi(id, s) { if (!bon(s)) return; const c = lire(); c.amis[id] = s; garder(c); }
/** Revient au réglage du dépôt. */
export function oublier() { garder({ tous: null, amis: {} }); }
