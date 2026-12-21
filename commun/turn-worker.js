/* Cloudflare Worker : distribue des identifiants TURN temporaires aux jeux de Villers.
   Le secret de la clé TURN reste dans le Worker (jamais dans le site, qui est public).
   À coller dans un Worker Cloudflare (Workers & Pages → Create → Hello World → Edit code), puis dans
   Settings → Variables and Secrets, ajouter deux secrets : TURN_KEY_ID et TURN_KEY_API_TOKEN (Realtime → TURN Server).
   Le jeu appelle ce Worker au démarrage et passe la réponse à RTCPeerConnection({ iceServers }).
   Ce fichier n'est pas chargé par le site : il sert seulement de référence. */
const ORIGINES = [
  "https://etiennec89.github.io", // site publié (GitHub Pages)
  "http://localhost:8000", "http://localhost:8765", "http://127.0.0.1:8765", // essais en local
];
const DUREE = 6 * 3600; // identifiants valables 6 h : une soirée

export default {
  async fetch(req, env) {
    const origine = req.headers.get("Origin") || "";
    const cors = { "Access-Control-Allow-Origin": ORIGINES.includes(origine) ? origine : ORIGINES[0], "Access-Control-Allow-Methods": "GET, OPTIONS", "Vary": "Origin" };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    // seuls les jeux de Villers (dans un navigateur) peuvent demander des identifiants
    if (!ORIGINES.includes(origine)) return new Response("origine refusée", { status: 403, headers: cors });
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: DUREE, customIdentifier: "villers" }),
    });
    if (!r.ok) return new Response("TURN indisponible", { status: 502, headers: cors });
    const { iceServers } = await r.json();
    return new Response(JSON.stringify({ iceServers, expire: Date.now() + DUREE * 1000 }), {
      headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  },
};
