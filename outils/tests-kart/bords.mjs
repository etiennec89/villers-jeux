// Le kart collé à chaque bord, tout le long du circuit : la caméra le voit-elle toujours ? (les robots longent rarement les murs, kt52 ne le dit pas)
// Usage : GPU=1 node bords.mjs [circuits] [pas en mètres]     SORTIE=dossier : une photo des trois pires endroits.
// « caches » = kart caché. Un point isolé = un poteau franchi, sans gravité ; plusieurs points de suite = un store, un talus ou une enseigne à reculer.
import { ouvrir, wait, args, pistes, kart } from "./outil.mjs"; import DECOUPE from "./decoupe.js";
const nav = await ouvrir(), tv = await kart(nav, { l: 1280, h: 720 }); await tv.ev(() => { window.VK_autopilot = true; window.VK_sansBaisse = true; }); await tv.ev(`(() => { ${DECOUPE} })()`);
for (const t of pistes(args[0])) {
  await tv.ev((t) => VK_modeles(t).then(() => 1), t); await tv.ev((t) => { VK.track = t; VK_start(true); }, t); await tv.attendre(() => !VK.loading, undefined, 60000);
  const r = await tv.ev((pas) => {
    VK_sim(6); VK.pause = true; VK_scene.updateMatrixWorld(true); const T = VK.T, k = VK.karts.find((q) => q.human === 0), v = VK_views.find((q) => q.k === k), V3 = VK_THREE.Vector3, rc = new VK_THREE.Raycaster();
    let objs = []; T.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible && !(o.material && o.material.transparent)) objs.push(o); }); objs = VK_decoupe(objs);
    window.VK_poser = (s, sg, psi = 0) => { const s0 = T.wrapS(s); Object.assign(k, { s: s0, dist: s, d: sg * (T.BARAt(s0, sg) - 1.25), psi, v: 28, h: 0, air: false, spin: 0, boost: 0, rocket: 0, driftDir: 0, fall: 0, finished: false }); k.vh = 0; const p = T.posAt(s0, k.d, 0); k.x = p.x; k.y = p.y; k.z = p.z; const f = T.frame(s0); if (k.T && k.T.copy) k.T.copy(f.T); v.off.copy(f.T).multiplyScalar(-10).addScaledVector(f.U, 4); v.haut = null; v.psi0 = 0; v.leve = 0; for (let i = 0; i < 4; i++) VK_cameraFor(v, 5); return f; };
    const l = []; let n = 0; for (let s = 12; s < T.LL - 12; s += pas) for (const sg of [-1, 1]) for (const psi of [0, -0.35 * sg]) { if (T.gapAt && T.gapAt(s) || T.plage && T.plage(s, sg * T.BARAt(s))) continue; const f = VK_poser(s, sg, psi), c = v.cam.position; let vus = 0, qui = null; n++;
      for (const [x, y, z] of [[0, 1.3, 0], [0, 2.4, 0], [-1.6, 0.8, 0.8], [-1.6, 0.8, -0.8]]) { const p = new V3(k.x, k.y, k.z).addScaledVector(f.T, x).addScaledVector(f.U, y).addScaledVector(f.R, z), d = p.sub(c), L = d.length(); rc.set(c, d.normalize()); rc.far = L - 0.9; const h = rc.intersectObjects(objs, false)[0]; if (!h) vus++; else qui = qui || [+h.distance.toFixed(1), h.object.geometry.type, [h.point.x, h.point.y, h.point.z].map((q) => +q.toFixed(1))]; }
      if (vus < 4) l.push([Math.round(s), sg, vus, psi, ...qui]); }
    return { id: T.def.id, points: n, caches: l.filter((x) => x[2] < 2).length, genes: l.filter((x) => x[2] >= 2).length, l: l.sort((a, b) => a[2] - b[2]) }; }, +(args[1] || 4));
  console.log(JSON.stringify({ ...r, l: r.l.slice(0, 14) }));
  if (process.env.SORTIE) for (const [s, sg, , psi] of r.l.slice(0, 3)) { await tv.ev(([s, sg, psi]) => { window.VK_poser(s, sg, psi); VK.pause = false; }, [s, sg, psi]); await wait(50); await tv.ev(() => { VK.pause = true; }); await wait(60); await tv.photo(`bord_${r.id}_${s}_${sg}.jpg`); }
}
await nav.fermer(); process.exit(0);
