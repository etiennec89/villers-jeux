// Petit serveur de fichiers statiques pour les tests (sans dépendance). Plus robuste que `python -m http.server` quand
// 7 Chrome chargent la page en même temps (le serveur Python, avec sa file d'attente de 5 connexions, en fait échouer).
// node outils/serveur.mjs [port] [racine du dépôt]
import { createServer } from "node:http"; import { readFile, stat } from "node:fs/promises"; import { extname, join, normalize, resolve } from "node:path"; import { fileURLToPath } from "node:url";
const port = +(process.argv[2] || 8775), racine = resolve(process.argv[3] || join(fileURLToPath(import.meta.url), "../../.."));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".glb": "model/gltf-binary", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".md": "text/plain; charset=utf-8" };
createServer(async (req, rep) => {
  try {
    let chemin = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "");
    let f = resolve(racine, chemin); if (!f.startsWith(racine) || /(^|[/\\])\./.test(chemin)) { // ni .env ni .git
      rep.writeHead(403).end(); return; }
    if ((await stat(f)).isDirectory()) f = join(f, "index.html");
    const d = await readFile(f); rep.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream", "cache-control": "no-store" }).end(d);
  } catch { rep.writeHead(404).end("introuvable"); }
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port + "/  racine " + racine));
