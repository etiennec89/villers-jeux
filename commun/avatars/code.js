/* Code court d'un avatar : ce que le créateur (createur.html) écrit, et ce qu'un jeu relit.

   decoder(code) → fiche pour creerAvatar(fiche), ou null si le code est faux (lettre de contrôle)
   encoder(choix) → "V1…"        choix : { base: "etienne" | "", peau: 3, coiffure: 7, … }   0 ou absent = comme la fiche de départ
   lire(code) → choix            CHAMPS : ce qu'on peut régler, dans l'ordre du code

   Un caractère par champ (0-9, A-Z). On n'ajoute des champs et des options qu'À LA FIN : les codes déjà donnés restent valables. */
import { FICHES } from "./fiches.js";

const COULEURS = ["#f6f3ec", "#26262b", "#6b7079", "#232f54", "#2154cf", "#5aa7d6", "#1f7f86", "#27502f", "#7f9b55", "#f0b91c", "#ee7f2d", "#cf2f3b", "#7a2136", "#ee7fb0", "#7a5bb0", "#7a4a2c", "#dccdb6"];
const nu = (v, n) => ({ v, n });
export const CHAMPS = [
  { id: "base", nom: "Point de départ", base: Object.keys(FICHES).slice(0, 34) },
  { id: "peau", nom: "Peau", onglet: "tete", couleurs: ["#fbdcc6", "#f8cdb2", "#f6c9a8", "#eebb92", "#e3a878", "#cf9263", "#b87a4c", "#9c6340", "#8a5636", "#673d27"], met: (f, v) => { f.peau = v; delete f.joues; } },
  { id: "tete", nom: "Forme", onglet: "tete", options: [nu("ronde", "Ronde"), nu("ovale", "Ovale"), nu("longue", "Longue"), nu("carree", "Carrée"), nu("coeur", "Cœur")], met: (f, v) => { f.tete = v; } },
  { id: "larg", nom: "Largeur", onglet: "tete", options: [nu(.93, "Fine"), nu(1, "Normale"), nu(1.05, "Large")], met: (f, v) => { f.larg = v; } },
  { id: "nez", nom: "Nez", onglet: "tete", options: [nu("petit", "Petit"), nu("rond", "Rond"), nu("droit", "Droit"), nu("long", "Long"), nu("retrousse", "Retroussé"), nu("large", "Large")], met: (f, v) => { f.nez = [v, 1]; } },
  { id: "peps", nom: "Joues", onglet: "tete", options: [nu([.25, 0], "Discrètes"), nu([.75, 0], "Roses"), nu([.5, .8], "Taches de rousseur")], met: (f, v) => { f.rose = v[0]; f.rousseur = v[1]; } },
  { id: "coiffure", nom: "Coiffure", onglet: "cheveux", options: [["courte", "Courte"], ["sage", "Sage"], ["ebouriffee", "Ébouriffée"], ["houppe", "Houppe"], ["degarnie", "Dégarnie"], ["rasee", "Rasée"], ["rideau", "Rideau"], ["degrade", "Dégradé"], ["boucles_courtes", "Boucles courtes"], ["boucles", "Boucles"], ["boucles_folles", "Boucles folles"], ["boucles_volume", "Gros volume"], ["boucles_longues", "Boucles longues"], ["criniere", "Crinière"], ["carre", "Carré"], ["frange", "Frange"], ["mi_longue", "Mi-longue"], ["mi_longue_ondulee", "Mi-longue ondulée"], ["longue_raide", "Longue raide"], ["longue_ondulee", "Longue ondulée"], ["longue_souple", "Longue souple"], ["chignon", "Chignon"], ["chignon_flou", "Chignon flou"], ["queue", "Queue de cheval"], ["chauve", "Sans cheveux"]].map((x) => nu(...x)), met: (f, v) => { f.coiffure = v; } },
  { id: "cheveux", nom: "Couleur", onglet: "cheveux", couleurs: ["#1c1517", "#33231a", "#4f2a1b", "#6b4128", "#8d5a34", "#a97f4c", "#d2a45c", "#ead08f", "#c0692c", "#8f3a1f", "#8f8b86", "#e6e2da", "#d65f94", "#3f7fc4", "#3f9a6c"], met: (f, v) => { f.cheveux = v; delete f.meches; if (f.couleurs) delete f.couleurs.racines; if (f.sourcils) delete f.sourcils.couleur; if (f.barbe) delete f.barbe.couleur; } },
  { id: "barbe", nom: "Barbe", onglet: "cheveux", options: [nu(null, "Aucune"), nu({ type: "courte", densite: .5, moustache: .012 }, "De trois jours"), nu({ type: "complete", densite: .88, moustache: .018 }, "Barbe"), nu({ type: "bouc", densite: 1, moustache: .012 }, "Bouc"), nu({ type: "bouc_court", densite: .9, moustache: .016 }, "Petit bouc"), nu({ type: "moustache", densite: .9, moustache: .02 }, "Moustache")], met: (f, v) => { f.barbe = v && { ...v }; } },
  { id: "yeux", nom: "Yeux", onglet: "visage", couleurs: ["#3f2616", "#5a3a22", "#8a6a34", "#5d7a45", "#3f8a78", "#4f7fa8", "#6d8394"], met: (f, v) => { f.yeux.couleur = v; } },
  { id: "regard", nom: "Regard", onglet: "visage", options: [nu({ taille: 1, ouvert: 1 }, "Simple"), nu({ taille: 1.14, ouvert: 1 }, "Grand"), nu({ taille: 1, ouvert: .8 }, "Malicieux"), nu({ taille: 1.06, ouvert: 1, cils: 1 }, "Avec cils"), nu({ taille: 1, ouvert: .84, cils: 1, incline: .08 }, "En amande")], met: (f, v) => { f.yeux = { couleur: f.yeux.couleur, ...v }; } },
  { id: "sourcils", nom: "Sourcils", onglet: "visage", options: [nu({ ep: .011 }, "Fins"), nu({ ep: .017 }, "Normaux"), nu({ ep: .024 }, "Épais"), nu({ ep: .021, angle: .2, arque: .55 }, "Froncés"), nu({ ep: .015, haut: .01 }, "Étonnés")], met: (f, v) => { f.sourcils = { couleur: f.sourcils.couleur, ...v }; if (!f.sourcils.couleur) delete f.sourcils.couleur; } },
  { id: "bouche", nom: "Bouche", onglet: "visage", options: [nu("douce", "Douce"), nu("coin", "En coin"), nu("dents", "Sourire"), nu("large", "Grand sourire"), nu("rire", "Rire"), nu("droite", "Sérieuse")], met: (f, v) => { f.bouche = { ...f.bouche, type: v }; } },
  { id: "levres", nom: "Lèvres", onglet: "visage", options: [nu(null, "Naturelles"), nu("#cf7a6c", "Rosées"), nu("#c23b4a", "Rouges"), nu("#8c2f45", "Prune")], met: (f, v) => { f.bouche = { ...f.bouche, levres: v }; if (!v) delete f.bouche.levres; } },
  { id: "lunettes", nom: "Lunettes", onglet: "visage", options: [nu(null, "Aucune"), nu("rondes", "Rondes"), nu("pantos", "Arrondies"), nu("rectangle", "Rectangles"), nu("demi", "Demi-lunes")], met: (f, v) => { f.lunettes = v && [v, (f.lunettes && f.lunettes[1]) || "#26262a"]; } },
  { id: "monture", nom: "Monture", onglet: "visage", couleurs: ["#26262a", "#b9bcc0", "#d9a43a", "#7a4526", "#2c4a86", "#a5283a"], si: (f) => f.lunettes, met: (f, v) => { if (f.lunettes) f.lunettes = [f.lunettes[0], v, f.lunettes[2]]; } },
  { id: "tenue", nom: "Tenue", onglet: "tenue", options: [["tshirt", "T-shirt"], ["chemise", "Chemise"], ["chemise_courte", "Chemisette"], ["chemise_retroussee", "Manches roulées"], ["chemise_ballon", "Chemise ballon"], ["robe", "Robe à fleurs"], ["pull_rond", "Pull"], ["pull_col", "Pull à col"], ["pull_torsade", "Pull torsadé"], ["col_roule", "Col roulé"], ["sweat", "Sweat"], ["parka", "Parka"], ["blouson", "Blouson"], ["costume", "Costume"], ["blazer", "Blazer"], ["gilet", "Gilet"], ["veste_ouverte", "Veste ouverte"], ["marin", "Marin"], ["peignoir", "Peignoir"]].map((x) => nu(...x)), met: (f, v) => { f.tenue.haut = v; f.plus = f.plus.filter((n) => TETE.test(n)); if (f.corps === "bebe") { f.corps = "droit"; f.taille = .9; f.tenue.pieds = ["basket", "#f2efe8"]; } } },
  { id: "haut", nom: "Couleur du haut", onglet: "tenue", couleurs: COULEURS, met: (f, v) => { f.tenue.c = v; delete f.tenue.col; delete f.tenue.revers; } },
  { id: "dedans", nom: "Dessous", onglet: "tenue", couleurs: COULEURS, si: (f) => /costume|blazer|gilet|veste|parka|marin|blouse_ouverte/.test(f.tenue.haut), met: (f, v) => { f.tenue.dedans = v; } },
  { id: "bas", nom: "Bas", onglet: "tenue", couleurs: COULEURS, si: (f) => f.tenue.haut !== "robe", met: (f, v) => { f.tenue.bas = v; } },
  { id: "corps", nom: "Silhouette", onglet: "tenue", options: [nu("droit", "Droite"), nu("cintre", "Cintrée")], met: (f, v) => { f.corps = v; } },
  { id: "chapeau", nom: "Chapeau", onglet: "extras", options: [nu(null, "Aucun"), nu("beret", "Béret"), nu("bob", "Bob"), nu("paille", "Paille"), nu("casque", "Casque")], met: (f, v) => { f.chapeau = v && [v, { beret: "#1d2742", bob: "#f0b91c", paille: "#e6c987", casque: "#dfe6ee" }[v]]; } },
  { id: "teinte", nom: "Couleur du chapeau", onglet: "extras", couleurs: COULEURS, si: (f) => f.chapeau, met: (f, v) => { if (f.chapeau) f.chapeau = [f.chapeau[0], v]; } },
  { id: "bijou", nom: "Boucles d'oreilles", onglet: "extras", options: [nu(null, "Aucune"), nu("oreille_creoles", "Créoles"), nu("oreille_perles", "Perles"), nu("oreille_fleurs", "Fleurs")], met: (f, v) => { f.plus = f.plus.filter((n) => !/^oreille/.test(n)); if (v) f.plus.push(v); } },
  { id: "objet", nom: "Objet fétiche", onglet: "extras", options: [["violon", "Violon"], ["guitare", "Guitare"], ["boussole", "Boussole"], ["carnet", "Carnet"], ["casque", "Casque"], ["planche", "Planche"], ["partition", "Partition"], ["pinceau", "Pinceau"], ["carte", "Carte"], ["parchemin", "Parchemin"], ["cafe", "Café"], ["ordinateur", "Ordinateur"], ["yaourts", "Yaourts"], ["appareil", "Appareil photo"], ["bouquet", "Bouquet"], ["glace", "Glace"], ["moulin", "Moulin à vent"], ["seau", "Seau"], ["ballon", "Ballon"], ["crepe", "Crêpe"], ["bocal", "Bocal"], ["coquillage", "Coquillage"], ["cerf_volant", "Cerf-volant"]].map((x) => nu(...x)), met: (f, v) => { f.objet = v; } }
];
const TETE = /^(oreille|lunettes|ecouteur)/, A = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ", V = "V1";
const INVITE = { tete: "ovale", peau: "#eebb92", coiffure: "courte", cheveux: "#4f2a1b", yeux: { couleur: "#5a3a22" }, sourcils: { ep: .017 }, nez: ["rond", 1], bouche: { type: "dents" }, tenue: { haut: "tshirt", c: "#cf2f3b", bas: "#232f54", pieds: ["basket", "#f2efe8"] }, objet: "ballon" };
export const nombre = (c) => (c.base || c.couleurs || c.options).length;
const controle = (s) => { let k = 7; for (const x of s) k = (k * 31 + A.indexOf(x) + 1) % 1009; return A[k % 36]; };

