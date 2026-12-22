// Ce que l'on ramasse : médaillons à lettre et coffre de la chasse, ammonites de la collection.
import * as THREE from "../kart/vendor/three.module.min.js";
import { geometrie, matiere } from "./foule.js";
import { sol } from "./terrain.js";

const TITRE = "'Luckiest Guy','Baloo 2','Arial Rounded MT Bold','Segoe UI Black','Arial Black',sans-serif";
function piece(lettre, couleur) {
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"); x.fillStyle = "#ffcf4a"; x.fillRect(0, 0, 256, 256); x.strokeStyle = couleur; x.lineWidth = 22; x.beginPath(); x.arc(128, 128, 104, 0, 7); x.stroke(); x.fillStyle = "#7a4a00"; x.font = `150px ${TITRE}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(lettre || "★", 128, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const face = new THREE.MeshLambertMaterial({ map: t, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.35 }), tranche = new THREE.MeshLambertMaterial({ color: "#d99a12", emissive: "#5a3c00" }), g = new THREE.Group();
  const bord = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 36, 1, true).rotateX(Math.PI / 2), tranche); g.add(bord); for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.5, 36), face); f.position.z = s * 0.06; if (s < 0) f.rotation.y = Math.PI; g.add(f); } return g;
}
function halo(couleur) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 5, 24, 1, true).translate(0, 2.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(couleur) } }, vertexShader: "varying float h; void main() { h = position.y / 5.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying float h; uniform vec3 c; void main() { gl_FragColor = vec4(c, 0.5 * pow(1.0 - h, 1.6)); }" })); m.renderOrder = 6; return m; }
function coffre() {
  const g = new THREE.Group(), M = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e }), b = (l, h, p, x, y, z, m, dans = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), m); o.position.set(x, y, z); dans.add(o); return o; }, bois = M("#8f5a2c"), fer = M("#d9a321", 0.12), noir = M("#4a2d15");
  b(1.5, 0.08, 0.95, 0, 0.04, 0, bois); for (const z of [-0.44, 0.44]) b(1.5, 0.66, 0.08, 0, 0.37, z, bois); for (const x of [-0.71, 0.71]) b(0.08, 0.66, 0.95, x, 0.37, 0, bois); for (const x of [-0.5, 0.5]) b(0.12, 0.7, 1.0, x, 0.37, 0, fer);
  const tas = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 8, 0, 6.3, 0, 1.5).scale(1, 0.42, 0.62).translate(0, 0.5, 0), M("#ffd23f", 0.5)); g.add(tas);
  const couv = new THREE.Group(); couv.position.set(0, 0.7, -0.46); g.add(couv); const dos = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 1.5, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0, 0.46), M("#8f5a2c")); dos.material.side = THREE.DoubleSide; couv.add(dos); for (const x of [-0.5, 0.5]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.495, 0.495, 0.12, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, 0, 0.46), fer); couv.add(f); } b(0.26, 0.3, 0.08, 0, -0.02, 0.95, fer, couv); b(0.07, 0.12, 0.03, 0, -0.04, 1.0, noir, couv);
  g.userData.couvercle = couv; return g;
}

export function creerTresors(scene) {
  let t = 0; const poses = new Map();   // cle → { o, h, base, ouvert }
  function retirer(cle) { const p = poses.get(cle); if (p) { scene.remove(p.o); p.o.traverse((x) => { if (x.isMesh) { x.geometry.dispose(); const m = x.material; if (m.map) m.map.dispose(); m.dispose(); } }); poses.delete(cle); } }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(); let maille = null, liste = [], vues = new Set(), partie = null;
  return {
    retirer, viderChasse() { for (const k of [...poses.keys()]) retirer(k); },
    medaillon(cle, p, lettre, couleur) { const s = cle + "|" + p.x + "|" + p.z; if (poses.get(cle)?.s === s) return; retirer(cle); const o = new THREE.Group(), d = piece(lettre, couleur), h = halo("#ffe08a"); d.position.y = 1.25; o.add(d, h); o.position.set(p.x, sol(p.x, p.z), p.z); o.visible = false; scene.add(o); poses.set(cle, { o, d, s, p, pres: 0 }); },
    coffre(cle, p, couleur) { if (poses.get(cle)?.coffre) return; retirer(cle); const o = new THREE.Group(), d = coffre(), h = halo(couleur); o.add(d, h); o.position.set(p.x, sol(p.x, p.z), p.z); scene.add(o); poses.set(cle, { o, d, p, coffre: true, ouvert: 0, vise: 0 }); },
    ouvrir(cle) { const p = poses.get(cle); if (p) p.vise = 1; },
        async ammonites(l, trouvees) { liste = l; vues = new Set(trouvees); if (!maille) { const g = await geometrie("ammonite"); maille = new THREE.InstancedMesh(g, matiere(), l.length); maille.frustumCulled = false; maille.name = "ammonites"; scene.add(maille); } },
    prendre(id) { vues.add(id); partie = { id, a: 0 }; },
    /** visible(cle, point) : un médaillon ne se montre qu'à celui qui approche ; pres(point) : on ne dessine que les ammonites voisines d'un joueur. */
    maj(dt, visible, pres = () => true) {
      t += dt; for (const [cle, p] of poses) { if (p.coffre) { p.ouvert += (p.vise - p.ouvert) * Math.min(1, dt * 3); p.d.userData.couvercle.rotation.x = -p.ouvert * 1.9; } else { const v = visible ? visible(cle, p.p) : true; p.pres += ((v ? 1 : 0) - p.pres) * Math.min(1, dt * 5); p.o.visible = p.pres > 0.02; p.d.scale.setScalar(Math.max(0.01, p.pres) * 1.15); p.d.rotation.y = t * 1.7; p.d.position.y = 1.25 + Math.sin(t * 2.2) * 0.12; } }
      if (partie) { partie.a += dt * 1.5; if (partie.a > 1) partie = null; }
      if (maille) { let n = 0; liste.forEach((a, i) => { if (!pres(a)) return; const pr = partie && partie.id === a.id, e = vues.has(a.id) && !pr ? 0 : 0.3 * (pr ? 1 - partie.a : 1); if (!e) return; maille.setMatrixAt(n++, M.compose(P.set(a.x, sol(a.x, a.z) + 0.12 + (pr ? partie.a * 2.4 : Math.abs(Math.sin(t * 1.6 + i)) * 0.12), a.z), Q.setFromEuler(E.set(0, t * (pr ? 9 : 0.9) + i, 0)), S.setScalar(e))); }); maille.count = n; maille.instanceMatrix.needsUpdate = true; }
    }
  };
}
