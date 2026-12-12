/* Réseau v2 des jeux de Villers (Villers Boum ! d'abord, puis à proposer au kart et à l'atelier).
   Signalisation par Supabase Realtime (ou BroadcastChannel en local), puis WebRTC direct téléphone → écran
   avec DEUX canaux :
     - "d" rapide (non ordonné, sans renvoi) : entrées de jeu, ping. Chaque message porte l'état complet.
     - "c" fiable (ordonné) : lobby, menus, choix du personnage.
   Si la connexion directe échoue, tout passe par le relais Supabase (plus lent, signalé à l'écran).
   Corrige par rapport à kart/net.js : messages de menu perdables, tentatives de reconnexion jamais remises à
   zéro, ancien canal qui relançait une reconnexion parasite, pas de mesure de latence.

   Écran  : const hub = Net2Hub(salle, { onJoin(pid), onLeave(pid), onMsg(pid, m), onLink(pid, "direct"|"relais"), onStatus(st) }, { prefix })
            hub.send(pid, m, fiable)   hub.sendAll(m, fiable)   hub.info(pid) → { lien, rtt, cand }
   Téléphone : const link = Net2Link(salle, pid, { onMsg(m), onLink("direct"|"relais"), onStatus(st), onRtt(ms) }, { prefix })
            link.send(m, fiable)   link.rtt()   link.direct()
   Le ping est géré ici : le téléphone envoie {t:"ping"} chaque seconde sur "d", l'écran répond aussitôt. */
