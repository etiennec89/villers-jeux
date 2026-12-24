/* Avatars de Villers : assemble un personnage à partir de sa fiche (fiches.js) et de la boîte de pièces (pieces.glb).

   creerAvatar(id | fiche, opt) → Promise<rig | null>     rig prêt pour posePilot (kart/pilots.js) : mêmes nœuds, mêmes repères
     opt : { mode: "kart" | "mount", legs, hipY, wheel } comme loadPilot ; taille: 128 | 256 (finesse du visage)
   precharger(id)                 charge les pièces, assemble et peint d'avance
   rig.visage.exprimer(nom, s)    neutre, sourire, effort, surprise, victoire, decu, etourdi, dort, clin (s secondes, ou jusqu'au prochain)
   rig.visage.regarder(x)         -1 : à sa droite, 0 : devant, 1 : à sa gauche
   rig.visage.maj(dt)             clignement et retour au calme ; vivre(rig, dt) fait aussi suivre les cheveux
   rig.objet                      objet fétiche, tenu dans la main droite ; caché par défaut : rig.montrerObjet(true)
   creerObjet(id)                 le même objet, seul (podium, arrière du kart)

   Une seule matière et une seule géométrie par articulation : couleurs et ombres douces dans les sommets, visage dans un atlas de
   16 expressions qu'on décale. Une fois « cuit » (kart/fusion.js, boum/persos.js), un personnage = 1 appel de dessin.
   Créations originales : formes, proportions, visages et animations sont faits pour ce jeu. */
import * as THREE from "../../kart/vendor/three.module.min.js";
import { GLTFLoader } from "../../kart/vendor/GLTFLoader.js";
import { FICHES } from "./fiches.js";
import { peindreVisages, CASES, CHAMP, BLANC, BARBES, mel } from "./visage.js";

export const aUnAvatar = (id) => Object.prototype.hasOwnProperty.call(FICHES, id);
const URL_PIECES = new URL("./pieces.glb", import.meta.url).href;

/* ---------- boîte de pièces ---------- */
let BOITE = null; // nom → [{ role, p, n, o, i }]
export function chargerPieces() {
  if (!BOITE) { BOITE = new Promise((ok, ko) => new GLTFLoader().load(URL_PIECES, (g) => {
    const B = {}; for (const o of g.scene.children) { const L = (B[o.name] = []);
      o.traverse((m) => { if (!m.isMesh) return; const A = m.geometry.attributes, k = A.position.count, p = new Float32Array(k * 3), n = new Float32Array(k * 3), w = new Float32Array(k), s = o.scale.x;
        for (let i = 0; i < k; i++) { p[i * 3] = A.position.getX(i) * s; p[i * 3 + 1] = A.position.getY(i) * s; p[i * 3 + 2] = A.position.getZ(i) * s; n[i * 3] = A.normal.getX(i); n[i * 3 + 1] = A.normal.getY(i); n[i * 3 + 2] = A.normal.getZ(i); w[i] = A._ombre.getX(i) * 255 / 200; }
        L.push({ role: m.material.name, p, n, o: w, i: m.geometry.index.array }); m.geometry.dispose(); }); }
    for (const o of g.scene.children) if (o.userData.crane) { const h = o.userData.crane; B[o.name].crane = (q) => (parseInt(h[h.length - 1 - (q >> 2)] || "0", 16) >> (q & 3)) & 1; }
    ok(B); }, undefined, ko)); BOITE.catch(() => { BOITE = null; }); }
  return BOITE;
}

