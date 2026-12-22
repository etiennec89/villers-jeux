/* commun/horloge.js sous un réseau simulé : latences de 5 à 400 ms, gigue, pertes, asymétrie, dérive. Les chiffres sont affichés. */
import test from "node:test"; import assert from "node:assert/strict";
import { monde } from "./reseau-simule.js";

const q = (l, p) => l.slice().sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(p * l.length))];
const abs = (l) => l.map(Math.abs);
const chiffres = (l) => `médiane ${q(l, 0.5).toFixed(1)} ms, p95 ${q(l, 0.95).toFixed(1)}, max ${Math.max(...l).toFixed(1)}`;
const LAT = [5, 12, 25, 40, 80, 150, 250, 400];

/* joue des manches de buzzer : chaque téléphone appuie à un vrai temps de réaction tiré au sort, au moins « ecart » ms entre deux.
   surTel : la question est lue sur le téléphone (réaction comptée depuis son affichage) ; sinon sur la télé (temps absolu) */
function buzzer(m, s, manches, ecart, surTel) {
  const bilan = { justes: 0, total: 0, attentes: [], fautes: [] };
  for (let k = 0; k < manches; k++) {
    const debut = s.arbitre.programmer(s.tels), reactions = s.tels.map((_, i) => i * ecart); for (let i = reactions.length - 1; i > 0; i--) { const r = Math.floor(m.rnd() * (i + 1)); [reactions[i], reactions[r]] = [reactions[r], reactions[i]]; }
    const base = 300 + m.rnd() * 900; let premier = null;
    const M = s.arbitre.ouvrir({ id: "m" + k, joueurs: s.tels, debut, surPremier(j, i) { premier = j; bilan.attentes.push(i.attente); } });
    s.tels.forEach((j, i) => { const appui = () => j.h.appuyer("m" + k); if (surTel) j.h.a(debut, () => m.apres(appui, base + reactions[i])); else m.apres(appui, debut - s.temps.maintenant() + base + reactions[i]); });
    m.avancer(6000 + m.rnd() * 3000); M.fermer(); bilan.total++;
    const attendu = s.tels[reactions.indexOf(0)]; if (premier === attendu) bilan.justes++; else bilan.fautes.push([attendu.p.aller, premier && premier.p.aller]);
  }
  return bilan;
}

test("décalage estimé : réseau symétrique de 5 à 400 ms par trajet, avec gigue", () => {
  const err = []; for (let g = 1; g <= 12; g++) { const m = monde(g), s = m.soiree(LAT.map((l) => ({ aller: l, retour: l, gigue: 4 + l * 0.15, perte: 0.03 }))); m.avancer(8000); s.tels.forEach((j) => err.push(j.erreur())); }
  console.log("  erreur d'horloge après 8 s : " + chiffres(abs(err))); assert.ok(q(abs(err), 0.95) < 15);
  const e2 = []; for (let g = 1; g <= 12; g++) { const m = monde(g), s = m.soiree(LAT.map((l) => ({ aller: l, retour: l, gigue: 4 + l * 0.15, perte: 0.03 }))); m.avancer(90000); s.tels.forEach((j) => e2.push(j.erreur())); }
  console.log("  erreur d'horloge après 90 s : " + chiffres(abs(e2))); assert.ok(q(abs(e2), 0.95) < 8);
});

test("Wi-Fi ordinaire (5 à 25 ms, gigue 6 ms, 2 % de pertes) : horloge juste à quelques millisecondes dès 3 s", () => {
  const err = []; for (let g = 1; g <= 20; g++) { const m = monde(100 + g), s = m.soiree([5, 8, 12, 18, 25].map((l) => ({ aller: l, retour: l, gigue: 6, perte: 0.02 }))); m.avancer(3000); s.tels.forEach((j) => err.push(j.erreur())); }
  console.log("  erreur : " + chiffres(abs(err))); assert.ok(q(abs(err), 0.95) < 5);
});

test("dérive des quartz (± 100 millionièmes) corrigée pendant 20 minutes", () => {
  const err = []; for (let g = 1; g <= 4; g++) { const m = monde(200 + g), s = m.soiree([-100, -40, 0, 40, 100].map((ppm) => ({ aller: 20, retour: 20, gigue: 8, perte: 0.02, ppm }))); for (let k = 0; k < 20; k++) { m.avancer(60000); s.tels.forEach((j) => err.push(j.erreur())); } }
  console.log("  erreur (sans correction elle atteindrait 120 ms) : " + chiffres(abs(err))); assert.ok(Math.max(...abs(err)) < 8);
});

