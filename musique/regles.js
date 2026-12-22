/* Règles du blind test, sans DOM ni son : fabrication des manches, réponses tolérantes, points, déroulé minuté.
   Le temps est toujours donné par l'appelant (horloge de la télé, en ms) : tests/regles.test.js joue des parties entières. */
export const DUREES = { equipes: 6500, annonce: 3800, choix: 20000, ecrit: 32000, buzzer: 35000, fredonne: 50000, secret: 22000, parole: 14000, paroleVote: 7000, vote: 11000, revele: 7500, scores: 7000 };
export const PALIERS = [{ son: 1500, points: 10 }, { son: 3000, points: 7 }, { son: 6000, points: 4 }, { son: 12000, points: 2 }]; // extrait qui s'allonge
export const REFLEXION = 4800; // ms pour répondre après la fin de chaque extrait
export const EPREUVES = {
  choix: { nom: "Quatre choix", regle: "Touche le bon titre. Plus tu vas vite, plus ça rapporte." },
  buzzer: { nom: "Buzzer", regle: "Buzze, puis dis le titre à voix haute." },
  ecrit: { nom: "À vos claviers", regle: "Écris le titre. Les petites fautes sont pardonnées." },
  extrait: { nom: "Un peu, beaucoup…", regle: "L'extrait s'allonge et rapporte de moins en moins." },
  fredonne: { nom: "Fredonne", regle: "Un joueur fredonne, les autres buzzent." }
};
export const EQUIPES = [{ nom: "Les Mouettes", couleur: "#1b6a97" }, { nom: "Les Crabes", couleur: "#cf2f3b" }, { nom: "Les Bigorneaux", couleur: "#1f7d4d" }, { nom: "Les Méduses", couleur: "#8a4b9c" }];

export function melanger(l, alea = Math.random) { const r = l.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }

/* ================= réponses écrites ================= */
const VIDES = new Set(["le", "la", "les", "l", "un", "une", "des", "du", "de", "d", "the", "a", "an", "of", "et", "and", "en", "n", "no", "numero"]);
export function normaliser(t) {
  return String(t || "").toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/n°/g, " ").replace(/(\d)(?:e|eme|ieme|er|ere|nd|nde|th)\b/g, "$1").replace(/(?<=[a-z])!(?=[a-z])/g, "i").replace(/\$(?=[a-z])/g, "s").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}
