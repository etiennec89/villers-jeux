/* Avatars de Villers : une fiche par ami. C'est ici qu'on retouche un personnage, sans rien refabriquer.
   Tout est facultatif sauf « peau » et « coiffure » ; les valeurs par défaut sont dans avatar.js (completer).

   tete      ronde | ovale | longue | carree | coeur | bebe        larg, haut : étirement de la tête (1 = normal)
   peau, joues, rose (0 à 1 : force des joues), rousseur, rides, grains [[h, y]] (grains de beauté)
   nez       [petit | rond | droit | long | retrousse | large, échelle]        oreilles : échelle
   coiffure  courte sage ebouriffee houppe degarnie rasee rideau boucles_courtes boucles boucles_folles boucles_volume degrade longue_raide
             longue_ondulee longue_souple mi_longue mi_longue_ondulee carre frange chignon chignon_flou queue boucles_longues criniere bebe
   cheveux, meches : couleurs
   yeux      { couleur, taille, ouvert, ecart, haut, incline, cils }     sourcils { ep, angle (+ = froncés), haut, arque, long, seul (un seul levé) }
   bouche    { type: douce | droite | coin | dents | large | rire | bebe, large, levres }
   barbe     { type: complete | courte | bouc | bouc_court | moustache, densite, moustache (épaisseur), couleur }
   lunettes  [rondes | pantos | rectangle | demi, couleur, échelle]       chapeau : [beret | casque | bob | paille, couleur]
   tenue     { haut: voir TENUES dans avatar.js, c, dedans, cravate, bas, pieds: [basket | soulier | nu, couleur] }
   plus      pièces posées en plus (collier, stetho, echarpe…)          couleurs : { rôle: couleur } pour tout le reste
   corps     droit | cintre | bebe       taille 0.9 à 1.08       objet : son objet fétiche (rig.objet, caché par défaut) */
const CLAIR = "#f6c9a8", ROSE = "#f8cdb2", DORE = "#eebb92", HALE = "#e3a878", MIEL = "#cf9263", BRUN = "#8a5636";

