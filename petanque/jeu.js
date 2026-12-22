/* La télé orchestre ; les règles décident, la physique calcule, la scène rejoue. */
import { creerSalle, el, portrait, AMIS } from '../commun/partie.js';
import * as R from './regles.js';
import { TERRAINS } from './physique.js';
import { creerScene } from './scene.js';
import { creerSons } from './sons.js';
import { propre, angleBorne, borner, NOMS, CRIS } from './visee.js';

const Q = new URLSearchParams(location.search), VITE = Q.get('vite') === '1', rythme = VITE ? 1 / 8 : 1;
const $ = (id) => document.getElementById(id), zone = $('jeu');
const IDENTITES = [{ nom: 'Les Mouettes', a: 'aux Mouettes', couleur: '#e4572e', encre: '#b83c17', symbole: '●' }, { nom: 'Les Crabes', a: 'aux Crabes', couleur: '#1b6a97', encre: '#1b6a97', symbole: '◆' }, { nom: 'Les Goélettes', a: 'aux Goélettes', couleur: '#f2b632', encre: '#8a5a00', symbole: '▲' }];
let E = null, scene = null, audio = null, partie = 0, tour = Date.now(), options, internes = [], equipes = [], stats = {}, mesuree = '', minuteur, courant = null, vueCourante = null;
let calculateur, calculs = new Map(), calculId = 0, attente = null, dernierArc = 0, arcCle = '', points = null, dernierVise = 0, suivi = null;
const delais = new Map(), cris = new Map(), bulles = [], relais = new Set();
const J = (cle) => salle.joueur(cle) || internes.find((j) => j.cle === cle);
const cm = R.cm;
const pause = (ms) => new Promise((resolve) => { const t = setTimeout(() => { delais.delete(t); resolve(); }, ms * rythme); delais.set(t, resolve); });
const actif = (p) => p === partie && E && salle.phase === 'jeu';
const erreur = (e) => { if (e.message === 'Annulé') return; console.error(e); salle.annonce('La partie a rencontré un souci. Retour au salon.'); salle.finir(); };
const lancerTache = (p) => boucle(p).catch(erreur);
const salle = creerSalle({
  jeu: 'petanque', titre: 'Pétanque sur la digue', accroche: 'Pointer, tirer, chambrer gentiment.', min: 1, max: 12, bots: true,
  options: [
    { id: 'equipes', nom: 'Équipes', valeurs: [{ v: 2, nom: '2 équipes' }, { v: 3, nom: '3 équipes' }, { v: 1, nom: 'Tous contre les robots' }], defaut: 2 },
    { id: 'cible', nom: 'Partie en', valeurs: [{ v: 5, nom: '5 (courte)' }, 7, 13], defaut: 7 },
    { id: 'terrain', nom: 'Terrain', valeurs: [{ v: 'digue', nom: 'La digue' }, { v: 'place', nom: "La place de l’église" }, { v: 'plage', nom: 'Marée basse' }, { v: 'surprise', nom: 'Surprise' }], defaut: 'digue' },
    { id: 'aide', nom: 'Visée', valeurs: [{ v: 'arc', nom: 'Arc complet' }, { v: 'ligne', nom: 'Ligne seule' }], defaut: 'arc' },
    { id: 'robots', nom: 'Robots', valeurs: [{ v: 'tranquille', nom: 'Tranquilles' }, { v: 'malin', nom: 'Malins' }, { v: 'redoutable', nom: 'Redoutables' }], defaut: 'malin' }
  ],
  sur: {
    lancer(joueurs, o) { demarrer(joueurs, o).catch(erreur); },
    reprendre(joueurs, o, m) { demarrer(joueurs, o, m).catch(erreur); },
    message: recevoir,
    entree(j, e) {
      if (!courant || courant.ferme || j.cle !== E?.joueur) return;
      const l = courant.lancer; l.angle = angleBorne(l.angle + e.x * .002); l.force = borner(l.force - e.y * .006, .02, 1);
      if (e.b && E.phase === 'boule') { const types = ['roulette', 'demi', 'portee', 'tir']; l.type = types[(types.indexOf(l.type) + 1) % 4]; }
      viser(); if (e.a) recevoir(j, E.phase === 'placer' ? { t: 'poser', tour, ...cibleBut() } : { t: 'tir', tour, ...l });
    },
    arrivee(j) {
      if (vueCourante) salle.vue(j, vueCourante(j));
      relais.delete(j.cle); if (courant && j.cle === E?.joueur) courant.absent = null;
    },
    depart(j) { if (courant && j.cle === E?.joueur) courant.absent = Date.now(); },
    retour: arreter
  }
});

