/* Trois façons de lancer, au choix sur le téléphone :
   bras     tourner le téléphone pour viser, balancer le bras pour lancer (gyroscope, geste.js) ; les yeux restent sur la télé
   glisser  tout l'écran est une piste : de côté pour viser, un coup sec vers l'avant pour lancer, sans regarder non plus
   precis   le plan du terrain, et la boule qu'on tire du doigt */
import { creerManette, el, portrait, pluriel } from '../commun/manette-kit.js';
import { apercu, trouverLancer, R_BOULE, R_BUT } from './physique.js';
import { cm } from './regles.js';
import { depuisGeste, souffle, angleBorne, PAS_FIN, versPlan, versTerrain, borner, secondes, NOMS, CRIS } from './visee.js';
import { creerBras, creerGlisse, quaternion, forceDe, apprendre, REF } from './geste.js';
let messageVue = null;
/* ---------- façon de lancer et élan habituel : gardés dans ce téléphone ---------- */
const MODES = [['bras', 'Bras'], ['glisser', 'Glisser'], ['precis', 'Précis']], lire = (k) => { try { return localStorage.getItem('petanque_' + k); } catch { return null; } }, ecrire = (k, x) => { try { localStorage.setItem('petanque_' + k, x); } catch { /* navigation privée */ } };
const Capteur = window.isSecureContext ? window.DeviceOrientationEvent : null, demande = !!Capteur && typeof Capteur.requestPermission === 'function';
let autorise = !demande, sansCapteur = !Capteur, choix = MODES.some(([m]) => m === lire('geste')) ? lire('geste') : 'bras', ecranFixe = false;
const modeActuel = () => choix === 'bras' && sansCapteur ? 'glisser' : choix;
/* pendant l'élan, l'écran ne doit pas tourner : plein écran et portrait, quand le téléphone le permet (Android) */
function fixerEcran() { const d = document.documentElement; if (ecranFixe || !screen.orientation?.lock || !d.requestFullscreen || !matchMedia('(pointer:coarse)').matches) return; ecranFixe = true; (document.fullscreenElement ? Promise.resolve() : d.requestFullscreen({ navigationUI: 'hide' })).then(() => screen.orientation.lock('portrait')).catch(() => {}); }
creerManette({ jeu: 'petanque', titre: 'Pétanque sur la digue', orientation: 'portrait', vues: { lancer, placer: lancer, tribune, mene }, sur: { message(m) { messageVue?.(m); } } });
function lancer(zone, v, envoyer, o) {
  zone.classList.add('petanque-zone');
  const E = v.etat, pose = v.type === 'placer', reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let vivant = true, raf = 0, doigtPlan = null, ancienX = 0, geste = null, envoye = false, ferme = false, dernierEnvoi = -Infinity, signature = '', dernierApercu = -Infinity, arcSignature = '', arc = null, cran = -1;
  const mode = pose ? 'precis' : modeActuel(), aveugle = mode !== 'precis';
  let selection = { x: 0, z: E.cercle.z - E.sens * 8 }, cibleForce = .5, recherche = 0;
  const l = { ...v.lancer, ...o.memo.lancer }, plan = el('canvas', { class: 'petanque-plan', 'aria-label': pose ? 'Choisis où poser le cochonnet' : 'Glisse horizontalement pour viser', role: 'img' });
  const temps = el('time'), entete = el('header', null, el('strong', null, 'À toi !'), el('span', null, v.symbole + ' ' + v.equipe), el('span', null, pose ? 'Pose le cochonnet' : v.but ? 'Lance le cochonnet' : v.distance == null ? 'Le point est libre' : (v.tient ? 'Vous tenez : ' : 'À battre : ') + cm(v.distance)), temps);
  const commandes = el('div', { class: 'petanque-commandes' }), pad = el('div', { class: 'petanque-pad' + (aveugle ? ' aveugle' : '') }, entete, plan, commandes); zone.append(pad);
  const contexte = plan.getContext('2d'); let largeur = 0, hauteur = 0, largeurPlan = 0;
  /* Le terrain entier occupe la gauche du canvas ; la loupe prend le reste s'il est assez large. */
  const cadre = () => ({ largeur: largeurPlan, hauteur, sens: E.sens, marge: 9 });
  const meilleures = v.equipes.map((_, i) => E.but ? Math.min(...E.boules.filter((b) => !b.dehors && b.equipe === i).map((b) => Math.max(0, Math.hypot(b.x - E.but.x, b.z - E.but.z) - R_BOULE - R_BUT))) : Infinity);
  const proches = E.but ? E.boules.filter((b) => !b.dehors).map((b) => Math.hypot(b.x - E.but.x, b.z - E.but.z)).sort((a, b) => a - b).slice(0, 3) : [];
  const demi = borner((proches.at(-1) ?? 0.5) + 0.15, 0.45, 1.1);
  const physique = () => ({ terrain: E.terrain, cercle: E.cercle, sens: E.sens, objet: { id: 'aide', but: v.but }, boules: [], type: l.type, cible: E.but || { x: 0, z: E.cercle.z - E.sens * 8 }, effet: l.effet });
  let surMouvement = null, minuterie = null, zoneGeste, boule, jauge, marque, consigne;
  function chercherForce() {
    clearTimeout(recherche); recherche = setTimeout(() => {
      if (!vivant || geste || pose) return; cibleForce = trouverLancer(physique()).lancer.force; if (aveugle) return;
      let a = 0, b = 1; for (let i = 0; i < 20; i++) { const u = (a + b) / 2; if (u * u * (3 - 2 * u) < cibleForce) a = u; else b = u; }
      if (marque) marque.style.bottom = (10 + boule.clientHeight / 2 + 24 + (zoneGeste.clientHeight * .62 - 24) * (a + b) / 2) + 'px';
    }, 30);
  }
  function angleVisible(t) { if (mode === 'bras') return l.angle; return angleBorne(l.angle + (reduit ? 0 : souffle(t / 1000, geste ? (t - geste.debut) / 1000 : 0))); }
  function paquet(t, type = 'vise') { return { t: type, tour: v.tour, angle: angleVisible(t), force: aveugle && type === 'vise' ? borner(cibleForce, .01, 1) : l.force, type: l.type, effet: l.effet }; }
  function envoyerVisee(t) {
    if (pose || envoye || ferme || t - dernierEnvoi < 80) return;
    const m = paquet(t); m.angle = Math.round(m.angle * 10000) / 10000; const sig = JSON.stringify(m);
    if (sig === signature) return; signature = sig; dernierEnvoi = t; envoyer(m); o.memo.lancer = { ...l };
  }
  function choisirType(type) { if (geste || envoye || ferme) return; l.type = type; for (const b of commandes.querySelectorAll('[data-type]')) b.setAttribute('aria-pressed', String(b.dataset.type === type)); chercherForce(); }
  if (!pose) {
    commandes.append(el('div', { class: 'modes', role: 'group', 'aria-label': 'Façon de lancer' }, MODES.filter(([m]) => m !== 'bras' || !sansCapteur || choix === 'bras').map(([m, nom]) => el('button', { 'data-mode': m, 'aria-pressed': String(m === mode), onclick: () => { if (geste || envoye || ferme || (m === 'bras' && sansCapteur)) return; choix = m; ecrire('geste', m); if (m === 'bras') fixerEcran(); o.memo.lancer = { ...l, force: 0 }; o.redessiner(); }, disabled: m === 'bras' && sansCapteur }, nom))));
    if (!v.but) {
      const types = el('div', { class: 'types', role: 'group', 'aria-label': 'Type de lancer' });
      ['roulette', 'demi', 'portee', 'tir'].forEach((type, i) => { const dessin = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); dessin.setAttribute('viewBox', '0 0 50 22'); dessin.setAttribute('aria-hidden', 'true'); const chemin = document.createElementNS(dessin.namespaceURI, 'path'); chemin.setAttribute('d', ['M3 19 Q20 13 47 19', 'M3 19 Q20 -7 33 19 L47 19', 'M3 19 Q24 -17 44 19', 'M3 19 L47 6'][i]); dessin.append(chemin); types.append(el('button', { 'data-type': type, 'aria-pressed': String(type === l.type), onclick: () => choisirType(type) }, dessin, NOMS[type])); }); commandes.append(types);
      const effet = el('input', { type: 'range', min: -1, max: 1, step: .02, value: l.effet, 'aria-label': 'Effet gauche ou droite', oninput: (e) => { if (geste || envoye) return; const n = +e.target.value; l.effet = Math.abs(n) < .13 ? 0 : n; e.target.value = l.effet; }, onchange: chercherForce }); commandes.append(el('label', { class: 'effet' }, 'Effet', el('span', { 'aria-hidden': 'true' }, '↶'), effet, el('span', { 'aria-hidden': 'true' }, '↷')));
    }
    if (aveugle) piste(); else {
    consigne = el('span', { class: 'consigne' }, v.but ? 'Saisis le cochonnet et glisse vers le haut ↑' : 'Saisis la boule et glisse vers le haut ↑'); jauge = el('div', { class: 'jauge-geste' }); marque = el('span', { class: 'marque-but' }, v.but ? '— 8 mètres' : '— cochonnet');
    boule = el('div', { class: 'boule-acier' + (v.but ? ' bois' : ''), tabindex: 0, role: 'button', 'aria-label': 'Boule : glisser vers le haut pour lancer' });
    zoneGeste = el('div', { class: 'lancer-zone', id: 'lancer-zone' }, consigne, jauge, marque, boule); commandes.append(zoneGeste);
    boule.addEventListener('pointerdown', (e) => { if (geste || envoye || ferme) return; e.preventDefault(); boule.setPointerCapture(e.pointerId); geste = { id: e.pointerId, x0: e.clientX, y0: e.clientY, debut: performance.now(), hauteur: zoneGeste.clientHeight }; l.force = 0; cran = -1; consigne.textContent = 'Relâche pour lancer · reviens pour annuler'; });
    const bouger = (e) => { if (!geste || e.pointerId !== geste.id) return; l.force = depuisGeste({ ...geste, x: e.clientX, y: e.clientY }); const k = Math.floor(l.force * 10); if (k !== cran) { cran = k; if (k > 0) o.vibrer(8); } jauge.style.height = l.force * 100 + '%'; boule.style.bottom = 10 + Math.min(geste.hauteur * .62, Math.max(0, geste.y0 - e.clientY)) + 'px'; };
    boule.addEventListener('pointermove', bouger);
    function finir(e, annule = false) {
      if (!geste || e.pointerId !== geste.id) return; if (!annule) bouger(e);
      const m = paquet(performance.now(), 'tir'); geste = null; boule.style.bottom = ''; jauge.style.height = '0%';
      if (annule || m.force <= 0) { l.force = 0; consigne.textContent = 'Geste annulé · recommence quand tu veux'; return; }
      if (envoye || ferme) return; envoye = true; envoyer(m); o.vibrer(30); zoneGeste.classList.add('envoye'); consigne.textContent = 'Bien parti !';
    }
    boule.addEventListener('pointerup', (e) => finir(e)); boule.addEventListener('pointercancel', (e) => finir(e, true)); boule.addEventListener('lostpointercapture', (e) => finir(e, true));
    boule.addEventListener('keydown', (e) => { if (envoye || ferme) return; if (e.key === 'ArrowUp') l.force = borner(l.force + .05, .05, 1); else if (e.key === 'ArrowDown') l.force = borner(l.force - .05, .05, 1); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (l.force <= 0) { l.force = .5; return; } envoye = true; envoyer(paquet(performance.now(), 'tir')); consigne.textContent = 'Bien parti !'; } else return; e.preventDefault(); });
    }
    chercherForce();
  } else commandes.append(el('p', { class: 'aide-pose' }, 'Touche la zone claire du plan, puis pose.'), el('button', { class: 'poser', id: 'poser', onclick: (e) => { if (envoye || ferme) return; envoye = true; e.target.disabled = true; envoyer({ t: 'poser', tour: v.tour, ...selection }); } }, 'Poser ici'));
  /* ---------- sans regarder : une grande piste, le bras ou le doigt ---------- */
  function piste() {
    const bras = mode === 'bras', b = bras ? creerBras() : null, g = bras ? null : creerGlisse();
    const titre = el('strong'), aide = el('span'), jauge = el('i', { class: 'elan' }), rond = el('div', { class: 'rond' + (v.but ? ' bois' : '') });
    zoneGeste = el('div', { class: 'lancer-zone piste ' + mode, id: 'lancer-zone' }, jauge, el('div', { class: 'texte' }, titre, aide), rond); commandes.append(zoneGeste);
    consigne = titre; const dire = (t, a) => { titre.textContent = t; aide.textContent = a; };
    const repos = () => bras ? dire('Pose ton pouce ici', 'Pointe le téléphone vers la télé et tiens-le bien') : dire('Regarde la télé', '← glisse de côté pour viser → puis un coup sec vers le haut pour lancer');
    function partir(vitesse) {
      if (envoye || ferme) return; const ref = +lire('elan_' + mode) || REF[mode], r = forceDe(vitesse, ref, cibleForce); ecrire('elan_' + mode, apprendre(ref, vitesse, cibleForce, mode, !lire('elan_' + mode)).toFixed(2));
      l.force = r.force; const m = paquet(performance.now(), 'tir'); envoye = true; geste = null; envoyer(m); o.memo.lancer = { ...l, force: 0 }; o.vibrer([20, 30, 60]); zoneGeste.classList.remove('tenu'); zoneGeste.classList.add('envoye');
      dire(r.u > 1.18 ? 'Sacré élan !' : r.u < .85 ? 'Tout en douceur…' : 'Beau geste !', 'Regarde la télé');
    }
    zoneGeste.addEventListener('contextmenu', (e) => e.preventDefault());
    if (bras && !autorise) { // iPhone : le mouvement se demande une fois, sur un appui ; ailleurs il arrive souvent sans rien demander
      surMouvement = (e) => { if (e.alpha != null && !autorise) { autorise = true; o.redessiner(); } }; addEventListener('deviceorientation', surMouvement);
      zoneGeste.classList.add('attente'); dire('Lance avec le bras !', 'Ton téléphone va demander la permission de suivre ses mouvements'); rond.remove();
      zoneGeste.append(el('button', { class: 'poser', id: 'mouvement', onclick: () => Capteur.requestPermission().then((x) => x === 'granted').catch(() => false).then((x) => { if (x) autorise = true; else { sansCapteur = true; o.avis?.('Mouvement refusé : lance en glissant le doigt'); } if (vivant) o.redessiner(); }) }, 'Autoriser le mouvement')); return;
    }
    repos();
    if (!bras) {
      zoneGeste.addEventListener('pointerdown', (e) => { if (geste || envoye || ferme) return; e.preventDefault(); zoneGeste.setPointerCapture(e.pointerId); geste = { id: e.pointerId, debut: performance.now() }; g.baisse(e.timeStamp, e.clientX, e.clientY); zoneGeste.classList.add('tenu'); });
      zoneGeste.addEventListener('pointermove', (e) => { if (geste?.id !== e.pointerId) return; for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) l.angle = angleBorne(l.angle + g.bouge(c.timeStamp, c.clientX, c.clientY) * PAS_FIN * 1.3); rond.style.transform = `translate(calc(-50% + ${(l.angle / .32 * 90).toFixed(1)}px), 0)`; });
      zoneGeste.addEventListener('pointerup', (e) => { if (geste?.id !== e.pointerId) return; const r = g.leve(e.timeStamp); geste = null; zoneGeste.classList.remove('tenu'); if (r) partir(r.vitesse); });
      for (const nom of ['pointercancel', 'lostpointercapture']) zoneGeste.addEventListener(nom, (e) => { if (geste?.id === e.pointerId) { geste = null; zoneGeste.classList.remove('tenu'); } });
      return;
    }
    let recu = false, fin = 0;
    const lacher = () => { if (!geste) return; geste = null; zoneGeste.classList.remove('tenu'); jauge.style.height = '0%'; if (!envoye) { repos(); if (fin > 0) dire('Un peu plus d’élan !', 'Garde le pouce posé et balance le bras vers la télé'); } fin = 0; };
    surMouvement = (e) => {
      if (e.alpha == null || e.beta == null || e.gamma == null) return; recu = true; if (!geste || envoye || ferme) return;
      const r = b.mesurer(e.timeStamp, quaternion(e.alpha, e.beta, e.gamma)); l.angle = angleBorne(l.angle + r.vise); jauge.style.height = borner(r.vitesse / 5, 0, 100) + '%'; if (r.elan && !geste.elan) o.vibrer(10); geste.elan = r.elan;
      if (r.lancer) { partir(r.lancer); jauge.style.height = '0%'; }
    };
    addEventListener('deviceorientation', surMouvement);
    setTimeout(() => { if (vivant && !recu) { sansCapteur = true; o.avis?.('Ce téléphone ne donne pas ses mouvements ici : lance en glissant le doigt'); o.redessiner(); } }, 1200);
    zoneGeste.addEventListener('pointerdown', (e) => { if (envoye || ferme) return; e.preventDefault(); clearTimeout(fin); fin = 0; if (geste) { geste.id = e.pointerId; return; } geste = { id: e.pointerId, debut: performance.now() }; b.armer(); zoneGeste.setPointerCapture(e.pointerId); zoneGeste.classList.add('tenu'); dire('Tourne pour viser', 'puis balance le bras vers la télé. Garde-le bien en main !'); o.vibrer(15); });
    // le pouce se lève souvent en plein élan : on écoute encore un peu avant de renoncer
    for (const nom of ['pointerup', 'pointercancel']) zoneGeste.addEventListener(nom, (e) => { if (geste?.id !== e.pointerId) return; if (nom === 'pointerup') fixerEcran(); clearTimeout(fin); fin = setTimeout(lacher, 450); });
    minuterie = () => clearTimeout(fin);
  }
  function pointer(e) {
    const r = plan.getBoundingClientRect(); if (pose) { const p = versTerrain({ x: e.clientX - r.left, y: e.clientY - r.top }, cadre()); selection = { x: borner(p.x, -1.5, 1.5), z: borner(p.z, -7, 7) }; }
    else { if (Math.abs(e.clientX - ancienX) > 1) o.memo.vise = true; l.angle = angleBorne(l.angle + (e.clientX - ancienX) * PAS_FIN); } ancienX = e.clientX;
  }
  plan.addEventListener('pointerdown', (e) => { if (doigtPlan != null || envoye || ferme) return; e.preventDefault(); doigtPlan = e.pointerId; ancienX = e.clientX; plan.setPointerCapture(e.pointerId); pointer(e); });
  plan.addEventListener('pointermove', (e) => { if (e.pointerId === doigtPlan) pointer(e); });
  for (const nom of ['pointerup', 'pointercancel', 'lostpointercapture']) plan.addEventListener(nom, (e) => { if (e.pointerId === doigtPlan) doigtPlan = null; });
  function cercle(p, rayon, couleur, texte) { const q = versPlan(p, cadre()); contexte.beginPath(); contexte.arc(q.x, q.y, rayon, 0, Math.PI * 2); contexte.fillStyle = couleur; contexte.fill(); contexte.strokeStyle = '#14304f'; contexte.lineWidth = 1.5; contexte.stroke(); if (texte) { contexte.font = 'bold 11px sans-serif'; contexte.fillStyle = '#fff'; contexte.textAlign = 'center'; contexte.fillText(texte, q.x, q.y + 4); } }
  function ecrire(texte, x, y, taille = 14, align = 'center') { contexte.font = '800 ' + taille + 'px Nunito, system-ui, sans-serif'; contexte.textAlign = align; contexte.fillStyle = '#14304f'; contexte.fillText(texte, x, y); }
  const encreEquipe = (i) => i === 2 ? '#8a5a00' : v.equipes[i].couleur;
  /* Colonne de droite : gros plan sur le cochonnet, ou rappel de la règle tant qu'il n'est pas en place. */
  function dessinerLoupe(angle) {
    const l0 = largeur - largeurPlan; if (l0 < 128) return;
    const milieu = largeurPlan + l0 / 2 - 4, indice = !pose && !envoye && !o.memo.vise;
    if (!E.but) {
      const y = hauteur / 2 - 20; ecrire('Entre 6 et 10 mètres', milieu, y, 16); ecrire('dans la zone claire', milieu, y + 21);
      if (indice) ecrire('← glisse pour viser →', milieu, y + 58); return;
    }
    const bas = indice ? 50 : 28, cote = Math.min(l0 - 18, hauteur - 30 - bas), x0 = milieu - cote / 2, y0 = Math.max(24, (hauteur - bas - cote) / 2 + 8), e = cote / 2 / demi;
    const vers = (p) => ({ x: milieu + (p.x - E.but.x) * E.sens * e, y: y0 + cote / 2 + (p.z - E.but.z) * E.sens * e });
    const rond = (p, r, couleur, texte) => { const q = vers(p); contexte.beginPath(); contexte.arc(q.x, q.y, r, 0, Math.PI * 2); if (couleur) { contexte.fillStyle = couleur; contexte.fill(); } contexte.lineWidth = 2; contexte.strokeStyle = '#14304f'; contexte.stroke(); if (texte) { contexte.font = 'bold ' + Math.max(10, r) + 'px sans-serif'; contexte.textAlign = 'center'; contexte.fillStyle = '#fff'; contexte.fillText(texte, q.x, q.y + Math.max(10, r) * 0.36); } };
    ecrire('Autour du cochonnet', milieu, y0 - 8);
    contexte.save(); contexte.beginPath(); contexte.roundRect(x0, y0, cote, cote, 16); contexte.fillStyle = '#c9b48f'; contexte.fill(); contexte.clip();
    contexte.lineWidth = 1; contexte.strokeStyle = '#14304f30'; for (let r = 0.25; r < demi * 1.5; r += 0.25) { contexte.beginPath(); contexte.arc(milieu, y0 + cote / 2, r * e, 0, Math.PI * 2); contexte.stroke(); }
    if (!envoye) { const a = vers(E.cercle), b = vers({ x: E.cercle.x + Math.sin(angle) * E.sens * 13, z: E.cercle.z - Math.cos(angle) * E.sens * 13 }); contexte.strokeStyle = '#14304f'; contexte.lineWidth = 2; contexte.setLineDash([6, 5]); contexte.beginPath(); contexte.moveTo(a.x, a.y); contexte.lineTo(b.x, b.y); contexte.stroke(); contexte.setLineDash([]); }
    for (const b of E.boules) if (!b.dehors) rond(b, R_BOULE * e, encreEquipe(b.equipe), v.equipes[b.equipe].symbole);
    rond(E.but, Math.max(5, R_BUT * e), '#ff8a1f');
    if (v.aide === 'arc' && arc && !envoye) { rond(arc.donnee, 5, '#fff9e9'); rond(arc.arret, R_BOULE * e, null); }
    contexte.restore(); contexte.lineWidth = 3; contexte.strokeStyle = '#fff9e9'; contexte.beginPath(); contexte.roundRect(x0, y0, cote, cote, 16); contexte.stroke();
    const textes = v.equipes.map((eq, i) => eq.symbole + ' ' + (Number.isFinite(meilleures[i]) ? Math.round(meilleures[i] * 100) + ' cm' : '—'));
    contexte.font = '800 14px Nunito, system-ui, sans-serif'; contexte.textAlign = 'center'; textes.forEach((texte, i) => { contexte.fillStyle = i === 0 ? '#a83310' : i === 1 ? '#14567d' : '#6e4700'; contexte.fillText(texte, x0 + cote * (i + 0.5) / textes.length, y0 + cote + 19); });
    if (indice) ecrire('← glisse pour viser →', milieu, y0 + cote + 41);
  }
  function dessiner(t) {
    if (!vivant) return;
    if (aveugle) { if (!envoye) envoyerVisee(t); temps.textContent = v.fin ? secondes(v.fin, window.VILLERS_MANETTE?.S.decalage, Date.now()) + ' s' : ''; raf = requestAnimationFrame(dessiner); return; }
    const r = plan.getBoundingClientRect(), ratio = Math.min(devicePixelRatio || 1, 3);
    if (r.width !== largeur || r.height !== hauteur) { largeur = r.width; hauteur = r.height; largeurPlan = Math.max(120, (hauteur - 18) * 4 / 15 + 26); if (largeur - largeurPlan < 128) largeurPlan = largeur; if (!pose) chercherForce(); plan.width = Math.round(largeur * ratio); plan.height = Math.round(hauteur * ratio); contexte.setTransform(ratio, 0, 0, ratio, 0, 0); }
    contexte.clearRect(0, 0, largeur, hauteur); const a = versPlan({ x: -2 * E.sens, z: -7.5 * E.sens }, cadre()), b = versPlan({ x: 2 * E.sens, z: 7.5 * E.sens }, cadre()); contexte.fillStyle = '#b7a283'; contexte.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); contexte.strokeStyle = '#5d4d39'; contexte.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    if (pose || v.but) {
      contexte.fillStyle = '#fff3c9'; for (let x = -1.5; x <= 1.5; x += .15) for (let z = -7; z <= 7; z += .15) { const d = Math.hypot(x - E.cercle.x, z - E.cercle.z) - .25; if (d >= 6 && d <= 10) { const q = versPlan({ x, z }, cadre()); contexte.fillRect(q.x - 2, q.y - 2, 5, 5); } }
      if (pose) cercle(selection, 7, '#ec8a21');
    }
    for (const boule of E.boules) if (!boule.dehors) { const eq = v.equipes[boule.equipe]; cercle(boule, 7, boule.equipe === 2 ? '#8b6500' : eq.couleur, eq.symbole); }
    if (E.but) cercle(E.but, 5, '#ff8a1f'); cercle(E.cercle, 7, '#f8ead1');
    if (!pose && !envoye) {
      const angle = angleVisible(t), origine = versPlan(E.cercle, cadre()), cible = versPlan({ x: E.cercle.x + Math.sin(angle) * E.sens * 13, z: E.cercle.z - Math.cos(angle) * E.sens * 13 }, cadre());
      contexte.strokeStyle = '#14304f'; contexte.setLineDash([6, 5]); contexte.beginPath(); contexte.moveTo(origine.x, origine.y); contexte.lineTo(cible.x, cible.y); contexte.stroke(); contexte.setLineDash([]);
      const sig = [l.type, Math.round(angle * 1000), Math.round(l.force * 100), l.effet].join();
      if (v.aide === 'arc' && t - dernierApercu > 120 && sig !== arcSignature) { arc = apercu({ ...physique(), lancer: { ...l, angle } }); dernierApercu = t; arcSignature = sig; }
      if (v.aide === 'arc' && arc) { cercle(arc.donnee, 5, '#fff9e9'); const q = versPlan(arc.donnee, cadre()); ecrire('Chute', q.x + 8, q.y + 5, 14, 'left'); const fin = versPlan(arc.arret, cadre()); contexte.strokeStyle = '#14304f'; contexte.lineWidth = 2; contexte.beginPath(); contexte.arc(fin.x, fin.y, 6, 0, Math.PI * 2); contexte.stroke(); }
      envoyerVisee(t);
    }
    dessinerLoupe(angleVisible(t));
    temps.textContent = v.fin ? secondes(v.fin, window.VILLERS_MANETTE?.S.decalage, Date.now()) + ' s' : ''; raf = requestAnimationFrame(dessiner);
  }
  messageVue = (m) => { if (m.tour === v.tour && m.t === 'ferme') { ferme = true; if (consigne) consigne.textContent = 'Regarde la télé…'; } };
  const annuler = () => { if (mode === 'bras' && geste && !document.hidden) return; geste = null; zoneGeste?.classList.remove('tenu'); doigtPlan = null; if (!envoye) l.force = 0; if (boule) boule.style.bottom = ''; if (jauge) jauge.style.height = '0%'; };
  const cache = () => { if (document.hidden) annuler(); };
  addEventListener('blur', annuler); addEventListener('orientationchange', annuler); document.addEventListener('visibilitychange', cache);
  envoyer({ t: 'pret', tour: v.tour }); raf = requestAnimationFrame(dessiner);
  return () => { vivant = false; cancelAnimationFrame(raf); clearTimeout(recherche); minuterie?.(); if (surMouvement) removeEventListener('deviceorientation', surMouvement); messageVue = null; zone.classList.remove('petanque-zone'); removeEventListener('blur', annuler); removeEventListener('orientationchange', annuler); document.removeEventListener('visibilitychange', cache); };
}
function tribune(zone, v, envoyer, o) {
  let choisi = o.memo.pari ?? v.choisi, ferme = false, dernierCri = 0;
  const retour = el('p', { class: 'retour-pari', role: 'status' }, choisi == null ? 'Un pari pour ce lancer ?' : 'Pari noté !'), jetons = el('span', { class: 'jetons' }, pluriel(v.jetons || 0, 'jeton')), paris = el('div', { class: 'paris' });
  [true, false].forEach((oui) => paris.append(el('button', { 'data-pari': String(oui), 'aria-pressed': String(choisi === oui), disabled: choisi != null, onclick: () => { if (ferme || choisi != null) return; choisi = o.memo.pari = oui; envoyer({ t: 'pari', tour: v.tour, oui }); for (const b of paris.children) { b.disabled = true; b.setAttribute('aria-pressed', String(b.dataset.pari === String(oui))); } retour.textContent = 'Pari noté !'; } }, v.but ? (oui ? 'Bien placé !' : 'Raté !') : (oui ? 'Point pris !' : 'Raté !'))));
  const cris = el('div', { class: 'cris' }); CRIS.forEach((cri, i) => cris.append(el('button', { 'data-cri': i, onclick: () => { if (Date.now() - dernierCri < 1500) return; dernierCri = Date.now(); envoyer({ t: 'cri', tour: v.tour, cri: i }); o.vibrer(12); } }, el('span', { 'aria-hidden': 'true' }, ['👏', '💪', '🙌', '🥤'][i]), cri)));
  zone.append(el('div', { class: 'tribune' },
    el('div', { class: 'vedette' }, portrait({ char: v.char, nom: v.nom, couleur: v.couleurJoueur }), el('div', null, el('h1', null, 'À ' + v.nom + ' de jouer !'), el('p', null, v.score))),
    v.pose ? null : el('section', null, el('h2', null, v.but ? 'Ton pari sur le cochonnet' : 'Ton pari', jetons), paris, retour),
    el('section', { class: 'chauffe' }, el('h2', null, 'Donne de la voix'), cris)));
  messageVue = (m) => { if (m.tour !== v.tour) return; if (m.t === 'ferme') { ferme = true; for (const b of paris.children) b.disabled = true; if (choisi == null) retour.textContent = 'Les paris sont fermés'; } if (m.t === 'pari') { retour.textContent = m.texte; if (m.jetons != null) jetons.textContent = pluriel(m.jetons, 'jeton'); } };
  envoyer({ t: 'pret', tour: v.tour });
  return () => { messageVue = null; };
}
function mene(zone, v) {
  zone.append(el('div', { class: 'mene' }, el('h1', null, v.titre),
    v.gain ? el('p', { class: 'gain', style: { '--n': v.gain.encre } }, el('strong', null, '+' + v.gain.points), el('span', null, v.gain.nom)) : el('p', { class: 'gain' }, el('span', null, 'Mène nulle')),
    el('div', { class: 'totaux' }, (v.scores || []).map((e) => el('div', { style: { '--e': e.couleur } }, el('span', null, e.nom), el('strong', null, e.score)))),
    el('p', null, v.fin ? 'La partie est finie, bravo à tous !' : v.nulle ? v.texte.split(' — ')[0] + ' On remet ça dans l’autre sens !' : 'On repart dans l’autre sens !')));
}
