/* Ce que chaque téléphone affiche, d'après l'état de la partie. Logique pure : tests/vues.test.js vérifie qu'aucun titre ne part
   avant la révélation, sauf vers celui qui juge ou qui fredonne (et vers tous au moment du vote, qui le montre aussi sur la télé). */
import { EPREUVES, EQUIPES, PALIERS, nomAuteur } from "./regles.js";

/* noms : (cle) → prénom ; fin : heure murale (Date.now) de la fin d'étape ; debut : heure de la télé (commun/horloge.js) */
export function vuePour(p, c, { nom = (x) => x, fin = null, chef = null } = {}) {
  const m = p.manche, id = p.i + "." + p.serie, base = { m: p.i }, eq = p.nbEquipes >= 2 ? EQUIPES[p.equipes[c]] : null;
  const attente = (icone, titre, texte) => ({ type: "attente", icone, titre, texte, cle: id });
  if (p.phase === "equipes") return { type: "equipe", cle: id, nom: eq.nom, couleur: eq.couleur, avec: p.joueurs.filter((x) => x !== c && p.equipes[x] === p.equipes[c]).map(nom) };
  if (p.phase === "scores") { const l = p.classement().find((x) => x.cle === c); return { type: "points", cle: id, rang: l.rang, sur: p.joueurs.length, points: p.points[c], equipe: eq && { nom: eq.nom, points: p.scoreEquipe(p.equipes[c]) }, suite: c === chef }; }
  if (!m) return attente("🏁", "C'est fini", "Regarde la télé pour le podium.");
  const buzz = m.type === "buzzer" || m.type === "fredonne";
  if (p.phase === "annonce") {
    if (c === p.dj) return m.type === "fredonne" ? attente("🎤", "À toi de fredonner", "Tu vas choisir un air en secret. Personne ne doit voir ton écran.") : attente("🎧", "Tu es le DJ de la manche", "Tu verras le titre : à toi de juger les réponses. 3 points si quelqu'un trouve.");
    return attente(buzz ? "🛎️" : m.type === "ecrit" ? "✏️" : "👂", EPREUVES[m.type].nom, m.type === "fredonne" ? nom(p.dj) + " va fredonner un air. Prépare ton buzzer." : EPREUVES[m.type].regle);
  }
  if (p.phase === "secret") return c === p.dj ? { ...base, type: "secret", cle: id, fin, idees: m.idees.map((x) => x.titre) } : attente("🤫", nom(p.dj) + " choisit un air", "Ouvre grand les oreilles et prépare ton pouce.");
  if (p.phase === "ecoute") {
    if (c === p.auteur() && c !== p.dj) return attente("🤫", "C'est ton morceau !", "Tu l'as proposé, alors tu ne joues pas cette fois. Regarde-les chercher, sans rien dire.");
    if (m.type === "choix" || m.type === "extrait") {
      const r = p.reponses[c], ici = r && r.palier === p.palier, vue = { ...base, type: "reponses", cle: m.type === "extrait" ? p.i + ".x" : id, serie: p.serie, fin, debut: p.debut, choix: m.choix, choisi: ici ? r.i : null, trouve: !!p.trouve[c], barres: r ? r.essais.slice(0, ici ? -1 : undefined) : [] };
      if (m.type === "extrait") { vue.palier = p.palier + 1; vue.vaut = PALIERS[p.palier].points; if (p.trouve[c]) { vue.barres = []; vue.gagne = p.gains[c]; } }
      return vue;
    }
    if (m.type === "ecrit") return { ...base, type: "ecrire", cle: id, fin, debut: p.debut, trouve: !!p.trouve[c], auteur: nomAuteur(m.morceau) ? !!(p.reponses[c] && p.reponses[c].auteur) : null };
    if (c === p.dj) return { ...base, type: "dj", cle: id, fin, titre: m.morceau.titre, auteur: m.morceau.auteur, fredonne: m.type === "fredonne", bloques: p.bloques.size };
    if (p.bloques.has(c)) return attente("🙊", "Raté pour cette fois", "Laisse les autres chercher. Interdiction de souffler !");
    return { ...base, type: "buzzer", cle: id, id: "b" + id, fin, debut: p.debut };
  }
  if (p.phase === "parole") {
    if (c === p.dj) return { ...base, type: "juge", cle: id, fin, qui: nom(p.buzzeur), titre: m.morceau.titre, auteur: m.morceau.auteur };
    if (c === p.buzzeur) return { ...base, type: "parle", cle: id, fin, dit: !p.dj };
    return attente("🤐", nom(p.buzzeur) + " a la parole", "Chut ! On écoute sa réponse.");
  }
  if (p.phase === "vote") return c === p.buzzeur ? attente("🤞", "Les autres votent", "Il fallait dire : " + m.morceau.titre) : { ...base, type: "vote", cle: id, fin, qui: nom(p.buzzeur), titre: m.morceau.titre, auteur: m.morceau.auteur, choisi: p.votes[c] ?? null };
  if (p.phase === "revele") return { ...base, type: "revele", cle: id, titre: m.morceau ? m.morceau.titre : "", auteur: m.morceau ? m.morceau.auteur : "", propose: m.morceau && m.morceau.par && c !== p.auteur() ? m.morceau.parNom || "" : "", mien: c === p.auteur(), trouve: !!p.trouve[c], dj: c === p.dj, annulee: p.annulee, gain: p.gains[c] || 0, points: p.points[c], suite: c === chef };
  return attente("🏖️", "Regarde la télé", "");
}
