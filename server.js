// Sport Segar! (Smash Segar tenis + Strike Segar bowling) — server: static files + QR + WebSocket rooms (1 big screen, 2 phone controllers)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');

const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/qr.svg') {
    const text = url.searchParams.get('text') || '';
    if (text.length > 300) { res.writeHead(400); return res.end(); }
    const c = (url.searchParams.get('c') || '12233a').replace(/[^0-9a-f]/gi, '').slice(0, 6);
    const svg = await QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#' + c, light: '#ffffff' } });
    res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
    return res.end(svg);
  }
  if (url.pathname === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  // quick check that this server has the online relay (open it in a browser: should say "online relay: ok")
  if (url.pathname === '/online-check') { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end('online relay: ok (' + peers.size + ' sedang online)'); }
  let p = url.pathname;
  if (p === '/') p = '/index.html';
  if (p === '/tenis') p = '/host.html';
  if (p === '/play' || p === '/main') p = '/play.html';
  if (p === '/remote') p = '/remote.html';
  const file = path.normalize(path.join(PUB, p));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Tidak ditemukan'); }
    const long = p.startsWith('/vendor/');
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': long ? 'public, max-age=86400' : 'no-cache' });
    res.end(data);
  });
});

// ---- rooms ----
const rooms = new Map(); // code -> { host, players: {1:{ws,token,name}|null, 2:...} }
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function newCode() {
  let c;
  do { c = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); } while (rooms.has(c));
  return c;
}
const send = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const token = () => Math.random().toString(36).slice(2, 12);
const num = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));

// messages from the Sport Segar phone remote / bowling controller, passed to the big screen
function cleanB(d) {
  if (!d || typeof d !== 'object') return null;
  const o = { k: String(d.k || '').slice(0, 8) };
  if (typeof d.d === 'string') o.d = d.d.slice(0, 6);
  for (const f of ['x', 'p', 'a', 'c']) if (d[f] != null) o[f] = num(d[f], -2, 2);
  if (d.e != null) o.e = Math.max(0, Math.min(5, Math.floor(Number(d.e) || 0)));
  return o;
}
function playersInfo(room) {
  const out = {};
  for (const s of [1, 2]) {
    const p = room.players[s];
    out[s] = p ? { name: p.name, online: !!(p.ws && p.ws.readyState === 1) } : null;
  }
  return out;
}
function pushPlayers(room) { send(room.host, { t: 'players', players: playersInfo(room) }); }