test("le bon ordre sort : 8 téléphones de 5 à 400 ms, 25 ms d'écart, question sur la télé", () => {
  const T = { justes: 0, total: 0, attentes: [] }; for (let g = 1; g <= 10; g++) { const m = monde(300 + g), s = m.soiree(LAT.map((l) => ({ aller: l, retour: l, gigue: 3 + l * 0.08, perte: 0.03, ppm: (m.rnd() - 0.5) * 120 }))); m.avancer(12000); const b = buzzer(m, s, 25, 25, false); T.justes += b.justes; T.total += b.total; T.attentes.push(...b.attentes); }
  console.log(`  bon premier : ${T.justes}/${T.total} ; attente avant de désigner : ${chiffres(T.attentes)}`); assert.ok(T.justes / T.total >= 0.98); assert.ok(Math.max(...T.attentes) <= 901);
});

test("Wi-Fi ordinaire : 12 ms d'écart suffisent, et la télé n'attend presque pas", () => {
  const T = { justes: 0, total: 0, attentes: [] }; for (let g = 1; g <= 10; g++) { const m = monde(400 + g), s = m.soiree([5, 8, 12, 18, 25, 30].map((l) => ({ aller: l, retour: l, gigue: 4, perte: 0 }))); m.avancer(6000); const b = buzzer(m, s, 25, 12, false); T.justes += b.justes; T.total += b.total; T.attentes.push(...b.attentes); }
  console.log(`  bon premier : ${T.justes}/${T.total} ; attente : ${chiffres(T.attentes)}`); assert.ok(T.justes / T.total >= 0.98); assert.ok(q(T.attentes, 0.95) < 120);
});

test("pertes de 15 % : l'appui est renvoyé, l'ordre reste bon", () => {
  const T = { justes: 0, total: 0, attentes: [] }; for (let g = 1; g <= 10; g++) { const m = monde(500 + g), s = m.soiree([10, 20, 60, 120, 200].map((l) => ({ aller: l, retour: l, gigue: 5, perte: 0.15 }))); m.avancer(15000); const b = buzzer(m, s, 25, 30, false); T.justes += b.justes; T.total += b.total; T.attentes.push(...b.attentes); }
  console.log(`  bon premier : ${T.justes}/${T.total} ; attente : ${chiffres(T.attentes)}`); assert.ok(T.justes / T.total >= 0.96);
});

test("asymétrie permanente : erreur = moitié de l'écart, annulée si la question est lue sur le téléphone", () => {
  const profils = [[10, 10], [20, 100], [150, 30], [60, 220], [300, 100]], err = [], tel = { justes: 0, total: 0 }, tele = { justes: 0, total: 0 };
  for (let g = 1; g <= 6; g++) for (const surTel of [true, false]) {
    const m = monde(600 + g), s = m.soiree(profils.map(([aller, retour]) => ({ aller, retour, gigue: 5, perte: 0.02 }))); m.avancer(12000);
    s.tels.forEach((j) => err.push(Math.abs(j.erreur()) - Math.abs(j.p.aller - j.p.retour) / 2)); const b = buzzer(m, s, 20, 25, surTel), c = surTel ? tel : tele; c.justes += b.justes; c.total += b.total;
  }
  console.log(`  écart à la moitié de l'asymétrie : ${chiffres(abs(err))}\n  bon premier, question sur le téléphone : ${tel.justes}/${tel.total} ; question seulement sur la télé : ${tele.justes}/${tele.total} (limite physique)`);
  assert.ok(q(abs(err), 0.95) < 8); assert.ok(tel.justes / tel.total >= 0.98);
});

test("affichage au même instant sur tous les téléphones", () => {
  const ecarts = []; for (let g = 1; g <= 10; g++) { const m = monde(700 + g), s = m.soiree(LAT.map((l) => ({ aller: l, retour: l, gigue: 3 + l * 0.08, perte: 0 }))); m.avancer(10000);
    for (let k = 0; k < 10; k++) { const debut = s.arbitre.programmer(s.tels), vus = []; s.tels.forEach((j) => m.apres(() => j.h.a(debut, () => vus.push(s.temps.maintenant() - debut)), j.p.retour * 1.2)); m.avancer(4000); assert.equal(vus.length, 8); ecarts.push(Math.max(...vus) - Math.min(...vus)); } }
  console.log("  écart entre le premier et le dernier écran : " + chiffres(ecarts)); assert.ok(q(ecarts, 0.95) < 45);
});

test("dates impossibles bornées", () => {
  const m = monde(8), s = m.soiree([{ aller: 20, retour: 20 }]); m.avancer(5000); const [j] = s.tels, n = s.temps.maintenant(), d = (x, deb = n - 1000) => s.arbitre.dater(j, x, deb);
  assert.deepEqual([d(n + 500).corrige, d(n + 500).date], ["futur", n]); assert.equal(d(n - 60).corrige, null); assert.equal(d(n - 60000).corrige, "vieille"); assert.ok(d(n - 60000).date >= n - 260);
  assert.equal(d(n - 40, n - 20).corrige, "avant"); assert.equal(d(n - 40, n - 70).corrige, "reflexe"); assert.equal(d(NaN).corrige, "absente"); assert.equal(d("0").corrige, "absente"); assert.ok(d(n - 40, n - 70).reaction >= 100);
});

