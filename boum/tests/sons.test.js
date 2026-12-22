/* Tests de sons.js : limitation, dédoublonnage, réaction en chaîne, mèche, tempo (faux contexte audio, sans navigateur). */
import test from "node:test";
import assert from "node:assert/strict";
import { creerSons } from "../sons.js";

/* faux AudioContext : tous les nœuds acceptent tout, on compte seulement ce qui est créé */
function fauxContexte() {
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  const noeud = () => new Proxy({ connect(x) { return x; }, disconnect() {}, start() {}, stop() {} }, {
    get(t, k) { if (k in t) return t[k]; return (t[k] = param()); }, set(t, k, v) { t[k] = v; return true; }
  });
  const c = { state: "running", currentTime: 0, sampleRate: 8000, destination: noeud(), stats: { osc: 0, src: 0, pan: 0 },
    createGain: noeud, createBiquadFilter: noeud,
    createOscillator() { c.stats.osc++; return noeud(); }, createBufferSource() { c.stats.src++; return noeud(); },
    createStereoPanner() { c.stats.pan++; return noeud(); },
    createBuffer(n, len) { const d = new Float32Array(len); return { getChannelData: () => d }; }, resume() { c.state = "running"; return Promise.resolve(); } };
  return c;
}
function monter() {
  const ctx = fauxContexte(), jouees = [], A = { ctx, master: ctx.destination, tempoMul: 1 };
  const Sound = { init() {}, _A: () => A, play(n) { jouees.push(n); A.tempoMul = 1; }, musicVol() {}, sfx() {} };
  let h = 100; const horloge = () => h;
  const s = creerSons({ Sound, horloge, document: null });
  return { s, ctx, jouees, A, avancer: (dt) => { h += dt; ctx.currentTime += dt; } };
}
const etatMin = (extra = {}) => Object.assign({ W: 20, phase: "jeu", bombes: [], joueurs: [{ vivant: true, x: 3 }, { vivant: true, x: 5 }] }, extra);

test("un son est joué par type d'événement connu, un événement inconnu est compté à part", () => {
  const { s } = monter();
  s.evenements([{ type: "pose", x: 3, y: 3, par: 0 }, { type: "bloc", x: 5, y: 3, sorte: 1 }, { type: "bonus", qui: 0, sorte: 2, x: 5, y: 3 }, { type: "truc" }], { W: 20, etat: etatMin() });
  assert.equal(s.cpt.joues.pose, 1);
  assert.equal(s.cpt.joues.bloc, 1);
  assert.equal(s.cpt.joues.revele, 1);
  assert.equal(s.cpt.joues.vitesse, 1);
  assert.equal(s.cpt.inconnus.truc, 1);
});

test("deux sons identiques à moins de 30 ms du même côté sont dédoublonnés", () => {
  const { s, avancer } = monter();
  const e = { type: "pose", x: 3, y: 3, par: 0 };
  s.evenements([e, e], { W: 20, etat: etatMin() });
  assert.equal(s.cpt.joues.pose, 1);
  assert.equal(s.cpt.raisons.doublon, 1);
  avancer(0.05);
  s.evenements([e], { W: 20, etat: etatMin() });
  assert.equal(s.cpt.joues.pose, 2);
});

test("réaction en chaîne : la hauteur monte à chaque explosion à moins de 150 ms, puis retombe", () => {
  const { s, avancer } = monter();
  const ex = (x) => ({ type: "explosion", x, y: 3, par: 0, cases: [[x, 3]] });
  for (let k = 0; k < 4; k++) { s.evenements([ex(2 + k * 3)], { W: 20, etat: etatMin() }); avancer(0.1); }
  assert.equal(s.cpt.chaineMax, 3);
  avancer(0.5);
  s.evenements([ex(2)], { W: 20, etat: etatMin() });
  assert.equal(s.cpt.chaineMax, 3);
  assert.equal(s.cpt.joues.boom, 5);
});

test("20 joueurs, 30 bombes : le nombre de voix reste borné et les morts passent toujours", () => {
  const { s, avancer } = monter();
  for (let k = 0; k < 60; k++) {
    const evts = [];
    for (let i = 0; i < 5; i++) evts.push({ type: "pose", x: (k * 7 + i * 3) % 20, y: 1, par: i }, { type: "bloc", x: (k * 3 + i) % 20, y: 2, sorte: i % 2 ? -1 : 0 }, { type: "explosion", x: (k + i * 4) % 20, y: 1, par: i, cases: [[1, 1]] });
    s.evenements(evts, { W: 20, etat: etatMin() });
    avancer(0.016);
    assert.ok(s.voixActives() <= 24 + 24, "voix " + s.voixActives());
  }
  const avant = s.cpt.joues.mort || 0;
  s.evenements([{ type: "mort", qui: 0, par: 1 }], { W: 20, etat: etatMin() });
  assert.equal(s.cpt.joues.mort, avant + 1, "la mort est jouée malgré la saturation");
  assert.ok(Object.values(s.cpt.raisons).reduce((a, b) => a + b, 0) > 0, "des sons ont été refusés");
});

