/* Réseau v2 des jeux de Villers (Villers Boum ! d'abord, puis à proposer au kart et à l'atelier).
   Signalisation, par ordre de préférence :
     a) page servie par serveur/serveur.mjs : WebSocket vers cet ordinateur, sans Internet. Il sert AUSSI de relais, sans
        limite de débit : même si WebRTC échoue, on joue à 60 images/s (link.kind / hub.kind = "serveur") ;
     b) Supabase Realtime ("supabase") ;   c) BroadcastChannel entre onglets d'un même navigateur ("local").
   Puis WebRTC direct téléphone → écran avec DEUX canaux :
     - "d" rapide (non ordonné, sans renvoi) : entrées de jeu, ping. Chaque message porte l'état complet.
     - "c" fiable (ordonné) : lobby, menus, choix du personnage.
   Si la connexion directe échoue, tout passe par le relais (Supabase : plus lent, signalé à l'écran).

   Corrige par rapport à kart/net.js : messages de menu perdables, tentatives de reconnexion jamais remises à
   zéro, ancien canal qui relançait une reconnexion parasite, pas de mesure de latence. Et, depuis cette version :
     - chaque tentative de connexion porte un numéro de génération "g" : les réponses et candidats ICE d'une
       tentative abandonnée sont ignorés des deux côtés (plus de réponse périmée appliquée à la nouvelle connexion) ;
     - chaque chargement de la manette a un identifiant de session "sid" : un "hello" de la même session
       (reconnexion du relais) ne casse plus le lien direct, un "hello" d'une autre session (page rechargée) repart de zéro ;
     - détection d'un lien direct mort sans attendre la fermeture du canal (ICE peut mettre 30 s) : plus rien reçu
       en direct depuis 3,5 s → on passe au relais et on relance une connexion ; si le lien direct revient, on le reprend ;
     - le téléphone surveille son lien toutes les 500 ms (canal fermé, pc.close(), veille puis retour de l'application,
       retour du réseau) et se reconnecte avec une attente croissante (300 ms puis 1 s, 2 s… 6 s), remise à zéro
       dès que le lien a tenu plus de 5 s ;
     - l'écran retire les téléphones fantômes (rien reçu depuis 8 s) sans toucher à la place du joueur : c'est au jeu
       de conserver le pid (onLeave puis onJoin avec le même pid = même joueur) ;
     - débit limité vers Supabase (30 messages/s avec une petite rafale) pour que 20 téléphones qui arrivent en même
       temps ne se fassent pas jeter des messages de signalisation ;
     - mesure : aller-retour (médiane et p95 sur 30 mesures), pertes de ping, type de chemin ICE.

   onJoin : nouvelle = true quand c'est une nouvelle session du téléphone (premier contact, page rechargée, écran rechargé) :
            le jeu doit alors remettre à zéro ses compteurs de séquence (les compteurs du téléphone repartent de 0).
   Écran  : const hub = Net2Hub(salle, { onJoin(pid, nouvelle), onLeave(pid), onMsg(pid, m), onLink(pid, "direct"|"relais"), onStatus(st) }, { prefix })
            hub.send(pid, m, fiable)   hub.sendAll(m, fiable)   hub.direct(pid)
            hub.info(pid) → { lien, rtt, med, p95, n, perte (0..1, sur les 30 derniers pings), cand ("host"|"srflx"|"relay"|"?"), age }
   Téléphone : const link = Net2Link(salle, pid, { onMsg(m), onLink("direct"|"relais"), onStatus(st), onRtt(ms) }, { prefix })
            link.send(m, fiable)   link.rtt()   link.direct()   link.info() → { lien, rtt, med, p95, n }
            link.rejoin()  (nouveau "hello")   link.reconnect()  (force une nouvelle connexion directe)   link.pc()  (pour les tests)
   window.VillersReseau : serveur() → réponse de /api/villers ou null ; adresses() → adresses LAN ; surAdresses(fn) ;
            perdu() → true si le serveur local ne répond plus depuis 3 s ; canal(nom, id, …) → WebSocket local (commun/salon.js).
   Le ping est géré ici : le téléphone envoie {t:"ping"} chaque seconde sur "d", l'écran répond aussitôt par le chemin
   d'où il vient. */
