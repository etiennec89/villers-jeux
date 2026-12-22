/* Coup de feu à la crêperie — le cuistot automatique. Il sert à trois choses :
   jouer (« + bot » dans la salle d'attente), prouver que chaque niveau est faisable (tests), et souffler le prochain geste aux joueurs
   (flèche du premier niveau) : conseil() est exactement ce que le bot ferait à leur place.
   Il ne triche pas : il ne passe que par entree() (stick, A, B) et ne voit que ce que tout le monde voit. */
import { R, INGREDIENTS, crepeDe, cuite, brulee, memes, garnissable, commandePour, travailDe, marchable, distPoste, viserLancer, agirPoste, recettes } from "./regles.js";

const inclus = (a, b) => a.every((g) => b.includes(g));
const V4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], COINS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

/* distances à pied depuis un cuistot (parcours en largeur), avec la case d'où l'on vient */
export function parcours(e, x, z) {
  const n = e.W * e.L, d = new Int16Array(n).fill(-1), de = new Int16Array(n).fill(-1), i0 = Math.floor(x), j0 = Math.floor(z), f = [];
  if (!marchable(e, i0, j0)) return { d, de }; d[j0 * e.W + i0] = 0; f.push(j0 * e.W + i0);
  for (let k = 0; k < f.length; k++) { const c = f[k], i = c % e.W, j = (c / e.W) | 0; for (const [a, b] of V4) if (marchable(e, i + a, j + b)) { const v = (j + b) * e.W + i + a; if (d[v] < 0) { d[v] = d[c] + 1; de[v] = c; f.push(v); } } }
  return { d, de };
}
function acces(e, P, i, j) { // case d'où l'on touche ce poste ; un coin de la cuisine ne s'atteint qu'en diagonale
  let m = -1, md = 1e9; const voir = (l) => { for (const [a, b] of l) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= e.W || y >= e.L) continue; const v = y * e.W + x; if (P.d[v] >= 0 && P.d[v] < md) { md = P.d[v]; m = v; } } };
  voir(V4); if (m < 0) voir(COINS); return m < 0 ? null : { case: m, d: md };
}

