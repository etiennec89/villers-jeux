/* Appuis équitables : « qui a buzzé le premier ? », quelle que soit la latence de chaque téléphone.
   Module ES sans DOM, sans dépendance, utilisé par quiz/ et musique/.

   Principe
     1. Chaque téléphone estime l'horloge de la télé par des échanges répétés. Un échange donne deux bornes sûres sur le décalage :
        (reçu télé − envoyé téléphone) est toujours trop grand de la durée de l'aller, (envoyé télé − reçu téléphone) trop petit de
        la durée du retour. On garde la plus petite borne haute et la plus grande borne basse, donc les échanges les plus rapides,
        et on prend le milieu. La dérive des deux quartz est la pente qui laisse le plus de place entre toutes les bornes.
     2. La télé programme l'affichage de la question à un instant de SON horloge, assez loin pour que tous l'aient reçue.
     3. L'appui est daté sur le téléphone, à l'heure de la télé, au moment où le doigt touche l'écran.
     4. Au premier appui reçu, la télé attend juste ce qu'il faut pour qu'un appui plus ancien, parti d'un téléphone plus lent,
        ait eu le temps d'arriver (délais mesurés, pas une constante), puis désigne le premier.
   Limite physique : si l'aller et le retour d'un téléphone n'ont pas la même durée de façon PERMANENTE, l'erreur vaut la moitié de
   l'écart, et aucun calcul ne peut la voir. Quand la question s'affiche sur le téléphone lui-même (h.a), cette erreur s'annule :
   elle décale l'affichage et la date de l'appui de la même quantité, le temps de réaction reste juste.

   Télé
     const arbitre = creerArbitre(salle);            // salle : celle de commun/partie.js ; on n'utilise que salle.envoyer(j, m)
     sur: { message(j, m) { if (arbitre.message(j, m)) return;  … } }       // à mettre en tête : avale les messages d'horloge
     arbitre.maintenant()                            // horloge de la télé, en ms
     arbitre.programmer(joueurs, dansAuMoins = 0)    // → instant (horloge télé) où tous les téléphones auront reçu la suite
     const m = arbitre.ouvrir({ id: "q3", joueurs, debut, surPremier(j, { date, reaction, exaequo }), surAppui(j), surTot(j) })
     m.suivant()                                     // le premier s'est trompé : le prochain de la file (ou null, et on attend encore)
     m.appuyer(j)                                    // appui d'un joueur sans téléphone (clavier, bot)
     m.fermer()
     arbitre.dater(j, date, debut)                   // borne la date d'une réponse → { date, reaction, corrige }
     arbitre.etat(j)                                 // { synchro, rtt, incertitude, montee, pertes }, pour l'affichage ou le diagnostic
   Téléphone
     const h = creerHorloge(envoyer, surMessage);    // envoyer(m, fiable) ; surMessage(f) abonne f à tous les messages reçus.
                                                     // Sans abonnement possible : passer null et appeler h.recevoir(m) soi-même.
                                                     // Avec commun/manette-kit.js (la télé ne répond que pendant une partie, la salve part alors seule) :
                                                     //   const man = creerManette({ …, sur: { message: (m) => h.recevoir(m) } }), h = creerHorloge(man.envoyer);
     h.a(instant, f)                                 // f au même instant que tout le monde ; renvoie une fonction qui annule
     h.appuyer("q3", evenement, surRefus)            // appui daté, renvoyé tant que la télé ne l'a pas confirmé
     h.maintenant()   h.dater(evenement)             // heure de la télé, maintenant ou à l'instant d'un évènement (null tant que l'heure est inconnue :
                                                     // la télé date alors l'appui de sa réception)
     h.etat()  h.arreter() */

const REEL = { maintenant: () => performance.now(), apres: (f, ms) => setTimeout(f, ms), annuler: (t) => clearTimeout(t) };
const borner = (x, a, b) => Math.min(b, Math.max(a, x));
const nombre = (x) => typeof x === "number" && Number.isFinite(x);

export const REGLAGES = {
  reactionMin: 100,      // ms : personne ne lit, ne décide et n'appuie plus vite ; avant, c'est un appui au hasard
  tolerance: 6,          // ms : en dessous, l'écart n'est pas mesurable (un écran tactile est lu toutes les 4 à 16 ms) → ex æquo
  horlogeFausse: 3000,   // ms : au-delà, la date n'est pas un retard du réseau, l'horloge du téléphone s'est arrêtée (veille) → on prend l'heure de réception
  attenteMax: 900,       // ms : la télé ne fait jamais patienter la salle plus longtemps
  delaiInconnu: 300,     // ms : trajet supposé d'un téléphone qui n'a pas encore été mesuré
  renvois: [45, 90, 180] // ms entre deux envois du même appui tant qu'il n'est pas confirmé (le dernier se répète)
};

