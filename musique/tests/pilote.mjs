// Petits outils communs aux deux tests de bout en bout du blind test (vrais Chrome, serveur local, faux lecteur YouTube, son coupé).
if (!process.env.LOGICIEL) process.env.GPU = "1";
const { page, wait, fermerTout } = await import("../../boum/outils/chrome.mjs"); const { creerServeur } = await import("../../serveur/serveur.mjs");
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"; import { join } from "node:path";
export { page, wait, fermerTout, creerServeur };
export const dir = process.argv[2]; if (dir) mkdirSync(dir, { recursive: true });
export const S = "VILLERS_SALLE", M = "VILLERS_MANETTE", V = `(window.${M} && ${M}.S.etat && ${M}.S.etat.vue || {})`, ARGS = ["--mute-audio", "--autoplay-policy=no-user-gesture-required"];
const echecs = [], t0 = Date.now(); let nb = 0;
export const verif = (nom, ok, detail = "") => { nb++; console.log((ok ? "  ok    " : "  ÉCHEC ") + nom + (detail !== "" ? " : " + detail : "")); if (!ok) echecs.push(nom); };
export const partie = (t) => console.log(t + "  [" + Math.round((Date.now() - t0) / 1000) + " s]");
export const attendre = async (p, x, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.ev(x).catch(() => false)) return Date.now() - t; await wait(40); } return false; };
export const pret = (nom, ms) => { verif(nom, ms !== false, ms === false ? "jamais" : ms + " ms"); return ms !== false; };
export const taille = (p, w, h, mobile) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile: !!mobile });
export const shot = async (p, f) => { if (dir) await p.shot(f + ".png"); };
export const clic = async (p, css) => { // vrai toucher (ou clic) au centre : il échoue si quelque chose recouvre l'élément
  const r = await p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)}); if(!e||e.disabled) return null; e.scrollIntoView({block:"nearest"}); const b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2,d=document.elementFromPoint(x,y); return d&&(d===e||e.contains(d))?{x,y}:null})()`); if (!r) return false;
  if (p.mobile) { await p.toucher("touchStart", [r]); await p.toucher("touchEnd", []); } else { await p.souris("mousePressed", r.x, r.y); await p.souris("mouseReleased", r.x, r.y); } await wait(50); return true;
};
export const taper = async (p, css, texte) => { await clic(p, css); await p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)}); e.focus(); e.select&&e.select(); return 1})()`); await p.send("Input.insertText", { text: texte }); };
/* les vraies valeurs du .env n'entrent jamais dans un test ni dans une capture : prénoms et date inventés */
export const INIT = `(()=>{ const f=window.fetch; window.fetch=(u,o)=>String(u).endsWith("/api/env")?Promise.resolve(new Response(JSON.stringify({MARIAGE_PRENOMS:"Camille,Dominique",MARIAGE_DATE:"2031-05-17",MARIAGE_LIEU:""}),{headers:{"content-type":"application/json"}})):f(u,o); })()`;
export const telephone = async (base, code, i, ami, tv, couche) => { const t = await page(base + "musique/manette.html?r=" + code + "&j=" + i, { mobile: true, dir, nom: "TEL" + i, argsChrome: ARGS, init: INIT }); t.mobile = true; t.i = i; await taille(t, couche ? 844 : 390, couche ? 390 : 844, true); await attendre(t, `document.querySelector("[data-ami=${ami}]")`); await clic(t, `[data-ami=${ami}]`); await attendre(tv, `${S}.joueurs.length >= ${i}`); return t; };
/* la fenêtre ouverte par la télé (même Chrome) */
export async function fenetre(p, motif, ms = 8000) {
  const port = p.port; let c = null; for (let t = 0; t < ms && !c; t += 150) { c = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page" && x.url.includes(motif)); if (!c) await wait(150); } if (!c) return null;
  const ws = new WebSocket(c.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener("open", r)); let id = 0; const pend = {}, erreurs = []; ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (pend[m.id]) { pend[m.id](m.result); delete pend[m.id]; } if (m.method === "Runtime.exceptionThrown") { const s = m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text; erreurs.push(s); console.log("REGIE EXCEPTION:", s); } });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); }); await send("Runtime.enable"); await send("Page.enable");
  return { nom: "REGIE", erreurs, send, ev: async (x) => (await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true })).result?.value, shot: async (f) => writeFileSync(join(dir || ".", f), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64")), souris: (type, x, y) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }) };
}
export const FAUX = readFileSync(new URL("./faux-youtube.js", import.meta.url), "utf8");
export const debords = `(()=>{const l=[]; document.querySelectorAll("#jeu *").forEach((e)=>{ if(!e.childElementCount && e.textContent.trim() && !e.closest(".joueurs-bas") && !e.closest("svg")){ const r=e.getBoundingClientRect(); if(r.width && (r.left<-2||r.right>innerWidth+2||r.top<-2||r.bottom>innerHeight+2)) l.push(e.textContent.slice(0,30)); } }); const c=document.querySelector(".centre"); if(c&&c.firstElementChild){const b=document.querySelector(".joueurs-bas").getBoundingClientRect(); for(const e of c.children) if(e.getBoundingClientRect().bottom>b.top+2) l.push("sur les joueurs : "+e.className);} return l.join(" ; ")})()`;
export async function terminer(nom, s, pages) { const err = pages.filter(Boolean).flatMap((p) => p.erreurs.map((e) => p.nom + " " + e)); verif("aucune erreur JavaScript", err.length === 0, err.join(" | ").slice(0, 600)); fermerTout(); if (s) await s.fermer(); console.log((echecs.length ? nom + " ÉCHEC : " + echecs.join(" ; ") : nom + " OK") + ` (${nb} vérifications, ${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(echecs.length ? 1 : 0); }
export const rater = (e) => { echecs.push(e.message); console.log("ARRÊT :", e.stack); };