/* où en est chaque crêpe, et à quelle commande elle est destinée */
function lecture(e) {
  const l = []; const voir = (o, ou, plus) => { const cr = crepeDe(o); if (cr) l.push({ cr, ou, assiette: o.t === "assiette", ...plus }); };
  for (const p of e.postes) voir(p.objet, p.type, { poste: p }); for (const c of e.chefs) voir(c.main, "main", { chef: c }); for (const o of e.sols) voir(o.objet, "sol", { sol: o }); for (const v of e.vols) voir(v.objet, "vol", {});
  const libres = new Set(l.filter((k) => !brulee(k.cr)));
  for (const q of [...e.commandes].sort((a, b) => a.reste - b.reste)) {
    let m = null, s = -1; for (const k of libres) { if (k.cr.pliee ? !memes(k.cr.garn, q.garn) : !inclus(k.cr.garn, q.garn)) continue; const v = (k.cr.pliee ? 10 : 0) + k.cr.garn.length * 3 + (k.assiette ? 1 : 0) + (k.ou === "main" ? 1 : 0) + Math.min(1, k.cr.cuit / R.cuisson); if (v > s) { s = v; m = k; } }
    if (m) { libres.delete(m); m.pour = q; m.manque = q.garn.filter((g) => !m.cr.garn.includes(g)); }
  }
  return l;
}
/* la meilleure chose à faire pour c ; prises = tâches des autres (pour ne pas faire deux fois la même) */
export function decider(e, c, prises) {
  const P = parcours(e, c.x, c.z), L = lecture(e), h = c.main, T = [], autres = prises.filter((t) => t && t.cle !== c.cle), pris = (k) => autres.some((t) => t.res === k), nb = (k) => autres.filter((t) => t.res === k).length;
  const va = (p, touche, prio, res, plus) => { if (!p || (touche === "a" && p.type !== "bac" && p.type !== "pate" && p.type !== "service" && p.type !== "poubelle" && p.type !== "pile" && pris("p" + p.id))) return; const a = acces(e, P, p.i, p.j); if (a) T.push({ cle: c.cle, genre: "poste", id: p.id, touche, case: a.case, res: res || "p" + p.id, s: prio - a.d * 0.55, ...plus }); };
  const chaque = (type, f) => e.postes.forEach((p) => { if (p.type === type) f(p); });
  const poserPlan = (prio, vers) => { chaque("plan", (p) => { if (!p.objet && V4.some(([a, b]) => P.d[(p.j + b) * e.W + p.i + a] >= 0 && p.i + a >= 0 && p.i + a < e.W)) va(p, "a", prio - (vers ? Math.hypot(p.x - vers.x, p.z - vers.z) * 0.6 : 0)); }); };
  const lancerVers = (prio) => { if (!h || c.cibleB) return; const essai = { ...c }; for (const p of e.postes) { if (p.type !== "billig" && !(p.objet && crepeDe(p.objet))) continue; const g = agirPoste(e, c, p, false); if (g !== "verser" && g !== "garnir") continue; const l = Math.hypot(p.x - c.x, p.z - c.z); essai.dx = (p.x - c.x) / l; essai.dz = (p.z - c.z) / l; const v = viserLancer(e, essai); if (v && v.poste === p.id) T.push({ cle: c.cle, genre: "lancer", id: p.id, touche: "b", res: "p" + p.id, s: prio - l * 0.2 }); } };

  // la mouette passe avant tout
  const m = e.mouette; if ((m.etat === "arrive" || m.etat === "picore") && !pris("mouette")) { const p = e.postes[m.cible], a = p && acces(e, P, p.i, p.j); if (a) T.push({ cle: c.cle, genre: "mouette", id: p.id, touche: null, case: a.case, res: "mouette", s: 30 - a.d * 1.5 }); }

  const proprete = e.postes.reduce((s, p) => s + (p.type === "pile" ? p.n : p.type === "evier" ? p.propres : 0), 0), planLibre = (p) => p.type === "planche" && !p.objet;
  if (h) {
    const cr = crepeDe(h), moi = L.find((k) => k.chef === c);
    if (cr) {
      if (brulee(cr)) chaque("poubelle", (p) => va(p, "a", 20, "jeter"));
      else if (cr.pliee && commandePour(e, cr) && h.t === "assiette") { chaque("service", (p) => va(p, "a", 25, "servir" + c.cle)); poserPlan(6, e.postes.find((p) => p.type === "service")); }
      else if (cr.pliee && h.t === "crepe" && commandePour(e, cr)) { if (proprete) { chaque("pile", (p) => p.n && va(p, "a", 22, "x")); chaque("evier", (p) => p.propres && va(p, "a", 22, "x")); } poserPlan(8); chaque("planche", (p) => planLibre(p) && va(p, "a", 6)); }
      else if (cr.pliee) { poserPlan(10); chaque("poubelle", (p) => va(p, "a", 2, "jeter")); }
      else if (moi && moi.pour && !moi.manque.length) { const k = e.postes.filter((p) => p.type === "planche").sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; chaque("planche", (p) => planLibre(p) && va(p, "a", 22)); poserPlan(9, k); }
      else { if (moi && moi.pour) e.postes.forEach((p) => { const o = p.objet; if (o && o.t === "ing" && garnissable(e, cr, o) && moi.manque.includes(o.k)) va(p, "a", 20); }); const k = moi && moi.pour && e.postes.find((p) => p.type === "bac" && moi.manque.includes(p.ing)); poserPlan(12, k); chaque("planche", (p) => planLibre(p) && va(p, "a", 6)); chaque("poubelle", (p) => va(p, "a", cr.garn.length && !(moi && moi.pour) ? 1 : -4, "jeter")); }
    } else if (h.t === "pate") { chaque("billig", (p) => { if (!p.objet) va(p, "a", 20); }); lancerVers(12); chaque("pate", (p) => va(p, "a", 0, "x")); poserPlan(-3); }
    else if (h.t === "sales") { chaque("evier", (p) => va(p, "a", 20, "x")); poserPlan(5, e.postes.find((p) => p.type === "evier")); }
    else if (h.t === "assiette") {
      for (const k of L) { if (!k.poste || k.assiette || brulee(k.cr) || !k.pour) continue; const pret = k.cr.pliee ? 24 : cuite(k.cr) && !k.manque.length && k.ou !== "planche" ? 20 : -99; if (pret > 0) va(k.poste, "a", pret); }
      if (!T.length || T.every((t) => t.genre === "mouette")) { const bientot = L.find((k) => k.pour && k.poste && !k.assiette && !k.cr.pliee); if (!bientot) chaque("pile", (p) => va(p, "a", 5, "x")); poserPlan(bientot ? -2 : 3); }
    } else { // ingrédient
      if (INGREDIENTS[h.k].couper && !h.coupe) { chaque("planche", (p) => planLibre(p) && va(p, "a", 20)); poserPlan(2); }
      else { const besoin = L.filter((k) => k.poste && k.pour && !k.cr.pliee && k.manque.includes(h.k)); besoin.forEach((k) => va(k.poste, "a", 22 - k.pour.reste * 0.02)); if (!T.some((t) => t.s > 5)) { lancerVers(10); poserPlan(besoin.length ? 4 : 3, besoin[0] && besoin[0].poste); } }
      if (T.every((t) => t.s < 1)) { chaque("bac", (p) => p.ing === h.k && !h.coupe && va(p, "a", 0, "x")); chaque("poubelle", (p) => va(p, "a", -3, "jeter")); }
    }
  } else {
    const uneLibre = e.postes.some(planLibre), circ = {}; const plus = (o) => { if (o && o.t === "ing") circ[o.k] = (circ[o.k] || 0) + 1; }; e.postes.forEach((p) => plus(p.objet)); e.chefs.forEach((q) => plus(q.main)); e.sols.forEach((o) => plus(o.objet)); e.vols.forEach((o) => plus(o.objet));
    const besoins = {}; for (const k of L) if (k.pour && k.ou !== "vol" && !k.cr.pliee) for (const g of k.manque) besoins[g] = (besoins[g] || 0) + 1;
    for (const p of e.postes) { const w = travailDe(p); if (!w || pris("t" + p.id)) continue;
      if (w.nom === "rallumer") { if (e.vent.etat === "calme") va(p, "b", p.objet ? 18 : 15, "t" + p.id); }
      else if (w.nom === "laver") va(p, "b", proprete === 0 ? 19 : proprete < 2 ? 11 : 4, "t" + p.id);
      else if (w.nom === "couper") { if (besoins[p.objet.k]) va(p, "b", 17, "t" + p.id); else va(p, "a", uneLibre ? 2 : 10); }
      else { const k = L.find((q) => q.poste === p); if (k && k.pour && !k.manque.length) va(p, "b", 21 - k.pour.reste * 0.02, "t" + p.id); } }
    for (const k of L) { const p = k.poste; if (!p) continue; const cr = k.cr;
      if (brulee(cr)) { va(p, "a", 16); continue; }
      if (cr.pliee) { if (k.pour && k.assiette) va(p, "a", 24); else if (!k.pour && k.ou === "planche") va(p, "a", 7); else if (k.ou === "planche" && !k.assiette && !proprete && L.some((q) => q.assiette && q.pour && !q.cr.pliee && !q.manque.length)) va(p, "a", 3); continue; } // toutes les assiettes attendent la planche : on la libère
      if (!cuite(cr)) continue; const complete = k.pour && !k.manque.length;
      if (complete && k.ou !== "planche" && (k.ou === "billig" || e.postes.some((q) => planLibre(q) && acces(e, P, q.i, q.j)))) { if (!proprete || k.assiette) va(p, "a", 17); else va(p, "a", 9); }
      else if (k.ou === "billig" && cr.cuit > R.cuisson + (complete ? 0 : 5)) va(p, "a", 14);
      else if (k.ou === "planche" && !complete && (!k.manque?.some((g) => circ[g]) || (!uneLibre && k.manque.some((g) => INGREDIENTS[g].couper)))) va(p, "a", uneLibre ? 3 : 10); // ne pas bloquer la planche
    }
    // une assiette pour une crêpe pliée ou prête
    const veut = L.filter((k) => k.poste && k.pour && !k.assiette && !brulee(k.cr) && (k.cr.pliee || (!k.manque.length && k.cr.cuit > R.cuisson - 2 && k.ou !== "planche") || (k.ou === "planche" && !k.manque.length))).length, enMain = e.chefs.filter((q) => q.main && q.main.t === "assiette" && !q.main.crepe).length;
    if (veut > enMain + nb("assiette")) { e.postes.forEach((p) => { if ((p.type === "pile" && p.n) || (p.type === "evier" && p.propres)) va(p, "a", 18, "assiette"); else if ((p.type === "plan" || p.type === "planche") && p.objet && p.objet.t === "assiette" && !p.objet.crepe) va(p, "a", 18, "assiette"); }); }
    for (const g in besoins) { const co = INGREDIENTS[g].couper; // un fruit entier ne se prend que si une planche l'attend, sinon on le reposerait aussitôt
      e.postes.forEach((p) => { const o = p.objet; if (o && o.t === "ing" && o.k === g && (o.coupe || !co || (p.type === "plan" && uneLibre)) && (p.type === "plan" || p.type === "planche")) va(p, "a", 17); });
      if ((!co || uneLibre) && besoins[g] > (circ[g] || 0) + nb("ing:" + g)) e.postes.forEach((p) => { if (p.type === "bac" && p.ing === g) va(p, "a", 13, "ing:" + g); }); }
    const libres = e.postes.filter((p) => p.type === "billig" && !p.objet).length, pates = e.chefs.filter((q) => q.main && q.main.t === "pate").length + e.vols.filter((v) => v.objet.t === "pate").length + nb("pate"), vives = L.filter((k) => !brulee(k.cr) && (k.pour || !k.cr.garn.length)).length;
    if (libres > pates && vives + pates < e.commandes.length + 1) { const prio = vives + pates < e.commandes.length ? 15 : 5; let posee = false; // une louche posée quelque part sert avant la jatte ; elle ne compte pas comme « en route », sinon personne ne la reprend
      e.postes.forEach((p) => { if ((p.type === "plan" || p.type === "planche") && p.objet && p.objet.t === "pate" && acces(e, P, p.i, p.j)) { posee = true; va(p, "a", prio + 1, "pate"); } }); if (!posee) chaque("pate", (p) => va(p, "a", prio, "pate")); }
    chaque("retour", (p) => { if (p.n) va(p, "a", proprete === 0 ? 18 : proprete < 2 ? 12 : 5); });
    e.postes.forEach((p) => { if (p.type === "plan" && p.objet && p.objet.t === "sales") va(p, "a", 12); if (p.type === "planche" && p.objet && (p.objet.t === "pate" || (p.objet.t === "assiette" && !p.objet.crepe) || (p.objet.t === "ing" && !travailDe(p) && !besoins[p.objet.k]))) va(p, "a", uneLibre ? 3 : 10); });
    for (const o of e.sols) { const a = { case: Math.floor(o.z) * e.W + Math.floor(o.x) }; a.d = P.d[a.case]; if (a.d >= 0 && !pris("s" + o.id)) T.push({ cle: c.cle, genre: "sol", id: o.id, touche: "a", case: a.case, res: "s" + o.id, s: 9 - a.d * 0.55 }); }
  }
  T.sort((a, b) => b.s - a.s); return T[0] || null;
}

