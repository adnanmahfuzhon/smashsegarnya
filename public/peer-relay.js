/* Sport Segar! — online play through our own server instead of WebRTC.
   Direct WebRTC between two places often fails on mobile networks (no TURN relay), so when the
   game runs on the Node server (not the GitHub Pages copy) this replaces window.Peer with a
   small stand-in that has the same API the games use (id, open, on, connect, destroy,
   reconnect, disconnect; connections with peer, open, on, send, close) and carries every
   message over the server's WebSocket (/ws, messages {t:'pr', ...}). */
(function () {
  if (window.SS_P2P) return;
  const WSURL = () => (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
  class Em {
    constructor() { this._h = {}; }
    on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return this; }
    off(ev, fn) { this._h[ev] = (this._h[ev] || []).filter((f) => f !== fn); return this; }
    _emit(ev, ...a) { for (const f of (this._h[ev] || []).slice()) { try { f(...a); } catch (e) { setTimeout(() => { throw e; }); } } }
  }
  const perr = (type, message) => { const e = new Error(message || type); e.type = type; return e; };
  class Conn extends Em {
    constructor(peer, cid, other) { super(); this._p = peer; this.cid = cid; this.peer = other; this.open = false; this.reliable = true; }
    send(d) { if (!this.open) return; this._p._tx({ t: 'pr', a: 'data', cid: this.cid, d: typeof d === 'string' ? d : JSON.stringify(d) }); }
    close() { if (this._done) return; this._p._tx({ t: 'pr', a: 'close', cid: this.cid }); this._end(); }
    _end() { if (this._done) return; this._done = true; this.open = false; delete this._p._conns[this.cid]; this._emit('close'); }
  }
  class RelayPeer extends Em {
    constructor(id, opts) {
      super(); if (id && typeof id === 'object') { opts = id; id = null; }
      this.id = null; this.open = false; this.destroyed = false; this.disconnected = false; this._want = id || null; this._conns = {}; this._n = 0;
      this._connect();
    }
    _connect() {
      const ws = this._ws = new WebSocket(WSURL());
      ws.onopen = () => {
        this._tx({ t: 'pr', a: 'reg', id: this._want || this.id || undefined });
        // a server without the relay (old server.js still running) never answers: say so instead of waiting forever
        clearTimeout(this._regT); this._regT = setTimeout(() => { if (this._ws === ws && !this.open && !this.destroyed) this._emit('error', perr('server-old', 'Server belum mendukung online')); }, 6000);
      };
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m && m.t === 'pr') this._rx(m); };
      ws.onerror = () => {};
      ws.onclose = () => {
        if (this._ws !== ws) return; const was = this.open; this.open = false;
        for (const c of Object.values(this._conns)) c._end();
        if (this.destroyed) return;
        this.disconnected = true;
        if (was) this._emit('disconnected', this.id); else this._emit('error', perr('network', 'Tidak bisa tersambung ke server'));
      };
    }
    _tx(m) { if (this._ws && this._ws.readyState === 1) this._ws.send(JSON.stringify(m)); }
    _rx(m) {
      if (m.a === 'open') { clearTimeout(this._regT); this.id = m.id; this.open = true; this.disconnected = false; this._emit('open', m.id); return; }
      if (m.a === 'err') {
        if (m.cid && this._conns[m.cid]) { const c = this._conns[m.cid]; c._done = true; delete this._conns[m.cid]; }
        this._emit('error', perr(m.type, m.msg)); return;
      }
      if (m.a === 'conn') { const c = new Conn(this, m.cid, m.from); this._conns[m.cid] = c; this._emit('connection', c); setTimeout(() => { if (this._conns[m.cid] === c) { c.open = true; c._emit('open'); } }, 0); return; }
      const c = this._conns[m.cid]; if (!c) return;
      if (m.a === 'copen') { c.open = true; c._emit('open'); }
      else if (m.a === 'data') c._emit('data', m.d);
      else if (m.a === 'close') c._end();
    }
    connect(id) {
      const cid = Math.random().toString(36).slice(2, 10) + (++this._n), c = new Conn(this, cid, id);
      this._conns[cid] = c; this._tx({ t: 'pr', a: 'conn', to: id, cid }); return c;
    }
    disconnect() { this.disconnected = true; }
    reconnect() { if (this.destroyed || this.open) return; if (!this._ws || this._ws.readyState > 1) this._connect(); }
    destroy() { if (this.destroyed) return; this.destroyed = true; clearTimeout(this._regT); this.open = false; for (const c of Object.values(this._conns)) c.close(); try { this._ws && this._ws.close(); } catch (e) {} }
  }
  window.Peer = RelayPeer;
})();
