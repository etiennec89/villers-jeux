// La chasse au trésor, en calcul pur (testable sous node ; l'heure t est en secondes, donnée par l'appelant).
//   PARCOURS                       12 parcours tirés de la banque d'énigmes, toujours les mêmes (4 courts, 4 moyens, 4 longs)
//   demarrer(parcours, t, depart)  une équipe commence ; « depart » décale l'ordre des étapes pour que les équipes ne se suivent pas
//   chercher(c, p, cle, t)         un joueur fouille en p : la bonne cachette donne un médaillon (une lettre) et l'énigme suivante
//   demanderIndice(c, t)           deux indices écrits, puis le thermomètre, puis le point sur le plan
//   essayerMot(c, mot)             les lettres remises en ordre disent où est le coffre ; ouvrir(c, p, cle) l'ouvre
//   valider(objet)                 met au propre une chasse faite dans l'éditeur (ou importée) : { chasse, erreurs }
import { ENIGMES } from "./enigmes.js";
import { MONDE, tirage, lieuDe } from "./plan.js";

export const RAYON = 3.6, AIDES = [20, 45, 75, 105], COUT = 10, POINTS = 100, MAX_ETAPES = 12;
const long = (l) => l.reduce((s, p, i) => (i ? s + Math.hypot(p.x - l[i - 1].x, p.z - l[i - 1].z) : 0), 0);

// ---- les 12 parcours
const FICHES = [
  ["Le trésor en pantoufles", "MIEL", "court"], ["Le tour du clocher", "VENT", "court"], ["Café, beurre, sucre", "BOIS", "court"], ["La miette du chien", "LUNE", "court"],
  ["Le secret du marchand de glaces", "SABLE", "moyen"], ["La mouette a tout vu", "PHARE", "moyen"], ["Du vent dans les rayures", "GALET", "moyen"], ["Sel et crêpes", "DIGUE", "moyen"],
  ["D'un bout du monde à l'autre", "VOILES", "long"], ["Le carnet du naufragé", "MARINE", "long"], ["Le grand tour des mouettes", "CABINE", "long"], ["À cheval sur la ligne zéro", "BALADE", "long"]
];
const GENRES = { court: { zones: ["place", "centre"], de: 110, a: 330 }, moyen: { zones: ["place", "centre", "digue", "plage"], de: 380, a: 720 }, long: { zones: ["place", "centre", "digue", "plage", "falaises", "marais"], de: 800, a: 1500 } };
const COFFRES = { court: ["marche", "atelier", "garage"], moyen: ["manege", "chateaux", "kiosque"], long: ["durenne", "meridien", "casino"] };
function tirer() {
  const usage = {}, depart = lieuDe("eglise");
  return FICHES.map(([titre, mot, genre], n) => {
    const g = GENRES[genre], al = tirage(700 + n * 31), choix = ENIGMES.filter((e) => g.zones.includes(e.zone)); let mieux = null;
    for (let k = 0; k < 400; k++) {
      const reste = choix.map((e) => ({ e, v: al() + (usage[e.id] || 0) * 0.45 })).sort((a, b) => a.v - b.v).map((x) => x.e), l = [];
      for (const e of reste) if (l.length < mot.length && l.every((q) => Math.hypot(q.x - e.x, q.z - e.z) > 17)) l.push(e);
      if (l.length < mot.length || genre === "long" && !l.some((e) => /falaises|marais/.test(e.zone))) continue;
      const ordre = []; let p = depart; while (l.length) { l.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); p = l.splice(l.length > 1 && al() < 0.3 ? 1 : 0, 1)[0]; ordre.push(p); }
      const c = COFFRES[genre].map(lieuDe).filter((q) => ordre.every((e) => Math.hypot(e.x - q.x, e.z - q.z) > 8)); if (!c.length) continue; const coffre = c[Math.floor(al() * c.length)];
      const longueur = long([depart, ...ordre, coffre]), faux = Math.max(0, g.de - longueur, longueur - g.a); if (!mieux || faux < mieux.faux) mieux = { faux, ordre, coffre, longueur }; if (!faux) break;
    }
    mieux.ordre.forEach((e) => { usage[e.id] = (usage[e.id] || 0) + 1; });
    return { id: "p" + (n + 1), titre, mot, genre, longueur: Math.round(mieux.longueur), etapes: mieux.ordre.map(({ id, nom, x, z, enigme, indices }) => ({ id, nom, x, z, enigme, indices })), coffre: { x: mieux.coffre.x, z: mieux.coffre.z, nom: mieux.coffre.nom } };
  });
}
export const PARCOURS = tirer();