/* ---------- pilotage ---------- */
export function creerBot(opt = {}) { return { tache: null, pause: 0, depuis: 0, revoir: 0, delai: opt.delai ?? 0.22, vitesse: opt.vitesse ?? 0.95, bloque: 0 }; }
/* bots = Map cle → bot (et, pour les humains, { tache } de leur conseil) ; renvoie { x, y, a, b } */
export function jouerBot(e, c, bots, dt) {
  const B = bots.get(c.cle), rien = { x: 0, y: 0, a: 0, b: 0 }; if (c.emporte > 0) { B.tache = null; return rien; }
  if (B.pause > 0) { B.pause -= dt; return rien; }
  B.revoir -= dt; B.depuis += dt;
  if (c.travail >= 0 && B.tache && B.tache.touche === "b") { if (e.mouette.etat === "loin" || B.revoir > 0) return rien; B.revoir = 0.5; } // il travaille : on le laisse finir
  else if (B.attendu) { B.attendu = false; B.tache = null; B.pause = B.delai; return rien; }
  if (!B.tache || B.revoir <= 0 || B.depuis > 7) { B.revoir = 0.3; const t = decider(e, c, [...bots.values()].map((b) => b.tache)); if (!t || !B.tache || t.genre !== B.tache.genre || t.id !== B.tache.id || t.touche !== B.tache.touche) B.depuis = 0; B.tache = t; }
  const t = B.tache; if (!t) return attendreAuCentre(e, c);
  const ou = Math.floor(c.z) * e.W + Math.floor(c.x) + 1000 * Object.values(e.coupures).reduce((s, k) => s * 2 + (k.coupe ? 1 : 0), 0); if (B.ou !== ou) { B.ou = ou; B.P = parcours(e, c.x, c.z); }
  const P = B.P;
  if (t.genre === "lancer") { const p = e.postes[t.id], l = Math.hypot(p.x - c.x, p.z - c.z), x = (p.x - c.x) / l, y = (p.z - c.z) / l; if (x * c.dx + y * c.dz > 0.99) { B.tache = null; B.pause = B.delai; return { x: 0, y: 0, a: 0, b: 1 }; } return { x: x * 0.3, y: y * 0.3, a: 0, b: 0 }; }
  const vise = t.touche === "b" ? c.cibleB : c.cibleA, p = t.genre === "sol" ? e.sols.find((o) => o.id === t.id) : e.postes[t.id]; if (!p) { B.tache = null; return rien; }
  if (t.genre !== "mouette" && vise && vise.genre === t.genre && vise.id === t.id) {
    if (t.touche === "b") { if (c.travail === t.id) return rien; B.attendu = true; return { x: 0, y: 0, a: 0, b: 1 }; }
    B.tache = null; B.pause = B.delai; return { x: 0, y: 0, a: 1, b: 0 };
  }
  if (t.touche === "a" && t.genre === "poste" && !c.main && vise && vise.genre === "sol" && B.depuis > 1.5) { B.tache = null; B.pause = B.delai; return { x: 0, y: 0, a: 1, b: 0 }; } // quelque chose traîne à ses pieds et passe avant le poste : il le ramasse
  // marcher : suivre le chemin de case en case, puis se tourner vers le poste
  const ici = Math.floor(c.z) * e.W + Math.floor(c.x); let but = t.case; if (P.d[but] < 0) { B.tache = null; return rien; }
  let x, z; if (ici === but) { x = p.x; z = p.z; if (t.genre === "sol" && Math.hypot(x - c.x, z - c.z) < 0.1) { B.tache = null; return rien; } } else { while (P.de[but] !== ici && P.de[but] >= 0) but = P.de[but]; x = (but % e.W) + 0.5; z = ((but / e.W) | 0) + 0.5; const ix = (ici % e.W) + 0.5, iz = ((ici / e.W) | 0) + 0.5; if (x !== ix && Math.abs(c.z - iz) > 0.22) { x = c.x + (x - ix) * 0.2; z = iz; } else if (z !== iz && Math.abs(c.x - ix) > 0.22) { z = c.z + (z - iz) * 0.2; x = ix; } }
  const l = Math.hypot(x - c.x, z - c.z) || 1; return { x: (x - c.x) / l * B.vitesse, y: (z - c.z) / l * B.vitesse, a: 0, b: 0 };
}
function attendreAuCentre(e, c) { // rien à faire : dégager le passage devant les postes, sans courir
  const libre = marchable(e, Math.floor(c.x), Math.floor(c.z)) && e.postes.every((p) => distPoste(c, p) > 0.55); if (libre) return { x: 0, y: 0, a: 0, b: 0 };
  const x = e.W / 2 - c.x, y = e.L / 2 - c.z, l = Math.hypot(x, y); return l < 1.2 ? { x: 0, y: 0, a: 0, b: 0 } : { x: x / l * 0.5, y: y / l * 0.5, a: 0, b: 0 };
}

