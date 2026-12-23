/* La Bagarre des Cabines — simulation à pas fixe (60 Hz), déterministe, sans DOM.
   creerPartie({ joueurs: [{ cle, style, equipe }], scene, mode, duree, vies, equipes, objets, graine }) → état E (JSON)
   avancer(E, entrees) : un tic. entrees[i] = { x, y, s, t, a, sh, ah, bh } : stick −1..1 (y vers le haut), s/t/a = nouveaux appuis
   sauter / taper / action pendant ce tic, sh/ah = bouton encore tenu. bh = « Bouclier » tenu (son appui
   compte aussi dans a) : il ouvre toujours le parasol, même avec un objet en main ou en courant. E.evts = ce qui vient de se passer (sons, effets).
   Même graine + mêmes entrées = même match (testé). Les coups d'un tic sont d'abord tous relevés, puis appliqués :
   l'ordre des joueurs ne donne aucun avantage. */
import { DT, TICS, PHYS as K, TOL, COUPS, GARDE, BAM, gouttes, ROULADE, ESQUIVE, HISSE, RETOUR, BOUEE, INVUL_RETOUR, STYLE, TREMPE_MAX, OBJETS, POIDS_OBJETS, compensation, points, alea } from "./regles.js";
import { SCENE } from "./scenes.js";

const NEUTRE = { x: 0, y: 0, s: 0, t: 0, a: 0, sh: false, ah: false };
const borne = (v, a, b) => (v < a ? a : v > b ? b : v), vers = (v, c, p) => (v < c ? Math.min(c, v + p) : Math.max(c, v - p));
const TIR = { arme: "ballon", av: 8, act: 2, ap: 13, x: 0.9, y: 1, l: 0, h: 0, tir: true };
const COUP = { ...COUPS, tir: TIR };
export const coupDe = (f) => (f.coup ? COUP[f.coup] : null);
export const horsJeu = (f) => f.etat === "mer" || f.etat === "mouette" || f.etat === "bouee";

export function creerPartie(o) {
  const S = SCENE[o.scene] || SCENE.digue, n = o.joueurs.length, vies = o.mode === "vies";
  const E = {
    tic: 0, graine: (o.graine || 1) | 0, scene: S.id, mode: vies ? "vies" : "temps", equipes: !!o.equipes, objets: o.objets !== false,
    phase: "compte", compte: o.compte == null ? 180 : o.compte, reste: Math.round((o.duree || 150) * TICS), marge: 0, evts: [], ids: 0, finT: 0, // chutes du même tic : même rang
    plats: S.plats(), V: S.V(), F: [], P: [], O: [], prochainObjet: 300
  };
  const larg = Math.min(8, 2.4 * (n - 1));
  E.F = o.joueurs.map((j, i) => {
    const st = STYLE[j.style] ? j.style : "rapide"; let x = n > 1 ? -larg + (2 * larg * i) / (n - 1) : 0;
    let sol = 0, dn = 1e9; E.plats.forEach((p, k) => { if (!p.dur) return; const d = Math.max(0, Math.abs(x - p.x) - p.l + 0.6); if (d < dn) { dn = d; sol = k; } });
    const p = E.plats[sol]; x = borne(x, p.x - p.l + 0.6, p.x + p.l - 0.6);
    return { cle: j.cle, style: st, eq: E.equipes ? j.equipe | 0 : -1, x, y: p.y, vx: 0, vy: 0, dir: x > 0 ? -1 : 1, etat: "libre", t: 0, sol, air: 0, sauts: STYLE[st].sauts, jet: true, esq: true, monte: false,
      coup: null, touches: [], suite: 0, marge: 0, garde: GARDE.max, gel: 0, lx: 0, ly: 0, etourdi: 0, invul: 0, trempe: 0, vies: vies ? o.vies || 3 : 0, chutes: 0, pousses: 0, bonus: 0, sorti: 0, objet: null, glace: 0, repos: 0, rouleRepos: 0,
      ts: 0, tt: 0, ta: 0, tx: 0, ty: 0, bas: 0, passe: 0, par: -1, parT: 0, lat: 0, choc: null, depuis: 999, phaseMarche: 0,
      stats: { haut: 0, frite: 0, ballon: 0, gardes: 0, mouette: 0, air: 0, course: 0, eau: 0, coups: 0, touches: 0 } };
  });
  return E;
}
export const regleLatence = (E, i, ms) => { if (E.F[i]) E.F[i].lat = compensation(ms); };

/* la bouée se pose toujours au-dessus d'un sol sec : sans rien toucher, on ne retombe pas à l'eau */
function auSec(E, x) {
  let m = x, dn = 1e9; for (const p of E.plats) { if (!p.dur || p.y < SCENE[E.scene].mer + 1.5) continue; const l = p.l - 1, d = Math.max(0, Math.abs(x - p.x) - l); if (d <= dn) { dn = d; m = borne(x, p.x - l, p.x + l); } } return m;
}
const etat = (f, e) => { f.etat = e; f.t = 0; };
const annonce = (E, f, C) => Math.max(3, Math.round(C.av * STYLE[f.style].av)) + (C.av >= 10 ? f.marge : 0);
export const phaseCoup = (E, f) => { const C = coupDe(f); if (!C || f.etat !== "attaque") return null; const av = annonce(E, f, C); return { C, av, p: f.t < av ? "av" : f.t < av + C.act ? "act" : "ap", k: f.t < av ? f.t / av : f.t < av + C.act ? (f.t - av) / C.act : (f.t - av - C.act) / C.ap }; };
const allie = (E, a, b) => a === b || (E.equipes && a >= 0 && b >= 0 && E.F[a].eq === E.F[b].eq);
const evt = (E, o) => E.evts.push(o);

