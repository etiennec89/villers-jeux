// Ce que chaque lieu ouvre : nom du jeu, invitation, icône. « chasse » se joue dans la ville, sans changer de page.
export const JEUX = {
  kart: ["Villers Kart", "Une course de karts ?", "🏎️"], boum: ["Villers Boum !", "Tout faire sauter ?", "💣"], atelier: ["L'Atelier de Villers", "Dessiner et rire ?", "🎨"],
  probable: ["Le plus probable", "Balancer les copains ?", "☕"], imposteur: ["L'imposteur", "Démasquer un menteur ?", "🎭"], plage: ["Les Jeux de la plage", "Des épreuves sur le sable ?", "🏖️"],
  maries: ["Les Mariés", "Un bouquet pour les amoureux ?", "💐"], ceremonie: ["La cérémonie", "Pousser la grande porte ?", "🔔"], petanque: ["Pétanque sur la digue", "Une petite partie de boules ?", "🎯"], quiz: ["Le Grand Quiz de la Digue", "Tester vos méninges ?", "🎓"],
  musique: ["Blind test de la plage", "Un air à reconnaître ?", "🎺"], bagarre: ["La Bagarre des Cabines", "Se bousculer un peu ?", "🥊"], creperie: ["Coup de feu au Mermoz", "Un service en cuisine ?", "🥞"],
  menteurs: ["Le Dico des menteurs", "Inventer des bobards ?", "📖"], tennis: ["Le tennis de la rue des Tennis", "Une petite balle de match ?", "🎾"], regate: ["La régate de Villers", "Hisser les voiles ?", "⛵"], peche: ["La pêche en Hobie Cat", "Une partie de pêche ?", "🎣"], tremail: ["Le trémail", "Relever le filet ?", "🐟"],
  chasse: ["La chasse au trésor", "Partir à la chasse au trésor ?", "🗺️"]
};
export const CURIOSITES = { eglise: "⛪", mairie: "🏛️", manege: "🎠", meridien: "🧭", durenne: "🏰", paleospace: "🦕", gare: "🚉", falaises: "🪨", belvedere: "👀", marche: "🥕" };
/** Un lieu peut proposer un jeu réglé d'avance (le garage et la villa ouvrent tous les deux le kart, mais pas le même circuit). */
export const nomJeu = (l) => (l.circuit === "villers" ? "Le Grand Tour de Villers" : (JEUX[l.jeu] || [""])[0]);
export const icone = (l) => (l.jeu && JEUX[l.jeu] ? JEUX[l.jeu][2] : CURIOSITES[l.id] || "📍");
