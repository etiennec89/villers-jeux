// Vote rapide du groupe avant d'ouvrir un jeu. Calcul pur : l'heure est toujours donnée par l'appelant (en secondes).
//   const v = creerVote({ lieu, jeu, nom, par, t, duree }) ; voter(v, cle, true) ; etatVote(v, presents, t) → null | "oui" | "non"
// On part dès que plus de la moitié dit oui, on renonce dès que la moitié dit non ; à la fin du temps, les oui doivent dépasser les non.
export const DUREE = 15, REPOS = 12;
export const creerVote = ({ lieu, jeu, nom, par, t, duree = DUREE }) => ({ lieu, jeu, nom, par, fin: t + duree, voix: { [par]: true } });
export function voter(v, cle, oui) { v.voix[cle] = !!oui; return v; }
export function compter(v, presents) { let oui = 0, non = 0; for (const c of presents) if (c in v.voix) v.voix[c] ? oui++ : non++; return { oui, non, total: presents.length }; }
export function etatVote(v, presents, t) {
  const { oui, non, total } = compter(v, presents); if (!total) return "non";
  if (oui * 2 > total) return "oui"; if (non * 2 >= total) return "non";
  return t >= v.fin || oui + non === total ? (oui > non ? "oui" : "non") : null;
}