const mots = (t) => { const m = normaliser(t).split(" ").filter(Boolean), r = m.filter((x) => !VIDES.has(x)); return r.length ? r : m; };
/* distance d'édition, une inversion de deux lettres voisines comptant pour une seule faute ; s'arrête au-delà de max */
export function distance(a, b, max = 99) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = null, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let min = i;
    for (let j = 1; j <= b.length; j++) {
      const k = a[i - 1] === b[j - 1] ? 0 : 1; let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + k);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c.push(v); if (v < min) min = v;
    }
    if (min > max) return max + 1; p2 = p; p = c;
  }
  return p[b.length];
}
const permis = (n) => (n <= 3 ? 0 : n <= 7 ? 1 : n <= 13 ? 2 : 3);
const chiffres = (m) => m.join(" ").replace(/[^0-9]+/g, " ").trim();
/* "oui" | "presque" | "non" */
export function comparer(texte, attendus, pas = []) { // pas : mots qui désignent un autre air (« sonate » au clair de lune)
  const colle = (x) => normaliser(x).replace(/ /g, ""), r = mots(texte), rs = r.join(""), tout = colle(texte); let mieux = "non"; if (!rs || r.some((x) => pas.includes(x))) return mieux;
  for (const a of attendus) {
    const w = mots(a), ws = w.join(""); if (!ws) continue; if (tout === colle(a)) return "oui"; // sigles : « ymca » pour « Y.M.C.A. », dont le A ressemble à un article
    if (chiffres(r) === chiffres(w)) {
      const d = distance(rs, ws, permis(ws.length) * 2 + 1); if (d <= permis(ws.length)) return "oui";
      // le titre entier, avec deux ou trois mots de plus autour (« c'est la lettre à Élise de Beethoven »)
      if (ws.length >= 5 && r.length <= w.length + 4 && w.every((x) => r.some((y) => distance(x, y, 3) <= (w.length > 1 ? permis(x.length) : 0)))) return "oui";
      if (ws.length > 4 && d <= permis(ws.length) * 2) mieux = "presque";
    }
    const longs = w.filter((x) => x.length > 3), vus = longs.filter((x) => r.some((y) => distance(x, y, permis(x.length)) <= permis(x.length))); if (vus.length && vus.length * 2 >= longs.length) mieux = "presque";
  }
  return mieux;
}
/* un titre de fichier traîne souvent des « (Remastered 2011) », « feat. X », « - Live » : on accepte sans */
export function variantes(titre) {
  const l = [titre], net = titre.replace(/\s*[([{][^)\]}]*[)\]}]/g, "").replace(/\s+(feat|ft|featuring)\.?\s.*$/i, "").replace(/\s+-\s+(.*(remaster|live|edit|version|mix|mono|stereo).*)$/i, "").trim();
  if (net && net !== titre) l.push(net); return l;
}
export const attendus = (m) => [...variantes(m.titre), ...(m.alias || [])];
export const nomAuteur = (m) => (/^(Traditionnel|Anonyme|$)/.test(m.auteur || "") ? null : m.auteur.replace(/\s*\(.*\)$/, ""));
export function auteurTrouve(texte, m) { const a = nomAuteur(m); if (!a) return false; const l = [a, ...a.split(/\s*(?:,|&| et | feat\.? )\s*/i)], fam = mots(a).at(-1); return comparer(texte, l) === "oui" || (fam.length >= 4 && mots(texte).some((x) => distance(x, fam, 1) <= (fam.length > 5 ? 1 : 0))); }