/* ---------- fiche complète : couleurs de tous les rôles ---------- */
const DEFAUTS = { metal: "#c3c8ce", noir: "#26262b", or: "#e6b645", bande: "#d23c3c", ecran: "#cfe3ee", perle: "#fbf6ea", etoile: "#ffd23f", ceinture: "#4a3222", cheville: "#f2ede2", semelle: "#f7f3ea", bouton: "#e9e2d2", doublure: "#1c2036", cordon: "#f3f0e8", blanc: "#fdfbf5",
  raie: "#23305a", raie2: "#c9ced6", fleur: "#f6f3ea", coeur: "#f2c14e", chaine: "#dcae42", pendentif: "#dcae42", ambre: "#dd8f2f", caoutchouc: "#2c3038", echarpe: "#e6d6bd", tablier: "#4c5157", tache1: "#d9823b", tache2: "#5f9bb5", tache3: "#d9b64a", sac: "#e8dcc0", rose1: "#d23a4a", rose2: "#f2b632", tige: "#5d8a4a", fourrure: "#e9d7ba",
  bleu: "#3f7fc4", salopette: "#f0b91c", soleil: "#f0852a", soleil2: "#f9a63c", bois: "#a65a28", clair: "#ecd2a0", laiton: "#d9a43a", rouge: "#d8413a", cuir: "#7a4a2c", papier: "#fbf6e8", creme: "#f4e6c4", poil: "#8a5a34", rose: "#f08bab", jaune: "#f6c445", vert: "#5cb26a", parchemin: "#e5c78e", verre: "#dcebf0", cafe: "#5b3a24", gris: "#6d747d", ecran_o: "#1d2436", gaufre: "#e0a558", sable: "#ead9a8", elastique: "#d8413a" };
export function completer(f) {
  const F = { tete: "ovale", larg: 1, haut: 1, rose: .45, oreilles: 1, corps: "droit", taille: 1, cheveux: "#4a3020", plus: [], ...f }, t = F.tenue || {}, c = t.c || "#3f7fc4";
  F.joues = f.joues || mel(F.peau, "#ee5f4c", .55); F.yeux = { couleur: "#5a3a22", ...F.yeux }; F.sourcils = { ...F.sourcils }; F.bouche = { ...F.bouche }; F.nez = [].concat(F.nez || "rond");
  F.encre = "#2b1a18"; F.encreCheveux = mel(F.cheveux, "#1d1210", .38); F.traitDoux = mel(F.peau, "#7a2f1e", .55); F.traitBouche = mel(F.peau, "#4a1418", .82); F.levre = mel(F.peau, "#d0504e", .4);
  const p = t.pieds || ["basket", "#f2efe8"];
  F.C = { ...DEFAUTS, peau: F.peau, nez: mel(F.peau, "#ea6f50", .13), creux: mel(F.peau, "#b5472e", .32), cheveux: F.cheveux, meches: F.meches || mel(F.cheveux, "#ffd9a0", .12), racines: F.meches ? mel(F.cheveux, "#000000", .3) : F.cheveux, ombre: mel(F.peau, F.cheveux, .55), monture: (F.lunettes && F.lunettes[1]) || "#26262a", chapeau: (F.chapeau && F.chapeau[1]) || "#1d2742",
    haut: c, manche: c, poignet: mel(c, "#000000", .1), col: t.col || t.dedans || c, revers: t.revers || mel(c, "#000000", .12), dedans: t.dedans || "#f4f1ea", cravate: t.cravate || "#23305a", bas: t.bas || "#2f3a56", jambe: F.peau, chaussure: p[1] || "#f2efe8", ...F.couleurs };
  F.pieds = p[0]; F.tenue = t; return F;
}

