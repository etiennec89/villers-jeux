/* Réseau Villers Kart.
   Signalisation par Supabase Realtime (ou BroadcastChannel en local), puis connexion directe
   WebRTC (DataChannel) entre chaque téléphone et l'écran : latence minimale, pas de quota.
   Si la connexion directe échoue, les messages passent par le canal Supabase. */
(function () {
  "use strict";
  const ICE = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }];

  const CH = 12000;
  function packer(send) { // découpe les gros messages
    return (m) => { const str = typeof m === "string" ? m : JSON.stringify(m); if (str.length <= CH) return send(str);
      const id = Math.random().toString(36).slice(2, 8), n = Math.ceil(str.length / CH);
      for (let i = 0; i < n; i++) send(JSON.stringify({ _c: id, n, i, d: str.slice(i * CH, (i + 1) * CH) })); };
  }
  function unpacker(deliver) {
    const buf = {};
    return (str) => { let m; try { m = typeof str === "string" ? JSON.parse(str) : str; } catch (e) { return; }
      if (m && m._c) { const b = buf[m._c] || (buf[m._c] = { n: m.n, got: 0, parts: [] }); if (b.parts[m.i] == null) { b.parts[m.i] = m.d; b.got++; }
        if (b.got === b.n) { delete buf[m._c]; try { deliver(JSON.parse(b.parts.join(""))); } catch (e) { /* */ } } return; }
      deliver(m); };
  }
  function channel(room, onMsg, onStatus, prefix) {
    const C = window.CONFIG || {};
    if (C.SUPABASE_URL && C.SUPABASE_KEY && window.supabase) {
      const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { realtime: { params: { eventsPerSecond: 40 } } });
      const ch = sb.channel((prefix || "villerskart-") + room, { config: { broadcast: { self: false, ack: false } } });
      let ready = false; const q = [];
      ch.on("broadcast", { event: "m" }, (e) => onMsg(e.payload));
      ch.subscribe((st) => {
        if (st === "SUBSCRIBED") { ready = true; q.splice(0).forEach((p) => ch.send({ type: "broadcast", event: "m", payload: p })); }
        onStatus && onStatus(st);
      });
      return { kind: "supabase", send: (p) => { if (ready) ch.send({ type: "broadcast", event: "m", payload: p }); else q.push(p); } };
    }
    const bc = new BroadcastChannel((prefix || "villerskart-") + room);
    bc.onmessage = (e) => onMsg(e.data);
    setTimeout(() => onStatus && onStatus("SUBSCRIBED"), 0);
    return { kind: "local", send: (p) => bc.postMessage(p) };
  }

  /* ---------- côté écran ---------- */
  window.KartHub = function (room, h, opt) {
    opt = opt || {};
    const peers = {}; // pid -> { pc, dc, last }
    const ch = channel(room, onMsg, h.onStatus, opt.prefix);
    const relayIn = {};
    function onMsg(p) {
      if (!p || p.to !== "host") return;
      const pid = p.from;
      if (p.k === "hello") { if (peers[pid]) close(pid, true); peers[pid] = { last: Date.now() }; h.onJoin && h.onJoin(pid); return; }
      if (!peers[pid]) { peers[pid] = { last: Date.now() }; h.onJoin && h.onJoin(pid); }
      peers[pid].last = Date.now();
      if (p.k === "sig") signal(pid, p.d);
      else if (p.k === "app") { const u = relayIn[pid] || (relayIn[pid] = unpacker((m) => h.onMsg && h.onMsg(pid, m))); u(p.m); }
    }
    async function signal(pid, d) {
      const P = peers[pid];
      try {
        if (d.sdp) {
          if (P.pc) { try { P.pc.close(); } catch (e) { /* */ } }
          const pc = new RTCPeerConnection({ iceServers: ICE }); P.pc = pc; P.pend = [];
          pc.onicecandidate = (e) => { if (e.candidate) ch.send({ k: "sig", to: pid, from: "host", d: { cand: e.candidate.toJSON() } }); };
          pc.ondatachannel = (e) => {
            const dc = e.channel; P.dc = dc;
            const un = unpacker((m) => h.onMsg && h.onMsg(pid, m));
            dc.onmessage = (ev) => { P.last = Date.now(); un(ev.data); };
            dc.onopen = () => h.onLink && h.onLink(pid, "direct");
            dc.onclose = () => { P.dc = null; h.onLink && h.onLink(pid, "relais"); };
          };
          await pc.setRemoteDescription(d.sdp);
          const ans = await pc.createAnswer(); await pc.setLocalDescription(ans);
          ch.send({ k: "sig", to: pid, from: "host", d: { sdp: pc.localDescription.toJSON() } });
          P.pend.splice(0).forEach((c) => pc.addIceCandidate(c).catch(() => {}));
        } else if (d.cand) {
          if (P.pc && P.pc.remoteDescription) P.pc.addIceCandidate(d.cand).catch(() => {});
          else (P.pend = P.pend || []).push(d.cand);
        }
      } catch (e) { /* on reste en relais */ }
    }
    function close(pid, silent) {
      const P = peers[pid]; if (!P) return;
      try { P.dc && P.dc.close(); P.pc && P.pc.close(); } catch (e) { /* */ }
      delete peers[pid]; if (!silent) h.onLeave && h.onLeave(pid);
    }
    function sendTo(pid, m) {
      const P = peers[pid]; if (!P) return;
      if (P.dc && P.dc.readyState === "open") { try { packer((s) => P.dc.send(s))(m); return; } catch (e) { /* relais */ } }
      packer((s) => ch.send({ k: "app", to: pid, from: "host", m: s }))(m);
    }
    setInterval(() => { const now = Date.now(); Object.keys(peers).forEach((pid) => { if (now - peers[pid].last > 12000) close(pid); }); }, 2000);
    return { kind: ch.kind, sendTo, close, isDirect: (pid) => !!(peers[pid] && peers[pid].dc && peers[pid].dc.readyState === "open"), peers };
  };

  /* ---------- côté téléphone ---------- */
  window.KartLink = function (room, pid, h, opt) {
    opt = opt || {};
    let pc = null, dc = null, tries = 0;
    const relayIn = unpacker((m) => h.onMsg && h.onMsg(m));
    const ch = channel(room, onMsg, (st) => { h.onStatus && h.onStatus(st); if (st === "SUBSCRIBED") { ch.send({ k: "hello", to: "host", from: pid }); connect(); } }, opt.prefix);
    function onMsg(p) {
      if (!p || p.to !== pid || p.from !== "host") return;
      if (p.k === "app") relayIn(p.m);
      else if (p.k === "sig" && pc) {
        if (p.d.sdp) pc.setRemoteDescription(p.d.sdp).catch(() => {});
        else if (p.d.cand) pc.addIceCandidate(p.d.cand).catch(() => {});
      }
    }
    async function connect() {
      if (!window.RTCPeerConnection) return;
      tries++;
      try { if (pc) pc.close(); } catch (e) { /* */ }
      pc = new RTCPeerConnection({ iceServers: ICE });
      dc = pc.createDataChannel("k", opt.reliable ? { ordered: true } : { ordered: false, maxRetransmits: 0 });
      const un = unpacker((m) => h.onMsg && h.onMsg(m));
      dc.onmessage = (ev) => un(ev.data);
      dc.onopen = () => h.onLink && h.onLink("direct");
      dc.onclose = () => { h.onLink && h.onLink("relais"); if (tries < 4) setTimeout(connect, 2500); };
      pc.onicecandidate = (e) => { if (e.candidate) ch.send({ k: "sig", to: "host", from: pid, d: { cand: e.candidate.toJSON() } }); };
      const off = await pc.createOffer(); await pc.setLocalDescription(off);
      ch.send({ k: "sig", to: "host", from: pid, d: { sdp: pc.localDescription.toJSON() } });
      setTimeout(() => { if ((!dc || dc.readyState !== "open") && tries < 3) connect(); }, 7000);
    }
    let lastRelay = 0;
    function send(m, important) {
      if (dc && dc.readyState === "open") { try { packer((s) => dc.send(s))(m); return; } catch (e) { /* relais */ } }
      const now = Date.now();
      if (!important && now - lastRelay < 150) return; // limite le débit en relais
      lastRelay = now; packer((s) => ch.send({ k: "app", to: "host", from: pid, m: s }))(m);
    }
    setInterval(() => ch.send({ k: "hb", to: "host", from: pid }), 5000);
    return { kind: ch.kind, send, direct: () => !!(dc && dc.readyState === "open"), rejoin: () => ch.send({ k: "hello", to: "host", from: pid }) };
  };
})();