/* ================= fabrication des manches ================= */
/* par : clé du joueur qui a proposé le morceau (il ne marque pas dessus) ; video, depart, volume : pour la régie (regie.js) */
export const fiche = (a, source) => ({ id: a.id, source, titre: a.titre, auteur: a.auteur || "", date: a.date || "", alias: a.alias || [], pas: a.pas || [], cat: a.cat || null, ...(a.par ? { par: a.par, parNom: a.parNom } : null), ...(a.video ? { video: a.video, depart: a.depart, volume: a.volume } : null) });
/* n propositions dont la bonne, tirées d'abord parmi les airs du même genre */
export function propositions(m, reserve, n, alea) {
  const pris = new Set([normaliser(m.titre)]), autres = [];
  for (const a of [...melanger(reserve.filter((x) => x.cat === m.cat), alea), ...melanger(reserve.filter((x) => x.cat !== m.cat), alea)]) { const k = normaliser(a.titre); if (pris.has(k) || comparer(a.titre, attendus(m)) === "oui") continue; pris.add(k); autres.push(a); if (autres.length === n - 1) break; }
  const avecArtiste = m.source && m.source !== "air" && m.auteur, choix = melanger([m, ...autres], alea); // toutes les propositions ont la même allure : rien ne trahit la bonne
  return { choix: choix.map((x) => (avecArtiste ? x.titre + (nomAuteur(x) ? " · " + nomAuteur(x) : "") : x.titre)), bonne: choix.indexOf(m) };
}
/* les morceaux jamais joués d'abord, et chacun des amis qui en ont proposé à son tour */
export function ordonner(pistes, eviter, alea = Math.random) {
  const vus = {}, sac = melanger(pistes, alea).sort((a, b) => eviter.has(a.id) - eviter.has(b.id)).map((p) => { const k = p.par || "hote", tour = (vus[k] = (vus[k] || 0) + 1); return { p, tour: tour + (eviter.has(p.id) ? 1000 : 0) }; });
  return sac.sort((a, b) => a.tour - b.tour).map((x) => x.p);
}
/* o : { nombre, source: "youtube" | "playlist" | "fredonne" | "airs" | "tout", idees: airs proposés à celui qui fredonne (tous, par défaut), epreuve: "melange" | une épreuve, niveau: 1..3, joueurs: [cle], airs, pistes, arrangements: [noms], alea, eviter: ids déjà joués } */
export function creerManches(o) {
  const alea = o.alea || Math.random, eviter = new Set(o.eviter || []), pistes = (o.pistes || []).map((p) => fiche(p, p.video ? "youtube" : "piste")), airsNiveau = o.airs.filter((a) => a.dif <= Math.max(o.niveau, 1) + (o.nombre > 18 ? 1 : 0));
  const tousAirs = o.airs.map((a) => fiche(a, "air")), tousMelange = melanger(airsNiveau, alea).sort((a, b) => eviter.has(a.id) - eviter.has(b.id)).map((a) => fiche(a, "air")), sacPistes = ordonner(pistes, eviter, alea), idees = (o.idees || o.airs).filter((a) => a.dif === 1).map((a) => fiche(a, "air")), leurres = (o.idees || o.airs).map((a) => fiche(a, "air"));
  const source = (o.source === "playlist" || o.source === "youtube") && !pistes.length ? "airs" : o.source, djs = melanger(o.joueurs, alea), manches = [];
  const cycle = o.epreuve && o.epreuve !== "melange" ? [o.epreuve] : ["choix", "extrait", "buzzer", "ecrit"]; let nEpreuve = 0, nDj = 0, dernierArr = null; const fins = {};
  const interdits = new Set(o.airs.filter((a) => a.ecrit === false).map((a) => a.id));
  const tirer = (type) => {
    const veutPiste = source === "playlist" || source === "youtube" ? sacPistes.length > 0 : source === "tout" && sacPistes.length > 0 && (tousMelange.length === 0 || manches.length % 2 === 1);
    if (veutPiste) return sacPistes.shift();
    let k = type === "ecrit" ? tousMelange.findIndex((a) => !interdits.has(a.id)) : 0; if (k < 0) k = 0;
    if (!tousMelange.length) tousMelange.push(...melanger(tousAirs, alea)); return tousMelange.splice(k, 1)[0];
  };
  for (let i = 0; i < o.nombre; i++) {
    if (source === "fredonne" || (source === "tout" && i % 4 === 3)) {
      const f = []; while (f.length < 3) { const a = fins.sac && fins.sac.length ? fins.sac.pop() : (fins.sac = melanger(idees, alea)).pop(); if (!f.some((x) => x.id === a.id)) f.push(a); }
      manches.push({ type: "fredonne", dj: djs[nDj++ % djs.length], idees: f, morceau: null }); continue;
    }
    const type = cycle[nEpreuve++ % cycle.length], m = tirer(type), x = { type, morceau: m };
    if (m.source === "air") { const dispo = o.arrangements.filter((a) => a !== dernierArr); x.arrangement = dernierArr = (dispo.length ? dispo : o.arrangements)[Math.floor(alea() * (dispo.length || o.arrangements.length))]; }
    if (type === "choix" || type === "extrait") Object.assign(x, propositions(m, m.source !== "air" ? [...pistes, ...leurres] : leurres, type === "choix" ? 4 : m.source === "air" ? 6 : Math.max(4, Math.min(6, pistes.length)), alea));
    if (type === "buzzer") x.dj = djs[nDj++ % djs.length];
    manches.push(x);
  }
  return manches;
}
/* équipes équilibrées, au hasard → { cle: numéro d'équipe } */
export function faireEquipes(cles, n, alea = Math.random) { const r = {}; if (n >= 2) melanger(cles, alea).forEach((c, i) => { r[c] = i % n; }); return r; }

/* ================= la partie =================
   phases : equipes → [ annonce → (secret) → ecoute ⇄ parole → (vote) → revele → (scores) ] × n → fin
   o : { joueurs: [cle], manches, juge: "tournant" | "chef" | "vote", equipes: {cle: n}, chef(): cle, alea, i, points } ; surChange(phase) à chaque étape */
