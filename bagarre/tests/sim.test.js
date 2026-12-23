// node --test bagarre/tests/
import { test } from "node:test"; import assert from "node:assert/strict";
import { creerPartie, avancer, regleLatence, toucher, horsJeu } from "../sim.js"; import { creerBot } from "../bots.js"; import { SCENES } from "../scenes.js";
import { STYLES, BAM, GARDE, TOL, RETOUR, TREMPE_MAX, classer, medailles, repartir, gouttes, etatTrempe, compensation, allongement, NIVEAUX } from "../regles.js";
import { bord, garde } from "../outils/latence.mjs"; import { tournoi } from "../outils/equilibre.mjs";
const e = (o) => ({ x: 0, y: 0, s: 0, t: 0, a: 0, sh: false, ah: false, ...o });
const partie = (n = 2, o = {}) => { const E = creerPartie({ joueurs: Array.from({ length: n }, (_, i) => ({ cle: "j" + i, style: "costaud", equipe: i % 2 })), scene: "digue", compte: 0, objets: false, ...o }); avancer(E, []); return E; };
const tics = (E, n, f) => { const vus = []; for (let i = 0; i < n; i++) { avancer(E, f ? f(i) : []); vus.push(...E.evts); } return vus; };
const coup = { par: 0, eau: 10, base: 8, gain: 0.15, force: 1, ang: 40, sens: 1, arme: "frite", coup: "cote" };

