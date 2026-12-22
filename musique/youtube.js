/* Ce qu'il faut savoir d'un morceau YouTube, sans rien demander au réseau : lire un lien, deviner le titre et l'artiste
   d'après le nom de la vidéo, choisir le départ, expliquer une erreur. Logique pure, testée par tests/youtube.test.js.
   La lecture elle-même se fait uniquement dans le lecteur officiel de YouTube (lecteur.js, dans la fenêtre « Régie »). */
const HOTES = /^(www\.|m\.|music\.)?youtube(-nocookie)?\.com$/i, ID = /^[\w-]{11}$/;

/* « 95 », « 95s », « 1m35s », « 1h2m3s » → secondes, ou null */
export function lireTemps(t) {
  const r = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(String(t || "").trim()); if (!r || !r[0]) return null;
  return (+r[1] || 0) * 3600 + (+r[2] || 0) * 60 + (+r[3] || 0);
}
/* un lien → { video, t } ou { liste } ; null si ce n'est pas YouTube */
export function lireLien(texte) {
  let u; try { u = new URL(/^https?:\/\//i.test(texte) ? texte : "https://" + texte); } catch (e) { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const p = u.pathname.split("/").filter(Boolean), q = u.searchParams; let id = null;
  if (/^(www\.)?youtu\.be$/i.test(u.hostname)) id = p[0];
  else if (HOTES.test(u.hostname)) { if (p[0] === "watch") id = q.get("v"); else if (["shorts", "live", "embed", "v"].includes(p[0])) id = p[1]; else if (p[0] === "playlist") { const l = q.get("list"); return /^[\w-]{10,64}$/.test(l || "") ? { liste: l } : null; } }
  if (!ID.test(id || "")) return null; // « watch?v=…&list=… » : seulement la vidéo, ces listes-là sont souvent fabriquées par YouTube
  return { video: id, t: lireTemps(q.get("t") || q.get("start") || (/[#&]t=([\dhms]+)/.exec(u.hash) || [])[1]) };
}
/* tous les liens d'un texte collé (un par ligne, ou le message d'un bouton « Partager »), sans doublon */
export function lireLiens(texte) {
  const l = [], vus = new Set();
  for (const mot of String(texte || "").split(/[\s<>"']+/)) { if (!/youtu/i.test(mot)) continue; const x = lireLien(mot.replace(/^[([]+|[)\],.;!]+$/g, "")); if (!x) continue; const k = x.video || x.liste; if (!vus.has(k)) { vus.add(k); l.push(x); } }
  return l;
}

/* ================= titre et artiste ================= */
const BRUIT = "officiel|officielle|official|officiels|lyrics?|lyric|paroles?|audio|vid[ée]o|video ?clip|clip|visuali[sz]er|visuel|hd|hq|uhd|4k|8k|1080p|720p|remaster(?:ed|is[ée])?|restored|m\\/?v|music|full|explicit|version|with|avec|en|the|color|coded|sub|vostfr|traduction|live|album|single|original|new|nouveau|nouveaut[ée]|\\d{4}|and|et|[-–|/+&,.]";
const PAREN = new RegExp("\\s*[([【]\\s*(?:(?:" + BRUIT + ")\\s*)+[)\\]】]", "gi"), QUEUE = new RegExp("\\s*(?:[-–—|•/]\\s*)?\\b(?:clip (?:officiel|vid[ée]o)|vid[ée]o ?clip|official (?:music )?(?:video|audio|clip)|(?:music|lyrics?|official) video|audio officiel|vid[ée]o officielle|avec paroles|with lyrics|lyrics?|paroles|visuali[sz]er|remaster(?:ed|is[ée])?(?: \\d{4})?|\\d{4} remaster(?:ed)?|\\[?hd\\]?|hq|4k)\\s*$", "i");
const net = (t) => t.replace(/\s+/g, " ").replace(/^[\s\-–—|•:]+|[\s\-–—|•]+$/g, "").trim();
const sansInvite = (t) => net(t.replace(/\s*[([]\s*(?:feat|ft|featuring|prod)\b\.?[^)\]]*[)\]]/gi, "").replace(/\s+(?:feat|ft|featuring)\.?\s.*$/i, ""));
export const nomChaine = (c) => net(String(c || "").replace(/\s*-\s*Topic$/i, "").replace(/\s*VEVO$/i, "").replace(/([a-zà-ÿ])([A-ZÀ-Þ])/g, (m, a, b, i, s) => (/VEVO$/i.test(c) ? a + " " + b : m)).replace(/\s*[-–(]?\s*(?:cha[îi]ne officielle|official channel|officiel(?:le)?|official|music|tv)\)?$/i, ""));
const plat = (t) => t.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
/* « Artiste - Titre (Clip officiel) » + nom de la chaîne → { titre, artiste } : une proposition, l'hôte relit avant la partie */
export function devinerTitre(nom, chaine = "") {
  let t = net(String(nom || "")); const ch = nomChaine(chaine);
  t = net(t.replace(PAREN, "")); for (let i = 0, a; i < 4 && a !== t; i++) { a = t; t = net(t.replace(QUEUE, "")) || a; }
  const g = /^(.+?)\s*["“«]\s*([^"”»]{2,})\s*["”»]\s*$/.exec(t); if (g) return { titre: sansInvite(g[2]), artiste: sansInvite(g[1]) };
  const barre = t.split(/\s+[|•]\s+/); if (barre.length > 1 && /\s[-–—]\s/.test(barre[0])) t = net(barre[0]);
  const i = t.search(/\s[-–—|•]\s|\s?[:：]\s/); let artiste = ch, titre = t;
  if (i > 0) { const s = /^\s?[-–—|•:：]\s/.exec(t.slice(i)); artiste = net(t.slice(0, i)); titre = net(t.slice(i + s[0].length)); const c = plat(ch); if (c.length > 2 && plat(titre) === c) [artiste, titre] = [titre, artiste]; }
  return { titre: sansInvite(titre) || net(String(nom || "")) || "Sans titre", artiste: sansInvite(artiste) };
}

/* ================= lecture ================= */
/* départ de l'extrait, en secondes : celui du lien, sinon au hasard entre 15 % et 60 % en gardant de quoi jouer la manche */
export function choisirDepart(m, alea = Math.random, besoin = 45) {
  const d = m.duree || 0; if (m.t != null && (!d || m.t < d - 5)) return m.t; if (d < 20) return 0;
  const min = d * 0.15, max = Math.max(min, Math.min(d * 0.6, d - besoin)); return Math.round(min + alea() * (max - min));
}
/* codes d'erreur du lecteur officiel */
export const ERREURS = { 2: "lien incorrect", 5: "ce navigateur ne sait pas la lire", 100: "vidéo supprimée ou privée", 101: "le propriétaire interdit la lecture ailleurs que sur YouTube", 150: "le propriétaire interdit la lecture ailleurs que sur YouTube", 153: "YouTube refuse la lecture depuis cette page", delai: "la vidéo ne démarre pas" };
export const raison = (code) => ERREURS[code] || "lecture impossible (code " + code + ")";
export const mmss = (s) => (s == null || !isFinite(s) ? "" : Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"));

/* La vraie musique a-t-elle commencé ? Pendant une publicité ou une mise en mémoire tampon, l'état peut être « lecture » alors que la
   position du morceau n'avance pas. On exige deux avancées de suite, à l'endroit demandé. */
export function creerVeille() {
  let av = null, ok = 0, bloque = 0;
  return { raz() { av = null; ok = 0; bloque = 0; },
    /* etat = 1 en lecture ; t = position en s ; attendu = départ demandé → "joue" | "attend" */
    voir(etat, t, attendu = 0) {
      const avance = av != null && t > av + 0.01 && t < av + 3; if (etat !== 1 || t < attendu - 2) { ok = 0; bloque++; av = t; return "attend"; }
      if (avance) { ok++; bloque = 0; } else if (av != null && ++bloque > 4) ok = 0; av = t; return ok >= 2 ? "joue" : "attend"; } };
}
