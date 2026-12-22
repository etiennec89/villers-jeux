// Catalogue des décors 3D de Villers (monuments, maisons, plage…) : liste, chargement en cache, copies et instances.
//
//   import { MODELES, charger, cloner, instancier, allumer } from "../commun/modeles/catalogue.js";
//   scene.add(await cloner("eglise"));                                  // copie indépendante, géométries partagées
//   scene.add(await instancier("cabine_bleue", [m4, m4, …]));           // 1 ou 2 appels de dessin quel que soit le nombre
//   allumer(1);                                                         // la nuit : vitres, vitraux et lampes s'allument partout
//
// Repère du jeu : base à y = 0, façade vers +z, origine au centre de la base, 1 unité = 1 mètre.
// Tous les modèles partagent deux matières (MATIERES.peinture et MATIERES.lumiere) : couleurs par sommet, aucune texture.
// Nœuds animables : charger(id) puis objet.getObjectByName("cloche") ; leurs noms sont dans « noeuds ».
import * as THREE from "../../kart/vendor/three.module.min.js";
import { GLTFLoader } from "../../kart/vendor/GLTFLoader.js";

// l, p, h = largeur (x), profondeur (z), hauteur en mètres ; fichier = chemin depuis ce dossier.
// Liste écrite par « python outils/ville/monuments_catalogue.py » : ne pas la modifier à la main.
// <liste>
export const MODELES = [
  { id: "arche_fleurie", fichier: "monuments/arche_fleurie.glb", l: 5.22, p: 3.38, h: 4.21, categorie: "fete", triangles: 10984 },
  { id: "belvedere_meridien", fichier: "monuments/belvedere_meridien.glb", l: 11.96, p: 11.4, h: 5.7, categorie: "curiosite", triangles: 7775 },
  { id: "casino", fichier: "monuments/casino.glb", l: 25.4, p: 14.92, h: 15.1, categorie: "lieu", triangles: 11981 },
  { id: "dinosaure", fichier: "monuments/dinosaure.glb", l: 16.4, p: 8.8, h: 6.8, categorie: "curiosite", triangles: 11578, noeuds: ["petit"] },
  { id: "eglise", fichier: "monuments/eglise.glb", l: 25.94, p: 39.99, h: 35.7, categorie: "eglise", triangles: 44941, noeuds: ["cloche", "portail_G", "portail_D"] },
  { id: "eglise_bouquet", fichier: "monuments/eglise_bouquet.glb", l: 0.21, p: 0.59, h: 0.3, categorie: "eglise", triangles: 265 },
  { id: "eglise_chaise", fichier: "monuments/eglise_chaise.glb", l: 0.46, p: 0.51, h: 1.0, categorie: "eglise", triangles: 112 },
  { id: "eglise_fete", fichier: "monuments/eglise_fete.glb", l: 8.21, p: 25.56, h: 6.57, categorie: "eglise", triangles: 11183 },
  { id: "eglise_interieur", fichier: "monuments/eglise_interieur.glb", l: 22.4, p: 33.4, h: 16.0, categorie: "eglise", triangles: 47421, noeuds: ["portail_G", "portail_D"] },
  { id: "gare", fichier: "monuments/gare.glb", l: 16.6, p: 10.48, h: 10.8, categorie: "lieu", triangles: 8123 },
  { id: "mairie", fichier: "monuments/mairie.glb", l: 15.0, p: 11.88, h: 17.5, categorie: "lieu", triangles: 11410 },
  { id: "marche_couvert", fichier: "monuments/marche_couvert.glb", l: 17.4, p: 12.03, h: 10.45, categorie: "lieu", triangles: 9754 },
  { id: "office_tourisme", fichier: "monuments/office_tourisme.glb", l: 10.12, p: 7.9, h: 9.8, categorie: "lieu", triangles: 5551 },
  { id: "paleospace", fichier: "monuments/paleospace.glb", l: 27.19, p: 17.25, h: 7.9, categorie: "lieu", triangles: 5932 },
  { id: "villa_durenne", fichier: "monuments/villa_durenne.glb", l: 12.94, p: 11.01, h: 14.9, categorie: "lieu", triangles: 9460 },
  { id: "voiture_fleurie", fichier: "monuments/voiture_fleurie.glb", l: 1.86, p: 5.5, h: 1.75, categorie: "fete", triangles: 7367, noeuds: ["roue_avG", "roue_avD", "roue_arG", "roue_arD"] },
  { id: "chien", fichier: "decors/chien.glb", l: 0.38, p: 1.06, h: 0.9, categorie: "animal", triangles: 778 },
  { id: "crabe", fichier: "decors/crabe.glb", l: 0.91, p: 0.83, h: 0.43, categorie: "animal", triangles: 800 },
  { id: "mouette", fichier: "decors/mouette.glb", l: 1.76, p: 1.0, h: 0.59, categorie: "animal", triangles: 394, noeuds: ["aile_D", "aile_G"] },
  { id: "kiosque", fichier: "decors/kiosque.glb", l: 6.73, p: 7.84, h: 8.4, categorie: "attraction", triangles: 6001 },
  { id: "manege", fichier: "decors/manege.glb", l: 7.1, p: 7.1, h: 6.3, categorie: "attraction", triangles: 4606, noeuds: ["plateau"] },
  { id: "boulangerie", fichier: "decors/boulangerie.glb", l: 6.42, p: 7.91, h: 10.9, categorie: "commerce", triangles: 3552 },
  { id: "cafe", fichier: "decors/cafe.glb", l: 7.67, p: 9.53, h: 10.9, categorie: "commerce", triangles: 4247 },
  { id: "creperie", fichier: "decors/creperie.glb", l: 5.77, p: 8.31, h: 10.86, categorie: "commerce", triangles: 2587 },
  { id: "fleuriste", fichier: "decors/fleuriste.glb", l: 5.42, p: 7.99, h: 10.5, categorie: "commerce", triangles: 4344 },
  { id: "librairie", fichier: "decors/librairie.glb", l: 6.04, p: 7.5, h: 13.5, categorie: "commerce", triangles: 3641 },
  { id: "poissonnerie", fichier: "decors/poissonnerie.glb", l: 6.02, p: 8.07, h: 10.4, categorie: "commerce", triangles: 2991 },
  { id: "ammonite", fichier: "decors/ammonite.glb", l: 2.94, p: 1.99, h: 2.73, categorie: "falaise", triangles: 1054 },
  { id: "falaise_1", fichier: "decors/falaise_1.glb", l: 20.0, p: 15.25, h: 13.68, categorie: "falaise", triangles: 1398 },
  { id: "falaise_2", fichier: "decors/falaise_2.glb", l: 20.0, p: 15.18, h: 13.71, categorie: "falaise", triangles: 1478 },
  { id: "falaise_3", fichier: "decors/falaise_3.glb", l: 20.0, p: 15.09, h: 13.69, categorie: "falaise", triangles: 1338 },
  { id: "rochers", fichier: "decors/rochers.glb", l: 4.1, p: 2.84, h: 1.56, categorie: "falaise", triangles: 520 },
  { id: "maison_brique", fichier: "decors/maison_brique.glb", l: 7.88, p: 7.02, h: 8.0, categorie: "maison", triangles: 2642 },
  { id: "maison_chaumiere", fichier: "decors/maison_chaumiere.glb", l: 8.86, p: 6.87, h: 8.0, categorie: "maison", triangles: 2893 },
  { id: "maison_pecheur", fichier: "decors/maison_pecheur.glb", l: 7.22, p: 6.25, h: 7.2, categorie: "maison", triangles: 2385 },
  { id: "maison_plage", fichier: "decors/maison_plage.glb", l: 6.65, p: 8.52, h: 5.77, categorie: "maison", triangles: 1954 },
  { id: "banc", fichier: "decors/banc.glb", l: 2.1, p: 0.64, h: 1.01, categorie: "mobilier", triangles: 188 },
  { id: "boite_lettres", fichier: "decors/boite_lettres.glb", l: 0.7, p: 0.53, h: 1.55, categorie: "mobilier", triangles: 168 },
  { id: "fanions", fichier: "decors/fanions.glb", l: 8.4, p: 0.4, h: 3.85, categorie: "mobilier", triangles: 234 },
  { id: "jardiniere", fichier: "decors/jardiniere.glb", l: 1.8, p: 0.72, h: 1.03, categorie: "mobilier", triangles: 508 },
  { id: "lampadaire", fichier: "decors/lampadaire.glb", l: 2.46, p: 0.6, h: 5.01, categorie: "mobilier", triangles: 792 },
  { id: "panneau_direction", fichier: "decors/panneau_direction.glb", l: 2.9, p: 0.86, h: 3.32, categorie: "mobilier", triangles: 660 },
  { id: "potelet", fichier: "decors/potelet.glb", l: 0.26, p: 0.26, h: 1.11, categorie: "mobilier", triangles: 186 },
  { id: "velo", fichier: "decors/velo.glb", l: 0.58, p: 1.72, h: 1.17, categorie: "mobilier", triangles: 784 },
  { id: "barque", fichier: "decors/barque.glb", l: 1.89, p: 4.52, h: 1.19, categorie: "plage", triangles: 532 },
  { id: "bouee", fichier: "decors/bouee.glb", l: 1.97, p: 1.9, h: 2.74, categorie: "plage", triangles: 572 },
  { id: "bouee_sauvetage", fichier: "decors/bouee_sauvetage.glb", l: 1.1, p: 0.35, h: 2.05, categorie: "plage", triangles: 358 },
  { id: "brise_lames", fichier: "decors/brise_lames.glb", l: 6.0, p: 0.69, h: 1.29, categorie: "plage", triangles: 792 },
  { id: "cabine_bleue", fichier: "decors/cabine_bleue.glb", l: 2.37, p: 2.57, h: 3.57, categorie: "plage", triangles: 414 },
  { id: "cabine_jaune", fichier: "decors/cabine_jaune.glb", l: 2.37, p: 2.57, h: 3.57, categorie: "plage", triangles: 402 },
  { id: "cabine_rose", fichier: "decors/cabine_rose.glb", l: 2.37, p: 2.57, h: 3.57, categorie: "plage", triangles: 426 },
  { id: "cabine_rouge", fichier: "decors/cabine_rouge.glb", l: 2.37, p: 2.57, h: 3.57, categorie: "plage", triangles: 394 },
  { id: "cabine_verte", fichier: "decors/cabine_verte.glb", l: 2.37, p: 2.57, h: 3.57, categorie: "plage", triangles: 398 },
  { id: "chateau_sable", fichier: "decors/chateau_sable.glb", l: 3.0, p: 2.7, h: 1.75, categorie: "plage", triangles: 817 },
  { id: "filet_volley", fichier: "decors/filet_volley.glb", l: 8.88, p: 1.58, h: 2.74, categorie: "plage", triangles: 586 },
  { id: "marchand_glaces", fichier: "decors/marchand_glaces.glb", l: 2.68, p: 1.44, h: 4.6, categorie: "plage", triangles: 1448 },
  { id: "optimist", fichier: "decors/optimist.glb", l: 1.23, p: 2.39, h: 3.04, categorie: "plage", triangles: 346 },
  { id: "parasol", fichier: "decors/parasol.glb", l: 2.7, p: 2.7, h: 2.46, categorie: "plage", triangles: 216 },
  { id: "parasol_bleu", fichier: "decors/parasol_bleu.glb", l: 2.7, p: 2.7, h: 2.46, categorie: "plage", triangles: 216 },
  { id: "parasol_jaune", fichier: "decors/parasol_jaune.glb", l: 2.7, p: 2.7, h: 2.46, categorie: "plage", triangles: 216 },
  { id: "petanque", fichier: "decors/petanque.glb", l: 4.71, p: 10.16, h: 1.68, categorie: "plage", triangles: 1007 },
  { id: "phare", fichier: "decors/phare.glb", l: 3.8, p: 4.46, h: 8.8, categorie: "plage", triangles: 1502 },
  { id: "planche_voile", fichier: "decors/planche_voile.glb", l: 0.9, p: 3.01, h: 3.9, categorie: "plage", triangles: 212 },
  { id: "serviette", fichier: "decors/serviette.glb", l: 1.43, p: 2.1, h: 0.11, categorie: "plage", triangles: 186 },
  { id: "serviette_corail", fichier: "decors/serviette_corail.glb", l: 1.43, p: 2.1, h: 0.11, categorie: "plage", triangles: 186 },
  { id: "transat", fichier: "decors/transat.glb", l: 0.74, p: 1.38, h: 1.08, categorie: "plage", triangles: 308 },
  { id: "transat_bleu", fichier: "decors/transat_bleu.glb", l: 0.74, p: 1.38, h: 1.08, categorie: "plage", triangles: 308 },
  { id: "arbre_pin", fichier: "decors/arbre_pin.glb", l: 4.88, p: 3.56, h: 5.46, categorie: "vegetation", triangles: 476 },
  { id: "arbre_pommier", fichier: "decors/arbre_pommier.glb", l: 3.61, p: 2.77, h: 3.52, categorie: "vegetation", triangles: 536 },
  { id: "arbre_rond", fichier: "decors/arbre_rond.glb", l: 4.14, p: 3.92, h: 5.13, categorie: "vegetation", triangles: 456 },
  { id: "buisson_fleuri", fichier: "decors/buisson_fleuri.glb", l: 1.96, p: 1.62, h: 1.24, categorie: "vegetation", triangles: 440 },
  { id: "haie", fichier: "decors/haie.glb", l: 2.01, p: 0.8, h: 1.13, categorie: "vegetation", triangles: 376 },
  { id: "massif", fichier: "decors/massif.glb", l: 2.6, p: 2.6, h: 0.86, categorie: "vegetation", triangles: 584 },
  { id: "roseaux", fichier: "decors/roseaux.glb", l: 1.44, p: 1.34, h: 2.1, categorie: "vegetation", triangles: 426 },
  { id: "saule", fichier: "decors/saule.glb", l: 3.59, p: 3.67, h: 4.66, categorie: "vegetation", triangles: 538 },
  { id: "tamaris", fichier: "decors/tamaris.glb", l: 2.72, p: 2.47, h: 3.15, categorie: "vegetation", triangles: 558 },
  { id: "camionnette", fichier: "decors/camionnette.glb", l: 1.76, p: 4.13, h: 2.52, categorie: "vehicule", triangles: 1038 },
  { id: "voiture_berline", fichier: "decors/voiture_berline.glb", l: 1.66, p: 3.78, h: 1.59, categorie: "vehicule", triangles: 882 },
  { id: "voiture_cabriolet", fichier: "decors/voiture_cabriolet.glb", l: 1.68, p: 3.94, h: 1.38, categorie: "vehicule", triangles: 957 },
  { id: "villa_beffroi", fichier: "decors/villa_beffroi.glb", l: 10.26, p: 7.95, h: 14.98, categorie: "villa", triangles: 4064 },
  { id: "villa_castel", fichier: "decors/villa_castel.glb", l: 11.37, p: 10.48, h: 11.84, categorie: "villa", triangles: 4960 },
  { id: "villa_chalet", fichier: "decors/villa_chalet.glb", l: 10.3, p: 9.67, h: 10.77, categorie: "villa", triangles: 4550 },
  { id: "villa_clocheton", fichier: "decors/villa_clocheton.glb", l: 11.11, p: 8.18, h: 15.1, categorie: "villa", triangles: 5004 },
  { id: "villa_colombages", fichier: "decors/villa_colombages.glb", l: 10.09, p: 8.98, h: 10.9, categorie: "villa", triangles: 4474 },
  { id: "villa_loggia", fichier: "decors/villa_loggia.glb", l: 8.03, p: 8.97, h: 14.42, categorie: "villa", triangles: 4826 },
  { id: "villa_manoir", fichier: "decors/villa_manoir.glb", l: 11.03, p: 10.03, h: 12.77, categorie: "villa", triangles: 4534 },
  { id: "villa_tourelle", fichier: "decors/villa_tourelle.glb", l: 10.34, p: 8.67, h: 14.61, categorie: "villa", triangles: 4989 }
];
// </liste>