/* ---------- le souffleur : verbe et cible du prochain geste, pour la flèche et le téléphone ---------- */
const NOMS = { pate: "la pâte", billig: "un billig", planche: "la planche", evier: "l'évier", pile: "les assiettes", service: "le comptoir", retour: "les assiettes sales", poubelle: "la poubelle", plan: "le plan de travail" };
export function conseil(e, c, conseils) {
  const t = decider(e, c, conseils); if (!t) return null; const p = t.genre === "sol" ? e.sols.find((o) => o.id === t.id) : e.postes[t.id]; if (!p) return null;
  let texte;
  if (t.genre === "mouette") texte = "Chasse la mouette !"; else if (t.genre === "sol") texte = "Ramasse par terre"; else if (t.genre === "lancer") texte = "Lance : bouton bleu";
  else if (t.touche === "b") texte = { plier: "Plie la crêpe : bouton bleu", couper: "Coupe : bouton bleu", laver: "Lave : bouton bleu", rallumer: "Rallume : bouton bleu" }[travailDe(p)?.nom] || "Appuie sur le bouton bleu";
  else { const h = c.main; texte = !h ? (p.type === "bac" ? "Prends : " + INGREDIENTS[p.ing].nom : p.type === "pate" ? "Prends de la pâte" : p.type === "pile" || p.type === "evier" ? "Prends une assiette" : p.type === "retour" ? "Prends les assiettes sales" : p.objet && crepeDe(p.objet) ? "Prends la crêpe" : "Prends") : p.type === "service" ? "Sers au comptoir !" : p.type === "poubelle" ? "Jette à la poubelle" : h.t === "ing" && crepeDe(p.objet) ? "Garnis la crêpe" : h.t === "assiette" && !h.crepe && p.objet ? "Prends la crêpe" : h.t === "pate" && p.type === "billig" ? "Verse sur le billig" : h.t === "sales" ? "Pose dans l'évier" : "Pose sur " + NOMS[p.type]; }
  return { ...t, x: p.x, z: p.z, texte };
}
export { recettes };
