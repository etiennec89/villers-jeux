/* De la notation de airs.js aux événements à jouer : lecture des notes, accompagnement trouvé tout seul, arrangements.
   Logique pure : ni DOM ni WebAudio, testée par tests/partition.test.js. Les temps sont en noires, puis en secondes. */
const DEGRES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/* "E3^G|A2" → { notes: [{ t, d, m }], duree, mesures: [durées], anacrouse } ; m = numéro MIDI (60 = do du milieu) */
export function lire(air) {
  const notes = [], mesures = []; let t = 0, debutMesure = 0, lie = false;
  const re = /\s*(?:(\|)|(-)|([\^_=]?)([A-Ga-gz])([,']*)(\d*)(\/?)(\d*))/y; const s = air.n.trim(); re.lastIndex = 0;
  while (re.lastIndex < s.length) {
    const p = re.lastIndex, r = re.exec(s); if (!r) throw new Error(air.id + " : notation illisible à « " + s.slice(p, p + 8) + " »");
    if (r[1]) { mesures.push(+((t - debutMesure) / air.u).toFixed(4)); debutMesure = t; continue; }
    if (r[2]) { lie = true; continue; }
    const d = (+(r[6] || 1) / (r[7] ? +(r[8] || 2) : 1)) * air.u;
    if (r[4] !== "z") {
      const haut = r[4].toUpperCase();
      const m = 60 + DEGRES[haut] + (r[4] === haut ? 0 : 12) + (r[3] === "^" ? 1 : r[3] === "_" ? -1 : 0) + [...r[5]].reduce((x, c) => x + (c === "'" ? 12 : -12), 0);
      const avant = notes[notes.length - 1];
      if (lie && avant && avant.m === m && Math.abs(avant.t + avant.d - t) < 1e-6) avant.d += d; else notes.push({ t, d, m });
    }
    lie = false; t += d;
  }
  if (t - debutMesure > 1e-6) mesures.push(+((t - debutMesure) / air.u).toFixed(4));
  const anacrouse = air.m && mesures[0] < air.m ? mesures[0] * air.u : 0;
  return { notes, duree: t, mesures, anacrouse };
}

/* "Am", "Eb" → { bas: classe de hauteur de la fondamentale, sons: [trois classes] } */
export function accord(nom) {
  const r = /^([A-G])([b#]?)(m?)$/.exec(nom); if (!r) return null;
  const bas = (DEGRES[r[1]] + (r[2] === "b" ? 11 : r[2] === "#" ? 1 : 0)) % 12;
  return { nom, bas, sons: [bas, (bas + (r[3] ? 3 : 4)) % 12, (bas + 7) % 12] };
}
/* accords possibles dans une tonalité, avec une petite préférence (le premier est celui du repos) */
const POSSIBLES = {
  C: [["C", 0.3], ["G", 0.22], ["F", 0.16], ["Am", 0], ["Dm", 0]], G: [["G", 0.3], ["D", 0.22], ["C", 0.16], ["Em", 0], ["Am", 0]], D: [["D", 0.3], ["A", 0.22], ["G", 0.16], ["Bm", 0], ["Em", 0]],
  Am: [["Am", 0.3], ["E", 0.22], ["Dm", 0.12], ["C", 0.05], ["G", 0.05], ["F", 0.02]], Dm: [["Dm", 0.3], ["C", 0.2], ["A", 0.12], ["F", 0.02], ["Gm", 0]],
  Gm: [["Gm", 0.3], ["D", 0.22], ["Cm", 0.12], ["Eb", 0.02], ["Bb", 0.02], ["F", 0]], Cm: [["Cm", 0.3], ["G", 0.22], ["Fm", 0.12], ["Ab", 0], ["Eb", 0]]
};
/* accompagnement : [{ t, d, bas, sons }]. Imposé par air.acc, sinon le meilleur enchaînement (programmation dynamique) */
export function harmoniser(air, p = lire(air)) {
  if (air.acc === "-" || !air.m) return [];
  const mes = air.m * air.u, cases = [];
  if (air.acc) {
    const g = air.acc.split("|").map((x) => x.trim().split(/\s+/).map(accord));
    for (let t = p.anacrouse, i = 0; t < p.duree - 1e-6; t += mes, i++) { const a = g[i % g.length]; a.forEach((c, k) => { const d = mes / a.length, t0 = t + k * d; if (t0 < p.duree - 1e-6) cases.push({ t: t0, d: Math.min(d, p.duree - t0), ...c }); }); }
    return cases;
  }
  const pas = mes >= 4 && Math.abs(mes % 2) < 1e-6 ? mes / 2 : mes, liste = POSSIBLES[air.ton], creneaux = [];
  for (let t = p.anacrouse; t < p.duree - 1e-6; t += pas) creneaux.push({ t, d: Math.min(pas, p.duree - t) });
  const note = (c, a) => p.notes.reduce((s, n) => {
    const d = Math.min(n.t + n.d, c.t + c.d) - Math.max(n.t, c.t); if (d <= 1e-6) return s;
    return s + (d / c.d) * (a.sons.includes(n.m % 12) ? 1 : -0.7) + (Math.abs(n.t - c.t) < 1e-6 ? (a.sons.includes(n.m % 12) ? 0.35 : -0.35) : 0);
  }, 0);
  let pre = null; const chemins = [];
  creneaux.forEach((c, i) => {
    const ligne = liste.map(([nom, gout], k) => {
      const a = accord(nom), base = note(c, a) + gout + (i === 0 && k === 0 ? 0.4 : 0) + (i === creneaux.length - 1 ? (k === 0 ? 0.8 : k === 1 ? 0.2 : 0) : i === creneaux.length - 2 && k === 1 ? 0.3 : 0);
      if (!pre) return { v: base, de: -1, a };
      let m = -1e9, de = 0; pre.forEach((x, j) => { const v = x.v + (j === k ? 0.12 : 0) + (j === 1 && k === 0 ? 0.25 : 0) + (j === 2 && k === 1 ? 0.12 : 0); if (v > m) { m = v; de = j; } });
      return { v: base + m, de, a };
    });
    chemins.push(ligne); pre = ligne;
  });
  if (!pre) return [];
  let k = pre.reduce((m, x, j) => (x.v > pre[m].v ? j : m), 0);
  for (let i = creneaux.length - 1; i >= 0; i--) { cases[i] = { ...creneaux[i], ...chemins[i][k].a }; k = chemins[i][k].de; }
  return cases;
}

/* Les arrangements. niveau : 1 facile, 2 moyen, 3 corsé. tempo multiplie la vitesse ; envers = le son est retourné après rendu. */
export const ARRANGEMENTS = {
  boite: { nom: "Boîte à musique", niveau: 1, tempo: 0.92, octave: 12 },
  accordeon: { nom: "Accordéon du bal", niveau: 1, tempo: 1, octave: 0 },
  fanfare: { nom: "Fanfare municipale", niveau: 1, tempo: 1, octave: 0 },
  bits: { nom: "Console 8 bits", niveau: 2, tempo: 1.12, octave: 0 },
  ukulele: { nom: "Ukulélé sur le sable", niveau: 2, tempo: 1, octave: 0 },
  ralenti: { nom: "Au ralenti", niveau: 3, tempo: 0.45, octave: -12 },
  envers: { nom: "À l'envers", niveau: 3, tempo: 1, octave: 0, envers: true }
};
export const arrangementsDuNiveau = (n) => Object.keys(ARRANGEMENTS).filter((k) => (n >= 3 ? ARRANGEMENTS[k].niveau >= 2 : ARRANGEMENTS[k].niveau <= n));

/* → { evts: [{ t, d, m, i, v }] en secondes, duree }. i = instrument de synthe.js. La mélodie porte toujours melodie: true. */
export function arranger(air, style) {
  const A = ARRANGEMENTS[style] || ARRANGEMENTS.boite, p = lire(air), h = harmoniser(air, p), sec = 60 / (air.bpm * A.tempo), evts = [];
  const mettre = (t, d, m, i, v, plus) => evts.push({ t: t * sec, d: d * sec, m, i, v, ...plus });
  // recentrer la mélodie : entre le sol grave et le ré aigu, selon l'arrangement
  const moy = p.notes.reduce((s, n) => s + n.m * n.d, 0) / p.notes.reduce((s, n) => s + n.d, 0); let dec = A.octave;
  while (moy + dec < 64 + A.octave - 4) dec += 12; while (moy + dec > 77 + A.octave) dec -= 12;
  const inst = { boite: "boite", accordeon: "accordeon", fanfare: "cuivre", bits: "carre", ukulele: "corde", ralenti: "orgue", envers: "boite" }[style] || "boite";
  for (const n of p.notes) mettre(n.t, n.d, n.m + dec, inst, 0.8, { melodie: true });
  const grave = (pc) => 36 + ((pc + 12 - 0) % 12) + (pc < 4 ? 12 : 0), autour = (pc, c) => { let m = pc; while (m < c - 6) m += 12; while (m > c + 5) m -= 12; return m; };
  const ternaire = air.m && Math.abs((air.m * air.u) % 1.5) < 1e-6 && Math.abs((air.m * air.u) % 2) > 1e-6, temps = air.u === 0.5 && ternaire && air.m === 6 && air.bpm > 140 ? 1.5 : 1;
  for (const c of h) {
    const N = Math.max(1, Math.round(c.d / temps));
    if (style === "boite" || style === "envers") { const ordre = [0, 2, 1, 2]; for (let k = 0; k * 0.5 < c.d - 1e-6; k++) mettre(c.t + k * 0.5, 0.9, autour(c.sons[ordre[k % 4]], 65), "boite", 0.2); }
    else if (style === "ralenti") c.sons.forEach((pc) => mettre(c.t, c.d, autour(pc, 52), "orgue", 0.16));
    else if (style === "bits") { mettre(c.t, c.d * 0.9, grave(c.bas) + 12, "triangle", 0.5); for (let k = 0; k * 0.25 < c.d - 1e-6; k++) mettre(c.t + k * 0.25, 0.2, autour(c.sons[k % 3], 62), "carre", 0.12); }
    else for (let k = 0; k < N; k++) { // basse puis accords : poum tchac, ou poum tchac tchac à trois temps
      const t = c.t + k * temps; if (t >= c.t + c.d - 1e-6) break;
      const poum = ternaire && temps === 1 ? k % 3 === 0 : k % 2 === 0;
      if (style === "ukulele") { c.sons.forEach((pc, j) => mettre(t + j * 0.02, 0.8, autour(pc, 62), "corde", poum ? 0.26 : 0.18)); if (poum) mettre(t, 0.9, grave(c.bas) + 12, "corde", 0.4); mettre(t, 0.1, 60, poum ? "tape" : "froisse", 0.25); }
      else if (poum) { mettre(t, 0.8, grave(k % 4 === 2 ? c.sons[2] : c.bas) + (style === "accordeon" ? 12 : 0), style === "fanfare" ? "tuba" : "accordeon", style === "fanfare" ? 0.6 : 0.42); if (style === "fanfare") mettre(t, 0.2, 40, "caisse", 0.5); }
      else { c.sons.forEach((pc) => mettre(t, 0.35, autour(pc, 60), style === "fanfare" ? "cuivre" : "accordeon", 0.17)); if (style === "fanfare") mettre(t, 0.12, 60, "froisse", 0.35); }
    }
  }
  evts.sort((a, b) => a.t - b.t);
  return { evts, duree: p.duree * sec, sec };
}