/* ---------- tenues : pièces du buste, puis sortes de bras (haut, avant) ---------- */
const TENUES = {
  tshirt: [["encolure_ronde"], "bras_court", "avant_nu"], chemise: [["encolure_v", "patte", "boutons", "col_chemise"], "bras_manche", "avant_manche"], chemise_courte: [["encolure_v", "patte", "boutons", "col_chemise"], "bras_court", "avant_nu"],
  chemise_retroussee: [["encolure_v", "patte", "boutons", "col_chemise", "poche"], "bras_manche", "avant_retrousse"], chemise_ballon: [["encolure_v", "patte", "boutons", "col_chemise"], "bras_ballon", "avant_ballon"], blouse_ballon: [["encolure_ronde"], "bras_ballon", "avant_ballon"],
  robe: [["encolure_v", "motif_fleurs"], "bras_ballon", "avant_ballon"], pull_rond: [["col_rond", "ourlet"], "bras_manche", "avant_manche"], pull_col: [["col_chemise", "ourlet"], "bras_manche", "avant_manche"], pull_torsade: [["col_rond", "ourlet", "motif_torsades"], "bras_manche", "avant_manche"],
  col_roule: [["col_roule", "ourlet_blanc"], "bras_manche", "avant_manche"], sweat: [["capuche", "poche_ventre", "ourlet"], "bras_manche", "avant_manche"], parka: [["capuche", "gilet_ouvert"], "bras_manche", "avant_manche"], blouson: [["zip", "fourrure", "ourlet"], "bras_manche", "avant_manche"],
  costume: [["plastron", "cravate", "col_chemise", "revers", "pans"], "bras_manche", "avant_manche"], blazer: [["plastron_col_v", "col_chemise", "revers", "pans"], "bras_manche", "avant_manche"], blouse_ouverte: [["gilet_ouvert", "encolure_dedans"], "bras_manche", "avant_manche"], gilet: [["gilet_ouvert", "encolure_dedans"], "bras_manche", "avant_manche"],
  veste_ouverte: [["gilet_ouvert", "tshirt_dedans"], "bras_manche", "avant_manche"], marin: [["plastron", "raies_marin", "col_marin"], "bras_manche", "avant_manche"], peignoir: [["peignoir"], "bras_manche", "avant_manche"], barboteuse: [["bebe_barboteuse"], "bras_nu", "avant_nu"]
};
export const LISTE_TENUES = Object.keys(TENUES);
const SUR_TETE = /^(oreille|lunettes|ecouteur|chapeau)/, SOUS_CHAPEAU = { beret: .405, casque: .40, bob: .42, paille: .42 }; // au-dessus, les cheveux sont rabattus sous le chapeau

/* ---------- assemblage ---------- */
const lin = new Map(); const lineaire = (h) => { if (!lin.has(h)) { const c = new THREE.Color(h); lin.set(h, [c.r, c.g, c.b]); } return lin.get(h); };
class Tas { // une géométrie en construction
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  poser(piece, F, t = {}) { // t : { e: [ex, ey, ez], c: centre de l'échelle, d: décalage, miroir, plafond, sommet : enfermé au-dessus, crane(triangle) → 1 si les cheveux le cachent }
    const [ex, ey, ez] = t.e || [1, 1, 1], [cx, cy, cz] = t.c || [0, 0, 0], [dx, dy, dz] = t.d || [0, 0, 0], w = .02 / 4;
    for (const { role, p, n, o, i } of piece) { const base = this.p.length / 3, k = o.length, peau = lineaire(F.peau), col = lineaire(role === "visage" ? F.peau : F.C[role] || "#ff00ff"), face = role === "visage", Z = face && F.barbe && BARBES[F.barbe.type];
      for (let v = 0; v < k; v++) { let x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2];
        const u = .5 - z / CHAMP, vv = y / CHAMP;
        if (Z && x > -.03) { const q = relief(Z, Math.abs(z), y, x) * .0095 * Z.force; x += n[v * 3] * q; y += n[v * 3 + 1] * q; z += n[v * 3 + 2] * q; }
        if (t.plafond && y > t.plafond) { const f = Math.max(.02, 1 - (y - t.plafond) * 9); y = t.plafond + (y - t.plafond) * .25; const r = Math.min(1, .93 * f + .05); x *= r; z *= r; }
        x = (x - cx) * ex + cx + dx; y = (y - cy) * ey + cy + dy; z = (z - cz) * ez + cz + dz; this.p.push(x, y, z);
        const a = n[v * 3] / ex, b = n[v * 3 + 1] / ey, c = n[v * 3 + 2] / ez, l = Math.hypot(a, b, c) || 1; this.n.push(a / l, b / l, c / l);
        const s = o[v]; if (face) { this.c.push(s, s, s); this.u.push(u / 4, vv / 4); } else { this.c.push(col[0] * s, col[1] * s, col[2] * s); this.u.push(w, w); } }
      const cime = t.sommet || 9, dessous = (q) => Math.min(p[i[q] * 3 + 1], p[i[q + 1] * 3 + 1], p[i[q + 2] * 3 + 1]) > cime; // enfermé sous le chapeau : on ne pose pas
      if (!face) { for (let q = 0; q < i.length; q += 3) if (!dessous(q)) this.i.push(base + i[q], base + i[q + 1], base + i[q + 2]); continue; }
      // tête : l'avant lit la texture, l'arrière prend la couleur de peau (sommets doublés à la limite)
      const dos = new Map(), arriere = (v) => { if (!dos.has(v)) { const j = this.p.length / 3, b = (base + v) * 3; this.p.push(this.p[b], this.p[b + 1], this.p[b + 2]); this.n.push(this.n[b], this.n[b + 1], this.n[b + 2]); const s = o[v]; this.c.push(peau[0] * s, peau[1] * s, peau[2] * s); this.u.push(w, w); dos.set(v, j); } return dos.get(v); };
      for (let q = 0; q < i.length; q += 3) { const T = [i[q], i[q + 1], i[q + 2]]; if (dessous(q) || (t.crane && t.crane(q / 3))) continue; if (T.every((v) => p[v * 3] > .012)) T.forEach((v) => this.i.push(base + v)); else T.forEach((v) => this.i.push(arriere(v))); }
    }
  }
  geometrie() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.userData.keep = g.userData.partage = true; return g; }
}
/* épaisseur de la barbe en un point du visage : 0 hors de la zone peinte, 1 au cœur */
function relief(Z, h, y, x) { const b = Z.bord; let lim = b[b.length - 1][1]; if (b[0][0] < .1 && h > b[0][0]) return 0; for (let i = 1; i < b.length; i++) if (h >= b[i][0] && h <= b[i - 1][0]) { const t = (h - b[i][0]) / ((b[i - 1][0] - b[i][0]) || 1); lim = b[i][1] + (b[i - 1][1] - b[i][1]) * t; break; }
  const d = lim - y, m = Math.hypot(h / .058, (y - .124) / .024); return Math.max(0, Math.min(1, d / .02)) * Math.max(0, Math.min(1, (m - .8) / .5)) * Math.min(1, Math.max(0, (x + .03) / .05)); }