(function () {
  "use strict";
  const ICE = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }];
  const CH = 12000;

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

  function channel(room, onMsg, onStatus, prefix) {
    const C = window.CONFIG || {};
    const name = (prefix || "villers-") + room;
    if (C.SUPABASE_URL && C.SUPABASE_KEY && window.supabase) {
      const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { realtime: { params: { eventsPerSecond: 40 } } });
      const ch = sb.channel(name, { config: { broadcast: { self: false, ack: false } } });
      let ready = false; const q = [];
      ch.on("broadcast", { event: "m" }, (e) => onMsg(e.payload));
      ch.subscribe((st) => {
        if (st === "SUBSCRIBED") { ready = true; q.splice(0).forEach((p) => ch.send({ type: "broadcast", event: "m", payload: p })); }
        onStatus && onStatus(st);
      });
      return { kind: "supabase", send: (p) => { if (ready) ch.send({ type: "broadcast", event: "m", payload: p }); else q.push(p); } };
    }
    const bc = new BroadcastChannel(name);
    bc.onmessage = (e) => onMsg(e.data);
    setTimeout(() => onStatus && onStatus("SUBSCRIBED"), 0);
    return { kind: "local", send: (p) => bc.postMessage(p) };
  }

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

  /* ================= côté écran ================= */
  window.Net2Hub = function (room, h, opt) {
    opt = opt || {};
    const peers = {}; // pid -> { pc, d, c, last, rtt, cand, pend }
    const ch = channel(room, onSig, h.onStatus, opt.prefix);
    const relayIn = {};
    function deliver(pid, m) {
      const P = peers[pid]; if (P) P.last = Date.now();
      if (m && m.t === "ping") { // réponse immédiate, sans attendre la boucle de jeu
        if (P && m.rtt != null) P.rtt = m.rtt;
        send(pid, { t: "pong", id: m.id, t0: m.t0 }, false); return;
      }
      h.onMsg && h.onMsg(pid, m);
    }
    function onSig(p) {
      if (!p || p.to !== "host") return;
      const pid = p.from;
      if (p.k === "hello") { if (peers[pid]) closePeer(pid, true); peers[pid] = { last: Date.now() }; h.onJoin && h.onJoin(pid); return; }
      if (!peers[pid]) { peers[pid] = { last: Date.now() }; h.onJoin && h.onJoin(pid); }
      peers[pid].last = Date.now();
      if (p.k === "sig") signal(pid, p.d);
      else if (p.k === "app") { const u = relayIn[pid] || (relayIn[pid] = unpacker((m) => deliver(pid, m))); u(p.m); }
    }
    async function signal(pid, d) {
      const P = peers[pid];
      try {
        if (d.sdp) {
          if (P.pc) { const old = P.pc; P.pc = null; P.d = P.c = null; try { old.close(); } catch (e) { /* */ } }
          const pc = new RTCPeerConnection({ iceServers: ICE }); P.pc = pc; P.pend = [];
          const cands = candBatcher((b) => ch.send({ k: "sig", to: pid, from: "host", d: { cands: b } }));
          pc.onicecandidate = (e) => { if (e.candidate) cands(e.candidate.toJSON()); };
          pc.ondatachannel = (e) => {
            const dc = e.channel; if (P.pc !== pc) return;
            const un = unpacker((m) => deliver(pid, m));
            dc.onmessage = (ev) => un(ev.data);
            if (dc.label === "c") {
              P.c = dc;
              dc.onopen = () => { if (P.pc !== pc) return; h.onLink && h.onLink(pid, "direct"); candType(pc).then((t) => { P.cand = t; }); };
              dc.onclose = () => { if (P.c === dc) { P.c = null; h.onLink && h.onLink(pid, "relais"); } };
            } else {
              P.d = dc; dc.onclose = () => { if (P.d === dc) P.d = null; };
            }
          };
          await pc.setRemoteDescription(d.sdp);
          const ans = await pc.createAnswer(); await pc.setLocalDescription(ans);
          ch.send({ k: "sig", to: pid, from: "host", d: { sdp: pc.localDescription.toJSON() } });
          P.pend.splice(0).forEach((c) => pc.addIceCandidate(c).catch(() => {}));
        } else if (d.cands) {
          d.cands.forEach((c) => { if (P.pc && P.pc.remoteDescription) P.pc.addIceCandidate(c).catch(() => {}); else (P.pend = P.pend || []).push(c); });
        }
      } catch (e) { /* on reste en relais */ }
    }
    function closePeer(pid, silent) {
      const P = peers[pid]; if (!P) return;
      try { P.pc && P.pc.close(); } catch (e) { /* */ }
      delete peers[pid]; delete relayIn[pid]; if (!silent) h.onLeave && h.onLeave(pid);
    }
    function send(pid, m, fiable) {
      const P = peers[pid]; if (!P) return;
      const dc = fiable ? P.c : (P.d || P.c);
      if (dc && dc.readyState === "open") { try { packer((s) => dc.send(s))(m); return; } catch (e) { /* relais */ } }
      packer((s) => ch.send({ k: "app", to: pid, from: "host", m: s }))(m);
    }
    setInterval(() => { const now = Date.now(); Object.keys(peers).forEach((pid) => { if (now - peers[pid].last > 8000) closePeer(pid); }); }, 1000);
    return {
      kind: ch.kind, send, close: closePeer, peers,
      sendAll: (m, fiable) => Object.keys(peers).forEach((pid) => send(pid, m, fiable)),
      direct: (pid) => !!(peers[pid] && peers[pid].c && peers[pid].c.readyState === "open"),
      info: (pid) => { const P = peers[pid]; return P ? { lien: P.c && P.c.readyState === "open" ? "direct" : "relais", rtt: P.rtt, cand: P.cand || "" } : null; }
    };
  };

  /* ================= côté téléphone ================= */
  window.Net2Link = function (room, pid, h, opt) {
    opt = opt || {};
    let pc = null, d = null, c = null, tries = 0, rtt = null, pingId = 0, retryT = null;
    const relayIn = unpacker(deliver);
    const ch = channel(room, onSig, (st) => { h.onStatus && h.onStatus(st); if (st === "SUBSCRIBED") { ch.send({ k: "hello", to: "host", from: pid }); connect(); } }, opt.prefix);
    function deliver(m) {
      if (m && m.t === "pong") { if (m.id === pingId) { rtt = Math.round(performance.now() - m.t0); h.onRtt && h.onRtt(rtt); } return; }
      h.onMsg && h.onMsg(m);
    }
    function onSig(p) {
      if (!p || p.to !== pid || p.from !== "host") return;
      if (p.k === "app") relayIn(p.m);
      else if (p.k === "sig" && pc) {
        if (p.d.sdp) pc.setRemoteDescription(p.d.sdp).catch(() => {});
        else if (p.d.cands) p.d.cands.forEach((x) => pc.addIceCandidate(x).catch(() => {}));
      }
    }
    function retry(ms) { clearTimeout(retryT); retryT = setTimeout(() => { if (!(c && c.readyState === "open")) connect(); }, ms); }
    async function connect() {
      if (!window.RTCPeerConnection) return;
      tries++;
      const old = pc; pc = null; d = c = null; if (old) { try { old.close(); } catch (e) { /* */ } } // l'ancien ne déclenche plus rien
      const me = new RTCPeerConnection({ iceServers: ICE }); pc = me;
      const dd = me.createDataChannel("d", { ordered: false, maxRetransmits: 0 });
      const cc = me.createDataChannel("c", { ordered: true });
      const un = unpacker(deliver);
      dd.onmessage = cc.onmessage = (ev) => un(ev.data);
      dd.onopen = () => { if (pc === me) d = dd; };
      cc.onopen = () => { if (pc !== me) return; c = cc; tries = 0; h.onLink && h.onLink("direct"); };
      cc.onclose = () => { if (pc !== me) return; c = null; h.onLink && h.onLink("relais"); retry(1500 + 1000 * Math.min(tries, 5)); };
      me.oniceconnectionstatechange = () => { if (pc === me && me.iceConnectionState === "failed") retry(500); };
      const cands = candBatcher((b) => ch.send({ k: "sig", to: "host", from: pid, d: { cands: b } }));
      me.onicecandidate = (e) => { if (e.candidate) cands(e.candidate.toJSON()); };
      const off = await me.createOffer(); await me.setLocalDescription(off);
      ch.send({ k: "sig", to: "host", from: pid, d: { sdp: me.localDescription.toJSON() } });
      retry(6000 + 2000 * Math.min(tries, 5)); // pas de réponse : on retente (sans limite, en espaçant)
    }
    let lastRelay = 0;
    function send(m, fiable) {
      const dc = fiable ? c : (d || c);
      if (dc && dc.readyState === "open") { try { packer((s) => dc.send(s))(m); return; } catch (e) { /* relais */ } }
      const now = Date.now();
      if (!fiable && now - lastRelay < 100) return; // relais : on limite le débit (l'état complet suivant rattrapera)
      lastRelay = now; packer((s) => ch.send({ k: "app", to: "host", from: pid, m: s }))(m);
    }
    setInterval(() => { pingId = (pingId + 1) % 1e6; send({ t: "ping", id: pingId, t0: performance.now(), rtt }, false); }, 1000);
    setInterval(() => ch.send({ k: "hb", to: "host", from: pid }), 4000);
    return {
      kind: ch.kind, send, rtt: () => rtt,
      direct: () => !!(c && c.readyState === "open"),
      rejoin: () => ch.send({ k: "hello", to: "host", from: pid })
    };
  };
})();
