import { readFileSync, existsSync } from "node:fs"; import { join } from "node:path";
/* Ménage l'ordinateur pendant les tests : on attend un peu de mémoire libre avant d'ouvrir un Chrome,
   et il tourne en priorité basse pour que la machine reste utilisable. */
import { freemem, setPriority, constants } from "node:os";
export async function attendreMemoire(go = 3, maxMs = 45000) {
  const fin = Date.now() + maxMs;
  while (freemem() < go * 1e9 && Date.now() < fin) await new Promise((r) => setTimeout(r, 1000));
  if (freemem() < 1.2e9) throw new Error("Mémoire presque pleine : test non lancé pour ne pas bloquer l'ordinateur.");
}
export function basse(proc) { try { setPriority(proc.pid, constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* déjà fermé */ } return proc; }

// Chrome choisit lui-même un port libre (--remote-debugging-port=0) et l'écrit dans son profil : deux tests en même temps ne se croisent jamais.
export async function portChrome(profil, secondes = 30) {
  for (let i = 0; i < secondes * 10; i++) { try { const p = +readFileSync(join(profil, "DevToolsActivePort"), "utf8").split("\n")[0]; if (p) return p; } catch { /* pas encore écrit */ } await new Promise((r) => setTimeout(r, 100)); }
  throw new Error("Chrome n'a pas démarré en " + secondes + " s");
}

/** Le navigateur des tests : variable CHROME, sinon Chrome, sinon Edge (même moteur, déjà installé sous Windows). */
export const NAVIGATEUR = process.env.CHROME || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find((f) => existsSync(f)) || "chrome";
