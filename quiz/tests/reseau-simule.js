/* Réseau et horloges simulés, en temps virtuel (rien n'attend vraiment) : pour juger commun/horloge.js sans téléphone. */
import { creerArbitre, creerHorloge } from "../../commun/horloge.js";

export function hasard(graine) { let a = graine >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function monde(graine = 1) {
  let t = 0, n = 0; const file = [], rnd = hasard(graine);
  const apres = (f, ms) => { const x = { t: t + Math.max(0, ms), n: n++, f }; file.push(x); return x; };
  const annuler = (x) => { if (x) x.f = null; };
  const avancer = (ms) => { const fin = t + ms; for (;;) { let k = -1; for (let i = 0; i < file.length; i++) if (file[i].t <= fin && (k < 0 || file[i].t < file[k].t || (file[i].t === file[k].t && file[i].n < file[k].n))) k = i; if (k < 0) break; const x = file.splice(k, 1)[0]; t = x.t; if (x.f) x.f(); } t = fin; };
  /* une horloge locale : décalée, et qui dérive de ppm millionièmes */
  const horloge = (decalage = 0, ppm = 0) => ({ maintenant: () => decalage + t * (1 + ppm * 1e-6), apres, annuler });

  /* profil : { aller, retour (ms), gigue (moyenne d'un retard exponentiel), perte (0..1), ppm, decalage } */
  function soiree(profils, opt = {}) {
    const tels = profils.map((p, i) => ({ cle: "t" + i, type: "tel", connecte: true, p, recu: null }));
    const trajet = (base, p) => base + (p.gigue ? -Math.log(1 - rnd()) * p.gigue : 0);
    const salle = { envoyer(j, m) { const c = JSON.stringify(m); if (rnd() < (j.p.perte || 0)) return; apres(() => j.recu && j.recu(JSON.parse(c)), trajet(j.p.retour, j.p)); } };
    const temps = horloge(5000), arbitre = creerArbitre(salle, { temps, ...opt });
    for (const j of tels) {
      const h = horloge(j.p.decalage ?? Math.floor(rnd() * 1e7), j.p.ppm || 0); j.temps = h;
      j.brancher = () => { j.h = creerHorloge((m) => { const c = JSON.stringify(m); if (rnd() < (j.p.perte || 0)) return; apres(() => arbitre.message(j, JSON.parse(c)), trajet(j.p.aller, j.p)); }, (f) => { j.recu = f; }, { temps: h }); };
      j.brancher();
      j.erreur = () => j.h.maintenant() - temps.maintenant();
    }
    return { tels, arbitre, temps };
  }
  return { apres, avancer, rnd, soiree, maintenant: () => t };
}
