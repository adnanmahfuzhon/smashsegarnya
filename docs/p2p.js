/* Smash Segar! — serverless mode for static hosting (GitHub Pages).
   Loaded only when window.SS_P2P is true. It replaces WebSocket with a small
   shim: the big screen runs the room logic of server.js itself, and phones
   reach it directly over WebRTC (PeerJS public signalling). Pages keep using
   the exact same messages as with the Node server. */
(function () {
  if (!window.SS_P2P) return;
  const PREFIX = 'smashsegar-v1-';
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const num = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));
  const token = () => Math.random().toString(36).slice(2, 12);
  const OPTS = Object.assign({ debug: 0 }, window.SS_PEER_OPTS || {});

  /* QR as a data URL (qrcode-generator) */
  window.ssQR = function (text, color) {
    try {
      const q = qrcode(0, 'M'); q.addData(text); q.make();
      const n = q.getModuleCount(), cell = 8, m = 2, size = (n + m * 2) * cell;
      const c = document.createElement('canvas'); c.width = c.height = size;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); x.fillStyle = color || '#12233a';
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + m) * cell, (r + m) * cell, cell, cell);
      return c.toDataURL('image/png');
    } catch (e) { return ''; }
  };

  class FakeWS {
    constructor() {
      this.readyState = 0; this.onopen = this.onclose = this.onmessage = null;
      setTimeout(() => { this.readyState = 1; this.onopen && this.onopen(); }, 0);
    }
    _emit(msg) { if (this.readyState === 1 && this.onmessage) this.onmessage({ data: JSON.stringify(msg) }); }
    _drop() { if (this.readyState === 3) return; this.readyState = 3; this.onclose && this.onclose(); }
    close() { this._drop(); }
    send(raw) { let m; try { m = JSON.parse(raw); } catch (e) { return; } if (m && typeof m === 'object') this._handle(m); }
  }

  /* ---------- big screen: hosts the room ---------- */
  class HostWS extends FakeWS {
    _handle(m) {
      if (m.t === 'host') { const want = typeof m.code === 'string' && /^[A-Z]{4}$/.test(m.code) ? m.code : null; this.want = want; return this._open(want || newCode(), 0); }
      if (!this.room) return;
      const R = this.room;
      if (m.t === 'toPlayer') { const p = R.players[m.slot]; if (p) this._to(p, m.msg); }
      if (m.t === 'toAll') for (const s of [1, 2]) if (R.players[s]) this._to(R.players[s], m.msg);
      if (m.t === 'kick') {
        for (const s of (m.slots || [1, 2])) { const p = R.players[s]; if (p) { this._to(p, { t: 'kicked' }); R.players[s] = null; } }
        this._players();
      }
    }
    _open(code, tries) {
      const peer = new Peer(PREFIX + code, OPTS);
      peer.on('open', () => {
        this.peer = peer; this.room = { code, players: { 1: null, 2: null } };
        this._emit({ t: 'room', code }); this._players();
      });
      peer.on('connection', (conn) => this._conn(conn));
      peer.on('error', (err) => {
        // the same code is kept when moving between the Sport Segar home and a game page: the previous page may still hold it for a moment
        if (err && err.type === 'unavailable-id' && this.want === code && tries < 25) { peer.destroy(); return setTimeout(() => this._open(code, tries + 1), 1000); }
        if (err && err.type === 'unavailable-id' && tries < 15) { peer.destroy(); return this._open(newCode(), tries + 1); }
        if (err && (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error' || err.type === 'socket-closed')) { try { peer.destroy(); } catch (e) {} this._drop(); }
      });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    }
    _to(p, msg) { try { if (p.conn && p.conn.open) p.conn.send(JSON.stringify(msg)); } catch (e) {} }
    _players() {
      const out = {}; for (const s of [1, 2]) { const p = this.room.players[s]; out[s] = p ? { name: p.name, online: !!(p.conn && p.conn.open) } : null; }
      this._emit({ t: 'players', players: out });
    }
    _conn(conn) {
      const R = this.room; let slot = null;
      const send = (msg) => { try { conn.open && conn.send(JSON.stringify(msg)); } catch (e) {} };
      conn.on('data', (raw) => {
        let m; try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return; }
        if (!m || typeof m !== 'object' || !R) return;
        if (m.t === 'join') {
          let s = null;
          for (const k of [1, 2]) if (R.players[k] && m.token && R.players[k].token === m.token) s = k;
          if (!s) { const w = Number(m.slot); if ((w === 1 || w === 2) && !R.players[w]) s = w; else if (!R.players[1]) s = 1; else if (!R.players[2]) s = 2; }
          if (!s) return send({ t: 'error', reason: 'full', text: 'Layar ini sudah penuh: 2 HP sudah jadi kontroler. Tunggu giliran, atau buka game di layar lain untuk main baru.' });
          const prev = R.players[s];
          if (prev && prev.conn && prev.conn !== conn) try { prev.conn.close(); } catch (e) {}
          const name = String(m.name || (prev && prev.name) || ('Pemain ' + s)).slice(0, 14), tk = (prev && prev.token) || token();
          R.players[s] = { conn, token: tk, name }; slot = s;
          send({ t: 'joined', slot: s, token: tk, name, code: R.code }); this._emit({ t: 'joined', slot: s }); this._players();
          return;
        }
        if (!slot || !R.players[slot] || R.players[slot].conn !== conn) return;
        if (m.t === 'ping') return send({ t: 'pong', ts: m.ts });
        if (m.t === 'in') return this._emit({ t: 'in', slot, x: num(m.x, -1, 1), z: num(m.z, -1, 1) });
        if (m.t === 'swing') return this._emit({ t: 'swing', slot, s: num(m.s, 0.3, 2), k: m.k === 'slice' || m.k === 'lob' || m.k === 'smash' ? m.k : 'top', d: m.d == null ? undefined : num(m.d, -1, 1) });
        if (m.t === 'ready') return this._emit({ t: 'ready', slot, sensor: !!m.sensor, mode: m.mode === 'motion' ? 'motion' : 'pad' });
        if (m.t === 'cal') return this._emit({ t: 'cal', slot, a: m.a === 'shot' || m.a === 'end' ? m.a : 'step', i: Math.max(0, Math.min(9, Math.floor(Number(m.i) || 0))), s: num(m.s, 0.3, 2), k: m.k === 'slice' || m.k === 'lob' || m.k === 'smash' ? m.k : 'top', d: m.d == null ? undefined : num(m.d, -1, 1) });
        if (m.t === 'skill') return this._emit({ t: 'skill', slot });
        if (m.t === 'cpu') return this._emit({ t: 'cpu', slot });
        if (m.t === 'emote') return this._emit({ t: 'emote', slot, e: Math.max(0, Math.min(5, Math.floor(Number(m.e) || 0))) });
        if (m.t === 'hold') return this._emit({ t: 'hold', slot, a: m.a === 'exit' ? 'exit' : 'wait' });
        if (m.t === 'b') { const d = m.d && typeof m.d === 'object' ? m.d : null; if (!d) return; const o = { k: String(d.k || '').slice(0, 8) }; if (typeof d.d === 'string') o.d = d.d.slice(0, 6); for (const f of ['x', 'p', 'a', 'c']) if (d[f] != null) o[f] = num(d[f], -2, 2); if (d.e != null) o.e = Math.max(0, Math.min(5, Math.floor(Number(d.e) || 0))); return this._emit({ t: 'b', slot, d: o }); }
        if (m.t === 'leave') { R.players[slot] = null; this._players(); }
      });
      conn.on('close', () => {
        if (slot && R.players[slot] && R.players[slot].conn === conn) { this._emit({ t: 'in', slot, x: 0, z: 0 }); this._players(); }
      });
    }
  }

  /* ---------- phone: connects to the big screen ---------- */
  const HANDOFF = /[?&]h=1\b/.test(location.search) ? Date.now() + 60000 : 0;
  class PhoneWS extends FakeWS {
    _handle(m) {
      if (m.t === 'join') {
        const code = String(m.code || '').toUpperCase().trim();
        if (this.conn && this.conn.open && this.code === code) return this.conn.send(JSON.stringify(m));
        this.code = code; this.pending = m; this._connect(code);
        return;
      }
      if (this.conn && this.conn.open) this.conn.send(JSON.stringify(m));
    }
    _connect(code) {
      // While the big screen is switching pages (Sport Segar home <-> tennis) a new attempt starts every
      // 2.5 s without dropping the earlier ones, and each may take up to 15 s to open (slow mobile data):
      // the first one that opens wins. Otherwise one attempt with a 20 s limit.
      const atts = this._atts = [];
      const won = (conn) => { for (const a of atts) { clearTimeout(a.fail); if (a.conn !== conn) try { a.conn.close(); } catch (e) {} } atts.length = 0; clearTimeout(this._tick); };
      const go = () => {
        if (this._atts !== atts || (this.conn && this.conn.open)) return;
        const conn = this.peer.connect(PREFIX + code, { reliable: true }), a = { conn };
        atts.push(a);
        a.fail = setTimeout(() => { const k = atts.indexOf(a); if (k < 0) return; atts.splice(k, 1); try { conn.close(); } catch (e) {} if (!atts.length && Date.now() >= HANDOFF) this._emit({ t: 'error', reason: 'room', text: 'Layar besar tidak ditemukan. Cek kode di layar besar, lalu coba lagi.' }); }, Date.now() < HANDOFF ? 15000 : 20000);
        conn.on('open', () => { if (this._atts === atts && this.conn && this.conn.open && this.conn !== conn) { try { conn.close(); } catch (e) {} return; } won(conn); this.conn = conn; if (this.pending) { conn.send(JSON.stringify(this.pending)); this.pending = null; } });
        conn.on('data', (raw) => { let m; try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return; } this._emit(m); });
        conn.on('close', () => { if (this.conn === conn) { this.conn = null; this._drop(); } });
        if (Date.now() < HANDOFF) { clearTimeout(this._tick); this._tick = setTimeout(go, 2500); }
      };
      this._go = go;
      if (this.peer && this.peer.open) return go();
      this.peer = new Peer(OPTS);
      this.peer.on('open', go);
      this.peer.on('error', (err) => {
        if (err && err.type === 'peer-unavailable') { if (Date.now() < HANDOFF) { /* the big screen's next page is not up yet: the next attempt follows shortly */ const msg = String(err.message || ''); for (let k = atts.length - 1; k >= 0; k--) if (!atts[k].conn.open && msg.indexOf(atts[k].conn.peer) >= 0) { clearTimeout(atts[k].fail); try { atts[k].conn.close(); } catch (e) {} atts.splice(k, 1); break; } return; } this._emit({ t: 'error', reason: 'room', text: 'Kode ruang tidak ditemukan. Cek lagi kode di layar besar.' }); }
        else if (err && (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error')) this._drop();
      });
    }
  }

  window.SSWebSocket = window.SS_P2P === "host" ? HostWS : PhoneWS;
})();