/* Les recherches et simulations s'exécutent hors du fil de rendu. La trajectoire
   est rééchantillonnée dans le worker pour ne pas dépendre de son stockage interne. */
function ouvrirCalculs() {
  const url = new URL('./physique.js', import.meta.url).href;
  const source = `import * as P from ${JSON.stringify(url)}; onmessage=({data:m})=>{try{let r=P[m.nom](m.args);if(m.nom==='simuler'){const q=r.trajet,n=Math.ceil(r.duree*120)+1,a=new Float32Array(n*q.ids.length*3);for(let k=0;k<n;k++)for(let j=0;j<q.ids.length;j++){const v=q.lire(q.ids[j],Math.min(r.duree,k/120)),i=(k*q.ids.length+j)*3;a[i]=v.x;a[i+1]=v.y;a[i+2]=v.z;}r={...r,trajet:{ids:q.ids,pas:1/120,images:a}};postMessage({id:m.id,r},[a.buffer]);}else postMessage({id:m.id,r});}catch(e){postMessage({id:m.id,erreur:e.message});}}`;
  const blob = URL.createObjectURL(new Blob([source], { type: 'text/javascript' })); calculateur = new Worker(blob, { type: 'module' }); URL.revokeObjectURL(blob);
  calculateur.onmessage = ({ data: m }) => { const c = calculs.get(m.id); if (!c) return; calculs.delete(m.id); m.erreur ? c.non(new Error(m.erreur)) : c.oui(m.r); };
  calculateur.onerror = (e) => { for (const c of calculs.values()) c.non(new Error(e.message)); calculs.clear(); };
}
function calcul(nom, args) { return new Promise((oui, non) => { const id = ++calculId; calculs.set(id, { oui, non }); calculateur.postMessage({ id, nom, args }); }); }
function lireTrajet(q) {
  const n = q.images.length / (q.ids.length * 3);
  q.lire = (id, t) => { const j = q.ids.indexOf(id), u = borner(t / q.pas, 0, n - 1), a = Math.floor(u), b = Math.min(a + 1, n - 1), f = u - a, i = (a * q.ids.length + j) * 3, k = (b * q.ids.length + j) * 3; return { x: q.images[i] * (1 - f) + q.images[k] * f, y: q.images[i + 1] * (1 - f) + q.images[k + 1] * f, z: q.images[i + 2] * (1 - f) + q.images[k + 2] * f }; }; return q;
}
function arreter() {
  partie++; minuteur?.arreter(); minuteur = null; courant = null; vueCourante = null;
  clearInterval(suivi); suivi = null;
  if (attente) { attente(null); attente = null; }
  for (const [t, r] of delais) { clearTimeout(t); r(); } delais.clear();
  calculateur?.terminate(); calculateur = null; for (const c of calculs.values()) c.non(new Error('Annulé')); calculs.clear();
  audio?.fermer(); audio = null; scene?.detruire(); scene = null; E = null;
  bulles.splice(0).forEach((b) => b.el.remove()); cris.clear(); relais.clear(); mesuree = ''; zone.hidden = true; zone.className = '';
}
function robot(cle) {
  const pris = new Set([...salle.joueurs, ...internes].map((j) => j.char)), a = AMIS.find((a) => !pris.has(a.id));
  const n = internes.length + 1, j = { cle: cle || 'robot-' + n, type: 'bot', char: a?.id || null, nom: a?.nom || 'Robot ' + n, couleur: a?.couleur || '#1b6a97', numero: salle.joueurs.length + n, connecte: true }; internes.push(j); return j;
}
async function demarrer(joueurs, o, reprise) {
  arreter(); const p = partie; options = { ...o }; internes = []; stats = {}; equipes = [];
  if (reprise) { E = JSON.parse(JSON.stringify(reprise.etat)); internes = reprise.internes || []; stats = reprise.stats || {}; equipes = reprise.equipes; tour = Math.max(tour, reprise.tour || 0);
    // Quelqu'un a quitté la salle avant la reprise : un robot garde sa place dans l'équipe.
    for (const cle of equipes.flatMap((eq) => eq.joueurs)) if (!J(cle)) robot(cle); }
  else {
    let groupes;
    if (+o.equipes === 1 && joueurs.filter((j) => j.type !== 'bot').length <= 6) {
      const humains = joueurs.filter((j) => j.type !== 'bot'), bots = joueurs.filter((j) => j.type === 'bot');
      if (humains.length && bots.length <= 6) { while (bots.length < humains.length) bots.push(robot()); groupes = [humains.map((j) => j.cle), bots.map((j) => j.cle)]; }
    }
    if (!groupes) {
      const n = +o.equipes === 3 ? 3 : 2, tous = [...joueurs]; while (tous.length < n || tous.length % n) tous.push(robot());
      groupes = R.repartir(tous.map((j) => ({ cle: j.cle, bot: j.type === 'bot' })), n);
      if (+o.equipes === 1 && joueurs.filter((j) => j.type !== 'bot').length > 6) salle.annonce('À plus de six humains, on partage deux équipes.');
    }
    equipes = groupes.map((joueurs, i) => ({ ...IDENTITES[i], joueurs }));
    const terrain = o.terrain === 'surprise' ? ['digue', 'place', 'plage'][Math.floor(Math.random() * 3)] : o.terrain;
    E = R.nouvellePartie({ equipes, cible: +o.cible, terrain });
  }
  for (const j of [...joueurs, ...internes]) stats[j.cle] ||= { carreaux: 0, proche: null, paris: 0 };
  zone.hidden = false; $('carton').hidden = true; $('chargement').hidden = false; $('chargement').querySelector('progress').value = 0;
  scene = creerScene($('terrain')); const s = scene; audio = creerSons(); ouvrirCalculs(); s.demarrer(); suivi = setInterval(suivreBulles, 80);
  await s.charger(E.terrain, (v, total) => { if (actif(p)) $('chargement').querySelector('progress').value = typeof v === 'number' ? total ? v / total : v : 0; }); if (!actif(p)) return;
  await s.personnages(equipes.flatMap((eq, i) => eq.joueurs.map((cle) => ({ ...J(cle), equipe: i, couleurEquipe: eq.couleur })))); if (!actif(p)) return;
  $('chargement').hidden = true; disposer(); s.camera('tour');
  if (!reprise) {
    const M = window.VILLERS_MARIAGE; if (M?.pret) { await M.pret; if (!actif(p)) return; }
    carton('Pétanque sur la digue', [el('div', { class: 'camps' }, equipes.map((eq) => el('section', { style: { '--e': eq.couleur, '--n': eq.encre } }, el('h2', null, eq.symbole + ' ' + eq.nom),
      el('div', { class: 'amis' + (eq.joueurs.length > 3 ? ' serres' : '') }, eq.joueurs.map((c) => el('figure', null, portrait(J(c)), el('figcaption', null, J(c).nom)))))))], M?.actif ? M.phrase() : 'Un pied dans le cercle, la tête au grand air.');
    salle.vueTous({ type: 'attente', titre: 'Les équipes sont prêtes', texte: 'La première mène arrive !', icone: '⚪' });
    await pause(5000); if (!actif(p)) return; fermerCarton();
  }
  garder(); lancerTache(p);
}
function garder() { salle.memoriser({ etat: JSON.parse(JSON.stringify(E)), terrain: E.terrain, equipes, stats, internes, tour }); }
/* Pendant un carton ou une mesure, les panneaux de tour s'effacent. */
function carton(titre, lignes, bas = '') {
  $('carton').replaceChildren(el('h1', null, titre), ...lignes.map((t) => typeof t === 'string' ? el('p', null, t) : t), ...(bas ? [el('p', { class: 'bas' }, bas)] : []));
  $('carton').hidden = false; zone.classList.add('avec-carton');
}
function fermerCarton() { $('carton').hidden = true; zone.classList.remove('avec-carton'); }
function disposer() { scene.disposer({ ...E, but: E.butMort ? null : E.but, boules: E.boules.map((b) => ({ ...b, couleurEquipe: equipes[b.equipe].couleur, motif: b.equipe })) }); ath(); }
function ath() {
  const s = E.butMort ? { equipe: null, distances: [] } : R.situation(E);
  $('scores').replaceChildren(...E.equipes.map((eq, i) => el('div', { class: 'score', style: { '--e': equipes[i].couleur, '--n': equipes[i].encre } }, el('b', null, equipes[i].symbole + ' ' + eq.nom), el('strong', null, eq.score), el('small', { 'aria-label': eq.reste + ' boules restantes' }, '●'.repeat(eq.reste)))));
  $('point').replaceChildren(el('h2', null, s.equipe == null ? 'Le point est libre' : 'Le point ' + equipes[s.equipe].a), ...equipes.map((eq, i) => {
    const d = s.distances.find((d) => d.equipe === i);
    return el('p', { class: i === s.equipe ? 'tient' : '', style: { '--e': eq.couleur, '--n': eq.encre } }, el('i', null, eq.symbole), d ? cm(d.d) : 'pas encore');
  }));
  $('repere').textContent = 'Mène ' + E.mene + ' · ' + ({ digue: 'La digue', place: 'La place de l’église', plage: 'Marée basse' }[E.terrain] || TERRAINS[E.terrain]?.nom);
  if (E.joueur && J(E.joueur)) { const j = J(E.joueur); $('joueur').classList.remove('parti'); $('joueur').style.setProperty('--e', equipes[E.equipe].couleur);
    $('joueur').replaceChildren(portrait(j), el('div', { class: 'tour' }, el('h2', { id: 'qui' }, 'À toi, ' + j.nom + ' !'), el('p', { id: 'type-lancer' }, E.phase === 'placer' ? 'Pose le cochonnet' : NOMS[courant?.lancer.type || (E.phase === 'but' ? 'but' : 'demi')]),
      el('div', { class: 'force', hidden: E.phase === 'placer' }, el('span', null, 'Force'), el('div', { id: 'force', style: { '--f': 1 - (courant?.lancer.force || 0) } })), j.type === 'clavier' ? el('p', null, E.phase === 'placer' ? 'Espace pour le poser au milieu' : '← → viser · ↑ ↓ force · Espace lancer' + (E.phase === 'boule' ? ' · ' + (j.cle === 'clavier1' ? 'R' : 'Maj droite') + ' type' : '')) : null)); }
}
const cibleBut = () => ({ x: 0, z: E.cercle.z - E.sens * 8 });
const objet = () => ({ id: E.phase === 'but' ? 'but' : 'lancer-' + tour, but: E.phase === 'but' });
const argumentsPhysique = () => ({ terrain: E.terrain, cercle: E.cercle, sens: E.sens, objet: objet(), boules: [...E.boules, ...(E.but ? [{ ...E.but, id: 'but', but: true }] : [])] });
function viser() {
  if (!courant || courant.ferme) return;
  const l = courant.lancer, now = performance.now(), cle = JSON.stringify(l), c = courant, p = partie;
  if (options.aide === 'arc' && cle !== arcCle && now - dernierArc >= 90) {
    arcCle = cle; dernierArc = now;
    calcul('apercu', { ...argumentsPhysique(), lancer: l }).then((a) => { if (!actif(p) || courant !== c || c.ferme || cle !== JSON.stringify(c.lancer)) return; points = a.points; scene.viser({ cle: E.joueur, ...c.lancer, points, couleur: equipes[E.equipe].couleur, but: E.phase === 'but' }); }).catch(erreur);
  }
  scene.viser({ cle: E.joueur, ...l, points: options.aide === 'arc' ? points : null, couleur: equipes[E.equipe].couleur, but: E.phase === 'but' });
  $('force')?.style.setProperty('--f', 1 - l.force); if ($('type-lancer') && E.phase !== 'placer') $('type-lancer').textContent = NOMS[l.type];
}
function vuesTour() {
  const s = R.situation(E), eq = equipes[E.equipe], j = J(E.joueur);
  const commun = { cle: String(tour), tour, nom: j.nom, char: j.char, couleurJoueur: j.couleur, equipe: eq.nom, symbole: eq.symbole, couleur: eq.couleur, fin: minuteur?.fin, score: E.equipes.map((e) => e.nom + ' ' + e.score).join(' · '), jetons: 0, but: E.phase === 'but', pose: E.phase === 'placer' };
  const lancer = { ...commun, type: E.phase === 'placer' ? 'placer' : 'lancer', etat: JSON.parse(JSON.stringify(E)), equipes, aide: options.aide, distance: s.distances[0]?.d ?? null, tient: s.equipe === E.equipe, lancer: { ...courant.lancer } };
  vueCourante = (x) => x.cle === E.joueur ? lancer : { ...commun, type: 'tribune', jetons: stats[x.cle]?.paris || 0, choisi: courant.paris[x.cle] ?? null };
  salle.vueTous(vueCourante);
}
function recevoir(j, brut) {
  const m = propre(brut); if (!E || !courant || !m || m.tour !== tour || !salle.actifs().some((x) => x.cle === j.cle)) return;
  if (m.t === 'cri') {
    const now = Date.now(); if (now - (cris.get(j.cle) || 0) < 1500) return; cris.set(j.cle, now); scene.encourager(j.cle);
    if (bulles.length >= 5) bulles.shift().el.remove(); const b = { el: el('div', { class: 'bulle' }, CRIS[m.cri]), cle: j.cle, fin: now + 2400 }; bulles.push(b); $('bulles').append(b.el); return;
  }
  if (m.t === 'pret') { if (courant.ferme) salle.envoyer(j, { t: 'ferme', tour }); return; } // page rechargée pendant que la boule roule
  if (courant.ferme) return;
  if (m.t === 'pari') { if (E.phase !== 'placer' && j.cle !== E.joueur && courant.paris[j.cle] === undefined) { courant.paris[j.cle] = m.oui; salle.envoyer(j, { t: 'pari', tour, texte: 'Pari noté !' }); } return; }
  if (j.cle !== E.joueur) return;
  if (m.t === 'poser' && E.phase === 'placer') return conclure(m);
  if (!['but', 'boule'].includes(E.phase) || !['vise', 'tir'].includes(m.t) || (E.phase === 'but') !== (m.type === 'but')) return;
  if (m.t === 'vise') { if (performance.now() - dernierVise < 1000 / 12) return; dernierVise = performance.now(); courant.lancer = m; viser(); }
  else if (m.force > 0) { courant.lancer = m; conclure(m); }
}
function conclure(m) { if (!courant || courant.ferme) return; courant.ferme = true; minuteur?.arreter(); minuteur = null;
  if ($('qui')) { $('qui').textContent = J(E.joueur).nom + (m.t === 'poser' ? ' pose le cochonnet' : ' lance…'); $('joueur').classList.add('parti'); }
  salle.actifs().forEach((j) => salle.envoyer(j, { t: 'ferme', tour })); const r = attente; attente = null; r?.(m); }
