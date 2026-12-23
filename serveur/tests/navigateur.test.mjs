import { test } from "node:test"; import assert from "node:assert/strict"; import { join } from "node:path";
import { commande, trouverChrome } from "../navigateur.mjs";
const env = { ProgramFiles: "P", "ProgramFiles(x86)": "X", LOCALAPPDATA: "L" }, url = "http://localhost:8080/";
const chrome = join("P", "Google", "Chrome", "Application", "chrome.exe"), edge = join("X", "Microsoft", "Edge", "Application", "msedge.exe");
test("Windows avec Chrome : fenêtre à part, sur la carte puissante", () => {
  const [cmd, args, puissante] = commande(url, "win32", env, (f) => f === chrome || f === edge);
  assert.equal(cmd, chrome); assert.ok(puissante); assert.ok(args.includes("--force_high_performance_gpu")); assert.ok(args[0].startsWith("--user-data-dir=" + join("L", "VillersJeux"))); assert.equal(args.at(-1), url);
});
test("sans Chrome, Edge ; sans rien, le navigateur par défaut", () => {
  assert.equal(trouverChrome(env, (f) => f === edge), edge);
  assert.deepEqual(commande(url, "win32", env, () => false), ["cmd", ["/c", "start", "", url], false]);
});
test("on peut garder son navigateur habituel", () => assert.equal(commande(url, "win32", { ...env, VILLERS_NAVIGATEUR: "normal" }, () => true)[0], "cmd"));
test("Mac et Linux : rien ne change", () => { assert.deepEqual(commande(url, "darwin", {}, () => true), ["open", [url], false]); assert.equal(commande(url, "linux", {}, () => true)[0], "xdg-open"); });
