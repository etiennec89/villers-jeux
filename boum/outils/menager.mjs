/* Ménage l'ordinateur pendant les tests : on attend un peu de mémoire libre avant d'ouvrir un Chrome,
   et il tourne en priorité basse pour que la machine reste utilisable. */
import { freemem, setPriority, constants } from "node:os";
export async function attendreMemoire(go = 3, maxMs = 45000) {
  const fin = Date.now() + maxMs;
  while (freemem() < go * 1e9 && Date.now() < fin) await new Promise((r) => setTimeout(r, 1000));
  if (freemem() < 1.2e9) throw new Error("Mémoire presque pleine : test non lancé pour ne pas bloquer l'ordinateur.");
}
export function basse(proc) { try { setPriority(proc.pid, constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* déjà fermé */ } return proc; }
