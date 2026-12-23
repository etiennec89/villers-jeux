// Petit pilote Chrome sans interface (protocole DevTools) partagé par les tests e2e de Villers Boum !
// Pas de dépendance : Node 22+ (fetch et WebSocket intégrés). Chrome : variable CHROME ou emplacement Windows standard.
import { spawn } from "node:child_process"; import { attendreMemoire, basse, portChrome, NAVIGATEUR } from "./menager.mjs"; import { writeFileSync, mkdtempSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const procs = [];
export function fermerTout() { procs.forEach((p) => { try { p.kill(); } catch { /* */ } }); procs.length = 0; }
process.on("exit", fermerTout);

/* ouvre une page. opt : { mobile: true (844×390 tactile), nom, dir (captures), argsChrome } */
export async function page(url, opt = {}) {
  const prof = mkdtempSync(join(tmpdir(), "vbe2e-"));
  await attendreMemoire();
  const proc = spawn(NAVIGATEUR,
    ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${prof}`, ...(process.env.GPU ? ["--ignore-gpu-blocklist", "--enable-gpu"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
      "--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-extensions", "--disable-component-extensions-with-background-pages", "--disable-default-apps", "--disable-features=msImplicitSignin,msEdgeSignInOnFirstRun,msEdgeWelcomePage", // Edge se connecterait au compte Windows et ouvrirait les pages de ses extensions par-dessus le jeu
      "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--window-size=1600,900", ...(opt.argsChrome || []), "about:blank"], { stdio: "ignore" });
  procs.push(proc); basse(proc); const port = await portChrome(prof);
  for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${port}/json/version`); break; } catch { await wait(200); } }
  const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page");
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener("open", r));
  let id = 0; const pend = {}; const nom = opt.nom || (opt.mobile ? "TEL" : "TV"); const erreurs = [];
  ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m.result); delete pend[m.id]; }
    if (m.method === "Runtime.exceptionThrown") { const s = m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text; erreurs.push(s); console.log(nom, "EXCEPTION:", s); }
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") { const s = m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 200); if (!/ERR_|Failed to load resource|favicon/.test(s)) console.log(nom, "ERREUR", s); } });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  await send("Runtime.enable"); await send("Page.enable");
  if (opt.mobile) { await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: opt.dsf || 2, mobile: true }); await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }); }
  if (opt.init) await send("Page.addScriptToEvaluateOnNewDocument", { source: opt.init });
  await send("Page.navigate", { url });
  const ev = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.value;
  const shot = async (f) => writeFileSync(join(opt.dir || ".", f), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
  const toucher = (type, pts) => send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i })) });
  const souris = (type, x, y) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
  return { ev, shot, send, toucher, souris, erreurs, nom, proc, port, fermer: () => { try { ws.close(); proc.kill(); } catch { /* */ } try { rmSync(prof, { recursive: true, force: true }); } catch { /* */ } } };
}
