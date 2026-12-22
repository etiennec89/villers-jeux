// QR code d'accès Wi-Fi dessiné dans la fenêtre noire. Le nom du réseau (1re ligne) et le mot de passe (2e ligne) arrivent par l'entrée
// standard, jamais en argument (visible dans la liste des processus) ; rien n'est écrit sur le disque. Lancé par partage-wifi.ps1.
import { pathToFileURL } from "node:url";
const proteger = (s) => s.replace(/([\\;,:"])/g, "\\$1");
export const texteWifi = (nom, passe) => `WIFI:T:${passe ? "WPA" : "nopass"};S:${proteger(nom)};${passe ? `P:${proteger(passe)};` : ""};`;
/* deux lignes du QR par ligne de texte ; noir sur blanc quel que soit le thème de la fenêtre */
export function dessiner(modules, marge = 3) {
  const n = modules.length, noir = (l, c) => !!(modules[l] && modules[l][c]), lignes = [];
  for (let l = -marge; l < n + marge; l += 2) { let t = ""; for (let c = -marge; c < n + marge; c++) t += noir(l, c) ? (noir(l + 1, c) ? "█" : "▀") : noir(l + 1, c) ? "▄" : " "; lignes.push("  \x1b[38;2;0;0;0;48;2;255;255;255m" + t + "\x1b[0m"); }
  return lignes.join("\n");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let e = ""; process.stdin.setEncoding("utf8"); for await (const d of process.stdin) e += d;
  const [nom, passe = ""] = e.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (!nom) process.exit(1);
  await import("../commun/qr.js");
  console.log("\n" + dessiner(globalThis.VillersQR.matrice(texteWifi(nom, passe)).modules) + "\n");
}
