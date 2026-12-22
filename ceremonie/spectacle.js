/* La mise en scène : qui est où, ce que fait chacun et ce que regarde la caméra, à la seconde t du chapitre en cours.
   Tout est calculé à partir de (chapitre, t) : on peut donc passer, revenir ou reprendre n'importe où.

     const S = await creerSpectacle(canvas) ; await S.distribuer({ couple: [idA, idB], tenues: ["voile", "costume"], salle: regles.asseoir(...) })
     S.jouer(chapitre, t, dt) ; S.geste(cle, "petales" | "bulles" | "cloche") ; S.bougie() ; S.photo() → canvas ; S.tete(qui) → { x, y } ; S.stats() */
import * as THREE from "../kart/vendor/three.module.min.js";
import { creerInterieur, decorerParvis, solY } from "./scene.js";
import { creerPersonne, creerBouquet } from "./personnages.js";
import { CHAPITRES, FLASH, numero } from "./regles.js";

const doux = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x)), mix = (a, b, k) => a + (b - a) * k, entre = (t, a, b) => doux((t - a) / (b - a)), PI = Math.PI;
/* plans : [t, x, y, z, vers x, y, z, ouverture] ; la caméra glisse d'un plan au suivant, ou coupe si le temps est négatif */
const PLANS = {
  cloches: [[0, 9, 24, 44, 0, 28.4, 14, 40], [5.4, 5, 22, 46, 0, 27, 14, 42], [-5.5, -6.5, 2.4, 40, 0.5, 5.5, 18, 52], [11, -3.5, 2.1, 36, 0, 4.6, 18, 50]],
  portes: [[0, 0, 2.2, 33, 0, 3.6, 18, 46], [9, 0, 1.9, 20.4, 0, 2.2, 10, 56]],
  entree: [[0, 0, 2.6, 2.5, 0, 2.3, 14, 46], [8.4, 0, 1.75, -1.8, 0, 1.75, 9, 44], [-8.5, -2.9, 2.5, 7.6, 1.2, 1.6, -1.5, 52], [14, -2.6, 2.8, 3, 0.6, 1.9, -8, 54], [-14.1, 0.2, 5.4, 9.8, 0, 3.9, -10, 56], [21, 0, 3.4, 3.4, 0, 3.8, -13, 56]],
  accueil: [[0, 1.5, 1.95, -7.0, 0, 1.55, -10, 44], [6.8, 1.0, 1.9, -7.2, 0, 1.6, -10, 42], [-6.9, 2.2, 2.3, -9.2, -0.5, 1.2, -3, 52], [13, 1.4, 2.4, -9.3, -0.5, 1.3, -2, 52]],
  lecture: [[0, -0.5, 2.35, -7.0, -2.35, 1.6, -10.2, 38], [10.4, -0.8, 2.2, -7.5, -2.35, 1.65, -10.2, 36], [-10.5, 0, 1.9, -6.6, 0, 1.0, -2.4, 40], [15.6, 0, 1.75, -6.2, 0, 1.0, -2.4, 36], [-15.7, 1.6, 2.6, -4.6, -1.4, 2.4, -11, 52], [20, 1.0, 2.9, -3.4, -0.8, 2.8, -11, 54]],
  consentements: [[0, 0, 2.4, -5.2, 0, 1.75, -10, 40], [7, 0, 2.1, -6.1, 0, 1.65, -10, 38], [-7.1, 1.25, 1.95, -6.5, -0.25, 1.52, -8.9, 36], [12.2, 1.05, 1.9, -6.7, -0.3, 1.52, -8.9, 33], [-12.3, -1.25, 1.95, -6.5, 0.25, 1.52, -8.9, 36], [17.8, -1.05, 1.9, -6.7, 0.3, 1.52, -8.9, 33], [-17.9, 0.5, 2.8, -11.7, 0, 1.1, -6, 54], [24, 0, 3.5, -12.0, 0, 1.2, -3, 58]],
  alliances: [[0, 0.8, 1.9, -7.2, 0.1, 1.6, -10, 38], [6.4, 0.3, 1.8, -7.3, 0, 1.45, -9.6, 36], [-6.5, 0.7, 1.9, -6.3, 0, 1.45, -8.9, 34], [11.2, 0.35, 1.8, -6.6, 0, 1.4, -8.9, 31], [-11.3, -0.7, 1.9, -6.3, 0, 1.45, -8.9, 34], [17, -0.3, 1.95, -6.0, 0, 1.5, -8.9, 36]],
  benediction: [[0, 0, 2.6, -4.6, 0, 2.5, -11, 48], [7, 0, 2.2, -5.4, 0, 2.6, -11, 48], [-7.1, 4.6, 7.4, 6.4, -0.8, 2.6, -8, 52], [14, 2.6, 8.6, 9.2, -0.4, 4.2, -9, 54]],
  signature: [[0, -0.7, 2.35, -12.0, -2.9, 1.3, -10.2, 42], [6, -0.95, 2.2, -12.0, -2.9, 1.3, -10.2, 38], [-6.1, 0, 2.4, 4.4, 0, 2.6, 13, 54], [11, 0, 2.0, 6.4, 0, 2.6, 13, 50]],
  sortie: [[0, 0, 2.1, 30, 0, 2.6, 18, 46], [6, 0.8, 1.9, 29, 0, 2.0, 19, 42], [-6.1, 0.9, 2.0, 27.0, 0, 1.75, 21, 46], [16, -0.7, 2.1, 30.2, 0, 1.75, 23.6, 42]],
  volee: [[0, 6.5, 26, 30, 0, 29.3, 14.6, 40], [4.8, -3.5, 26.5, 31, 0, 29.3, 14.6, 40], [-4.9, 0, 9, 43, 0, 7, 18, 54], [10, 0, 4, 37, 0, 6, 18, 52]],
  photo: [[0, 0, 2.6, 33.6, 0, 2.4, 20, 42], [4.5, 0, 2.05, 31.2, 0, 2.05, 20, 42], [12, 0, 2.05, 31.2, 0, 2.05, 20, 42]]
};
export function camera(id, t) { // → [x, y, z, vx, vy, vz, ouverture]
  const l = PLANS[id]; let i = 0; while (i < l.length - 1 && Math.abs(l[i + 1][0]) <= t) i++; const a = l[i], b = l[i + 1]; if (!b || b[0] < 0) return a.slice(1);
  const k = doux((t - Math.abs(a[0])) / (Math.abs(b[0]) - Math.abs(a[0]))); return a.slice(1).map((v, j) => mix(v, b[j + 1], k));
}