async function coupRobot(niveau, p) {
  if (E.phase === 'placer') return { t: 'poser', tour, ...cibleBut() };
  const c = E.phase === 'but' ? { type: 'but', cible: cibleBut(), effet: 0, bruitAngle: .005, bruitForce: .005 } : R.choisirCoupRobot(E, niveau, Math.random);
  const r = await calcul('trouverLancer', { ...argumentsPhysique(), type: c.type, cible: c.cible, effet: c.effet }); if (!actif(p)) return null;
  return { t: 'tir', tour, ...r.lancer, angle: angleBorne(r.lancer.angle + (c.bruitAngle || 0)), force: borner(r.lancer.force + (c.bruitForce || 0), .01, 1) };
}
async function jouerTour(p) {
  tour++; courant = { lancer: { type: E.phase === 'but' ? 'but' : 'demi', angle: 0, force: .5, effet: 0 }, ferme: false, paris: {}, absent: J(E.joueur).connecte === false ? Date.now() - (relais.has(E.joueur) ? 7000 : 0) : null };
  dernierArc = -Infinity; arcCle = ''; points = null; dernierVise = -Infinity;
  scene.camera('visee', VITE); $('loupe').hidden = !E.but; if (E.but) { const r = $('loupe').getBoundingClientRect(); scene.loupe({ x: r.x, y: r.y, l: r.width, h: r.height }); } else scene.loupe(null);
  ath(); viser(); const j = J(E.joueur), automatique = j.type === 'bot';
  const c = courant; let secoursLance = false;
  const secours = () => { if (secoursLance || courant !== c || c.ferme) return; secoursLance = true; salle.annonce(j.connecte === false ? j.nom + ' n’est plus connecté : un robot joue à sa place.' : 'Temps écoulé : un robot joue pour ' + j.nom + ' !'); coupRobot(.4, p).then((m) => { if (actif(p) && courant === c && m) conclure(m); }).catch(erreur); };
  const promesse = new Promise((resolve) => { attente = resolve; });
  if (!automatique) minuteur = salle.minuteur(40, { fin: secours });
  vuesTour();
  if (automatique) {
    const m = await coupRobot({ tranquille: .35, malin: .6, redoutable: .85 }[options.robots] || .6, p); if (!actif(p)) return;
    const departAngle = -.06, duree = 2000 + Math.random() * 900, pas = Math.ceil(duree / 100);
    for (let i = 0; i < pas; i++) { if (m.t === 'tir') { courant.lancer = { ...m, angle: angleBorne(m.angle + departAngle * (1 - i / pas)) }; viser(); } await pause(duree / pas); if (!actif(p)) return; }
    conclure(m);
  } else {
    const c = courant;
    (async () => { while (actif(p) && courant === c && !c.ferme) { await pause(250); if (!actif(p) || courant !== c || c.ferme) return; if (c.absent && Date.now() - c.absent >= 10000) { relais.add(j.cle); secours(); return; } } })().catch(erreur);
  }
  const m = await promesse; if (!actif(p) || !m) return;
  scene.viser(null); scene.loupe(null); $('loupe').hidden = true;
  const phase = E.phase, cle = E.joueur, eq = E.equipe, avant = E.boules.map((b) => ({ ...b }));
  let resultat = null, carreau = false;
  if (m.t === 'poser') R.poserBut(E, m);
  else {
    const args = argumentsPhysique(); resultat = await calcul('simuler', { ...args, lancer: m }); if (!actif(p)) return;
    lireTrajet(resultat.trajet);
    if (!VITE) {
      const son = audio, debut = performance.now(); let dernier = resultat.trajet.lire(args.objet.id, 0), temps = 0;
      const roule = setInterval(() => { if (!actif(p)) return; const t = Math.min(resultat.duree, (performance.now() - debut) / 1000), pos = resultat.trajet.lire(args.objet.id, t); son.rouler(Math.hypot(pos.x - dernier.x, pos.z - dernier.z) / Math.max(.02, t - temps)); dernier = pos; temps = t; }, 100);
      try { await scene.jouer({ ...resultat, objet: { ...resultat.objet, couleurEquipe: equipes[eq].couleur, motif: eq }, cle }, { surEvenement: (e) => son.evenement(e, E?.terrain, phase === 'but') }); } finally { clearInterval(roule); son.rouler(0); }
      if (!actif(p)) return;
    }
    const fin = resultat.boules.find((b) => b.id === args.objet.id) || resultat.boules.at(-1);
    if (phase === 'but') R.jouerBut(E, fin);
    else {
      carreau = m.type === 'tir' && !fin.dehors && avant.some((b) => { const apres = resultat.boules.find((x) => x.id === b.id); return !b.dehors && apres && Math.hypot(apres.x - b.x, apres.z - b.z) > .5 && Math.hypot(fin.x - b.x, fin.z - b.z) < .15; });
      R.jouerBoule(E, fin, resultat.boules.filter((b) => !b.but && b.id !== args.objet.id), resultat.boules.find((b) => b.but));
      if (carreau) stats[cle].carreaux++;
    }
  }
  const situation = E.butMort ? { equipe: null, distances: [] } : R.situation(E), reussi = phase === 'but' ? E.phase !== 'placer' : phase === 'placer' ? true : situation.equipe === eq;
  for (const [c, oui] of Object.entries(courant.paris)) { const bon = oui === reussi; if (bon) stats[c].paris++; salle.envoyer(J(c), { t: 'pari', tour, texte: bon ? 'Bien vu ! +1 jeton' : 'Pas cette fois !', jetons: stats[c].paris }); }
  for (const d of situation.distances) if (stats[d.joueur]) stats[d.joueur].proche = Math.min(stats[d.joueur].proche ?? Infinity, d.d);
  disposer(); garder();
  const sortie = resultat?.boules.at(-1)?.dehors;
  salle.annonce(E.butMort ? 'Le cochonnet a pris le large !' : carreau ? 'Carreau !' : phase === 'but' ? (reussi ? 'Le cochonnet est en place !' : 'Raté ! Aux adversaires de poser le cochonnet.') : phase === 'placer' ? 'Le cochonnet est posé !' : sortie ? 'Boule perdue, elle est sortie !' : situation.equipe == null ? 'Le point attend son équipe…' : reussi && situation.distances[0].d < .005 && E.boules.at(-1)?.id === situation.distances[0].id ? 'Biberon ! La boule touche le cochonnet' : 'Le point ' + equipes[situation.equipe].a + ' : ' + cm(situation.distances[0].d));
  if (sortie) scene.triste(cle);
  const dispute = ['finMene', 'fin'].includes(E.phase) ? null : R.litige(E);
  if (dispute && dispute.cle !== mesuree) { mesuree = dispute.cle; await mesurer(p, dispute.boules); if (!actif(p)) return; }
  await pause(900); if (!actif(p)) return;
}
async function mesurer(p, boules) {
  if (!E.but || E.butMort || VITE) return;
  const s = R.situation(E), ds = boules || s.distances.slice(0, 3).filter((d, i) => i < 2 || d.d < 1.2);
  if (!ds.length) return;
  zone.classList.add('en-mesure'); zone.classList.remove('avec-carton');
  await scene.mesurer({ but: E.but, lignes: ds.map((d) => ({ ...E.boules.find((b) => b.id === d.id), couleur: equipes[d.equipe].couleur, texte: equipes[d.equipe].symbole + ' ' + cm(d.d), gagne: d.equipe === s.equipe })) }); if (!actif(p)) return;
  zone.classList.remove('en-mesure');
}
async function boucle(p) {
  while (actif(p)) {
    if (E.phase === 'finMene' || E.phase === 'fin') {
      await mesurer(p); if (!actif(p)) return;
      const f = E.finMene; const nulle = f?.equipe == null, gagnante = nulle ? null : equipes[f.equipe], resume = nulle ? 'Mène nulle : ' + (E.butMort ? 'cochonnet perdu !' : f?.raison === 'égalité' ? 'égalité parfaite !' : 'plus une boule en jeu !') : gagnante.nom + ' : +' + f.points;
      carton('Fin de la mène ' + E.mene, [
        el('p', { class: 'gain', style: { '--e': gagnante?.couleur || '#536474', '--n': gagnante?.encre || '#536474' } }, nulle ? el('span', null, resume) : [el('strong', null, '+' + f.points), el('span', null, gagnante.symbole + ' ' + gagnante.nom)]),
        el('div', { class: 'totaux' }, E.equipes.map((e, i) => el('div', { style: { '--e': equipes[i].couleur } }, el('span', null, equipes[i].symbole + ' ' + e.nom), el('strong', null, e.score))))
      ], (E.butMort && !nulle ? 'Cochonnet perdu : une boule en main, un point · ' : '') + 'Partie en ' + E.cible);
      const v = { type: 'mene', cle: 'mene-' + E.mene, titre: 'Fin de la mène', points: f?.points || 0, texte: resume + ' — ' + E.equipes.map((e) => e.nom + ' ' + e.score).join(' · '), nulle, gain: nulle ? null : { points: f.points, nom: gagnante.symbole + ' ' + gagnante.nom, encre: gagnante.encre }, scores: E.equipes.map((e, i) => ({ nom: equipes[i].symbole + ' ' + e.nom, score: e.score, couleur: equipes[i].couleur })), fin: E.phase === 'fin' }; vueCourante = () => v; salle.vueTous(v);
      await pause(4000); if (!actif(p)) return; fermerCarton();
      if (E.phase === 'fin') {
        const gagnants = E.equipes[E.gagnant].joueurs; scene.feter(gagnants); scene.camera('tour');
        const fanny = E.equipes.some((e, i) => i !== E.gagnant && e.score === 0); if (fanny) salle.annonce('Fanny !');
        await pause(2500); if (!actif(p)) return;
        const classement = R.classement(E, stats).map((x) => ({ ...x, cle: J(x.cle), note: R.noteDe(stats, x.cle) })); // les robots renforts ne sont pas dans la salle : on passe leur fiche
        garder(); salle.resultats({ classement, titre: 'Victoire ' + equipes[E.gagnant].nom.replace('Les ', 'des ') + ' !' }); vueCourante = null; clearInterval(suivi); suivi = null; scene.arreter(); audio.fermer(); zone.hidden = true; return;
      }
      R.meneSuivante(E); disposer(); garder();
    } else { await jouerTour(p); if (!actif(p)) return; }
  }
}
/* Les bulles suivent les têtes, même lorsque la caméra bouge. */
function suivreBulles() {
  if (!scene || !E || salle.phase !== 'jeu') return;
  audio?.ambiance(E.terrain);
  for (let i = bulles.length - 1; i >= 0; i--) { const b = bulles[i]; if (Date.now() > b.fin) { b.el.remove(); bulles.splice(i, 1); continue; } const p = scene.positionJoueur(b.cle); if (!p) continue; const q = scene.projeter(p.x, p.y, p.z); b.el.hidden = !q.visible; b.el.style.left = q.x + 'px'; b.el.style.top = q.y + 'px'; }
}
addEventListener('pagehide', arreter);
addEventListener('resize', () => { if (scene && courant && !courant.ferme && E?.but) { const r = $('loupe').getBoundingClientRect(); scene.loupe({ x: r.x, y: r.y, l: r.width, h: r.height }); } });
window.PETANQUE = { salle, get scene() { return scene; }, etat: () => E, partie: () => ({ jeton: partie, tour, ouvert: !!courant && !courant.ferme, stats, equipes, internes }) };
for (const id of ['equipes', 'cible', 'terrain', 'aide', 'robots']) if (Q.has(id)) { const valeur = ['equipes', 'cible'].includes(id) ? +Q.get(id) : Q.get(id); const permis = { equipes: [1, 2, 3], cible: [5, 7, 13], terrain: ['digue', 'place', 'plage', 'surprise'], aide: ['arc', 'ligne'], robots: ['tranquille', 'malin', 'redoutable'] }; if (permis[id].includes(valeur)) salle.options[id] = valeur; }
if (Q.has('bots')) while (salle.joueurs.length < Math.min(12, Math.max(0, +Q.get('bots') || 0))) window.VILLERS_SALLE.ajouterBot();
if (Q.has('aller')) setTimeout(salle.lancer, 300);
