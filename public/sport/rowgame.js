/* Dayung Segar! — the kayak race inside the Sport Segar hub: game states, HUD, phones, calibration stage and online.
   game.js (the hub) calls window.RowGame.setup(ctx) once and hands over while the sport is Dayung.
   Rules: rowsim.js (RSim). Drawing: rowscene.js (RScene) on its own canvas #c2. */
(function () {
  const S = window.RSim, R = window.RScene;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const CSS = { 1: '#0a7cff', 2: '#ff5a1f', cpu: '#1fbf5a' };
  const LBL = { 1: 'P1', 2: 'P2', cpu: 'CPU' };

  window.RowGame = { setup(ctx) {
    const { $, esc, hub, store, dropSVG } = ctx;
    const online = (s) => ctx.online(s);
    let mode = 'off'; // 'off' | 'demo' | 'race' | 'cal'
    let race = null, demo = null, cal = null, built = '', views = [], hudK = 1, lastHud = 0;
    const rhud = $('rhud'), rfx = $('rfx'), c2 = $('c2');
    R.init(c2);
    addEventListener('resize', () => { R.resize(); if (race) layout(); });

    /* ---------- sounds (small, made on the fly like the bowling ones) ---------- */
    const A = ctx.audio;
    const snd = {
      stroke() { A.noise(0.16, 900, 0.07, 'band'); },
      hit() { A.noise(0.45, 300, 0.35, 'crash'); A.tone(160, 0.3, 0.1, 'sawtooth'); },
      bottle() { [660, 990].forEach((f, i) => A.tone(f, 0.14, 0.09, 'sine', i * 0.06)); },
      pink() { [660, 880, 1175, 1568].forEach((f, i) => A.tone(f, 0.18, 0.1, 'triangle', i * 0.06)); },
      fruit() { A.tone(1046 + Math.random() * 200, 0.08, 0.06, 'sine'); },
      beep() { A.tone(523, 0.18, 0.12, 'square'); },
      go() { A.tone(1046, 0.4, 0.14, 'square'); },
      fin() { [523, 659, 784, 1047].forEach((f, i) => A.tone(f, 0.25, 0.14, 'triangle', i * 0.09)); }
    };
    const play = (k) => { if (snd[k]) snd[k](); if (race && race.online && race.host) net.send({ e: 'fx', f: 'sfx', a: [k] }); };

    /* ---------- HUD: drawn on a 1920x1080 design canvas, scaled to the screen ---------- */
    function layout() {
      const W = innerWidth, H = innerHeight; hudK = Math.min(W / 1700, H / 950);
      rhud.style.transform = 'scale(' + hudK + ')'; rhud.style.width = W / hudK + 'px'; rhud.style.height = H / hudK + 'px';
      if (!race) return;
      const split = race.views.length === 2, sw = split ? clamp(Math.round(W * 0.05), 44, 96) : 0, hw = split ? (W - sw) / 2 : W;
      views = race.views.map((bi, i) => ({ bi, x: i === 0 ? 0 : hw + sw, y: 0, w: hw, h: H }));
      race.sw = sw;
      buildHud();
    }
    const padIc = (d) => `<svg width="30" height="30" viewBox="0 0 30 30"><g transform="rotate(${d < 0 ? -35 : 35} 15 15)"><rect x="13.5" y="2" width="3" height="26" rx="1.5" fill="currentColor"/><ellipse cx="15" cy="4" rx="5" ry="6" fill="currentColor"/></g></svg>`;
    const bottleIc = `<svg width="40" height="50" viewBox="0 0 40 50"><path d="M15 3h10v6l5 6v30a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V15l5-6z" fill="#fff" stroke="#12233a" stroke-width="3"/><rect x="10" y="24" width="20" height="10" fill="currentColor"/></svg>`;
    function buildHud() {
      const k = hudK, split = views.length === 2, n = race.boats.length;
      let h = '';
      views.forEach((v, i) => {
        const w = race.who[v.bi], L = v.x / k, Wd = v.w / k;
        h += `<div class="rh ${i === 1 ? 'r' : ''}" id="rh${i}" style="left:${L}px;width:${Wd}px">
          <div class="pos"><div class="c"><b id="rpos${i}">1</b><sub>/${n}</sub></div><div><span class="tag" style="background:${CSS[w.key]}">${esc(LBL[w.key] + ' · ' + w.name)}</span><span class="gap" id="rgap${i}"></span></div></div>
          <div class="rfxl" id="rfx${i}"></div><div class="tst" id="rts${i}"></div>
          <div class="bot">
            <div class="boost" id="rbo${i}"><div class="ic">${bottleIc}</div><div class="tx"><b id="rbt${i}">TENAGA SEGAR</b><div class="bar" id="rbb${i}">${'<i></i>'.repeat(5)}</div><small id="rbs${i}">Ambil buah untuk isi</small></div></div>
            <div class="rhy" style="--pc:${CSS[w.key]}"><div class="top"><span class="rlbl">RITME DAYUNG</span><span class="combo" id="rco${i}">🔥 x0</span></div>
              <div class="sides"><div class="side" id="rsl${i}">◀ ${padIc(-1)} KIRI</div><div class="side" id="rsr${i}">KANAN ${padIc(1)} ▶</div></div>
              <div class="beads" id="rbd${i}"></div></div>
            <div class="spd"><svg viewBox="0 0 134 134"><path d="${arc(1)}" fill="none" stroke="#e3ecf3" stroke-width="12" stroke-linecap="round"/><path id="rsa${i}" d="${arc(0.01)}" fill="none" stroke="${CSS[w.key]}" stroke-width="12" stroke-linecap="round"/></svg><div class="v"><b id="rsv${i}">0</b><small>km/j</small></div></div>
          </div></div>`;
      });
      if (split) h += `<div class="strip" style="left:${views[0].w / k}px;width:${race.sw / k}px"><svg id="rmap" width="${race.sw / k - 8}" height="${innerHeight / k}"></svg></div><div class="rtmr"><small>WAKTU</small><b id="rtm">0:00.00</b></div>`;
      else h += `<div class="prog"><span class="t">JARAK</span><span class="t2" id="rpd">0 / ${race.tr.L} m</span><div class="tr"><div class="fill" id="rpf"></div>${race.boats.map((b, j) => `<div class="mk" id="rmk${j}" style="background:${CSS[race.who[j].key]}">${LBL[race.who[j].key]}</div>`).join('')}<span class="fl">🏁</span></div></div><div class="rtmr r"><small>WAKTU</small><b id="rtm">0:00.00</b></div>`;
      h += `<div class="cdw hide" id="rcd"><div class="cdring"></div><div class="cd" id="rcdn">3</div></div><div class="rhint hide" id="rhint"></div>`;
      rhud.innerHTML = h; if (split) drawMap(true);
      rhud.querySelectorAll('[id]').forEach((el) => { hudEl[el.id] = el; }); hudCache = {};
    }
    let hudEl = {}, hudCache = {};
    const setT = (id, v) => { if (hudCache[id] === v) return; hudCache[id] = v; const el = hudEl[id]; if (el) el.textContent = v; };
    const setH = (id, v) => { if (hudCache[id] === v) return; hudCache[id] = v; const el = hudEl[id]; if (el) el.innerHTML = v; };
    const setA = (id, k, v) => { const key = id + k; if (hudCache[key] === v) return; hudCache[key] = v; const el = hudEl[id]; if (el) el.setAttribute(k, v); };
    const setC = (id, c, on) => { const key = id + '.' + c; if (hudCache[key] === on) return; hudCache[key] = on; const el = hudEl[id]; if (el) el.classList.toggle(c, on); };
    function arc(frac) { const a = Math.PI * 1.5 * clamp(frac, 0.001, 1), r = 56, c = 67, st = Math.PI * 0.75; const x1 = c + r * Math.cos(st), y1 = c + r * Math.sin(st), x2 = c + r * Math.cos(st + a), y2 = c + r * Math.sin(st + a); return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; }
    function mapPt(t, w, h) { return { x: w / 2 + Math.sin(t * 9) * w * 0.14 + Math.sin(t * 3.3) * w * 0.09, y: h - 70 - t * (h - 170) }; }
    function drawMap(full) {
      const el = hudEl.rmap; if (!el) return; const w = +el.getAttribute('width'), h = +el.getAttribute('height');
      if (full) {
        let d = ''; for (let i = 0; i <= 40; i++) { const p = mapPt(i / 40, w, h); d += (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1); }
        el.innerHTML = `<path d="${d}" fill="none" stroke="#12233a" stroke-width="${w * 0.3}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#4fd3ee" stroke-width="${w * 0.2}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 8"/>
          <text x="${w / 2}" y="${82}" text-anchor="middle" font-size="${w * 0.36}">🏁</text><text x="${w / 2}" y="${h - 24}" text-anchor="middle" font-family="Rubik" font-style="italic" font-weight="800" font-size="13" fill="#12233a">START</text>` +
          race.boats.map((b, j) => `<g id="rmd${j}"><circle r="${w * 0.17}" fill="${CSS[race.who[j].key]}" stroke="#12233a" stroke-width="4"/><text y="5" text-anchor="middle" font-family="Rubik" font-style="italic" font-weight="800" font-size="13" fill="#fff">${LBL[race.who[j].key]}</text></g>`).join('');
      }
      race.boats.forEach((b, j) => { const g = el.querySelector('#rmd' + j); if (g) { const p = mapPt(clamp(b.s / race.tr.L, 0, 1), w, h); g.setAttribute('transform', `translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`); } });
    }
    function updateHud() {
      const order = S.rank(race.boats);
      views.forEach((v, i) => {
        const b = race.boats[v.bi], rk = order.indexOf(v.bi) + 1; setT('rpos' + i, String(rk));
        const other = race.boats.find((q, j) => j !== v.bi); let gap = '';
        if (other && race.state !== 'intro') { const d = Math.round(b.s - other.s); if (b.fin) gap = 'FINISH ' + S.fmt(b.fin); else if (Math.abs(d) >= 1) gap = d > 0 ? 'Unggul ' + d + ' m' : '−' + -d + ' m'; else gap = 'Sejajar!'; }
        setT('rgap' + i, gap); setC('rgap' + i, 'hide', !gap);
        setT('rco' + i, '🔥 x' + b.combo);
        const next = b.last === 0 ? 0 : -b.last; setC('rsl' + i, 'on', next <= 0); setC('rsr' + i, 'on', next >= 0);
        setH('rbd' + i, b.beads.map((c) => `<i class="${c}"></i>`).join('') + '<i class="n"></i>');
        const kmh = Math.round(b.v * 3.6); setT('rsv' + i, String(kmh)); setA('rsa' + i, 'd', arc(b.v / 16)); setA('rsa' + i, 'stroke', b.boostT > 0 ? '#ff5a8a' : CSS[race.who[v.bi].key]);
        const full = b.boostT > 0 && b.boostK === 'segar';
        setC('rbo' + i, 'full', full); setT('rbt' + i, full ? 'TENAGA SEGAR!' : 'TENAGA SEGAR'); setT('rbs' + i, full ? 'Boost jalan!' : 'Ambil 5 buah = boost');
        setH('rbb' + i, Array.from({ length: 5 }, (_, q) => `<i class="${q < b.energy || full ? 'f' : ''}"></i>`).join(''));
        setC('rh' + i, 'boosting', b.boostT > 0); setC('rh' + i, 'hurt', b.stunT > 0);
      });
      setT('rtm', S.fmt(race.t));
      if (views.length === 2) drawMap(false);
      else { const me = race.boats[views[0].bi]; setT('rpd', Math.min(race.tr.L, Math.round(me.s)) + ' / ' + race.tr.L + ' m'); const el = hudEl.rpf; if (el) el.style.width = clamp(me.s / race.tr.L, 0, 1) * 100 + '%'; race.boats.forEach((b, j) => { const m = hudEl['rmk' + j]; if (m) m.style.left = clamp(b.s / race.tr.L, 0, 1) * 100 + '%'; }); }
    }
    function viewOf(bi) { return views.findIndex((v) => v.bi === bi); }
    function toast(bi, t, s, red) {
      const i = viewOf(bi); if (race && race.online && race.host && bi === 1) net.send({ e: 'fx', f: 'toast', a: [bi, t, s, red ? 1 : 0] });
      if (i < 0) return; const box = hudEl['rts' + i]; if (!box) return;
      const d = document.createElement('div'); d.className = 'rtoast' + (red ? ' red' : ''); d.innerHTML = esc(t) + (s ? `<small>${esc(s)}</small>` : ''); box.innerHTML = ''; box.appendChild(d); setTimeout(() => d.remove(), 1800);
    }
    function call(bi, t, s) {
      if (race && race.online && race.host) net.send({ e: 'fx', f: 'call', a: [bi, t, s] });
      const i = bi == null ? -1 : viewOf(bi); if (bi != null && i < 0) return;
      const d = document.createElement('div'); d.className = 'rcall'; d.innerHTML = esc(t) + (s ? `<small>${esc(s)}</small>` : '');
      (i < 0 ? rhud : hudEl['rfx' + i]).appendChild(d); setTimeout(() => d.remove(), 1500);
    }

    /* ---------- demo behind the menu ---------- */
    function ensureBuilt(th) { const tr = S.makeTrack(th); if (built !== th) { R.build(th, tr); built = th; } else R.resetItems(); return R.track; }
    function startDemo() {
      const th = hub.th.dayung || 'kebun'; const tr = ensureBuilt(th);
      R.hidePodium(); R.setBoats([{ key: 1, label: 'P1' }, { key: 2, label: 'P2' }]); R.setLights(4);
      const bs = [S.newBoat(-1), S.newBoat(1)]; bs[0].s = 30; bs[1].s = 26;
      demo = { tr, boats: bs, ai: [S.newCpu(3, 0.95), S.newCpu(8, 0.9)], t: 0, cam: 0 };
      mode = 'demo'; c2.classList.remove('hide'); rhud.classList.add('hide');
    }
    function demoUpdate(dt) {
      const d = demo; d.t += dt;
      d.boats.forEach((b, i) => { const st = S.cpuTick(d.ai[i], b, d.tr, d.t, d.boats[1 - i]); if (st) S.stroke(b, st.side, st.p, d.t); const ev = S.step(b, d.tr, dt, d.t); for (const e of ev) if (e.k !== 'hit' && e.k !== 'fin' && e.k !== 'segar') R.take(i, e.id); });
      if (d.boats.every((b) => b.s > d.tr.L - 40)) { startDemo(); return; }
      d.boats.forEach((b, i) => R.place(i, b, dt));
      const W = innerWidth, H = innerHeight, b = d.boats[0], o = d.boats[1];
      // cinematic camera: side-behind, slowly swinging between the two kayaks
      const s = (b.s + o.s) / 2, f = R.fwd(s), c = R.at(s, 0), sw = Math.sin(d.t * 0.12) * 9;
      const p = new THREE.Vector3(c.x - f.x * 16 + -f.z * sw, 7.5, c.z - f.z * 16 + f.x * sw), l = R.at(s + 14, 0); l.y = 1;
      R.render([{ free: [p, l], x: 0, y: 0, w: W, h: H, own: -1, shift: W > 820 ? 0.2 : 0, fov: 55, st: { s, lane: 0 } }]);
    }

    /* ---------- race ---------- */
    function who(key, name, slot, extra) { return Object.assign({ key, name, slot, cpu: false, net: false }, extra || {}); }
    /* n: 1 = vs computer, 2 = two players on this screen. onl: 'host' | 'guest' for online */
    function start(n, onl) {
      const th = onl === 'guest' ? race0.th : hub.th.dayung || 'kebun'; store.set('rowTheme', th);
      const tr = ensureBuilt(th);
      let W;
      if (onl === 'host') W = [who(1, myName() || 'Pemain Biru', 1), who(2, net.opp || 'Pemain Oranye', 0, { net: true })];
      else if (onl === 'guest') W = [who(1, race0.names[0] || 'Pemain Biru', 0, { net: true }), who(2, race0.names[1] || myName() || 'Pemain Oranye', 1)];
      else { W = [who(1, online(1) ? ctx.players[1].name : 'Pemain Biru', 1)]; W.push(n === 2 ? who(2, online(2) ? ctx.players[2].name : 'Pemain Oranye', 2) : who('cpu', 'Komputer', 0, { cpu: true })); }
      const boats = [S.newBoat(-1), S.newBoat(1)];
      race = { th, tr, boats, who: W, t: 0, state: 'intro', it: 2.2, cd: 3.2, online: !!onl, host: onl === 'host', guest: onl === 'guest', ai: W.map((w, i) => w.cpu ? S.newCpu(Date.now() % 9999 + i, 0.95) : null),
        views: onl === 'guest' ? [1] : onl === 'host' || n === 1 ? [0] : [0, 1], snapT: 0, lastBeep: 4, endT: 0, takes: [] };
      R.hidePodium(); R.clearFx(); R.setBoats(W.map((w) => ({ key: w.key, label: LBL[w.key] }))); R.setLights(0);
      mode = 'race'; ctx.setMode('row'); c2.classList.remove('hide'); rhud.classList.remove('hide'); rfx.innerHTML = '';
      layout(); intro(); ctx.pushViews(); if (race.host) net.send({ e: 'g', g: gState() });
    }
    let race0 = null;
    function intro() {
      const [a, b] = race.who; race.state = 'intro'; race.it = 2.2;
      $('ov').innerHTML = `<div class="vs"><div class="side"><div>${dropSVG(a.key, 'yay')}</div><b>${esc(a.name)}</b></div><div class="x">VS</div><div class="side ${b.key === 2 ? 'p2' : 'cpu'}"><div>${dropSVG(b.key, 'happy')}</div><b>${esc(b.name)}</b></div></div>`;
      $('ov').classList.remove('rowov'); $('ov').classList.remove('hide'); ctx.sfx0.spare();
    }
    function myBoats() { return race ? race.who.map((w, i) => i).filter((i) => !race.who[i].cpu && !race.who[i].net) : []; }
    function doStroke(bi, side, p) {
      if (!race || race.state !== 'race') return;
      const w = race.who[bi]; if (!w || w.cpu) return;
      if (race.guest) { if (bi !== 1) return; net.send({ t: 'st', d: side, p }); const b = race.boats[1]; b.padS = side; b.padT = 0; play('stroke'); return; }
      const r = S.stroke(race.boats[bi], side, p, race.t); if (r) play('stroke');
    }
    function events(bi, ev) {
      const b = race.boats[bi];
      for (const e of ev) {
        if (e.k === 'hit') { toast(bi, 'TABRAK BATU!', 'Ritme putus · dayung lagi', true); play('hit'); }
        if (e.k === 'bottle') { R.take(bi, e.id); if (race.host) race.takes.push([bi, e.id]); toast(bi, 'Botol Segar!', 'Boost kecil'); play('bottle'); }
        if (e.k === 'pink') { R.take(bi, e.id); if (race.host) race.takes.push([bi, e.id]); call(bi, 'BOOST RASA!', 'Botol Rasa · ngebut 3 detik'); play('pink'); }
        if (e.k === 'fruit') { R.take(bi, e.id); if (race.host) race.takes.push([bi, e.id]); play('fruit'); }
        if (e.k === 'segar') { call(bi, 'TENAGA SEGAR!', '5 buah · boost'); play('pink'); }
        if (e.k === 'fin') { const rk = S.rank(race.boats).indexOf(bi) + 1; call(bi, 'FINISH!', (rk === 1 ? 'JUARA 1 · ' : 'Posisi ' + rk + ' · ') + S.fmt(b.fin)); play('fin'); ctx.pushViews(); }
      }
    }
    function raceUpdate(dt) {
      if (race.state === 'intro') { race.it -= dt; if (race.it <= 0) { $('ov').classList.add('hide'); race.state = 'cd'; race.cd = 3.2; hudEl.rcd && hudEl.rcd.classList.remove('hide'); hint(); ctx.pushViews(); } }
      else if (race.state === 'cd') {
        race.cd -= dt; const n = Math.ceil(race.cd - 0.2);
        if (n !== race.lastBeep && n >= 1 && n <= 3) { race.lastBeep = n; setT('rcdn', String(n)); R.setLights(4 - n); play('beep'); }
        if (race.cd <= 0.2 && race.lastBeep !== 0) { race.lastBeep = 0; setT('rcdn', 'GO!'); R.setLights(4); play('go'); }
        if (race.cd <= 0) { race.state = 'race'; race.t = 0; hudEl.rcd && hudEl.rcd.classList.add('hide'); setTimeout(() => hudEl.rhint && hudEl.rhint.classList.add('hide'), 2500); ctx.pushViews(); if (race.host) net.send({ e: 'g', g: gState() }); }
      } else if (race.state === 'race' || race.state === 'fin') {
        race.t += dt;
        race.boats.forEach((b, i) => {
          const w = race.who[i];
          if (w.cpu) { const st = S.cpuTick(race.ai[i], b, race.tr, race.t, race.boats[1 - i]); if (st) S.stroke(b, st.side, st.p, race.t); }
          events(i, S.step(b, race.tr, dt, race.t));
        });
        const humans = race.boats.filter((b, i) => !race.who[i].cpu);
        if (race.state === 'race' && (race.boats.every((b) => b.fin) || (humans.every((b) => b.fin) && race.t > 3) || race.t >= S.RACE_MAX || (race.boats.some((b) => b.fin) && race.t - Math.min(...race.boats.filter((b) => b.fin).map((b) => b.fin)) > 14))) {
          race.state = 'fin'; race.endT = 2.4; if (race.t >= S.RACE_MAX) call(null, 'WAKTU HABIS!', '');
        }
        if (race.state === 'fin') { race.endT -= dt; if (race.endT <= 0) finish(); }
      }
      if (race.host) { race.snapT += dt; if (race.snapT > 1 / 15) { race.snapT = 0; net.send(snap()); } }
    }
    function hint() {
      const el = hudEl.rhint; if (!el) return; const ph = myBoats().some((i) => race.who[i].slot && online(race.who[i].slot));
      el.textContent = ph ? 'Dayung KIRI–KANAN bergantian. Dua kali di sisi yang sama = kayak bergeser.' : views.length === 2 ? 'P1: A / D · P2: ← / → · atau ketuk sisi kiri/kanan layarmu' : 'Ketuk kiri/kanan layar, atau ← / →, bergantian. Dua kali di sisi sama = bergeser.';
      el.classList.remove('hide');
    }
    function finish() {
      race.state = 'over'; const order = S.rank(race.boats), a = order[0], b = order[1], ba = race.boats[a], bb = race.boats[b];
      const draw = !ba.fin && !bb.fin && Math.abs(ba.s - bb.s) < 0.5;
      R.showPodium([{ key: race.who[a].key, label: LBL[race.who[a].key] }, { key: race.who[b].key, label: LBL[race.who[b].key] }], !draw);
      rhud.classList.add('hide');
      const row = (i, w) => { const B = race.boats[i], W = race.who[i]; return `<div class="row ${w ? 'w' : ''}"><span class="rk">${order.indexOf(i) + 1}</span><span class="nm"><b style="color:${CSS[W.key]}">${esc(LBL[W.key] + ' · ' + W.name)}</b><span>Ritme terbaik x${B.best} · ${B.boosts} boost · ${B.hits} tabrakan</span></span><span class="tm">${B.fin ? S.fmt(B.fin) : Math.round(B.s) + ' m'}</span></div>`; };
      const me = race.boats[race.views[0]], acc = me.strokes ? Math.round(me.good / Math.max(1, me.strokes) * 100) : 0;
      $('ov').innerHTML = `<div class="rres"><h2>HASIL BALAPAN</h2>${row(a, !draw)}${row(b, false)}
        <div class="st"><div><b>${acc}%</b>Ritme pas ${LBL[race.who[race.views[0]].key]}</div><div><b>${me.fruits}</b>Buah ${LBL[race.who[race.views[0]].key]}</div><div><b>${Math.round(Math.max(...race.boats.map((q) => q.top)) * 3.6)}</b>km/j tertinggi</div></div>
        <div class="btns"><button class="rbtn y" type="button" id="rAgain">MAIN LAGI</button><button class="rbtn" type="button" id="rHub">GANTI OLAHRAGA</button></div></div>`;
      $('ov').classList.remove('hide'); $('ov').classList.add('rowov');
      $('rAgain').onclick = again; $('rHub').onclick = () => ctx.showHub();
      ctx.sfx0.strike(); ctx.pushViews(); if (race.host) { net.send(snap()); net.send({ e: 'g', g: gState() }); }
      emoUI();
    }
    function again() {
      if (!race) return;
      if (race.guest) { net.send({ t: 'again' }); const b = $('rAgain'); if (b) b.textContent = 'Menunggu lawan…'; return; }
      $('ov').classList.add('hide'); $('ov').classList.remove('rowov');
      start(race.who[1].cpu ? 1 : 2, race.online ? 'host' : null);
    }
    function stop() {
      if (race && race.online) net.close(); race = null; cal = null; demo = null; mode = 'off';
      c2.classList.add('hide'); rhud.classList.add('hide'); rhud.innerHTML = ''; rfx.innerHTML = ''; $('ov').classList.remove('rowov'); calBox(false); R.hidePodium(); R.clearFx();
    }

    /* ---------- phones ---------- */
    function viewFor(s) {
      if (mode === 'cal') return cal && cal.slot === s ? { t: 'v', v: 'rowcal' } : { t: 'v', v: 'wait', calib: cal && cal.slot };
      if (!race) return { t: 'v', v: 'hub' };
      const bi = race.who.findIndex((w) => w.slot === s && !w.net), sc = race.who.map((w, i) => ({ name: w.name, total: race.boats[i].fin ? S.fmt(race.boats[i].fin) : race.state === 'over' ? Math.round(race.boats[i].s) + ' m' : '–' }));
      if (race.state === 'over') return { t: 'v', v: 'over', sc, host: s === 1 && !race.guest };
      if (bi < 0) return { t: 'v', v: 'wait', txt: race.state === 'race' ? 'Balapan sedang berlangsung…' : 'Balapan segera dimulai…', sc };
      return { t: 'v', v: 'row', st: race.state === 'race' || race.state === 'fin' ? 'go' : 'cd', name: race.who[bi].name, fin: race.boats[bi].fin ? 1 : 0 };
    }
    function onPhone(slot, d) {
      if (d.k === 'hello') { ctx.toPhone(slot, viewFor(slot)); return; }
      if (d.k === 'emo') { emote(slot === 2 ? 2 : 1, d.e | 0, ctx.players[slot] ? ctx.players[slot].name : 'P' + slot); if (race && race.online) net.send({ e: 'fx', f: 'emo', a: [race.guest ? 2 : 1, d.e | 0, ctx.players[slot] ? ctx.players[slot].name : 'P' + slot] }); return; }
      if (d.k === 'cal') { if (mode === 'cal' && cal && cal.slot === slot) { if (d.d === 'end') ctx.showHub(); else calMsg(d); } return; }
      if (!race) return;
      if (d.k === 'again' && race.state === 'over' && slot === 1) { again(); return; }
      if (d.k === 'hub' && slot === 1) { ctx.showHub(); return; }
      if (d.k === 'st') { const bi = race.who.findIndex((w) => w.slot === slot && !w.net); if (bi >= 0) doStroke(bi, d.d === 'l' ? -1 : 1, clamp(+d.p || 1, 0.3, 1.3)); }
    }
    function emote(who, e, name) {
      const icons = ['❤️', '😆', '🔥', '🍊'], el = document.createElement('div'); el.className = 'emo' + (who === 2 ? ' p2' : '');
      el.style.right = 130 + Math.random() * 60 + 'px'; el.innerHTML = icons[e % 4] + `<small>${esc(name)}</small>`; rfx.appendChild(el); setTimeout(() => el.remove(), 2700);
    }
    function emoUI() { $('emoWrap').classList.toggle('hide', !(race && (race.online || race.state === 'over'))); }
    function sendEmo(e) { if (!race) return; const me = race.who[race.views[0]]; emote(me.key === 2 ? 2 : 1, e, me.name); if (race.online) net.send({ e: 'fx', f: 'emo', a: [me.key === 2 ? 2 : 1, e, me.name] }); }

    /* ---------- keyboard and touch on the big screen ---------- */
    function key(e, down) {
      if (mode !== 'race' || !race || !down || e.repeat) return false;
      if (race.state === 'over') { if (e.code === 'Enter' || e.code === 'Space') { again(); return true; } return false; }
      const mine = myBoats(), split = views.length === 2;
      const p1 = mine.includes(0) ? 0 : mine[0], p2 = split ? 1 : p1;
      if (e.code === 'KeyA') doStroke(p1, -1, 1); else if (e.code === 'KeyD') doStroke(p1, 1, 1);
      else if (e.code === 'ArrowLeft') doStroke(p2, -1, 1); else if (e.code === 'ArrowRight') doStroke(p2, 1, 1);
      else return false;
      return true;
    }
    c2.addEventListener('pointerdown', (e) => {
      if (mode !== 'race' || !race || race.state !== 'race') return;
      const v = views.find((q) => e.clientX >= q.x && e.clientX < q.x + q.w); if (!v || !myBoats().includes(v.bi)) return;
      doStroke(v.bi, e.clientX < v.x + v.w / 2 ? -1 : 1, 1);
    });

    /* ---------- sensor calibration stage (big screen shows each stroke as the phone read it) ---------- */
    const CAL = [['Pegang DATAR', '📱'], ['Dayung KIRI', '◀'], ['Dayung KANAN', '▶'], ['Dayung PELAN', '🐢'], ['Dayung CEPAT', '⚡']];
    function calBox(on, h) {
      let el = $('rcalBox');
      if (!el) { el = document.createElement('div'); el.id = 'rcalBox'; document.body.appendChild(el); }
      el.style.display = on ? '' : 'none'; if (h != null) el.innerHTML = h;
    }
    function calStart(slot) {
      const th = hub.th.dayung || 'kebun'; ensureBuilt(th); R.hidePodium(); R.clearFx();
      const key = slot === 2 ? 2 : 1; R.setBoats([{ key, label: LBL[key] }]); R.setLights(4);
      const tr = Object.assign({}, R.track, { rocks: [], items: [] }), b = S.newBoat(key === 2 ? 1 : -1); b.s = 20;
      cal = { slot, key, tr, b, t: 0, step: 0, last: null };
      mode = 'cal'; ctx.setMode('rowcal'); c2.classList.remove('hide'); rhud.classList.add('hide');
      calMsg({ d: 'step', x: 0 }); ctx.sfx0.pop(); ctx.pushViews();
    }
    function calMsg(d) {
      if (d.d === 'step') { cal.step = clamp(Math.round((+d.x || 0) * 4), 0, 4); cal.last = null; }
      if (d.d === 'st') { const side = +d.a < 0 ? -1 : 1, p = clamp(+d.p || 1, 0.3, 1.3); S.stroke(cal.b, side, p, cal.t); cal.last = { side, p }; play('stroke'); }
      const st = CAL[cal.step], L = cal.last;
      calBox(true, `<div class="k">KALIBRASI SENSOR DAYUNG · P${cal.slot} · ${cal.step + 1}/5</div><div class="t">${st[1]} ${st[0]}</div>${L ? `<div class="chip ${L.side < 0 ? 'l' : 'r'}">${L.side < 0 ? '◀ KIRI' : 'KANAN ▶'}<i style="width:${Math.round(clamp((L.p - 0.3) / 1, 0, 1) * 100)}%"></i></div>` : '<div class="chip w">…</div>'}`);
    }
    function calUpdate(dt) {
      cal.t += dt; S.step(cal.b, cal.tr, dt, cal.t); if (cal.b.s > cal.tr.L - 30) cal.b.s = 20;
      R.place(0, cal.b, dt);
      R.render([{ st: cal.b, x: 0, y: 0, w: innerWidth, h: innerHeight, own: 0, dt, o: { back: 9, up: 4.2, ahead: 16 } }]);
    }

    /* ---------- online (host runs the race, the guest draws it and sends strokes) ---------- */
    const myName = () => (online(1) ? ctx.players[1].name : '');
    const net = { opp: '', gotHi: false, role: -1 };
    const N = window.SOnline('sportsegar-row-v1-', {
      msg(h, w) { ctx.onlState(w ? 'wait' : 'pick'); ctx.onlMsg(h); },
      fail(h) { net.role = -1; ctx.onlState('pick'); ctx.onlMsg('<span class="bad">' + h + '</span>'); },
      open(isHost) { net.role = isHost ? 0 : 1; N.send({ t: 'hi', name: myName() }); if (isHost) hostTry(); },
      data(m) { if (net.role === 0) onHost(m); else if (net.role === 1) onGuest(m); else if (m.t === 'hi') { net.opp = String(m.name || '').slice(0, 14); net.gotHi = true; } },
      lost() {
        net.role = -1;
        if (race && race.online) { call(null, 'LAWAN TERPUTUS', 'Kembali ke menu…'); setTimeout(() => { if (race && race.online) ctx.showHub(); }, 2500); }
        else { ctx.onlState('pick'); ctx.onlMsg('<span class="bad">Koneksi dengan lawan terputus.</span>'); }
      }
    });
    net.send = (m) => N.send(m); net.close = () => { N.close(); net.role = -1; };
    function goOnline(kind, code) { net.opp = ''; net.gotHi = false; store.set('rowTheme', hub.th.dayung); if (kind === 'match') N.match(); else if (kind === 'host') N.host(); else N.join(code); }
    function hostTry() { if (net.role === 0 && N.live && net.gotHi && !(race && race.online)) start(2, 'host'); }
    const r2 = (v) => Math.round(v * 100) / 100;
    function gState() { return { th: race.th, state: race.state, names: race.who.map((w) => w.name) }; }
    function snap() { return { e: 's', t: r2(race.t), cd: r2(race.cd), it: r2(race.it), b: race.boats.map((b) => [r2(b.s), r2(b.x), r2(b.v), r2(b.vo), b.combo, b.energy, r2(b.boostT), r2(b.stunT), b.padS, r2(b.padT), r2(b.fin), b.hits, b.fruits, b.boosts, b.best, r2(b.top), b.beads.join(''), b.last, b.boostK, b.strokes, b.good]), tk: race.takes.splice(0) }; }
    function onHost(m) {
      if (m.t === 'hi') { net.opp = String(m.name || '').slice(0, 14); net.gotHi = true; hostTry(); return; }
      if (m.e === 'fx' && m.f === 'emo') { emote(2, +m.a[1] || 0, String(m.a[2] || 'Lawan').slice(0, 14)); return; }
      if (!race || !race.online) return;
      if (m.t === 'again') { if (race.state === 'over') { $('ov').classList.add('hide'); start(2, 'host'); } return; }
      if (m.t === 'st') doStroke(1, +m.d < 0 ? -1 : 1, clamp(+m.p || 1, 0.3, 1.3));
    }
    function onGuest(m) {
      if (m.e === 'g') {
        const g = m.g;
        if (!race || !race.guest || (g.state === 'intro' && race.state === 'over')) { race0 = g; if (race) $('ov').classList.add('hide'); start(2, 'guest'); }
        race.who[0].name = g.names[0]; if (g.state === 'over' && race.state !== 'over') finish();
        return;
      }
      if (!race || !race.guest) return;
      if (m.e === 's') { race.snap = m; (m.tk || []).forEach(([bi, id]) => R.take(bi, id)); return; }
      if (m.e === 'fx') { const a = m.a || []; if (m.f === 'sfx') { if (snd[a[0]] && a[0] !== 'stroke') snd[a[0]](); } else if (m.f === 'toast') toast(+a[0], a[1], a[2], a[3]); else if (m.f === 'call') call(a[0] == null ? null : +a[0], a[1], a[2]); else if (m.f === 'emo') emote(+a[0] === 2 ? 2 : 1, +a[1] || 0, String(a[2] || 'Lawan').slice(0, 14)); }
    }
    function guestUpdate(dt) {
      const sn = race.snap; if (!sn) return;
      if (race.state === 'intro' && sn.it <= 0) { $('ov').classList.add('hide'); race.state = 'cd'; hudEl.rcd && hudEl.rcd.classList.remove('hide'); hint(); ctx.pushViews(); }
      if (race.state === 'cd') { const n = Math.ceil(sn.cd - 0.2); if (n !== race.lastBeep && n >= 1 && n <= 3) { race.lastBeep = n; setT('rcdn', String(n)); R.setLights(4 - n); snd.beep(); } if (sn.cd <= 0.2 && race.lastBeep !== 0) { race.lastBeep = 0; setT('rcdn', 'GO!'); R.setLights(4); snd.go(); } if (sn.cd <= 0) { race.state = 'race'; hudEl.rcd && hudEl.rcd.classList.add('hide'); setTimeout(() => hudEl.rhint && hudEl.rhint.classList.add('hide'), 2500); ctx.pushViews(); } }
      if (race.state === 'race' || race.state === 'fin') race.t = sn.t + (race.snapAge || 0);
      race.snapAge = sn === race.lastSnap ? (race.snapAge || 0) + dt : 0; race.lastSnap = sn;
      sn.b.forEach((a, i) => {
        const b = race.boats[i], wasFin = b.fin;
        const s = a[0] + a[2] * Math.min(0.25, race.snapAge);
        b.s += (s - b.s) * Math.min(1, dt * 12); if (Math.abs(s - b.s) > 8) b.s = s;
        b.x += (a[1] - b.x) * Math.min(1, dt * 12); b.v = a[2]; b.vo = a[3]; b.combo = a[4]; b.energy = a[5]; b.boostT = a[6]; b.stunT = a[7];
        if (!(i === 1 && b.padT < 0.3)) { b.padS = a[8]; b.padT = a[9] + race.snapAge; }
        b.fin = a[10]; b.hits = a[11]; b.fruits = a[12]; b.boosts = a[13]; b.best = a[14]; b.top = a[15]; b.beads = String(a[16] || '').split('').filter(Boolean); b.last = a[17]; b.boostK = a[18]; b.strokes = a[19]; b.good = a[20];
        b.padT += 0; if (!wasFin && b.fin) ctx.pushViews();
      });
      race.boats.forEach((b) => { b.padT += dt; });
    }

    /* ---------- per frame ---------- */
    function frame(dt) {
      if (mode === 'demo' && demo) { demoUpdate(dt); R.tick(); return; }
      if (mode === 'cal' && cal) { calUpdate(dt); R.tick(); return; }
      if (mode !== 'race' || !race) return;
      R.tick();
      if (race.guest) guestUpdate(dt); else raceUpdate(dt);
      if (!race) return;
      if (race.state === 'over') { R.render([{ podium: true, x: 0, y: 0, w: innerWidth, h: innerHeight, own: -1, fov: 42 }]); return; }
      race.boats.forEach((b, i) => R.place(i, b, dt));
      R.render(views.map((v) => ({ st: race.boats[v.bi], x: v.x, y: v.y, w: v.w, h: v.h, own: v.bi, dt, snap: race.state === 'intro' })));
      const now = performance.now(); if (now - lastHud > 66) { lastHud = now; updateHud(); }
    }

    window.__row = { get race() { return race; }, get mode() { return mode; }, start, doStroke, finish, get cal() { return cal; } };
    return { start, stop, startDemo, frame, viewFor, onPhone, key, calStart, goOnline, netClose: () => net.close(), sendEmo, emoUI, get mode() { return mode; }, get race() { return race; } };
  } };
})();