export class Partie {
  constructor(o) {
    this.joueurs = o.joueurs.slice(); this.manches = o.manches; this.juge = o.juge || "tournant"; this.equipes = o.equipes || {}; this.nbEquipes = new Set(Object.values(this.equipes)).size; this.chef = o.chef || (() => null);
    this.surChange = o.surChange || (() => {}); this.avance = o.avance || (() => 0);
    this.points = {}; this.stats = {}; this.absents = new Set(o.absents || []);
    if (this.nbEquipes >= 2) for (const c of this.joueurs) if (this.equipes[c] == null) this.equipes[c] = this.petiteEquipe(); // arrivé juste avant un rechargement de la télé
    for (const c of this.joueurs) { this.points[c] = (o.points && o.points[c]) || 0; this.stats[c] = Object.assign({ trouves: 0, eclair: null }, o.stats && o.stats[c]); }
    this.i = o.i == null ? -1 : o.i; this.phase = "attente"; this.fin = null; this.pret = false; this.serie = 0; this.vider();
  }
  get manche() { return this.manches[this.i] || null; }
  vider() { this.reponses = {}; this.trouve = {}; this.gains = {}; this.bloques = new Set(); this.votes = {}; this.buzzeur = null; this.palier = 0; this.reste = null; this.verdict = null; this.dj = null; this.annulee = false; this.gel = null; this.gele = 0; this.finAvant = null; }
  /* celui qui a proposé le morceau connaît la réponse : il ne répond pas et ne marque pas */
  auteur() { const m = this.manche && this.manche.morceau; return m && m.par && this.joueurs.includes(m.par) ? m.par : null; }
  repondants() { const a = this.auteur(); return this.presents().filter((c) => c !== a); }
  ajouter(c, t = 0) { // un ami qui arrive en cours de route joue tout de suite, dans l'équipe la moins nombreuse
    if (this.joueurs.includes(c)) return this.presence(c, true, t);
    this.joueurs.push(c); this.points[c] = this.points[c] || 0; this.stats[c] = this.stats[c] || { trouves: 0, eclair: null };
    if (this.nbEquipes >= 2) this.equipes[c] = this.petiteEquipe();
  }
  petiteEquipe() { const n = Object.values(this.equipes); return [...new Set(n)].sort((a, b) => n.filter((x) => x === a).length - n.filter((x) => x === b).length)[0]; }
  presents() { return this.joueurs.filter((c) => !this.absents.has(c)); }
  passer(phase, t, duree) { this.phase = phase; this.debut = t; this.fin = duree == null ? null : t + duree; this.serie++; this.surChange(phase, t); }
  demarrer(t) { if (this.nbEquipes >= 2 && this.i < 0) this.passer("equipes", t, DUREES.equipes); else this.suivante(t); }
  gagner(c, n) { if (n > 0 && c === this.auteur()) return; const avant = this.points[c]; this.points[c] = Math.max(0, avant + n); this.gains[c] = (this.gains[c] || 0) + (this.points[c] - avant); }