test("appui trop tôt refusé, puis accepté ; appui en double ignoré ; le suivant de la file prend la main", () => {
  const m = monde(9), s = m.soiree([{ aller: 20, retour: 20 }, { aller: 60, retour: 60 }, { aller: 90, retour: 90 }]); m.avancer(5000);
  const deb = s.temps.maintenant() + 500, premiers = []; let tot = 0, refus = 0;
  const M = s.arbitre.ouvrir({ id: "a", joueurs: s.tels, debut: deb, surPremier: (j) => premiers.push(j.cle), surTot: () => tot++ });
  s.tels[0].h.appuyer("a", null, () => refus++); m.avancer(1000); assert.deepEqual([tot, refus, premiers.length], [1, 1, 0]);
  s.tels[2].h.appuyer("a"); m.avancer(20); s.tels[1].h.appuyer("a"); m.avancer(10); s.tels[0].h.appuyer("a"); s.tels[0].h.appuyer("a"); m.avancer(500);
  assert.deepEqual(premiers, ["t2"]); M.suivant(); assert.deepEqual(premiers, ["t2", "t1"]); M.suivant(); assert.deepEqual(premiers, ["t2", "t1", "t0"]); assert.equal(M.suivant(), null); assert.equal(M.restants().length, 0); assert.equal(M.tropTard, 0);
});

test("ex æquo : à égalité de temps, la chance tourne", () => {
  const m = monde(10), s = m.soiree([{ aller: 15, retour: 15 }, { aller: 15, retour: 15 }]); m.avancer(5000); const gagnes = { t0: 0, t1: 0 };
  for (let k = 0; k < 20; k++) { const M = s.arbitre.ouvrir({ id: "e" + k, joueurs: s.tels, debut: s.temps.maintenant(), surPremier: (j, i) => { gagnes[j.cle]++; assert.equal(i.exaequo.length, 2); } }); m.avancer(400); s.tels.forEach((j) => j.h.appuyer("e" + k)); m.avancer(500); M.fermer(); }
  assert.deepEqual(gagnes, { t0: 10, t1: 10 });
});

test("horloge qui saute (veille) ou télé rechargée : tout se recale", () => {
  const m = monde(11), s = m.soiree([{ aller: 25, retour: 25, gigue: 3 }]), [j] = s.tels; m.avancer(20000); assert.ok(Math.abs(j.erreur()) < 6);
  const vrai = j.temps.maintenant; j.temps.maintenant = () => vrai() - 30000; m.avancer(6000); assert.ok(Math.abs(j.erreur()) < 6, "après la veille : " + j.erreur());
  j.h.arreter(); j.brancher(); m.avancer(2500); assert.ok(Math.abs(j.erreur()) < 6, "après rechargement"); assert.ok(s.arbitre.etat(j).synchro);
});

test("joueur sans téléphone (clavier) et téléphone jamais mesuré", () => {
  const m = monde(12), s = m.soiree([{ aller: 30, retour: 30 }]); m.avancer(3000); const clavier = { cle: "k", type: "clavier", connecte: true }, muet = { cle: "z", type: "tel", connecte: true }; let g = null, att = 0;
  const M = s.arbitre.ouvrir({ id: "k", joueurs: [...s.tels, clavier, muet], debut: s.temps.maintenant(), surPremier: (j, i) => { g = j.cle; att = i.attente; } }); assert.equal(M.appuyer(clavier), true); assert.equal(M.appuyer(clavier), false); m.avancer(2000);
  assert.equal(g, "k"); assert.ok(att >= 290 && att <= 320, "attente " + att);
});

