// WebSocket côté serveur, écrit à la main (RFC 6455), sans dépendance.
// const c = accepter(req, socket, tete, { limite }) → null si la demande est refusée, sinon une Connexion :
//   c.surTexte = (texte) => {}   c.surFin = () => {}   c.envoyer(texte)   c.ping()   c.fermer(code, raison)   c.couper()
//   c.enAttente : octets pas encore partis (téléphone lent)   c.vuA : heure du dernier octet reçu
import { createHash } from "node:crypto";
const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const CONTINUATION = 0, TEXTE = 1, BINAIRE = 2, FERMETURE = 8, PING = 9, PONG = 10;
const codeValide = (c) => (c >= 1000 && c <= 1014 && c !== 1004 && c !== 1005 && c !== 1006) || (c >= 3000 && c <= 4999);
const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

export function trame(op, donnees) { // trame complète, non masquée (c'est la règle dans le sens serveur → navigateur)
  const n = donnees.length, petit = n < 126, moyen = n < 65536, t = Buffer.allocUnsafe((petit ? 2 : moyen ? 4 : 10) + n);
  t[0] = 0x80 | op;
  if (petit) t[1] = n; else if (moyen) { t[1] = 126; t.writeUInt16BE(n, 2); } else { t[1] = 127; t.writeBigUInt64BE(BigInt(n), 2); }
  donnees.copy(t, t.length - n);
  return t;
}
/* prépare une trame de texte une seule fois quand elle part vers plusieurs téléphones */
export const trameTexte = (s) => trame(TEXTE, Buffer.from(s, "utf8"));

export class Connexion {
  constructor(socket, { limite = 1 << 20 } = {}) {
    this.socket = socket; this.limite = limite; this.surTexte = this.surFin = null; this.vuA = Date.now();
    this.recu = Buffer.alloc(0); this.besoin = 2; // octets qu'il faut avoir avant de pouvoir avancer
    this.morceaux = []; this.taille = 0; this.op = 0; // message en cours (fragments)
    this.fermee = this.finie = false;
    socket.setNoDelay(true); socket.setTimeout(0);
    socket.on("data", (d) => this.lire(d));
    socket.on("error", () => {});
    socket.on("end", () => socket.end());
    socket.on("close", () => { if (this.finie) return; this.finie = this.fermee = true; clearTimeout(this.minuterie); this.surFin?.(); });
  }
  get enAttente() { return this.socket.writableLength; }
  lire(d) {
    this.vuA = Date.now(); if (this.fermee && this.recuFermeture) return;
    this.recu = this.recu.length ? Buffer.concat([this.recu, d]) : d;
    while (this.recu.length >= this.besoin) { this.besoin = 2; if (!this.avancer()) break; }
  }
  /* lit une trame ; false s'il manque des octets (this.besoin dit combien) ou si la connexion se termine */
  avancer() {
    const r = this.recu, fin = r[0] & 0x80, op = r[0] & 0x0f; let n = r[1] & 0x7f, p = 2;
    if (r[0] & 0x70) return this.erreur(1002, "extension inconnue");
    if (!(r[1] & 0x80)) return this.erreur(1002, "trame non masquée");
    if (op >= 8 ? !fin || n > 125 || op > PONG : op > BINAIRE) return this.erreur(1002, "trame invalide");
    if (n === 126) { if (r.length < 4) { this.besoin = 4; return false; } n = r.readUInt16BE(2); p = 4; }
    else if (n === 127) { if (r.length < 10) { this.besoin = 10; return false; } const g = r.readBigUInt64BE(2); if (g > BigInt(this.limite)) return this.erreur(1009, "message trop gros"); n = Number(g); p = 10; }
    if (op < 8 && this.taille + n > this.limite) return this.erreur(1009, "message trop gros");
    if (r.length < p + 4 + n) { this.besoin = p + 4 + n; return false; }
    const cle = r.subarray(p, p + 4), d = Buffer.from(r.subarray(p + 4, p + 4 + n));
    for (let i = 0; i < n; i++) d[i] ^= cle[i & 3];
    this.recu = r.subarray(p + 4 + n);
    if (op === PING) { if (!this.fermee) this.ecrire(trame(PONG, d)); return true; }
    if (op === PONG) return true;
    if (op === FERMETURE) return this.finRecue(d);
    if (op === CONTINUATION ? !this.op : this.op) return this.erreur(1002, "fragment inattendu");
    if (op) this.op = op;
    this.morceaux.push(d); this.taille += n;
    if (!fin) { if (this.morceaux.length > 4096) return this.erreur(1009, "trop de fragments"); return true; }
    const tout = this.morceaux.length === 1 ? d : Buffer.concat(this.morceaux), genre = this.op;
    this.morceaux = []; this.taille = 0; this.op = 0;
    if (genre === BINAIRE) return this.erreur(1003, "texte seulement");
    let s; try { s = utf8.decode(tout); } catch { return this.erreur(1007, "texte mal codé"); }
    if (!this.fermee) this.surTexte?.(s);
    return true;
  }
  finRecue(d) {
    this.recuFermeture = true;
    let code = d.length >= 2 ? d.readUInt16BE(0) : 1000;
    if (d.length === 1 || !codeValide(code)) code = 1002;
    else { try { utf8.decode(d.subarray(2)); } catch { code = 1007; } }
    if (!this.fermee) { this.fermee = true; const b = Buffer.alloc(2); b.writeUInt16BE(code); this.ecrire(trame(FERMETURE, b)); }
    this.socket.end(); this.delai(); return false;
  }
  erreur(code, raison) { this.recuFermeture = true; this.recu = Buffer.alloc(0); this.fermer(code, raison); this.socket.end(); return false; }
  ecrire(t) { if (!this.socket.destroyed && this.socket.writable) this.socket.write(t); }
  envoyer(s) { this.envoyerTrame(trameTexte(s)); }
  envoyerTrame(t) { if (!this.fermee) this.ecrire(t); }
  ping() { if (!this.fermee) this.ecrire(trame(PING, Buffer.alloc(0))); }
  fermer(code = 1000, raison = "") {
    if (this.fermee) return; this.fermee = true;
    const r = Buffer.from(raison, "utf8").subarray(0, 120), b = Buffer.alloc(2 + r.length); b.writeUInt16BE(code); r.copy(b, 2);
    this.ecrire(trame(FERMETURE, b)); this.delai();
  }
  delai() { clearTimeout(this.minuterie); this.minuterie = setTimeout(() => this.couper(), 2000); this.minuterie.unref?.(); } // l'autre côté ne répond pas à la fermeture
  couper() { this.socket.destroy(); }
}

export function accepter(req, socket, tete, opt) {
  const refuser = (statut, plus = "") => { socket.on("error", () => {}); socket.end(`HTTP/1.1 ${statut}\r\nConnection: close\r\nContent-Length: 0\r\n${plus}\r\n`); return null; };
  const cle = req.headers["sec-websocket-key"] || "";
  if (req.method !== "GET" || !/^websocket$/i.test(req.headers.upgrade || "") || !/^[A-Za-z0-9+/]{22}==$/.test(cle)) return refuser("400 Bad Request");
  if (req.headers["sec-websocket-version"] !== "13") return refuser("426 Upgrade Required", "Sec-WebSocket-Version: 13\r\n");
  socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + createHash("sha1").update(cle + GUID).digest("base64") + "\r\n\r\n");
  const c = new Connexion(socket, opt);
  if (tete && tete.length) setImmediate(() => c.lire(tete)); // des trames peuvent arriver collées à la demande
  return c;
}