  suivante(t) {
    this.i++; this.vider(); this.pret = false; const m = this.manche; if (!m) return this.passer("fin", t, null);
    if (m.dj !== undefined) { // celui qui juge ou fredonne : le chef, chacun son tour, ou personne (vote)
      let d = m.type === "fredonne" || this.juge === "tournant" ? m.dj : this.juge === "chef" ? this.chef() : null;
      const p = this.presents(); if (d && this.absents.has(d) && p.length) d = p[(this.joueurs.indexOf(d) + this.i) % p.length];
      if (m.type === "buzzer" && this.juge !== "vote" && this.auteur() && !this.absents.has(this.auteur())) d = this.auteur(); // il connaît déjà le titre : c'est lui qui juge
      this.dj = d;
    }
    this.passer("annonce", t, DUREES.annonce);
  }
  ecouter(t, reste) {
    const m = this.manche, d = t + this.avance();
    if (m.type === "fredonne" && this.absents.has(this.dj)) { this.annulee = true; return this.reveler(t); }
    this.phase = "ecoute"; this.debut = d; this.serie++; this.gel = null; this.gele = 0; this.finAvant = null; this.buzzeur = null; this.votes = {};
    if (reste == null) this.debutEcoute = d;
    this.fin = d + (reste != null ? reste : m.type === "extrait" ? PALIERS[this.palier].son + REFLEXION : DUREES[m.type]); this.surChange("ecoute", t);
  }
  /* la musique n'arrive pas (publicité, mise en mémoire tampon, reprise) : le temps ne compte pas */
  geler(t) { if (this.phase === "ecoute" && this.gel == null) this.gel = t; }
  degeler(t) { if (this.gel == null) return; const d = t - this.gel; this.gel = null; if (this.phase === "ecoute") { this.fin += d; this.gele += d; if (this.finAvant != null) this.finAvant += d; } }
  tempsReel(reaction, t) { return Math.max(0, reaction - this.gele - (this.gel == null ? 0 : t - this.gel)); } // réaction sans les coupures : elles ne coûtent pas de points
  /* morceau impossible à lire ou passé par l'hôte : avant l'écoute il disparaît, ensuite on le révèle sans donner de points */
  annuler(t) {
    if (!this.manche || ["revele", "scores", "equipes", "fin"].includes(this.phase)) return false; this.gel = null;
    if (this.phase === "annonce" || this.phase === "secret") { this.manches.splice(this.i, 1); this.i--; this.suivante(t); } else { this.annulee = true; this.reveler(t); }
    return true;
  }
  /* à appeler souvent (au moins 5 fois par seconde) */
  tick(t) {
    if (this.fin == null || this.gel != null || t < this.fin) return;
    const m = this.manche;
    if (this.phase === "equipes") this.suivante(t);
    else if (this.phase === "annonce") { if (m.type === "fredonne") this.passer("secret", t, DUREES.secret); else if (this.pret) this.ecouter(t); }
    else if (this.phase === "secret") this.choisirSecret(m.idees[0], t);
    else if (this.phase === "ecoute") this.finEcoute(t);
    else if (this.phase === "parole") this.passer("vote", t, DUREES.vote);
    else if (this.phase === "vote") this.finVote(t);
    else if (this.phase === "revele") { const reste = this.manches.length - this.i - 1; if (reste > 0 && (this.i + 1) % 4 === 0) this.passer("scores", t, DUREES.scores); else this.suivante(t); }
    else if (this.phase === "scores") this.suivante(t);
  }
  finEcoute(t) {
    const m = this.manche;
    if (m.type !== "extrait") return this.reveler(t);
    for (const c of this.joueurs) { const r = this.reponses[c]; if (r && r.palier === this.palier && r.i === m.bonne && !this.trouve[c]) { this.trouve[c] = { palier: this.palier }; this.gagner(c, PALIERS[this.palier].points); } }
    if (this.palier + 1 >= PALIERS.length || this.repondants().every((c) => this.trouve[c])) return this.reveler(t);
    this.palier++; this.ecouter(t);
  }
  reveler(t) {
    const m = this.manche, duree = DUREES[m.type];
    if (m.type === "choix" && !this.annulee) for (const c of this.joueurs) { const r = this.reponses[c]; if (r && r.i === m.bonne) { this.trouve[c] = { reaction: r.reaction }; this.gagner(c, this.auTemps(r.reaction, duree)); } }
    for (const c in this.trouve) { const s = this.stats[c], r = this.trouve[c].reaction; s.trouves++; if (r != null && (s.eclair == null || r < s.eclair)) s.eclair = r; }
    this.passer("revele", t, DUREES.revele);
  }
  auTemps(reaction, duree) { return Math.max(5, Math.min(10, Math.round(10 - 5 * (reaction / duree)))); } // 10 points tout de suite, 5 à la fin

