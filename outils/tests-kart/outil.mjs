// Outils communs aux tests du kart et de l'atelier : un serveur de fichiers, un seul Chrome, plusieurs onglets
// (la télé et les téléphones se parlent par BroadcastChannel, donc dans le même Chrome), sans playwright.
//   import { ouvrir, wait, args } from "./outil.mjs";
//   const nav = await ouvrir();                       // GPU=1 devant la commande : vraie carte graphique
//   const tv = await nav.onglet("kart/", { l: 1280, h: 720 });
//   await tv.ev((n) => VK_want(n), 2);  await tv.clic("button.on");  await tv.photo("tv.png");  await nav.fermer();
// La config Supabase du dépôt n'est jamais utilisée : window.CONFIG vaut {} dans tous les onglets (mode local).
// SORTIE = dossier des captures (par défaut : dossier temporaire « villers-tests-kart »). RACINE = autre copie du site à tester.
import { page, wait, fermerTout } from "../../boum/outils/chrome.mjs";
import { spawn } from "node:child_process"; import { mkdirSync, readFileSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join, resolve } from "node:path"; import { fileURLToPath } from "node:url";
export { wait };
const ICI = fileURLToPath(new URL(".", import.meta.url));
export const RACINE = resolve(process.env.RACINE || join(ICI, "../.."));
export const SORTIE = resolve(process.env.SORTIE || join(tmpdir(), "villers-tests-kart")); mkdirSync(SORTIE, { recursive: true });
export const args = process.argv.slice(2);
const SANS_SUPABASE = "Object.defineProperty(window, 'CONFIG', { get: () => ({}), set() {} });";

async function serveur() { // un port libre pour chaque test : plusieurs tests peuvent tourner ensemble
  for (let essai = 0; essai < 8; essai++) {
    const port = 18000 + Math.floor(Math.random() * 4000), p = spawn(process.execPath, [join(ICI, "../../boum/outils/serveur.mjs"), String(port), RACINE], { stdio: ["ignore", "pipe", "ignore"] });
    const ok = await new Promise((r) => { p.stdout.once("data", () => r(true)); p.once("exit", () => r(false)); setTimeout(() => r(false), 5000); });
    if (ok) return { port, stop: () => p.kill() }; p.kill();
  }
  throw new Error("aucun port libre pour le serveur de test");
}
const enTexte = (f, a) => (typeof f === "function" ? `(${f})(${a === undefined ? "" : JSON.stringify(a)})` : f);

