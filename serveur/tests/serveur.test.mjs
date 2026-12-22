// node --test serveur/tests/   Fichiers servis, protections, port de repli, choix des adresses réseau.
import { test, before, after } from "node:test"; import assert from "node:assert/strict"; import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { request } from "node:http"; import { createServer } from "node:net";
import { creerServeur } from "../serveur.mjs"; import { trier } from "../adresses.mjs";
let s, base, reseau = [{ nom: "Wi-Fi", ip: "192.168.1.20" }];
before(async () => {
  base = await mkdtemp(join(tmpdir(), "villers-")); const r = join(base, "site"); await mkdir(join(r, "jeu"), { recursive: true }); await mkdir(join(r, ".git"));
  await writeFile(join(r, "index.html"), "accueil"); await writeFile(join(r, "jeu/index.html"), "le jeu"); await writeFile(join(r, ".git/config"), "secret"); await writeFile(join(r, ".env"), "MARIAGE_DATE=2030-01-02\nJETON=secret\n"); await writeFile(join(r, "jeu/son é.mp3"), "0123456789"); await writeFile(join(r, "vide.js"), ""); await writeFile(join(base, "dehors.txt"), "secret"); await mkdir(join(base, "site-voisin")); await writeFile(join(base, "site-voisin/x.txt"), "secret");
  s = await creerServeur({ port: 0, racine: r, hote: "127.0.0.1", adresses: () => reseau });
});
after(async () => { await s.fermer(); await rm(base, { recursive: true, force: true }); });
/* demande brute : fetch nettoierait les « .. » */
const get = (path, headers = {}, method = "GET") => new Promise((ok, ko) => { const q = request({ host: "127.0.0.1", port: s.port, path, headers, method }, (r) => { let t = ""; r.on("data", (d) => (t += d)); r.on("end", () => ok({ code: r.statusCode, h: r.headers, t })); }); q.on("error", ko); q.end(); });

