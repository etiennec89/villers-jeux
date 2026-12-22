// Serveur local des jeux de Villers : sert le site ET relie les téléphones à la télé, sans Internet. Aucune dépendance (Node 20+).
//   node serveur/serveur.mjs [port] [--ouvrir] [--silencieux]
// Port 8080 par défaut ; s'il est pris, le suivant libre. --ouvrir ouvre les jeux dans le navigateur de cet ordinateur.
// GET /api/villers → { ok, version, instance, adresses: ["http://192.168.1.20:8080/", …], salle, ecran }
//   salle = code de la soirée proposé ; ecran = une télé l'utilise en ce moment.
// GET /api/env → les valeurs du .env que les pages ont le droit de voir (liste dans env.mjs), {} sans fichier ; pour commun/mariage.js.
// WebSocket /ws?salle=<canal>&id=<qui>  (commun/net2.js s'en sert ; salles de diffusion en mémoire, rien n'est enregistré)
//   téléphone → serveur : "<f><destinataire>\n<contenu>" ; f = "!" (à livrer) ou "~" (jetable si le destinataire est à la traîne) ;
//     destinataire vide = toute la salle sauf soi. Un message adressé n'est remis qu'à son destinataire.
//   serveur → navigateur : le contenu tel quel, ou un message de service qui commence par "@" :
//     "@bonjour {ip, adresses}"  "@vie"  "@arrivee <id>" (l'écran vient d'arriver)  "@adresses [...]" (le réseau a changé)
import { createServer } from "node:http"; import { createReadStream } from "node:fs"; import { realpath, stat } from "node:fs/promises";
import { extname, join, relative, resolve, sep, isAbsolute } from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import { spawn } from "node:child_process";
import { accepter, trameTexte } from "./websocket.mjs"; import { adressesReseau } from "./adresses.mjs"; import { lireEnv } from "./env.mjs";
export const VERSION = 1;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".bin": "application/octet-stream", ".wasm": "application/wasm", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".mp4": "video/mp4", ".webm": "video/webm", ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".md": "text/plain; charset=utf-8", ".txt": "text/plain; charset=utf-8" };
const LETTRES = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const hasard = (n, car = LETTRES) => Array.from({ length: n }, () => car[Math.floor(Math.random() * car.length)]).join("");
const BATTEMENT = 3000, MUET = 12000;      // signe de vie envoyé / connexion tenue pour morte (ms)
const MAX_SALLE = 80, MAX_TOTAL = 400;     // garde-fous
const RETARD_JETABLE = 16 * 1024, RETARD_MAX = 4 << 20; // octets en attente vers un téléphone : on jette les entrées, puis on coupe

/* Demande faite à cet ordinateur (adresse IP ou nom du réseau local) et par une de ses propres pages : un site d'Internet ouvert
   à côté ne doit ni lire /api, ni entrer dans les salles, même en faisant pointer son nom de domaine vers nous. */
function deChezNous(req) {
  const hote = (req.headers.host || "").toLowerCase(); if (!/^(\d+(\.\d+){3}|\[[\da-f:]+\]|[\w-]+(\.local|\.lan|\.home)?)(:\d+)?$/.test(hote)) return false;
  if (/^(cross-site|same-site)$/.test(req.headers["sec-fetch-site"] || "")) return false;
  if (!req.headers.origin) return true;
  try { return new URL(req.headers.origin).host === hote; } catch { return false; }
}

