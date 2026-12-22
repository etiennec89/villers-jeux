// node --test serveur/tests/   WebSocket écrit à la main : on parle au serveur octet par octet, puis avec le client de Node.
import { test, before, after } from "node:test"; import assert from "node:assert/strict"; import { connect } from "node:net"; import { randomBytes } from "node:crypto";
import { creerServeur } from "../serveur.mjs";
let s; before(async () => { s = await creerServeur({ port: 0, hote: "127.0.0.1" }); }); after(() => s.fermer());
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* trame client : masquée, avec une taille codée au besoin sur 16 ou 64 bits */
function trame(op, d, { fin = true, masque = true, rsv = 0 } = {}) {
  d = Buffer.from(d); const n = d.length, h = n < 126 ? Buffer.from([0, n]) : n < 65536 ? Buffer.from([0, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0, 127]), (() => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n)); return b; })()]);
  h[0] = (fin ? 0x80 : 0) | rsv | op; if (!masque) return Buffer.concat([h, d]);
  h[1] |= 0x80; const k = randomBytes(4), x = Buffer.from(d); for (let i = 0; i < n; i++) x[i] ^= k[i & 3]; return Buffer.concat([h, k, x]);
}
/* client brut : trames reçues décodées dans .recues */
async function brut(chemin = "/ws?salle=test&id=x", entetes = "", suite = Buffer.alloc(0)) {
  const so = connect(s.port, "127.0.0.1"); await new Promise((r) => so.once("connect", r));
  const c = { so, recues: [], tete: "", ferme: false }; let buf = Buffer.alloc(0), hs = false;
  so.on("error", () => {}); so.on("close", () => { c.ferme = true; });
  so.on("data", (d) => { buf = Buffer.concat([buf, d]);
    if (!hs) { const i = buf.indexOf("\r\n\r\n"); if (i < 0) return; c.tete = buf.subarray(0, i).toString(); buf = buf.subarray(i + 4); hs = true; }
    while (buf.length >= 2) { let n = buf[1] & 127, p = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); p = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); p = 10; }
      if (buf.length < p + n) return; assert.equal(buf[1] & 128, 0, "le serveur ne masque jamais"); c.recues.push({ op: buf[0] & 15, d: Buffer.from(buf.subarray(p, p + n)) }); buf = buf.subarray(p + n); } });
  so.write(Buffer.concat([Buffer.from(`GET ${chemin} HTTP/1.1\r\nHost: 127.0.0.1:${s.port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n${entetes}\r\n`), suite]));
  c.jusqua = async (f, ms = 2000) => { const t = Date.now(); while (Date.now() - t < ms) { const x = f(); if (x) return x; await wait(5); } return null; };
  c.texte = () => c.recues.filter((t) => t.op === 1).map((t) => t.d.toString()).filter((t) => t[0] !== "@");
  c.code = () => { const f = c.recues.find((t) => t.op === 8); return f && f.d.readUInt16BE(0); };
  await c.jusqua(() => hs); return c;
}
/* client de Node (même API que les navigateurs) */
function client(salle, id, opt = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${opt.port || s.port}/ws?salle=${salle}&id=${id}`), c = { ws, recus: [], service: [] };
  ws.addEventListener("message", (e) => { if (e.data[0] === "@") c.service.push(e.data); else { c.recus.push(e.data); c.surMessage?.(e.data); } });
  c.envoyer = (pour, m, jetable) => ws.send((jetable ? "~" : "!") + pour + "\n" + m);
  c.pret = new Promise((r, ko) => { ws.addEventListener("open", () => r(c)); ws.addEventListener("error", ko); }); return c;
}
const jusqua = async (f, ms = 3000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await wait(5); } return false; };

test("ouverture : clé d'acceptation de l'exemple du RFC, message d'accueil", async () => {
  const c = await brut(); assert.match(c.tete, /^HTTP\/1.1 101/); assert.match(c.tete, /Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK\+xOo=/);
  await c.jusqua(() => c.recues.length); assert.match(c.recues[0].d.toString(), /^@bonjour \{"ip":"127\.0\.0\.1"/); c.so.destroy();
});
test("demandes refusées : autre site, mauvaise version, mauvais chemin, nom de salle invalide", async () => {
  for (const [chemin, ent, code] of [["/ws?salle=a", "Origin: http://ailleurs.example\r\n", 403], ["/autre", "", 404], ["/ws?salle=../x", "", 400], ["/ws", "", 400]]) { const c = await brut(chemin, ent); assert.match(c.tete, new RegExp("^HTTP/1.1 " + code), chemin); }
  const r = await new Promise((ok) => { const so = connect(s.port, "127.0.0.1", () => so.write("GET /ws?salle=a HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 8\r\n\r\n")); so.once("data", (d) => { ok(d.toString()); so.destroy(); }); });
  assert.match(r, /426/); assert.match(r, /Sec-WebSocket-Version: 13/);
});
test("fragments mêlés à un ping, envoyés octet par octet, et premier message collé à la demande", async () => {
  const b = await brut("/ws?salle=frag&id=b"), a = await brut("/ws?salle=frag&id=a", "", trame(1, "!b\ncollé"));
  assert.ok(await b.jusqua(() => b.texte()[0] === "collé"));
  const tout = Buffer.concat([trame(1, "!b\nBon", { fin: false }), trame(9, "tic"), trame(0, "jour ", { fin: false }), trame(0, Buffer.from("été").subarray(0, 1), { fin: false }), trame(0, Buffer.from("été").subarray(1))]);
  for (const o of tout) a.so.write(Buffer.from([o]));
  assert.ok(await b.jusqua(() => b.texte()[1] === "Bonjour été"), JSON.stringify(b.texte()));
  assert.ok(a.recues.some((t) => t.op === 10 && t.d.toString() === "tic"), "pong avec le même contenu"); a.so.destroy(); b.so.destroy();
});
test("tailles 125, 126, 65535, 65536 et 900 000 octets : contenu intact", async () => {
  const a = await client("gros", "a").pret, b = await client("gros", "b").pret;
  for (const n of [125, 126, 65535, 65536, 900000]) { const m = "é" + "x".repeat(n - 2 - 3); b.recus.length = 0; a.envoyer("b", m); assert.ok(await jusqua(() => b.recus.length), n + " octets"); assert.ok(b.recus[0] === m, n + " octets"); }
  a.ws.close(); b.ws.close();
});
test("fautes : le bon code de fermeture, puis la liaison est coupée", async () => {
  const cas = { "non masquée": [trame(1, "!\nx", { masque: false }), 1002], "bit réservé": [trame(1, "!\nx", { rsv: 0x40 }), 1002], "opcode inconnu": [trame(3, ""), 1002], "ping fragmenté": [trame(9, "", { fin: false }), 1002], "ping trop long": [trame(9, Buffer.alloc(126)), 1002], "suite sans début": [trame(0, "x"), 1002],
    "nouveau message au milieu d'un autre": [Buffer.concat([trame(1, "a", { fin: false }), trame(1, "b")]), 1002], "texte mal codé": [trame(1, Buffer.from([0x21, 0x0a, 0xff])), 1007], "binaire": [trame(2, "abc"), 1003], "trop gros annoncé": [Buffer.from([0x81, 0xff, 0, 0, 0, 1, 0, 0, 0, 0, 1, 2, 3, 4]), 1009], "code de fermeture interdit": [trame(8, Buffer.from([0x03, 0xed])), 1002], "fermeture normale": [trame(8, Buffer.from([0x03, 0xe8])), 1000] };
  await Promise.all(Object.entries(cas).map(async ([nom, [octets, code]]) => { const c = await brut(); c.so.write(octets); assert.ok(await c.jusqua(() => c.code()), nom + " : pas de fermeture"); assert.equal(c.code(), code, nom); assert.ok(await c.jusqua(() => c.ferme), nom + " : pas coupée"); }));
  const c = await brut(); for (let i = 0; i < 5; i++) c.so.write(trame(i ? 0 : 1, Buffer.alloc(300000, 97), { fin: false })); // la limite vaut pour la somme des fragments
  assert.ok(await c.jusqua(() => c.code() === 1009));
});
test("un message adressé n'arrive qu'à son destinataire ; sans adresse, à toute la salle sauf soi ; jamais à une autre salle", async () => {
  const [h, a, b, z] = await Promise.all([client("sec", "host").pret, client("sec", "a").pret, client("sec", "b").pret, client("autre", "a").pret]);
  h.envoyer("a", "secret"); h.envoyer("", "tous"); assert.ok(await jusqua(() => a.recus.length === 2 && b.recus.length === 1)); await wait(50);
  assert.deepEqual([a.recus, b.recus, h.recus, z.recus], [["secret", "tous"], ["tous"], [], []]); for (const c of [h, a, b, z]) c.ws.close();
});
test("l'arrivée de l'écran est annoncée aux téléphones", async () => {
  const a = await client("arr", "a").pret, h = await client("arr", "host").pret; assert.ok(await jusqua(() => a.service.includes("@arrivee host"))); a.ws.close(); h.ws.close();
});
test("30 téléphones à 60 messages/s : rien de perdu, dans l'ordre, et les clients qui tombent ne gênent personne", async () => {
  const h = await client("foule", "host").pret, vus = {}; let desordre = 0;
  h.surMessage = (m) => { const [id, n] = m.split(":"); if (+n !== (vus[id] ?? -1) + 1) desordre++; vus[id] = +n; };
  const tels = await Promise.all(Array.from({ length: 30 }, (_, i) => client("foule", "t" + i).pret)), chute = await Promise.all(Array.from({ length: 5 }, (_, i) => brut("/ws?salle=foule&id=x" + i)));
  for (let k = 0; k < 120; k++) { tels.forEach((t, i) => t.envoyer("host", `t${i}:${k}`)); if (k % 4 === 0) h.envoyer("", "etat" + k); if (k === 30) chute.forEach((c) => { c.so.write(trame(1, "!host\n", { fin: false })); c.so.resetAndDestroy(); }); await wait(16); }
  assert.ok(await jusqua(() => Object.values(vus).filter((n) => n === 119).length === 30), "tout est arrivé"); assert.equal(desordre, 0);
  assert.ok(await jusqua(() => tels.every((t) => t.recus.length === 30))); assert.equal(s.salles.get("foule").size, 31, "les clients tombés sont retirés");
  [h, ...tels].forEach((c) => c.ws.close()); assert.ok(await jusqua(() => !s.salles.has("foule")), "salle vide supprimée");
});
test("téléphone à la traîne : les entrées jetables sont jetées, pas les messages importants ; les autres continuent", async () => {
  const lent = await brut("/ws?salle=lent&id=lent"), vite = await client("lent", "vite").pret, h = await client("lent", "host").pret; lent.so.pause();
  const m = "x".repeat(8000); for (let i = 0; i < 1500; i++) { h.envoyer("", m, true); if (i % 50 === 0) await wait(5); } h.envoyer("", "FIN");
  assert.ok(await jusqua(() => vite.recus.at(-1) === "FIN")); lent.so.resume(); assert.ok(await lent.jusqua(() => lent.texte().at(-1) === "FIN", 5000), "le message important arrive");
  const n = lent.texte().length; assert.ok(n < 1500, `${n} reçus sur 1501`); lent.so.destroy(); vite.ws.close(); h.ws.close();
});
test("arrêt du serveur : fermeture propre (1001), puis reconnexion possible sur le même port", async () => {
  const s2 = await creerServeur({ port: 0, hote: "127.0.0.1" }), a = client("x", "a", { port: s2.port }); await a.pret; const code = new Promise((r) => a.ws.addEventListener("close", (e) => r(e.code)));
  await s2.fermer(); assert.equal(await code, 1001); const s3 = await creerServeur({ port: s2.port, hote: "127.0.0.1" }); assert.equal(s3.port, s2.port); await client("x", "a", { port: s3.port }).pret.then((c) => c.ws.close()); await s3.fermer();
});
