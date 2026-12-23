// Ouvre la télé dans le navigateur de cet ordinateur.
// Sous Windows, un portable a souvent deux cartes graphiques et Chrome prend la petite. On ouvre donc Chrome (ou Edge) dans une fenêtre à part,
// avec son propre profil, en lui demandant la carte puissante : ce réglage est ignoré quand Chrome tourne déjà avec le profil habituel.
// Sans Chrome ni Edge, ou avec VILLERS_NAVIGATEUR=normal, c'est le navigateur par défaut.
import { existsSync } from "node:fs"; import { join } from "node:path"; import { spawn } from "node:child_process";

const CHEMINS = [["Google", "Chrome", "Application", "chrome.exe"], ["Microsoft", "Edge", "Application", "msedge.exe"]];
export function trouverChrome(env = process.env, existe = existsSync) {
  for (const c of CHEMINS) for (const d of [env.ProgramFiles, env["ProgramFiles(x86)"], env.LOCALAPPDATA]) if (d && existe(join(d, ...c))) return join(d, ...c);
  return null;
}
// rend [programme, arguments, carte puissante demandée ?]
export function commande(url, plateforme = process.platform, env = process.env, existe = existsSync) {
  if (plateforme === "win32") {
    const chrome = env.VILLERS_NAVIGATEUR === "normal" || !env.LOCALAPPDATA ? null : trouverChrome(env, existe);
    if (chrome) return [chrome, ["--user-data-dir=" + join(env.LOCALAPPDATA, "VillersJeux", "tele"), "--force_high_performance_gpu", "--autoplay-policy=no-user-gesture-required", "--no-first-run", "--no-default-browser-check", "--start-maximized", url], true];
    return ["cmd", ["/c", "start", "", url], false];
  }
  return [plateforme === "darwin" ? "open" : "xdg-open", [url], false];
}
export function ouvrirNavigateur(url) {
  const [cmd, args, puissante] = commande(url), secours = () => console.log("Ouvre cette adresse dans le navigateur : " + url);
  spawn(cmd, args, { stdio: "ignore", detached: true, windowsHide: !puissante }).on("error", () => { if (!puissante) return secours(); spawn("cmd", ["/c", "start", "", url], { stdio: "ignore", detached: true, windowsHide: true }).on("error", secours).unref(); }).unref();
  if (puissante) console.log("  La télé s'ouvre dans sa propre fenêtre, sur la carte graphique puissante.\n");
}
