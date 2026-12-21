/* Lit le fichier .env (informations privées, jamais dans le dépôt).
   Seules les clés de NAVIGATEUR peuvent partir vers les pages : une clé ajoutée au .env sans être listée ici
   reste sur l'ordinateur et déclenche un avertissement (sans afficher sa valeur). */
import { readFileSync } from "node:fs";

export const NAVIGATEUR = ["MARIAGE_PRENOMS", "MARIAGE_PERSONNAGES", "MARIAGE_DATE", "MARIAGE_LIEU"];

export function lireTexte(texte) {
  const r = {};
  for (const brute of String(texte).replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const l = brute.trim(), i = l.indexOf("=");
    if (!l || l.startsWith("#") || i < 1) continue;
    const cle = l.slice(0, i).replace(/^export\s+/, "").trim(); let v = l.slice(i + 1).trim();
    const q = v[0]; if ((q === '"' || q === "'") && v.length > 1 && v.endsWith(q)) v = v.slice(1, -1);
    if (/^[A-Z][A-Z0-9_]*$/.test(cle)) r[cle] = v;
  }
  return r;
}

export function lireEnv(fichier) {
  let texte; try { texte = readFileSync(fichier, "utf8"); } catch (e) { return { present: false, navigateur: {}, ignorees: [] }; }
  const tout = lireTexte(texte), navigateur = {};
  for (const k of NAVIGATEUR) if (tout[k]) navigateur[k] = tout[k];
  return { present: true, navigateur, ignorees: Object.keys(tout).filter((k) => !NAVIGATEUR.includes(k)) };
}
