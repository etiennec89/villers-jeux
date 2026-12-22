// Pilote de test : UN seul Chrome sans interface, une fenêtre par appareil (télé, téléphones), sur le serveur local du dépôt
// (serveur/serveur.mjs, port libre). Rien ne passe par Supabase. Sans dépendance (Node 22+). Chrome : variable CHROME.
// Vraie carte graphique par défaut ; LOGICIEL=1 pour le rendu logiciel (deux fois plus lent, à éviter pour les épreuves chronométrées).
//   const l = await lancer();  const tv = await l.page("commun/kit/demo.html", { w: 1920, h: 1080 });  const tel = await l.page("…?r=ABCD&j=1", { mobile: true });
//   lancer({ onglets: true }) : sans serveur local ni Supabase, les fenêtres se parlent par BroadcastChannel (transport de secours de net2.js).
//   tv.ev(js)  tv.attendre(js, ms)  tv.shot(chemin)  tel.toucher("touchStart", [{ x, y, id }])  tel.clic(css)  l.fermer()
// Chaque téléphone met ?j=<n> : identité séparée (commun/manette-kit.js).
import { spawn } from "node:child_process"; import { mkdtempSync, rmSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { creerServeur } from "../../../serveur/serveur.mjs";
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function relier(url) { // protocole DevTools
  const ws = new WebSocket(url), pend = new Map(), ecoute = []; let id = 0;
  ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || { erreur: m.error }); pend.delete(m.id); } else ecoute.forEach((f) => f(m)); });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  return new Promise((ok) => ws.addEventListener("open", () => ok({ send, ecoute, ws })));
}
export async function lancer(opt = {}) {
  const serveur = await creerServeur({ port: 0, hote: "127.0.0.1" }), base = serveur.url, prof = mkdtempSync(join(tmpdir(), "vkit-"));
  const proc = spawn(process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + prof, ...(process.env.LOGICIEL ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--ignore-gpu-blocklist", "--enable-gpu"]),
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--no-first-run", "--window-size=1920,1080", ...(opt.args || []), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const nav = await relier(await new Promise((ok, ko) => { let t = ""; proc.stderr.on("data", (d) => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) ok(m[0]); }); setTimeout(() => ko(new Error("Chrome ne démarre pas")), 15000); }));
  const port = new URL(nav.ws.url).port, erreurs = [];
  async function page(chemin, o = {}) {
    const nom = o.nom || (o.mobile ? "TEL" : "TV"), { targetId } = await nav.send("Target.createTarget", { url: "about:blank", newWindow: true, width: o.w || 1920, height: o.h || 1080 });
    const c = await relier(`ws://127.0.0.1:${port}/devtools/page/${targetId}`), send = c.send;
    c.ecoute.push((m) => {
      if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails; erreurs.push(nom + " : " + (d.exception?.description || d.text)); }
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") erreurs.push(nom + " : " + m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300));
    });
    await send("Runtime.enable"); await send("Page.enable");
    const taille = (w, h) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: o.dsf || (o.mobile ? 2 : 1), mobile: !!o.mobile });
    await taille(o.w || (o.mobile ? 390 : 1920), o.h || (o.mobile ? 844 : 1080));
    if (o.mobile) await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    if (o.mouvementReduit) await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    const bloquer = [...(o.bloquer || []), ...(opt.onglets ? ["*/api/villers*"] : [])];
    if (bloquer.length) { await send("Network.enable"); await send("Network.setBlockedURLs", { urls: bloquer }); }
    if (opt.onglets) await send("Page.addScriptToEvaluateOnNewDocument", { source: `Object.defineProperty(window, "CONFIG", { value: {}, writable: false })` }); // config.js ne peut pas la remplacer
    if (o.init) await send("Page.addScriptToEvaluateOnNewDocument", { source: o.init });
    await send("Page.navigate", { url: /^http/.test(chemin) ? chemin : base + chemin });
    const ev = async (x) => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(nom + " : " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) + "\n  dans " + x.slice(0, 160)); return r.result?.value; };
    const attendre = async (x, ms = 10000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(x).catch(() => false)) return Date.now() - t0; await wait(50); } return false; };
    const toucher = (type, pts) => send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i })) });
    return { nom, ev, send, attendre, taille, toucher, recharger: () => send("Page.reload"),
      clic: async (css) => { // vrai toucher au centre de l'élément (vérifie donc qu'il n'est pas masqué)
        const p = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)}); if(!e) return null; e.scrollIntoView({block:"center"}); const r=e.getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}})()`); if (!p) throw new Error(nom + " : introuvable " + css);
        if (o.mobile) { await toucher("touchStart", [p]); await toucher("touchEnd", []); } else for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", clickCount: 1 }); await wait(60); },
      touche: async (code, key, vk) => { for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, code, key: key || code, windowsVirtualKeyCode: vk || 0 }); await wait(60); },
      ecrire: (t) => send("Input.insertText", { text: t }),
      shot: async (f) => writeFileSync(f, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64")),
      fermer: () => nav.send("Target.closeTarget", { targetId }) };
  }
  return { page, erreurs, base, serveur, async fermer() { await Promise.race([nav.send("Browser.close"), wait(2000)]); try { proc.kill(); } catch { /* */ } await serveur.fermer(); for (let i = 0; i < 10; i++) try { rmSync(prof, { recursive: true, force: true }); break; } catch { await wait(200); } } };
}
