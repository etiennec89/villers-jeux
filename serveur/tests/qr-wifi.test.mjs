// node --test serveur/tests/   QR d'accès Wi-Fi (valeurs inventées) : texte normalisé, dessin fidèle au QR, mot de passe par l'entrée standard.
import test from "node:test"; import assert from "node:assert/strict"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { texteWifi, dessiner } from "../qr-wifi.mjs"; import "../../commun/qr.js";
test("caractères spéciaux protégés, réseau ouvert", () => {
  assert.equal(texteWifi('Salon;1', 'a:b"c\\d,e'), 'WIFI:T:WPA;S:Salon\\;1;P:a\\:b\\"c\\\\d\\,e;;'); assert.equal(texteWifi("Libre", ""), "WIFI:T:nopass;S:Libre;;");
});
test("le dessin relu redonne exactement le QR, avec une marge blanche", () => {
  const m = globalThis.VillersQR.matrice(texteWifi("PC été", "motdepasse")).modules, n = m.length;
  const r = spawnSync(process.execPath, [fileURLToPath(new URL("../qr-wifi.mjs", import.meta.url))], { input: "PC été\r\nmotdepasse\r\n", encoding: "utf8" }); assert.equal(r.status, 0, r.stderr); assert.ok(!r.stdout.includes("motdepasse"));
  assert.equal(r.stdout.trim(), dessiner(m).trim());
  const l = dessiner(m).split("\n").map((x) => x.replace(/\x1b\[[\d;]*m/g, "").slice(2)), lu = (y, x) => { const c = l[y >> 1][x]; return y % 2 ? "█▄".includes(c) : "█▀".includes(c); };
  for (let y = -3; y < n + 3; y++) for (let x = -3; x < n + 3; x++) assert.equal(lu(y + 3, x + 3), !!(m[y] && m[y][x]), y + "," + x);
});