/* articulations, par corps : [parent, x, y, z] */
const OS = {
  droit: { bassin: [null, 0, .1, 0], torse: ["bassin", 0, .06, 0], tete: ["torse", 0, .438, 0], epaule: ["torse", 0, .338, .176], hanche: ["bassin", .01, -.04, .078] },
  cintre: { bassin: [null, 0, .1, 0], torse: ["bassin", 0, .06, 0], tete: ["torse", 0, .438, 0], epaule: ["torse", 0, .338, .160], hanche: ["bassin", .01, -.04, .076] },
  bebe: { bassin: [null, 0, .1, 0], torse: ["bassin", 0, .06, 0], tete: ["torse", 0, .278, 0], epaule: ["torse", 0, .192, .142], hanche: ["bassin", .01, -.03, .078] }
};
const BRAS = .18, AVANT = .155, CUISSE = .21, MOLLET = .20, PIVOT = .30;

function assembler(F, B) { // → { nœud: géométrie }
  const T = {}, tas = (n) => (T[n] = T[n] || new Tas()), P = (n) => { if (!B[n]) console.error("avatar : pièce inconnue", n); return B[n] || []; };
  const bebe = F.corps === "bebe", ten = TENUES[F.tenue.haut] || TENUES.tshirt, E = [1, F.haut, F.larg], jupe = F.tenue.haut === "robe" || F.tenue.jupe;
  // tête
  const t = tas("tete"), pl = F.chapeau && SOUS_CHAPEAU[F.chapeau[0]], marge = F.chapeau && F.chapeau[0] === "casque" ? .06 : .03, coif = "coif_" + F.coiffure, chevelu = F.coiffure && F.coiffure !== "chauve";
  t.poser(P("tete_" + F.tete), F, { e: E, crane: chevelu && !pl && P(coif).crane, sommet: pl && pl + marge }); const nz = F.nez[1] || 1; t.poser(P("nez_" + F.nez[0]), F, { e: [nz, nz * F.haut, nz], c: [.225, .216, 0] });
  const joue = F.tete === "bebe" ? .012 : 0; // oreilles agrandies autour de leur attache
  for (const s of [-1, 1]) { const q = P("oreilles").map((r) => demi(r, s)); t.poser(q, F, { e: [F.oreilles, F.oreilles, F.oreilles], c: [-.012, .245, s * .255], d: [0, 0, s * (F.larg - 1) * .26 + s * joue] }); }
  if (chevelu) t.poser(P(coif), F, { e: E, plafond: pl, sommet: pl && pl + marge });
  if (F.frange && !pl) t.poser(P("coif_frange").map((r) => garder(r, (x, y, z) => x > .09 && y > .27 && Math.abs(z) < .2)), F, { e: E, d: [.006, 0, 0] }); // une frange devant un chignon ou une queue
  if (F.lunettes) { const k = F.lunettes[2] || 1; t.poser(P("lunettes_" + F.lunettes[0]), F, { e: [1, F.haut * k, F.larg * k], c: [0, F.lunettes[2] ? .262 : 0, 0] }); }
  if (F.chapeau) t.poser(P("chapeau_" + F.chapeau[0]), F, { e: E });
  for (const n of F.plus) if (SUR_TETE.test(n)) t.poser(P(n), F, { e: /lunettes/.test(n) ? E : [1, 1, 1], d: [0, 0, 0] });
  if (B[coif + "__libre"]) tas("cheveux_libres").poser(P(coif + "__libre"), F, { e: E, d: [0, -PIVOT, 0], plafond: pl, sommet: pl && pl + marge });
  tas("etoiles").poser(P("etoiles"), F);
  // buste et bassin
  const b = tas("torse"); b.poser(P("torse_" + F.corps), F); for (const n of ten[0]) b.poser(P(n), F); for (const n of F.plus) if (!SUR_TETE.test(n) && n !== "bracelets") b.poser(P(n), F);
  if (F.corps === "bebe") tas("bassin").poser(P("bassin_simple"), F, { e: [1.05, .9, 1.02] }); else { tas("bassin").poser(P(jupe ? "bassin_jupe" : "bassin_simple"), F); if (!jupe && F.tenue.ceinture !== false && /^chemise/.test(F.tenue.haut)) b.poser(P("ceinture"), F); }
  // membres (les deux côtés partagent la même géométrie ; les doigts sont symétriques)
  tas("epaule").poser(P(ten[1]), F); tas("coude").poser(P(ten[2]), F); if (F.plus.includes("bracelets")) tas("coude").poser(P("bracelets"), F);
  tas("poignet").poser(P("paume"), F); tas("poignet").poser(P("pouce"), F, { d: [.022, -.028, 0] }); tas("doigts").poser(P("doigts"), F);
  const courtes = bebe || F.tenue.court || jupe; tas("hanche").poser(P(courtes ? "cuisse_courte" : "cuisse"), jupe ? { ...F, C: { ...F.C, bas: F.C.haut } } : F); tas("genou").poser(P(courtes ? "mollet_nu" : "mollet"), F); tas("cheville").poser(P("pied_" + F.pieds), F);
  if (F.objet) tas("objet").poser(P("objet_" + F.objet), F);
  return Object.fromEntries(Object.entries(T).map(([n, q]) => [n, q.geometrie()]));
}
const demi = (r, s) => garder(r, (x, y, z) => z * s >= 0, 1); // un seul côté (z du signe de s)
function garder(r, dedans, nb = 3) { // garde les triangles dont les « nb » premiers sommets passent le test
  const map = new Map(), out = { role: r.role, p: [], n: [], o: [], i: [] }; for (let q = 0; q < r.i.length; q += 3) { let ok = true; for (let d = 0; d < nb; d++) { const v = r.i[q + d] * 3; if (!dedans(r.p[v], r.p[v + 1], r.p[v + 2])) ok = false; } if (!ok) continue; for (let d = 0; d < 3; d++) { const v = r.i[q + d]; if (!map.has(v)) { map.set(v, out.o.length); for (let e = 0; e < 3; e++) { out.p.push(r.p[v * 3 + e]); out.n.push(r.n[v * 3 + e]); } out.o.push(r.o[v]); } out.i.push(map.get(v)); } } return out; }

