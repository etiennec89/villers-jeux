/* Clins d'œil privés (mariage) : prénoms, date et lieu ne sont PAS ici, le dépôt est public.
   Ils viennent du fichier .env (modèle : .env.exemple), par l'un de ces deux chemins :
     - le serveur local les donne sur /api/env (serveur/env.mjs) ;
     - sur le site en ligne, on charge le .env une fois dans le navigateur de la télé (prive.html) : il reste dans ce navigateur.
   Sans eux : actif = false, phrase() = "", et les jeux affichent leur version neutre.

   Script classique : <script src="../commun/mariage.js"></script> puis window.VILLERS_MARIAGE
   Module           : import "../commun/mariage.js"; puis window.VILLERS_MARIAGE
   Les valeurs peuvent arriver un instant après l'ouverture : attendre VILLERS_MARIAGE.pret (promesse),
   ou écouter « villers-mariage » sur document. Toujours tester actif avant d'utiliser prenoms, ids, date ou lieu.
   ?date=AAAA-MM-JJ dans l'adresse simule une autre date. « maintenant » est facultatif (Date ou texte AAAA-MM-JJ). */
(function () {
  "use strict";
  const JOUR = 86400000, CLE = "villers_prive";
  const CLES = ["MARIAGE_PRENOMS", "MARIAGE_PERSONNAGES", "MARIAGE_DATE", "MARIAGE_LIEU"];
  // numéro de jour du calendrier local : insensible à l'heure et aux changements d'heure d'été
  const numeroJour = (a, m, j) => Math.round(Date.UTC(a, m - 1, j) / JOUR);
  const lire = (t) => { const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t || ""); if (!r) return null;
    const n = numeroJour(+r[1], +r[2], +r[3]); return new Date(n * JOUR).toISOString().slice(0, 10) === t ? n : null; }; // refuse le 31 février
  function aujourdhui(d) {
    if (typeof d === "string" && lire(d) != null) return lire(d);
    if (d == null) { let q = null; try { q = new URLSearchParams(location.search).get("date"); } catch (e) { /* hors navigateur */ } if (lire(q) != null) return lire(q); }
    const x = d == null ? new Date() : new Date(d);
    return numeroJour(x.getFullYear(), x.getMonth() + 1, x.getDate());
  }
  const liste = (t) => String(t || "").split(",").map((x) => x.trim().slice(0, 30)).filter(Boolean).slice(0, 2);
  const M = {
    actif: false, prenoms: [], ids: [], date: null, lieu: "",
    /* valeurs = { MARIAGE_PRENOMS, MARIAGE_PERSONNAGES, MARIAGE_DATE, MARIAGE_LIEU } ; renvoie true si c'est complet */
    definir(valeurs) {
      const v = valeurs || {};
      M.prenoms = liste(v.MARIAGE_PRENOMS); M.ids = liste(v.MARIAGE_PERSONNAGES);
      M.date = lire(v.MARIAGE_DATE) != null ? v.MARIAGE_DATE : null; M.lieu = String(v.MARIAGE_LIEU || "").slice(0, 80);
      M.actif = M.prenoms.length === 2 && !!M.date;
      if (typeof document !== "undefined" && document.dispatchEvent) document.dispatchEvent(new CustomEvent("villers-mariage"));
      return M.actif;
    },
    /* jours restants : 0 le jour J, négatif après, null si la date est inconnue */
    jours(maintenant) { return M.date ? lire(M.date) - aujourdhui(maintenant) : null; },
    estLeJour(maintenant) { return M.actif && M.jours(maintenant) === 0; },
    apres(maintenant) { return M.actif && M.jours(maintenant) < 0; },
    couple() { return M.prenoms.join(" et "); },
    /* années de mariage révolues (0 avant le premier anniversaire) */
    annees(maintenant) {
      if (!M.date) return 0;
      const d = new Date(aujourdhui(maintenant) * JOUR), [a, m, j] = M.date.split("-").map(Number);
      const passe = d.getUTCMonth() + 1 > m || (d.getUTCMonth() + 1 === m && d.getUTCDate() >= j);
      return Math.max(0, d.getUTCFullYear() - a - (passe ? 0 : 1));
    },
    phrase(maintenant) {
      if (!M.actif) return "";
      const n = M.jours(maintenant), qui = M.couple(), de = /^[aeiouyàâéèêëîïôöûüh]/i.test(qui) ? "d'" : "de ";
      if (n > 1) return `Plus que ${n} jours avant le mariage ${de}${qui}`;
      if (n === 1) return `C'est demain ! ${qui} se marient`;
      if (n === 0) return `C'est aujourd'hui ! ${qui} se marient${M.lieu ? " à " + M.lieu : ""}`;
      if (n === -1) return `${qui} se sont mariés hier. Vive les mariés !`;
      const ans = M.annees(maintenant);
      return `${qui} sont mariés depuis ${ans >= 1 ? ans + (ans > 1 ? " ans" : " an") : -n + " jours"}`;
    },
    /* ---- fichier .env chargé à la main (prive.html) ---- */
    importer(texte) {
      const v = {};
      for (const brute of String(texte).replace(/^\uFEFF/, "").split(/\r?\n/)) {
        const l = brute.trim(), i = l.indexOf("="); if (!l || l[0] === "#" || i < 1) continue;
        const k = l.slice(0, i).trim(); let x = l.slice(i + 1).trim(); const q = x[0];
        if ((q === '"' || q === "'") && x.length > 1 && x.endsWith(q)) x = x.slice(1, -1);
        if (CLES.includes(k) && x) v[k] = x; // le reste du fichier est ignoré, et n'est pas gardé
      }
      const ok = M.definir(v); if (ok) garder(v); else M.definir(relire()); // fichier incomplet : on garde ce qui marchait
      return ok;
    },
    effacer() { try { localStorage.removeItem(CLE); } catch (e) { /* */ } M.definir({}); },
    pret: null
  };
  function garder(v) { try { localStorage.setItem(CLE, JSON.stringify(v)); } catch (e) { /* navigation privée */ } }
  function relire() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } }
  globalThis.VILLERS_MARIAGE = M;
  if (typeof window === "undefined" || typeof localStorage === "undefined") { M.pret = Promise.resolve(M); return; }
  M.definir(relire());
  // le site en ligne n'a pas de /api/env : inutile d'y provoquer une erreur 404
  const enLigne = !/^http/.test(location.protocol) || /\.github\.io$/.test(location.hostname);
  M.pret = enLigne ? Promise.resolve(M) : fetch("/api/env", { cache: "no-store" }).then((r) => (r.ok && /json/.test(r.headers.get("content-type") || "") ? r.json() : {}))
    .then((v) => { if (v && v.MARIAGE_DATE) M.definir(v); return M; }).catch(() => M);
})();
