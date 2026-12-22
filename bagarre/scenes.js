/* La Bagarre des Cabines — les cinq scènes : plateformes et élément vivant (logique pure).
   Une plateforme : { x, y, l, e, dur, dx, dy } ; y = dessus, l = demi-largeur, e = épaisseur ; dur = pleine (côtés et dessous),
   sinon on la traverse par en dessous et on en descend avec « bas ». dx, dy = déplacement pendant ce tic.
   V = état de l'élément vivant : { t, phase: "calme"|"annonce"|"action", cote, … } ; tout est annoncé au moins 1,3 s avant.
   vivre(E, sim) est appelé à chaque tic ; sim = { pousser(f, vx, vy, eau), evt(o), alea(), lancer(p) } */
import { table } from "./regles.js";
const pf = (x, y, l, dur, e) => ({ x, y, l, e: e || (dur ? 2.4 : 0.3), dur: !!dur, dx: 0, dy: 0 });
const bouger = (p, x, y) => { p.dx = x - p.x; p.dy = y - p.y; p.x = x; p.y = y; };
const sorti = (f) => f.etat === "mer" || f.etat === "mouette" || f.etat === "bouee";

export const SCENES = [
  { id: "digue", nom: "La digue", vivant: "Attention aux grandes vagues", mer: -4.6, bord: 18.5, haut: 15,
    plats: () => [pf(0, 0, 10.4, true), pf(-5.8, 2.6, 2.1), pf(5.8, 2.6, 2.1), pf(0, 5.3, 2.3)],
    V: () => ({ t: 0, phase: "calme", cote: 1, x: 0 }),
    vivre(E, sim) { // une vague balaie la digue, d'un côté puis de l'autre : on saute, on grimpe ou on ouvre son parasol
      const V = E.V; V.t++;
      if (V.phase === "calme" && V.t > 760) { V.phase = "annonce"; V.t = 0; V.cote = -V.cote; V.x = -V.cote * 16; sim.evt({ t: "annonce", quoi: "vague", cote: V.cote }); }
      else if (V.phase === "annonce" && V.t > 100) { V.phase = "action"; V.t = 0; V.pris = []; sim.evt({ t: "vague" }); }
      else if (V.phase === "action") {
        V.x += V.cote * 0.3;
        E.F.forEach((f, i) => { if (!sorti(f) && !V.pris.includes(i) && Math.abs(f.x - V.x) < 1.1 && f.y < 1.5 && f.y > -3) { V.pris.push(i); sim.pousser(f, V.cote * 11.5, 7.5, 8); } });
        if (V.x * V.cote > 17) { V.phase = "calme"; V.t = 0; }
      }
    } },

  { id: "toits", nom: "Les toits des cabines", vivant: "Une cabine tremble ? Elle va descendre", mer: -4.6, bord: 18.5, haut: 15,
    plats: () => [pf(-9, 0, 2.5, true, 7), pf(-3, 1, 2.5, true, 8), pf(3, 0.3, 2.5, true, 7.3), pf(9, 1.2, 2.5, true, 8.2), pf(-6, 4, 1.8), pf(6, 4.1, 1.8)],
    V: () => ({ t: 0, phase: "calme", qui: -1, bas: 0 }),
    vivre(E, sim) { // une cabine tremble puis s'enfonce dans l'eau, et remonte
      const V = E.V, Y = [0, 1, 0.3, 1.2]; V.t++;
      if (V.phase === "calme" && V.t > 560) { V.phase = "annonce"; V.t = 0; let q; do q = Math.floor(sim.alea() * 4); while (q === V.qui); V.qui = q; sim.evt({ t: "annonce", quoi: "cabine", qui: q }); }
      else if (V.phase === "annonce" && V.t > 95) { V.phase = "action"; V.t = 0; sim.evt({ t: "cabine", qui: V.qui }); }
      else if (V.phase === "action" && V.t > 330) { V.phase = "calme"; V.t = 0; }
      const k = V.phase !== "action" ? 0 : V.t < 60 ? V.t / 60 : V.t < 260 ? 1 : (330 - V.t) / 70;
      for (let i = 0; i < 4; i++) bouger(E.plats[i], E.plats[i].x, Y[i] - (i === V.qui ? 4.4 * k * k * (3 - 2 * k) : 0));
    } },

  { id: "barques", nom: "Les barques", vivant: "Plus on est dessus, plus ça coule", mer: -3.2, bord: 18.5, haut: 15,
    plats: () => [pf(-8.8, 0, 3.1, true, 0.9), pf(0, 0.3, 3.7, true, 0.9), pf(8.8, 0, 3.1, true, 0.9), pf(-4.6, 3.4, 1.7), pf(4.6, 3.4, 1.7)],
    V: () => ({ t: 0, phase: "calme", charge: [0, 0, 0], roulis: [0, 0, 0], x: -30 }),
    vivre(E, sim) { // les barques montent et descendent, s'enfoncent sous le poids ; une grosse houle passe et fait sauter tout le monde
      const V = E.V, T = E.tic; V.t++;
      if (V.phase === "calme" && V.t > 700) { V.phase = "annonce"; V.t = 0; V.x = -24; sim.evt({ t: "annonce", quoi: "houle" }); }
      else if (V.phase === "annonce" && V.t > 95) { V.phase = "action"; V.t = 0; V.x = -17; V.fait = [0, 0, 0]; sim.evt({ t: "houle" }); }
      else if (V.phase === "action") { V.x += 0.22; if (V.x > 19) { V.phase = "calme"; V.t = 0; } }
      for (let i = 0; i < 3; i++) {
        const p = E.plats[i], n = E.F.filter((f) => f.sol === i && !sorti(f)), x0 = [-8.8, 0, 8.8][i];
        V.charge[i] += (Math.min(5, n.length) * 0.3 - V.charge[i]) * 0.03;
        const penche = n.reduce((s, f) => s + (p.x - f.x) / p.l, 0) * 0.05;
        V.roulis[i] += (Math.max(-0.16, Math.min(0.16, penche)) + Math.sin(T * 0.021 + i * 2) * 0.05 - V.roulis[i]) * 0.05;
        const d = V.phase === "action" ? V.x - p.x : 99, bosse = Math.abs(d) < 5 ? (1 + Math.cos(d / 5 * Math.PI)) * 0.8 : 0;
        bouger(p, x0 + Math.sin(T * 0.008 + i * 1.7) * 0.7, [0, 0.3, 0][i] + Math.sin(T * 0.027 + i * 2.1) * 0.32 - V.charge[i] + bosse);
        if (V.phase === "action" && !V.fait[i] && d > -0.4) { V.fait[i] = 1; n.forEach((f) => sim.pousser(f, (f.x - p.x) * 1.4, 12, 3)); }
      }
    } },

  { id: "clocher", nom: "Le clocher à marée haute", vivant: "Tapez la cloche pour repousser tout le monde", mer: -4.8, bord: 18, haut: 16,
    plats: () => [pf(0, 0, 8.8, true, 3), pf(-6.6, 2.6, 1.9), pf(6.6, 2.6, 1.9), pf(0, 5.6, 2.4)],
    V: () => ({ t: 0, phase: "calme", coups: 0, repos: 0, angle: 0, va: 0 }), cloche: { x: 0, y: 3.6, r: 0.85 },
    sonner(E, sim, par) { // onde qui repousse, sauf celui qui a sonné et les parasols ouverts
      const V = E.V, C = this.cloche; V.repos = 200; V.va += 0.16; sim.evt({ t: "cloche", x: C.x, y: C.y });
      E.F.forEach((f, i) => { if (i === par || sorti(f)) return; const dx = f.x - C.x, d = Math.hypot(dx, f.y + 0.8 - C.y); if (d < 8) sim.pousser(f, (dx < 0 ? -1 : 1) * (13 - d * 0.7), 6.5, 2, par); });
    },
    vivre(E, sim) {
      const V = E.V; V.t++; if (V.repos > 0) V.repos--;
      V.va += -V.angle * 0.012; V.va *= 0.985; V.angle += V.va;
      if (V.phase === "calme" && V.t > 900) { V.phase = "annonce"; V.t = 0; sim.evt({ t: "annonce", quoi: "cloche" }); }
      else if (V.phase === "annonce") { V.va += Math.sin(V.t * 0.11) * 0.004; if (V.t > 100) { V.phase = "calme"; V.t = 0; this.sonner(E, sim, -1); } }
    } },

  { id: "falaise", nom: "La falaise", vivant: "Une ammonite géante dévale la pente", mer: -4.6, bord: 19, haut: 16,
    plats: () => [pf(-8.4, 2, 3.8, true, 9), pf(3, 0, 7.6, true, 7), pf(2.2, 3.1, 1.9), pf(8.6, 2.7, 1.9), pf(-7.2, 5.1, 1.8)],
    V: () => ({ t: 200, phase: "calme" }),
    vivre(E, sim) {
      const V = E.V; V.t++;
      if (V.phase === "calme" && V.t > 820) { V.phase = "annonce"; V.t = 0; sim.evt({ t: "annonce", quoi: "ammonite" }); }
      else if (V.phase === "annonce" && V.t > 95) { V.phase = "calme"; V.t = 0; sim.lancer({ type: "ammonite", par: -1, x: -13.5, y: 5, vx: 7.4, vy: 0, r: 1, g: 26, reb: 99, vie: 420, eau: 14, base: 11, gain: 0.07, ang: 48 }); sim.evt({ t: "ammonite" }); }
    } }
];
export const SCENE = table(SCENES);