/* ================= un tic ================= */
export function avancer(E, entrees) {
  E.evts = []; if (E.phase === "fini") return apres(E);
  E.tic++;
  const compte = E.phase === "compte", S = SCENE[E.scene];
  if (compte) { if (E.compte % 60 === 0 && E.compte > 0) evt(E, { t: "compte", n: E.compte / 60 }); if (--E.compte <= 0) { E.phase = "combat"; evt(E, { t: "partez" }); } }
  else {
    S.vivre(E, outils(E));
    if (E.objets) semer(E);
    if (E.phase !== "attente") finDuTemps(E);
  }
  E.F.forEach((f, i) => joueur(E, f, i, (!compte && entrees && entrees[i]) || NEUTRE));
  ecarter(E); coups(E); projectiles(E); objets(E);
  E.F.forEach((f, i) => noyade(E, f, i, S));
  victoire(E);
  return E;
}
/* coup de sifflet final : plus de coups ni de points, mais on finit de voler, de tomber ou de nager */
function apres(E) {
  E.finT++; E.P = []; E.plats.forEach((p) => { p.dx = p.dy = 0; });
  E.F.forEach((f, i) => { if (f.etat === "attaque" || f.etat === "garde") { f.coup = null; etat(f, "libre"); } f.ts = f.tt = f.ta = 0; joueur(E, f, i, NEUTRE); if (!horsJeu(f) && f.y < SCENE[E.scene].mer) { evt(E, { t: "splash", x: f.x }); f.vx = f.vy = 0; f.sol = -1; etat(f, "mer"); } });
  ecarter(E); return E;
}
const outils = (E) => ({ evt: (o) => evt(E, o), alea: () => alea(E), pousser: (f, vx, vy, eau, par) => souffler(E, f, vx, vy, eau, par), lancer: (p) => lancer(E, p) });

/* poussée par le décor : le parasol ouvert protège */
function souffler(E, f, vx, vy, eau, par = -1) {
  if (f.invul > 0 || horsJeu(f)) return;
  if (f.etat === "garde") { f.garde -= 18; f.vx += vx * 0.12; f.stats.gardes++; evt(E, { t: "garde", x: f.x, y: f.y + 1 }); return; }
  mouiller(f, eau); f.objet = f.objet || null; f.vx = vx; f.vy = vy; f.sol = -1; f.air = 99; f.coup = null; etat(f, "etourdi"); f.etourdi = 16; f.jet = true;
  if (par >= 0) { f.par = par; f.parT = 300; }
  evt(E, { t: "souffle", x: f.x, y: f.y + 0.8, i: E.F.indexOf(f) });
}
const mouiller = (f, eau) => { f.trempe = borne(f.trempe + eau, 0, TREMPE_MAX); };

