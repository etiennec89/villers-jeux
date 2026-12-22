/* Ce que dit Firmin, le goéland de la digue. Bienveillant : il se moque de lui-même, des mouettes et des frites. */
export const REPLIQUES = {
  bienvenue: ["Bienvenue sur la digue ! Je pose les questions, vous partagez vos frites.", "Installez-vous. La marée monte, votre score aussi. Enfin, on espère."],
  tous: ["Tout le monde a bon. C'est suspect, mais c'est beau.", "Sans-faute général ! Je vais devoir relire mes fiches.", "Bravo à tous. Même la mouette du fond avait trouvé."],
  personne: ["Personne. On dira que c'était la faute du vent.", "Zéro bonne réponse. Ça reste entre nous et toute la plage.", "Aïe. Moi non plus, je ne savais pas. Ne le répétez pas."],
  seul: ["Il n'y a que {nom} sur le bon banc de sable !", "Une seule bonne réponse : {nom}. Respect.", "{nom} savait. Les autres prennent des notes."],
  bien: ["Pas mal du tout. Je lâche une demi-frite.", "Ça mord bien, ce soir.", "Joli coup de filet.", "On sent l'air iodé qui aide à réfléchir."],
  bof: ["La réponse était pourtant écrite. Sur ma fiche.", "Courant contraire, on dirait.", "On respire, et on accuse le sable."],
  buzz: ["{nom} fait trembler la jetée !", "{nom} a la patte rapide !", "C'est {nom} ! J'en ai perdu une plume."],
  exaequo: ["Photo-finish ! J'ai dû sortir la longue-vue.", "Au même instant, à un cheveu de mouette près !"],
  buzzbon: ["Et c'est juste ! La corne sonne pour {nom}.", "{nom}, imparable."],
  buzzfaux: ["Ah non. Mais quelle conviction !", "Raté. L'important, c'est d'avoir fait du bruit.", "Presque. Enfin non, pas presque. Mais bien tenté."],
  muet: ["Personne ? On répond tous ensemble, alors.", "Grand silence. On entend la marée. Allez, tout le monde répond !"],
  serie: ["{nom} enchaîne : {n} d'affilée !", "{n} de suite pour {nom}, quelqu'un peut souffler dessus ?"],
  pile: ["PILE ! {nom}, avec une règle cachée dans la manche ?", "Exactement le bon nombre ! {nom}, chapeau de marin bas."],
  proche: ["Le regard le plus perçant de la jetée : {nom}.", "Au plus près : {nom}. Le phare approuve."],
  criee: ["Adjugé ! Les courageux passent à la caisse.", "On ne regarde pas les misses… les mises, pardon."],
  finale: ["La mer monte. Prenez l'escalier, pas l'ascenseur, il est ensablé.", "Dernière manche ! Gardez les pieds au sec."],
  doublette: ["Changement en tête ! {nom} passe devant.", "{nom} prend la première marche. Ça va discuter à l'apéro."],
  egalite: ["Égalité au sommet ! Une dernière vague pour trancher."]
};
const sortis = {};
export function replique(cle, mots = {}) { // jamais deux fois la même à la suite
  const l = REPLIQUES[cle] || [""], libres = l.length > 1 ? l.filter((x) => x !== sortis[cle]) : l, t = sortis[cle] = libres[Math.floor(Math.random() * libres.length)]; return t.replace(/\{(\w+)\}/g, (_, k) => mots[k] ?? "");
}
