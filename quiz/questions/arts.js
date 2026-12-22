export default {
  id: "arts", nom: "Arts et cinéma", icone: "🎬",
  choix: [
    ["f", "Qui a peint la Joconde ?", "Léonard de Vinci", "Michel-Ange", "Raphaël", "Vincent van Gogh", "Le portrait est peint sur un panneau de bois de peuplier, pas sur une toile."],
    ["f", "Dans quel musée parisien voit-on la Vénus de Milo ?", "Le Louvre", "Le musée d'Orsay", "Le Centre Pompidou", "Le musée Rodin", "Cette statue grecque a été découverte en 1820 sur l'île de Milo."],
    ["f", "Combien de cordes a un violon ?", "Quatre", "Trois", "Cinq", "Six", "Accordées en sol, ré, la et mi."],
    ["f", "Quel instrument a des touches noires et blanches ?", "Le piano", "La guitare", "Le violon", "La flûte", "Sur un piano moderne, on compte 52 touches blanches et 36 noires."],
    ["f", "Qui a écrit « Les Misérables » ?", "Victor Hugo", "Émile Zola", "Alexandre Dumas", "Jules Verne", "Commencé à Paris, ce roman a été repris en exil, à Guernesey, et publié en 1862."],
    ["f", "Quel peintre est célèbre pour ses « Tournesols » ?", "Vincent van Gogh", "Claude Monet", "Pablo Picasso", "Rembrandt", "Il en a peint plusieurs versions, à Paris puis à Arles."],
    ["f", "Quels frères ont présenté le cinématographe en 1895 ?", "Les frères Lumière", "Les frères Montgolfier", "Les frères Grimm", "Les frères Wright", "Les Montgolfier ont fait voler des ballons, les Wright un avion."],
    ["m", "Quelle récompense suprême remet le festival de Cannes ?", "La Palme d'or", "Le Lion d'or", "L'Ours d'or", "Le Léopard d'or", "Le Lion est à Venise, l'Ours à Berlin et le Léopard à Locarno."],
    ["m", "Qui a composé « Les Quatre Saisons » ?", "Vivaldi", "Mozart", "Bach", "Verdi", "Ce sont quatre concertos pour violon, un par saison."],
    ["m", "Qui a peint « Guernica » ?", "Pablo Picasso", "Salvador Dalí", "Joan Miró", "Francisco de Goya", "Le tableau dénonce le bombardement de la ville basque en 1937."],
    ["m", "Qui a sculpté « Le Penseur » ?", "Auguste Rodin", "Auguste Bartholdi", "Michel-Ange", "Alberto Giacometti", "Il devait orner une grande porte inspirée de l'enfer de Dante."],
    ["m", "Qui a écrit « Le Malade imaginaire » ?", "Molière", "Jean Racine", "Pierre Corneille", "Beaumarchais", "Molière a eu son dernier malaise en jouant le rôle principal, en 1673."],
    ["m", "Quel compositeur devenu sourd a mis en musique l'« Ode à la joie » ?", "Beethoven", "Chopin", "Schubert", "Haydn", "Elle termine sa Neuvième Symphonie, créée en 1824."],
    ["m", "Qui a réalisé « Le Voyage dans la Lune » en 1902 ?", "Georges Méliès", "Louis Lumière", "Charlie Chaplin", "Max Linder", "Ancien magicien, Méliès a inventé de nombreux trucages."],
    ["c", "Quel port Monet a-t-il peint dans « Impression, soleil levant » ?", "Le Havre", "Honfleur", "Dieppe", "Cherbourg", "Le mot « impressionnisme » est né d'une moquerie sur ce titre."],
    ["c", "Qui a peint « La Jeune Fille à la perle » ?", "Johannes Vermeer", "Rembrandt", "Pierre Paul Rubens", "Frans Hals", "Vermeer a vécu à Delft, et on ne connaît de lui que peu de tableaux."],
    ["c", "Qui a composé l'opéra « Carmen » ?", "Georges Bizet", "Charles Gounod", "Giuseppe Verdi", "Jacques Offenbach", "Bizet est mort en 1875, trois mois après une première mal accueillie."],
    ["c", "Quel architecte a dessiné la pyramide du Louvre ?", "Ieoh Ming Pei", "Jean Nouvel", "Renzo Piano", "Le Corbusier", "Très critiquée au début, elle a été inaugurée en 1989."],
    ["c", "Au cinéma, qu'est-ce qu'un travelling ?", "Un déplacement de la caméra", "Un fondu au noir", "Un très gros plan", "Un acteur remplacé", "La caméra avance souvent sur des rails posés au sol."],
    ["c", "Qui a réalisé « Les Quatre Cents Coups » ?", "François Truffaut", "Jean-Luc Godard", "Jacques Demy", "Claude Chabrol", "Sorti en 1959, c'est l'un des premiers films de la Nouvelle Vague."]
  ],
  vraifaux: [
    ["f", "La guitare est un instrument à vent.", false, "C'est un instrument à cordes pincées."],
    ["f", "Charlie Chaplin a joué dans des films muets.", true, "Son personnage de vagabond n'avait pas besoin de parler pour faire rire."],
    ["f", "Mozart est né à Paris.", false, "Il est né à Salzbourg, dans l'actuelle Autriche, en 1756."],
    ["m", "Dans un piano, des marteaux frappent des cordes.", true, "Chaque touche lance un petit marteau couvert de feutre."],
    ["m", "Vincent van Gogh était néerlandais.", true, "Il a peint beaucoup de ses chefs-d'œuvre en Provence et à Auvers-sur-Oise."],
    ["m", "« Roméo et Juliette » est une pièce de Molière.", false, "Elle est de William Shakespeare."],
    ["c", "Le saxophone fait partie de la famille des bois.", true, "Il est en métal, mais le son vient d'une anche en roseau."],
    ["c", "La statue de la Liberté est l'œuvre du sculpteur Bartholdi.", true, "Sa structure intérieure, elle, a été conçue par Gustave Eiffel."],
    ["c", "« La Traviata » est un opéra de Puccini.", false, "Il est de Giuseppe Verdi ; Puccini a composé « Tosca » et « La Bohème »."]
  ],
  estimation: [
    ["f", "Combien de musiciens jouent dans un quintette ?", 5, "musiciens", 1, 20, "Trio, quatuor, quintette, sextuor : trois, quatre, cinq, six."],
    ["m", "Combien de touches a un piano moderne ?", 88, "touches", 20, 150, "52 blanches et 36 noires."],
    ["c", "Combien d'images par seconde défilent dans un film de cinéma classique ?", 24, "images", 5, 120, "24 images par seconde : la norme adoptée avec le cinéma parlant."],
    ["c", "En quelle année Léonard de Vinci est-il né ?", 1452, "", 1200, 1800, "Il est né en 1452 près de Vinci, en Toscane, et mort à Amboise en 1519."]
  ],
  ordre: [
    ["f", "Range ces notes en montant la gamme", ["Do", "Mi", "Sol", "Si"], "Il manque ré, fa et la pour avoir la gamme complète."],
    ["m", "Range ces instruments du plus petit au plus grand", ["Le violon", "L'alto", "Le violoncelle", "La contrebasse"], "Plus l'instrument est grand, plus il joue grave."],
    ["c", "Range ces styles du plus ancien au plus récent", ["L'art roman", "L'art gothique", "Le baroque", "L'impressionnisme"], "Environ XIe, XIIe, XVIIe et XIXe siècle pour leurs débuts."],
    ["c", "Range ces peintres du plus ancien au plus récent", ["Léonard de Vinci", "Rembrandt", "Claude Monet", "Pablo Picasso"], "Nés en 1452, 1606, 1840 et 1881."]
  ],
  intrus: [
    ["f", "Lequel n'est pas un instrument à cordes ?", "La trompette", "Le violon", "La harpe", "La guitare", "La trompette appartient à la famille des cuivres."],
    ["f", "Lequel n'est pas un peintre ?", "Mozart", "Renoir", "Cézanne", "Matisse", "Mozart était compositeur, et il a commencé dès cinq ans."],
    ["m", "Laquelle de ces œuvres n'est pas de Victor Hugo ?", "Germinal", "Notre-Dame de Paris", "Les Contemplations", "Ruy Blas", "« Germinal », roman sur les mineurs du Nord, est d'Émile Zola."],
    ["m", "Lequel n'est pas une danse ?", "La fresque", "La valse", "Le tango", "La polka", "Une fresque est une peinture faite sur un enduit encore frais."],
    ["c", "Lequel de ces peintres n'est pas un impressionniste ?", "Eugène Delacroix", "Claude Monet", "Camille Pissarro", "Alfred Sisley", "Delacroix, peintre romantique, est mort avant la naissance du mouvement."]
  ]
};