/* ================= joueur ================= */
function joueur(E, f, i, e) {
  const st = STYLE[f.style];
  // appuis mémorisés, avec la direction du stick au moment de l'appui
  const tampon = TOL.tampon + (f.lat >> 1), fige = f.gel > 0; // pendant l'arrêt sur impact, la mémoire des appuis se fige aussi
  if (e.s) f.ts = tampon; else if (f.ts > 0 && !fige) f.ts--;
  if (e.t) { f.tt = tampon; f.tx = e.x; f.ty = e.y; } else if (f.tt > 0 && !fige) f.tt--;
  if (e.a) { f.ta = tampon; f.ax = e.x; f.ay = e.y; f.abri = !!e.bh; } else if (f.ta > 0 && !fige) f.ta--;
  if (f.parT > 0 && --f.parT === 0) f.par = -1;
  if (f.invul > 0) f.invul--; if (f.glace > 0) f.glace--; if (f.repos > 0) f.repos--; if (f.rouleRepos > 0) f.rouleRepos--; if (f.passe > 0) f.passe--;
  if (f.depuis < 999) f.depuis++;

  if (f.etat === "mer") { if (++f.t >= RETOUR) { etat(f, "bouee"); f.x = auSec(E, [0, -3.2, 3.2, -6, 6, -1.6, 1.6, 4.6][i % 8]); f.y = SCENE[E.scene].mer; f.dir = f.x > 0 ? -1 : 1; } return; }
  if (f.etat === "bouee") {
    f.t++; const m = SCENE[E.scene].mer, k = Math.min(1, f.t / 48); f.y = m + (7.4 - m) * k * (2 - k); f.x = borne(f.x + e.x * 0.05, -9, 9);
    if (f.t > 48 && (e.s || e.t || e.a || Math.abs(e.x) > 0.5 || e.y < -0.5 || f.t > BOUEE)) { etat(f, "libre"); f.sol = -1; f.air = 99; f.vx = e.x * 4; f.vy = e.s ? 9 : 0; f.ts = f.tt = f.ta = 0; f.sauts = st.sauts; f.jet = f.esq = true; f.invul = INVUL_RETOUR; }
    return;
  }
  if (f.etat === "mouette") { // éliminé : on joue encore, en lâchant de l'eau
    f.t++; f.vx = vers(f.vx, e.x * 9, 0.9); f.x = borne(f.x + f.vx * DT, -14, 14); f.y = 9.2 + Math.sin(E.tic * 0.05 + i) * 0.3; if (Math.abs(e.x) > 0.2) f.dir = Math.sign(e.x);
    if (f.tt > 0 && f.repos <= 0 && f.t > 40) { f.tt = 0; f.repos = 95; lancer(E, { type: "goutte", par: i, x: f.x, y: f.y - 0.5, vx: f.vx * 0.5, vy: -2, r: 0.38, g: 18, reb: 0, vie: 200, eau: 6, base: 5, gain: 0.03, ang: 70 }); evt(E, { t: "goutte", x: f.x, y: f.y }); }
    return;
  }
  // arrêt sur impact : tout se fige ; une garde qui arrive un peu tard (latence) annule le coup
  if (f.gel > 0) {
    f.gel--; const c = f.choc;
    if (c && e.a && f.depuis <= TOL.gardeTardive + f.lat && c.sol >= 0) {
      f.trempe = c.trempe; f.choc = null; f.sol = c.sol; f.y = E.plats[c.sol].y; f.vx = c.sens * 3; f.vy = 0; f.lx = f.ly = 0; f.ta = 0; etat(f, "garde"); f.garde -= c.eau * GARDE.parEau / st.garde; f.stats.gardes++; evt(E, { t: "garde", x: f.x, y: f.y + 1, tard: true });
    }
    if (f.gel === 0 && f.choc) { f.vx = f.lx; f.vy = f.ly; if (f.ly > 0.5) { f.sol = -1; f.air = 99; } f.choc = null; }
    return;
  }
  f.t++;
  const auSol = f.sol >= 0, vit = K.course * st.course * (f.glace > 0 ? 1.28 : 1);
  if (auSol) { f.air = 0; f.sauts = st.sauts; f.jet = f.esq = true; f.monte = false; } else { f.air++; f.stats.air++; }
  if (f.etat !== "garde" && f.garde < GARDE.max) f.garde = Math.min(GARDE.max, f.garde + GARDE.recharge);

  if (f.etat === "etourdi") {
    f.etourdi--; f.vx += e.x * 5 * DT; f.vy += Math.max(-0.4, e.y) * 3 * DT; // un peu d'influence sur sa trajectoire
    if (f.etourdi <= 0) { etat(f, "libre"); }
  } else if (f.etat === "raide" || f.etat === "casse" || f.etat === "glisse") { if (f.t >= f.etourdi) etat(f, "libre"); }
  else if (f.etat === "hisse") {
    const p = E.plats[f.prise], k = f.t / HISSE, x0 = p.x + f.cotePrise * (p.l + K.l), x1 = p.x + f.cotePrise * (p.l - 0.5);
    f.y = p.y + (1 - Math.min(1, k * 1.5)) * f.creux; f.x = x0 + (x1 - x0) * Math.max(0, k * 2 - 1); f.vx = f.vy = 0;
    if (f.t >= HISSE) { etat(f, "libre"); f.sol = f.prise; f.y = p.y; f.x = x1; } return;
  } else if (f.etat === "garde") {
    f.garde -= GARDE.use / st.garde;
    if (f.garde <= 0) { f.garde = 40; etat(f, "casse"); f.etourdi = GARDE.casse; evt(E, { t: "casse", x: f.x, y: f.y + 1.4, i }); }
    else if (f.ts > 0) { f.ts = 0; sauter(E, f, st, true); }
    else if (Math.abs(e.x) > 0.75 && f.t > 6 && f.rouleRepos <= 0 && !(e.bh && f.lance)) rouler(E, f, Math.sign(e.x));
    else if ((!e.ah && !e.bh && f.t > 7) || !auSol) etat(f, "libre");
    if (Math.abs(e.x) < 0.4) f.lance = false; // bouclier pris en courant : on s'arrête ; la roulade attend un nouveau coup de stick
  } else if (f.etat === "roule") {
    const k = f.t / ROULADE.duree; f.vx = f.rd * ROULADE.v * (k < 0.7 ? 1 : (1 - k) / 0.3 + 0.1) * Math.sqrt(st.course);
    if (f.t >= ROULADE.duree || !auSol) { etat(f, "libre"); f.rouleRepos = ROULADE.repos; f.vx *= 0.5; }
  } else if (f.etat === "esquive") {
    const k = 1 - f.t / ESQUIVE.duree; f.vx = f.rd * ESQUIVE.v * k; f.vy = f.rm * ESQUIVE.v * k;
    if (auSol) { etat(f, "raide"); f.etourdi = 4; } else if (f.t >= ESQUIVE.duree) { etat(f, "libre"); f.vy = Math.min(f.vy, 0); }
  } else if (f.etat === "attaque") attaque(E, f, i, e, st);
  if (f.etat === "libre") libre(E, f, i, e, st);

  /* déplacement */
  const frein = f.etat === "libre" ? null : f.etat === "attaque" ? (auSol ? 34 : 0) : f.etat === "roule" || f.etat === "esquive" ? 0 : f.etat === "glisse" ? 6 : f.etat === "etourdi" ? (auSol ? 26 : 0) : 45;
  if (f.etat === "libre" || (f.etat === "attaque" && !auSol)) {
    const cible = Math.abs(e.x) > 0.18 ? e.x * vit : 0, a = f.sol >= 0 ? (cible ? K.accSol : K.freinSol) : (cible ? K.accAir * (st.air || 1) : K.freinAir) * (f.etat === "attaque" ? 0.6 : 1);
    if (f.sol >= 0 || Math.abs(f.vx) <= vit || Math.sign(cible) !== Math.sign(f.vx)) f.vx = vers(f.vx, cible, a * DT); else f.vx = vers(f.vx, cible, K.freinAir * DT);
    if (f.sol >= 0 && Math.abs(f.vx) > 0.5) { f.stats.course += Math.abs(f.vx) * DT; f.phaseMarche += Math.abs(f.vx) * DT * 2.1; }
  } else if (frein) f.vx = vers(f.vx, 0, frein * DT);
  if (f.sol < 0 && f.etat !== "esquive") {
    const vol = f.etat === "etourdi"; f.vy -= K.g * (vol ? K.gVol : 1) * DT; if (vol) { f.vx *= K.traineeVol; if (f.vy > 0) f.vy *= 0.992; }
    if (f.monte && f.vy > 0 && !e.sh && f.t > 0 && f.air > 3) { f.vy *= K.sautCourt; f.monte = false; }
    const max = e.y < -0.6 && f.vy < 2 && !vol ? K.chuteRapide : K.chute; if (f.vy < -max) f.vy = vol ? Math.max(f.vy, -26) : vers(f.vy, -max, 90 * DT);
    if (e.y < -0.6 && f.vy < 1 && !vol && f.etat === "libre") f.vy = Math.max(f.vy - 45 * DT, -K.chuteRapide);
  }
  deplacer(E, f, i, e);
}

