/* Sport Segar! — online play for the GitHub Pages copy (no own server).
   Direct WebRTC between two places often fails on mobile networks, and PeerJS's free TURN relay is
   gone, so on the big-screen pages the ONLINE peers (tennis and bowling) talk through a free public
   MQTT broker over WebSocket instead. The phone-controller room (ids starting with 'smashsegar-v1-')
   keeps using PeerJS. The stand-in has the same API the games use as peer-relay.js does
   (id, open, on, connect, destroy, reconnect, disconnect; connections with peer, open, on, send, close). */
(function () {
  const PJ = window.Peer; if (!PJ || PJ.__mq) return;
  const BROKERS = window.SS_MQTT || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const NS = 'sportsegar/v1/';
  const te = new TextEncoder(), td = new TextDecoder();
  const rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  const perr = (type, message) => { const e = new Error(message || type); e.type = type; return e; };
  class Em {
    constructor() { this._h = {}; }
    on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return this; }
    off(ev, fn) { this._h[ev] = (this._h[ev] || []).filter((f) => f !== fn); return this; }
    _emit(ev, ...a) { for (const f of (this._h[ev] || []).slice()) { try { f(...a); } catch (e) { setTimeout(() => { throw e; }); } } }
  }

  /* ---- minimal MQTT 3.1.1 client over WebSocket (QoS 0 only) ---- */
  const len = (n) => { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; o.push(b); } while (n > 0); return o; };
  const str = (s) => { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const pkt = (h, body) => new Uint8Array([h, ...len(body.length), ...body]);
  class Mq {
    constructor(url, onMsg, onUp, onDown) {
      this.onMsg = onMsg; this.up = false; this.buf = new Uint8Array(0); this.pid = 1;
      const ws = this.ws = new WebSocket(url, 'mqtt'); ws.binaryType = 'arraybuffer';
      ws.onopen = () => ws.send(pkt(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str('ss' + rid(12))]));
      ws.onmessage = (e) => { const d = new Uint8Array(e.data), b = new Uint8Array(this.buf.length + d.length); b.set(this.buf); b.set(d, this.buf.length); this.buf = b; this._parse(onUp); };
      ws.onerror = () => {};
      ws.onclose = () => { clearInterval(this.ka); const was = this.up; this.up = false; onDown(was); };
    }
    _parse(onUp) {
      for (;;) {
        const b = this.buf; if (b.length < 2) return;
        let n = 0, m = 1, i = 1, c; do { if (i >= b.length) return; c = b[i++]; n += (c & 127) * m; m *= 128; } while (c & 128);
        if (b.length < i + n) return;
        const type = b[0] >> 4, body = b.subarray(i, i + n); this.buf = b.slice(i + n);
        if (type === 2) { if (body[1] === 0) { this.up = true; this.ka = setInterval(() => this._tx(new Uint8Array([0xc0, 0])), 20000); onUp(); } else this.ws.close(); }
        else if (type === 3) { const tl = (body[0] << 8) | body[1], topic = td.decode(body.subarray(2, 2 + tl)), q = (b[0] >> 1) & 3; this.onMsg(topic, td.decode(body.subarray(2 + tl + (q ? 2 : 0)))); }
      }
    }
    _tx(u) { try { if (this.ws.readyState === 1) this.ws.send(u); } catch (e) {} }
    sub(topic) { const id = this.pid++ & 0xffff || 1; this._tx(pkt(0x82, [id >> 8, id & 255, ...str(topic), 0])); }
    pub(topic, s) { this._tx(pkt(0x30, [...str(topic), ...te.encode(s)])); }
    end() { this._tx(new Uint8Array([0xe0, 0])); try { this.ws.close(); } catch (e) {} }
  }

  class Conn extends Em {
    constructor(peer, cid, other) { super(); this._p = peer; this.cid = cid; this.peer = other; this.open = false; this.reliable = true; this._seen = Date.now(); }
    send(d) { if (!this.open) return; this._p._to(this.peer, { a: 'data', cid: this.cid, d: typeof d === 'string' ? d : JSON.stringify(d) }); }
    close() { if (this._done) return; this._p._to(this.peer, { a: 'close', cid: this.cid }); this._end(); }
    _end() { if (this._done) return; this._done = true; this.open = false; clearTimeout(this._ot); delete this._p._conns[this.cid]; this._emit('close'); }
  }
  class MqttPeer extends Em {
    constructor(id, opts) {
      super(); if (id && typeof id === 'object') { opts = id; id = null; }
      this.id = null; this.open = false; this.destroyed = false; this.disconnected = false; this._want = id || null; this._conns = {}; this._me = rid(10); this._bi = 0;
      this._hb = setInterval(() => this._beat(), 2000);
      this._connect();
    }
    _connect() {
      const url = BROKERS[this._bi % BROKERS.length];
      const mq = this._mq = new Mq(url, (t, s) => this._rx(t, s), () => this._claim(), (was) => {
        if (this._mq !== mq || this.destroyed) return;
        if (!was && !this.open && this._bi < BROKERS.length - 1) { this._bi++; this._connect(); return; } // try the next broker
        const open = this.open; this.open = false; for (const c of Object.values(this._conns)) c._end();
        this.disconnected = true; if (open) this._emit('disconnected', this.id); else this._emit('error', perr('network', 'Tidak bisa tersambung ke server online'));
      });
      // give up on a broker that does not answer (socket still connecting after 8 s, or no reply 20 s after opening)
      clearTimeout(this._ct); const t0 = Date.now(), chk = () => { if (this._mq !== mq || mq.up || this.destroyed) return; if (mq.ws.readyState !== 1 || Date.now() - t0 > 20000) { try { mq.ws.close(); } catch (e) {} } else this._ct = setTimeout(chk, 1000); };
      this._ct = setTimeout(chk, 8000);
    }
    // take the wanted id unless someone already answers to it
    _claim() {
      const id = this._want || this.id || ('x' + rid(14)); this._try = id; this._taken = false;
      this._mq.sub(NS + id); this._mq.sub(NS + '_' + this._me);
      if (!this._want && !this.id) { this._open(id); return; }
      this._mq.pub(NS + id, JSON.stringify({ a: 'who', me: this._me }));
      setTimeout(() => { if (this.destroyed || this._try !== id) return; if (this._taken) { this._try = null; this._emit('error', perr('unavailable-id', 'ID "' + id + '" is taken')); } else this._open(id); }, 1300);
    }
    _open(id) { this.id = id; this.open = true; this.disconnected = false; this._emit('open', id); }
    _to(id, m) { m.from = this.id; m.me = this._me; if (this._mq) this._mq.pub(NS + id, JSON.stringify(m)); }
    _rx(topic, s) {
      let m; try { m = JSON.parse(s); } catch (e) { return; } if (!m || m.me === this._me) return;
      if (topic === NS + '_' + this._me) { if (m.a === 'taken') this._taken = true; return; }
      if (m.a === 'who') { if (this.open && topic === NS + this.id) this._mq.pub(NS + '_' + m.me, JSON.stringify({ a: 'taken' })); return; }
      if (!this.open || topic !== NS + this.id) return;
      if (m.a === 'conn' && m.cid && m.from) {
        if (this._conns[m.cid]) return; const c = new Conn(this, m.cid, m.from); this._conns[m.cid] = c;
        this._to(m.from, { a: 'copen', cid: m.cid }); this._emit('connection', c);
        setTimeout(() => { if (this._conns[m.cid] === c) { c.open = true; c._emit('open'); } }, 0); return;
      }
      const c = this._conns[m.cid]; if (!c || c.peer !== m.from) return; c._seen = Date.now();
      if (m.a === 'copen') { if (!c.open) { clearTimeout(c._ot); c.open = true; c._emit('open'); } }
      else if (m.a === 'data') c._emit('data', m.d);
      else if (m.a === 'close') c._end();
    }
    // keep-alive per connection: a partner that closed its tab without saying so is gone after 9 s
    _beat() {
      const now = Date.now();
      for (const c of Object.values(this._conns)) { if (!c.open) continue; if (now - c._seen > 9000) c._end(); else this._to(c.peer, { a: 'hb', cid: c.cid }); }
    }
    connect(id) {
      const cid = rid(10), c = new Conn(this, cid, id); this._conns[cid] = c;
      this._to(id, { a: 'conn', cid });
      c._ot = setTimeout(() => { if (this._conns[cid] === c && !c.open) { c._done = true; delete this._conns[cid]; this._emit('error', perr('peer-unavailable', 'Could not connect to peer ' + id)); } }, 3000);
      return c;
    }
    disconnect() { this.disconnected = true; }
    reconnect() { if (this.destroyed || this.open) return; if (!this._mq || this._mq.ws.readyState > 1) { this._bi = 0; this._connect(); } }
    destroy() { if (this.destroyed) return; this.destroyed = true; this.open = false; clearInterval(this._hb); clearTimeout(this._ct); for (const c of Object.values(this._conns)) c.close(); const mq = this._mq; setTimeout(() => { try { mq && mq.end(); } catch (e) {} }, 50); }
  }
  // phone-controller room stays on PeerJS; everything else on these pages (ONLINE) goes over MQTT
  window.Peer = function (id, opts) { return typeof id === 'string' && id.indexOf('smashsegar-v1-') === 0 ? new PJ(id, opts) : new MqttPeer(id, opts); };
  window.Peer.__mq = true; window.SS_MQTT_PEER = MqttPeer;
})();