export function encoder(choix) {
  let s = CHAMPS.map((c) => A[c.id === "base" ? c.base.indexOf(choix.base) + 1 : Math.min(nombre(c), Math.max(0, choix[c.id] | 0))]).join("").replace(/0+$/, "");
  return V + s + controle(s);
}
export function lire(code) {
  const t = String(code || "").toUpperCase().replace(/[^0-9A-Z]/g, ""), s = t.slice(2, -1); if (t.length < 3 || !t.startsWith(V) || s.length > CHAMPS.length || controle(s) !== t.at(-1)) return null;
  const choix = {}; for (let i = 0; i < s.length; i++) { const c = CHAMPS[i], k = A.indexOf(s[i]); if (k > nombre(c)) return null; if (k) choix[c.id] = c.id === "base" ? c.base[k - 1] : k; } return choix;
}
export function appliquer(choix) {
  const f = JSON.parse(JSON.stringify(FICHES[choix.base] || INVITE)); f.plus = f.plus || []; f.yeux = f.yeux || {}; f.sourcils = f.sourcils || {};
  for (const c of CHAMPS) { const k = choix[c.id]; if (c.met && k) c.met(f, c.couleurs ? c.couleurs[k - 1] : c.options[k - 1].v); } return f;
}
export const decoder = (code) => { const c = lire(code); return c && appliquer(c); };