function sauter(E, f, st, sol) {
  const b = f.glace > 0 ? 1.08 : 1; f.vy = (sol ? K.saut : K.sautAir) * st.saut * b; f.sol = -1; f.air = 99; f.monte = true; f.coup = null; etat(f, "libre"); f.passe = 0;
  evt(E, { t: sol ? "saut" : "saut2", x: f.x, y: f.y, i: E.F.indexOf(f) });
}
function rouler(E, f, d) { etat(f, "roule"); f.rd = d; f.dir = d; f.invul = Math.max(f.invul, ROULADE.invul); evt(E, { t: "roule", x: f.x, y: f.y }); }

function libre(E, f, i, e, st) {
  const auSol = f.sol >= 0;
  if (Math.abs(e.x) > 0.25 && auSol) f.dir = Math.sign(e.x); else if (Math.abs(e.x) > 0.5 && f.air < 12) f.dir = Math.sign(e.x);
  // descendre d'une planche : bas + sauter, ou bas tenu
  f.bas = auSol && e.y < -0.7 ? f.bas + 1 : 0;
  if (auSol && !E.plats[f.sol].dur && ((f.ts > 0 && e.y < -0.5) || f.bas > 13)) { f.ts = 0; f.bas = 0; f.passe = 12; f.sol = -1; f.air = 99; f.vy = -3; return; }
  if (f.ts > 0) {
    if (auSol || f.air <= TOL.bord + f.lat) { f.ts = 0; sauter(E, f, st, true); }
    else if (f.sauts > 0) { f.ts = 0; f.sauts--; if (Math.abs(e.x) > 0.3) f.vx = e.x * K.course * st.course * 0.9; sauter(E, f, st, false); }
  }
  if (f.ta > 0) action(E, f, i, e);
  if (f.etat === "libre" && f.tt > 0) { f.tt = 0; frapper(E, f, i, f.tx, f.ty, st); }
  if (f.etat === "libre" && e.bh && f.sol >= 0 && f.garde > 12) garder(E, f, e.x); // tenu : il se rouvre dès que possible
  if (f.etat === "libre" && e.ah && f.sol >= 0 && f.ta <= 0 && f.tenait && f.rouleRepos <= 0) { /* bouton resté tenu pendant l'atterrissage */ etat(f, "garde"); }
  f.tenait = false;
}

function garder(E, f, x) { f.ta = 0; etat(f, "garde"); f.lance = Math.abs(x) >= 0.4; f.vx *= 0.4; evt(E, { t: "parasol", x: f.x, y: f.y + 1 }); }

function action(E, f, i, e) {
  const x = f.ax || 0, y = f.ay || 0; if (f.abri && f.sol >= 0) return garder(E, f, x);
  if (f.objet && !f.abri) { // lancer
    const o = f.objet; f.objet = null; f.ta = 0; const haut = y > 0.5, bas = y < -0.5, d = Math.abs(x) > 0.25 ? Math.sign(x) : f.dir; f.dir = d;
    const vx = haut ? d * 3 : bas ? d * 5 : d * 14.5, vy = haut ? 17 : bas ? -10 : 4.5, b = { par: i, x: f.x + d * 0.7, y: f.y + 1.3, vx: vx + f.vx * 0.3, vy };
    if (o === "pasteque") lancer(E, { ...b, type: o, r: 0.42, g: 24, reb: 1, vie: 200, eau: 15, base: 9, gain: 0.085, ang: 42 });
    if (o === "bombe") lancer(E, { ...b, type: o, r: 0.3, g: 26, reb: 0, vie: 200, eau: 14, base: 8, gain: 0.07, ang: 65, souffle: 2 });
    if (o === "crabe") lancer(E, { ...b, type: o, r: 0.35, g: 30, reb: 0, vie: 420, eau: 7, base: 7, gain: 0.03, ang: 78, marche: d * 2.4 });
    etat(f, "raide"); f.etourdi = 9; evt(E, { t: "lance", quoi: o, x: f.x, y: f.y + 1.2, i }); return;
  }
  let pris = null, dn = 1.5; for (const o of E.O) { const d = Math.hypot(o.x - f.x, o.y - f.y - 0.5); if (!OBJETS[o.type].auto && d < dn) { dn = d; pris = o; } }
  if (pris && !f.abri) { f.ta = 0; f.objet = pris.type; E.O.splice(E.O.indexOf(pris), 1); evt(E, { t: "ramasse", quoi: pris.type, x: f.x, y: f.y + 1, i }); return; }
  if (f.sol >= 0) {
    f.ta = 0; if (Math.abs(x) > 0.5 && f.rouleRepos <= 0) rouler(E, f, Math.sign(x)); else garder(E, f, 0);
  } else if (f.esq) {
    f.ta = 0; f.esq = false; const n = Math.hypot(x, y); etat(f, "esquive"); f.rd = n > 0.3 ? x / n : 0; f.rm = n > 0.3 ? y / n : 0; f.invul = Math.max(f.invul, ESQUIVE.invul); evt(E, { t: "roule", x: f.x, y: f.y + 0.8 });
  }
}

function frapper(E, f, i, x, y, st) {
  let n = Math.abs(y) > 0.45 && Math.abs(y) >= Math.abs(x) * 0.9 ? (y > 0 ? "haut" : "bas") : Math.abs(x) > 0.35 ? "cote" : "neutre";
  if (n === "cote") f.dir = Math.sign(x);
  if (n === "neutre") { // aide : on se tourne vers l'adversaire collé dans le dos
    let av = false, ar = false; E.F.forEach((g, k) => { if (allie(E, i, k) || horsJeu(g) || Math.abs(g.y - f.y) > 1.6) return; const d = (g.x - f.x) * f.dir; if (d >= 0 && d < 2) av = true; if (d < 0 && d > -1.7) ar = true; }); if (ar && !av) f.dir = -f.dir;
    if (st.lance && f.repos <= 0 && !av) n = "tir"; // de près, le lanceur garde sa frite
  }
  if (f.sol < 0 && n !== "tir") n = "air" + n[0].toUpperCase() + n.slice(1);
  f.coup = n; f.touches = []; f.marge = E.marge; etat(f, "attaque"); // annonce fixée au départ du coup : la latence mesurée ensuite ne la change pas
  f.stats.coups++;
  if (n !== "neutre") f.suite = 0;
  evt(E, { t: "elan", coup: n, x: f.x, y: f.y + 1, i, gros: COUP[n].av >= 10 });
}