(function () {
  "use strict";
  const ICE = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }];
  const ESSAIS_LOCAL = 4;       // avec le serveur local, le relais suffit : après 4 échecs, WebRTC n'est retenté que toutes les 30 s
  const CH = 12000;
  const SILENCE_DIRECT = 3500;  // plus rien reçu en direct depuis ce délai (ms) : le lien direct est tenu pour mort
  const FANTOME = 8000;         // plus rien reçu du tout depuis ce délai (ms) : l'écran retire le téléphone
  const FENETRE = 30;           // nombre de mesures gardées pour la médiane / le p95 / les pertes

  function packer(send) { // découpe les gros messages (canal fiable uniquement en pratique)
    return (m) => { const str = typeof m === "string" ? m : JSON.stringify(m); if (str.length <= CH) return send(str);
      const id = Math.random().toString(36).slice(2, 8), n = Math.ceil(str.length / CH);
      for (let i = 0; i < n; i++) send(JSON.stringify({ _c: id, n, i, d: str.slice(i * CH, (i + 1) * CH) })); };
  }
  function unpacker(deliver) {
    const buf = {};
    return (str) => { let m; try { m = typeof str === "string" ? JSON.parse(str) : str; } catch (e) { return; }
      if (m && m._c) {
        const now = Date.now();
        for (const k in buf) if (now - buf[k].t > 10000) delete buf[k]; // morceaux orphelins
        const b = buf[m._c] || (buf[m._c] = { n: m.n, got: 0, parts: [], t: now });
        if (b.parts[m.i] == null) { b.parts[m.i] = m.d; b.got++; }
        if (b.got === b.n) { delete buf[m._c]; try { deliver(JSON.parse(b.parts.join(""))); } catch (e) { /* */ } }
        return; }
      deliver(m); };
  }

  /* Limite le débit vers Supabase : jetons à 30/s, rafale de 12. Les messages en trop attendent (file de 300 au plus). */
  function pacer(raw) {
    const q = []; let tok = 12, last = Date.now(), timer = null;
    function pump() {
      timer = null; const now = Date.now(); tok = Math.min(12, tok + (now - last) * 0.03); last = now;
      while (q.length && tok >= 1) { tok--; raw(q.shift()); }
      if (q.length) timer = setTimeout(pump, 35);
    }
    return (p) => { if (q.length > 300) q.shift(); q.push(p); if (!timer) pump(); };
  }

  /* ================= serveur local (serveur/serveur.mjs) ================= */
  let sonde, dejaPerdu = 0; const abonnes = [], coupes = new Set();
  /* Sonde synchrone, une seule fois par page : elle vise l'ordinateur qui vient de servir la page (quelques ms), et l'adresse du
     QR code doit être connue tout de suite. Rien n'est demandé en https (GitHub Pages) : le serveur local est en http. */
  function serveur() {
    if (sonde !== undefined) return sonde;
    sonde = null; if (location.protocol !== "http:") return sonde;
    let vu = false; try { vu = sessionStorage.getItem("villers_serveur") === "1"; } catch (e) { /* */ }
    try {
      const x = new XMLHttpRequest(); x.open("GET", "/api/villers", false); x.send();
      if (x.status === 200) { const d = JSON.parse(x.responseText); if (d && d.ok && Array.isArray(d.adresses)) sonde = d; }
    } catch (e) { if (vu) sonde = { ok: true, adresses: [], salle: "", ecran: false }; } // il était là : le WebSocket le retrouvera
    try { sessionStorage.setItem("villers_serveur", sonde ? "1" : "0"); } catch (e) { /* */ }
    return sonde;
  }
  function majAdresses(l) { // l'ordinateur a changé de réseau (Wi-Fi, partage de connexion…) : les QR codes doivent suivre
    if (!sonde || !Array.isArray(l) || l.join() === sonde.adresses.join()) return;
    sonde.adresses = l; abonnes.forEach((f) => { try { f(l); } catch (e) { /* */ } });
  }
  /* Canal WebSocket : reconnexion automatique (0,3 s puis de plus en plus espacée, 3 s au plus), surveillance du silence. */
  function canalServeur(nom, id, onMsg, onStatus, onArrivee) {
    const moi = {}; let ws = null, pret = false, essais = 0, recu = 0, depuis = 0, timer = null, ip = ""; const attente = [];
    const url = "ws://" + location.host + "/ws?salle=" + encodeURIComponent(nom) + "&id=" + encodeURIComponent(id || "");
    function ouvrir() {
      clearTimeout(timer); timer = null; const w = ws = new WebSocket(url); depuis = Date.now();
      w.onmessage = (e) => {
        if (ws !== w) return; recu = Date.now(); const t = e.data;
        if (t[0] !== "@") { let m; try { m = JSON.parse(t); } catch (x) { return; } onMsg(m); return; }
        if (t.startsWith("@bonjour ")) { // accueilli : les messages en attente partent, puis le jeu se réinscrit
          const d = JSON.parse(t.slice(9)); ip = d.ip; majAdresses(d.adresses);
          pret = true; essais = 0; coupes.delete(moi); if (!coupes.size) dejaPerdu = 0;
          attente.splice(0).forEach((p) => emettre(p, false)); onStatus && onStatus("SUBSCRIBED");
        } else if (t.startsWith("@adresses ")) majAdresses(JSON.parse(t.slice(10)));
        else if (t.startsWith("@arrivee ")) onArrivee && onArrivee(t.slice(9));
      };
      w.onclose = () => { if (ws === w) tombe(); };
    }
    function tombe() {
      const w = ws; ws = null; if (w) { w.onclose = w.onmessage = null; try { w.close(); } catch (e) { /* */ } }
      if (pret) { pret = false; onStatus && onStatus("CLOSED"); }
      coupes.add(moi); if (!dejaPerdu) dejaPerdu = Date.now();
      clearTimeout(timer); timer = setTimeout(ouvrir, Math.min(2500, 300 * Math.pow(1.7, essais++)) * (0.8 + 0.4 * Math.random()));
    }
    function emettre(p, jetable) {
      if (jetable && ws.bufferedAmount > 8000) return; // Wi-Fi saturé : l'état complet suivant rattrapera
      ws.send((jetable ? "~" : "!") + (p.to || "") + "\n" + JSON.stringify(p));
    }
    setInterval(() => { // Wi-Fi coupé sans fermeture : le serveur donne signe de vie toutes les 3 s
      const now = Date.now(); if (ws && (pret ? now - recu > 9000 : now - depuis > 5000)) tombe();
    }, 1500);
    const reveil = () => { essais = 0; if (!ws) ouvrir(); else if (pret && Date.now() - recu > 5000) { tombe(); ouvrir(); } };
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reveil(); });
    window.addEventListener("online", reveil); window.addEventListener("pageshow", (e) => { if (e.persisted) reveil(); });
    ouvrir();
    return {
      kind: "serveur",
      send: (p, jetable) => { if (pret && ws && ws.readyState === 1) emettre(p, jetable); else if (!jetable && p.k !== "hb" && p.k !== "hello") { attente.push(p); if (attente.length > 300) attente.shift(); } },
      /* Les navigateurs cachent leur adresse locale derrière un nom « .local » que beaucoup de Wi-Fi ne savent pas résoudre.
         Le serveur, lui, connaît l'adresse : on ajoute les mêmes candidats ICE avec la vraie adresse. */
      candidats: (l) => {
        const ips = !/^(127\.|::1)/.test(ip) ? [ip] : sonde.adresses.slice(0, 3).map((a) => new URL(a).hostname), plus = [];
        l.forEach((c) => { const m = /^(candidate:\S+ \d+ udp \d+ )\S+\.local( .*)$/i.exec(c.candidate || ""); if (m) ips.forEach((x) => { if (x) plus.push(Object.assign({}, c, { candidate: m[1] + x + m[2] })); }); });
        return l.concat(plus);
      }
    };
  }
  window.VillersReseau = { serveur, canal: canalServeur, adresses: () => (serveur() ? sonde.adresses.slice() : []), surAdresses: (f) => { abonnes.push(f); }, perdu: () => !!dejaPerdu && Date.now() - dejaPerdu > 3000 };

  function channel(room, onMsg, onStatus, prefix, id, onArrivee) {
    const C = window.CONFIG || {};
    const name = (prefix || "villers-") + room;
    if (serveur()) return canalServeur(name, id, onMsg, onStatus, onArrivee);
    if (C.SUPABASE_URL && C.SUPABASE_KEY && window.supabase) {
      const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { realtime: { params: { eventsPerSecond: 40 } } });
      const ch = sb.channel(name, { config: { broadcast: { self: false, ack: false } } });
      let ready = false; const pre = [];
      const paced = pacer((p) => { try { ch.send({ type: "broadcast", event: "m", payload: p }); } catch (e) { /* */ } });
      ch.on("broadcast", { event: "m" }, (e) => onMsg(e.payload));
      ch.subscribe((st) => {
        if (st === "SUBSCRIBED") { ready = true; pre.splice(0).forEach(paced); }
        else ready = false;
        onStatus && onStatus(st);
      });
      return { kind: "supabase", send: (p) => { if (ready) paced(p); else { pre.push(p); if (pre.length > 300) pre.shift(); } } };
    }
    const bc = new BroadcastChannel(name);
    bc.onmessage = (e) => onMsg(e.data);
    setTimeout(() => onStatus && onStatus("SUBSCRIBED"), 0);
    return { kind: "local", send: (p) => bc.postMessage(p) };
  }

  const ice = (ch) => ({ iceServers: ch.kind === "serveur" ? [] : ICE }); // en local, aucun serveur STUN : il n'y a peut-être pas d'Internet
  const candidats = (ch, l) => (ch.candidats ? ch.candidats(l) : l);

  /* Les candidats ICE sont regroupés (un message toutes les 120 ms au plus) pour ne pas saturer
     la signalisation quand 20 téléphones se connectent en même temps. */
  function candBatcher(sendBatch) {
    let pend = [], t = null;
    return (c) => { pend.push(c); if (!t) t = setTimeout(() => { t = null; const b = pend; pend = []; if (b.length) sendBatch(b); }, 120); };
  }

  async function candType(pc) { // "host" (réseau local), "srflx" (via la box), "relay"…
    try {
      const st = await pc.getStats(); let pair = null; const loc = {};
      st.forEach((r) => { if (r.type === "candidate-pair" && (r.selected || r.nominated) && r.state === "succeeded") pair = r; if (r.type === "local-candidate") loc[r.id] = r; });
      return pair && loc[pair.localCandidateId] ? loc[pair.localCandidateId].candidateType : "?";
    } catch (e) { return "?"; }
  }

  function stats(arr) { // médiane et p95 d'une liste de mesures
    if (!arr.length) return { med: null, p95: null, n: 0 };
    const s = arr.slice().sort((a, b) => a - b), n = s.length;
    return { med: s[Math.floor(n / 2)], p95: s[Math.min(n - 1, Math.ceil(0.95 * n) - 1)], n };
  }
  const pousser = (a, v) => { a.push(v); if (a.length > FENETRE) a.shift(); };

  /* ================= côté écran ================= */
  window.Net2Hub = function (room, h, opt) {
    opt = opt || {};
    const peers = {}; // pid -> { pc, d, c, g, sid, last, lastD, dead, rtt, rtts[], fenetre[], lastPing, rk, cand, pend[] }
    const ch = channel(room, onSig, h.onStatus, opt.prefix, "host");
    const relayIn = {};
    const neuf = (sid) => ({ last: Date.now(), lastD: 0, sid, dead: false, rtts: [], fenetre: [], rtt: null, lastPing: null, rk: null, pend: [] });
    const ouvert = (P) => !!(P && P.c && P.c.readyState === "open" && !P.dead);

    function notePing(P, m) { // aller-retour annoncé par le téléphone + pertes (trous dans les numéros de ping)
      if (!P) return;
      if (typeof m.id === "number") {
        const d = P.lastPing == null ? 1 : m.id - P.lastPing;
        if (d >= 1 && d <= FENETRE) { for (let k = 1; k < d; k++) pousser(P.fenetre, false); pousser(P.fenetre, true); P.lastPing = m.id; }
        else if (d <= 0 && d > -5) { /* ping en retard ou en double */ }
        else { pousser(P.fenetre, true); P.lastPing = m.id; } // le téléphone a redémarré ses numéros
      }
      if (m.rk != null && m.rk !== P.rk && typeof m.rtt === "number") { P.rk = m.rk; P.rtt = m.rtt; pousser(P.rtts, m.rtt); }
    }
    function deliver(pid, m, direct) {
      const P = peers[pid];
      if (P) {
        P.last = Date.now();
        if (direct) { P.lastD = P.last; if (P.dead) { P.dead = false; if (P.c && P.c.readyState === "open") h.onLink && h.onLink(pid, "direct"); } }
      }
      if (m && m.t === "ping") { // réponse immédiate, sans attendre la boucle de jeu, par le chemin d'où le ping est venu
        notePing(P, m);
        envoyer(pid, { t: "pong", id: m.id, t0: m.t0 }, false, !direct); return;
      }
      h.onMsg && h.onMsg(pid, m);
    }
    function onSig(p) {
      if (!p || p.to !== "host") return;
      const pid = p.from;
      if (p.k === "hello") {
        const P = peers[pid];
        if (P && (!P.sid || P.sid === p.sid) && p.sid) { P.sid = p.sid; P.last = Date.now(); h.onJoin && h.onJoin(pid, false); return; } // même session (relais reconnecté) : on garde le lien direct
        if (P) closePeer(pid, true);
        peers[pid] = neuf(p.sid); h.onJoin && h.onJoin(pid, true); return; // autre session (page rechargée) : on repart de zéro
      }
      if (!peers[pid]) { peers[pid] = neuf(p.sid); h.onJoin && h.onJoin(pid, true); }
      peers[pid].last = Date.now(); if (!peers[pid].sid && p.sid) peers[pid].sid = p.sid;
      if (p.k === "sig") signal(pid, p.d);
      else if (p.k === "app") { const u = relayIn[pid] || (relayIn[pid] = unpacker((m) => deliver(pid, m, false))); u(p.m); }
    }
    async function signal(pid, d) {
      const P = peers[pid]; if (!P || !d) return;
      try {
        if (d.sdp) {
          if (P.pc) { const old = P.pc; P.pc = null; const avait = !!P.c; P.d = P.c = null; try { old.close(); } catch (e) { /* */ } if (avait) h.onLink && h.onLink(pid, "relais"); }
          const g = d.g, pc = new RTCPeerConnection(ice(ch)); P.pc = pc; P.g = g; P.dead = false;
          const cands = candBatcher((b) => ch.send({ k: "sig", to: pid, from: "host", d: { cands: candidats(ch, b), g } }));
          pc.onicecandidate = (e) => { if (e.candidate && P.pc === pc) cands(e.candidate.toJSON()); };
          pc.ondatachannel = (e) => {
            const dc = e.channel; if (P.pc !== pc) return;
            const un = unpacker((m) => deliver(pid, m, true));
            dc.onmessage = (ev) => { if (P.pc === pc) un(ev.data); };
            if (dc.label === "c") {
              P.c = dc;
              dc.onopen = () => { if (P.pc !== pc) return; P.lastD = Date.now(); P.dead = false; h.onLink && h.onLink(pid, "direct"); candType(pc).then((t) => { if (P.pc === pc) P.cand = t; }); };
              dc.onclose = () => { if (P.pc === pc && P.c === dc) { P.c = null; h.onLink && h.onLink(pid, "relais"); } };
            } else {
              P.d = dc; dc.onclose = () => { if (P.d === dc) P.d = null; };
            }
          };
          await pc.setRemoteDescription(d.sdp); if (P.pc !== pc) return;
          const ans = await pc.createAnswer(); if (P.pc !== pc) return;
          await pc.setLocalDescription(ans); if (P.pc !== pc) return;
          ch.send({ k: "sig", to: pid, from: "host", d: { sdp: pc.localDescription.toJSON(), g } });
          const att = P.pend.filter((x) => x.g === g); P.pend = [];
          att.forEach((x) => pc.addIceCandidate(x.c).catch(() => {}));
        } else if (d.cands) {
          if (P.pc && P.g === d.g && P.pc.remoteDescription) d.cands.forEach((c) => P.pc.addIceCandidate(c).catch(() => {}));
          else { d.cands.forEach((c) => P.pend.push({ g: d.g, c })); if (P.pend.length > 100) P.pend.splice(0, P.pend.length - 100); } // arrivés avant l'offre : gardés pour elle
        }
      } catch (e) { /* on reste en relais */ }
    }
    function closePeer(pid, silent) {
      const P = peers[pid]; if (!P) return;
      const pc = P.pc; P.pc = null; P.c = P.d = null; // les événements de l'ancien pc ne déclenchent plus rien
      try { pc && pc.close(); } catch (e) { /* */ }
      delete peers[pid]; delete relayIn[pid]; if (!silent) h.onLeave && h.onLeave(pid);
    }
    function envoyer(pid, m, fiable, forceRelais) {
      const P = peers[pid]; if (!P) return;
      const dc = forceRelais || P.dead ? null : (fiable ? P.c : (P.d || P.c));
      if (dc && dc.readyState === "open") { try { packer((s) => dc.send(s))(m); return; } catch (e) { /* relais */ } }
      packer((s) => ch.send({ k: "app", to: pid, from: "host", m: s }, !fiable))(m);
    }
    /* surveillance (1 s) : lien direct muet → relais ; téléphone muet depuis 8 s → fantôme retiré */
    setInterval(() => {
      const now = Date.now();
      Object.keys(peers).forEach((pid) => {
        const P = peers[pid]; if (!P) return;
        if (now - P.last > FANTOME) { closePeer(pid); return; }
        if (P.c && P.c.readyState === "open" && !P.dead && now - P.lastD > SILENCE_DIRECT) { P.dead = true; h.onLink && h.onLink(pid, "relais"); }
      });
    }, 1000);
    return {
      kind: ch.kind, send: envoyer, close: closePeer, peers,
      sendAll: (m, fiable) => Object.keys(peers).forEach((pid) => envoyer(pid, m, fiable)),
      direct: (pid) => ouvert(peers[pid]),
      info: (pid) => { const P = peers[pid]; if (!P) return null; const s = stats(P.rtts), f = P.fenetre;
        return { lien: ouvert(P) ? "direct" : "relais", rtt: P.rtt, med: s.med, p95: s.p95, n: s.n, cand: P.cand || "",
          perte: f.length ? f.filter((x) => !x).length / f.length : 0, age: Date.now() - P.last }; }
    };
  };

  /* ================= côté téléphone ================= */
  window.Net2Link = function (room, pid, h, opt) {
    opt = opt || {};
    const sid = Math.random().toString(36).slice(2, 10); // identifie ce chargement de la page
    let pc = null, d = null, c = null, g = "", gen = 0, tries = 0, pingId = 0, rtt = null, rk = null, lien = "relais";
    let abonne = false, lastRxD = 0, dead = false, grace = 0, openedAt = 0, nextConnectAt = 0, lastConnect = 0;
    const rtts = [];
    const relayIn = unpacker(deliver);
    const ch = channel(room, onSig, (st) => {
      abonne = st === "SUBSCRIBED"; h.onStatus && h.onStatus(st);
      if (st === "SUBSCRIBED") { ch.send({ k: "hello", to: "host", from: pid, sid }); if (!ouvert()) connect(); }
    }, opt.prefix, pid, (qui) => { // l'écran (re)vient : on se réinscrit tout de suite, et une offre envoyée avant son arrivée est perdue, donc à refaire
      if (qui !== "host") return; ch.send({ k: "hello", to: "host", from: pid, sid });
      if (!ouvert()) { nextConnectAt = lastConnect = 0; connect(); }
    });
    const ouvert = () => !!(c && c.readyState === "open" && !dead);
    function setLien(l) { if (l !== lien) { lien = l; h.onLink && h.onLink(l); } }
    function deliver(m) {
      if (m && m.t === "pong") { if (m.id === pingId) { rtt = Math.round(performance.now() - m.t0); rk = m.id; pousser(rtts, rtt); h.onRtt && h.onRtt(rtt); } return; }
      h.onMsg && h.onMsg(m);
    }
    function onSig(p) {
      if (!p || p.to !== pid || p.from !== "host") return;
      if (p.k === "app") relayIn(p.m);
      else if (p.k === "sig" && pc && p.d && p.d.g === g) { // une réponse d'une tentative abandonnée (g différent) est ignorée
        if (p.d.sdp) pc.setRemoteDescription(p.d.sdp).catch(() => {});
        else if (p.d.cands) p.d.cands.forEach((x) => pc.addIceCandidate(x).catch(() => {}));
      }
    }
    async function connect() {
      if (!window.RTCPeerConnection) return;
      const now = Date.now();
      if (now - lastConnect < 700) return; // pas de rafale de tentatives
      lastConnect = now; tries++;
      nextConnectAt = now + (ch.kind === "serveur" && tries > ESSAIS_LOCAL ? 30000 : 6000 + 1500 * Math.min(tries, 5)); // temps laissé à cette tentative avant de recommencer
      const old = pc; pc = null; d = c = null; dead = false; if (old) { try { old.close(); } catch (e) { /* */ } } // l'ancien ne déclenche plus rien
      const me = new RTCPeerConnection(ice(ch)); pc = me; const mg = g = sid + "." + (++gen);
      const dd = me.createDataChannel("d", { ordered: false, maxRetransmits: 0 });
      const cc = me.createDataChannel("c", { ordered: true });
      const un = unpacker(deliver);
      dd.onmessage = cc.onmessage = (ev) => { if (pc !== me) return; lastRxD = Date.now(); un(ev.data); };
      dd.onopen = () => { if (pc === me) d = dd; };
      cc.onopen = () => { if (pc !== me) return; c = cc; dead = false; lastRxD = openedAt = Date.now(); setLien("direct"); };
      cc.onclose = () => { if (pc !== me) return; perdu(); };
      me.oniceconnectionstatechange = () => { if (pc === me && me.iceConnectionState === "failed" && !(ch.kind === "serveur" && tries > ESSAIS_LOCAL)) { nextConnectAt = Math.min(nextConnectAt, Date.now() + 500); } };
      const cands = candBatcher((b) => ch.send({ k: "sig", to: "host", from: pid, sid, d: { cands: candidats(ch, b), g: mg } }));
      me.onicecandidate = (e) => { if (e.candidate && pc === me) cands(e.candidate.toJSON()); };
      try {
        const off = await me.createOffer(); if (pc !== me) return;
        await me.setLocalDescription(off); if (pc !== me) return;
        ch.send({ k: "sig", to: "host", from: pid, sid, d: { sdp: me.localDescription.toJSON(), g: mg } });
      } catch (e) { nextConnectAt = Date.now() + 1500; }
    }
    function perdu() { // le canal fiable s'est fermé ou le lien est mort : relais tout de suite, nouvelle tentative rapide
      c = null; d = null;
      if (openedAt && Date.now() - openedAt > 5000) tries = 0; // le lien avait tenu : on repart avec une attente courte
      openedAt = 0;
      nextConnectAt = Math.min(nextConnectAt, Date.now() + (tries === 0 ? 300 : Math.min(1000 * tries, 6000)));
      setLien("relais");
    }
    /* surveillance toutes les 500 ms : état réel du canal, silence, nouvelle tentative */
    function veille() {
      const now = Date.now();
      if (c && c.readyState !== "open") perdu(); // pc.close() ou coupure sans événement
      if (c && !dead && now > grace && now - lastRxD > SILENCE_DIRECT) { dead = true; perdu(); } // l'écran ne répond plus en direct
      if (abonne && !ouvert() && now >= nextConnectAt) connect();
    }
    setInterval(veille, 500);
    /* retour de veille, retour du réseau, page restaurée : on ne laisse pas le lien mort attendre sa prochaine vérification */
    function reveil() {
      grace = Date.now() + 2000; // le temps que les pings repartent avant de juger le silence
      ping();
      if (abonne && !ouvert()) { nextConnectAt = 0; connect(); }
      ch.send({ k: "hb", to: "host", from: pid, sid });
    }
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reveil(); });
    window.addEventListener("online", reveil); window.addEventListener("pageshow", reveil);

    let lastRelay = 0;
    function send(m, fiable) {
      const dc = dead ? null : (fiable ? c : (d || c));
      if (dc && dc.readyState === "open") { try { packer((s) => dc.send(s))(m); return; } catch (e) { /* relais */ } }
      const now = Date.now();
      if (!fiable && ch.kind !== "serveur" && now - lastRelay < 100) return; // relais Supabase : on limite le débit (l'état complet suivant rattrapera)
      lastRelay = now; packer((s) => ch.send({ k: "app", to: "host", from: pid, m: s }, !fiable))(m);
    }
    function ping() { pingId = (pingId + 1) % 1e6; send({ t: "ping", id: pingId, t0: performance.now(), rtt, rk }, false); }
    setInterval(ping, 1000);
    setInterval(() => ch.send({ k: "hb", to: "host", from: pid, sid }), 4000);
    return {
      kind: ch.kind, send, rtt: () => rtt, sid,
      direct: ouvert,
      info: () => { const s = stats(rtts); return { lien, rtt, med: s.med, p95: s.p95, n: s.n }; },
      rejoin: () => ch.send({ k: "hello", to: "host", from: pid, sid }),
      reconnect: () => { nextConnectAt = 0; lastConnect = 0; if (abonne) connect(); },
      pc: () => pc
    };
  };
})();