/* ---------- visage : texture partagée par personnage, expression par décalage ---------- */
function texture(F, taille) { const x = new THREE.CanvasTexture(peindreVisages(F, taille)); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; x.userData.keep = true; return x; }
export class Visage {
  constructor(tex) { this.tex = tex; this.base = "neutre"; this.nom = ""; this.fin = 0; this.t = Math.random() * 3; this.prochain = 1 + Math.random() * 3; this.regard = 0; this.vu = ""; this.afficher("neutre"); }
  exprimer(nom, s) { if (!CASES[nom]) return; if (s) { this.nom = nom; this.fin = this.t + s; } else { this.base = nom; } }
  regarder(x) { this.regard = x > .22 ? 1 : x < -.22 ? 2 : Math.abs(x) < .14 ? 0 : this.regard; }
  maj(dt) { this.t += dt; if (this.nom && this.t > this.fin) this.nom = ""; let e = this.nom || this.base;
    if (this.t > this.prochain + .13) this.prochain = this.t + (Math.random() < .18 ? .12 : 1.8 + Math.random() * 3.2); // de temps en temps, deux clignements de suite
    if (this.t > this.prochain && (e === "neutre" || e === "sourire" || e === "decu")) e = "cligne"; this.afficher(e); }
  afficher(e) { const L = CASES[e], [x, y] = L[Math.min(this.regard, L.length - 1)], k = x + "," + y; if (k === this.vu) return; this.vu = k; this.tex.offset.set(x / 4, (3 - y) / 4); }
}