function attaque(E, f, i, e, st) {
  const C = coupDe(f), av = annonce(E, f, C), auSol = f.sol >= 0;
  if (f.t === av) {
    if (C.elan && auSol) f.vx = f.dir * C.elan * st.course;
    if (C.jet && f.jet) { f.jet = false; f.vy = C.jet * Math.sqrt(st.saut); f.monte = false; f.vx = f.vx * 0.5 + e.x * 4.5; evt(E, { t: "jet", x: f.x, y: f.y, i }); }
    if (C.tir) { f.repos = 40; lancer(E, { type: "ballon", par: i, x: f.x + f.dir * 0.8, y: f.y + 1.05, vx: f.dir * 13.5 + f.vx * 0.3, vy: 3.2, r: 0.34, g: 17, reb: 1, vie: 100, eau: 6 * st.eau, base: 6, gain: 0.085, ang: 40 }); evt(E, { t: "tir", x: f.x, y: f.y + 1, i }); }
    if (st.savon && f.coup === "bas" && f.repos <= 0) { f.repos = 200; const mes = E.P.filter((p) => p.type === "savon" && p.par === i); if (mes.length >= 2) E.P.splice(E.P.indexOf(mes[0]), 1); lancer(E, { type: "savon", par: i, x: f.x + f.dir * 0.9, y: f.y + 0.1, vx: 0, vy: 0, r: 0.4, g: 30, reb: 0, vie: 1300, eau: 8, base: 0, gain: 0, ang: 0 }); }
    evt(E, { t: "coup", coup: f.coup, arme: C.arme, x: f.x, y: f.y + 1, i, dir: f.dir });
  }
  if (f.coup === "neutre" && f.t > av + C.act && f.tt > 0 && Math.abs(f.tx) <= 0.35 && Math.abs(f.ty) <= 0.45 && f.suite + 1 < st.suite) { f.tt = 0; f.suite++; f.touches = []; f.t = 0; f.vx = f.dir * 3; evt(E, { t: "elan", coup: "neutre", x: f.x, y: f.y + 1, i }); return; }
  if (f.t >= av + C.act + C.ap) { f.coup = null; f.suite = 0; etat(f, "libre"); }
}

/* ================= collisions avec le décor ================= */
function deplacer(E, f, i, e) {
  const L = E.plats, x0 = f.x, y0 = f.y;
  if (f.sol >= 0) {
    const p = L[f.sol]; f.x += f.vx * DT + p.dx; f.y = p.y; f.vy = 0;
    if (Math.abs(f.x - p.x) > p.l + 0.12) { if ((f.etat === "garde" || f.etat === "raide") && Math.abs(f.vx) < 3) f.x = p.x + Math.sign(f.x - p.x) * (p.l + 0.1); else { f.sol = -1; f.air = 0; f.monte = false; f.vy = 0; if (f.etat === "roule") { etat(f, "libre"); f.vx *= 0.5; } } }
  } else { f.x += f.vx * DT; f.y += f.vy * DT; }
  for (let k = 0; k < L.length; k++) {
    const p = L[k]; if (k === f.sol) continue; const dessus = p.y, avant = p.y - p.dy, dx = f.x - p.x;
    if (f.sol < 0 && f.vy <= Math.max(0, p.dy / DT) + 1e-6 && y0 >= avant - 0.03 && f.y <= dessus && Math.abs(dx) <= p.l + 0.2 && (p.dur || f.passe <= 0)) {
      if (f.etat === "etourdi" && f.vy < -13) { f.y = dessus; f.vy *= -0.45; f.vx *= 0.8; evt(E, { t: "rebond", x: f.x, y: f.y }); continue; }
      const v = -f.vy; f.sol = k; f.y = dessus; f.vy = 0; if (f.etat === "attaque") { f.coup = null; etat(f, "raide"); f.etourdi = 5; } else if (f.etat === "libre") f.tenait = e.ah;
      evt(E, { t: "sol", x: f.x, y: f.y, v }); continue;
    }
    if (!p.dur) continue;
    const bas = p.y - p.e;
    if (Math.abs(dx) < p.l + K.l && f.y < dessus - 0.05 && f.y + K.h > bas) {
      if (y0 + K.h <= bas - p.dy + 0.05 && Math.abs(dx) < p.l) { f.y = bas - K.h; f.vy = Math.min(f.vy, 0); continue; }
      const c = Math.abs(x0 - p.x) < 0.01 ? Math.sign(dx) || 1 : Math.sign(x0 - p.x); f.x = p.x + c * (p.l + K.l); if (f.sol >= 0 && Math.abs(f.x - L[f.sol].x) > L[f.sol].l + 0.12) f.sol = -1;
      if (f.etat === "etourdi" && Math.abs(f.vx) > 9) { f.vx *= -0.5; evt(E, { t: "rebond", x: f.x, y: f.y + 0.8 }); } else if (Math.sign(f.vx) === -c) f.vx = 0;
      // rétablissement automatique sur le bord : il suffit de pousser vers la plateforme
      const creux = f.y - dessus; if (f.sol < 0 && f.vy < 5 && creux > -1.5 && creux < -0.05 && f.etat !== "etourdi" && f.etat !== "attaque" && e.x * c < -0.25) { etat(f, "hisse"); f.prise = k; f.cotePrise = c; f.creux = creux; f.dir = -c; f.invul = Math.max(f.invul, 10); f.sauts = STYLE[f.style].sauts; evt(E, { t: "hisse", x: f.x, y: f.y + 1 }); return; }
    }
  }
}
/* les joueurs au sol ne s'empilent pas : ils se poussent doucement */
function ecarter(E) {
  const F = E.F; for (let a = 0; a < F.length; a++) for (let b = a + 1; b < F.length; b++) { const f = F[a], g = F[b]; if (f.sol < 0 || f.sol !== g.sol || f.etat === "roule" || g.etat === "roule" || f.gel || g.gel) continue; const d = g.x - f.x; if (Math.abs(d) < 0.7) { const p = (0.7 - Math.abs(d)) * 0.09 * (d < 0 || (d === 0 && a % 2) ? -1 : 1); f.x -= p; g.x += p; } }
}