test("types, dossiers, HEAD, cache", async () => {
  const a = await get("/"); assert.equal(a.code, 200); assert.equal(a.t, "accueil"); assert.match(a.h["content-type"], /text\/html/);
  assert.equal((await get("/", { "if-none-match": a.h.etag })).code, 304);
  const d = await get("/jeu?salle=ABCD"); assert.equal(d.code, 301); assert.equal(d.h.location, "/jeu/?salle=ABCD"); assert.equal((await get("/jeu/?x=1")).t, "le jeu");
  const h = await get("/jeu/", {}, "HEAD"); assert.equal(h.code, 200); assert.equal(h.t, ""); assert.equal(h.h["content-length"], "6"); assert.equal((await get("/vide.js")).code, 200); assert.equal((await get("/", {}, "POST")).code, 405); assert.equal((await get("/rien")).code, 404);
});
test("lecture partielle (sons sur iPhone)", async () => {
  const u = "/jeu/son%20%C3%A9.mp3"; for (const [r, t, cr] of [["bytes=0-1", "01", "bytes 0-1/10"], ["bytes=7-", "789", "bytes 7-9/10"], ["bytes=-2", "89", "bytes 8-9/10"], ["bytes=5-99", "56789", "bytes 5-9/10"]]) { const x = await get(u, { range: r }); assert.deepEqual([x.code, x.t, x.h["content-range"]], [206, t, cr]); }
  assert.equal((await get(u, { range: "bytes=50-" })).code, 416); assert.equal((await get(u)).h["content-type"], "audio/mpeg");
});
test("rien hors du dossier, ni .git ni .claude", async () => {
  for (const u of ["/../dehors.txt", "/%2e%2e/dehors.txt", "/..%2fdehors.txt", "/..%5cdehors.txt", "/jeu/../../dehors.txt", "/../site-voisin/x.txt", "//../dehors.txt", "/.env", "/%2eenv", "/ENV~1", "/.git/config", "/%2egit/config", "/GIT~1/config", "/.GIT/config", "/jeu/../.git/config", "/index.html::$DATA", "/%00", "/%zz", "/C:/Windows/win.ini"]) { const r = await get(u); assert.equal(r.code, 404, u); assert.ok(!r.t.includes("secret"), u); }
});
test("/api/villers : adresses et salle, rien d'autre", async () => {
  const r = await get("/api/villers"), d = JSON.parse(r.t); assert.deepEqual(Object.keys(d).sort(), ["adresses", "ecran", "instance", "ok", "salle", "version"]); assert.equal(r.h["access-control-allow-origin"], undefined);
  assert.deepEqual(d.adresses, [`http://192.168.1.20:${s.port}/`]); assert.match(d.salle, /^[A-Z]{4}$/); assert.equal(d.ecran, false);
});
test("/api/env : seulement les clés autorisées ; /api fermé aux autres sites", async () => {
  assert.deepEqual(JSON.parse((await get("/api/env")).t), { MARIAGE_DATE: "2030-01-02" });
  for (const h of [{ origin: "http://ailleurs.example" }, { host: "ailleurs.example" }, { "sec-fetch-site": "cross-site" }]) for (const u of ["/api/env", "/api/villers"]) { const r = await get(u, h); assert.deepEqual([r.code, r.t], [403, ""]); }
  for (const h of ["localhost:8080", "192.168.1.20:8080", "PC-Salon:8080", "pc-salon.local"]) assert.equal((await get("/api/villers", { host: h })).code, 200, h);
});
test("la salle proposée suit la télé ; un changement de réseau est annoncé", async () => {
  const ws = new WebSocket(`ws://127.0.0.1:${s.port}/ws?salle=villers-salon-QRST&id=ecran`), recus = []; ws.addEventListener("message", (e) => recus.push(e.data)); await new Promise((r) => ws.addEventListener("open", r));
  const d = JSON.parse((await get("/api/villers")).t); assert.deepEqual([d.salle, d.ecran], ["QRST", true]);
  reseau = [{ nom: "Partage", ip: "192.168.137.1" }, ...reseau]; const t = Date.now(); while (!recus.some((m) => m.startsWith("@adresses")) && Date.now() - t < 5000) await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(JSON.parse(recus.find((m) => m.startsWith("@adresses")).slice(10)), [`http://192.168.137.1:${s.port}/`, `http://192.168.1.20:${s.port}/`]); ws.close();
});
test("adresse courte tapée sur un téléphone : la manette", async () => {
  const tel = { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" }; assert.equal((await get("/", tel)).h.location, "/manette.html"); assert.equal((await get("/index.html", tel)).code, 200);
});
test("port déjà pris : le suivant", async () => {
  const autre = createServer(); await new Promise((r) => autre.listen(0, "127.0.0.1", r)); const p = autre.address().port; autre.on("connection", (x) => { x.on("error", () => {}); x.end("HTTP/1.1 200 OK\r\nContent-Length: 0\r\n\r\n"); });
  const s2 = await creerServeur({ port: p }); assert.notEqual(s2.port, p); assert.equal((await (await fetch(s2.url + "api/villers")).json()).ok, true); await s2.fermer(); autre.close();
});
test("adresses : cartes virtuelles et VPN écartés, partage Wi-Fi puis Wi-Fi en premier", () => {
  const a = (address, plus = {}) => [{ address, family: "IPv4", internal: false, mac: "a0:b1:c2:d3:e4:f5", netmask: "255.255.255.0", ...plus }];
  const r = trier({ "vEthernet (WSL (Hyper-V firewall))": a("172.29.0.1"), "VMware Network Adapter VMnet8": a("192.168.80.1"), "Ethernet 3": a("192.168.56.1", { mac: "0a:00:27:00:00:05" }), Tailscale: a("100.101.1.2"), "Mon VPN": a("10.8.0.2"), "Ethernet 9": a("10.9.0.2", { netmask: "255.255.255.255" }), Ethernet: a("192.168.1.30"), "Wi-Fi": [...a("192.168.1.20"), { address: "fe80::1", family: "IPv6", internal: false, mac: "", netmask: "" }], "Connexion au réseau local* 1": a("169.254.3.4"), "Connexion au réseau local* 2": a("192.168.137.1"), "Loopback Pseudo-Interface 1": a("127.0.0.1", { internal: true }) });
  assert.deepEqual(r.map((x) => x.ip), ["192.168.137.1", "192.168.1.20", "192.168.1.30"]);
});