test("spatialisation : un panoramique est créé pour les sons décentrés", () => {
  const { s, ctx } = monter();
  s.evenements([{ type: "pose", x: 1, y: 1, par: 0 }], { W: 20, etat: etatMin() });
  assert.ok(ctx.stats.pan >= 1);
});

test("mèche : une seule boucle partagée, quel que soit le nombre de bombes", () => {
  const { s, ctx, avancer } = monter();
  const bombes = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, x: i % 20, y: 1, meche: 2.5 - i * 0.05 }));
  s.evenements([], { W: 20, etat: etatMin({ bombes }) });
  const apres1 = ctx.stats.src + ctx.stats.osc;
  for (let k = 0; k < 10; k++) { avancer(0.1); bombes.forEach((b) => (b.meche -= 0.1)); s.evenements([], { W: 20, etat: etatMin({ bombes }) }); }
  assert.equal(s.cpt.meche.nb, 30);
  assert.ok(s.cpt.meche.spark > 0.2, "intensité " + s.cpt.meche.spark);
  assert.ok(s.cpt.bips >= 1, "au moins un bip de fin de mèche");
  assert.ok(ctx.stats.src + ctx.stats.osc - apres1 < 60, "pas une boucle par bombe");
});

test("mort subite : sirène, bascule musicale puis tempo qui monte jusqu'à ×1,25 ; retour à ×1 à la fin", () => {
  const { s, A, jouees, avancer } = monter();
  s.nouvelleManche(1);
  assert.equal(jouees.at(-1), "falaises");
  s.evenements([{ type: "mortSubite" }], { W: 20, etat: etatMin() });
  assert.equal(s.cpt.joues.mortSubite, 1);
  assert.equal(jouees.at(-1), "volcan");
  avancer(11); s.evenements([], { W: 20, etat: etatMin() });
  assert.ok(A.tempoMul > 1.1 && A.tempoMul < 1.25, "tempo " + A.tempoMul);
  avancer(30); s.evenements([], { W: 20, etat: etatMin() });
  assert.ok(Math.abs(A.tempoMul - 1.25) < 1e-9);
  s.evenements([{ type: "fin", gagnant: 0 }], { W: 20, etat: etatMin({ phase: "fin" }) });
  assert.equal(A.tempoMul, 1);
  assert.equal(s.cpt.joues.victoire, 1);
  s.nouvelleManche(2);
  assert.equal(A.tempoMul, 1);
});

test("dernier survivant : la tension ne part qu'une fois, quand il reste un seul joueur", () => {
  const { s, avancer } = monter();
  const etat = etatMin({ joueurs: [{ vivant: false, x: 3 }, { vivant: true, x: 5 }, { vivant: true, x: 6 }] });
  s.evenements([{ type: "mort", qui: 0, par: 1 }], { W: 20, etat });
  assert.equal(s.cpt.joues.tension, undefined);
  etat.joueurs[2].vivant = false; avancer(1);
  s.evenements([{ type: "mort", qui: 2, par: 1 }], { W: 20, etat });
  assert.equal(s.cpt.joues.tension, 1);
});

test("événements du mode complet : tous les sons répondent", () => {
  const { s, avancer } = monter();
  for (const type of ["pousse", "arret", "alerteChute", "chute", "crabe", "lancer", "atterrissage", "bonusDetruit", "bonusLache"]) { s.evenements([{ type, x: 4, y: 4, qui: 0 }], { W: 20, etat: etatMin() }); avancer(0.3); }
  assert.deepEqual(Object.keys(s.cpt.inconnus), []);
  for (const t of ["pousse", "arret", "alerteChute", "chute", "crabe", "lancer", "atterrissage", "brule", "lache"]) assert.equal(s.cpt.joues[t], 1, t);
});

test("arènes et couronne : chaque événement a son bruit", () => {
  for (const type of ["ventAnnonce", "rafale", "alerteEboulis", "eboulis", "teleporte", "clocheAnnonce", "cloche", "dragee", "bouclierCasse", "couronne", "couronneTombe", "retour"]) {
    const { s, ctx } = monter(), n = () => ctx.stats.osc + ctx.stats.src, avant = n();
    s.evenements([{ type, x: 5, y: 3, qui: 0, dx: 1, dy: 0 }], { W: 20, etat: etatMin() });
    assert.ok(n() > avant, type + " doit s'entendre");
  }
});

test("alerteChute est limitée en cadence", () => {
  const { s, avancer } = monter();
  for (let k = 0; k < 10; k++) { s.evenements([{ type: "alerteChute", x: k, y: 1 }], { W: 20, etat: etatMin() }); avancer(0.02); }
  assert.ok(s.cpt.joues.alerteChute <= 2, "joués : " + s.cpt.joues.alerteChute);
});

test("son bloqué (contexte suspendu) : rien n'est joué et l'invite est demandée", () => {
  const { s, ctx } = monter();
  ctx.state = "suspended";
  s.evenements([{ type: "pose", x: 3, y: 3, par: 0 }], { W: 20, etat: etatMin() });
  assert.equal(s.cpt.joues.pose, undefined);
  assert.equal(s.cpt.raisons.audio, 1);
  s.demarrer();
  assert.equal(s.inviteAffichee(), true);
  ctx.state = "running"; s.debloquer();
  assert.equal(s.inviteAffichee(), false);
});