/* ---------- souplesse : ce qui pend suit la tête avec un temps de retard ---------- */
const borne = (x, m) => Math.max(-m, Math.min(m, x));
export function vivre(r, dt) {
  const V = r.visage; if (!V) return; dt = Math.min(dt, .05); V.maj(dt); const h = r.cheveux; if (!h || dt <= 0) return;
  const q = r.souple || (r.souple = { x: 0, z: 0, vx: 0, vz: 0, px: 0, py: 0, pz: 0, neuf: true }), ax = r.head.rotation.x + r.torso.rotation.x, ay = r.head.rotation.y + r.torso.rotation.y, az = r.head.rotation.z + r.torso.rotation.z;
  if (q.neuf) { q.px = ax; q.py = ay; q.pz = az; q.neuf = false; }
  const wx = (ax - q.px) / dt, wy = (ay - q.py) / dt, wz = (az - q.pz) / dt; q.px = ax; q.py = ay; q.pz = az;
  const vent = r.vent || 0, cx = borne(-ax * .55 - wx * .05 + wy * .035, .34), cz = borne(-az * .55 - wz * .05 - vent * (.24 + .06 * Math.sin(r.t * 17)), .4);
  for (let i = 0; i < 2; i++) { const d = dt / 2; q.vx += ((cx - q.x) * 130 - q.vx * 11) * d; q.vz += ((cz - q.z) * 130 - q.vz * 11) * d; q.x += q.vx * d; q.z += q.vz * d; }
  h.rotation.set(borne(q.x, .4), 0, borne(q.z, .45));
}

/* ---------- personnage ---------- */
const CUIT = new Map();
async function modele(id, fiche, taille) { // géométries, texture et matière, partagées par toutes les copies d'un même personnage
  const cle = id + "|" + taille; if (id && CUIT.has(cle)) return CUIT.get(cle);
  const p = (async () => { const B = await chargerPieces(), F = completer(fiche), tex = texture(F, taille), mat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true }); mat.name = "avatar"; mat.userData.keep = true; return { F, G: assembler(F, B), tex, mat }; })();
  if (id) { CUIT.set(cle, p); p.catch(() => CUIT.delete(cle)); } return p;
}
export const precharger = (id, taille = 256) => modele(id, FICHES[id], taille).then(() => true);