/* ================= coups ================= */
function coups(E) {
  const L = [], S = SCENE[E.scene];
  E.F.forEach((f, i) => {
    const q = phaseCoup(E, f); if (!q || q.p !== "act" || q.C.tir || f.gel > 0) return;
    const C = q.C, bx = f.x + C.x * f.dir, by = f.y + C.y;
    E.F.forEach((g, k) => { if (allie(E, i, k) || f.touches.includes(k) || horsJeu(g) || Math.abs(g.x - bx) > C.l + K.l || g.y > by + C.h || g.y + K.h < by - C.h) return; f.touches.push(k); L.push([i, k, C, f.coup, f.suite, f.dir, f.sol < 0]); });
    for (const p of E.P) { if (p.par === i || p.fini || Math.abs(p.x - bx) > C.l + p.r || Math.abs(p.y - by) > C.h + p.r) continue; if (p.type === "savon") { p.fini = true; evt(E, { t: "plouf", x: p.x, y: p.y }); continue; } renvoyer(E, p, i, f.dir); }
    if (S.cloche && E.V.repos <= 0 && Math.abs(S.cloche.x - bx) < C.l + S.cloche.r && Math.abs(S.cloche.y - by) < C.h + S.cloche.r) S.sonner(E, outils(E), i);
  });
  for (const [a, v, C, nom, suite, dir, vole] of L) {
    const f = E.F[a], g = E.F[v], st = STYLE[f.style], fin = nom === "neutre" && suite === st.suite - 1 && st.suite > 1, air = vole ? st.air || 1 : 1;
    const sens = C.deux ? Math.sign(g.x - f.x) || dir : dir;
    toucher(E, v, { par: a, eau: C.eau * st.eau * air, base: C.base + (fin ? 3.5 : 0), gain: C.gain + (fin ? 0.045 : 0), force: st.force * air, ang: C.ang, sens, arme: C.arme, coup: nom, direct: true });
  }
}
function renvoyer(E, p, i, d) { p.par = i; p.touches = []; p.age = 0; p.vx = d * Math.max(Math.abs(p.vx) * 1.1, 11); p.vy = Math.max(p.vy, 5); if (p.marche) p.marche = d * Math.abs(p.marche); p.vie = Math.max(p.vie, 90); evt(E, { t: "renvoi", x: p.x, y: p.y, i }); }

/* arrêt sur impact de celui qui tape ; s'il vient lui-même d'être touché dans le même tic (échange), il garde son envol */
function figer(f, n) { if (f.choc) f.gel = Math.max(f.gel, n); else f.gel = n; }

/* c = { par, eau, base, gain, force, ang, sens, arme, coup, direct } → "touche" | "garde" | "rien" */
export function toucher(E, v, c) {
  const g = E.F[v], f = c.par >= 0 ? E.F[c.par] : null, st = STYLE[g.style];
  if (horsJeu(g)) return "rien"; if (g.invul > 0) { if (c.direct) evt(E, { t: "esquive", x: g.x, y: g.y + 1.4, i: v }); return "rien"; }
  const x = g.x, y = g.y + 0.9;
  if (g.etat === "garde") {
    const parfaite = g.t <= GARDE.parfaite + (g.lat >> 1); g.garde -= parfaite ? 0 : c.eau * GARDE.parEau / st.garde; g.vx = c.sens * (parfaite ? 1 : 4.5); g.stats.gardes++;
    if (c.direct) { g.gel = 3; g.choc = null; figer(f, parfaite ? 10 : 4); }
    evt(E, { t: "garde", x, y, parfaite, i: v });
    if (parfaite && c.direct && f.etat === "attaque") { f.coup = null; etat(f, "raide"); f.etourdi = 24; if (st.riposte) toucher(E, c.par, { par: v, eau: 7, base: 8, gain: 0.06, force: 1, ang: 50, sens: -c.sens, arme: "parasol", coup: "riposte" }); }
    return "garde";
  }
  const avant = g.trempe; mouiller(g, c.eau); let el = (c.base + c.gain * g.trempe) * (c.force || 1) / st.poids;
  if (f) { f.stats.touches++; f.stats.eau += g.trempe - avant; if (c.arme === "seau") f.stats.haut++; else if (c.arme === "frite") f.stats.frite++; else if (c.arme === "ballon") f.stats.ballon++; if (f.etat === "mouette") f.stats.mouette++; g.par = c.par; g.parT = 360; }
  const bam = gouttes(avant) >= BAM.gouttes && el >= BAM.elan && c.arme !== "goutte"; if (bam) el = Math.max(BAM.min, el * BAM.fois);
  const gel = bam ? BAM.gel : Math.min(12, Math.round(3 + c.eau * 0.28 + el * 0.13));
  // costaud : ses gros coups ne sont pas interrompus par une petite tape
  if (st.tetu && g.etat === "attaque" && coupDe(g).gros && g.t > 3 && el < 15) { g.gel = 3; g.choc = null; if (c.direct) figer(f, 4); evt(E, { t: "touche", x, y, v, a: c.par, force: el * 0.4, coup: c.coup, arme: c.arme, tetu: true }); return "touche"; }
  let ang = c.ang; if (ang < 0 && g.sol >= 0) ang = 62; const r = ang * Math.PI / 180;
  g.choc = { trempe: avant, sol: g.sol >= 0 && (g.etat === "libre" || g.etat === "raide") ? g.sol : -1, eau: c.eau, sens: c.sens };
  if (el > 15 && g.objet) { E.O.push({ id: ++E.ids, type: g.objet, x: g.x, y: g.y + 1, vy: 6, sol: -1, t: 60 }); g.objet = null; }
  g.lx = Math.cos(r) * el * c.sens; g.ly = Math.sin(r) * el; g.coup = null; etat(g, "etourdi"); g.etourdi = Math.min(bam ? 56 : 80, Math.round(5 + el * 1.05)); g.gel = gel; g.depuis = 0; g.jet = true; g.dir = -c.sens || 1; g.monte = false;
  if (c.direct) figer(f, gel);
  evt(E, { t: "touche", x, y, v, a: c.par, force: el, coup: c.coup, arme: c.arme, sens: c.sens, bam });
  if (bam) g.invul = BAM.gel + 45; // un seul BAM à la fois : rien ne le rattrape en vol
  if (bam) evt(E, { t: "bam", x, y, v, a: c.par, sens: c.sens });
  return "touche";
}

