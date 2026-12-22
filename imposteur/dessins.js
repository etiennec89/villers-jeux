/* L'imposteur : les trois figures du jeu, dessinées pour lui (télé et téléphone). */
const S = (corps) => `<svg viewBox="0 0 64 64" aria-hidden="true">${corps}</svg>`, E = "#14304f";
const DESSINS = {
  // la bande : une ancre
  bande: S(`<g fill="none" stroke="${E}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="12" r="5.5"/><path d="M32 18v36M21 27h22M10 38c1 11 10 17 22 17s21-6 22-17"/></g><g fill="none" stroke="#ffc933" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="12" r="5.5"/><path d="M32 18v36M21 27h22M10 38c1 11 10 17 22 17s21-6 22-17"/></g>`),
  // l'imposteur : un loup de bal
  imposteur: S(`<path d="M4 20c9-7 19-5 28 1 9-6 19-8 28-1 1 15-5 28-17 28-6 0-8-6-11-6s-5 6-11 6C9 48 3 35 4 20z" fill="#cf2f3b" stroke="${E}" stroke-width="4" stroke-linejoin="round"/><path d="M12 28c5-5 12-4 15 3-5 5-12 4-15-3zM52 28c-5-5-12-4-15 3 5 5 12 4 15-3z" fill="#fffdf6" stroke="${E}" stroke-width="3" stroke-linejoin="round"/><path d="M10 20c6-4 12-3 18 0" fill="none" stroke="#ffc933" stroke-width="3" stroke-linecap="round"/><path d="M57 18c6-5 5-11 2-15-1 5-6 6-7 13" fill="#ffc933" stroke="${E}" stroke-width="3" stroke-linejoin="round"/>`),
  // la Mouette : elle n'a rien suivi
  mouette: S(`<path d="M25 50v9M36 50v9M20 60h9M32 60h9" stroke="#e98a1c" stroke-width="4" stroke-linecap="round"/><path d="M14 32c0-14 8-26 19-26 9 0 14 6 14 14 0 5-1 7 4 13 5 7 10 9 9 11-1 3-10 1-13 4-4 4-10 5-16 5-11 0-17-9-17-21z" fill="#fffdf6" stroke="${E}" stroke-width="4" stroke-linejoin="round"/><path d="M22 34c10-3 20 1 27 11-10 6-26 3-27-11z" fill="#9fb4c6" stroke="${E}" stroke-width="3" stroke-linejoin="round"/><path d="M18 21L3 24l14 6z" fill="#ffb01f" stroke="${E}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="28" cy="18" r="6" fill="#fff" stroke="${E}" stroke-width="3"/><circle cx="26" cy="19" r="2.4" fill="${E}"/><circle cx="41" cy="16" r="5" fill="#fff" stroke="${E}" stroke-width="3"/><circle cx="42.500" cy="14.500" r="2.200" fill="${E}"/>`)
};
export const NOMS = { bande: "de la bande", imposteur: "l'imposteur", mouette: "la Mouette" };
export function dessin(nom, classe = "") { const e = document.createElement("span"); e.className = "i-dessin " + classe; e.innerHTML = DESSINS[nom]; return e; }
