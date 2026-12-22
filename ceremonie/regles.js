/* La cérémonie : logique pure (déroulé, places, couple, livre d'or), sans écran ni 3D. Testée par « node --test ceremonie/tests/ ».
   Les textes sont écrits pour ce jeu : ni liturgie officielle, ni traduction de la Bible. Le ton est tendre ; on ne se moque ni de la foi,
   ni des sacrements, ni du célébrant. L'humour reste du côté des invités.
   Aucun prénom de vrai couple ici : {A}, {B} et {couple} sont remplis au moment de jouer. */

export const RANGS_TEL = 7, PAR_COTE = 3, PLACES_TEL = RANGS_TEL * PAR_COTE * 2;      // chaises proposées sur le téléphone : les premiers rangs
export const MAX_MOT = 140, MOTS_PAR_PERSONNE = 3, MOTS_MAX = 60;

/* qui : null (narration), "C" célébrant, "A" et "B" les mariés, "L" lecteur, "bebe". t = secondes depuis le début du chapitre. */
export const CHAPITRES = [
  { id: "cloches", titre: "Les cloches", duree: 11, lieu: "parvis", dire: [{ t: 0.8, texte: "Les cloches sonnent, la place se remplit." }, { t: 6.5, texte: "On ajuste les chapeaux, on cherche ses lunettes. Vite, à l’intérieur !" }] },
  { id: "portes", titre: "Les portes", duree: 9, lieu: "parvis", dire: [{ t: 0.6, texte: "Les portes s’ouvrent…" }] },
  { id: "entree", titre: "L’entrée", duree: 21, lieu: "nef", debout: true, dire: [{ t: 0.8, texte: "Tout le monde se lève : voici {couple}." }, { t: 10, texte: "Au quatrième rang, un chapeau cache déjà la moitié du chœur." }, { t: 15.5, texte: "Et tout le monde sourit." }] },
  { id: "accueil", titre: "L’accueil", duree: 13, lieu: "nef", dire: [{ t: 0.8, qui: "C", texte: "Bienvenue à toutes et à tous. Merci d’être venus, de tout près ou de très loin, entourer {couple}." }, { t: 7.2, qui: "C", texte: "Confions cette journée à Dieu, avec nos rires, nos souvenirs et ceux qui nous manquent." }] },
  { id: "lecture", titre: "La lecture", duree: 20, lieu: "nef", dire: [{ t: 0.8, qui: "L", texte: "Aimer, c’est laisser une lampe allumée pour l’autre, même les soirs de grand vent." }, { t: 5.8, qui: "L", texte: "C’est marcher côte à côte sur le sable, et ralentir quand l’un des deux fatigue." }, { t: 10.8, qui: "bebe", texte: "Areu !" }, { t: 12.6, texte: "Le plus jeune invité est tout à fait d’accord." }, { t: 16, qui: "L", texte: "C’est dire merci le soir, et recommencer le matin." }] },
  { id: "consentements", titre: "Les consentements", duree: 24, lieu: "nef", debout: true, dire: [{ t: 0.8, qui: "C", texte: "{A}, {B}, personne ne vous a poussés jusqu’ici, sauf l’amour. Dites-vous oui, devant Dieu et devant vos amis." }, { t: 7.2, qui: "A", texte: "Oui, {B}. Je te choisis, les jours de grand soleil comme les jours de crachin." }, { t: 12.4, qui: "B", texte: "Oui, {A}. Je te choisis, et notre porte restera toujours ouverte." }, { t: 18, qui: "C", texte: "Vos deux oui n’en font plus qu’un : vous voilà mariés !" }] },
  { id: "alliances", titre: "Les alliances", duree: 17, lieu: "nef", dire: [{ t: 0.8, qui: "C", texte: "Un anneau n’a ni début ni fin. Que ceux-ci gardent la mémoire de vos promesses." }, { t: 6.6, qui: "A", texte: "{B}, l’anneau est tout petit, ma promesse est très grande." }, { t: 11.4, qui: "B", texte: "{A}, chaque fois qu’il brillera, souviens-toi d’aujourd’hui." }] },
  { id: "benediction", titre: "La bénédiction", duree: 14, lieu: "nef", debout: true, dire: [{ t: 0.8, qui: "C", texte: "Seigneur, veille sur leur maison, sur leur table et sur tous ceux qui s’y assiéront." }, { t: 7.2, qui: "C", texte: "Donne-leur la patience, le rire et la paix." }, { t: 10.6, texte: "Un silence. Même les mouettes se taisent." }] },
  { id: "signature", titre: "La signature", duree: 11, lieu: "nef", dire: [{ t: 0.8, texte: "Une signature, puis une autre. La plume tremble un peu." }, { t: 5.8, texte: "Au fond de l’église, les pétales sont déjà prêts…" }] },
  { id: "sortie", titre: "La sortie", duree: 16, lieu: "parvis", fete: true, dire: [{ t: 0.6, texte: "Vive les mariés !" }, { t: 4, texte: "Pétales, bulles, cloche : à vous, sur vos téléphones !" }] },
  { id: "volee", titre: "À la volée", duree: 10, lieu: "parvis", fete: true, dire: [{ t: 0.6, texte: "Les cloches sonnent à la volée, on les entend jusqu’à la plage." }] },
  { id: "photo", titre: "La photo", duree: 12, lieu: "parvis", fete: true, dire: [{ t: 0.6, texte: "Tout le monde se serre… encore un peu… on ne bouge plus !" }, { t: 8, texte: "La mouette aussi est sur la photo." }] }
];
export const FLASH = 6.5; // seconde de la photo où l'image est prise
export const dureeTotale = () => CHAPITRES.reduce((s, c) => s + c.duree, 0);
export const numero = (id) => CHAPITRES.findIndex((c) => c.id === id);

