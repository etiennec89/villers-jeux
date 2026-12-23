/* La Bagarre des Cabines — les bots. Un bot ne lit que l'état visible et rend les mêmes entrées qu'une manette.
   creerBot(niveau, graine) → { penser(E, i) → entrée du tic }. Trois niveaux : réflexes, précision et prudence changent, pas les règles. */
import { PHYS as K, STYLE, OBJETS } from "./regles.js";
import { SCENE } from "./scenes.js";
import { horsJeu, phaseCoup } from "./sim.js";

const NIV = {
  tranquille: { recul: 30, cadence: 34, garde: 0.12, rate: 0.35, vise: 0.55, agite: 0.5 },
  malin: { recul: 19, cadence: 17, garde: 0.34, rate: 0.14, vise: 0.8, agite: 0.3 },
  redoutable: { recul: 12, cadence: 9, garde: 0.6, rate: 0.04, vise: 1, agite: 0.18 }
};
export function creerBot(niveau, graine) {
  const N = NIV[niveau] || NIV.malin; let g = (graine | 0) || 7;
  const al = () => { let t = (g = (g + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const M = { x: 0, y: 0, sh: 0, ah: 0, repos: 0, menace: -1, cible: -1, change: 0, humeur: 1, sautRepos: 0 };
  const sousMoi = (E, f, x) => { let m = null; for (const p of E.plats) if (Math.abs(x - p.x) <= p.l + 0.1 && p.y <= f.y + 0.3 && (!m || p.y > m.y)) m = p; return m; };

  const foule = (E, i, k) => { let n = 0; E.F.forEach((o, m) => { if (m !== i && m !== k && !horsJeu(o) && Math.abs(o.x - E.F[k].x) < 2.4 && Math.abs(o.y - E.F[k].y) < 2.4) n++; }); return n; }; // un attroupement se laisse aux autres

  function penser(E, i) {
    const f = E.F[i], e = { x: 0, y: 0, s: 0, t: 0, a: 0, sh: false, ah: false, bh: false }, st = STYLE[f.style];
    if (M.repos > 0) M.repos--; if (M.sautRepos > 0) M.sautRepos--; if (M.sh > 0) { M.sh--; e.sh = true; } if (M.ah > 0) { M.ah--; e.bh = true; }
    const sauter = (long) => { if (M.sautRepos) return; e.s = 1; e.sh = true; M.sh = long ? 18 : 3; M.sautRepos = 12; };
    if (f.etat === "mer" || E.phase === "compte") return e;
    if (f.etat === "bouee") { if (f.t > 60 + (i * 7) % 30) e.x = f.x > 0 ? -1 : 1; return e; }
    // cible : la plus proche, avec une préférence pour les plus trempés
    if (--M.change <= 0 || M.cible < 0 || horsJeu(E.F[M.cible]) || E.F[M.cible].invul > 40) {
      let best = 1e9; M.cible = -1; M.change = 50 + Math.floor(al() * 60); M.humeur = al();
      E.F.forEach((h, k) => { if (k === i || horsJeu(h) || (E.equipes && h.eq === f.eq)) return; const d = Math.abs(h.x - f.x) + Math.abs(h.y - f.y) * 1.3 - h.trempe * 0.03 + al() * 3 + (h.invul > 0 ? 6 : 0) + foule(E, i, k) * 3.5; if (d < best) { best = d; M.cible = k; } });
    }
    const c = M.cible >= 0 ? E.F[M.cible] : null;
    if (f.etat === "mouette") { if (c) { e.x = Math.max(-1, Math.min(1, (c.x + c.vx * 0.5 - f.x) * 0.5)); if (Math.abs(c.x - f.x) < 1.2 && al() < 0.1 * N.vise) e.t = 1; } return e; }

    /* 1. au-dessus de l'eau : revenir */
    const sol = sousMoi(E, f, f.x);
    if (f.sol < 0 && !sol) {
      let p = null, dn = 1e9; for (const q of E.plats) { if (!q.dur && q.y > f.y + 1) continue; const d = Math.max(0, Math.abs(f.x - q.x) - q.l) + Math.max(0, q.y - f.y) * 0.7; if (d < dn) { dn = d; p = q; } }
      if (p) {
        e.x = f.x > p.x ? -1 : 1; const loin = Math.abs(f.x - p.x) - p.l, manque = p.y - f.y;
        if (f.etat === "libre" && al() > N.rate * 0.5) {
          if (f.vy < -1.5 && f.sauts > 0 && (manque > -2.2 || loin > 3)) sauter(true);
          else if (f.vy < 0 && f.sauts <= 0 && f.jet && manque > -0.4) { e.y = 1; e.x *= 0.5; e.t = 1; }
          else if (f.vy < 0 && f.sauts <= 0 && !f.jet && f.esq && loin > 0.8) { e.y = 0.55; e.a = 1; }
        }
      }
      return e;
    }
    if (f.etat !== "libre" && f.etat !== "garde" && f.etat !== "attaque") return e;

    /* 2. dangers : vague, houle, ammonite, cabine qui descend */
    const V = E.V, av = V.phase === "annonce" && V.t > 40;
    if (E.scene === "digue" && V.phase === "action" && f.sol >= 0 && f.y < 1.5 && Math.abs(V.x - f.x) < 5 && (f.x - V.x) * V.cote > 0 && al() < 0.5 - N.rate) { if (al() < 0.4) { e.a = 1; e.bh = true; M.ah = 25; } else sauter(true); return e; }
    if (E.scene === "toits" && V.phase !== "calme" && f.sol === V.qui && (av || V.t < 80)) { const p = E.plats[f.sol], d = f.sol === 0 ? 1 : f.sol === 3 ? -1 : f.x > p.x ? 1 : -1; e.x = d; if (Math.abs(f.x - p.x - d * p.l) < 0.9) sauter(true); return e; }
    for (const p of E.P) if ((p.type === "ammonite" || p.par !== i) && p.type !== "savon" && Math.abs(p.x - f.x) < 3.2 && Math.abs(p.y - f.y - 0.6) < 1.8 && (f.x - p.x) * p.vx > 0 && al() < N.garde * 0.35 && f.sol >= 0) { if (p.type === "ammonite") sauter(true); else { e.a = 1; e.bh = true; M.ah = 14; } return e; }

    /* 3. un adversaire arme un coup tout près : garde ou roulade, après un temps de réaction */
    if (f.sol >= 0 && f.etat === "libre") for (let k = 0; k < E.F.length; k++) {
      const h = E.F[k]; if (k === i || (E.equipes && h.eq === f.eq) || h.etat !== "attaque") continue; const q = phaseCoup(E, h); if (!q || q.p === "ap" || Math.abs(h.x - f.x) > 2.9 || Math.abs(h.y - f.y) > 2.4) continue;
      if (h.t >= Math.min(N.recul, 8 + N.recul * 0.5) && M.menace !== h.stats.coups * 10 + k) { M.menace = h.stats.coups * 10 + k; if (al() < N.garde * (f.trempe > 160 ? 1.35 : 1)) { e.a = 1; if (al() < 0.3) e.x = f.x > h.x === (Math.abs(f.x) < 8) ? 1 : -1; else { e.bh = true; M.ah = 16; } return e; } }
    }
    if (f.etat === "garde") return e;
    if (!c) { e.x = Math.abs(f.x) > 1 ? -Math.sign(f.x) * 0.5 : 0; return e; }

    /* 4. objets : ramasser ce qui est près, lancer ce qu'on tient */
    let but = c, objet = null; for (const o of E.O) { const d = Math.abs(o.x - f.x) + Math.abs(o.y - f.y) * 2; if (d < 5 && o.y < f.y + 3 && (!OBJETS[o.type].auto ? !f.objet : o.type !== "serviette" || f.trempe > 30) && Math.abs(c.x - f.x) > 2) { but = objet = o; break; } }
    if (objet && Math.abs(objet.x - f.x) < 1 && Math.abs(objet.y - f.y) < 1.2 && !OBJETS[objet.type].auto) { e.a = 1; return e; }
    const dx = c.x - f.x, dy = c.y - f.y, ad = Math.abs(dx), s = Math.sign(dx) || 1;
    if (f.objet && f.etat === "libre" && ad > 2 && ad < 8 && Math.abs(dy) < 1.6 && al() < 0.06 * N.vise) { e.x = s; e.a = 1; return e; }

    /* 5. taper */
    if (M.repos <= 0 && f.etat !== "garde" && c.invul < 10) {
      let coup = null; const px = Math.abs(dx + (c.vx - f.vx) * 0.12), ratee = al() < N.rate;
      if (f.sol >= 0) {
        if (st.lance && f.repos <= 0 && px > 2.6 && px < 8 && Math.abs(dy) < 1.3) coup = [0, 0];
        else if (px < 1.7 && Math.abs(dy) < 1) coup = c.trempe > 70 || al() < 0.3 ? (al() < 0.62 ? [s, 0] : [0, -1]) : al() < 0.7 ? [0, 0] : [0, -1];
        else if (px < 2.5 && Math.abs(dy) < 1) coup = [s, 0];
        else if (px < 1.2 && dy > 0.8 && dy < 2.7) coup = [0, 1];
      } else if (px < 1.9 && Math.abs(dy) < 1.3) coup = al() < (c.trempe > 60 ? 0.65 : 0.4) ? [s, 0] : [0, 0];
      else if (px < 1 && dy > 0.8 && dy < 2.6 && sol) coup = [0, 1];
      else if (px < 0.9 && dy < -0.6 && dy > -2.4 && sol) coup = [0, -1];
      if (coup && f.etat === "attaque") { if (f.coup === "neutre" && al() < 0.35 * N.vise) e.t = 1; return e; }
      if (coup) { M.repos = N.cadence + Math.floor(al() * N.cadence); if (!ratee) { e.x = coup[0]; e.y = coup[1]; e.t = 1; if (coup[0] === 0 && coup[1] === 0) f.sol >= 0 && (e.x = 0); return e; } }
    }
    if (f.etat === "attaque") return e;

    /* 6. se déplacer, sans marcher dans le vide */
    const bx = but.x - f.x, by = but.y - f.y; let mx = Math.abs(bx) > (objet ? 0.3 : 1.2) ? Math.sign(bx) : 0;
    if (!objet && M.humeur < N.agite * 0.5 && ad < 3.5) mx = -s; // recule un peu pour varier
    if (st.lance && !objet && ad < 4 && M.humeur < 0.45) mx = -s;
    if (!objet && M.humeur > 0.35 && foule(E, i, i) >= 2) mx = f.x > 0 ? -1 : 1; // trop de monde ici : il s'éloigne vers le milieu
    e.x = mx * (0.75 + 0.25 * N.vise);
    if (f.sol >= 0) {
      const p = E.plats[f.sol], bord = p.x + mx * p.l, d = (bord - f.x) * mx;
      if (mx && d < 1) { let q = null; for (const r of E.plats) if (r !== p && r.y < f.y + 2.9 && (r.x - f.x) * mx > 0 && Math.abs(r.x - f.x) - r.l < 5.5) q = r; const dessous = sousMoi(E, f, bord + mx * 1.2); if (q && !dessous) sauter(true); else if (!dessous) { e.x = d < 0.5 ? -mx * 0.6 : 0; } }
      if (by > 1.6 && Math.abs(bx) < 4.5 && al() < (objet || c.sol >= 0 ? 0.08 : 0.02)) sauter(true); // inutile de courir après quelqu'un qui retombe
      else if (by < -1.5 && !p.dur && al() < 0.12) { e.y = -1; e.s = 1; }
      else if (ad < 3.5 && al() < 0.012 * (st.air ? 2.2 : 1)) sauter(al() < 0.5);
    } else if (by > 1 && f.vy < 0 && f.sauts > 0 && al() < 0.1) sauter(true);
    return e;
  }
  return { penser, niveau };
}