export const FICHES = {
  astrid: { tete: "ovale", peau: DORE, coiffure: "longue_ondulee", cheveux: "#a06f42", meches: "#c99a62", yeux: { couleur: "#5a3a22", cils: 1 }, sourcils: { ep: .014, couleur: "#5e3d24" }, nez: ["droit", .82], bouche: { type: "dents" },
    tenue: { haut: "robe", c: "#1f5aa6", bas: "#e8bd98", pieds: ["soulier", "#8a5a3a"] }, plus: ["oreille_creoles"], couleurs: { fleur: "#f6f3ea", coeur: "#f2c14e" }, corps: "cintre", objet: "carnet" },
  etienne: { tete: "longue", larg: .95, haut: 1.03, peau: DORE, coiffure: "boucles_folles", cheveux: "#6b4128", yeux: { couleur: "#4a2d1a" }, sourcils: { ep: .017 }, nez: ["droit", 1], bouche: { type: "dents" }, barbe: { type: "complete", densite: .82, moustache: .017, couleur: "#6b452c" },
    lunettes: ["pantos", "#24201f"], tenue: { haut: "chemise_retroussee", c: "#a9b6d6", bas: "#2d3954", pieds: ["soulier", "#6b4428"] }, taille: 1.05, objet: "violon" },
  judith: { tete: "coeur", peau: ROSE, rose: .6, rousseur: .8, coiffure: "longue_ondulee", cheveux: "#b5531f", meches: "#d8773a", yeux: { couleur: "#5d7a45", taille: 1.08, cils: 1 }, sourcils: { ep: .013, couleur: "#7d3f1e", haut: .008 }, nez: ["retrousse", .85], bouche: { type: "rire" },
    tenue: { haut: "pull_rond", c: "#9a9791", bas: "#2f3442", pieds: ["soulier", "#5a3a2a"] }, plus: ["oreille_creoles", "collier"], corps: "cintre", objet: "partition" },
  arnaud: { tete: "carree", larg: .97, peau: HALE, coiffure: "courte", cheveux: "#33231a", yeux: { couleur: "#4a2f1c", ouvert: .8 }, sourcils: { ep: .023, angle: .16, arque: .5 }, nez: ["droit", 1.12], oreilles: 1.3, bouche: { type: "douce", large: 1.1 },
    chapeau: ["beret", "#1d2742"], tenue: { haut: "marin", c: "#1c2645", dedans: "#f7f5ef", bas: "#1c2645", pieds: ["soulier", "#1e1e1e"] }, objet: "boussole" },
  vinciane: { tete: "ovale", peau: DORE, rose: .6, coiffure: "longue_souple", cheveux: "#6b3f27", meches: "#8a5433", yeux: { couleur: "#4a2c18", taille: 1.16, cils: 1 }, sourcils: { ep: .014, haut: .008 }, nez: ["petit", 1], bouche: { type: "large" },
    tenue: { haut: "blouse_ouverte", c: "#f4f3f6", dedans: "#7f9b55", bas: "#3b4a6a", pieds: ["basket", "#e8e4dc"] }, plus: ["motif_fleurs_devant", "oreille_fleurs", "collier"], couleurs: { fleur: "#efe6bd", pendentif: "#e2b23c" }, corps: "cintre", objet: "yaourts" },
  luc: { tete: "ovale", peau: HALE, coiffure: "ebouriffee", cheveux: "#b98a50", yeux: { couleur: "#6b7a3e", ouvert: .92 }, sourcils: { ep: .016, couleur: "#6e4a2a" }, nez: ["droit", 1], oreilles: 1.12, bouche: { type: "douce" }, barbe: { type: "moustache", densite: .42, moustache: .015, couleur: "#8a5f38" },
    tenue: { haut: "chemise_courte", c: "#f4f1ea", bas: "#c9b58f", pieds: ["basket", "#b08a5e"] }, plus: ["poche"], objet: "seau" },
  amance: { tete: "ovale", larg: .96, peau: HALE, coiffure: "mi_longue_ondulee", cheveux: "#3b271c", meches: "#5c3c28", yeux: { couleur: "#3f2616", ouvert: .85, cils: 1 }, sourcils: { ep: .015, haut: .006 }, nez: ["droit", .85], bouche: { type: "dents" },
    tenue: { haut: "tshirt", c: "#232326", bas: "#2f3640", pieds: ["basket", "#f1ece2"] }, plus: ["echarpe", "bracelets"], couleurs: { echarpe: "#f0dfc6", fleur: "#c9504a" }, corps: "cintre", objet: "casque" },
  anais: { tete: "ovale", peau: DORE, rose: .75, coiffure: "longue_raide", cheveux: "#8d5a34", yeux: { couleur: "#4a2d1a", cils: 1 }, sourcils: { ep: .013, couleur: "#6a432a" }, nez: ["rond", .82], bouche: { type: "dents", large: 1.05 },
    tenue: { haut: "chemise_ballon", c: "#fbf7ef", bas: "#3a4a66", pieds: ["basket", "#c9b79a"] }, plus: ["stetho", "oreille_creoles"], couleurs: { or: "#f1e2bd" }, corps: "cintre", objet: "parchemin" },
  anatole: { tete: "longue", larg: .93, peau: DORE, rose: .55, coiffure: "courte", cheveux: "#6b4527", yeux: { couleur: "#5a3a22", ouvert: .95 }, sourcils: { ep: .018, couleur: "#4a3020" }, nez: ["droit", .92], oreilles: 1.05, bouche: { type: "coin" },
    lunettes: ["rondes", "#a9a6a2"], chapeau: ["casque", "#dfe6ee"], tenue: { haut: "blouson", c: "#6b4632", bas: "#3b3f45", pieds: ["soulier", "#3a2a20"] }, couleurs: { bande: "#d8b04a", fourrure: "#e6d3b3" }, objet: "planche" },
  aurelien: { tete: "ovale", larg: 1.02, peau: DORE, coiffure: "boucles_courtes", cheveux: "#33221a", yeux: { couleur: "#4a2d1a", taille: 1.05 }, sourcils: { ep: .023, angle: .26, arque: .55, seul: 1 }, nez: ["droit", 1], oreilles: 1.3, bouche: { type: "droite" },
    tenue: { haut: "peignoir", c: "#f6f3ec", bas: "#e4e0d6", pieds: ["basket", "#f2eee6"] }, objet: "ordinateur" },
  lucie: { tete: "coeur", peau: ROSE, coiffure: "chignon", cheveux: "#7f5a38", meches: "#a97f4c", yeux: { couleur: "#6d6a48", cils: 1, incline: .06 }, sourcils: { ep: .013, couleur: "#5f4028" }, nez: ["droit", .82], bouche: { type: "coin", levres: "#8c2f45" },
    tenue: { haut: "blouse_ballon", c: "#f0e4cf", bas: "#5a4a3a", pieds: ["soulier", "#6a4a30"] }, plus: ["tablier", "oreille_perles", "collier"], couleurs: { tablier: "#4c5157", pendentif: "#a8803c" }, corps: "cintre", objet: "pinceau" },
  cyprien: { tete: "ovale", peau: HALE, rose: .6, coiffure: "sage", cheveux: "#33231a", yeux: { couleur: "#4a2d1a", taille: 1.05 }, sourcils: { ep: .022, angle: .12, arque: .6 }, nez: ["droit", .92], oreilles: 1.25, bouche: { type: "dents" },
    tenue: { haut: "parka", c: "#2154cf", dedans: "#eef0f4", bas: "#2b2f3a", pieds: ["basket", "#f0f0f0"] }, couleurs: { doublure: "#d8343c", cordon: "#2a3350" }, objet: "appareil" },
  guillaume: { tete: "longue", larg: .95, peau: ROSE, rose: .5, coiffure: "houppe", cheveux: "#c0692c", yeux: { couleur: "#5a3a22" }, sourcils: { ep: .015, couleur: "#a5592a", haut: .006 }, nez: ["droit", 1.05], bouche: { type: "coin" }, barbe: { type: "courte", densite: .7, moustache: .016, couleur: "#c4763c" },
    lunettes: ["rectangle", "#38302c"], tenue: { haut: "pull_col", c: "#3c5488", col: "#2a3450", bas: "#4a3a2a", pieds: ["soulier", "#3a2a20"] }, plus: ["motif_raies", "ecouteur"], couleurs: { raie: "#f1e9d6", raie2: "#7fb4d8" }, taille: 1.03, objet: "guitare" },
  ihab: { tete: "ovale", peau: MIEL, coiffure: "boucles_courtes", cheveux: "#3a241a", yeux: { couleur: "#3f2616", taille: 1.02 }, sourcils: { ep: .018 }, nez: ["rond", .95], oreilles: 1.12, bouche: { type: "dents" }, barbe: { type: "bouc_court", densite: .85, moustache: .016 },
    tenue: { haut: "veste_ouverte", c: "#35363c", dedans: "#4b4c53", bas: "#2d2f36", pieds: ["basket", "#1f1f22"] }, objet: "cafe" },
  benoit: { tete: "longue", larg: .96, peau: MIEL, coiffure: "boucles_courtes", cheveux: "#2e2019", yeux: { couleur: "#5a3a22", ouvert: .85 }, sourcils: { ep: .023, angle: .1, arque: .7 }, nez: ["long", .85], oreilles: 1.1, bouche: { type: "dents" }, barbe: { type: "complete", densite: .85, moustache: .02 },
    tenue: { haut: "costume", c: "#55575e", dedans: "#f5f4f1", cravate: "#3b3e46", bas: "#4a4c52", pieds: ["soulier", "#1d1d1d"] }, plus: ["lunettes_soleil", "pochette"], objet: "casque" },
  simon: { tete: "ovale", peau: HALE, coiffure: "boucles_volume", cheveux: "#7a4e2d", yeux: { couleur: "#4a2d1a" }, sourcils: { ep: .018, couleur: "#5a3a22" }, nez: ["rond", 1], bouche: { type: "coin" }, barbe: { type: "courte", densite: .42, moustache: .012 },
    tenue: { haut: "tshirt", c: "#9fb0a0", bas: "#3a3f48", pieds: ["soulier", "#6a4a30"] }, plus: ["motif_rosace"], couleurs: { raie: "#2f7f8c", raie2: "#9fb0a0" }, objet: "carte" },
  theophane: { tete: "longue", larg: .97, peau: HALE, rose: .5, coiffure: "boucles_folles", cheveux: "#5b3420", yeux: { couleur: "#4a2d1a", taille: 1.04 }, sourcils: { ep: .020, haut: .006 }, nez: ["droit", 1.02], oreilles: 1.1, bouche: { type: "rire" }, barbe: { type: "courte", densite: .6, moustache: .013 },
    tenue: { haut: "sweat", c: "#262b45", bas: "#3a3f48", pieds: ["basket", "#e8e4dc"] }, plus: ["zip"], objet: "cerf_volant" },
  alix: { tete: "ovale", peau: DORE, rose: .5, rousseur: .3, coiffure: "longue_ondulee", cheveux: "#7d5233", meches: "#b9834f", yeux: { couleur: "#4a2d1a", ouvert: .88, cils: 1 }, sourcils: { ep: .017 }, nez: ["rond", .82], bouche: { type: "dents", large: 1.08 },
    tenue: { haut: "blazer", c: "#252f52", dedans: "#f3ead8", bas: "#252f52", pieds: ["soulier", "#2a2020"] }, plus: ["oreille_perles", "collier"], couleurs: { pendentif: "#2f62c9" }, corps: "cintre", objet: "coquillage" },
  ranto: { tete: "ronde", peau: "#dc9f6c", coiffure: "rideau", cheveux: "#2a1d19", yeux: { couleur: "#3a2214", ouvert: .92 }, sourcils: { ep: .023, haut: .004 }, nez: ["large", .92], oreilles: 1.25, bouche: { type: "rire" }, barbe: { type: "moustache", densite: .35, moustache: .011 },
    tenue: { haut: "costume", c: "#2f3036", dedans: "#f6f5f2", cravate: "#1f2c50", bas: "#1b1d24", pieds: ["soulier", "#111111"] }, objet: "ballon" },
  dorian: { tete: "longue", larg: 1.0, peau: ROSE, rose: .6, coiffure: "boucles_folles", cheveux: "#8f4522", yeux: { couleur: "#6d8394", ouvert: .85 }, sourcils: { ep: .018, couleur: "#54301c", arque: .5 }, nez: ["droit", 1.02], oreilles: 1.15, bouche: { type: "douce", levres: "#cf7a6c" },
    tenue: { haut: "costume", c: "#25262c", dedans: "#f6f5f2", cravate: "#6a6f79", bas: "#1d1f26", pieds: ["soulier", "#121212"] }, objet: "moulin" },
  guillaumep: { tete: "ovale", peau: ROSE, rose: .5, coiffure: "ebouriffee", cheveux: "#3b2820", yeux: { couleur: "#4a2d1a", ouvert: .78 }, sourcils: { ep: .019 }, nez: ["droit", 1.08], oreilles: 1.2, bouche: { type: "large", large: 1.1 }, barbe: { type: "courte", densite: .3 },
    lunettes: ["pantos", "#26262a", 1.04], tenue: { haut: "veste_ouverte", c: "#25304a", dedans: "#54565c", revers: "#8c9b78", bas: "#2a3140", pieds: ["soulier", "#2a2a2a"] }, objet: "crepe" },
  malcolm: { tete: "carree", larg: 1.02, peau: BRUN, joues: "#a5502f", rose: .35, coiffure: "degrade", cheveux: "#191314", yeux: { couleur: "#3a2214", taille: 1.08 }, sourcils: { ep: .018 }, nez: ["large", 1.08], oreilles: 1.1, bouche: { type: "douce", levres: "#b56a52" }, barbe: { type: "bouc", densite: 1, moustache: .012, couleur: "#1c1414" },
    tenue: { haut: "tshirt", c: "#2b2b30", bas: "#30343c", pieds: ["basket", "#f2f2f2"] }, objet: "glace" },
  melissa: { tete: "coeur", peau: "#c58a5c", rose: .4, coiffure: "criniere", cheveux: "#7a4a29", meches: "#a86a3a", yeux: { couleur: "#4a2d1a", cils: 1, incline: .08, ouvert: .92 }, sourcils: { ep: .015, couleur: "#2e1c14" }, nez: ["rond", .85], bouche: { type: "coin", levres: "#c06a62" },
    tenue: { haut: "blazer", c: "#26262c", dedans: "#f7f3ec", bas: "#1f1f24", pieds: ["basket", "#f2f0ea"] }, plus: ["bandouliere", "collier_perles"], couleurs: { sac: "#e8dcc0", racines: "#33221b" }, corps: "cintre", objet: "bouquet" },
  julie: { tete: "ovale", peau: ROSE, rousseur: .35, coiffure: "boucles_longues", cheveux: "#6b3f27", yeux: { couleur: "#5f6a48", ouvert: .84, cils: 1 }, sourcils: { ep: .012, couleur: "#6b4530" }, nez: ["rond", .85], bouche: { type: "douce", levres: "#cf7f74" },
    tenue: { haut: "gilet", c: "#93806f", dedans: "#7a2136", bas: "#2b3a58", pieds: ["soulier", "#5a3a24"] }, corps: "cintre", objet: "bocal" },
  jerome: { tete: "longue", peau: HALE, coiffure: "ebouriffee", cheveux: "#2b1d17", yeux: { couleur: "#4a2d1a", ouvert: .82 }, sourcils: { ep: .020 }, nez: ["long", .95], oreilles: 1.1, bouche: { type: "coin" }, barbe: { type: "complete", densite: .85, moustache: .018 },
    lunettes: ["pantos", "#b9bcc0"], tenue: { haut: "tshirt", c: "#27502f", bas: "#1f2740", pieds: ["basket", "#e8e4dc"] }, objet: "ballon" },
  noa: { tete: "ovale", peau: ROSE, rose: .6, rousseur: .3, coiffure: "chignon_flou", cheveux: "#80492b", yeux: { couleur: "#6f8a86", ouvert: .84, cils: 1 }, sourcils: { ep: .014, couleur: "#6b4028" }, nez: ["retrousse", 1], bouche: { type: "coin", levres: "#cb7a70" },
    tenue: { haut: "col_roule", c: "#26262a", bas: "#1a1a1c", pieds: ["soulier", "#151515"] }, plus: ["oreille_creoles"], corps: "cintre", objet: "pinceau" },
  pierre: { tete: "longue", larg: .94, peau: DORE, rose: .5, coiffure: "boucles", cheveux: "#7a4b2b", yeux: { couleur: "#5a4a32", ouvert: .85 }, sourcils: { ep: .015, haut: .006 }, nez: ["long", .9], bouche: { type: "large" }, barbe: { type: "courte", densite: .16 },
    lunettes: ["rondes", "#2c3f5c"], tenue: { haut: "costume", c: "#a4c4e4", dedans: "#fbfaf6", cravate: "#c3aeda", bas: "#a4c4e4", pieds: ["soulier", "#6b4428"] }, plus: ["boutonniere"], taille: 1.03, objet: "bouquet" },
  nanny: { tete: "longue", larg: .94, peau: DORE, rides: .55, coiffure: "mi_longue", cheveux: "#33241e", meches: "#463129", yeux: { couleur: "#5a3a22", ouvert: .82, cils: 1 }, sourcils: { ep: .010 }, nez: ["droit", .92], bouche: { type: "dents", large: .92 },
    lunettes: ["demi", "#6e2333"], tenue: { haut: "chemise", c: "#f8f4ec", bas: "#1f2a44", pieds: ["soulier", "#b8aa98"] }, plus: ["collier_long"], couleurs: { chaine: "#2a2322", pendentif: "#1f6b34" }, corps: "cintre", taille: .97, objet: "coquillage" },
  tatankoko: { tete: "longue", larg: .97, peau: DORE, rides: .6, rose: .5, coiffure: "courte", cheveux: "#8f8b86", yeux: { couleur: "#5a4630", ouvert: .8 }, sourcils: { ep: .015, couleur: "#6a625c" }, nez: ["droit", 1.1], oreilles: 1.12, bouche: { type: "douce" },
    lunettes: ["demi", "#2c4a86"], tenue: { haut: "chemise_courte", c: "#eef1f7", bas: "#cdb894", pieds: ["soulier", "#6b4428"] }, plus: ["motif_rayures"], couleurs: { raie: "#7f9ccb", raie2: "#d58a94", bouton: "#a98a5e" }, objet: "crepe" },
  cesar: { tete: "bebe", peau: "#f9cfb2", joues: "#f08a7a", rose: .75, coiffure: "bebe", cheveux: "#c49a60", yeux: { couleur: "#4f7fa8", taille: 1.12, ecart: .098, haut: -.022 }, sourcils: { ep: .010, couleur: "#c49a6a", long: .8 }, nez: ["petit", .92], oreilles: .95, bouche: { type: "bebe", haut: .004 },
    tenue: { haut: "barboteuse", c: "#f9cfb2", bas: "#f0b91c", pieds: ["nu"] }, couleurs: { salopette: "#f0b91c", soleil: "#f0852a", soleil2: "#f9a63c" }, corps: "bebe", objet: "hochet" },
  theo: { tete: "carree", larg: .98, peau: DORE, rose: .5, coiffure: "courte", cheveux: "#3a291f", yeux: { couleur: "#5a4a32", ouvert: .84 }, sourcils: { ep: .018 }, nez: ["droit", .95], bouche: { type: "large" }, barbe: { type: "complete", densite: .7, moustache: .015, couleur: "#4a3224" },
    tenue: { haut: "blazer", c: "#232f54", dedans: "#fbfaf6", bas: "#1f2a48", pieds: ["soulier", "#141414"] }, objet: "cerf_volant" },
  antoine: { tete: "ovale", peau: ROSE, rose: .5, coiffure: "boucles_courtes", cheveux: "#6a4329", yeux: { couleur: "#6b8494", ouvert: .88 }, sourcils: { ep: .015, haut: .004 }, nez: ["droit", 1], bouche: { type: "douce" }, barbe: { type: "complete", densite: .95, moustache: .020, couleur: "#6e4329" },
    lunettes: ["rondes", "#8f8a84"], tenue: { haut: "costume", c: "#222c4c", dedans: "#dfe8f5", cravate: "#23573a", bas: "#1d2640", pieds: ["soulier", "#141414"] }, objet: "moulin" },
  clement: { tete: "ovale", peau: ROSE, rose: .7, coiffure: "boucles", cheveux: "#d2a45c", yeux: { couleur: "#6c8794", ouvert: .88 }, sourcils: { ep: .013, couleur: "#a87b42" }, nez: ["droit", .95], oreilles: 1.05, bouche: { type: "dents" },
    lunettes: ["pantos", "#7a4526"], tenue: { haut: "pull_torsade", c: "#2b3a63", bas: "#2a3a5c", pieds: ["basket", "#efe6d2"] }, taille: 1.03, objet: "seau" },
  christelle: { tete: "ovale", peau: DORE, rose: .5, coiffure: "carre", cheveux: "#4f2a1b", yeux: { couleur: "#5a4630", ouvert: .84, cils: 1 }, sourcils: { ep: .012, couleur: "#54321f" }, nez: ["rond", .88], bouche: { type: "dents", levres: "#d2766c" },
    tenue: { haut: "blazer", c: "#dccdb6", dedans: "#4a2650", bas: "#1f2744", pieds: ["soulier", "#8a7a6a"] }, plus: ["motif_fleurs_devant"], couleurs: { fleur: "#ee7fb0", coeur: "#fbe3ee" }, corps: "cintre", objet: "glace" }
};
