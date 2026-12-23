/* Les Jeux de la plage — règles du tournoi : liste des épreuves, tirage, points, classement. Logique pure, sans DOM.
   Chaque épreuve tient en UNE phrase (regle) et un pictogramme. a = nom du bouton sur le téléphone (absent : stick seul).
   La simulation de chaque épreuve est dans epreuves.js, ses robots aussi. */
export const EPREUVES = [
  { id: "maree", nom: "La marée monte", picto: "🌊", regle: "Reste au sec le plus longtemps possible, et pousse les autres à l'eau !", geste: "Stick : courir · Bouton : bousculer", a: "Pousser", duree: 42, min: 1 },
  { id: "sac", nom: "Course en sac", picto: "🥔", regle: "Appuie pile quand tu touches le sable pour bondir jusqu'aux cabines !", geste: "Bouton : sauter, en rythme (pas trop vite, tu tomberais)", a: "Sauter", duree: 45, min: 1 },
  { id: "coquillages", nom: "Gare à la mouette", picto: "🐚", regle: "Ramasse les coquillages, et file sous un parasol quand la mouette te vise !", geste: "Stick : courir · Bouton : plonger", a: "Plonger", duree: 45, min: 1 },
  { id: "chateau", nom: "La plus haute tour", picto: "🏰", regle: "Lâche ton seau quand il passe au milieu : la tour la plus haute gagne !", geste: "Bouton : retourner le seau", a: "Lâcher", duree: 35, min: 1 },
  { id: "chars", nom: "Chars à voile", picto: "⛵", regle: "Trois tours en passant près de chaque bouée. Face au vent, tu ralentis !", geste: "Stick : diriger · Bouton : border la voile (accélère)", a: "Border !", duree: 62, min: 1 },
  { id: "volley", nom: "La bulle géante", picto: "🫧", regle: "Deux équipes : ne laisse jamais la bulle toucher ton sable !", geste: "Stick : se placer dessous · Bouton : sauter pour frapper fort", a: "Sauter", duree: 55, min: 2, equipes: true },
  { id: "ricochets", nom: "Ricochets", picto: "🪨", regle: "Lance quand la jauge est dans le vert, et vise les bouées dorées !", geste: "Stick : viser · Bouton : lancer (5 galets)", a: "Lancer", duree: 45, min: 1 },
  { id: "serviettes", nom: "Serviettes musicales", picto: "🎵", regle: "Quand la musique s'arrête, saute sur une serviette avant les autres !", geste: "Stick : courir · Bouton : plonger", a: "Plonger", duree: 60, min: 1 }
];
export const EPREUVE = Object.fromEntries(EPREUVES.map((e) => [e.id, e]));

/* petit générateur à graine : même graine, même soirée */
export function hasard(graine) { let a = graine | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* k épreuves différentes tirées au sort ; à partir de 4 épreuves et 4 joueurs, il y a toujours une épreuve par équipes */
export function tirer(k, n, graine = 1) {
  const h = hasard(graine), L = EPREUVES.filter((e) => n >= e.min).map((e) => e.id);
  for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(h() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  const R = L.slice(0, Math.min(k, L.length));
  if (n >= 4 && R.length >= 4 && !R.some((id) => EPREUVE[id].equipes)) R[1] = "volley";
  return R;
}

/* épreuves choisies à la main : l'ordre est gardé ; celles qui demandent plus de joueurs sont passées */
export const jouables = (liste, n) => [...new Set(liste || [])].filter((id) => EPREUVE[id] && n >= EPREUVE[id].min);

/* partie reprise après un rechargement de la télé : si des joueurs manquent, une épreuve devenue injouable laisse sa place */
export const adapter = (liste, n) => { const L = liste.filter((id) => EPREUVE[id]); return L.map((id) => (n >= EPREUVE[id].min ? id : (EPREUVES.find((e) => n >= e.min && !L.includes(e.id)) || EPREUVES[0]).id)); };

/* rang : 1, 2, 2, 4… à partir de valeurs où le plus grand gagne */
export const rangs = (valeurs) => valeurs.map((v) => 1 + valeurs.filter((w) => w > v).length);
export const BAREME = [10, 8, 6, 5, 4, 3, 2];   // puis 1 point pour tous les suivants : personne ne repart les mains vides
export const pointsDuRang = (r) => BAREME[r - 1] || 1;
/* par équipes : 8 pour les vainqueurs, 3 pour les autres, 5 partout en cas d'égalité */
export const pointsEquipe = (pour, contre) => (pour > contre ? 8 : pour < contre ? 3 : 5);

/* resultat = [{ rang, equipe?, pour?, contre? }] dans l'ordre des joueurs ; finale : la dernière épreuve compte double */
export const points = (resultat, finale) => resultat.map((r) => (r.equipe != null ? pointsEquipe(r.pour, r.contre) : pointsDuRang(r.rang)) * (finale ? 2 : 1));

/* classement général : total, puis nombre de victoires pour départager */
export const classer = (T) => T.map((t, i) => ({ i, ...t })).sort((a, b) => b.total - a.total || b.victoires - a.victoires || a.i - b.i);