export async function creerAvatar(qui, opt = {}) {
  const id = typeof qui === "string" ? qui : null, fiche = id ? FICHES[id] : qui; if (!fiche) return null;
  const { F, G, tex, mat } = await modele(id, fiche, opt.taille || 256), O = OS[F.corps], bebe = F.corps === "bebe";
  const noeud = (nom, parent, x, y, z, geo) => { const o = new THREE.Group(); o.name = nom; o.position.set(x, y, z); if (geo) o.add(new THREE.Mesh(geo, mat)); parent.add(o); return o; };
  const root = new THREE.Group(); root.name = "pilote"; const pelvis = noeud("bassin", root, ...O.bassin.slice(1), G.bassin), torso = noeud("torse", pelvis, ...O.torse.slice(1), G.torse), head = noeud("tete", torso, ...O.tete.slice(1), G.tete);
  const stars = noeud("etoiles", head, 0, .63, 0, G.etoiles), cheveux = G.cheveux_libres ? noeud("cheveux_libres", head, 0, PIVOT, 0, G.cheveux_libres) : null; stars.visible = false;
  const arms = [["L", -1], ["R", 1]].map(([s, sd]) => { const sh = noeud("epaule_" + s, torso, O.epaule[1], O.epaule[2], sd * O.epaule[3], G.epaule); sh.rotation.order = "YXZ"; if (bebe) sh.scale.setScalar(.74);
    const el = noeud("coude_" + s, sh, 0, -BRAS, 0, G.coude), wr = noeud("poignet_" + s, el, 0, -AVANT, 0, G.poignet), fing = noeud("doigts_" + s, wr, 0, -.064, 0, G.doigts); return { sh, el, wr, fing, th: null, sd }; });
  const legs = [["L", -1], ["R", 1]].map(([s, sd]) => { const hip = noeud("hanche_" + s, pelvis, O.hanche[1], O.hanche[2], sd * O.hanche[3], G.hanche); if (bebe) hip.scale.setScalar(.7);
    const knee = noeud("genou_" + s, hip, 0, -CUISSE, 0, G.genou), ankle = noeud("cheville_" + s, knee, 0, -MOLLET, 0, G.cheville); return { hip, knee, ankle }; });
  const objet = G.objet ? noeud("objet", arms[1].wr, .03, -.05, 0, G.objet) : null; if (objet) { objet.rotation.z = Math.PI; objet.scale.setScalar(1.4); objet.visible = false; }
  if (opt.legs) legs.forEach((L) => { // monture : jambes allongées pour suivre l'exosquelette
    const hs = L.hip.scale.y, f1 = opt.legs[0] / hs / CUISSE, f2 = opt.legs[1] / hs / MOLLET; L.hip.children.forEach((c) => { if (c !== L.knee) c.scale.y *= f1; }); L.knee.position.y *= f1; L.knee.children.forEach((c) => { if (c !== L.ankle) c.scale.y *= f2; }); L.ankle.position.y *= f2; });
  if (opt.hipY != null) pelvis.position.y = opt.hipY; const k = opt.mode === "mount" ? 1 : F.taille; if (k !== 1) pelvis.scale.setScalar(k);
  const ks = arms[0].sh.scale.y * k, shY = pelvis.position.y + (torso.position.y + O.epaule[2]) * k, L1 = BRAS * ks, L2 = (AVANT + .06) * ks, r0 = L1 + L2;
  const visage = new Visage(tex), rig = { root, pelvis, torso, head, arms, legs, stars, cheveux, objet, visage, fiche: F, lids: objet ? [objet] : [], nextBlink: 1, id, avatar: true, mode: opt.mode || "kart", t: Math.random() * 5, shY, L1, L2, torsoY: torso.position.y, pelvisY: pelvis.position.y,
    wheel: opt.wheel || { x: Math.min(.32, r0 * .80), y: shY - r0 * .46, r: .14 } };
  if (F.bouche.type === "rire" || F.bouche.type === "large" || F.bouche.type === "dents") rig.joyeux = true;
  rig.montrerObjet = (v = true) => { if (objet) objet.visible = !!v; };
  return rig;
}
export async function creerObjet(id) { const m = await modele(id, FICHES[id], 256); return m.G.objet ? new THREE.Mesh(m.G.objet, m.mat) : null; }