// ---- online relay: two places playing together through this server (public/peer-relay.js) ----
const peers = new Map(); // id -> ws
const links = new Map(); // cid -> { a: ws, b: ws }
const PID = /^[A-Za-z0-9_-]{1,64}$/;
function relay(ws, m) {
  if (m.a === 'reg') {
    let id = typeof m.id === 'string' && PID.test(m.id) ? m.id : null;
    if (id && peers.has(id) && peers.get(id) !== ws) return send(ws, { t: 'pr', a: 'err', type: 'unavailable-id', msg: 'ID "' + id + '" is taken' });
    if (!id) do { id = token() + token(); } while (peers.has(id));
    if (ws.pid && ws.pid !== id) peers.delete(ws.pid);
    ws.pid = id; peers.set(id, ws); return send(ws, { t: 'pr', a: 'open', id });
  }
  if (!ws.pid) return;
  const cid = typeof m.cid === 'string' ? m.cid.slice(0, 40) : '';
  if (!cid) return;
  if (m.a === 'conn') {
    const to = typeof m.to === 'string' ? m.to : '', t = peers.get(to);
    if (!t || t === ws || links.has(cid)) return send(ws, { t: 'pr', a: 'err', type: 'peer-unavailable', cid, msg: 'Could not connect to peer ' + to });
    links.set(cid, { a: ws, b: t }); (ws.links = ws.links || new Set()).add(cid); (t.links = t.links || new Set()).add(cid);
    send(t, { t: 'pr', a: 'conn', cid, from: ws.pid }); return send(ws, { t: 'pr', a: 'copen', cid });
  }
  const L = links.get(cid); if (!L || (L.a !== ws && L.b !== ws)) return;
  const other = L.a === ws ? L.b : L.a;
  if (m.a === 'data' && typeof m.d === 'string') return send(other, { t: 'pr', a: 'data', cid, d: m.d });
  if (m.a === 'close') { unlink(cid); return send(other, { t: 'pr', a: 'close', cid }); }
}
function unlink(cid) { const L = links.get(cid); if (!L) return; links.delete(cid); L.a.links && L.a.links.delete(cid); L.b.links && L.b.links.delete(cid); }
function relayGone(ws) {
  if (ws.pid && peers.get(ws.pid) === ws) peers.delete(ws.pid);
  for (const cid of ws.links || []) { const L = links.get(cid); if (!L) continue; const other = L.a === ws ? L.b : L.a; unlink(cid); send(other, { t: 'pr', a: 'close', cid }); }
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32768 });
wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'pr') return relay(ws, m);

    // ---------- big screen ----------
    if (m.t === 'host') {
      let code = typeof m.code === 'string' && /^[A-Z]{4}$/.test(m.code) ? m.code : null;
      let room = code && rooms.get(code);
      if (room) { if (room.host && room.host !== ws) try { room.host.close(); } catch {} room.host = ws; }
      else { code = newCode(); room = { host: ws, players: { 1: null, 2: null } }; rooms.set(code, room); }
      ws.role = 'host'; ws.code = code;
      send(ws, { t: 'room', code });
      pushPlayers(room);
      return;
    }
    if (ws.role === 'host') {
      const room = rooms.get(ws.code); if (!room) return;
      if (m.t === 'toPlayer') { const p = room.players[m.slot]; if (p) send(p.ws, m.msg); }
      if (m.t === 'toAll') { for (const s of [1, 2]) if (room.players[s]) send(room.players[s].ws, m.msg); }
      if (m.t === 'kick') {
        for (const s of (m.slots || [1, 2])) { const p = room.players[s]; if (p) { send(p.ws, { t: 'kicked' }); room.players[s] = null; } }
        pushPlayers(room);
      }
      return;
    }

    // ---------- phone ----------
    if (m.t === 'join') {
      const code = String(m.code || '').toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) return send(ws, { t: 'error', reason: 'room', text: 'Kode ruang tidak ditemukan. Cek lagi kode di layar besar.' });
      let slot = null;
      for (const s of [1, 2]) if (room.players[s] && m.token && room.players[s].token === m.token) slot = s;
      if (!slot) {
        const want = Number(m.slot);
        if ((want === 1 || want === 2) && !room.players[want]) slot = want;
        else if (!room.players[1]) slot = 1; else if (!room.players[2]) slot = 2;
      }
      if (!slot) return send(ws, { t: 'error', reason: 'full', text: 'Layar ini sudah penuh: 2 HP sudah jadi kontroler. Tunggu giliran, atau buka game di layar lain untuk main baru.' });
      const prev = room.players[slot];
      if (prev && prev.ws && prev.ws !== ws) try { prev.ws.close(); } catch {}
      const name = String(m.name || prev?.name || ('Pemain ' + slot)).slice(0, 14);
      const tk = prev?.token || token();
      room.players[slot] = { ws, token: tk, name };
      ws.role = 'player'; ws.code = code; ws.slot = slot;
      send(ws, { t: 'joined', slot, token: tk, name, code });
      send(room.host, { t: 'joined', slot });
      pushPlayers(room);
      return;
    }
    if (ws.role === 'player') {
      const room = rooms.get(ws.code); if (!room || room.players[ws.slot]?.ws !== ws) return;
      const slot = ws.slot;
      if (m.t === 'ping') return send(ws, { t: 'pong', ts: m.ts });
      if (m.t === 'in') return send(room.host, { t: 'in', slot, x: num(m.x, -1, 1), z: num(m.z, -1, 1) });
      if (m.t === 'swing') return send(room.host, { t: 'swing', slot, s: num(m.s, 0.3, 2), k: m.k === 'slice' || m.k === 'lob' || m.k === 'smash' ? m.k : 'top', d: m.d == null ? undefined : num(m.d, -1, 1) });
      if (m.t === 'cal') return send(room.host, { t: 'cal', slot, a: m.a === 'shot' || m.a === 'end' ? m.a : 'step', i: Math.max(0, Math.min(9, Math.floor(Number(m.i) || 0))), s: num(m.s, 0.3, 2), k: m.k === 'slice' || m.k === 'lob' || m.k === 'smash' ? m.k : 'top', d: m.d == null ? undefined : num(m.d, -1, 1) });
      if (m.t === 'ready') return send(room.host, { t: 'ready', slot, sensor: !!m.sensor, mode: m.mode === 'motion' ? 'motion' : 'pad' });
      if (m.t === 'skill') return send(room.host, { t: 'skill', slot });
      if (m.t === 'cpu') return send(room.host, { t: 'cpu', slot });
      if (m.t === 'emote') return send(room.host, { t: 'emote', slot, e: Math.max(0, Math.min(5, Math.floor(Number(m.e) || 0))) });
      if (m.t === 'hold') return send(room.host, { t: 'hold', slot, a: m.a === 'exit' ? 'exit' : 'wait' });
      if (m.t === 'b') return send(room.host, { t: 'b', slot, d: cleanB(m.d) });
      if (m.t === 'leave') { room.players[slot] = null; pushPlayers(room); }
    }
  });
  ws.on('close', () => {
    relayGone(ws);
    const room = ws.code && rooms.get(ws.code);
    if (!room) return;
    if (ws.role === 'player' && room.players[ws.slot]?.ws === ws) { send(room.host, { t: 'in', slot: ws.slot, x: 0, z: 0 }); pushPlayers(room); }
  });
});

// heartbeat + cleanup of rooms whose screen is gone for 30 min
setInterval(() => {
  wss.clients.forEach((ws) => { if (!ws.isAlive) return ws.terminate(); ws.isAlive = false; try { ws.ping(); } catch {} });
  const now = Date.now();
  for (const [code, room] of rooms) {
    const hostUp = room.host && room.host.readyState === 1;
    if (hostUp) room.lastSeen = now; else if (now - (room.lastSeen || now) > 30 * 60e3) rooms.delete(code);
    else room.lastSeen = room.lastSeen || now;
  }
}, 15000);

server.listen(PORT, () => console.log(`Sport Segar! jalan di http://localhost:${PORT}`));
