/* Strike Segar! — bowling physics (no rendering). Units: metres, seconds.
   Lane runs from the foul line (z = 0) toward the pins (negative z).
   Works in the browser (window.BSim) and in Node (module.exports) for tuning tests. */
(function (root) {
  const LANE_HALF = 0.53, GUTTER_X = 0.64, HEAD_Z = -18.29, ROW_DZ = 0.2639, PIN_DX = 0.3048;
  const PIT_Z = HEAD_Z - 3 * ROW_DZ - 0.75, END_Z = PIT_Z - 0.6, KICK_X = 0.86;
  const HOOK = 0.9; // sideways m/s² of a full-spin ball in the back end
  const BALL_R = 0.108, PIN_R = 0.0605, MB = 7, MP = 1.55;
  // pin numbers 1..10 in standard order: row, offset in pin widths
  const LAYOUT = [[1, 0, 0], [2, 1, -0.5], [3, 1, 0.5], [4, 2, -1], [5, 2, 0], [6, 2, 1], [7, 3, -1.5], [8, 3, -0.5], [9, 3, 0.5], [10, 3, 1.5]];
  const pinSpot = (n) => { const L = LAYOUT[n - 1]; return { x: L[2] * PIN_DX, z: HEAD_Z - L[1] * ROW_DZ }; };

  function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  /* standing: array of pin numbers still standing before this throw */
  function newRack(standing) {
    const pins = [];
    for (const n of standing) { const p = pinSpot(n); pins.push({ n, x: p.x, z: p.z, x0: p.x, z0: p.z, vx: 0, vz: 0, down: false, gone: false, fx: 0, fz: 0, t: 0, spin: 0, h: 0, vy: 0 }); }
    return pins;
  }

  /* throw: { x: start x, a: angle (rad, + = right), v: speed m/s, s: spin -1..1 (+ hooks right), jumbo: bool } */
  function newBall(th) {
    const R = BALL_R * (th.jumbo ? 1.6 : 1);
    return { x: th.x, z: -0.3, vx: Math.sin(th.a) * th.v, vz: -Math.cos(th.a) * th.v, s: th.s || 0, r: R, m: MB * (th.jumbo ? 1.6 : 1), gutter: 0, roll: 0, done: false, guide: th.guide || 0, tx: th.tx };
  }

  function collide(a, b, ra, rb, ma, mb, e, random) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = ra + rb;
    if (d >= min || d === 0) return 0;
    const nx = dx / d, nz = dz / d, rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    const push = (min - d) / 2; a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
    if (rel <= 0) return 0;
    const j = (1 + e) * rel / (1 / ma + 1 / mb);
    // small random scatter makes pin action livelier and less mechanical
    const sc = random ? (random() - 0.5) * 0.35 : 0, tx = -nz, tz = nx;
    a.vx -= (j / ma) * nx; a.vz -= (j / ma) * nz;
    b.vx += (j / mb) * (nx + tx * sc); b.vz += (j / mb) * (nz + tz * sc);
    return j;
  }

  /* one simulation step; returns events [{k:'hit'|'pin'|'gutter'|'pit', ...}] */
  function step(ball, pins, dt, random) {
    const ev = [];
    if (!ball.done) {
      // hook like a real ball: it skids straight on the oiled front part, grips the dry back end and breaks
      // sharply (the breakpoint), then rolls out into the pins with a softer finish. Slower balls spend
      // longer on the dry boards, so they hook more; friction on the dry part also costs a little speed.
      const zz = -ball.z;
      if (!ball.gutter && ball.s && ball.z > HEAD_Z + 0.3) {
        let k;
        if (zz < 6.5) k = 0.06 * zz / 6.5;                          // skid
        else if (zz < 13.5) { const u = (zz - 6.5) / 7; k = 0.06 + 0.94 * u * u; } // breakpoint builds
        else k = 1 - 0.45 * Math.min(1, (zz - 13.5) / 4);           // roll phase
        const sp = Math.hypot(ball.vx, ball.vz), slow = Math.min(1.15, Math.max(0.85, 8 / Math.max(3, sp)));
        ball.vx += ball.s * HOOK * k * slow * dt;
        if (zz > 6.5) { const f = 1 - 0.035 * Math.abs(ball.s) * k * dt; ball.vz *= f; }
      }
      if (ball.guide && !ball.gutter && ball.tx != null && ball.z > HEAD_Z + 1) { ball.vx += (ball.tx - ball.x) * 0.9 * dt; }
      ball.x += ball.vx * dt; ball.z += ball.vz * dt; ball.roll += Math.hypot(ball.vx, ball.vz) * dt / ball.r;
      if (!ball.gutter && Math.abs(ball.x) > LANE_HALF && ball.z > HEAD_Z + 0.2) {
        ball.gutter = Math.sign(ball.x); ball.vx = 0; ev.push({ k: 'gutter' });
      }
      if (ball.gutter) ball.x += (ball.gutter * (GUTTER_X + 0.02) - ball.x) * Math.min(1, dt * 12);
      if (Math.abs(ball.x) > KICK_X - ball.r) { ball.x = Math.sign(ball.x) * (KICK_X - ball.r); ball.vx *= -0.3; }
      if (ball.z < PIT_Z) { ball.done = true; ev.push({ k: 'pit' }); }
    }
    // ball vs pins
    if (!ball.done && !ball.gutter) for (const p of pins) {
      if (p.gone) continue;
      const j = collide(ball, p, ball.r, PIN_R, ball.m, MP, 0.55, random);
      if (j > 0.05) { if (!p.down) { p.down = true; ev.push({ k: 'hit', n: p.n, j }); } p.spin += (random ? random() - 0.5 : 0) * 18; p.vy = Math.max(p.vy, 0.6 + j * 0.25); }
    }
    // pin vs pin
    for (let i = 0; i < pins.length; i++) {
      const a = pins[i]; if (a.gone) continue;
      for (let k = i + 1; k < pins.length; k++) {
        const b = pins[k]; if (b.gone) continue;
        const sa = Math.hypot(a.vx, a.vz), sb = Math.hypot(b.vx, b.vz);
        if (sa < 0.01 && sb < 0.01) continue;
        const j = collide(a, b, PIN_R, PIN_R, MP, MP, 0.5, random);
        if (j > 0.12) {
          for (const p of [a, b]) if (!p.down) { p.down = true; p.spin += (random ? random() - 0.5 : 0) * 14; p.vy = Math.max(p.vy, 0.4 + j * 0.3); ev.push({ k: 'pin', n: p.n, j }); }
        }
      }
    }
    // pins move, bounce off side kickbacks, fall into gutter or pit
    for (const p of pins) {
      if (p.gone) continue;
      const sp = Math.hypot(p.vx, p.vz);
      if (sp > 0) { const f = Math.max(0, sp - 2.2 * dt) / sp; p.vx *= f; p.vz *= f; }
      p.x += p.vx * dt; p.z += p.vz * dt;
      if (p.down) { p.t = Math.min(1, p.t + dt * 3.2); p.h += p.vy * dt; p.vy -= 9.8 * dt; if (p.h < 0) { p.h = 0; p.vy = -p.vy * 0.25; } }
      if (!p.down && Math.hypot(p.x - p.x0, p.z - p.z0) > 0.04) { p.down = true; ev.push({ k: 'pin', n: p.n, j: 0 }); }
      if (Math.abs(p.x) > KICK_X - PIN_R) { p.x = Math.sign(p.x) * (KICK_X - PIN_R); p.vx *= -0.55; }
      if (p.z < PIT_Z) { p.gone = true; p.down = true; }
      if (p.z > HEAD_Z + 1.2) p.vz = Math.min(p.vz, 0) ;
    }
    return ev;
  }

  const moving = (pins) => pins.some((p) => !p.gone && (Math.hypot(p.vx, p.vz) > 0.03 || (p.down && p.t < 1)));

  /* full throw without rendering: returns pins knocked (numbers) */
  function simulate(standing, th, seed) {
    const random = rng(seed || 1), pins = newRack(standing), ball = newBall(th);
    let t = 0, after = 0; const dt = 1 / 240;
    while (t < 12) {
      step(ball, pins, dt, random); t += dt;
      if (ball.done || ball.z < HEAD_Z - 1) after += dt;
      if (after > 0.6 && !moving(pins)) break;
      if (after > 3.5) break;
    }
    return { down: pins.filter((p) => p.down).map((p) => p.n), ball };
  }

  /* where a straight-line aim at start x and angle a ends up near the pins (for the guide line) */
  function path(th, n) {
    const ball = newBall(th), pts = []; const dt = 1 / 120;
    for (let i = 0; i < 1200 && ball.z > HEAD_Z; i++) { step(ball, [], dt, null); if (i % (n || 6) === 0) pts.push([ball.x, ball.z]); if (ball.gutter) break; }
    pts.push([ball.x, ball.z]); return pts;
  }

  /* split: headpin down, and two standing groups with a gap */
  function isSplit(left) {
    if (left.includes(1) || left.length < 2) return false;
    const cols = { 7: -3, 4: -2, 2: -1, 8: -1, 1: 0, 5: 0, 3: 1, 9: 1, 6: 2, 10: 3 };
    const xs = [...new Set(left.map((n) => cols[n]))].sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > 1) return true;
    return false;
  }

  /* scoring, 5 frames, last frame works like the 10th frame */
  function score(rolls, frames) {
    const out = []; let i = 0, total = 0;
    for (let f = 0; f < frames; f++) {
      const last = f === frames - 1;
      if (i >= rolls.length) { out.push({ marks: [], total: null }); continue; }
      if (!last) {
        if (rolls[i] === 10) {
          const ok = rolls[i + 1] != null && rolls[i + 2] != null;
          total += 10 + (rolls[i + 1] || 0) + (rolls[i + 2] || 0);
          out.push({ marks: ['X'], total: ok ? total : null, open: !ok }); i += 1;
        } else {
          const a = rolls[i], b = rolls[i + 1];
          if (b == null) { out.push({ marks: [mk(a)], total: null }); i += 1; continue; }
          if (a + b === 10) { const ok = rolls[i + 2] != null; total += 10 + (rolls[i + 2] || 0); out.push({ marks: [mk(a), '/'], total: ok ? total : null }); }
          else { total += a + b; out.push({ marks: [mk(a), mk(b)], total }); }
          i += 2;
        }
      } else {
        const r = rolls.slice(i, i + 3), m = []; let sum = 0;
        for (let k = 0; k < r.length; k++) {
          const v = r[k]; sum += v;
          const fresh = k === 0 || m[k - 1] === 'X' || m[k - 1] === '/';
          if (fresh) m.push(v === 10 ? 'X' : mk(v));
          else m.push(r[k - 1] + v === 10 ? '/' : mk(v));
        }
        const need = r.length >= 2 && (r[0] === 10 || r[0] + r[1] === 10) ? 3 : 2;
        const doneF = r.length >= need;
        if (doneF) total += sum;
        out.push({ marks: m, total: doneF ? total : null }); i = rolls.length;
      }
    }
    let shown = 0; for (const o of out) if (o.total != null) shown = o.total;
    return { frames: out, total: shown };
  }
  const mk = (v) => (v === 0 ? '–' : String(v));

  /* how many throws a player has in frame f given rolls so far; returns {frame, ball, over} */
  function position(rolls, frames) {
    let i = 0;
    for (let f = 0; f < frames; f++) {
      const last = f === frames - 1;
      if (!last) {
        if (i >= rolls.length) return { frame: f, ball: 0, over: false };
        if (rolls[i] === 10) { i += 1; continue; }
        if (i + 1 >= rolls.length) return { frame: f, ball: 1, over: false };
        i += 2;
      } else {
        const r = rolls.slice(i);
        const need = r.length >= 2 && (r[0] === 10 || r[0] + r[1] === 10) ? 3 : 2;
        if (r.length >= need) return { frame: f, ball: r.length, over: true };
        return { frame: f, ball: r.length, over: false };
      }
    }
    return { frame: frames - 1, ball: 0, over: true };
  }

  const api = { LANE_HALF, GUTTER_X, HEAD_Z, ROW_DZ, PIN_DX, PIT_Z, END_Z, KICK_X, BALL_R, PIN_R, LAYOUT, pinSpot, rng, newRack, newBall, step, moving, simulate, path, isSplit, score, position };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
