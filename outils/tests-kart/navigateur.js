// Fait tourner les tests écrits pour playwright sans rien installer : même vocabulaire, réduit à ce qu'ils utilisent, au-dessus d'outil.mjs.
//   const { chromium } = require("./navigateur.js");
// Adresses comprises : http://localhost:8770/ = dossier kart/, http://localhost:8780/ = atelier/, http://localhost:8765/ = racine du site.
// Les captures demandées dans /tmp vont dans SORTIE (voir outil.mjs). GPU=1 : vraie carte graphique.
const path = require("path");
const enTexte = (f, a) => (typeof f === "function" ? `(${f})(${a === undefined ? "" : JSON.stringify(a)})` : f);
// sélecteurs : « text=… », « css:has-text("…") reste », « css >> nth=2 »
const CHERCHE = `(q) => { const [s, n] = q.split(" >> nth="), i = +(n || 0); let l; const vu = (e) => e.getClientRects().length;
  if (s.startsWith("text=")) { const t = s.slice(5).toLowerCase(); l = [...document.querySelectorAll("button, a, [role=button], .pc, .tc")].filter((e) => vu(e) && e.textContent.toLowerCase().includes(t)); if (!l.length) l = [...document.querySelectorAll("body *")].filter((e) => vu(e) && !e.children.length && e.textContent.toLowerCase().includes(t)); }
  else { const m = s.match(/^(.*?):has-text\\("(.*?)"\\)\\s*(.*)$/); l = m ? [...document.querySelectorAll(m[1])].filter((e) => e.textContent.includes(m[2])).flatMap((e) => (m[3] ? [...e.querySelectorAll(m[3])] : [e])) : [...document.querySelectorAll(s)]; l = l.filter(vu); }
  return l[i] || null; }`;

async function lancer() {
  const O = await import("./outil.mjs"), nav = await O.ouvrir();
  const sortie = (f) => path.join(O.SORTIE, path.basename(f));
  const adresse = (u) => u.replace("http://localhost:8770/", nav.base + "kart/").replace("http://localhost:8780/", nav.base + "atelier/").replace("http://localhost:8765/", nav.base);
  async function newPage(vp) {
    const sur = { pageerror: [], console: [] }, t = await nav.onglet(null, { l: vp.width, h: vp.height, muet: true }), init = [];
    const dernier = { x: 0, y: 0 }; let vues = 0;
    const erreurs = () => { while (vues < t.erreurs.length) { const m = t.erreurs[vues++]; if (/EXCEPTION/.test(m)) sur.pageerror.forEach((f) => f({ message: m })); } };
    const horloge = setInterval(erreurs, 200); horloge.unref();
    const boite = (q) => t.ev(`((q) => { const e = (${CHERCHE})(q); if (!e) return null; e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })(${JSON.stringify(q)})`);
    const p = {
      on: (n, f) => (sur[n] || (sur[n] = [])).push(f),
      goto: async (u) => { await t.aller(adresse(u)); erreurs(); },
      waitForTimeout: (ms) => O.wait(ms), evaluate: async (f, a) => { const r = await t.ev(enTexte(f, a)); erreurs(); return r; },
      waitForFunction: (f, a, o = {}) => t.attendre(f, a == null ? undefined : a, o.timeout || 30000),
      setViewportSize: ({ width, height }) => t.taille(width, height), addInitScript: async (f, a) => { init.push(await t.send("Page.addScriptToEvaluateOnNewDocument", { source: enTexte(f, a) })); },
      screenshot: async (o) => { await t.send("Page.bringToFront"); return t.photo(path.basename(o.path)); },
      bringToFront: () => t.send("Page.bringToFront"), // l'onglet de devant est le seul à dessiner à pleine cadence
      locator: (q) => ({ boundingBox: () => boite(q) }), $: async (q) => ((await boite(q)) ? { click: () => p.click(q) } : null),
      mouse: { move: async (x, y) => { dernier.x = x; dernier.y = y; await t.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }); }, down: () => t.appui(dernier), up: () => t.relache(dernier) },
      click: async (q) => { let b; const t0 = Date.now(); while (!(b = await boite(q))) { if (Date.now() - t0 > 15000) throw new Error("introuvable : " + q); await O.wait(100); } await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await O.wait(40); await p.mouse.up(); await O.wait(60); },
      close: () => { clearInterval(horloge); erreurs(); return t.fermer(); } };
    return p;
  }
  return {
    newContext: async (o = {}) => ({ newPage: () => newPage(o.viewport || { width: 1280, height: 720 }) }),
    // assemble des captures en une planche : planche([fichiers], largeur, hauteur, colonnes, "sortie.png", [légendes])
    planche: async (l, w, h, c, f, noms) => { const lib = noms ? 30 : 0, n = Math.ceil(l.length / c), t = await nav.onglet(null, { l: w * c, h: (h + lib) * n });
      const img = l.map((x) => "data:image/" + (/jpe?g$/.test(x) ? "jpeg" : "png") + ";base64," + require("fs").readFileSync(sortie(x)).toString("base64"));
      await t.ev(async ([img, w, h, c, noms]) => { document.body.style.cssText = `margin:0;display:grid;grid-template-columns:repeat(${c},${w}px);font:900 20px sans-serif;background:#f3e6d8`; img.forEach((s, i) => { const d = document.createElement("div"); d.innerHTML = noms ? `<div style="height:30px">${noms[i]}</div>` : ""; const im = new Image(w, h); im.src = s; im.style.display = "block"; d.append(im); document.body.append(d); }); await Promise.all([...document.images].map((x) => x.decode())); }, [img, w, h, c, noms]);
      const r = await t.photo(path.basename(f)); await t.fermer(); console.log("planche", r); return r; },
    close: async () => { await O.wait(250); await nav.fermer(); process.exit(process.exitCode || 0); } };
}
process.on("unhandledRejection", (e) => { console.log("ÉCHEC", e && e.message ? e.message : e); process.exit(1); }); // (outil.mjs ferme alors Chrome et le serveur)
module.exports = { chromium: { launch: lancer } };