/* ---------- déroulé : { i, t, pause } ; avancer() rend le nombre de chapitres franchis, fini() dit si c'est terminé ---------- */
export const creerDeroule = (i = 0) => ({ i: Math.max(0, Math.min(CHAPITRES.length - 1, i | 0)), t: 0, pause: false, fin: false });
export function avancer(D, dt) {
  if (D.pause || D.fin || !(dt > 0)) return 0; let n = 0; D.t += dt;
  while (!D.fin && D.t >= CHAPITRES[D.i].duree) { const reste = D.t - CHAPITRES[D.i].duree; if (D.i >= CHAPITRES.length - 1) { D.fin = true; D.t = CHAPITRES[D.i].duree; } else { D.i++; D.t = reste; n++; } }
  return n;
}
export function passer(D) { if (D.fin) return false; if (D.i >= CHAPITRES.length - 1) { D.fin = true; D.t = CHAPITRES[D.i].duree; return false; } D.i++; D.t = 0; return true; }
export function revenir(D) { if (D.t < 3 && D.i > 0) D.i--; D.t = 0; D.fin = false; }
export const chapitre = (D) => CHAPITRES[D.i];
export const progression = (D) => (CHAPITRES.slice(0, D.i).reduce((s, c) => s + c.duree, 0) + D.t) / dureeTotale();
/* la phrase à l'écran en ce moment (la dernière commencée), ou null */
export function replique(D) { const l = chapitre(D).dire.filter((x) => x.t <= D.t); const x = l[l.length - 1]; return x ? { ...x, n: l.length - 1 } : null; }

/* ---------- noms ---------- */
const voyelle = (n) => /^[aeiouyàâäéèêëîïôöûüœæ]/i.test(n || "");
/** noms = { A, B, couple } : remplit une phrase ; espaces insécables avant ? ! : ; et dans les guillemets. */
export const remplir = (texte, noms) => texte.replace(/\bde \{(\w+)\}/g, (_, k) => (voyelle(noms[k]) ? "d’" : "de ") + noms[k]).replace(/\{(\w+)\}/g, (_, k) => noms[k] ?? "").replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
/** Noms affichés : ceux du .env si le couple choisi est bien celui du .env, sinon les prénoms des amis ; « les mariés » s'il manque quelqu'un. */
export function nomsDuCouple(couple, amis, M) {
  const [a, b] = couple || [], prive = !!(M && M.actif && M.ids && M.ids.length === 2 && couple && a === M.ids[0] && b === M.ids[1]);
  const A = prive ? M.prenoms[0] : amis[a] && amis[a].nom, B = prive ? M.prenoms[1] : amis[b] && amis[b].nom;
  return A && B ? { A, B, couple: A + " et " + B, prive } : { A: A || "vous", B: B || "vous", couple: "les mariés", prive: false };
}
/** Personnages qu'on ne marie pas : César est un bébé, il reste sur les bancs. */
export const TROP_JEUNES = ["cesar"];
/** Couple proposé d'office : seulement s'il vient du .env ; sinon personne, c'est la télé qui choisit. */
export const couplePropose = (M, amis) => (M && M.actif && M.ids && M.ids.length === 2 && coupleValable(M.ids, amis) ? M.ids.slice() : [null, null]);
export const coupleValable = (c, amis) => !!(c && c[0] && c[1] && c[0] !== c[1] && amis[c[0]] && amis[c[1]] && !c.some((id) => TROP_JEUNES.includes(id)));
/** Choisir un ami : remplit la première place libre, ou retire celui qui y est déjà. */
export function choisir(couple, id) { const c = couple.slice(), k = c.indexOf(id); if (k >= 0) c[k] = null; else if (c[0] == null) c[0] = id; else c[1] = id; return c; }