// ---- déroulement pour une équipe
export function demarrer(p, t, depart = 0) {
  const n = p.etapes.length, al = tirage(p.titre.length * 7 + n), lettres = p.mot ? [...p.mot].map((l) => ({ l, k: al() })).sort((a, b) => a.k - b.k).map((x) => x.l) : [];
  if (lettres.length > 1 && lettres.join("") === p.mot) lettres.push(lettres.shift());   // jamais le mot tout fait
  return { p, ordre: p.etapes.map((_, i) => (i + depart) % n), lettres, i: 0, t0: t, etapeA: t, indices: 0, points: 0, trouve: [], par: {}, phase: "etape", fin: null };
}
export const etape = (c) => (c.phase === "etape" ? c.p.etapes[c.ordre[c.i]] : null);
/** Où aller maintenant : la cachette en cours, puis le coffre. */
export const cible = (c) => (c.phase === "etape" ? etape(c) : c.phase === "coffre" ? c.p.coffre : null);
/** Secondes avant de pouvoir demander l'aide suivante ; null s'il n'y en a plus. */
export const attente = (c, t) => (c.phase !== "etape" || c.indices >= AIDES.length ? null : Math.max(0, Math.ceil(c.etapeA + AIDES[c.indices] - t)));
export function demanderIndice(c, t) { if (attente(c, t) !== 0) return false; c.indices++; return true; }
/** Ce que l'équipe a le droit de voir : indices écrits, thermomètre, point sur le plan. */
export const aides = (c) => (c.phase === "etape" ? { textes: (etape(c).indices || []).slice(0, Math.min(2, c.indices)), chaleur: c.indices >= 3, plan: c.indices >= 4 } : { textes: [], chaleur: false, plan: c.phase === "coffre" });
export const temperature = (d) => (d > 150 ? "glacial" : d > 70 ? "froid" : d > 32 ? "tiède" : d > 12 ? "chaud" : "brûlant");
export function chercher(c, p, cle, t) {
  const e = etape(c); if (!e || Math.hypot(p.x - e.x, p.z - e.z) > RAYON) return null;
  const gain = POINTS - COUT * c.indices, lettre = c.lettres[c.i] || ""; c.points += gain; c.trouve.push({ nom: e.nom, lettre, par: cle, t }); c.par[cle] = (c.par[cle] || 0) + 1; c.i++; c.indices = 0; c.etapeA = t;
  if (c.i >= c.ordre.length) c.phase = c.p.mot ? "mot" : "coffre";
  return { nom: e.nom, lettre, gain };
}
export function essayerMot(c, mot) { if (c.phase !== "mot") return false; if (String(mot).toUpperCase() !== c.p.mot) { c.points = Math.max(0, c.points - 5); return false; } c.phase = "coffre"; return true; }
export function ouvrir(c, p, cle, t) { if (c.phase !== "coffre" || Math.hypot(p.x - c.p.coffre.x, p.z - c.p.coffre.z) > RAYON) return false; c.phase = "fini"; c.points += POINTS; c.fin = t; c.par[cle] = (c.par[cle] || 0) + 1; return true; }

// ---- équipes : les joueurs sont répartis un par un, dans l'ordre d'arrivée
export const EQUIPES = [{ nom: "Les Crevettes", couleur: "#e2566b" }, { nom: "Les Mouettes", couleur: "#2183d6" }, { nom: "Les Bulots", couleur: "#1f9d6b" }, { nom: "Les Crabes", couleur: "#e08a1e" }];
export const repartir = (cles) => { const n = cles.length < 2 ? 1 : cles.length < 6 ? 2 : cles.length < 11 ? 3 : 4, r = Array.from({ length: n }, () => []); cles.forEach((c, i) => r[i % n].push(c)); return r; };

// ---- chasses faites maison
const texte = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n), ok = (p) => p && Number.isFinite(+p.x) && Number.isFinite(+p.z) && +p.x > MONDE.x0 && +p.x < MONDE.x1 && +p.z > MONDE.z0 && +p.z < MONDE.z1;
const point = (p) => ({ x: Math.round(+p.x * 10) / 10, z: Math.round(+p.z * 10) / 10 });
export const sansAccent = (m) => texte(m, 40).normalize("NFD").replace(/[^a-zA-Z]/g, "").toUpperCase();
export function valider(o) {
  const erreurs = []; if (!o || typeof o !== "object" || Array.isArray(o)) return { chasse: null, erreurs: ["Ce fichier n'est pas une chasse."] };
  const brut = Array.isArray(o.etapes) ? o.etapes.slice(0, MAX_ETAPES) : [], etapes = [];
  brut.forEach((e, i) => { const n = i + 1, q = e && typeof e === "object" ? e : {}, r = { id: "e" + n, nom: texte(q.nom, 60), enigme: texte(q.enigme, 400), indices: (Array.isArray(q.indices) ? q.indices : []).slice(0, 2).map((t) => texte(t, 200)).filter(Boolean), lieu: texte(q.lieu, 200) }; if (!r.enigme) erreurs.push(`Étape ${n} : il manque l'énigme.`); if (!ok(q)) erreurs.push(`Étape ${n} : place-la sur le plan.`); else Object.assign(r, point(q)); r.nom ||= "Étape " + n; etapes.push(r); });
  if (!etapes.length) erreurs.push("Ajoute au moins une étape.");
  const c = o.coffre, coffre = ok(c) ? { ...point(c), nom: texte(c.nom, 60) || "le coffre", lieu: texte(c.lieu, 200) } : null; if (!coffre) erreurs.push("Place le coffre sur le plan.");
  const mot = sansAccent(o.mot); if (mot && mot.length !== etapes.length) erreurs.push(`Le mot du coffre a ${mot.length} lettres pour ${etapes.length} étape${etapes.length > 1 ? "s" : ""} : il en faut autant, ou aucune.`);
  return { chasse: { titre: texte(o.titre, 60) || "Ma chasse au trésor", mot, etapes, coffre, final: texte(o.final, 200), perso: true }, erreurs };
}
const CLE = "villers_chasses";
/** Chasses gardées dans ce navigateur : { liste, choisie }. */
export function lireChasses() { try { const o = JSON.parse(localStorage.getItem(CLE)); if (o && Array.isArray(o.liste)) return { liste: o.liste, choisie: Math.min(Math.max(0, o.choisie | 0), Math.max(0, o.liste.length - 1)) }; } catch (e) { /* navigation privée ou fichier abîmé */ } return { liste: [], choisie: 0 }; }
export function ecrireChasses(o) { try { localStorage.setItem(CLE, JSON.stringify(o)); return true; } catch (e) { return false; } }
/** La chasse maison prête à jouer, ou null. */
export function maChasse() { const { liste, choisie } = lireChasses(); const v = liste[choisie] && valider(liste[choisie]); return v && !v.erreurs.length ? v.chasse : null; }