  /* message d'un téléphone, déjà daté : reaction = ms depuis le début de l'écoute. Renvoie ce qu'il faut lui répondre, ou null. */
  message(c, x, t, reaction = t - this.debut) {
    const m = this.manche; if (!this.joueurs.includes(c) || !x || typeof x !== "object") return null;
    if (x.t === "suite") { if (c === this.chef() && (this.phase === "revele" || this.phase === "scores") && t - this.debut > 1200) { this.fin = t; this.tick(t); } return null; }
    if (!m || x.m !== this.i) return null; // réponse à une manche précédente
    if (this.phase === "ecoute") reaction = this.tempsReel(reaction, t);
    if ((x.t === "rep" || x.t === "ecrit") && c === this.auteur()) return null;
    if (x.t === "rep" && this.phase === "ecoute" && (m.type === "choix" || m.type === "extrait")) {
      if (!Number.isInteger(x.i) || x.i < 0 || x.i >= m.choix.length || this.trouve[c]) return null;
      const r = this.reponses[c]; if (r && (m.type === "choix" || r.palier === this.palier)) return null; // une réponse, et une seule, par écoute
      if (m.type === "extrait" && r && r.essais.includes(x.i)) return null;
      this.reponses[c] = { i: x.i, palier: this.palier, reaction: Math.max(0, reaction), essais: [...((r && r.essais) || []), x.i] };
      if (this.repondants().every((k) => this.trouve[k] || (this.reponses[k] && this.reponses[k].palier === this.palier))) this.fin = Math.min(this.fin, t + 700);
      return { t: "note" };
    }
    if (x.t === "ecrit" && this.phase === "ecoute" && m.type === "ecrit") {
      const texte = String(x.texte || "").slice(0, 80); if (!texte.trim()) return null;
      const r = this.reponses[c] || (this.reponses[c] = { auteur: false }), v = this.trouve[c] ? null : comparer(texte, attendus(m.morceau), m.morceau.pas); let auteur = false;
      if (v === "oui") { this.trouve[c] = { reaction: this.debut + reaction - this.debutEcoute }; this.gagner(c, this.auTemps(reaction, DUREES.ecrit)); }
      if (!r.auteur && auteurTrouve(texte, m.morceau)) { r.auteur = auteur = true; this.gagner(c, 3); }
      if (this.repondants().every((k) => this.trouve[k] && (!nomAuteur(m.morceau) || this.reponses[k].auteur))) this.fin = Math.min(this.fin, t + 900);
      else if (this.repondants().every((k) => this.trouve[k])) this.fin = Math.min(this.fin, t + 6000); // il ne manque que des auteurs : on ne traîne pas
      return { t: "verdict", v: v === "oui" ? "oui" : auteur ? "auteur" : v || "non", texte };
    }
    if (x.t === "secret" && this.phase === "secret" && c === this.dj) {
      const texte = String(x.texte || "").replace(/\s+/g, " ").trim().slice(0, 60);
      if (texte) this.choisirSecret({ id: null, source: "joueur", titre: texte, auteur: "", date: "", alias: [] }, t); else if (m.idees[x.i]) this.choisirSecret(m.idees[x.i], t); return null;
    }
    if (x.t === "dit" && this.phase === "parole" && c === this.buzzeur && !this.dj) { this.passer("vote", t, DUREES.vote); return null; }
    if (x.t === "juge" && this.phase === "parole" && c === this.dj && typeof x.ok === "boolean") { this.trancher(x.ok, t); return null; }
    if (x.t === "vote" && this.phase === "vote" && c !== this.buzzeur && typeof x.ok === "boolean") {
      this.votes[c] = x.ok; if (this.presents().every((k) => k === this.buzzeur || this.votes[k] !== undefined)) this.finVote(t); return null;
    }
    return null;
  }
  choisirSecret(morceau, t) { this.manche.morceau = morceau; this.ecouter(t); }
  peutBuzzer(c) { const m = this.manche; return !!m && this.phase === "ecoute" && (m.type === "buzzer" || m.type === "fredonne") && c !== this.dj && c !== this.auteur() && !this.bloques.has(c) && this.joueurs.includes(c); }
  candidats() { return this.joueurs.filter((c) => this.peutBuzzer(c)); }
  buzz(c, t, reaction = t - this.debut) { // le premier, désigné par l'arbitre de commun/horloge.js
    if (!this.peutBuzzer(c)) return false; reaction = this.tempsReel(reaction, t);
    this.buzzeur = c; this.degeler(t); this.reste = Math.max(6000, this.fin - t); this.reaction = Math.max(0, reaction) + (this.debut - this.debutEcoute);
    if (this.dj && this.absents.has(this.dj)) this.passer("parole", t, 5000); else this.passer("parole", t, this.dj ? DUREES.parole : DUREES.paroleVote); return true;
  }
  trancher(ok, t, connu = false) { // connu = le titre a été montré pour le vote, on ne peut plus reprendre l'écoute
    const c = this.buzzeur; this.verdict = { cle: c, ok, votes: connu ? { oui: Object.values(this.votes).filter(Boolean).length, non: Object.values(this.votes).filter((v) => !v).length } : null };
    if (ok) { this.trouve[c] = { reaction: this.reaction }; this.gagner(c, 10); if (this.dj) this.gagner(this.dj, this.manche.type === "fredonne" ? 5 : 3); return this.reveler(t); }
    this.bloques.add(c); this.gagner(c, -2);
    if (connu) { for (const k of this.presents()) if (k !== c) this.gagner(k, 1); return this.reveler(t); }
    this.phase = "ecoute"; const reste = this.candidats().filter((k) => !this.absents.has(k)); if (!reste.length) return this.reveler(t);
    this.ecouter(t, this.reste);
  }
  finVote(t) { const v = Object.values(this.votes), oui = v.filter(Boolean).length; this.trancher(oui * 2 >= v.length, t, true); } // à égalité, le doute profite au joueur
  presence(c, la, t) {
    if (!this.joueurs.includes(c)) return; la ? this.absents.delete(c) : this.absents.add(c);
    if (la) { if (c === this.dj && this.finAvant != null && this.phase === "ecoute") { this.fin = this.finAvant; this.finAvant = null; } return; } // le fredonneur est revenu : on lui rend son temps
    if (c === this.dj && this.phase === "ecoute" && this.manche.type === "fredonne" && this.finAvant == null) this.finAvant = this.fin;
    if (c === this.dj && (this.phase === "parole" || (this.phase === "ecoute" && this.manche.type === "fredonne"))) this.fin = Math.min(this.fin, t + (this.phase === "parole" ? 2500 : 12000)); // on lui laisse une chance de revenir
    if (this.phase === "ecoute" && ["choix", "extrait"].includes(this.manche.type) && this.repondants().length && this.repondants().every((k) => this.trouve[k] || (this.reponses[k] && this.reponses[k].palier === this.palier))) this.fin = Math.min(this.fin, t + 700);
    if (this.phase === "vote" && this.presents().every((k) => k === this.buzzeur || this.votes[k] !== undefined)) this.finVote(t);
  }