/* ================= projectiles ================= */
function lancer(E, p) { const q = { id: ++E.ids, age: 0, sol: -1, touches: [], fini: false, ...p }; E.P.push(q); return q; }
function projectiles(E) {
  const mer = SCENE[E.scene].mer;
  for (const p of E.P) {
    if (p.fini) continue; p.age++; if (--p.vie <= 0) { p.fini = true; evt(E, { t: "plouf", x: p.x, y: p.y }); continue; }
    const y0 = p.y; let touche = false;
    if (p.sol >= 0) { // savon posé, crabe qui marche
      const q = E.plats[p.sol]; p.x += q.dx + (p.marche || 0) * DT; p.y = q.y + p.r * (p.type === "savon" ? 0.35 : 1);
      if (Math.abs(p.x - q.x) > q.l - 0.2) { if (p.marche) p.marche = Math.sign(q.x - p.x) * Math.abs(p.marche); else if (Math.abs(p.x - q.x) > q.l + 0.1) p.sol = -1; }
    } else {
      p.vy -= p.g * DT; p.x += p.vx * DT; p.y += p.vy * DT;
      for (let k = 0; k < E.plats.length; k++) {
        const q = E.plats[k], dx = p.x - q.x;
        if (p.vy <= 0 && y0 - p.r >= q.y - q.dy - 0.05 && p.y - p.r <= q.y && Math.abs(dx) <= q.l) {
          if (p.type === "savon" || p.type === "crabe") { p.sol = k; p.vx = p.vy = 0; } else if (p.type === "ammonite") { p.y = q.y + p.r; p.vy = p.vy < -7 ? -p.vy * 0.32 : 0; if (-p.vy > 7) evt(E, { t: "roule2", x: p.x, y: q.y }); }
          else if (p.reb > 0) { p.reb--; p.y = q.y + p.r; p.vy = Math.max(5, -p.vy * 0.7); evt(E, { t: "rebond2", x: p.x, y: q.y }); } else touche = true;
        } else if (q.dur && Math.abs(dx) < q.l + p.r && p.y < q.y - 0.05 && p.y > q.y - q.e) { if (p.type === "ammonite") { p.x = q.x + Math.sign(dx) * (q.l + p.r); } else if (p.reb > 0) { p.reb--; p.vx = Math.sign(dx) * Math.abs(p.vx); } else if (p.type === "crabe") p.vx = Math.sign(dx); else touche = true; }
      }
    }
    if (p.y < mer) { p.fini = true; evt(E, { t: "splash", x: p.x, petit: true }); continue; }
    if (p.type === "crabe" && p.age % 45 === 0) p.touches = [];
    for (let i = 0; i < E.F.length && !p.fini; i++) {
      const f = E.F[i]; if (horsJeu(f) || p.touches.includes(i) || f.gel > 0) continue;
      if (p.type === "crabe" ? p.age < 25 && p.par === i : allie(E, p.par, i)) continue;
      if (Math.abs(f.x - p.x) > K.l + p.r || p.y + p.r < f.y || p.y - p.r > f.y + K.h) continue;
      if (p.type === "savon") { if (f.sol < 0 || f.etat !== "libre" || p.age < 20 || Math.abs(f.vx) < 1.5 || f.invul > 0) continue; p.fini = true; mouiller(f, p.eau); etat(f, "glisse"); f.etourdi = 38; f.vx = Math.sign(f.vx) * 9.5; if (p.par >= 0) { f.par = p.par; f.parT = 200; } evt(E, { t: "glisse", x: f.x, y: f.y, i }); continue; }
      p.touches.push(i); if (p.souffle) { touche = true; break; }
      const r = toucher(E, i, { par: p.par, eau: p.eau, base: p.base, gain: p.gain, force: 1, ang: p.ang, sens: Math.sign(p.sol >= 0 ? f.x - p.x : p.vx) || 1, arme: p.type, coup: p.type });
      if (r === "garde") { if (p.type === "ammonite" || p.type === "crabe") continue; renvoyer(E, p, i, -Math.sign(p.vx) || 1); if (!STYLE[f.style].riposte) p.vx *= 0.5; }
      else if (r === "touche" && p.type !== "ammonite" && p.type !== "crabe") { p.fini = true; evt(E, { t: "plouf", x: p.x, y: p.y }); }
    }
    if (touche && !p.fini) {
      p.fini = true; evt(E, { t: p.souffle ? "bombe" : "plouf", x: p.x, y: p.y });
      if (p.souffle) E.F.forEach((f, i) => { if (allie(E, p.par, i) || horsJeu(f)) return; const d = Math.hypot(f.x - p.x, f.y + 0.8 - p.y); if (d < p.souffle + 0.5) toucher(E, i, { par: p.par, eau: p.eau, base: p.base, gain: p.gain, force: 1, ang: p.ang, sens: Math.sign(f.x - p.x) || 1, arme: "bombe", coup: "bombe" }); });
    }
  }
  E.P = E.P.filter((p) => !p.fini);
}

