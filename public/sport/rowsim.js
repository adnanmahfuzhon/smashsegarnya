/* Dayung Segar! — kayak race rules (no drawing). Runs in the browser (window.RSim) and in Node for tuning.
   Two lanes split by a buoy line: P1 left lane, P2 / CPU / online opponent right lane. Both lanes get the same rocks and pickups.
   Paddling: alternate KIRI / KANAN to go forward (good rhythm = more push, combo). Two strokes in a row on the same side
   make the kayak drift to the other side, like a real kayak: that is how you dodge rocks. Rocks are the only obstacle. */
(function (root) {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function rng(seed) { let s = (seed >>> 0) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  /* the river: centre line x(s) along distance s (world z = -s), same curve as the concept images */
  const cx = (s) => 8 * Math.sin(-s / 60) + 3 * Math.sin(-s / 23 + 1);
  const TRACKS = {
    kebun: { name: 'Kebun Buah', lvl: 'Mudah', L: 560, half: 13, rockEvery: 46, rockMax: 1, seed: 11 },
    pantai: { name: 'Pantai Tropis', lvl: 'Sedang', L: 580, half: 13, rockEvery: 33, rockMax: 2, seed: 23 },
    kota: { name: 'Kanal Kota', lvl: 'Sulit', L: 600, half: 11, rockEvery: 25, rockMax: 2, seed: 37 }
  };
  const RACE_MAX = 75; // hard stop (seconds); a normal race takes about one minute
  const BOAT_W = 0.95; // half width of the kayak

  /* lane geometry: lane centre = lane * half / 2, the boat may move ±lh inside it */
  function laneInfo(tr) { const c = tr.half / 2, lh = tr.half / 2 - 0.9; return { c, lh }; }

  function makeTrack(key) {
    const T = TRACKS[key] || TRACKS.kebun, r = rng(T.seed), li = laneInfo(T), lh = li.lh - BOAT_W - 0.2;
    const rocks = [], items = [];
    let id = 0;
    for (let s = 62; s < T.L - 28; s += T.rockEvery * (0.8 + r() * 0.4)) {
      const n = T.rockMax > 1 && r() < 0.45 ? 2 : 1;
      if (n === 1) { const sc = 0.75 + r() * 0.45; rocks.push({ id: id++, s, x: (r() * 2 - 1) * lh * 0.85, r: 1.25 * sc }); }
      else { // two rocks, always with a gap big enough to pass
        const gap = 4.4, gapAt = (r() * 2 - 1) * Math.max(0, lh - gap / 2 - 1.5);
        const sc1 = 0.7 + r() * 0.3, sc2 = 0.7 + r() * 0.3;
        rocks.push({ id: id++, s: s + (r() - 0.5) * 3, x: gapAt - gap / 2 - 1.25 * sc1, r: 1.25 * sc1 });
        rocks.push({ id: id++, s: s + (r() - 0.5) * 3, x: gapAt + gap / 2 + 1.25 * sc2, r: 1.25 * sc2 });
      }
    }
    const nearRock = (s) => rocks.some((k) => Math.abs(k.s - s) < 9);
    // fruit lines (fill the TENAGA SEGAR meter), water bottles (small boost), pink Botol Rasa (big boost)
    for (let s = 40; s < T.L - 30; s += 30 + r() * 16) {
      if (nearRock(s)) continue;
      const x = (r() * 2 - 1) * lh * 0.8, kind = r();
      if (kind < 0.5) { const f = ['jeruk', 'anggur', 'stroberi'][Math.floor(r() * 3)]; for (let k = 0; k < 3; k++) items.push({ id: id++, s: s + k * 3.2, x, k: 'fruit', f }); }
      else items.push({ id: id++, s, x, k: 'bottle' });
    }
    const pinks = [0.36, 0.7].map((f) => T.L * f + (r() - 0.5) * 20);
    for (const s0 of pinks) { let s = s0; while (nearRock(s)) s += 5; items.push({ id: id++, s, x: (r() * 2 - 1) * lh * 0.7, k: 'pink' }); }
    rocks.sort((a, b) => a.s - b.s); items.sort((a, b) => a.s - b.s);
    return { key, name: T.name, lvl: T.lvl, L: T.L, half: T.half, lane: li, rocks, items };
  }

  function newBoat(lane) {
    return { lane, s: 0, x: 0, v: 0, vo: 0, pend: 0, last: 0, lastT: -9, combo: 0, best: 0, beads: [], energy: 0, boostT: 0, boostCap: 0, boostK: '', stunT: 0,
      taken: {}, hit: {}, fin: 0, hits: 0, fruits: 0, boosts: 0, strokes: 0, good: 0, top: 0, padS: 0, padT: 9 };
  }

  const VM = 12, C = 0.5, K = 15;
  /* one paddle stroke. side: -1 left (KIRI), +1 right (KANAN). p: power 0.3..1.3 (buttons send 1). t: race time */
  function stroke(b, side, p, t) {
    if (b.fin) return null;
    side = side < 0 ? -1 : 1; p = clamp(+p || 1, 0.3, 1.3);
    const dt = t - b.lastT; b.lastT = t; b.strokes++; b.padS = side; b.padT = 0;
    let q, bead;
    if (side === b.last) { // same side again -> drift to the other side
      b.vo += -side * 3.9 * (0.75 + p * 0.25); b.pend += K * 0.25 * p * (1 - b.v / VM); bead = 'o'; b.last = side;
      pushBead(b, bead); return 'drift';
    }
    if (b.stunT > 0) q = 0.35, bead = 'r';
    else if (dt < 0.24) q = 0.55, bead = 'o', b.combo = Math.max(0, b.combo - 1); // rushing
    else if (dt > 0.95) q = 0.85, bead = 'o', b.combo = 0; // too slow, the rhythm breaks
    else { q = 1; bead = 'g'; b.combo++; b.good++; }
    b.best = Math.max(b.best, b.combo);
    b.vo *= 0.55; // alternating straightens the kayak
    b.pend += K * q * p * (1 + Math.min(b.combo, 10) * 0.025) * Math.max(0, 1 - b.v / VM);
    b.last = side; pushBead(b, bead); return 'fwd';
  }
  function pushBead(b, c) { b.beads.push(c); if (b.beads.length > 7) b.beads.shift(); }

  /* advance a boat dt seconds; returns events [{k:'hit'|'bottle'|'pink'|'fruit'|'segar'|'fin', id}] */
  function step(b, tr, dt, t) {
    const ev = [];
    if (b.fin) { b.v = Math.max(0, b.v - b.v * 1.2 * dt); b.s += b.v * dt; b.padT += dt; return ev; }
    const take = b.pend * Math.min(1, 7 * dt); b.pend -= take; b.v += take;
    b.v -= (C * b.v + (b.v > 0.2 ? 0.25 : 0)) * dt;
    if (b.boostT > 0) { b.boostT -= dt; if (b.v < b.boostCap) b.v = Math.min(b.boostCap, b.v + 9 * dt); }
    else if (b.v > VM) b.v -= (b.v - VM) * 1.5 * dt;
    if (b.stunT > 0) b.stunT -= dt;
    b.v = Math.max(0, b.v); b.top = Math.max(b.top, b.v);
    b.x += b.vo * dt; b.vo *= Math.exp(-1.6 * dt);
    const lh = tr.lane.lh;
    if (Math.abs(b.x) > lh) { b.x = Math.sign(b.x) * lh; b.vo = 0; b.v -= b.v * 0.5 * dt; }
    const s0 = b.s; b.s += b.v * dt; b.padT += dt;
    // rocks
    for (const r of tr.rocks) {
      if (r.s > b.s + 4) break; if (r.s < s0 - 4 || b.hit[r.id]) continue;
      if (Math.abs(r.s - b.s) < 1.9 + r.r * 0.55 && Math.abs(r.x - b.x) < r.r * 0.95 + BOAT_W * 0.8) {
        b.hit[r.id] = 1; b.hits++; b.v *= 0.3; b.pend = 0; b.stunT = 1.1; b.combo = 0; b.boostT = Math.min(b.boostT, 0);
        b.vo = (b.x >= r.x ? 1 : -1) * 4; b.s = Math.min(b.s, r.s - 1.2); pushBead(b, 'r'); ev.push({ k: 'hit', id: r.id });
      }
    }
    for (const it of tr.items) {
      if (it.s > b.s + 3) break; if (it.s < s0 - 3 || b.taken[it.id]) continue;
      if (Math.abs(it.s - b.s) < 2.2 && Math.abs(it.x - b.x) < (it.k === 'fruit' ? 1.7 : 1.9)) {
        b.taken[it.id] = 1; ev.push({ k: it.k, id: it.id });
        if (it.k === 'bottle') { boost(b, 1.4, 13.5, 'bottle'); }
        if (it.k === 'pink') { boost(b, 3.2, 16, 'pink'); }
        if (it.k === 'fruit') { b.fruits++; b.energy++; if (b.energy >= 5) { b.energy = 0; boost(b, 2.4, 15, 'segar'); ev.push({ k: 'segar', id: it.id }); } }
      }
    }
    if (b.s >= tr.L) { b.fin = t; ev.push({ k: 'fin' }); }
    return ev;
  }
  function boost(b, T, cap, k) { b.boosts++; if (b.boostT <= 0 || cap >= b.boostCap) b.boostCap = cap; b.boostT = Math.max(b.boostT, T); b.boostK = k; b.stunT = 0; }

  /* computer paddler: alternates with a steady rhythm, drifts away from rocks, sometimes goes for bottles */
  function newCpu(seed, skill) { return { r: rng(seed), next: 0.5, skill: skill == null ? 1 : skill, seen: {}, dodge: null, go: -1 }; }
  function cpuTick(ai, b, tr, t, rival) {
    if (b.fin || t < ai.next) return null;
    const r = ai.r, lh = tr.lane.lh;
    // pick a lateral target, then steer: drift strokes (same side twice) until the predicted stop point reaches it
    let tx = b.x;
    if (ai.dodge && ai.dodge.s < b.s - 1) ai.dodge = null;
    const ahead = !ai.dodge && tr.rocks.find((k) => k.s > b.s + 2 && k.s < b.s + 14 + b.v * 0.9 && Math.abs(k.x - b.x) < k.r + BOAT_W + 0.9 && !ai.seen[k.id]);
    if (ahead) ai.seen[ahead.id] = 1;
    if (ai.dodge) tx = ai.dodge.tx;
    else if (ahead && r() < 0.9 * ai.skill + 0.08) {
      const near = tr.rocks.filter((k) => Math.abs(k.s - ahead.s) < 5);
      let best = null;
      for (let x = -lh + 0.3; x <= lh - 0.3; x += 0.25) if (!near.some((k) => Math.abs(k.x - x) < k.r * 0.95 + BOAT_W + 0.75) && (best == null || Math.abs(x - b.x) < Math.abs(best - b.x))) best = x;
      tx = best == null ? b.x : best;
      ai.dodge = { s: ahead.s, tx };
    } else {
      const goal = tr.items.find((k) => !b.taken[k.id] && k.s > b.s + 7 && k.s < b.s + 24);
      const blocked = (x) => tr.rocks.some((k) => k.s > b.s && k.s < b.s + 30 && Math.abs(k.x - x) < k.r + BOAT_W + 0.6);
      if (goal && ai.go !== goal.id && r() < 0.4) ai.go = goal.id;
      if (goal && ai.go === goal.id && !blocked(goal.x)) tx = goal.x;
      else if (Math.abs(b.x) > lh * 0.65) tx = b.x * 0.4;
    }
    tx = clamp(tx, -lh + 0.3, lh - 0.3);
    const px = b.x + b.vo / 1.6, want = Math.abs(tx - px) > 0.7 ? Math.sign(tx - px) : 0;
    const side = want ? -want : (-b.last || (r() < 0.5 ? -1 : 1));
    let gap = 0.5 + r() * 0.08 + (1 - ai.skill) * 0.08;
    if (rival) { const d = b.s - rival.s; if (d > 25) gap += 0.07; else if (d < -30) gap -= 0.03; }
    if (b.stunT > 0) gap = 0.5;
    ai.next = t + gap;
    return { side, p: 0.95 + r() * 0.1 };
  }

  function rank(boats) {
    return boats.map((b, i) => i).sort((a, c) => { const A = boats[a], B = boats[c]; if (A.fin && B.fin) return A.fin - B.fin; if (A.fin) return -1; if (B.fin) return 1; return B.s - A.s; });
  }
  const fmt = (t) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };

  const api = { TRACKS, RACE_MAX, BOAT_W, cx, rng, makeTrack, newBoat, stroke, step, newCpu, cpuTick, rank, fmt, laneInfo };
  if (typeof module !== 'undefined') module.exports = api; else root.RSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
