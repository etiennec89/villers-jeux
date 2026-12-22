// Visite en solo (visite.html) : un ami se promène au clavier et à la souris. La balade à plusieurs est dans balade.js (index.html).
// Adresse : ?perso=astrid  ?lieu=casino  ?heure=20.3  ?meteo=brume  ?fond=1 (survol)  ?qualite=0..3  ?nu=1 (sans interface)
import { creerVille, creerOmbres } from "./monde.js";
import { creerSuivi } from "./camera.js";
import { LIEUX, lieuDe } from "./plan.js";
import { sol } from "./terrain.js";
import { deplacer, degager } from "./collisions.js";
import { AMIS } from "../commun/amis.js";
import { creerModele, poserDebout, libererModele, aUnModele } from "../boum/persos.js";

const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), nombre = (k) => (q.has(k) && !isNaN(+q.get(k)) ? +q.get(k) : undefined);
if (q.get("nu")) document.body.classList.add("nu");
const fond = !!q.get("fond"), amis = AMIS.map((a) => a.id).filter((id) => aUnModele(id));
const opts = { fond, avance: (n, t) => { $("#jauge i").style.width = 100 * n / t + "%"; } }; if (nombre("qualite") !== undefined) { opts.qualite = nombre("qualite"); opts.auto = false; } if (nombre("maree") !== undefined) opts.maree = nombre("maree");
opts.heure = nombre("heure") ?? 13; opts.meteo = q.get("meteo") || "beau"; opts.reperes = !fond;
const ville = await creerVille($("#ville"), opts), suivi = creerSuivi(ville.camera), ombres = creerOmbres(ville.scene, 1);

const depart = lieuDe(q.get("lieu")) || lieuDe("eglise"), moi = { x: depart.x, z: depart.z, y: 0, ry: 0, vy: 0, phase: 0, marche: 0, rig: null }; degager(moi); moi.y = sol(moi.x, moi.z);
suivi.lacet = nombre("lacet") ?? (depart.id === "eglise" ? -Math.PI / 2 : 0.6); if (nombre("tangage") !== undefined) suivi.tangage = nombre("tangage");
if (depart.id === "eglise" && !q.get("lieu")) moi.x -= 8;
let choix = Math.max(0, amis.indexOf(q.get("perso"))); if (!q.has("perso")) choix = Math.floor(Math.random() * amis.length);
async function incarner(id) { const r = await creerModele(id, 0); if (!r) return; if (moi.rig) { ville.scene.remove(moi.rig.root); libererModele(moi.rig); } r.root.traverse((o) => { o.frustumCulled = false; o.castShadow = false; }); moi.rig = r; ville.scene.add(r.root); }
if (!fond) await incarner(amis[choix]);
$("#perso").onclick = (e) => { choix = (choix + 1) % amis.length; incarner(amis[choix]); e.target.blur(); };
document.querySelectorAll("[data-h]").forEach((b) => { b.onclick = () => { ville.heure(+b.dataset.h); document.querySelectorAll("[data-h]").forEach((c) => c.setAttribute("aria-pressed", c === b)); b.blur(); }; });

const T = {}; addEventListener("keydown", (e) => { T[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault(); $("#touches").classList.add("vu"); }); addEventListener("keyup", (e) => { T[e.code] = false; }); addEventListener("blur", () => { for (const k in T) T[k] = false; });
let souris = null; const c = $("#ville"); c.addEventListener("pointerdown", (e) => { souris = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); }); c.addEventListener("pointerup", () => { souris = null; });
c.addEventListener("pointermove", (e) => { if (!souris) return; suivi.lacet -= (e.clientX - souris[0]) * 0.005; suivi.tangage = Math.min(1.2, Math.max(-0.12, suivi.tangage + (e.clientY - souris[1]) * 0.004)); souris = [e.clientX, e.clientY]; });
c.addEventListener("wheel", (e) => { suivi.distance = Math.min(24, Math.max(3, suivi.distance + e.deltaY * 0.01)); }, { passive: true });
window.VILLERS_ETAT = () => "salle";

let ici = null; function lieuProche() { const l = LIEUX.find((l) => Math.hypot(l.x - moi.x, l.z - moi.z) < l.r + 1.5) || null; if (l !== ici) { ici = l; if (l) $("#lieu").textContent = l.nom; $("#lieu").classList.toggle("vu", !!l); if (l && l.id === "eglise") ville.sonner(); } ville.portail(l && l.id === "eglise"); }
function avancer(dt) {
  const u = (T.ArrowRight || T.KeyD ? 1 : 0) - (T.ArrowLeft || T.KeyA ? 1 : 0), v = (T.ArrowDown || T.KeyS ? 1 : 0) - (T.ArrowUp || T.KeyW ? 1 : 0), l = Math.hypot(u, v);
  if (l) { const s = Math.sin(suivi.lacet), k = Math.cos(suivi.lacet), dx = (u * k + v * s) / l, dz = (-u * s + v * k) / l, vit = (T.ShiftLeft || T.ShiftRight ? 8.5 : 5) * dt; deplacer(moi, dx * vit, dz * vit, 0.35); const a = Math.atan2(-dz, dx); let d = a - moi.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); moi.ry += d * Math.min(1, dt * 12); if (!souris) suivi.lacet -= u / l * dt * 0.9; }
  moi.marche += ((l ? 1 : 0) - moi.marche) * Math.min(1, dt * 10); moi.phase += dt * (T.ShiftLeft ? 14 : 9.5) * (l ? 1 : 0);
  const s = sol(moi.x, moi.z); if (moi.y > s + 0.3) { moi.vy -= 20 * dt; moi.y = Math.max(s, moi.y + moi.vy * dt); } else { moi.vy = 0; moi.y += (s - moi.y) * Math.min(1, dt * 18); }
  if (moi.rig) { moi.rig.root.position.set(moi.x, moi.y + moi.rig.piedY, moi.z); moi.rig.root.rotation.y = moi.ry; poserDebout(moi.rig, { marche: moi.marche, phaseMarche: moi.phase }, dt); }
  ombres.poser(0, moi.x, moi.z, 0.55); suivi.maj(dt, moi); lieuProche();
}
let avant = performance.now(), fige = false; function image(n) { requestAnimationFrame(image); const dt = Math.min(0.05, (n - avant) / 1000); avant = n; if (fige) return; if (!fond) avancer(dt); ville.maj(dt); ville.dessiner(); }
$("#charge").classList.add("fini"); requestAnimationFrame(image);
// crochets de test : VV.vue([x, y, z], [x, y, z]) fige une vue ; VV.mesurer(n) donne le temps moyen d'une image
window.VV = { ville, moi, suivi, T, pret: true, vue(p, r, fov) { fige = true; const k = ville.camera; if (fov) { k.fov = fov; k.updateProjectionMatrix(); } k.position.set(...p); k.lookAt(...r); ville.maj(0.016); ville.dessiner(); ville.dessiner(); return ville.infos(); }, reprendre() { fige = false; },
  mesurer(n = 30) { const g = ville.renderer.getContext(), px = new Uint8Array(4); const fin = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); ville.dessiner(); fin(); const t = performance.now(); for (let i = 0; i < n; i++) { ville.maj(0.016); ville.dessiner(); } fin(); return +((performance.now() - t) / n).toFixed(2); } };