test("même graine et mêmes entrées : même match, et l'état passe par JSON", () => {
  const jouer = (json) => { let E = creerPartie({ joueurs: STYLES.map((s) => ({ cle: s.id, style: s.id })), scene: "toits", graine: 42, compte: 0 }); const B = E.F.map((_, i) => creerBot("malin", i + 1)); for (let i = 0; i < 1500; i++) { avancer(E, B.map((b, k) => b.penser(E, k))); if (json && i % 100 === 0) E = JSON.parse(JSON.stringify(E)); } return JSON.stringify(E); };
  const a = jouer(false); assert.equal(a, jouer(false)); assert.equal(a, jouer(true));
});
test("sauter juste après le bord compte comme un saut au sol", () => {
  const E = partie(), f = E.F[0]; f.x = 10; let t = 0; while (f.sol >= 0 && t++ < 100) avancer(E, [e({ x: 1 })]);
  tics(E, TOL.bord - 2, () => [e({ x: 1 })]); avancer(E, [e({ x: 1, s: 1, sh: true })]); assert.ok(E.evts.some((v) => v.t === "saut")); assert.equal(f.sauts, 1);
});
test("la tolérance du bord s'allonge avec la latence, mais reste plafonnée", () => {
  const essai = (ms) => { const E = partie(), f = E.F[0]; regleLatence(E, 0, ms); f.x = 10; let t = 0; while (f.sol >= 0 && t++ < 100) avancer(E, [e({ x: 1 })]); tics(E, 13, () => [e({ x: 1 })]); avancer(E, [e({ x: 1, s: 1 })]); return E.evts.some((v) => v.t === "saut"); };
  assert.equal(essai(0), false); assert.equal(essai(150), true); assert.equal(compensation(5000), TOL.compMax); assert.ok(allongement([5000]) <= TOL.annonceMax); assert.equal(allongement([]), 0);
});
test("un appui juste avant l'atterrissage est mémorisé", () => {
  const E = partie(), f = E.F[0]; f.x = 1.5; f.y = 1.2; f.sol = -1; f.air = 50; f.sauts = 0; let envoye = false; const vus = tics(E, 25, () => { const p = !envoye && f.y < 0.8; if (p) envoye = true; return [e({ s: p ? 1 : 0, sh: true })]; });
  assert.ok(envoye); assert.ok(vus.some((v) => v.t === "saut"));
});
test("un appui pendant un coup part dès que le coup est fini", () => { const E = partie(), f = E.F[0]; E.F[1].x = 9; avancer(E, [e({ x: 1, t: 1 })]); let n = 0; while (f.etat === "attaque" && n++ < 90) avancer(E, [e({ s: n === 33 ? 1 : 0, sh: true })]); assert.ok(f.vy > 0 || E.evts.some((v) => v.t === "saut") || tics(E, 2).some((v) => v.t === "saut")); });
test("double saut pour tous, triple pour l'acrobate ; relâcher raccourcit le saut", () => {
  const monter = (style, tenu) => { const E = partie(); const f = E.F[0]; f.style = style; f.x = 2.6; let sauts = 0, haut = 0; tics(E, 160, (i) => { haut = Math.max(haut, f.y); const s = tenu === "tous" ? i % 22 === 0 : i === 0; return [e({ s: s ? 1 : 0, sh: !!tenu })]; }).forEach((v) => { if (v.i === 0 && /^saut/.test(v.t)) sauts++; }); return { sauts, haut }; };
  assert.ok(monter("rapide", false).haut < monter("rapide", true).haut * 0.75);
  assert.ok(monter("acrobate", "tous").haut > monter("rapide", "tous").haut + 1);
});
test("on traverse une planche par en dessous et on en redescend", () => {
  const E = partie(), f = E.F[0]; f.x = -5.8; f.sol = 1; f.y = 2.6; tics(E, 2); assert.equal(f.sol, 1); tics(E, 40, (i) => [e({ y: -1, s: i === 0 ? 1 : 0 })]); assert.equal(f.sol, 0);
  tics(E, 40, (i) => [e({ s: i === 0 ? 1 : 0, sh: true })]); assert.equal(f.sol, 1);
});
test("plus on est trempé, plus on part loin", () => {
  const dist = (trempe) => { const E = partie(), g = E.F[1]; g.x = -8; g.trempe = trempe; toucher(E, 1, coup); let m = -9; tics(E, 60, () => { m = Math.max(m, g.x); return []; }); return m + 8; };
  assert.ok(dist(60) > dist(0) * 1.4); assert.ok(dist(120) > dist(60) * 1.2); const E = partie(); for (let i = 0; i < 60; i++) { E.F[1].etat = "libre"; E.F[1].invul = 0; toucher(E, 1, coup); } assert.equal(E.F[1].trempe, TREMPE_MAX);
});
test("la garde protège, la garde parfaite renvoie, la garde trop longue casse", () => {
  const E = partie(), g = E.F[1]; E.F[0].x = -9; avancer(E, [null, e({ a: 1, ah: true })]); assert.equal(g.etat, "garde"); assert.equal(toucher(E, 1, coup), "garde"); assert.equal(g.trempe, 0);
  g.gel = 0; assert.ok(tics(E, 400, () => [null, e({ ah: true })]).some((v) => v.t === "casse"));
  const P = partie(), [f, h] = P.F; h.style = "defenseur"; f.x = 0; h.x = 1.6; f.dir = 1; avancer(P, [e({ t: 1, x: 1 })]); let n = 0; while (!P.evts.some((v) => v.t === "garde") && n++ < 60) avancer(P, [null, e({ a: n === 13 ? 1 : 0, ah: n >= 13 })]); assert.ok(P.evts.some((v) => v.parfaite)); assert.ok(f.trempe > 0, "le défenseur éclabousse");
});
test("bouclier : il s'ouvre même avec un objet en main, en courant ou dès l'atterrissage, et se ferme quand on lâche", () => {
  const E = partie(), f = E.F[0], tenir = (o) => e({ bh: true, ...o }); E.F[1].x = 9; f.x = -6; f.objet = "bombe"; tics(E, 12, () => [e({ x: 1 })]); avancer(E, [tenir({ a: 1, x: 1 })]); assert.equal(f.etat, "garde"); assert.equal(f.objet, "bombe", "l'objet reste en main");
  tics(E, 30, () => [tenir({ x: 1 })]); assert.equal(f.etat, "garde", "stick resté poussé : pas de roulade surprise"); assert.equal(toucher(E, 0, { ...coup, par: 1 }), "garde"); tics(E, 8, () => [tenir()]); avancer(E, [tenir({ x: 1 })]); assert.equal(f.etat, "roule", "nouveau coup de stick : roulade");
  tics(E, 45, () => [tenir()]); assert.equal(f.etat, "garde", "tenu : il se rouvre"); tics(E, 3, () => [e({})]); assert.equal(f.etat, "libre");
  f.objet = null; avancer(E, [e({ s: 1, sh: true })]); tics(E, 60, () => [tenir({ sh: true })]); assert.equal(f.etat, "garde", "rouvert à l'atterrissage");
});
test("BAM : une éponge part bien plus loin, une petite tape ne suffit pas, le bouclier protège", () => {
  const vol = (trempe, c = coup) => { const E = partie(), g = E.F[1]; g.trempe = trempe; g.x = -8; toucher(E, 1, c); const b = E.evts.some((v) => v.t === "bam"), gel = g.gel; g.gel = 1; avancer(E, []); return { b, gel, v: Math.hypot(g.vx, g.vy) }; };
  const avant = vol(TREMPE_MAX * .78), bam = vol(TREMPE_MAX * .85); assert.equal(avant.b, false); assert.equal(bam.b, true); assert.ok(bam.v > avant.v * 1.4 && bam.v >= BAM.min - 2, avant.v + " / " + bam.v); assert.equal(bam.gel, BAM.gel);
  assert.equal(vol(TREMPE_MAX, { ...coup, base: 4.6, gain: .022, eau: 4 }).b, false); const E = partie(), g = E.F[1]; g.trempe = TREMPE_MAX; avancer(E, [null, e({ a: 1, bh: true })]); tics(E, 12, () => [null, e({ bh: true })]); assert.equal(toucher(E, 1, coup), "garde"); assert.ok(!E.evts.some((v) => v.t === "bam")); assert.ok(g.garde < GARDE.max);
  const P = partie(), h = P.F[1]; h.x = 0; h.trempe = 170; toucher(P, 1, coup); assert.ok(tics(P, 150).some((v) => v.t === "ploufGeant" && v.par === 0), "du milieu de la digue jusqu'à la mer");
});
test("une garde en retard de la latence du joueur annule le coup, pas une garde très en retard", () => {
  const essai = (ms, retard) => { const E = partie(), g = E.F[1]; E.F[0].x = -9; regleLatence(E, 1, ms); toucher(E, 1, { ...coup, eau: 20 }); tics(E, retard); avancer(E, [null, e({ a: 1, ah: true })]); return g.trempe; };
  assert.equal(essai(60, 3), 0); assert.ok(essai(0, 5) > 0); assert.ok(essai(150, 40) > 0);
});
test("à la mer : une baignade comptée, un point à celui qui a poussé, retour au sec sur une bouée", () => {
  const E = partie(), g = E.F[1]; toucher(E, 1, coup); g.gel = 0; g.choc = null; g.x = 14; g.sol = -1; g.y = -4; g.vx = 0; const vus = tics(E, 20); assert.ok(vus.some((v) => v.t === "ploufGeant" && v.par === 0)); assert.equal(g.chutes, 1); assert.equal(E.F[0].pousses, 1); assert.equal(g.trempe, 0);
  tics(E, RETOUR); assert.equal(g.etat, "bouee"); tics(E, 60); tics(E, 3, () => [null, e({ x: 1 })]); assert.equal(g.etat, "libre"); assert.ok(g.invul > 0); assert.equal(toucher(E, 1, coup), "rien");
  const S = partie(); S.F[1].x = 14; S.F[1].sol = -1; tics(S, 60); assert.equal(S.F[1].chutes, 1); assert.equal(S.F[0].pousses, 0);
});
test("mode vies : éliminé, on devient mouette et on arrose encore ; le dernier gagne", () => {
  const E = partie(3, { mode: "vies", vies: 1 }); E.F[1].x = 15; E.F[1].sol = -1; tics(E, 60); assert.equal(E.F[1].etat, "mouette"); assert.equal(E.phase, "combat"); tics(E, 60); avancer(E, [null, e({ t: 1 })]); assert.ok(E.P.some((p) => p.type === "goutte" && p.par === 1));
  E.F[2].x = 15; E.F[2].sol = -1; tics(E, 60); assert.equal(E.phase, "fini"); assert.deepEqual(classer(E).map((r) => [r.i, r.rang]), [[0, 1], [2, 2], [1, 3]]);
});
test("temps : égalité en tête → prolongation ; la première chute départage, sinon première place partagée", () => {
  const E = partie(3, { duree: 1 }); E.F[2].chutes = 1; const vus = tics(E, 62); assert.ok(vus.some((v) => v.t === "prolongation")); assert.equal(E.phase, "prolongation"); assert.equal(E.F[2].etat, "mouette"); E.F[0].x = 15; E.F[0].sol = -1; E.F[0].vx = 0; tics(E, 60); assert.equal(E.phase, "fini"); assert.deepEqual(classer(E).map((r) => [r.i, r.rang]), [[1, 1], [0, 2], [2, 3]]);
  const P = partie(2, { duree: 1 }); tics(P, 62 + 20 * 60 + 5); assert.equal(P.phase, "fini"); assert.deepEqual(classer(P).map((r) => r.rang), [1, 1]);
});
test("équipes : pas de tir entre amis, classement par équipe, répartition équilibrée", () => {
  const E = partie(4, { equipes: true }), [a, , c] = E.F; a.x = 0; c.x = 1.3; E.F[1].x = 8; E.F[3].x = 9; tics(E, 50, (i) => [e({ x: i === 0 ? 1 : 0, t: i === 0 ? 1 : 0 })]); assert.equal(c.trempe, 0); E.F[1].pousses = 3; const r = classer(E); assert.deepEqual(r.map((x) => x.rang), [1, 1, 2, 2]); assert.equal(E.F[r[0].i].eq, 1);
  const eq = repartir([{ cle: "a", type: "tel" }, { cle: "b", type: "bot" }, { cle: "c", type: "tel" }, { cle: "d", type: "bot" }, { cle: "e", type: "tel" }]); assert.equal(Math.abs(eq.filter((x) => x === 0).length - 2.5), 0.5); assert.notEqual(eq[0], eq[2]);
});
test("la jauge a 10 gouttes et un mot, jamais plus", () => { assert.equal(gouttes(0), 0); assert.equal(gouttes(1), 1); assert.equal(gouttes(TREMPE_MAX), 10); assert.equal(etatTrempe(0), "sec"); assert.equal(etatTrempe(TREMPE_MAX), "éponge"); });
test("chaque scène prévient au moins 1,3 s avant son élément vivant, qui agit vraiment", () => {
  for (const S of SCENES) { const E = partie(4, { scene: S.id, duree: 60 }); let a = null, agit = 0; for (let i = 0; i < 2400; i++) { avancer(E, []); for (const v of E.evts) { if (v.t === "annonce") a = E.tic; else if (["vague", "cabine", "houle", "cloche", "ammonite"].includes(v.t)) { agit++; assert.ok(a && E.tic - a >= 78, S.id + " : annonce trop courte"); } } } assert.ok(agit >= 1, S.id + " : rien ne bouge"); }
});
test("8 bots, 5 scènes, 3 niveaux : aucun nombre invalide, tout le monde agit, les matchs finissent", () => {
  for (const S of SCENES) for (const mode of ["temps", "vies"]) {
    const E = creerPartie({ joueurs: Array.from({ length: 8 }, (_, i) => ({ cle: "b" + i, style: STYLES[i % 6].id, equipe: i % 2 })), scene: S.id, mode, duree: 60, graine: 9, equipes: mode === "vies" }), B = E.F.map((_, i) => creerBot(NIVEAUX[i % 3], i + 5)); let n = 0;
    while (E.phase !== "fini" && n++ < 60 * 110) { avancer(E, B.map((b, i) => b.penser(E, i))); for (const f of E.F) { assert.ok([f.x, f.y, f.vx, f.vy, f.trempe, f.garde].every(Number.isFinite), S.id); assert.ok(horsJeu(f) || Math.abs(f.x) < 21); } for (const p of E.P) assert.ok(Number.isFinite(p.x + p.y)); }
    assert.equal(E.phase, "fini"); assert.ok(E.F.every((f) => f.stats.coups > 3)); const m = medailles(E); assert.equal(m.length, 8); assert.ok(m.every(Boolean)); assert.equal(classer(E).length, 8);
  }
});
test("les bots forts battent les bots faibles", () => { let g = 0; for (let m = 0; m < 30; m++) { const E = creerPartie({ joueurs: [{ cle: "a", style: STYLES[m % 6].id }, { cle: "b", style: STYLES[m % 6].id }], scene: SCENES[m % 5].id, mode: "vies", vies: 2, duree: 200, graine: m + 1, compte: 0 }), B = [creerBot("redoutable", m + 1), creerBot("tranquille", m + 50)]; while (E.phase !== "fini") avancer(E, B.map((b, i) => b.penser(E, i))); const r = classer(E); if (r[0].i === 0 && r[1].rang === 2) g++; } assert.ok(g >= 24, g + "/30"); });
test("latence : agréable à 60 ms, jouable à 150 ms", () => { assert.ok(bord(60, true, 120) >= 0.95); assert.ok(garde(60, true, 120) >= 0.85); assert.ok(bord(150, true, 120) >= 0.9); assert.ok(garde(150, true, 120) >= 0.7); });
test("équilibre : 200 matchs par style (600 duels), chacun gagne entre 40 et 60 %", () => { const r = tournoi(600, 1); for (const s of STYLES) assert.ok(r.taux[s.id] >= 0.4 && r.taux[s.id] <= 0.6, s.nom + " : " + (r.taux[s.id] * 100).toFixed(1) + " %"); });
test("coups échangés dans le même tic : les deux volent pareil, quel que soit leur numéro", () => {
  const E = partie(), [a, b] = E.F; for (const f of [a, b]) f.style = "farceur"; a.x = -0.7; b.x = 0.7; a.dir = 1; b.dir = -1; avancer(E, [e({ x: 1, t: 1 }), e({ x: -1, t: 1 })]); let da = 0, db = 0;
  tics(E, 60, () => { da = Math.max(da, -0.7 - a.x); db = Math.max(db, b.x - 0.7); return []; }); assert.ok(a.trempe > 0 && a.trempe === b.trempe); assert.ok(da > 1.5 && Math.abs(da - db) < 0.05, da + " / " + db);
});
test("la bouée se pose toujours au-dessus d'un sol sec : sans rien toucher, on ne retombe pas à l'eau", () => {
  for (const S of SCENES) for (let i = 0; i < 8; i++) { const E = partie(8, { scene: S.id }), f = E.F[i]; f.x = 16; f.y = 0; f.sol = -1; let n = 0; for (let t = 0; t < 480; t++) { avancer(E, []); n += E.evts.filter((v) => v.t === "ploufGeant" && v.i === i).length; } assert.equal(n, 1, S.id + ", joueur " + i); }
});
test("un appui fait pendant l'arrêt sur impact n'est pas oublié", () => {
  const E = partie(), f = E.F[0]; E.F[1].x = 9; f.gel = 14; avancer(E, [e({ s: 1, sh: true })]); assert.ok(f.gel > 0); assert.ok(tics(E, 18, () => [e({ sh: true })]).some((v) => v.t === "saut" && v.i === 0));
});
test("deux baignades dans le même tic valent le même rang ; personne à l'eau en prolongation : le plus sec gagne", () => {
  const V = partie(2, { mode: "vies", vies: 1 }); for (const f of V.F) { f.x = 15; f.y = 0; f.vy = 0; f.sol = -1; } tics(V, 60); assert.equal(V.phase, "fini"); assert.deepEqual(classer(V).map((r) => r.rang), [1, 1]);
  const Q = partie(4, { duree: 1, equipes: true }); tics(Q, 62); assert.equal(Q.phase, "prolongation"); for (const i of [0, 1]) Object.assign(Q.F[i], { x: 15, y: 0, vy: 0, sol: -1, etat: "libre" }); tics(Q, 60); assert.equal(Q.phase, "fini"); assert.deepEqual(classer(Q).map((r) => r.rang), [1, 1, 1, 1]);
  const P = partie(2, { duree: 1 }); tics(P, 62); P.F[0].trempe = 170; tics(P, 20 * 60 + 5); assert.equal(P.phase, "fini"); assert.deepEqual(classer(P).map((r) => [r.i, r.rang]), [[1, 1], [0, 2]]);
});
test("mettre à l'eau un coéquipier (crabe, cloche) ne rapporte rien", () => { const E = partie(4, { equipes: true }), g = E.F[2]; g.x = 15; g.y = 0; g.sol = -1; g.par = 0; g.parT = 300; tics(E, 60); assert.equal(g.chutes, 1); assert.equal(E.F[0].pousses, 0); });
