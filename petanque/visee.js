/* Geste et mini-plan, sans DOM. Temps en secondes, angles en radians. */
export const ANGLE_MAX = 0.32, PAS_FIN = 0.0007;
export const TYPES = ['roulette', 'demi', 'portee', 'tir', 'but'];
export const NOMS = { roulette: 'Rouler', demi: 'Demi-portée', portee: 'Portée', tir: 'Tirer', but: 'Cochonnet' };
export const CRIS = ['Allez !', 'Quel bras !', 'Oh là là…', 'Santé !'];
export const borner = (n, a, b) => Math.max(a, Math.min(b, n));
export const angleBorne = (n) => borner(n, -ANGLE_MAX, ANGLE_MAX);
export function depuisGeste({ x0, y0, x, y, hauteur }) {
  if (![x0, y0, x, y, hauteur].every(Number.isFinite) || hauteur <= 0) return 0;
  const d = y0 - y;
  if (d < 24) return 0;
  const u = borner((d - 24) / Math.max(1, hauteur * 0.62 - 24), 0, 1);
  return u * u * (3 - 2 * u);
}
export function souffle(t, tenu = 0) {
  return Math.sin(t * Math.PI * 2 * 0.35) * (0.010 + 0.012 * borner((tenu - 4) / 4, 0, 1));
}
/* Même échelle sur les deux axes ; le rectangle entier reste visible. */
export function versPlan({ x, z }, { largeur, hauteur, sens = 1, marge = 12 }) {
  const e = Math.min((largeur - 2 * marge) / 4, (hauteur - 2 * marge) / 15);
  return { x: largeur / 2 + x * sens * e, y: hauteur / 2 + z * sens * e };
}
export function versTerrain({ x, y }, { largeur, hauteur, sens = 1, marge = 12 }) {
  const e = Math.min((largeur - 2 * marge) / 4, (hauteur - 2 * marge) / 15);
  return { x: (x - largeur / 2) / e * sens, z: (y - hauteur / 2) / e * sens };
}
/* « fin » est à l'heure de la télé ; decalage = heure du téléphone moins heure de la télé. */
export const secondes = (fin, decalage, maintenant) => Math.max(0, Math.ceil((fin + (decalage || 0) - maintenant) / 1000));
const nombre = (x, a, b) => typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b;
export function propre(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || !Number.isSafeInteger(m.tour) || m.tour < 1) return null;
  const base = { t: m.t, tour: m.tour };
  if (m.t === 'vise' || m.t === 'tir') {
    if (!TYPES.includes(m.type) || !nombre(m.angle, -ANGLE_MAX, ANGLE_MAX) || !nombre(m.force, 0, 1) || !nombre(m.effet, -1, 1)) return null;
    return { ...base, angle: m.angle, force: m.force, type: m.type, effet: m.effet };
  }
  if (m.t === 'poser' && nombre(m.x, -2, 2) && nombre(m.z, -7.5, 7.5)) return { ...base, x: m.x, z: m.z };
  if (m.t === 'pret') return base;
  if (m.t === 'pari' && typeof m.oui === 'boolean') return { ...base, oui: m.oui };
  if (m.t === 'cri' && Number.isInteger(m.cri) && m.cri >= 0 && m.cri < CRIS.length) return { ...base, cri: m.cri };
  return null;
}