/* ---------- places : { [numéro de chaise]: cle du joueur } ---------- */
export const placeValable = (n) => Number.isInteger(n) && n >= 0 && n < PLACES_TEL;
export function prendrePlace(places, cle, n) { if (!placeValable(n) || (places[n] && places[n] !== cle)) return false; quitterPlace(places, cle); places[n] = cle; return true; }
export function quitterPlace(places, cle) { for (const k in places) if (places[k] === cle) delete places[k]; }
export const placeDe = (places, cle) => { for (const k in places) if (places[k] === cle) return +k; return null; };
/* les invités s'assoient d'abord devant et près de l'allée ; un peu de désordre pour que les deux côtés se remplissent */
export const ORDRE = Array.from({ length: PLACES_TEL }, (_, i) => i).sort((a, b) => cout(a) - cout(b) || a - b);
function cout(i) { const r = Math.floor(i / (PAR_COTE * 2)), c = i % PAR_COTE; return r * 2 + c * 1.6; }
/** Assoit tout le monde : joueurs = [{ cle, char }], amis = identifiants pour compléter jusqu'à « total ». Rend { [chaise]: { cle?, char } }. */
export function asseoir(places, joueurs, amis, couple, total) {
  const r = {}, libres = () => ORDRE.find((n) => !r[n]), pris = new Set(couple.filter(Boolean)), assis = joueurs.filter((j) => !j.char || !couple.includes(j.char));
  for (const j of assis) { const n = placeDe(places, j.cle); if (n != null && !r[n]) r[n] = { cle: j.cle, char: j.char || null }; if (j.char) pris.add(j.char); }
  for (const j of assis) if (!Object.values(r).some((x) => x.cle === j.cle)) { const n = libres(); if (n != null) r[n] = { cle: j.cle, char: j.char || null }; }
  for (const id of amis) { if (Object.keys(r).length >= total) break; if (pris.has(id)) continue; const n = libres(); if (n == null) break; r[n] = { char: id }; pris.add(id); }
  return r;
}

/* ---------- livre d'or ---------- */
/** Texte d'un invité : une seule ligne, sans caractères de contrôle ni invisibles, 140 signes au plus. L'affichage se fait en texte, jamais en HTML. */
export const nettoyerMot = (t) => Array.from(String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, " ").replace(/\s+/g, " ").trim()).slice(0, MAX_MOT).join("").trim();
export const creerLivre = () => ({ n: 0, mots: [] });
export function ecrire(L, auteur, texte) {
  const t = nettoyerMot(texte); if (!t) return { ok: false, raison: "vide" };
  if (L.mots.filter((m) => m.cle === auteur.cle).length >= MOTS_PAR_PERSONNE) return { ok: false, raison: "assez" }; if (L.mots.length >= MOTS_MAX) return { ok: false, raison: "plein" };
  const mot = { id: ++L.n, cle: auteur.cle, char: auteur.char || null, nom: String(auteur.nom || "Invité").slice(0, 20), couleur: auteur.couleur || null, texte: t }; L.mots.push(mot); return { ok: true, mot };
}
export function effacer(L, id) { const k = L.mots.findIndex((m) => m.id === id); if (k < 0) return false; L.mots.splice(k, 1); return true; }
export function toutEffacer(L) { L.mots.length = 0; }

/* ---------- gestes des téléphones : pas plus d'un toutes les 120 ms par personne ---------- */
export const GESTES = ["petales", "bulles", "cloche"];
export function gesteAccepte(vus, cle, geste, maintenant, fete) { if (!fete || !GESTES.includes(geste)) return false; if (maintenant - (vus[cle] ?? -1e9) < 120) return false; vus[cle] = maintenant; return true; }