export async function ouvrir(opt = {}) {
  const srv = await serveur(), base = `http://127.0.0.1:${srv.port}/`;
  const P0 = await page("about:blank", { nom: "0", argsChrome: ["--autoplay-policy=no-user-gesture-required", "--mute-audio", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--disable-background-timer-throttling", ...(process.env.CARTE === "forte" ? ["--force_high_performance_gpu"] : []), ...(process.env.SANS_VSYNC ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"] : []), ...(opt.argsChrome || [])] });
  const portC = P0.port;
  const onglets = [], erreurs = [];
  async function onglet(url, o = {}) {
    const t = await (await fetch(`http://127.0.0.1:${portC}/json/new?about:blank`, { method: "PUT" })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener("open", r));
    let id = 0; const pend = {}, nom = o.nom || (o.mobile ? "TEL" : "TV");
    ws.addEventListener("message", (e) => { const m = JSON.parse(e.data);
      if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
      const note = (s) => { erreurs.push(nom + " " + s); if (!o.muet) console.log(nom, s); };
      if (m.method === "Runtime.exceptionThrown") note("EXCEPTION " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") { const s = m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300); if (!/ERR_|Failed to load|favicon/.test(s)) note("ERREUR " + s); } });
    const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
    await send("Runtime.enable"); await send("Page.enable"); await send("Emulation.setFocusEmulationEnabled", { enabled: true }); // chaque onglet se croit au premier plan
    const taille = (l, h, mobile = !!o.mobile) => send("Emulation.setDeviceMetricsOverride", { width: l, height: h, deviceScaleFactor: o.dsf || (mobile ? 2 : 1), mobile });
    await taille(o.l || (o.mobile ? 844 : 1280), o.h || (o.mobile ? 390 : 720));
    if (o.mobile) await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    await send("Page.addScriptToEvaluateOnNewDocument", { source: SANS_SUPABASE + (o.init || "") });
    const ev = async (f, a) => { const r = (await send("Runtime.evaluate", { expression: enTexte(f, a), returnByValue: true, awaitPromise: true })).result;
      if (r?.exceptionDetails) throw new Error(nom + " : " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r?.result?.value; };
    const attendre = async (f, a, ms = 20000) => { const t0 = Date.now(); for (;;) { let v; try { v = await ev(f, a); } catch { /* page en cours de chargement */ } if (v) return v; if (Date.now() - t0 > ms) throw new Error(nom + " : délai dépassé pour " + enTexte(f, a).slice(0, 140)); await wait(60); } };
    const T = { nom, ev, send, attendre, taille, erreurs,
      aller: async (u) => { await send("Page.navigate", { url: /^https?:|^about:/.test(u) ? u : base + u }); await attendre(() => document.readyState === "complete"); },
      photo: async (f) => { const c = join(SORTIE, f), cap = () => Promise.race([send("Page.captureScreenshot", { format: /jpe?g$/.test(f) ? "jpeg" : "png" }), wait(15000)]); let r = await cap(); if (!r) { await send("Page.bringToFront"); r = await cap(); } if (!r) throw new Error(nom + " : capture impossible " + f); writeFileSync(c, Buffer.from(r.result.data, "base64")); return c; },
      // centre d'un élément : sélecteur CSS, ou { texte: "Valider", dans: "button" } (nieme : le n-ième qui convient)
      trouver: (q, nieme = 0) => ev(([q, n]) => { const s = typeof q === "string" ? { css: q } : q; const l = [...document.querySelectorAll(s.css || s.dans || "button")].filter((e) => (!s.texte || e.textContent.includes(s.texte)) && e.getClientRects().length); const e = l[n]; if (!e) return null; e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.width, h: r.height }; }, [q, nieme]),
      clic: async (q, nieme = 0) => { let p; for (let i = 0; i < 60 && !(p = await T.trouver(q, nieme)); i++) await wait(80); if (!p) throw new Error(nom + " : introuvable " + JSON.stringify(q)); await T.appui(p); await wait(30); await T.relache(p); await wait(30); return p; },
      appui: (p, idp = 0) => o.mobile ? send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: p.x, y: p.y, id: idp }] }) : send("Input.dispatchMouseEvent", { type: "mousePressed", x: p.x, y: p.y, button: "left", buttons: 1, clickCount: 1 }),
      relache: (p) => o.mobile ? send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }) : send("Input.dispatchMouseEvent", { type: "mouseReleased", x: p.x, y: p.y, button: "left", clickCount: 1 }),
      touche: async (code, key = code) => { await send("Input.dispatchKeyEvent", { type: "keyDown", code, key }); await send("Input.dispatchKeyEvent", { type: "keyUp", code, key }); },
      fermer: async () => { try { await fetch(`http://127.0.0.1:${portC}/json/close/${t.id}`); ws.close(); } catch { /* */ } } };
    onglets.push(T); if (url) await T.aller(url); return T;
  }
  const fermer = async () => { P0.fermer(); srv.stop(); await wait(100); };
  process.once("exit", () => { srv.stop(); fermerTout(); });
  return { onglet, fermer, base, erreurs, onglets };
}
// l'écran du kart, prêt à lancer des courses au clavier (un joueur) ; T = numéro du circuit
export async function kart(nav, o = {}) {
  const tv = await nav.onglet("kart/index.html" + RESERVE, Object.assign({ l: 640, h: 360 }, o)); await tv.attendre(() => !!window.VK_kb);
  if (o.joueurs !== 0) await tv.ev(() => { VK_want(1); VK_kb(); }); return tv;
}
// répartit une liste sur n onglets, chacun à son rythme
export async function enParallele(liste, n, faire) { const q = [...liste], res = new Map(); await Promise.all(Array.from({ length: Math.min(n, q.length) }, async (_, i) => { while (q.length) { const x = q.shift(); res.set(x, await faire(x, i)); } })); return liste.map((x) => res.get(x)); }
// circuits demandés, par numéro ou par nom (« honfleur,2 ») ; sans rien, tous ceux du menu. TOUS=1 : la réserve aussi (kart/?tous=1).
const MENU = (() => { try { const t = readFileSync(join(RACINE, "kart/tracks.js"), "utf8"), m = JSON.parse(t.match(/AU_MENU = (\[[^\]]*\])/)[1]);
  return process.env.TOUS ? [...new Set([...m, ...[...t.slice(0, t.indexOf("AU_MENU")).matchAll(/\bid: "(\w+)"/g)].map((x) => x[1])])] : m; } catch { return ["villers"]; } })();
export const pistes = (s) => (s ? String(s).split(",").map((x) => { const n = /^\d+$/.test(x) ? +x : MENU.indexOf(x); if (n < 0) throw new Error("circuit inconnu : " + x + " (en réserve ? ajouter TOUS=1)"); return n; }) : MENU.map((_, i) => i));
export const RESERVE = process.env.TOUS ? "?tous=1" : "";
// fin commune : bilan, code de sortie
export async function bilan(nav, pb = [], t0) { await nav.fermer(); const l = pb.concat(nav.erreurs.map((e) => "erreur : " + e)); console.log(l.length ? "ÉCHEC\n - " + l.join("\n - ") : "OK", t0 ? "(" + ((Date.now() - t0) / 1000).toFixed(0) + " s)" : ""); process.exit(l.length ? 1 : 0); }