  /* ---------- classements ---------- */
  scoreEquipe(n) { const l = this.joueurs.filter((c) => this.equipes[c] === n); return l.length ? Math.round((10 * l.reduce((s, c) => s + this.points[c], 0)) / l.length) / 10 : 0; } // moyenne : une équipe plus nombreuse n'est pas avantagée
  tableauEquipes() { return [...new Set(Object.values(this.equipes))].map((n) => ({ n, ...EQUIPES[n], points: this.scoreEquipe(n), membres: this.joueurs.filter((c) => this.equipes[c] === n) })).sort((a, b) => b.points - a.points || a.n - b.n); }
  classement() {
    const p = (c) => (this.nbEquipes >= 2 ? this.scoreEquipe(this.equipes[c]) : this.points[c]), l = this.joueurs.map((c, k) => ({ cle: c, points: p(c), perso: this.points[c], k }));
    l.sort((a, b) => b.points - a.points || (this.nbEquipes >= 2 ? (this.equipes[a.cle] - this.equipes[b.cle]) || b.perso - a.perso : 0) || a.k - b.k);
    let rang = 0; return l.map((x, i) => { if (!i || x.points !== l[i - 1].points) rang = i + 1; return { cle: x.cle, points: x.points, perso: x.perso, rang }; });
  }
  memoire() { return { i: this.phase === "revele" || this.phase === "scores" ? this.i + 1 : this.i, points: this.points, stats: this.stats, equipes: this.equipes, manches: this.manches }; }
}