/* ================= télé ================= */
export function creerArbitre(salle, opt = {}) {
  const T = opt.temps || REEL, R = { ...REGLAGES, ...opt }, sid = Math.random().toString(36).slice(2, 8);
  const tels = new Map(), manches = new Map();
  const cleDe = (j) => (typeof j === "string" ? j : j.cle);
  const fiche = (j) => { const c = cleDe(j); let f = tels.get(c); if (!f) tels.set(c, f = { montees: [], rtt: null, inc: null, i: -1, suite: [], gagnes: 0 }); return f; };
  const sansTel = (j) => j && j.type && j.type !== "tel";

  /* temps qu'un appui de ce joueur peut mettre à arriver : le pire trajet récent, plus un renvoi si son réseau perd des messages */
  function trajet(j) {
    if (sansTel(j)) return 0;
    const f = fiche(j); if (!f.montees.length) return R.delaiInconnu;
    return Math.max(...f.montees) + 12 + (pertes(f) > 0.02 ? R.renvois[0] + R.renvois[1] : 0);
  }
  const pertes = (f) => (f.suite.length ? f.suite.filter((x) => !x).length / f.suite.length : 0);

  function message(j, m) {
    if (!m || m.t !== "h") return false;
    const recu = T.maintenant(), f = fiche(j);
    if (m.k === "q") {
      salle.envoyer(j, { t: "h", k: "r", i: m.i, s: sid, b: recu, c: T.maintenant() });
      if (nombre(m.i)) { // trous dans la numérotation = messages perdus ; un numéro qui recule = page rechargée
        if (m.i <= f.i - 20 || m.i === 0) { f.i = m.i; f.suite = []; f.montees = []; } else if (m.i > f.i) { for (let k = f.i + 1; k < m.i && k > m.i - 10; k++) f.suite.push(false); f.suite.push(true); f.i = m.i; f.suite.splice(0, Math.max(0, f.suite.length - 40)); }
      }
      if (nombre(m.r)) f.rtt = m.r; if (nombre(m.u)) f.inc = m.u;
      if (nombre(m.e)) { f.montees.push(borner(recu - m.e, 0, R.attenteMax)); if (f.montees.length > 24) f.montees.shift(); }
    } else if (m.k === "b") {
      const M = manches.get(m.id), refus = M ? M.recevoir(j, m, recu) : false;
      salle.envoyer(j, { t: "h", k: "ok", id: m.id, n: m.n, refus: !!refus });
    }
    return true;
  }

  /* une date annoncée par un téléphone n'est jamais crue sur parole : pas dans le futur, pas plus vieille que le trajet possible,
     pas avant la question, pas plus vite qu'un humain */
  function dater(j, date, debut, recu = T.maintenant(), min = R.reactionMin) {
    let d = nombre(date) ? date : recu, corrige = nombre(date) ? null : "absente";
    if (d > recu) { d = recu; corrige = "futur"; }
    const plusVieux = recu - Math.min(R.attenteMax + 150, Math.max(250, trajet(j) * 2 + 150)); // au-delà, la main est déjà donnée : un trajet annoncé énorme n'y change rien
    if (d < recu - R.horlogeFausse) { d = recu; corrige = "vieille"; } else if (d < plusVieux) { d = plusVieux; corrige = "vieille"; }
    if (nombre(debut)) { if (d < debut) { d = debut + min; corrige = "avant"; } else if (d < debut + min) { d = debut + min; corrige = "reflexe"; } }
    return { date: d, reaction: nombre(debut) ? d - debut : null, corrige };
  }

  function programmer(joueurs, dansAuMoins = 0) { // la descente est du même ordre que la montée ; marge pour dessiner la question
    const pire = Math.max(0, ...[...joueurs].filter((j) => j.connecte !== false).map(trajet));
    return T.maintenant() + Math.max(dansAuMoins, Math.min(1500, pire * 1.3 + 120));
  }

  function ouvrir(o) {
    const joueurs = [...o.joueurs], cles = new Set(joueurs.map(cleDe)), debut = nombre(o.debut) ? o.debut : T.maintenant(), min = o.reactionMin ?? R.reactionMin, tol = o.tolerance ?? R.tolerance;
    const vus = new Map(), servis = new Set(); let file = [], cherche = true, minuteur = null, ferme = false;

    function choisir() { // le plus ancien ; dans la tolérance, c'est un ex æquo : départage du jeu, puis celui qui en a gagné le moins, puis le sort
      file.sort((a, b) => a.date - b.date);
      const groupe = file.filter((x) => x.date <= file[0].date + tol);
      groupe.sort((a, b) => (o.departage ? o.departage(a.j, b.j) : 0) || fiche(a.j).gagnes - fiche(b.j).gagnes || a.sort - b.sort);
      return { ...groupe[0], exaequo: groupe.length > 1 ? groupe.map((x) => x.j) : null };
    }
    function limite() {
      const c = file.reduce((a, b) => (b.date < a.date ? b : a)); let lim = T.maintenant();
      for (const j of joueurs) if (j.connecte !== false && !vus.has(cleDe(j))) lim = Math.max(lim, c.date + trajet(j));
      return Math.min(lim, c.recu + R.attenteMax);
    }
    function examiner() {
      if (ferme || !cherche || !file.length) return;
      if (minuteur != null) { T.annuler(minuteur); minuteur = null; }
      const reste = limite() - T.maintenant();
      if (reste > 0.5) { minuteur = T.apres(() => { minuteur = null; examiner(); }, reste); return; }
      designer();
    }
    function designer() {
      const g = choisir(); file = file.filter((x) => x.j !== g.j); cherche = false; servis.add(cleDe(g.j)); M.dernier = g; if (g.exaequo) fiche(g.j).gagnes++;
      o.surPremier && o.surPremier(g.j, { date: g.date, reaction: g.date - debut, attente: T.maintenant() - g.recu, exaequo: g.exaequo });
    }
    function noter(j, d, recu) { const x = { j, date: d.date, recu, sort: Math.random() }; vus.set(cleDe(j), x); file.push(x); if (M.dernier && d.date < M.dernier.date - tol) M.tropTard++; o.surAppui && o.surAppui(j, d.date - debut); examiner(); }

    const M = {
      id: o.id, debut, dernier: null, tropTard: 0, // tropTard : appuis plus anciens arrivés après la décision (doit rester à 0)
      get file() { return file.slice().sort((a, b) => a.date - b.date).map((x) => x.j); },
      get ouverte() { return !ferme; },
      recevoir(j, m, recu) { // → true si l'appui est refusé (trop tôt) : le téléphone réarme son bouton
        if (ferme || !cles.has(cleDe(j)) || vus.has(cleDe(j))) return false;
        const tot = nombre(m.d) && m.d < debut + min && m.d > recu - R.horlogeFausse; // jugé sur la date d'origine : un appui trop tôt et retardé par le réseau reste trop tôt
        const d = tot ? { corrige: "avant" } : dater(j, m.d, debut, recu, min);
        if (d.corrige === "avant" || d.corrige === "reflexe") { o.surTot && o.surTot(j); return true; }
        noter(j, d, recu); return false;
      },
      appuyer(j) { const n = T.maintenant(); if (!ferme && !vus.has(cleDe(j)) && cles.has(cleDe(j)) && n >= debut) { noter(j, { date: n }, n); return true; } return false; },
      suivant() { if (ferme) return null; cherche = true; if (!file.length) return null; const avant = M.dernier; examiner(); return M.dernier !== avant ? M.dernier.j : null; },
      restants: () => joueurs.filter((j) => !servis.has(cleDe(j))),
      fermer() { ferme = true; if (minuteur != null) T.annuler(minuteur); minuteur = null; if (manches.get(o.id) === M) manches.delete(o.id); }
    };
    manches.set(o.id, M); return M;
  }

  return { message, dater, programmer, ouvrir, trajet, maintenant: () => T.maintenant(),
    etat(j) { const f = fiche(j); return { synchro: f.montees.length > 0, rtt: f.rtt, incertitude: f.inc, montee: f.montees.length ? Math.max(...f.montees) : null, pertes: pertes(f) }; } };
}

