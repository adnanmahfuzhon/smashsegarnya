/* Sport Segar! — online play between two places (PeerJS / WebRTC).
   Same approach as Smash Segar's online mode: BUAT ROOM (4-letter code), GABUNG (type the
   code) and CARI LAWAN (random matchmaking over fixed PeerJS slot ids, no server needed).
   The host's browser runs the game; the guest draws what the host sends. */
(function () {
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MM_K = 6;
  const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const parse = (raw) => { try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; } };
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* cb: { msg(html, waiting), open(isHost), data(m), lost(), fail(html) } */
  // clear reasons for the failures that are not the player's internet
  const why = (t) => t === 'server-old' ? 'Server game belum versi terbaru. Ambil pembaruan dari GitHub lalu jalankan ulang server (node server.js), kemudian coba lagi.'
    : t === 'network' && window.Peer && window.Peer.name === 'RelayPeer' ? 'Tidak bisa tersambung ke server online (WebSocket /ws). Cek internet, atau pastikan server/proxy mengizinkan WebSocket.'
    : t === 'network' || t === 'server-error' || t === 'socket-error' ? 'Jalur online lewat GitHub Pages sedang gagal. Main online paling lancar dari alamat server game kamu sendiri.' : '';
  window.SOnline = function (prefix, cb) {
    const OPTS = () => Object.assign({ debug: 0 }, window.SS_PEER_OPTS || {});
    let N = null, MM = null;
    const ok = () => typeof Peer !== 'undefined';
    const noPeer = () => cb.fail('Mode online butuh internet (PeerJS gagal dimuat).');
    function close() { const n = N; N = null; MM = null; if (!n) return; try { n.conn && n.conn.close(); } catch (e) {} try { n.peer && n.peer.destroy(); } catch (e) {} }
    function send(m) { try { if (N && N.conn && N.conn.open) N.conn.send(JSON.stringify(m)); } catch (e) {} }
    function lost(n) { if (N !== n) return; const live = n.live; close(); if (live) cb.lost(); else cb.fail('Koneksi dengan lawan terputus. Coba lagi.'); }
    function live(n, isHost) { if (N !== n || n.live) return; n.live = true; MM = null; cb.open(isHost); }

    function host(tries = 0) {
      if (!ok()) return noPeer();
      close(); const c = newCode(), n = { me: 0, code: c, peer: new Peer(prefix + c, OPTS()) }; N = n; cb.msg('Membuat room…', true);
      n.peer.on('open', () => { if (N === n) cb.msg('Kode room <b class="rb onlcode">' + c + '</b><br>Bagikan kode ini ke temanmu. Menunggu lawan…', true); });
      n.peer.on('connection', (conn) => {
        if (N !== n || n.conn) { try { conn.close(); } catch (e) {} return; } n.conn = conn;
        conn.on('open', () => { cb.msg('Lawan tersambung! Pertandingan dimulai…', true); setTimeout(() => { if (N === n && conn.open) live(n, true); }, 900); });
        conn.on('data', (raw) => { const m = parse(raw); if (m && N === n) cb.data(m); });
        conn.on('close', () => lost(n));
      });
      n.peer.on('error', (err) => {
        if (N !== n) return; const t = (err && err.type) || 'error';
        if (t === 'unavailable-id' && tries < 4) { close(); host(tries + 1); return; }
        if (t === 'peer-unavailable') return; close(); cb.fail(why(t) || 'Room gagal dibuat (' + esc(t) + '). Cek internet lalu coba lagi.');
      });
      n.peer.on('disconnected', () => { try { if (N === n && !n.live) n.peer.reconnect(); } catch (e) {} });
    }
    function join(code) {
      const c = String(code || '').toUpperCase().replace(/[^A-Z]/g, '');
      if (c.length !== 4) return cb.fail('Masukkan 4 huruf kode room dari temanmu.');
      if (!ok()) return noPeer();
      close(); const n = { me: 1, code: c, peer: new Peer(OPTS()) }; N = n; cb.msg('Mencari room ' + c + '…', true);
      n.peer.on('open', () => {
        if (N !== n) return; const conn = n.peer.connect(prefix + c, { reliable: true }); n.conn = conn;
        const to = setTimeout(() => { if (N === n && !conn.open) { close(); cb.fail('Room ' + c + ' tidak ditemukan. Cek lagi kodenya.'); } }, 12000);
        conn.on('open', () => { clearTimeout(to); cb.msg('Tersambung ke room <b>' + c + '</b>. Pertandingan dimulai…', true); live(n, false); });
        conn.on('data', (raw) => { const m = parse(raw); if (m && N === n) cb.data(m); });
        conn.on('close', () => lost(n));
      });
      n.peer.on('error', (err) => {
        if (N !== n) return; const t = (err && err.type) || 'error'; close();
        cb.fail(t === 'peer-unavailable' ? 'Kode room ' + c + ' tidak ditemukan. Cek lagi ya.' : (why(t) || 'Gagal tersambung (' + esc(t) + '). Cek internet lalu coba lagi.'));
      });
    }

    /* random matchmaking: try to join a waiting slot; if nobody answers, wait in a free slot, then scan again */
    const mmMsg = (t) => cb.msg('<span class="mmspin"></span>' + t, true);
    const mmFail = (h) => { close(); cb.fail(h); };
    function mmOver(r) { if (MM !== r) return true; if (performance.now() - r.t0 > 90000) { mmFail('Belum ada lawan yang sedang mencari. Coba lagi sebentar lagi, atau buat room dan bagikan kodenya.'); return true; } return false; }
    function match() { if (!ok()) return noPeer(); close(); const r = { t0: performance.now() }; MM = r; mmMsg('Mencari lawan…'); scan(r); }
    // only: try just that slot (someone is waiting there: its id was taken when we tried to wait in it)
    function scan(r, only) {
      if (mmOver(r)) return; mmMsg('Mencari lawan…');
      const one = only != null, end = one ? only + 1 : MM_K;
      const n = { me: 1, mm: true, peer: new Peer(OPTS()) }; N = n; let i = one ? only : 0, cur = null, tm = null;
      const next = () => {
        if (N !== n || MM !== r) return; clearTimeout(tm); if (cur) { const c = cur; cur = null; try { c.close(); } catch (e) {} }
        if (i >= end) { N = null; try { n.peer.destroy(); } catch (e) {} wait(r, one ? only + 1 : 0); return; }
        const conn = n.peer.connect(prefix + 'mm-' + (i++), { reliable: true }); cur = conn; n.conn = conn; tm = setTimeout(next, 9000);
        conn.on('open', () => { if (cur !== conn || n.started) return; clearTimeout(tm); mmMsg('Lawan ketemu! Menyambung…'); tm = setTimeout(() => { if (cur === conn && !n.started) next(); }, 6000); });
        conn.on('data', (raw) => {
          const m = parse(raw); if (!m || N !== n || cur !== conn) return;
          if (m.e === 'mm?') { if (!n.started && MM === r) { n.started = true; clearTimeout(tm); const rep = () => { try { conn.send(JSON.stringify({ t: 'mm!' })); } catch (e) {} }; if (conn.open) rep(); else conn.on('open', rep); mmMsg('Lawan ketemu! Pertandingan dimulai…'); live(n, false); } return; }
          if (n.started) cb.data(m);
        });
        conn.on('close', () => { if (N !== n || cur !== conn) return; if (n.started) lost(n); else next(); });
      };
      n.peer.on('open', () => next());
      n.peer.on('error', (err) => {
        if (N !== n) return; const t = (err && err.type) || 'error';
        if (t === 'peer-unavailable') { const msg = String((err && err.message) || ''); if (cur && !cur.open && (!msg || msg.includes(cur.peer))) next(); return; }
        if (n.started) lost(n); else mmFail(why(t) || 'Gagal mencari lawan (' + esc(t) + '). Cek internet lalu coba lagi.');
      });
    }
    function wait(r, slot) {
      if (mmOver(r)) return; if (slot >= MM_K) { setTimeout(() => scan(r), 1500); return; }
      const n = { me: 0, mm: true, peer: new Peer(prefix + 'mm-' + slot, OPTS()) }; N = n; let tm = null;
      const rescan = () => { if (N !== n || (n.conn && n.conn.open)) return; N = null; try { n.peer.destroy(); } catch (e) {} scan(r); };
      n.peer.on('open', () => { if (N !== n) return; mmMsg('Menunggu pemain lain yang juga mencari lawan…'); tm = setTimeout(rescan, 6000 + Math.random() * 6000); });
      n.peer.on('connection', (conn) => {
        if (N !== n || n.conn || MM !== r) { try { conn.close(); } catch (e) {} return; } n.conn = conn; clearTimeout(tm);
        tm = setTimeout(() => { if (!conn.open) { n.conn = null; try { conn.close(); } catch (e) {} rescan(); } }, 10000);
        conn.on('open', () => {
          clearTimeout(tm); if (N !== n || n.conn !== conn) return; try { conn.send(JSON.stringify({ e: 'mm?' })); } catch (e) {}
          tm = setTimeout(() => { if (N === n && n.conn === conn && !n.ok) { n.conn = null; try { conn.close(); } catch (e) {} rescan(); } }, 4000);
        });
        conn.on('data', (raw) => {
          const m = parse(raw); if (!m || N !== n || n.conn !== conn) return;
          if (m.t === 'mm!') { if (n.ok || MM !== r) return; n.ok = true; clearTimeout(tm); n.noRe = true; try { n.peer.disconnect(); } catch (e) {} mmMsg('Lawan ketemu! Pertandingan dimulai…'); setTimeout(() => { if (N === n && conn.open) live(n, true); }, 700); return; }
          if (n.ok) cb.data(m);
        });
        conn.on('close', () => { if (N !== n || n.conn !== conn) return; if (!n.ok) { n.conn = null; clearTimeout(tm); rescan(); } else lost(n); });
      });
      n.peer.on('error', (err) => {
        if (N !== n) return; const t = (err && err.type) || 'error';
        if (t === 'unavailable-id') { N = null; clearTimeout(tm); try { n.peer.destroy(); } catch (e) {} scan(r, slot); return; } // someone waits here: join them
        if (t === 'peer-unavailable' || n.noRe) return; mmFail(why(t) || 'Gagal mencari lawan (' + esc(t) + '). Cek internet lalu coba lagi.');
      });
      n.peer.on('disconnected', () => { try { if (N === n && !n.noRe) n.peer.reconnect(); } catch (e) {} });
    }
    return { host, join, match, close, send, get live() { return !!(N && N.live); }, get me() { return N ? N.me : -1; } };
  };
})();