/* Fichier demandé → chemin réel, ou null. Refuse la sortie du dossier et tout ce qui commence par un point (.git, .claude). */
export async function fichier(racine, url) {
  let p; try { p = decodeURIComponent(url.split(/[?#]/)[0]); } catch { return null; }
  if (/[\0\\:]/.test(p)) return null;
  const parts = p.split("/").filter(Boolean); if (parts.some((x) => x.startsWith("."))) return null;
  try {
    const vrai = await realpath(join(racine, ...parts)), rel = relative(racine, vrai); // realpath : liens et noms courts Windows (GIT~1) compris
    if (isAbsolute(rel) || rel.split(sep).some((x) => x.startsWith("."))) return null;
    return { chemin: vrai, infos: await stat(vrai), propre: "/" + parts.map(encodeURIComponent).join("/") };
  } catch { return null; }
}

/* Lance le serveur. opt : { port, racine, hote, adresses() (tests), journal(texte) } → { port, url, adresses(), salle(), fermer() } */
export async function creerServeur(opt = {}) {
  const racine = await realpath(resolve(opt.racine || join(fileURLToPath(import.meta.url), "../..")));
  const journal = opt.journal || (() => {}), listeReseau = opt.adresses || adressesReseau, instance = hasard(8);
  const salles = new Map(); // canal → Set de connexions ; c.id = "host" (écran), "ecran" (salon) ou l'identifiant du téléphone
  let total = 0, port = 0, salle = hasard(4), reseau = listeReseau();
  const urls = () => reseau.map((a) => `http://${a.ip}:${port}/`);
  const ecranPresent = () => [...(salles.get("villers-salon-" + salle) || [])].some((c) => c.id === "ecran");

  const http = createServer(async (req, rep) => {
    const envoyer = (code, corps, entetes) => { rep.writeHead(code, { "x-content-type-options": "nosniff", ...entetes }); rep.end(req.method === "HEAD" ? undefined : corps); };
    const texte = (code, titre, detail) => envoyer(code, `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${titre}</title><body style="font:20px system-ui;text-align:center;padding:12vh 20px;background:#1d3557;color:#fff"><h1>${titre}</h1><p>${detail}</p><p><a href="/" style="color:#fc0">Retour aux jeux</a></p>`, { "content-type": TYPES[".html"] });
    try {
      if (req.method !== "GET" && req.method !== "HEAD") return envoyer(405, "", { allow: "GET, HEAD" });
      const chemin = req.url.split("?")[0];
      if (chemin.startsWith("/api/") && !deChezNous(req)) return envoyer(403, "");
      if (chemin === "/api/env") return envoyer(200, JSON.stringify(lireEnv(join(racine, ".env")).navigateur), { "content-type": TYPES[".json"], "cache-control": "no-store" });
      if (chemin === "/api/villers") return envoyer(200, JSON.stringify({ ok: true, version: VERSION, instance, adresses: urls(), salle, ecran: ecranPresent() }), { "content-type": TYPES[".json"], "cache-control": "no-store" });
      // quelqu'un tape l'adresse courte sur son téléphone : il veut une manette, pas l'écran de la télé
      if (req.url === "/" && /iPhone|Android.+Mobile/.test(req.headers["user-agent"] || "")) return envoyer(302, "", { location: "/manette.html", "cache-control": "no-store" });
      let f = await fichier(racine, req.url);
      if (f && f.infos.isDirectory()) {
        if (!chemin.endsWith("/")) return envoyer(301, "", { location: f.propre + "/" + req.url.slice(chemin.length), "cache-control": "no-store" });
        f = await fichier(racine, f.propre + "/index.html");
      }
      if (!f || !f.infos.isFile()) return texte(404, "Page introuvable", "Cette page n'existe pas sur le serveur des jeux de Villers.");
      const taille = f.infos.size, etag = `"${taille.toString(36)}-${Math.round(f.infos.mtimeMs).toString(36)}"`;
      const entetes = { "content-type": TYPES[extname(f.chemin).toLowerCase()] || "application/octet-stream", "cache-control": "no-cache", etag, "accept-ranges": "bytes" };
      if (req.headers["if-none-match"] === etag) return envoyer(304, undefined, { etag, "cache-control": "no-cache" });
      let debut = 0, fin = taille - 1, code = 200;
      const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ""); // l'iPhone exige les lectures partielles pour les sons
      if (r && (r[1] || r[2])) {
        if (r[1]) { debut = +r[1]; if (r[2]) fin = Math.min(fin, +r[2]); } else debut = Math.max(0, taille - +r[2]);
        if (debut > fin || debut >= taille) return envoyer(416, "", { "content-range": `bytes */${taille}` });
        code = 206; entetes["content-range"] = `bytes ${debut}-${fin}/${taille}`;
      }
      entetes["content-length"] = Math.max(0, fin - debut + 1);
      if (req.method === "HEAD" || !taille) return envoyer(code, "", entetes);
      const flux = createReadStream(f.chemin, { start: debut, end: fin });
      flux.once("open", () => { rep.writeHead(code, { "x-content-type-options": "nosniff", ...entetes }); flux.pipe(rep); });
      flux.on("error", () => { if (rep.headersSent) rep.destroy(); else texte(500, "Lecture impossible", "Le fichier n'a pas pu être lu."); });
      rep.on("close", () => flux.destroy());
    } catch { if (!rep.headersSent) texte(500, "Erreur", "Le serveur a rencontré un problème."); else rep.destroy(); }
  });
  http.keepAliveTimeout = 20000;

  http.on("upgrade", (req, socket, tete) => {
    const non = (statut) => { socket.on("error", () => {}); socket.end(`HTTP/1.1 ${statut}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); };
    let u; try { u = new URL(req.url, "http://x"); } catch { return non("400 Bad Request"); }
    if (u.pathname !== "/ws") return non("404 Not Found");
    if (!deChezNous(req)) return non("403 Forbidden");
    const nom = u.searchParams.get("salle") || "", id = u.searchParams.get("id") || "";
    if (!/^[\w-]{1,64}$/.test(nom) || !/^[^\n]{0,64}$/.test(id)) return non("400 Bad Request");
    if (total >= MAX_TOTAL || (salles.get(nom)?.size || 0) >= MAX_SALLE) return non("503 Service Unavailable");
    const c = accepter(req, socket, tete); if (!c) return;
    let s = salles.get(nom); if (!s) salles.set(nom, s = new Set());
    c.id = id; s.add(c); total++;
    const m = /^villers-salon-([A-Z]{4})$/.exec(nom);
    if (m && id === "ecran") salle = m[1];
    c.envoyer("@bonjour " + JSON.stringify({ ip: (socket.remoteAddress || "").replace(/^::ffff:/, ""), adresses: urls() }));
    if (id === "host" || id === "ecran") { const t = trameTexte("@arrivee " + id); for (const x of s) if (x !== c) x.envoyerTrame(t); }
    c.surTexte = (txt) => {
      const n = txt.indexOf("\n"); if (n < 1 || (txt[0] !== "!" && txt[0] !== "~")) return;
      const jetable = txt[0] === "~", pour = txt.slice(1, n); let t = null;
      for (const x of s) {
        if (x === c || (pour && x.id !== pour)) continue;
        if (jetable && x.enAttente > RETARD_JETABLE) continue;
        if (x.enAttente > RETARD_MAX) { x.couper(); continue; }
        x.envoyerTrame(t || (t = trameTexte(txt.slice(n + 1))));
      }
    };
    c.surFin = () => { total--; s.delete(c); if (!s.size && salles.get(nom) === s) salles.delete(nom); };
  });

  const vie = trameTexte("@vie");
  // qui est là ? annoncé seulement quand le compte est stable (un changement de jeu recharge toutes les pages)
  let vu = "0 0", avant = vu;
  function presence() {
    const l = [...(salles.get("villers-salon-" + salle) || [])], n = l.filter((c) => c.id !== "ecran").length, e = `${l.length > n ? 1 : 0} ${n}`;
    if (e === avant && e !== vu) { vu = e; journal(`Salon ${salle} : ${l.length > n ? "télé connectée" : "pas de télé"}, ${n} téléphone${n > 1 ? "s" : ""}`); }
    avant = e;
  }
  const coeur = setInterval(() => {
    presence();
    const now = Date.now(), r = listeReseau(); let neuves = null;
    if (r.map((a) => a.ip).join() !== reseau.map((a) => a.ip).join()) { reseau = r; neuves = trameTexte("@adresses " + JSON.stringify(urls())); journal("Le réseau a changé : " + (urls().join("  ") || "plus aucune adresse")); }
    for (const s of salles.values()) for (const c of s) {
      if (now - c.vuA > MUET) { c.couper(); continue; }
      c.ping(); c.envoyerTrame(vie); if (neuves) c.envoyerTrame(neuves);
    }
  }, BATTEMENT);

  const ecouter = (p) => new Promise((ok, ko) => { const err = (e) => ko(e); http.once("error", err); http.listen(p, opt.hote || "0.0.0.0", () => { http.off("error", err); ok(http.address().port); }); });
  const premier = opt.port ?? 8080, essais = premier ? [...Array.from({ length: 10 }, (_, i) => premier + i), 0] : [0];
  for (const p of essais) {
    try { port = await ecouter(p); } catch (e) { if (e.code === "EADDRINUSE" || e.code === "EACCES") continue; clearInterval(coeur); throw e; }
    // sous Windows, un autre programme peut tenir le même port sur 127.0.0.1 seulement : on vérifie que c'est bien nous qui répondons
    const moi = await fetch(`http://127.0.0.1:${port}/api/villers`, { signal: AbortSignal.timeout(2000) }).then((r) => r.json(), () => ({})).catch(() => ({}));
    if (moi.instance === instance) break;
    await new Promise((r) => { http.close(r); http.closeAllConnections(); }); port = 0;
  }
  if (!port) { clearInterval(coeur); throw new Error("aucun port libre"); }
  http.on("error", (e) => journal("Erreur réseau : " + e.message));
  return { port, env: () => lireEnv(join(racine, ".env")), url: `http://127.0.0.1:${port}/`, adresses: urls, reseau: () => reseau, salle: () => salle, ecran: ecranPresent, salles,
    fermer: () => new Promise((r) => { clearInterval(coeur); for (const s of salles.values()) for (const c of s) { c.fermer(1001, "arrêt du serveur"); c.socket.end(); } http.close(() => r()); setTimeout(() => { for (const s of salles.values()) for (const c of s) c.couper(); http.closeAllConnections(); }, 200); }) };
}

function ouvrirNavigateur(url) {
  const [cmd, args] = process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  spawn(cmd, args, { stdio: "ignore", detached: true, windowsHide: true }).on("error", () => console.log("Ouvre cette adresse dans le navigateur : " + url)).unref();
}

// sous Windows, « c:\\ » et « C:\\ » désignent le même disque : on compare sans tenir compte de la casse
const memeFichier = (a, b) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);
if (process.argv[1] && memeFichier(import.meta.url, pathToFileURL(await realpath(process.argv[1])).href)) {
  const args = process.argv.slice(2), ouvrir = args.includes("--ouvrir"), port = +(args.find((a) => /^\d+$/.test(a)) || 8080);
  if (ouvrir) { // double-clic deux fois de suite : on rouvre la télé au lieu de lancer un second serveur
    const deja = await fetch(`http://127.0.0.1:${port}/api/villers`, { signal: AbortSignal.timeout(800) }).then((r) => r.json()).catch(() => null);
    if (deja && deja.ok && deja.version) { console.log("\n  Le serveur des jeux tourne déjà : j'ouvre la télé.\n"); ouvrirNavigateur(`http://localhost:${port}/`); await new Promise((r) => setTimeout(r, 1500)); process.exit(0); }
  }
  const heure = () => new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  let s;
  try { s = await creerServeur({ port, journal: args.includes("--silencieux") ? null : (t) => console.log(`  ${heure()}  ${t}`) }); }
  catch (e) { console.error("\n  Impossible de lancer le serveur : " + e.message + "\n"); process.exit(1); }
  const res = s.reseau();
  console.log(`\n  LES JEUX DE VILLERS\n  ===================\n`);
  if (s.port !== port) console.log(`  (Le port ${port} est déjà pris par un autre programme : j'utilise le ${s.port}.)\n`);
  console.log(`  Sur cet ordinateur (la télé) :  http://localhost:${s.port}/\n`);
  if (res.length) { console.log("  Sur les téléphones, même Wi-Fi : scanner le QR code de la télé, ou taper"); res.forEach((a) => console.log(`      http://${a.ip}:${s.port}/      (${a.nom})`)); }
  else console.log("  Aucun réseau trouvé : connecte cet ordinateur au Wi-Fi, ou partage le sien\n  (voir serveur/README.md, plan B). L'adresse apparaîtra ici toute seule.");
  console.log("\n  Laisse cette fenêtre ouverte pendant la soirée. Pour arrêter : Ctrl + C, ou ferme-la.\n");
  const ignorees = s.env().ignorees; if (ignorees.length) console.log("  Fichier .env : clés inconnues, gardées pour cet ordinateur : " + ignorees.join(", ") + "\n");
  if (ouvrir) { // serveur relancé en pleine soirée : la télé encore ouverte se reconnecte en moins de 3 s, inutile d'en ouvrir une seconde
    for (let i = 0; i < 32 && !s.ecran(); i++) await new Promise((r) => setTimeout(r, 100));
    if (s.ecran()) console.log("  La télé était déjà ouverte : elle vient de se reconnecter.\n"); else ouvrirNavigateur(`http://localhost:${s.port}/`);
  }
  const fin = () => { console.log("\n  À bientôt !"); s.fermer().then(() => process.exit(0)); };
  process.on("SIGINT", fin); process.on("SIGTERM", fin); process.on("SIGHUP", fin);
}