const PAR_ID = new Map(MODELES.map((m) => [m.id, m]));
export const infos = (id) => PAR_ID.get(id);
export const categorie = (c) => MODELES.filter((m) => m.categorie === c);

// ---- matières communes
function matiere(nom) {
  const m = new THREE.MeshStandardMaterial({ name: nom, vertexColors: true, metalness: 0, roughness: nom === "lumiere" ? 0.28 : 0.82 });
  if (nom === "lumiere") {
    m.emissive.set("#ffffff"); m.emissiveIntensity = 0;
    // la lumière prend la couleur du sommet (vitraux, enseignes) ; les vitres pâles donnent une lumière chaude d'intérieur
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      { float haut = max(max(vColor.r, vColor.g), vColor.b), bas = min(min(vColor.r, vColor.g), vColor.b);
        totalEmissiveRadiance *= mix(vColor.rgb * 1.5, vec3(1.0, 0.66, 0.27), smoothstep(0.16, 0.32, bas / max(haut, 0.001))); }`); };
    m.customProgramCacheKey = () => "villers-lumiere";
  }
  return m;
}
// une paire pour les objets simples, une pour les instances : évite à three.js de changer de programme à chaque dessin
export const MATIERES = { peinture: matiere("peinture"), lumiere: matiere("lumiere") };
const INSTANCES = { peinture: matiere("peinture"), lumiere: matiere("lumiere") };

/** Allume (1) ou éteint (0) les vitres et les lampes de tous les décors ; valeurs intermédiaires au crépuscule. */
export function allumer(force = 1) { for (const j of [MATIERES, INSTANCES]) j.lumiere.emissiveIntensity = Math.max(0, force); }

// ---- chargement
const cache = new Map();
let chargeur;

// un fichier manquant ne doit pas arrêter le jeu : on pose un volume simple aux bonnes dimensions
function secours(m) {
  const g = new THREE.BoxGeometry(m.l, m.h, m.p).translate(0, m.h / 2, 0), n = g.attributes.position.count, c = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) c.set([0.79, 0.65, 0.43, 1], i * 4);
  g.setAttribute("color", new THREE.BufferAttribute(c, 4));
  const o = new THREE.Group(), corps = new THREE.Mesh(g, MATIERES.peinture); corps.name = "corps"; o.add(corps); return o;
}

/** Charge un modèle une seule fois. Renvoie l'original : à lire ou à mesurer ; pour l'ajouter à une scène, préférer cloner(). */
export function charger(id) {
  if (cache.has(id)) return cache.get(id);
  const m = PAR_ID.get(id);
  if (!m) return Promise.reject(new Error("Décor inconnu : " + id));
  chargeur ||= new GLTFLoader();
  const p = chargeur.loadAsync(new URL(m.fichier, import.meta.url).href).then((g) => g.scene, (e) => { console.warn("Décor illisible : " + id, e); return secours(m); }).then((o) => {
    o.name = id;
    o.traverse((x) => { if (x.isMesh) { x.material = MATIERES[x.material.name] || MATIERES.peinture; x.castShadow = x.material === MATIERES.peinture; x.receiveShadow = true; } });
    o.updateMatrixWorld(true);
    return o;
  });
  cache.set(id, p);
  return p;
}

/** Charge plusieurs modèles en parallèle ; avance(faits, total) sert à la barre de chargement. */
export function precharger(ids, avance = () => {}) {
  let n = 0;
  return Promise.all(ids.map((id) => charger(id).then((o) => { avance(++n, ids.length); return o; })));
}

/** Copie à poser dans la scène (promesse) : ses nœuds s'animent séparément, géométries et matières restent partagées. */
export const cloner = (id) => charger(id).then((o) => o.clone(true));

/**
 * Beaucoup d'exemplaires d'un même modèle (promesse) : un InstancedMesh par matière et par nœud.
 * matrices = liste de THREE.Matrix4 (ou d'objets { x, y, z, ry, e } : position, rotation en radians, échelle).
 * options : ombre (false pour ne pas projeter d'ombre).
 */
export async function instancier(id, matrices, { ombre = true } = {}) {
  const o = await charger(id), groupe = new THREE.Group(), mm = new THREE.Matrix4(); groupe.name = id;
  const liste = matrices.map((m) => m.isMatrix4 ? m : new THREE.Matrix4().compose(new THREE.Vector3(m.x || 0, m.y || 0, m.z || 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), m.ry || 0), new THREE.Vector3().setScalar(m.e || 1)));
  if (!liste.length) return groupe;
  o.traverse((x) => {
    if (!x.isMesh) return;
    const im = new THREE.InstancedMesh(x.geometry, INSTANCES[x.material.name] || INSTANCES.peinture, liste.length);
    im.name = x.name; im.castShadow = ombre && x.castShadow; im.receiveShadow = true;
    liste.forEach((m, i) => im.setMatrixAt(i, mm.multiplyMatrices(m, x.matrixWorld)));
    im.computeBoundingSphere(); groupe.add(im);
  });
  return groupe;
}