/* ================= objets de plage : ils descendent sous un petit parachute ================= */
function semer(E) {
  if (--E.prochainObjet > 0) return; E.prochainObjet = Math.round((E.F.length > 4 ? 330 : 480) * (0.8 + alea(E) * 0.4)); if (E.O.length >= 3) return;
  const tot = POIDS_OBJETS.reduce((s, o) => s + o[1], 0); let r = alea(E) * tot, type = "bombe"; for (const [n, p] of POIDS_OBJETS) { r -= p; if (r <= 0) { type = n; break; } }
  const p = E.plats[Math.floor(alea(E) * E.plats.length)]; E.O.push({ id: ++E.ids, type, x: p.x + (alea(E) * 2 - 1) * (p.l - 0.6), y: 11, vy: -3, sol: -1, t: 0 }); evt(E, { t: "objet", quoi: type });
}
function objets(E) {
  const mer = SCENE[E.scene].mer;
  for (const o of E.O) {
    o.t++;
    if (o.sol >= 0) { const q = E.plats[o.sol]; o.x += q.dx; o.y = q.y; } else { const y0 = o.y; o.vy = Math.max(-3, o.vy - 20 * DT); o.y += o.vy * DT; E.plats.forEach((q, k) => { if (o.vy <= 0 && y0 >= q.y - q.dy - 0.03 && o.y <= q.y && Math.abs(o.x - q.x) <= q.l) { o.sol = k; o.y = q.y; } }); }
    if (o.t > 900 || o.y < mer) { o.fini = true; continue; }
    if (OBJETS[o.type].auto) for (let i = 0; i < E.F.length; i++) { const f = E.F[i]; if (horsJeu(f) || f.gel > 0 || Math.abs(f.x - o.x) > 0.8 || o.y > f.y + K.h || o.y + 0.7 < f.y) continue; o.fini = true; if (o.type === "serviette") f.trempe = Math.max(0, f.trempe - 45); else f.glace = 420; evt(E, { t: "bonus", quoi: o.type, x: f.x, y: f.y + 1.2, i }); break; }
  }
  E.O = E.O.filter((o) => !o.fini);
}

/* ================= à l'eau, fin du match ================= */
function noyade(E, f, i, S) {
  if (horsJeu(f)) return; const large = Math.abs(f.x) > S.bord || f.y > S.haut + 4;
  if (f.y > S.mer && !large) return;
  const p = f.parT > 0 && !allie(E, f.par, i) ? f.par : -1, prol = E.phase === "prolongation";
  evt(E, { t: "ploufGeant", x: borne(f.x, -S.bord, S.bord), y: large ? borne(f.y, S.mer, S.haut) : S.mer, i, par: p, large });
  if (!prol) { f.chutes++; if (p >= 0) E.F[p].pousses++; }
  f.vx = f.vy = f.lx = f.ly = 0; f.sol = -1; f.air = 99; f.trempe = 0; f.garde = GARDE.max; f.objet = null; f.glace = 0; f.coup = null; f.par = -1; f.parT = 0; f.gel = 0; f.choc = null; f.ts = f.tt = f.ta = 0; f.x = borne(f.x, -14, 14); etat(f, "mer");
  if (prol) { f.bonus = E.tic; etat(f, "mouette"); f.elimine = true; }
  else if (E.mode === "vies" && --f.vies <= 0) { f.vies = 0; f.sorti = E.tic; etat(f, "mouette"); evt(E, { t: "elimine", i }); }
}
const AU_BOUT = 1e6; // plus que n'importe quel numéro de tic
const finir = (E) => { E.phase = "fini"; E.finT = 0; evt(E, { t: "fin" }); };

function finDuTemps(E) {
  if (E.phase === "fini") return; E.reste--;
  if (E.reste > 0) { if (E.reste % TICS === 0 && E.reste <= 10 * TICS) evt(E, { t: "tic", n: E.reste / TICS }); return; }
  if (E.phase === "prolongation") { const survit = E.F.filter((f) => !f.elimine); const mouille = (f) => { const l = E.equipes ? survit.filter((h) => h.eq === f.eq) : [f]; return l.reduce((s, h) => s + h.trempe, 0) / l.length; }; survit.forEach((f) => { f.bonus = AU_BOUT - mouille(f); }); return finir(E); } // personne n'est tombé : le plus sec gagne
  if (E.mode === "vies") return finir(E); // temps limite : le plus de vies, puis le plus sec
  // temps écoulé : égalité en tête → prolongation de 20 s, tout le monde déjà trempé, le dernier au sec gagne (équipes : la première baignade perd) ; au bout, le plus sec
  let lies;
  if (E.equipes) { const t = [0, 1].map((e) => E.F.filter((f) => f.eq === e).reduce((s, f) => s + points(f), 0)); lies = t[0] === t[1] ? E.F.slice() : []; }
  else { const m = Math.max(...E.F.map(points)); lies = E.F.filter((f) => points(f) === m); }
  if (lies.length < 2) return finir(E);
  E.phase = "prolongation"; E.reste = 20 * TICS; evt(E, { t: "prolongation", lies: lies.map((f) => E.F.indexOf(f)) });
  E.F.forEach((f) => { if (lies.includes(f)) { f.trempe = Math.max(f.trempe, 140); if (f.etat === "mer") f.t = RETOUR; } else { f.elimine = true; f.coup = null; f.objet = null; f.gel = 0; f.choc = null; etat(f, "mouette"); } });
}
function victoire(E) {
  if (E.phase === "compte" || E.phase === "fini") return; if (E.mode !== "vies" && E.phase !== "prolongation") return;
  const vivants = E.F.filter((f) => (E.phase === "prolongation" ? !f.elimine : f.vies > 0));
  const camps = E.equipes ? new Set(vivants.map((f) => f.eq)).size : vivants.length;
  if (E.equipes && E.phase === "prolongation") { const tombes = new Set(E.F.filter((f) => f.bonus > 0).map((f) => f.eq)); if (tombes.size) { E.F.forEach((f) => { f.bonus = tombes.has(f.eq) ? 0 : AU_BOUT; }); finir(E); } return; }
  if (camps <= 1) { if (E.phase === "prolongation") vivants.forEach((f) => { f.bonus = AU_BOUT; }); finir(E); }
}