/* ---- défauts trouvés à la relecture ---- */
test("téléphone qui sort de veille : la question s'affiche tout de suite, même avant d'avoir retrouvé l'heure", () => {
  for (const evenement of [true, false]) { // false : le navigateur ne signale pas le réveil, l'horloge s'est juste arrêtée
    const m = monde(20), s = m.soiree([{ aller: 40, retour: 40, gigue: 5 }]), [j] = s.tels; m.avancer(20000); const vrai = j.temps.maintenant; j.temps.maintenant = () => vrai() - 240000; // quatre minutes de veille
    if (evenement) j.h.reveil(); let vu = null; const t0 = m.maintenant(); j.h.a(s.temps.maintenant() + 300, () => { vu = m.maintenant() - t0; }); m.avancer(8000);
    assert.ok(vu !== null && vu < (evenement ? 500 : 4000), (evenement ? "réveil signalé" : "réveil muet") + " : " + vu + " ms"); console.log(`  ${evenement ? "réveil signalé" : "réveil muet"} : question visible après ${Math.round(vu)} ms`);
  }
});
test("téléphone qui sort de veille : son premier appui n'est ni refusé ni avantagé", () => {
  for (const evenement of [true, false]) {
    const m = monde(21), s = m.soiree([{ aller: 40, retour: 40 }, { aller: 40, retour: 40 }]), [dort, autre] = s.tels; m.avancer(20000); const vrai = dort.temps.maintenant; dort.temps.maintenant = () => vrai() - 240000; if (evenement) dort.h.reveil();
    let premier = null, refus = 0; const M = s.arbitre.ouvrir({ id: "v", joueurs: s.tels, debut: s.temps.maintenant() - 100, surPremier: (j) => { premier = premier || j.cle; } }); m.avancer(30);
    autre.h.appuyer("v"); m.avancer(100); dort.h.appuyer("v", null, () => refus++); m.avancer(1500); assert.equal(refus, 0); assert.equal(premier, "t1", "celui qui a appuyé 100 ms plus tôt gagne"); M.suivant(); assert.equal(M.restants().length, 0, "l'appui du téléphone réveillé compte"); M.fermer();
  }
});
test("horloge du téléphone décalée de plusieurs heures, en avance ou en retard", () => {
  const h = 3600000, m = monde(22), s = m.soiree([-20 * h, -3 * h, 0, 5 * h, 400 * h].map((decalage) => ({ aller: 15, retour: 15, gigue: 4, decalage }))); m.avancer(8000); s.tels.forEach((j) => assert.ok(Math.abs(j.erreur()) < 4, j.p.decalage + " : " + j.erreur()));
  const b = buzzer(m, s, 30, 15, false); assert.ok(b.justes >= 29, b.justes + "/30");
});
test("triche : une date falsifiée ne fait gagner qu'un quart de seconde au plus, et jamais un appui avant 100 ms", () => {
  const m = monde(23), s = m.soiree([{ aller: 15, retour: 15 }, { aller: 15, retour: 15 }]), [honnete, tricheur] = s.tels; m.avancer(5000); const gains = [];
  for (const mensonge of [100, 249, 400, 1000, 2900, 3100, 60000, 1e9, Infinity]) {
    const debut = s.temps.maintenant(), M = s.arbitre.ouvrir({ id: "x" + mensonge, joueurs: s.tels, debut }); m.avancer(5000); const n = s.temps.maintenant(), d = s.arbitre.dater(tricheur, n - mensonge, debut); gains.push(n - d.date); M.fermer();
  }
  console.log("  gain maximal : " + Math.max(...gains) + " ms"); assert.ok(Math.max(...gains) <= 250); assert.deepEqual(gains.slice(-4), [0, 0, 0, 0], "un mensonge énorme ne rapporte rien");
  const debut = s.temps.maintenant(), M = s.arbitre.ouvrir({ id: "y", joueurs: s.tels, debut }); m.avancer(150); s.arbitre.message(tricheur, { t: "h", k: "b", id: "y", n: 1, d: debut + 20 }); assert.equal(M.file.length, 0, "20 ms de réaction : refusé"); honnete.h.appuyer("y"); m.avancer(500); assert.equal(M.dernier && M.dernier.j.cle, "t0"); M.fermer();
});
test("appui parti trop tôt et retardé par le réseau : toujours refusé, jamais transformé en appui valable", () => {
  const m = monde(24), s = m.soiree([{ aller: 15, retour: 15 }]), [j] = s.tels; m.avancer(5000); const debut = s.temps.maintenant() + 50; let premier = 0; const M = s.arbitre.ouvrir({ id: "z", joueurs: s.tels, debut, surPremier: () => premier++ });
  const d = s.temps.maintenant(); m.avancer(600); s.arbitre.message(j, { t: "h", k: "b", id: "z", n: 9, d }); m.avancer(500); assert.equal(premier, 0); assert.equal(M.file.length, 0); M.fermer();
});
test("triche : un téléphone qui annonce des trajets énormes ne recule pas ses appuis de plus d'une seconde environ", () => {
  const m = monde(25), s = m.soiree([{ aller: 15, retour: 15 }]), [j] = s.tels; m.avancer(5000); for (let i = 0; i < 30; i++) s.arbitre.message(j, { t: "h", k: "q", i: 1000 + i, e: s.temps.maintenant() - 9000 });
  const n = s.temps.maintenant(), gain = n - s.arbitre.dater(j, n - 2500, n - 5000).date; assert.ok(gain <= 1050, gain + " ms");
});
