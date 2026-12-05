/* Sport Segar! — "who is online" without a server (GitHub Pages + public PeerJS only).
   Each open screen holds one presence id per sport (the lowest free one: sportsegar-pres-v1-<sport>-<n>).
   Counting = asking the PeerJS server whether ids are taken (registering a probe: "unavailable-id" means
   someone holds it). Presence ids fill from 0 upward, so the scan stops after two free ids in a row.
   Players searching for an opponent hold the matchmaking slot ids (mm-0..5), counted the same way. */
(function () {
  const PRES = 'sportsegar-pres-v1-', CAP = 30, MM = { bowling: 'sportsegar-bowl-v1-mm-', dayung: 'sportsegar-row-v1-mm-', tenis: 'smashsegar-online-v1-mm-' };
  const OPTS = () => Object.assign({ debug: 0 }, window.SS_PEER_OPTS || {});
  const usable = () => typeof Peer !== 'undefined' && Peer.name !== 'RelayPeer';
  let sport = null, me = null, timer = 0, gen = 0, listeners = [], last = null;

  function claim(g, n) {
    if (g !== gen || n >= CAP + 5) return;
    const p = new Peer(PRES + sport + '-' + n, OPTS()), m = { p, n }; me = m;
    p.on('open', () => { if (g !== gen) { try { p.destroy(); } catch (e) {} } });
    p.on('error', (e) => { if (g !== gen || me !== m) return; if (e && e.type === 'unavailable-id') { try { p.destroy(); } catch (x) {} claim(g, n + 1); } });
    p.on('disconnected', () => { setTimeout(() => { try { if (g === gen && me === m && !p.destroyed) p.reconnect(); } catch (e) {} }, 2000); });
    p.on('connection', (c) => { try { c.close(); } catch (e) {} });
  }
  /* true = someone holds this id, false = free, null = could not tell */
  function probe(id) {
    return new Promise((res) => {
      let done = false; const p = new Peer(id, OPTS());
      const fin = (v) => { if (done) return; done = true; clearTimeout(to); try { p.destroy(); } catch (e) {} res(v); };
      const to = setTimeout(() => fin(null), 7000);
      p.on('open', () => fin(false));
      p.on('error', (e) => fin(e && e.type === 'unavailable-id' ? true : null));
    });
  }
  async function scan(g) {
    if (g !== gen) return;
    let online = 0, free = 0, low = -1;
    for (let n = 0; n < CAP + 1 && (free < 3 || (me && n <= me.n)); n++) {
      if (g !== gen) return;
      if (me && me.n === n) { online++; free = 0; continue; }
      const t = await probe(PRES + sport + '-' + n);
      if (t) { online++; free = 0; } else { free++; if (t === false && low < 0) low = n; }
    }
    // someone below us left: move down so the ids stay packed from 0 (the scan relies on that)
    if (me && low >= 0 && low < me.n) { try { me.p.destroy(); } catch (e) {} me = null; claim(g, low); }
    let search = 0;
    for (let i = 0; i < 6 && MM[sport]; i++) { if (g !== gen) return; const t = await probe(MM[sport] + i); if (!t) break; search++; }
    if (g !== gen) return;
    last = { sport, online: Math.max(1, online), search, cap: online > CAP };
    for (const f of listeners) try { f(last); } catch (e) {}
    timer = setTimeout(() => scan(g), 20000);
  }
  window.SSPresence = {
    /* hold presence for this sport on this screen and keep counting it */
    set(sp) {
      if (sp === sport || !usable()) return; this.stop(); sport = sp; if (!sp) return;
      const g = gen; claim(g, 0); last = null; for (const f of listeners) try { f(null); } catch (e) {}
      timer = setTimeout(() => scan(g), 2500);
    },
    stop() { gen++; clearTimeout(timer); if (me) { try { me.p.destroy(); } catch (e) {} } me = null; sport = null; },
    on(f) { listeners.push(f); if (last) f(last); },
    text(c) { return c ? '🟢 ' + (c.cap ? CAP + '+' : c.online) + ' online' + (c.search ? ' · ' + c.search + ' cari lawan' : '') : '🟢 menghitung pemain online…'; }
  };
  addEventListener('pagehide', () => window.SSPresence.stop());
})();