export async function creerSpectacle(canvas, { qualite = 1 } = {}) {
  let rendu; try { rendu = new THREE.WebGLRenderer({ canvas, antialias: qualite > 0, preserveDrawingBuffer: false }); } catch (e) { console.warn("Pas de 3D ici :", e.message); return null; }
  let ratio = Math.min(devicePixelRatio || 1, 1.5), L = 0, H = 0, moyenne = 16, depuis = 0; rendu.outputColorSpace = THREE.SRGBColorSpace; rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.08; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  const dehors = new THREE.Scene(), dedans = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 320), v = new THREE.Vector3(); dehors.background = new THREE.Color("#a9d6f2"); dehors.fog = new THREE.Fog("#cfe6f2", 90, 240); dedans.background = new THREE.Color("#fff3d8");
  const nef = await creerInterieur(dedans), parvis = await decorerParvis(dehors), celebrant = await creerPersonne({ role: "celebrant" });
  let maries = [], invites = [], lecteur = null, bebe = null, chapeaute = null, enNef = null, version = 0, chapPrec = "", pret = false; const bouquet = creerBouquet(1.05), anneau = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 8, 20), new THREE.MeshStandardMaterial({ color: "#ffd35c", metalness: 0.35, roughness: 0.25, emissive: "#b07a10", emissiveIntensity: 0.5 }));

  async function distribuer({ couple, tenues, salle }) {
    const moi = ++version; pret = false; const amis = Object.entries(salle).map(([n, x]) => ({ ...x, place: nef.places[+n] })), drole = amis.findIndex((a) => !a.cle && a.char && a.char !== "cesar" && a.place.rang >= 1), qui = drole >= 0 ? drole : -1;
    const [A, B, ...I] = await Promise.all([creerPersonne({ char: couple[0], role: tenues[0] }), creerPersonne({ char: couple[1], role: tenues[1] }), ...amis.map((a, i) => creerPersonne({ char: a.char, nom: a.nom, couleur: a.couleur, role: "invite", niveau: 1, grandChapeau: i === qui }))]);
    if (moi !== version) { [A, B, ...I].forEach((p) => p.liberer()); return false; }
    [...maries, ...invites].forEach((p) => p.liberer()); maries = [A, B]; invites = I; invites.forEach((p, i) => { p.place = amis[i].place; p.cle = amis[i].cle || null; p.h = (i * 0.618) % 1; }); chapeaute = invites[qui] || null; bebe = invites.find((p) => p.char === "cesar") || null; if (chapeaute && chapeaute.place.rang !== 3) { const autre = invites.find((p) => p.place.rang === 3 && p.place.colonne === 1 && !p.cle && p !== bebe) || invites.find((p) => p.place.rang === 3 && !p.cle && p !== bebe); if (autre) [autre.place, chapeaute.place] = [chapeaute.place, autre.place]; }
    if (bebe && !bebe.cle) { const d = invites.find((p) => p.place.rang === 0 && p.place.colonne === 0 && !p.cle && p !== bebe); if (d) [d.place, bebe.place] = [bebe.place, d.place]; } lecteur = invites.find((p) => !p.cle && p !== bebe && p !== chapeaute && p.rig) || invites.find((p) => p.rig && p !== bebe) || invites[0] || null;
    const b = maries.find((p) => p.role === "voile") || maries[0]; if (b.rig) { bouquet.position.set(0.3, 0.2, 0); bouquet.rotation.set(0, 0, -0.35); bouquet.scale.setScalar(1.0); b.rig.torso.add(bouquet); b.porteBouquet = true; }
    nef.occupe(invites.map((p) => p.place.i)); chauffer(); enNef = null; chapPrec = ""; pret = true; return true;
  }
  /* une image cachée de chaque décor avant de commencer : sinon l'écran se fige deux secondes en entrant dans l'église */
  function chauffer() { for (const [id, t] of [["photo", 1], ["entree", 14], ["consentements", 21]]) { const c = CHAPITRES[numero(id)]; placer(c, t); for (const p of [...maries, ...invites, celebrant]) p.maj(0.016); if (id === "photo") { parvis.petales(5, 0, 1.5, 24); parvis.bulles(3, 0, 1.5, 24); parvis.maj(0.016); } const k = camera(id, t); cam.position.set(k[0], k[1], k[2]); cam.fov = k[6]; cam.lookAt(k[3], k[4], k[5]); anneau.visible = true; dessiner(null, 16, 9); } }
  function dansScene(oui) { if (enNef === oui) return; enNef = oui; const s = oui ? dedans : dehors; [...maries, ...invites, celebrant].forEach((p) => s.add(p.groupe)); s.add(anneau); }
  const direction = (p, x, z) => { const dx = x - p.groupe.position.x, dz = z - p.groupe.position.z; if (Math.hypot(dx, dz) > 0.02) p.groupe.rotation.y = Math.atan2(dx, dz); };

  /* ---------- où est chacun ---------- */
  function placer(c, t) {
    const id = c.id, [A, B] = maries, dansNef = c.lieu === "nef"; dansScene(dansNef); anneau.visible = false; nef.groupe.visible = dansNef; [A, B].forEach((p) => { p.groupe.visible = true; p.marche = 0; p.geste = p.porteBouquet ? "bouquet" : null; p.regard = null; p.humeur = "sourire"; p.assis = 0; p.saute = 0; }); celebrant.geste = null; celebrant.regard = null; celebrant.humeur = "sourire"; celebrant.marche = 0; celebrant.groupe.visible = true; bouquet.visible = !(id === "alliances" || id === "signature" || (id === "consentements" && t > 6));
    if (dansNef) {
      const debout = c.debout || (id === "accueil" && t < 0.8); invites.forEach((p) => { const q = p.place, k = p === lecteur && id === "lecture"; p.assis = debout ? 0 : 1; p.assise = 0.48; p.geste = null; p.regard = null; p.humeur = p.h > 0.6 ? "sourire" : "neutre"; p.saute = 0; p.marche = 0; p.groupe.visible = true; if (!k) p.poser(q.x, 0.03, q.z + (debout ? -0.26 : 0.0), PI); });
      celebrant.poser(0, 0.36, -9.95, 0);
      if (id === "entree") {
        const z = mix(11.4, -7.25, Math.min(1, t / 17.5)), va = t < 17.5; [A, B].forEach((p, i) => { p.poser(i ? 0.42 : -0.42, solY(0, z), z, PI); p.marche = va ? 1 : 0; p.regard = va ? [Math.sin(t * 0.8 + i) * 4, 1.5, z - 3] : [0, 1.7, -10]; }); invites.forEach((p) => { p.regard = [0, 1.4, z]; p.humeur = "sourire"; if (p.h > 0.72 && Math.abs(p.place.z - z) < 4) p.geste = "salut"; }); celebrant.regard = [0, 1.5, z]; nef.ouvrir(1 - entre(t, 3, 6));
      } else nef.ouvrir(0);
      if (id === "accueil") { [A, B].forEach((p, i) => { p.poser(i ? 0.42 : -0.42, 0.03, -7.25, PI); p.regard = [0, 1.8, -10]; }); celebrant.geste = t < 7 ? "benir" : "tenir"; if (t > 7) { celebrant.geste = "lire"; } invites.forEach((p) => { p.regard = [0, 1.8, -10]; }); }
      if (id === "lecture") {
        [A, B].forEach((p, i) => { p.poser(i ? 0.62 : -0.62, 0.03, -5.62, PI); p.assis = 1; p.assise = 0.56; p.regard = t > 10.4 && t < 15.6 ? [i ? -1.4 : -1.4, 1.0, -3] : [-2.35, 1.8, -10.2]; p.geste = p.porteBouquet ? "bouquet" : null; }); celebrant.poser(1.9, 0.36, -11.6, -0.9); celebrant.regard = [-2.3, 1.6, -10.2]; if (lecteur) { lecteur.poser(-2.53, 0.5, -10.14, 0.32); lecteur.assis = 0; lecteur.geste = "lire"; lecteur.humeur = "sourire"; lecteur.regard = Math.sin(t * 0.9) > 0.2 ? [0, 1.5, 2] : null; }
        invites.forEach((p) => { if (p !== lecteur) p.regard = bebe && t > 10.8 && t < 15.4 && p !== bebe ? [bebe.place.x, 1, bebe.place.z] : [-2.35, 1.8, -10.2]; if (t > 11 && t < 15.4) p.humeur = "sourire"; }); if (bebe && t > 10.6 && t < 15.2) { bebe.geste = "joie"; bebe.humeur = "victoire"; bebe.regard = null; }
      }
      if (["consentements", "alliances", "benediction"].includes(id)) {
        const face = id === "benediction" ? 0 : id === "alliances" ? 1 : entre(t, 5.8, 7.2) * (1 - entre(t, 17.6, 18.8)); [A, B].forEach((p, i) => { const s = i ? 1 : -1; p.poser(s * mix(0.42, 0.52, face), 0.36, -8.85, PI + s * face * (PI / 2)); p.regard = face > 0.5 ? [i ? -0.4 : 0.4, 1.75, -8.85] : [0, 1.8, -10]; if (face > 0.5) p.geste = "tenir"; }); celebrant.poser(0, 0.36, -10.02, 0); celebrant.regard = [0, 1.6, -8.8]; invites.forEach((p) => { p.regard = [0, 1.7, -8.8]; });
      }
      if (id === "consentements") { celebrant.geste = t < 6.4 ? "lire" : t > 17.6 ? "benir" : null; if (t > 17.8) celebrant.poser(-1.45, 0.36, -9.7, 0.35); if (t > 19) { invites.forEach((p) => { p.geste = "applaudir"; p.humeur = "victoire"; p.saute = p.h > 0.7 ? 1 : 0; }); A.humeur = B.humeur = "victoire"; } }
      if (id === "alliances") { celebrant.geste = t < 6 ? "lire" : null; const u = t < 6.4 ? -1 : t < 11.2 ? (t - 6.4) / 4.8 : Math.min(1, (t - 11.2) / 5); if (u >= 0) { const s = t < 11.2 ? 1 : -1; [A, B].forEach((p) => { p.geste = "anneau"; p.regard = [0, 1.2, -8.85]; }); anneau.visible = true; anneau.position.set(mix(-0.14, 0.04, doux(u * 1.4)) * s, 1.36 - 0.04 * doux(u), -8.62); anneau.rotation.set(0, PI / 2 + Math.sin(t * 1.5) * 0.5, 0); } else { anneau.visible = false; } }
      if (id === "benediction") { celebrant.geste = "benir"; [A, B].forEach((p) => { p.humeur = "sourire"; p.regard = t > 9.8 ? [p === A ? 0.42 : -0.42, 1.6, -8.85] : [0, 1.5, -10]; }); }
      if (id === "signature") { [A, B].forEach((p, i) => { const actif = i ? t > 3.2 : t <= 3.2; p.poser(i ? -2.45 : -3.05, 0.36, i ? -10.05 : -9.95, PI + (i ? -0.32 : 0.12)); p.geste = actif && t < 6.4 ? "ecrire" : null; p.regard = actif && t < 6.4 ? [-3, 1.1, -10.9] : [-2.7, 1.5, -10]; }); celebrant.poser(-3.85, 0.36, -10.1, 1.9); celebrant.regard = [-3, 1.1, -10.5]; nef.ouvrir(entre(t, 6.4, 9.6)); invites.forEach((p) => { p.regard = t > 6 ? [0, 2, 12] : [-3, 1.5, -10.5]; p.assis = t > 5.6 ? 0 : 1; if (t > 5.6) p.poser(p.place.x, 0.03, p.place.z - 0.26, PI); }); }
    } else {
      /* parvis : haie d'honneur de part et d'autre du tapis, puis tout le monde derrière les mariés pour la photo */
      const n = invites.length, photo = id === "photo"; invites.forEach((p, i) => { p.assis = 0; p.marche = 0; p.geste = null; p.saute = 0; p.humeur = "sourire"; p.regard = null; p.groupe.visible = true; const s = i % 2 ? 1 : -1, r = Math.floor(i / 2), rang = Math.floor(r / 6), k = r % 6;
        if (id === "cloches" || id === "portes") { const u = Math.min(1, Math.max(0, (t + (id === "portes" ? 11 : 0)) / (9 + p.h * 9))), x0 = s * (7 + p.h * 9), z0 = 32 + ((i * 7) % 11), x1 = s * (0.5 + (r % 2) * 0.55), z1 = 17.4; p.poser(mix(x0, x1, doux(u * 1.15)), 0.02, mix(z0, z1, u)); direction(p, mix(x0, x1, doux(u * 1.15 + 0.03)), mix(z0, z1, u + 0.02)); p.marche = u < 1 ? 1 : 0; p.groupe.visible = u < 0.985; if (u < 0.25 && p.h > 0.5) { p.marche = 0; p.geste = "salut"; } }
        else if (photo) { const parRang = 8, q = Math.floor(i / parRang), m = Math.min(parRang, n - q * parRang), x = (i % parRang - (m - 1) / 2) * 0.86 + (q % 2 ? 0.3 : 0); const petit = p === bebe; p.poser(petit ? 1.75 : x, 0.02 + (petit ? 0 : q * 0.32), petit ? 24.0 : 22.6 - q * 0.75, -x * 0.03); p.regard = [0, 2, 31]; if (t > 4.6 && p.h > 0.45) p.geste = p.h > 0.75 ? "joie" : "salut"; p.humeur = t > 4 ? "victoire" : "sourire"; }
        else { p.poser(s * (1.75 + rang * 0.75 + p.h * 0.15), 0.02, 21.2 + k * 1.05 + (rang % 2) * 0.4, -s * PI / 2); p.regard = [0, 1.6, A.groupe.position.z]; p.humeur = "victoire"; p.geste = id === "volee" ? (p.h > 0.5 ? "applaudir" : "salut") : p.h > 0.35 ? "lancer" : "applaudir"; p.saute = p.h > 0.75 ? 1 : 0; } });
      celebrant.poser(photo ? -4.1 : -1.5, 0.35 * (photo ? 0 : 1) + 0.02, photo ? 22.9 : 18.3, photo ? 0.12 : 0.1); if (photo) celebrant.regard = [0, 2, 31];
      if (id === "cloches" || id === "portes") { celebrant.poser(1.25, 0.2, 18.5, 0); celebrant.geste = "salut"; [A, B].forEach((p) => { p.groupe.visible = false; }); parvis.ouvrir(id === "portes" ? 1 : 0); if (id === "portes") parvis.ouvrir(entre(t, 0.4, 4)); }
      else { [A, B].forEach((p, i) => { p.groupe.visible = true; const z = photo ? 23.7 : id === "sortie" ? mix(17.6, 24.4, Math.min(1, Math.max(0, (t - 1.2) / 9))) : 24.4; p.poser(i ? 0.42 : -0.42, z < 18.6 ? 0.3 : 0.05, z, photo ? 0 : i ? -0.12 : 0.12); p.marche = id === "sortie" && t > 1.2 && t < 10.2 ? 1 : 0; p.regard = photo ? [0, 2, 31] : t % 5 > 3 ? [i ? -0.42 : 0.42, 1.6, z] : [Math.sin(t + i) * 3, 2, z + 4]; p.humeur = "victoire"; if (id === "volee" || (photo && t > 5)) p.geste = p.porteBouquet ? "joie" : "salut"; }); parvis.ouvrir(1); }
    }
  }

  /* ---------- pétales et bulles, y compris sans téléphone ---------- */
  let semis = 0; function ambiance(c, dt) { const pr = parvis.mouette; if (pr) pr.position.set(...(c.id === "photo" ? [-1.55, 0.03, 24.4] : [3.4, 0.03, 24.6])); parvis.sonner(c.id === "cloches" ? 0.75 : c.id === "volee" ? 1 : c.id === "sortie" || c.id === "photo" ? 0.55 : 0); if (!c.fete || c.id === "photo") return; semis -= dt; if (semis > 0) return; semis = 0.22; const z = maries[0].groupe.position.z, s = Math.random() < 0.5 ? -1 : 1; parvis.petales(7, s * 1.7, 1.7, z + (Math.random() - 0.3) * 3); if (Math.random() < 0.4) parvis.bulles(2, s * 1.9, 1.5, z + Math.random() * 3 - 1); }
  function geste(cle, g) { const p = invites.find((x) => x.cle === cle) || maries.find((x) => x.cle === cle), q = p ? p.groupe.position : new THREE.Vector3(Math.random() < 0.5 ? -2 : 2, 0, 24); if (g === "petales") parvis.petales(16, q.x * 0.8, 1.8, q.z, 1.1); else if (g === "bulles") parvis.bulles(6, q.x * 0.85, 1.5, q.z); }

  function dessiner(cible, l, h) { cam.aspect = l / h; if (cible) cam.clearViewOffset(); else cam.setViewOffset(l, h, 0, h * 0.07, l, h); cam.updateProjectionMatrix(); rendu.render(enNef ? dedans : dehors, cam); if (cible) cible.getContext("2d").drawImage(canvas, 0, 0, cible.width, cible.height); }
  return {
    nef, parvis, distribuer, geste, bougie: () => nef.bougie(), get pret() { return pret; }, get invites() { return invites; }, get maries() { return maries; }, get lecteur() { return lecteur; },
    jouer(c, t, dt) {
      if (!pret) return; const l = canvas.clientWidth, h = canvas.clientHeight; if (!l || !h) return; if (l !== L || h !== H) { L = l; H = h; rendu.setPixelRatio(ratio); rendu.setSize(l, h, false); }
      placer(c, t); const gens = [...maries, ...invites, celebrant], coupe = chapPrec !== c.id; if (coupe) { gens.forEach((p) => { if (!(c.id === "accueil" || c.id === "consentements" || c.id === "benediction")) p.caler(); }); chapPrec = c.id; } gens.forEach((p) => { if (p.groupe.visible) p.maj(dt); }); if (enNef) nef.maj(dt); else { ambiance(c, dt); parvis.maj(dt); }
      const k = c.id === "lecture" && t >= 10.5 && t < 15.7 && bebe ? [bebe.place.x * 0.5, 1.45, bebe.place.z - 1.45 + (t - 10.5) * 0.03, bebe.place.x * 1.08, 0.92, bebe.place.z, 48] : camera(c.id, t); cam.position.set(k[0], k[1], k[2]); cam.fov = k[6] * Math.max(1, (16 / 9) / (l / h)); cam.lookAt(k[3], k[4], k[5]); dessiner(null, l, h);
      if (dt > 0) { moyenne += (Math.min(100, dt * 1000) - moyenne) * 0.03; depuis += dt; if (depuis > 4 && moyenne > 26 && ratio > 0.7) { ratio = Math.max(0.7, ratio - 0.2); depuis = 0; L = 0; } else if (depuis > 20 && moyenne < 17.4 && ratio < Math.min(devicePixelRatio || 1, 1.5)) { ratio = Math.min(devicePixelRatio || 1, 1.5, ratio + 0.1); depuis = 0; L = 0; } }
    },
    /** Image de la photo de groupe (1600 × 900), prise sans l'interface. */
    photo(c, t = FLASH) { const x = document.createElement("canvas"); x.width = 1600; x.height = 900; placer(c, t); const k = camera(c.id, t); cam.position.set(k[0], k[1], k[2]); cam.fov = k[6]; cam.lookAt(k[3], k[4], k[5]); rendu.setPixelRatio(1); rendu.setSize(1600, 900, false); dessiner(x, 1600, 900); L = 0; return x; },
    /** Position à l'écran (pixels) au-dessus de la tête de « A », « B », « C », « L » ou « bebe » ; null si hors champ. */
    tete(qui) { const p = { A: maries[0], B: maries[1], C: celebrant, L: lecteur, bebe }[qui]; if (!p || !p.groupe.parent) return null; p.groupe.getWorldPosition(v); v.y += p.cime; v.project(cam); return v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1.1 ? null : { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight }; },
    stats: () => ({ appels: rendu.info.render.calls, triangles: rendu.info.render.triangles, ms: +moyenne.toFixed(1), ratio, geometries: rendu.info.memory.geometries, textures: rendu.info.memory.textures }),
    liberer() { version++; [...maries, ...invites, celebrant].forEach((p) => p.liberer()); nef.liberer(); parvis.liberer(); rendu.dispose(); }
  };
}