/* ================= téléphone ================= */
const MEMOIRE = 150000, DERIVE = 200; // ms d'échanges gardés ; dérive maximale cherchée, en millionièmes (un quartz : moins de 100)

export function creerHorloge(envoyer, surMessage, opt = {}) {
  const T = opt.temps || REEL, R = { ...REGLAGES, ...opt }, rapide = opt.rythmeRapide || 90, lent = opt.rythme || 2500;
  let ech = [], partis = new Map(), num = 0, base = null, sidTele = null, minuteur = null, arrete = false, salve = 10, dernierRtt = null;
  const attente = new Map(); let nAppui = 0;

  function estimer() {
    const ref = ech[ech.length - 1].d, duree = ref - ech[0].d; let mieux = null;
    const max = duree > 30000 ? DERIVE : 0; // sur une courte durée, la dérive (quelques centièmes de ms par seconde) ne se voit pas
    for (let s = -max; s <= max; s += 10) {
      let haut = Infinity, bas = -Infinity;
      for (const e of ech) { const c = s * 1e-6 * (e.d - ref); if (e.haut - c < haut) haut = e.haut - c; if (e.bas - c > bas) bas = e.bas - c; }
      const note = haut - bas - Math.abs(s) * 0.004; if (!mieux || note > mieux.note) mieux = { note, haut, bas, s };
    }
    if (mieux.haut < mieux.bas - 4) return false; // bornes contradictoires : une horloge a sauté (veille du téléphone, télé rechargée)
    base = { ref, dec: (mieux.haut + mieux.bas) / 2, pente: mieux.s * 1e-6, inc: Math.max(0, (mieux.haut - mieux.bas) / 2) }; return true;
  }
  const versTele = (t) => (base ? t + base.dec + base.pente * (t - base.ref) : t);

  function reveiller() { base = null; repartir(); } // l'horloge de la page a pu s'arrêter pendant la veille : l'ancienne heure ne vaut plus rien
  function repartir() { ech = []; partis.clear(); salve = 10; relancer(0); }
  function relancer(ms) { if (minuteur != null) T.annuler(minuteur); minuteur = arrete ? null : T.apres(battre, ms); }
  function battre() {
    minuteur = null; const i = num++, a = T.maintenant(); partis.set(i, a); if (partis.size > 30) partis.delete(partis.keys().next().value);
    const m = { t: "h", k: "q", i }; if (base) { m.e = Math.round(versTele(a) * 100) / 100; m.r = Math.round(dernierRtt); m.u = Math.round(base.inc); }
    envoyer(m, false); relancer(salve > 0 ? rapide : base ? lent : 1000); if (salve > 0) salve--;
  }
  function recevoir(m) {
    if (!m || m.t !== "h") return false;
    if (m.k === "r" && partis.has(m.i)) {
      const d = T.maintenant(), a = partis.get(m.i); partis.delete(m.i);
      if (sidTele !== m.s) { sidTele = m.s; ech = []; base = null; salve = 10; relancer(rapide); } // première réponse, ou télé rechargée (son horloge est repartie de zéro)
      dernierRtt = d - a - (m.c - m.b); ech.push({ d, haut: m.b - a, bas: m.c - d }); while (ech.length > 90 || ech[0].d < d - MEMOIRE) ech.shift();
      if (!estimer()) { const e = ech[ech.length - 1]; ech = [e]; estimer(); salve = 10; relancer(rapide); }
    } else if (m.k === "ok") { const x = attente.get(m.id + "#" + m.n); if (x) { T.annuler(x.minuteur); attente.delete(m.id + "#" + m.n); if (m.refus && x.surRefus) x.surRefus(); } }
    return true;
  }

  const dansLaPage = (ev) => { const n = T.maintenant(), t = ev && nombre(ev.timeStamp) ? ev.timeStamp : n; return t > 0 && t <= n && n - t < 1000 ? t : n; };
  const dater = (ev) => (base ? versTele(dansLaPage(ev)) : null); // l'évènement est daté par le système : on ne compte pas le retard d'une page occupée

  function appuyer(id, ev, surRefus) {
    const n = ++nAppui, m = { t: "h", k: "b", id, n, d: base ? Math.round(dater(ev) * 100) / 100 : null }, x = { surRefus, essais: 0, minuteur: null };
    const partir = () => { envoyer(m, true); x.minuteur = T.apres(partir, R.renvois[Math.min(x.essais++, R.renvois.length - 1)]); if (x.essais > 60) { T.annuler(x.minuteur); attente.delete(id + "#" + n); } };
    attente.set(id + "#" + n, x); partir(); return m.d;
  }
  function a(instant, f) {
    let t = null, fini = false; if (!base) { f(); return () => {}; } // pas encore à l'heure (page tout juste rechargée) : on n'attend pas
    // jamais plus de 250 ms sans regarder l'heure : elle peut être corrigée entre-temps (téléphone qui sort de veille), et une heure perdue n'attend pas
    const voir = () => { t = null; if (fini) return; const r = base ? instant - versTele(T.maintenant()) : 0; if (r <= 1.5) { fini = true; f(); } else t = T.apres(voir, r > 60 ? Math.min(250, r - 40) : Math.min(r, 8)); };
    voir(); return () => { fini = true; if (t != null) T.annuler(t); };
  }

  if (surMessage) surMessage(recevoir);
  const reveil = () => { if (!document.hidden) reveiller(); };
  if (typeof document !== "undefined" && !opt.temps) document.addEventListener("visibilitychange", reveil);
  relancer(0);
  return { recevoir, a, appuyer, dater, maintenant: () => versTele(T.maintenant()), resynchroniser: repartir, reveil: reveiller,
    etat: () => ({ synchro: !!base, mesures: ech.length, rtt: dernierRtt, decalage: base ? versTele(T.maintenant()) - T.maintenant() : null, incertitude: base ? base.inc : null, derive: base ? base.pente * 1e6 : null }),
    arreter() { arrete = true; relancer(0); attente.forEach((x) => T.annuler(x.minuteur)); attente.clear(); if (typeof document !== "undefined" && !opt.temps) document.removeEventListener("visibilitychange", reveil); } };
}
