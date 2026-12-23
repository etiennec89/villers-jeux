// Capture d'écran et évaluation JS dans un Chrome sans interface (protocole DevTools), sans dépendance.
// node outils/capture.mjs <url> <secondes> <sortie.png> [expression JS] [largeur] [hauteur] [mobile]
// ex. : node outils/capture.mjs "http://127.0.0.1:8765/boum/index.html?demo=20" 12 demo.png "VB.S.etat.bombes.length"
// Chrome est cherché à l'emplacement Windows standard ; sinon, donner son chemin dans la variable CHROME.
import { spawn } from "node:child_process"; import { attendreMemoire, basse, portChrome, NAVIGATEUR } from "./menager.mjs";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os"; import { join } from "node:path";
const [url, secs = "6", out = "shot.png", expr = "", W = "1600", H = "900", mobile = ""] = process.argv.slice(2);
const prof = mkdtempSync(join(tmpdir(), "vbcdp-"));
await attendreMemoire();
const ch = spawn(NAVIGATEUR, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${prof}`, "--no-first-run", "--disable-sync", "--disable-extensions", "--disable-features=msImplicitSignin", ...(process.env.GPU ? ["--ignore-gpu-blocklist", "--enable-gpu"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]), "--autoplay-policy=no-user-gesture-required", `--window-size=${W},${H}`, "about:blank"], { stdio: "ignore" });
basse(ch); const port = await portChrome(prof);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ver; for (let i = 0; i < 50; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; } catch { await wait(200); } }
const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pend = {};
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data);
  if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
  if (m.method === "Runtime.exceptionThrown") console.log("EXCEPTION:", m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type)) console.log("CONSOLE", m.params.type, m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
await send("Runtime.enable"); await send("Page.enable");
if (mobile) await send("Emulation.setDeviceMetricsOverride", { width: +W, height: +H, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url });
await wait(+secs * 1000);
if (expr) { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); console.log("EVAL:", JSON.stringify(r.result?.result?.value ?? r.result)); }
const shot = await send("Page.captureScreenshot", { format: "png" });
writeFileSync(out, Buffer.from(shot.result.data, "base64"));
console.log("capture:", out);
ws.close(); ch.kill();
process.exit(0);
