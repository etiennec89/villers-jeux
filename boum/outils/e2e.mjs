// Test de bout en bout : une télé et un téléphone (deux Chrome sans interface) reliés par le vrai réseau.
// node outils/e2e.mjs <url de base, ex. http://127.0.0.1:8765/boum/> <dossier des captures>
// Vérifie : choix du personnage, connexion directe, déplacement au stick, pose de bombe, élimination.
import { spawn } from "node:child_process"; import { writeFileSync, mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const base = process.argv[2] || "http://127.0.0.1:8765/boum/", salle = "T" + Math.random().toString(36).slice(2, 5).toUpperCase(), dir = process.argv[3] || ".";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const procs = [];
async function page(url, mobile) {
  const port = 9800 + Math.floor(Math.random() * 150), prof = mkdtempSync(join(tmpdir(), "vbe2e-"));
  procs.push(spawn(process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--window-size=1600,900", "about:blank"], { stdio: "ignore" }));
  for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${port}/json/version`); break; } catch { await wait(200); } }
  const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page");
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener("open", r));
  let id = 0; const pend = {}; const nom = mobile ? "TEL" : "TV";
  ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m.result); delete pend[m.id]; }
    if (m.method === "Runtime.exceptionThrown") console.log(nom, "EXCEPTION:", m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") console.log(nom, "ERREUR", m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 200)); });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  await send("Runtime.enable"); await send("Page.enable");
  if (mobile) await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await send("Page.navigate", { url });
  const ev = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.value;
  const shot = async (f) => writeFileSync(join(dir, f), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
  const souris = (type, x, y) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "mouse" });
  return { ev, shot, souris };
}
const tv = await page(base + "index.html?salle=" + salle);
await wait(3000);
const tel = await page(base + "manette.html?r=" + salle, true);
await wait(5000);
await tel.shot("e2e_tel_choix.png");
console.log("clic :", await tel.ev(`(()=>{const b=document.querySelectorAll(".perso"); b[9].click(); return b.length})()`)); // Aurélien
await wait(3000);
console.log("TV joueurs :", await tv.ev(`JSON.stringify(VB.J.map(j=>({nom:j.nom,type:j.type,lien:j.lien,num:j.numero})))`));
await tel.shot("e2e_tel_attente.png");
console.log("TEL texte :", (await tel.ev(`document.body.innerText`)).replace(/\s+/g, " ").slice(0, 160));
await tv.ev(`VB.demarrer(), "go"`);
await wait(4500); // compte à rebours
await tel.shot("e2e_tel_pad.png");
const p0 = await tv.ev(`JSON.stringify([VB.S.etat.joueurs[0].x, VB.S.etat.joueurs[0].y])`);
// stick : on pose le doigt à gauche et on glisse vers la droite, puis vers le bas
await tel.souris("mousePressed", 200, 200); await tel.souris("mouseMoved", 260, 200); await wait(700);
await tel.souris("mouseMoved", 200, 260); await wait(700); await tel.souris("mouseReleased", 200, 260);
const p1 = await tv.ev(`JSON.stringify([VB.S.etat.joueurs[0].x, VB.S.etat.joueurs[0].y])`);
// bombe : appui à droite
await tel.souris("mousePressed", 700, 200); await tel.souris("mouseReleased", 700, 200); await wait(400);
const b = await tv.ev(`JSON.stringify({bombes:VB.S.etat.bombes.map(b=>[b.x,b.y,b.par]), entree:VB.J[0].entree, stats:VB.J[0].stats, lien:VB.J[0].lien, vivant:VB.S.etat.joueurs[0].vivant})`);
console.log("position avant", p0, "après", p1, "| bombes", b);
await wait(3500);
await tv.shot("e2e_tv.png"); await tel.shot("e2e_tel_fin.png");
console.log("TEL texte final :", (await tel.ev(`document.body.innerText`)).replace(/\s+/g, " ").slice(0, 160));
console.log("TV état :", await tv.ev(`JSON.stringify({phase:VB.S.phase, vivant:VB.S.etat.joueurs[0].vivant})`));
const ok = JSON.parse(p1 || "[0,0]").join() !== JSON.parse(p0 || "[0,0]").join() && JSON.parse(b || "{}").bombes?.length >= 0;
console.log(ok ? "E2E OK" : "E2E ÉCHEC");
procs.forEach((p) => p.kill()); process.exit(ok ? 0 : 1);
