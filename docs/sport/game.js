/* Sport Segar! — home (pick sport + arena) and the bowling game Strike Segar.
   Tennis is the untouched Smash Segar game: picking it saves the chosen court in
   localStorage 'ssTheme' (the key Smash Segar already reads) and opens its page. */
(function () {
  const $ = (id) => document.getElementById(id);
  const S = window.BSim, B = window.BScene;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const P2P = !!window.SS_P2P;
  const TENNIS_URL = P2P ? 'tenis.html' : '/host.html';
  const FRAMES = 5, THROW_T = 15;
  const COL = { 1: '#0a7cff', 2: '#ff5a1f', cpu: '#1fbf5a' };

  /* ---------- data for the menu ---------- */
  const SPORTS = [
    { k: 'tenis', name: 'TENIS', game: 'Smash Segar', img: 'img/tenis-game.jpg', tag: 'SMASH SEGAR!', col: '#0a7cff', info: 'Tenis · 1–2 pemain · 2 game', step: 'Lapangan',
      themes: [{ k: 'stadium', name: 'Stadion', img: 'img/tenis-th-stadium.jpg', bg: 'img/tenis-bg-stadium.jpg' }, { k: 'beach', name: 'Pantai', img: 'img/tenis-th-beach.jpg', bg: 'img/tenis-bg-beach.jpg' }, { k: 'city', name: 'Tengah Kota', img: 'img/tenis-th-city.jpg', bg: 'img/tenis-bg-city.jpg' }] },
    { k: 'bowling', name: 'BOWLING', game: 'Strike Segar', img: 'img/bowl-card.jpg', tag: 'STRIKE SEGAR!', col: '#ff5a1f', info: 'Bowling · 1–2 pemain · 5 frame', step: 'Lorong', isNew: 1,
      themes: [{ k: 'arena', name: 'Arena Segar', img: 'img/bowl-th-arena.jpg' }, { k: 'beach', name: 'Pantai', img: 'img/bowl-th-beach.jpg' }, { k: 'city', name: 'Atap Kota', img: 'img/bowl-th-city.jpg' }] },
    { k: 'dayung', name: 'DAYUNG', game: 'Dayung Segar', img: 'img/row-card.jpg', tag: 'DAYUNG SEGAR!', col: '#19b6c9', info: 'Balap kayak · 1–2 pemain · 1 menit', step: 'Lintasan', isNew: 1,
      themes: [{ k: 'kebun', name: 'Kebun Buah', img: 'img/row-th-kebun.jpg', lvl: 'Mudah' }, { k: 'pantai', name: 'Pantai Tropis', img: 'img/row-th-pantai.jpg', lvl: 'Sedang' }, { k: 'kota', name: 'Kanal Kota', img: 'img/row-th-kota.jpg', lvl: 'Sulit' }] }
  ];
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const hub = { step: 1, sel: Math.max(0, SPORTS.findIndex((x) => x.k === store.get('sportSel', 'bowling') && !x.soon)), th: { tenis: store.get('ssTheme', 'stadium'), bowling: store.get('bowlTheme', 'arena'), dayung: store.get('rowTheme', 'kebun') } };
  if (!['kebun', 'pantai', 'kota'].includes(hub.th.dayung)) hub.th.dayung = 'kebun';
  let mode = 'hub'; // 'hub' | 'game' | 'cal' (bowling) | 'row' | 'rowcal' (Dayung Segar)

  /* ---------- mascot svg (water drop) ---------- */
  const DROPCOL = { 1: ['#8fd3ff', '#0a7cff'], 2: ['#ffc19e', '#ff5a1f'], cpu: ['#b6ffc0', '#1fbf5a'] };
  let dropN = 0;
  function dropSVG(key, face, cls) {
    const [a, b] = DROPCOL[key] || DROPCOL[1], id = 'dg' + (++dropN);
    const f = face === 'sad' ? '<ellipse cx="24" cy="55" rx="3" ry="3.5" fill="#12233a"/><ellipse cx="37" cy="55" rx="3" ry="3.5" fill="#12233a"/><path d="M25 67q5-4 10 0" stroke="#12233a" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
      : face === 'yay' ? '<path d="M20 53l5-3M20 53l5 3M41 53l-5-3M41 53l-5 3" stroke="#12233a" stroke-width="2.8" stroke-linecap="round"/><path d="M23 61h15q0 11-7.5 11T23 61z" fill="#12233a"/>'
        : '<ellipse cx="24" cy="54" rx="3" ry="4.5" fill="#12233a"/><ellipse cx="37" cy="54" rx="3" ry="4.5" fill="#12233a"/><path d="M25 64q5 4 10 0" stroke="#12233a" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
    return `<svg class="${cls || ''}" viewBox="0 0 60 80"><defs><radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><path d="M30 3C30 3 6 36 6 52a24 24 0 0 0 48 0C54 36 30 3 30 3z" fill="url(#${id})" stroke="#12233a" stroke-width="3"/><ellipse cx="20" cy="45" rx="5" ry="8" fill="#fff" opacity=".55"/>${f}</svg>`;
  }

  /* ---------- 3D ---------- */
  B.init($('c'));
  addEventListener('resize', () => B.resize());

  /* ---------- audio ---------- */
  let actx = null, musicOn = store.get('sportMusic', '1') === '1';
  /* music: one track per screen (hub = home, every bowling lane and dayung track has its own file), crossfaded.
     A missing file falls back along MUS_FB, like tennis does. */
  const MUS_FB = { 'bowl-arena': 'home', 'bowl-beach': 'beach', 'bowl-city': 'home', 'row-kebun': 'home', 'row-pantai': 'beach', 'row-kota': 'home', beach: 'home' };
  const MUS_ALL = ['home', 'bowl-arena', 'bowl-beach', 'bowl-city', 'row-kebun', 'row-pantai', 'row-kota', 'beach'], MUS_VOL = 0.45;
  const tracks = {}; let musKey = null, musUnlocked = false;
  const musFail = {};
  function musTrack(k) { if (tracks[k] !== undefined) return tracks[k]; const a = new Audio('audio/' + k + '.mp3'); a.loop = true; a.preload = 'auto'; a.volume = 0; a._v = 0;
    // a missing file (or unsupported) falls back for good; a network hiccup is retried a few times
    a.addEventListener('error', () => { const net = a.error && a.error.code === 2 && (musFail[k] = (musFail[k] || 0) + 1) <= 3; a.removeAttribute('src'); tracks[k] = net ? undefined : null; if (musKey === k) musKey = null; }); tracks[k] = a; return a; }
  function musPick(k) { let n = 0; while (k && musTrack(k) === null && n++ < 4) k = MUS_FB[k]; return k && tracks[k] ? k : null; }
  function musWant() {
    if (mode === 'game' || mode === 'cal') return 'bowl-' + (B.theme || hub.th.bowling);
    if (mode === 'row' || mode === 'rowcal') return 'row-' + ((RG.race && RG.race.th) || hub.th.dayung);
    return 'home';
  }
  function musPlay(a) { a._try = performance.now(); try { const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {} }
  function musicTick(dt) {
    const want = musicOn ? musPick(musWant()) : null;
    if (want !== musKey) musKey = want;
    if (want) { const a = tracks[want]; if (a.paused && performance.now() - (a._try || 0) > 1000) musPlay(a); }
    for (const k in tracks) { const a = tracks[k]; if (!a) continue; const tgt = k === musKey ? MUS_VOL : 0; a._v += (tgt - a._v) * Math.min(1, dt * 2.5); if (Math.abs(a._v - tgt) < 0.005) a._v = tgt; a.volume = Math.max(0, Math.min(1, a._v)); if (tgt === 0 && a._v === 0 && !a.paused) a.pause(); }
  }
  /* iOS/Safari only lets audio start inside a tap: on the first tap, unlock every track (play + pause at volume 0). */
  function musGesture() {
    if (!musicOn) return;
    if (!musUnlocked) { musUnlocked = true; for (const k of MUS_ALL) { const a = musTrack(k); if (!a || k === musKey) continue; a.volume = 0; try { const pr = a.play(); if (pr && pr.then) pr.then(() => { if (k !== musKey) a.pause(); }).catch(() => {}); } catch (e) {} } }
    const a = musKey && tracks[musKey]; if (a && a.paused) musPlay(a);
  }
  function unlock() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (actx && actx.state === 'suspended') actx.resume(); if (!musKey && musicOn) musKey = musPick(musWant()); musGesture(); }
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  function noise(dur, freq, vol, type) {
    if (!actx) return; const n = actx.sampleRate * dur, buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, type === 'crash' ? 2.5 : 1);
    const s = actx.createBufferSource(); s.buffer = buf; const f = actx.createBiquadFilter(); f.type = type === 'roll' ? 'lowpass' : 'bandpass'; f.frequency.value = freq; const g = actx.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(actx.destination); s.start(); return { s, g };
  }
  function tone(fr, dur, vol, type, at) { if (!actx) return; const o = actx.createOscillator(), g = actx.createGain(); o.type = type || 'triangle'; o.frequency.value = fr; const t = actx.currentTime + (at || 0); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur); }
  const sfx = {
    roll() { const r = noise(2.6, 180, 0.35, 'roll'); if (r) r.g.gain.linearRampToValueAtTime(0.05, actx.currentTime + 2.6); },
    crash(k) { noise(0.5, 1400, 0.25 + Math.min(0.5, k * 0.06), 'crash'); tone(320, 0.12, 0.08, 'square'); },
    strike() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 0.14, 'triangle', i * 0.09)); },
    spare() { [523, 784].forEach((f, i) => tone(f, 0.22, 0.12, 'triangle', i * 0.1)); },
    miss() { tone(200, 0.3, 0.1, 'sawtooth'); tone(150, 0.4, 0.08, 'sawtooth', 0.15); },
    pop() { tone(880, 0.08, 0.06, 'sine'); },
    skill() { [660, 880, 1175].forEach((f, i) => tone(f, 0.18, 0.1, 'sine', i * 0.07)); }
  };
  const sfx0 = Object.assign({}, sfx);
  for (const k of Object.keys(sfx)) sfx[k] = (...a) => { sfx0[k](...a); nfx('sfx', k, a); };
  const audio = { tone, noise: (d, f, v, t) => noise(d, f, v, t) };
  function setMusic(on) { musicOn = on; store.set('sportMusic', on ? '1' : '0'); $('musBtn').textContent = on ? '🔊 Musik' : '🔇 Musik'; if (on) musGesture(); }
  $('musBtn').onclick = () => setMusic(!musicOn); setMusic(musicOn);
  function fullscreen() { const d = document; if (!d.fullscreenElement) (d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen || (() => {})).call(d.documentElement); else (d.exitFullscreen || d.webkitExitFullscreen).call(d); }
  $('fsTop').onclick = fullscreen; $('fsBtn').onclick = fullscreen;

  /* a phone used as the screen (same rule as Smash Segar): compact layout, first touch = full screen locked to landscape */
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function setPhone() { document.body.classList.toggle('phone', matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) <= 600); }
  function lockLand() { try { const o = screen.orientation; if (o && o.lock && fsEl()) o.lock('landscape').catch(() => {}); } catch (e) {} }
  function phoneFull(e) {
    if (e && e.target && e.target.id === 'fsTop') return; if (!document.body.classList.contains('phone') || fsEl()) return;
    try { const d = document.documentElement, r = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen && d.webkitRequestFullscreen(); if (r && r.then) r.then(lockLand).catch(() => {}); else lockLand(); } catch (x) {}
  }
  setPhone(); addEventListener('resize', setPhone); addEventListener('pointerdown', phoneFull);
  document.addEventListener('fullscreenchange', lockLand);
  if (/iP(hone|ad|od)/.test(navigator.userAgent) && !navigator.standalone) $('rotIos').classList.remove('hide');

  /* ---------- network (same room server as Smash Segar) ---------- */
  let ws = null, roomCode = null, wsRetry = 0;
  const players = { 1: null, 2: null };
  function connect() {
    ws = new (window.SSWebSocket || WebSocket)((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => { wsRetry = 0; let c = null; try { c = sessionStorage.getItem('ssCode') || sessionStorage.getItem('sportRoom'); } catch (e) {} ws.send(JSON.stringify({ t: 'host', code: c })); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } onNet(m); };
    ws.onclose = () => { setTimeout(connect, Math.min(8000, 800 * ++wsRetry)); };
  }
  const tx = (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const toPhone = (slot, msg) => tx({ t: 'toPlayer', slot, msg });
  const REMOTE_BASE = P2P ? new URL('remote.html', location.href).href : location.origin + '/remote';
  function onNet(m) {
    if (m.t === 'room') {
      roomCode = m.code; try { sessionStorage.setItem('sportRoom', m.code); sessionStorage.setItem('ssCode', m.code); } catch (e) {}
      $('code').textContent = m.code; $('joinhost').textContent = P2P ? new URL('remote.html', location.href).host + '/remote.html' : location.host + '/remote';
      const url = REMOTE_BASE + '?c=' + m.code;
      $('qr1').src = P2P ? (window.ssQR ? ssQR(url, '#12233a') : '') : '/qr.svg?c=12233a&text=' + encodeURIComponent(url);
    }
    if (m.t === 'players') {
      for (const s of [1, 2]) { players[s] = m.players[s]; const on = !!(m.players[s] && m.players[s].online); $('q' + s).classList.toggle('on', on); $('st' + s).innerHTML = on ? `<span class="ok">${esc(m.players[s].name)} · siap</span>` : m.players[s] ? `${esc(m.players[s].name)} menyambung ulang…` : 'Menunggu pemain…'; }
      pushViews(); if (online(1) && online(2)) qrShow(false);
    }
    if (m.t === 'joined') pushViews();
    if (m.t === 'b' && m.d) onPhone(m.slot, m.d);
  }
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const online = (s) => !!(players[s] && players[s].online);

  /* ---------- home menu ---------- */
  function sport() { return SPORTS[hub.sel]; }
  /* how many screens are on this sport right now (and how many are searching for an opponent) */
  let presC = null; const presTxt = () => { const el = $('onlN'); if (el) el.textContent = window.SSPresence ? sport().name + ' · ' + SSPresence.text(presC) : ''; };
  if (window.SSPresence) SSPresence.on((c) => { presC = c; presTxt(); });
  function renderHub() {
    const sp = sport(), two = hub.step === 2;
    $('step2').classList.toggle('hide', !two); $('mside').classList.toggle('two', two); $('mgrid1').classList.toggle('hide', two); $('mgrid2').classList.toggle('hide', !two); $('go2pSub').textContent = sp.k === 'bowling' ? 'Bergantian di lorong yang sama · tekan 2' : 'Layar kiri-kanan · tekan 2'; howFor(sp.k);
    $('clbl').textContent = two ? 'PILIH ' + sp.step.toUpperCase() : 'PILIH OLAHRAGA';
    $('s2name').textContent = sp.name; $('s2lbl').textContent = '2 ' + sp.step;
    const items = two ? sp.themes.map((t) => ({ k: t.k, name: t.name.toUpperCase(), sub: t.lvl ? sp.game + ' · ' + t.lvl : sp.game, img: t.img, on: hub.th[sp.k] === t.k }))
      : SPORTS.map((s, i) => ({ k: s.k, name: s.name, sub: s.game, img: s.img, on: i === hub.sel, soon: s.soon, isNew: s.isNew }));
    $('cards').innerHTML = items.map((it, i) => `<button class="sc${it.on ? ' on' : ''}${it.soon ? ' soon' : ''}" type="button" data-i="${i}">${it.soon ? '<span class="im"><span>?</span></span>' : `<span class="im" style="background-image:url(${it.img})"></span>`}${it.isNew ? '<span class="new">BARU!</span>' : ''}<b>${it.name}<small>${it.sub}</small></b></button>`).join('');
    $('cards').querySelectorAll('.sc').forEach((b) => { b.onclick = () => { const i = +b.dataset.i; if (two) { hub.th[sp.k] = sp.themes[i].k; applyBg(); renderHub(); } else if (!SPORTS[i].soon) { hub.sel = i; store.set('sportSel', SPORTS[i].k); applyBg(); renderHub(); } }; });
    const th = two ? sp.themes.find((t) => t.k === hub.th[sp.k]) : null;
    $('goSub').textContent = sp.soon ? 'Segera hadir' : two ? 'Lawan komputer · ' + th.name + ' · tekan Enter' : sp.name.charAt(0) + sp.name.slice(1).toLowerCase() + ' · ' + sp.game + ' · tekan Enter';
    $('ctagB').textContent = sp.tag || 'SEGERA HADIR'; $('ctagB').style.background = sp.col || '#8aa0b3';
    $('ctagS').textContent = two && th ? sp.step + ' ' + th.name : sp.info || 'Olahraga baru sedang disiapkan';
    if (window.SSPresence) { SSPresence.set(sp.soon ? null : sp.k); presTxt(); }
    pushViews();
  }
  function applyBg() {
    const sp = sport();
    $('c').classList.toggle('hide', sp.k === 'dayung');
    if (sp.k === 'dayung') { $('tbg').classList.add('off'); tennisBg(null); RG.startDemo(); return; }
    if (RG.mode === 'demo') RG.stop();
    if (sp.k === 'tenis') { const t = sp.themes.find((x) => x.k === hub.th.tenis) || sp.themes[0]; $('tbg').style.backgroundImage = `url(${t.bg})`; $('tbg').classList.remove('off'); tennisBg(t.k); }
    else { $('tbg').classList.add('off'); tennisBg(null); const t = hub.th.bowling; if (B.theme !== t) { B.setTheme(t); demo.reset(); } }
  }
  /* moving tennis background: the real Smash Segar demo match in a frame (no room, no sound); the photo shows while it loads */
  function tennisBg(th) {
    const f = $('tfr');
    if (!th) { if (f.src) { f.removeAttribute('src'); f.classList.add('hide'); f.classList.remove('on'); } return; }
    if (!f.getAttribute('src')) { f.onload = () => setTimeout(() => f.classList.add('on'), 900); f.classList.remove('hide'); f.src = TENNIS_URL + '?bg=1&th=' + th; return; }
    try { f.contentWindow.postMessage({ ssTheme: th }, location.origin); } catch (e) {}
  }
  function hubMove(d) {
    if (hub.step === 1) { let i = hub.sel; do { i = (i + d + SPORTS.length) % SPORTS.length; } while (SPORTS[i].soon); hub.sel = i; store.set('sportSel', SPORTS[i].k); }
    else { const sp = sport(), list = sp.themes, i = list.findIndex((t) => t.k === hub.th[sp.k]); hub.th[sp.k] = list[(i + d + list.length) % list.length].k; }
    sfx.pop(); applyBg(); renderHub();
  }
  function hubOk(two) {
    const sp = sport(); if (sp.soon) return;
    if (hub.step === 1) { hub.step = 2; sfx.pop(); renderHub(); return; }
    if (sp.k === 'tenis') { goTennis(two ? '2p' : 'cpu'); return; }
    if (sp.k === 'dayung') { store.set('rowTheme', hub.th.dayung); $('menu').classList.add('hide'); onlState('off'); $('menuBtn').classList.remove('hide'); RG.start(two || online(2) ? 2 : 1); return; }
    store.set('bowlTheme', hub.th.bowling);
    startGame(two ? 2 : (online(2) ? 2 : 1));
  }
  function goTennis(kind, code, calSlot) {
    store.set('ssTheme', hub.th.tenis);
    const ph = [1, 2].filter(online).join('');
    for (const s of [1, 2]) if (online(s)) toPhone(s, { t: 'v', v: 'tennis', cal: s === calSlot ? 1 : 0 });
    const url = TENNIS_URL + '?sport=' + kind + (ph ? '&p=' + ph : '') + (code ? '&c=' + code : '') + (calSlot ? '&cs=' + calSlot : '');
    setTimeout(() => { location.href = url; }, ph ? 300 : 0);
  }
  function qrShow(on) { if (on) { $('qrBigImg').src = $('qr1').src; $('qrBigCode').textContent = $('code').textContent; $('qrBigHost').textContent = $('joinhost').textContent; } $('qrBig').classList.toggle('hide', !on); }
  $('qrOpen').onclick = () => qrShow(true); $('qrClose').onclick = () => qrShow(false); $('qrBig').onclick = (e) => { if (e.target === $('qrBig')) qrShow(false); };
  function hubBack() { if (!$('qrBig').classList.contains('hide')) { qrShow(false); return; } if (!$('onl').classList.contains('hide')) { onlBack(); return; } if ($('how') && !$('how').classList.contains('hide')) { $('how').classList.add('hide'); return; } if (hub.step === 2) { hub.step = 1; renderHub(); } }
  $('goMain').onclick = () => hubOk(false); $('go2p').onclick = () => hubOk(true); $('backBtn').onclick = hubBack;
  $('howBtn').onclick = () => $('how').classList.remove('hide'); $('howClose').onclick = () => $('how').classList.add('hide');

  function showHub() {
    calBox(false); cal = null; if (mode === 'row' || mode === 'rowcal') RG.stop(); $('ov').classList.remove('rowov'); $('emoWrap').classList.add('hide');
    if (netRole >= 0 || NETB.live) NETB.close(); netRole = -1; onlState('off'); onlMsg('');
    mode = 'hub'; game = null; $('menu').classList.remove('hide'); $('hud').classList.add('hide'); $('ov').classList.add('hide'); $('cut').classList.add('hide'); $('menuBtn').classList.add('hide');
    B.clearFx(); B.showAim(null, false); B.setViewShift(innerWidth > 820 ? 0.2 : 0); applyBg(); demo.reset(); renderHub();
  }

  /* ---------- demo throws behind the menu ---------- */
  const demo = {
    t: 0, ball: null, pins: null, after: 0, random: S.rng(5),
    reset() { this.t = 1.2; this.ball = null; this.pins = S.newRack([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); B.rack(this.pins); B.setFruit(['jeruk', 'stroberi', 'apel', 'anggur'][Math.floor(Math.random() * 4)]); B.placeBall(0.1, 0, 0, S.BALL_R * 1.3, 0); B.setCam(0, 0.95, 2.8, 0, 0, -10, true); },
    update(dt) {
      if (!this.ball) { this.t -= dt; if (this.t <= 0) { this.ball = S.newBall({ x: rnd(-0.05, 0.2), a: rnd(-0.004, 0.002), v: rnd(7, 9), s: rnd(-0.6, 0.1) }); this.after = 0; } else { B.setCam(0, 0.95, 2.8, 0, 0, -10); return; } }
      for (let i = 0; i < 4; i++) S.step(this.ball, this.pins, dt / 4, this.random);
      const b = this.ball; if (!b.done) { B.placeBall(b.x, b.gutter ? -0.08 : 0, b.z, b.r * 1.3, b.roll); B.setCam(b.x * 0.5, 0.85, Math.max(b.z + 2.4, -10.5), b.x * 0.6, 0.1, Math.max(b.z - 8, -19)); } else B.hideBall();
      B.syncPins(); if (b.z < S.HEAD_Z - 1 || b.done) this.after += dt;
      if (this.after > 3) this.reset();
    }
  };

  /* ---------- sensor calibration (bowling): the phone leads 5 steps, the lane shows each throw as it was read ---------- */
  let cal = null;
  const CAL_STEPS = [['Lempar LURUS', 'Ayun biasa, arahkan bola lurus ke tengah pin.'], ['Lempar ke KANAN', 'Ayun biasa, arahkan tanganmu ke kanan.'], ['Lempar ke KIRI', 'Ayun biasa, arahkan tanganmu ke kiri.'], ['Ayunan PELAN', 'Ayun selembut mungkin.'], ['Ayunan CEPAT', 'Ayun sekencang yang masih nyaman.']];
  function calBox(on, h) {
    let el = $('calBox');
    if (!el) { el = document.createElement('div'); el.id = 'calBox'; el.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:30;background:#fff;border:4px solid #12233a;border-radius:24px;padding:14px 26px;text-align:center;box-shadow:0 8px 0 #12233a;font:700 18px/1.35 inherit;color:#12233a;max-width:min(760px,92vw)'; document.body.appendChild(el); }
    el.style.display = on ? '' : 'none'; if (h != null) el.innerHTML = h;
  }
  function calStart(slot) {
    mode = 'cal'; cal = { slot, ball: null, pins: S.newRack([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), after: 0, random: S.rng(7), step: 0, label: '' };
    $('menu').classList.add('hide'); $('tbg').classList.add('off'); tennisBg(null); B.setTheme(hub.th.bowling); B.setViewShift(0);
    B.clearFx(); B.rack(cal.pins); B.setFruit(FRUIT_OF[slot] || 'jeruk'); B.placeBall(0, 0, 0, S.BALL_R * VIS, 0); B.setCam(0, 0.85, 2.6, 0, 0, -9, true);
    calMsg({ k: 'cal', d: 'step', x: 0 }); sfx.pop(); pushViews();
  }
  function calMsg(d) {
    if (d.d === 'step') {
      const i = clamp(Math.round((+d.x || 0) * 4), 0, 4), st = CAL_STEPS[i]; cal.step = i;
      calBox(true, `<div style="font-size:14px;letter-spacing:.08em;color:#19b6c9">KALIBRASI SENSOR · P${cal.slot} · LANGKAH ${i + 1} DARI 5</div><div style="font-size:34px;font-weight:900;margin:4px 0">${st[0]}</div><div style="font-size:16px;font-weight:600">${st[1]} Pegang HP seperti saat berjalan, tahan area merah di HP, ayun, lalu lepas. Bola di sini meluncur sesuai bacaan sensor.</div>`);
      cal.ball = null; cal.pins = S.newRack([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); B.rack(cal.pins); B.placeBall(0, 0, 0, S.BALL_R * VIS, 0); B.setCam(0, 0.85, 2.6, 0, 0, -9);
    }
    if (d.d === 'throw') { // preview the throw exactly as the phone read it
      cal.pins = S.newRack([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); B.rack(cal.pins);
      cal.ball = S.newBall({ x: 0, a: clamp(+d.a || 0, -1, 1) * 0.06, v: 4.6 + clamp(+d.p || 0, 0, 1.15) * 5, s: clamp(+d.c || 0, -1, 1) }); cal.after = 0; sfx.roll();
    }
  }
  function calUpdate(dt) {
    if (!cal) return; const b = cal.ball;
    if (!b) { B.setCam(0, 0.85, 2.6, 0, 0, -9); return; }
    for (let i = 0; i < 4; i++) S.step(b, cal.pins, dt / 4, cal.random);
    if (!b.done) { B.placeBall(b.x, b.gutter ? -0.09 : 0, b.z, b.r * VIS, b.roll); B.dropTrail(b.x, b.z + b.r, 0xffa53a); } else B.hideBall();
    B.setCam(b.done ? 0 : b.x * 0.5, b.z > -12 ? 0.8 : 1.0, Math.max(b.z + 2.2, -12.6), b.done ? 0 : b.x * 0.4, 0.15, Math.max(b.z - 6, S.HEAD_Z - 0.4));
    B.syncPins(); if (b.done || b.z < S.HEAD_Z - 0.5) cal.after += dt;
    if (cal.after > 2.2) { cal.ball = null; cal.pins = S.newRack([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); B.rack(cal.pins); B.clearFx(); B.placeBall(0, 0, 0, S.BALL_R * VIS, 0); }
  }

  /* ---------- game ---------- */
  let game = null;
  const FRUIT_OF = { 1: 'jeruk', 2: 'stroberi', cpu: 'apel' };
  const SKILLS = { jumbo: { name: 'BOLA JUMBO', sub: 'Bola jadi besar, lebih banyak pin kena' }, guide: { name: 'JALUR PEMANDU', sub: 'Garis bidik sampai pin, bola sedikit dibantu' }, wave: { name: 'OMBAK SEGAR', sub: 'Ombak ikut menjatuhkan pin yang tersisa' } };
  function startGame(n, onl) {
    let ps;
    if (onl) ps = [{ key: 1, name: myName() || 'Pemain Biru', slot: 1, cpu: false }, { key: 2, name: oppName || 'Pemain Oranye', slot: 0, cpu: false, net: true }];
    else {
      ps = [{ key: 1, name: online(1) ? players[1].name : 'P1 · Biru', slot: 1, cpu: false }];
      if (n === 2) ps.push({ key: 2, name: online(2) ? players[2].name : 'P2 · Oranye', slot: 2, cpu: false });
      else ps.push({ key: 'cpu', name: 'Komputer', slot: 0, cpu: true });
    }
    game = { players: ps.map((p) => Object.assign(p, { rolls: [], skill: null, armed: false, streak: 0, fruit: FRUIT_OF[p.key] })), cur: 0, state: 'intro', t: 0, standing: [], pins: null, ball: null, posX: 0, aimA: 0, timer: THROW_T, random: S.rng(Date.now() % 100000), charge: -1, online: !!onl, tn: 0 };
    mode = 'game'; B.setTheme(hub.th.bowling); B.setViewShift(0);
    $('menu').classList.add('hide'); onlState('off'); $('tbg').classList.add('off'); tennisBg(null); $('hud').classList.remove('hide'); $('menuBtn').classList.remove('hide');
    showIntro();
  }
  function showIntro() {
    const [a, b] = game.players; game.state = 'intro'; game.t = 2.4;
    $('ov').innerHTML = `<div class="vs"><div class="side"><div>${dropSVG(a.key, 'yay')}</div><b>${esc(a.name)}</b></div><div class="x">VS</div><div class="side ${b.key === 2 ? 'p2' : 'cpu'}"><div>${dropSVG(b.key, 'happy')}</div><b>${esc(b.name)}</b></div></div>`;
    $('ov').classList.remove('hide'); sfx0.spare(); renderScore(); pushViews(); nfx('intro');
  }
  const curP = () => game.players[game.cur];
  const VIS = 1.3; // the ball is drawn a little bigger than its physics size so it reads well on screen
  const vr = (p) => S.BALL_R * VIS * (p.armed && p.skill === 'jumbo' ? 1.6 : 1);
  function beginThrow(fresh) {
    const p = curP(), pos = S.position(p.rolls, FRAMES);
    if (fresh || pos.ball === 0) game.standing = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    game.pins = S.newRack(game.standing); B.rack(game.pins);
    game.ball = null; game.state = 'aim'; game.tn++; game.timer = THROW_T; game.posX = 0; game.aimA = 0; game.charge = -1; game.cpuT = rnd(1.4, 2.4);
    B.clearFx(); B.setFruit(p.fruit); B.placeBall(0, 0, 0, vr(p), 0);
    B.setCam(0, 0.85, 2.6, 0, 0, -9, false); $('hud').classList.remove('hide');
    renderScore(); renderCard(); updateHint(); pushViews();
  }
  function aimPts() {
    const p = curP(), guide = p.armed && p.skill === 'guide';
    const pts = S.path({ x: game.posX, a: game.aimA, v: 8, s: 0, guide, tx: 0.06 }, 5);
    return guide ? pts : pts.filter((q) => q[1] > -4.6);
  }
  /* every throw runs the same fixed-step simulation from a seed, so the online guest can run it
     on its own device (smooth at any frame rate) and only take small corrections from the host */
  const SD = 1 / 360;
  function throwParams(p, power, ang, curve) {
    return { x: game.posX, a: clamp(game.aimA + ang, -0.09, 0.09), v: 4.6 + power * 5, s: curve, jumbo: !!(p.armed && p.skill === 'jumbo'), guide: !!(p.armed && p.skill === 'guide'), tx: 0.06 };
  }
  function startRoll(th, seed) {
    game.ball = S.newBall(th); game.seed = seed; game.rs = (seed >>> 0) % 2147483647 || 1;
    game.random = () => (game.rs = (game.rs * 16807) % 2147483647) / 2147483647;
    game.tick = 0; game.acc = 0; game.waved = false; game.fixQ = [];
  }
  // one fixed step of the current throw (fx: play the wave effects, host only)
  function rollTick(fx) {
    const b = game.ball, ev = S.step(b, game.pins, SD, game.random); game.tick++;
    // Ombak Segar: a wave knocks one or two standing pins once the ball reaches the deck
    if (game.usedSkill === 'wave' && !game.waved && b.z < S.HEAD_Z + 0.4) {
      game.waved = true; const st = game.pins.filter((q) => !q.down);
      for (let i = 0; i < Math.min(2, st.length); i++) { const q = st[Math.floor(game.random() * st.length)]; q.down = true; q.vx = game.random() * 2 - 1; q.vz = -1.5; q.vy = 1.2; if (fx) burst(q.x, 0.1, q.z, 20, 0x5fd0ff, 2); }
      if (fx) sfx.crash(4);
    }
    return ev;
  }
  function doThrow(power, ang, curve, seed) {
    if (!game || game.state !== 'aim') return;
    power = clamp(+power || 0, 0, 1.15); ang = clamp(+ang || 0, -0.06, 0.06); curve = clamp(+curve || 0, -1, 1);
    seed = (seed >>> 0) || (1 + Math.floor(Math.random() * 2147483000));
    if (game.guest) {
      if (game.cur !== 1) return; const p = curP();
      NETB.send({ t: 'throw', p: power, a: ang, c: curve, x: game.posX, aa: game.aimA, sd: seed });
      game.usedSkill = p.armed ? p.skill : null; startRoll(throwParams(p, power, ang, curve), seed); game.lb = true;
      game.state = 'roll'; B.showAim(null, false); $('pow').classList.add('hide'); return;
    }
    const p = curP(), th = throwParams(p, power, ang, curve);
    game.usedSkill = p.armed ? p.skill : null; if (p.armed) { p.skill = null; p.armed = false; }
    startRoll(th, seed);
    game.state = 'roll'; game.after = 0; game.knock = 0; B.showAim(null, false); $('pow').classList.add('hide');
    if (game.online && netRole === 0) NETB.send({ e: 'thr', th, sd: seed, sk: game.usedSkill || null });
    sfx.roll(); renderCard(); updateHint(); pushViews();
  }
  function endThrow() {
    if (!game) return;
    const p = curP(), knocked = game.pins.filter((q) => q.down).length, before = game.standing.slice();
    game.standing = game.pins.filter((q) => !q.down).map((q) => q.n);
    const posBefore = S.position(p.rolls, FRAMES);
    p.rolls.push(knocked);
    const firstBall = posBefore.ball === 0 || (posBefore.frame === FRAMES - 1 && before.length === 10);
    // calls
    let call = null, sub = '';
    if (firstBall && knocked === 10) { p.streak++; call = p.streak >= 3 ? 'SEGAR TIGA KALI!' : 'STRIKE!'; }
    else if (!firstBall && game.standing.length === 0) { call = 'SPARE!'; p.streak = 0; }
    else { p.streak = 0; if (game.ball.gutter && knocked === 0) call = 'GOT!'; else if (firstBall && S.isSplit(game.standing)) { call = 'SPLIT!'; } else if (knocked === 0) call = 'MELESET!'; }
    // Botol Rasa (pin 5) gives a skill
    const gotBottle = before.includes(5) && !game.standing.includes(5) && !p.skill;
    if (gotBottle) { p.skill = ['jumbo', 'guide', 'wave'][Math.floor(Math.random() * 3)]; }
    renderScore(); pushViews();
    const next = () => { if (gotBottle) toast('Dapat skill: ' + SKILLS[p.skill].name, SKILLS[p.skill].sub), sfx.skill(); advance(); };
    if (call === 'STRIKE!' || call === 'SEGAR TIGA KALI!') { strikeCut(call, p, next); sfx.strike(); }
    else if (call) { bigCall(call, knocked ? knocked + ' pin' : ''); (call === 'SPARE!' ? sfx.spare : call === 'SPLIT!' ? sfx.pop : sfx.miss)(); game.state = 'call'; setTimeout(next, 1500); }
    else { bigCall(String(knocked), knocked === 1 ? 'pin' : 'pin'); game.state = 'call'; setTimeout(next, 1100); }
  }
  function advance() {
    if (!game) return;
    const p = curP(), pos = S.position(p.rolls, FRAMES);
    const lastFrame = pos.frame === FRAMES - 1;
    const frameDone = pos.over || (!lastFrame && (pos.ball === 0));
    if (!frameDone) { const rerack = lastFrame && game.standing.length === 0; beginThrow(rerack); return; }
    // next player, or end
    if (game.players.every((q) => S.position(q.rolls, FRAMES).over)) return finish();
    game.cur = (game.cur + 1) % game.players.length;
    if (S.position(curP().rolls, FRAMES).over) game.cur = (game.cur + 1) % game.players.length;
    turnWipe(() => beginThrow(true));
  }
  function finish() {
    game.state = 'over';
    const res = game.players.map((p) => ({ p, s: S.score(p.rolls, FRAMES).total }));
    const win = res[0].s === res[1].s ? null : res[0].s > res[1].s ? res[0] : res[1];
    const order = win === res[1] ? [res[1], res[0]] : res;
    $('ov').innerHTML = `<div class="res"><h2>${win ? esc(win.p.name) + ' MENANG!' : 'SERI!'}</h2>
      <div class="pod">${order.map((r, i) => `<div class="st ${i === 0 && win ? 'w' : 'l'}">${dropSVG(r.p.key, i === 0 && win ? 'yay' : win ? 'sad' : 'happy')}<span class="nm2">${esc(r.p.name)}</span><span class="sc2">${r.s}</span><div class="blk"><div class="top"></div><div class="front">${i === 0 && win ? 1 : 2}</div></div></div>`).join('')}</div>
      <div class="sb bd" id="sbRes"></div>
      <div class="row"><button class="go" type="button" id="again">Main lagi</button><button type="button" id="toHub">Ganti olahraga</button></div></div>`;
    $('sbRes').innerHTML = scoreTable(true); $('hud').classList.add('hide');
    $('ov').classList.remove('hide'); $('again').onclick = playAgain; $('toHub').onclick = showHub;
    B.confettiRain(); sfx0.strike(); pushViews(); nfx('fin');
  }

  /* ---------- HUD ---------- */
  function scoreTable(all) {
    const rows = game.players.map((p, i) => {
      const sc = S.score(p.rolls, FRAMES), pos = S.position(p.rolls, FRAMES);
      const cells = sc.frames.map((f, k) => `<td><div class="fr${k === FRAMES - 1 ? ' last' : ''}${!all && i === game.cur && pos.frame === k && !pos.over ? ' now' : ''}"><span class="mk">${f.marks.map((m) => `<i class="${m === 'X' ? 'x' : m === '/' ? 's' : ''}">${m}</i>`).join('')}</span><span class="tt">${f.total == null ? '' : f.total}</span></div></td>`).join('');
      return `<tr class="${p.key === 2 ? 'p2' : p.cpu ? 'cpu' : ''}${!all && i === game.cur ? ' cur' : ''}"><td class="nm">${esc(p.name)}</td>${cells}<td><div class="tot">${sc.total}</div></td></tr>`;
    }).join('');
    return `<table>${rows}</table>`;
  }
  function renderScore() {
    if (!game) return; const pos = S.position(curP().rolls, FRAMES);
    $('sb').innerHTML = `<div class="hd"><span>STRIKE SEGAR!</span><span>FRAME <b>${Math.min(FRAMES, pos.frame + 1)}</b> / ${FRAMES}</span></div>` + scoreTable(false);
    $('tlb').textContent = 'LEMPARAN ' + (pos.ball + 1);
    const cols = { 1: 0, 2: -1, 3: 1, 4: -2, 5: 0, 6: 2, 7: -3, 8: -1, 9: 1, 10: 3 }, rows = { 1: 3, 2: 2, 3: 2, 4: 1, 5: 1, 6: 1, 7: 0, 8: 0, 9: 0, 10: 0 };
    $('pmap').innerHTML = Array.from({ length: 10 }, (_, i) => { const n = i + 1, on = game.standing.includes(n) || game.state === 'intro'; return `<circle cx="${40 + cols[n] * 11}" cy="${8 + rows[n] * 15}" r="6" fill="${on ? (n === 5 ? '#ff5a8a' : '#0a7cff') : '#e3ecf3'}" stroke="#12233a" stroke-width="2"/>`; }).join('');
  }
  function renderCard() {
    const p = curP(); $('pcard').className = 'pcard ' + (p.key === 2 ? 'p2' : p.cpu ? 'cpu' : '');
    $('pav').innerHTML = dropSVG(p.key, 'happy').replace('<svg', '<svg style="width:40px"'); $('pname').textContent = p.name; $('pball').textContent = 'Bola ' + B.FRUITS[p.fruit].name;
    const sk = $('skBtn'); sk.className = 'sk' + (p.skill ? ' has' : '') + (p.armed ? ' arm' : ''); sk.innerHTML = p.skill ? SKILLS[p.skill].name.replace(' ', '<br>') : 'SKILL';
  }
  function updateHint() {
    if (!game) return; const p = curP(); let h = '';
    if (game.state === 'aim') h = p.cpu ? 'Komputer sedang membidik…' : p.net ? p.name + ' sedang membidik…' : (p.slot && online(p.slot) ? 'Lempar dari HP-mu, atau seret' : 'Seret') + ' bola ke kiri/kanan, lalu usap ke atas untuk melempar' + (p.skill ? ' · tekan SKILL dulu' : '');
    $('hint').textContent = h; $('hint').classList.toggle('hide', !h);
  }
  function playAgain() { if (!game) return; if (game.guest) { NETB.send({ t: 'again' }); $('again').textContent = 'Menunggu lawan…'; return; } startGame(game.players[1].cpu ? 1 : 2, game.online); }
  function toast(t, s) { nfx('toast', t, s); const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = esc(t) + (s ? `<small>${esc(s)}</small>` : ''); $('toasts').appendChild(d); setTimeout(() => d.remove(), 2200); }
  function bigCall(t, s) { nfx('call', t, s); const d = document.createElement('div'); d.className = 'call'; d.innerHTML = esc(t) + (s ? `<small>${esc(s)}</small>` : ''); $('toasts').appendChild(d); setTimeout(() => d.remove(), 1400); }
  function strikeCut(word, p, done) {
    nfx('cut', word, game.players.indexOf(p));
    game.state = 'call'; B.confettiRain();
    const pins = Array.from({ length: 10 }, (_, i) => `<svg class="pinf" viewBox="0 0 20 50" style="left:${46 + (i % 5) * 2}%;top:46%;--dx:${(Math.random() - 0.5) * 900}px;--dy:${-200 - Math.random() * 400}px;--r:${(Math.random() - 0.5) * 900}deg"><path d="M7 2h6v6c0 3 5 6 5 14v22c0 3-2 4-4 4H6c-2 0-4-1-4-4V22c0-8 5-11 5-14z" fill="${i === 4 ? '#ffb3cf' : '#eaf8ff'}" stroke="#12233a" stroke-width="2"/><rect x="6.5" y=".5" width="7" height="5" rx="1.5" fill="${i === 4 ? '#ff5a1f' : '#0a7cff'}" stroke="#12233a" stroke-width="1.5"/></svg>`).join('');
    $('cut').innerHTML = `<div class="bg"></div><div class="panel"></div>${dropSVG(p.key, 'yay', 'm l')}${dropSVG(p.key, 'yay', 'm r')}${pins}<div class="word">${esc(word)}</div><div class="who ${p.key === 2 ? 'p2' : p.cpu ? 'cpu' : ''}">${esc(p.name)}</div>`;
    $('cut').classList.remove('hide');
    setTimeout(() => { $('cut').classList.add('hide'); done(); }, 2300);
  }
  function turnWipe(done) {
    game.state = 'wipe'; const p = game.players[game.cur];
    bigCall('GILIRAN', p.name); setTimeout(done, 1100);
  }
  function emote(slot, e, name) {
    if (name == null && game && game.online) { const p = game.players.find((q) => q.slot === slot); if (p) { name = p.name; slot = p.key; nfx('emo', p.key, e, p.name); } }
    const icons = ['❤️', '😆', '🔥', '🍊']; const d = document.createElement('div'); d.className = 'emo' + (slot === 2 ? ' p2' : '');
    d.style.setProperty('--dx', (Math.random() - 0.5) * 120 + 'px'); d.style.right = 130 + Math.random() * 60 + 'px';
    d.innerHTML = icons[e % 4] + `<small>${esc(name != null ? name : players[slot] ? players[slot].name : 'P' + slot)}</small>`; $('emos').appendChild(d); setTimeout(() => d.remove(), 2700);
  }
  function emoWho() {
    if (!game) return null;
    if (game.online) return game.players[game.guest ? 1 : 0];
    const c = curP(), other = game.players.find((p) => p !== c && !p.cpu);
    return game.state === 'aim' && mine(c) ? other || null : other || (mine(c) ? c : null);
  }
  function emoUI() {
    if (mode === 'row' || mode === 'rowcal') { RG.emoUI(); return; }
    const w = emoWho(), show = mode === 'game' && game && game.state !== 'over' && !!w && !(game.state === 'aim' && w === curP());
    $('emoWrap').classList.toggle('hide', !show); if (!show) { $('emoFan').classList.add('hide'); $('emoBtn').classList.remove('on'); }
  }
  $('emoBtn').onclick = () => { const f = $('emoFan'); f.classList.toggle('hide'); $('emoBtn').classList.toggle('on', !f.classList.contains('hide')); };
  $('emoFan').querySelectorAll('[data-se]').forEach((b) => b.onclick = () => {
    if (mode === 'row') { RG.sendEmo(+b.dataset.se); $('emoFan').classList.add('hide'); $('emoBtn').classList.remove('on'); return; }
    const p = emoWho(); if (!p) return; const e = +b.dataset.se;
    emote(p.key === 2 ? 2 : 1, e, p.name); if (game.online) NETB.send({ e: 'fx', f: 'emo', a: [p.key === 2 ? 2 : 1, e, p.name] });
    $('emoFan').classList.add('hide'); $('emoBtn').classList.remove('on');
  });
  function useSkill() { if (!game || game.state !== 'aim') return; const p = curP(); if (!p.skill) return;
    if (game.guest) { if (game.cur === 1) NETB.send({ t: 'skill' }); return; } p.armed = !p.armed; if (p.armed) sfx.skill(); B.placeBall(game.posX, 0, 0, vr(p), 0); renderCard(); pushViews(); }
  $('skBtn').onclick = useSkill;
  $('menuBtn').onclick = () => { if (mode === 'game' || mode === 'row' || mode === 'rowcal') showHub(); };
  const mine = (p) => !!p && !p.cpu && !p.net;

  /* ---------- phones ---------- */
  function pushViews() {
    emoUI();
    for (const s of [1, 2]) { if (!online(s)) continue; toPhone(s, viewFor(s)); }
    if (game && game.online && netRole === 0) NETB.send({ e: 'g', g: gState() });
  }
  function viewFor(s) {
    if (mode === 'hub') {
      const sp = sport(), two = hub.step === 2;
      const items = two ? sp.themes.map((t) => ({ name: t.name, sub: sp.game, img: t.img })) : SPORTS.filter((x) => !x.soon).map((x) => ({ name: x.name, sub: x.game, img: x.img, isNew: x.isNew }));
      const sel = two ? sp.themes.findIndex((t) => t.k === hub.th[sp.k]) : SPORTS.filter((x) => !x.soon).indexOf(sp);
      return { t: 'v', v: 'hub', step: hub.step, sport: sp.name, items, sel, pick: s === 1, bowl: sp.k === 'bowling', ten: sp.k === 'tenis', row: sp.k === 'dayung', base: new URL('.', location.href).href };
    }
    if (mode === 'row' || mode === 'rowcal') return RG.viewFor(s);
    if (mode === 'cal') return cal && cal.slot === s ? { t: 'v', v: 'cal' } : { t: 'v', v: 'wait', calib: cal && cal.slot };
    if (!game) return { t: 'v', v: 'hub' };
    const pi = game.players.findIndex((p) => p.slot === s), me = game.players[pi];
    const sc = game.players.map((p) => ({ name: p.name, key: p.key, total: S.score(p.rolls, FRAMES).total }));
    if (game.state === 'over') return { t: 'v', v: 'over', sc, host: s === 1 };
    const cur = curP(), pos = S.position(cur.rolls, FRAMES);
    if (me && pi === game.cur && game.state === 'aim') return { t: 'v', v: 'turn', name: me.name, frame: pos.frame + 1, ball: pos.ball + 1, skill: me.skill ? SKILLS[me.skill].name : '', armed: me.armed, fruit: me.fruit, sc };
    return { t: 'v', v: 'wait', cur: cur.name, frame: pos.frame + 1, me: me ? me.name : '', sc, rolling: game.state === 'roll' };
  }
  function onPhone(slot, d) {
    if (mode === 'row' || mode === 'rowcal') { RG.onPhone(slot, d); return; }
    if (d.k === 'cal' && d.d === 'row') { if (mode === 'hub') RG.calStart(slot); return; }
    if (d.k === 'emo') { emote(slot, d.e | 0); return; }
    if (d.k === 'hello') { toPhone(slot, viewFor(slot)); return; }
    if (d.k === 'cal' && d.d === 'tenis') { if (mode === 'hub') goTennis('cal', '', slot); return; }
    if (d.k === 'cal') { if (d.d === 'start' && mode === 'hub') calStart(slot); else if (d.d === 'end' && mode === 'cal' && cal && cal.slot === slot) showHub(); else if (mode === 'cal' && cal && cal.slot === slot) calMsg(d); return; }
    if (mode === 'hub') {
      if (slot !== 1) return;
      if (d.k === 'nav') { if (d.d === 'l') hubMove(-1); else if (d.d === 'r') hubMove(1); else if (d.d === 'ok') hubOk(false); else if (d.d === 'two') hubOk(true); else if (d.d === 'back') hubBack(); }
      return;
    }
    if (!game) return;
    if (d.k === 'again' && game.state === 'over' && slot === 1) { playAgain(); return; }
    if (d.k === 'hub' && slot === 1) { showHub(); return; }
    const p = curP(); if (p.slot !== slot || game.state !== 'aim') return;
    if (d.k === 'pos') { game.posX = clamp(d.x, -1, 1) * 0.42; }
    if (d.k === 'skill') useSkill();
    if (d.k === 'throw') doThrow(clamp(d.p, 0, 1.15), clamp(d.a, -1, 1) * 0.06, clamp(d.c, -1, 1));
  }

  /* ---------- direct play: touch / mouse on the big screen ---------- */
  let drag = null;
  const canvas = $('c');
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'game' || !game || game.state !== 'aim' || !mine(curP())) return;
    drag = { pts: [[e.clientX, e.clientY, performance.now()]], x0: game.posX }; canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return; drag.pts.push([e.clientX, e.clientY, performance.now()]);
    const [sx, sy] = drag.pts[0], up = sy - e.clientY;
    if (up < 40) game.posX = clamp(drag.x0 + ((e.clientX - sx) / innerWidth) * 1.6, -0.42, 0.42);
  });
  const endDrag = (e) => {
    if (!drag) return; const d = drag; drag = null; if (!game || game.state !== 'aim') return;
    const all = d.pts, y0 = all[0][1];
    let i0 = all.findIndex((q) => y0 - q[1] > 25); if (i0 < 0) return; i0 = Math.max(0, i0 - 1);
    const pts = all.slice(i0), [sx, sy] = pts[0], [ex, ey, et] = pts[pts.length - 1], up = sy - ey;
    if (up < 60) return; // just positioning
    // speed from the last part of the swipe
    let k = pts.length - 1; while (k > 0 && et - pts[k][2] < 120) k--;
    const dy = pts[k][1] - ey, dt = Math.max(16, et - pts[k][2]), speed = dy / dt * 1000 / innerHeight; // screen heights per second
    const power = clamp((speed - 0.6) / 2.6, 0.05, 1.1);
    const ang = clamp((ex - sx) / Math.max(60, up), -1, 1) * 0.05;
    const mid = pts[Math.floor(pts.length / 2)], a1 = Math.atan2(mid[0] - sx, Math.max(1, sy - mid[1])), a2 = Math.atan2(ex - mid[0], Math.max(1, mid[1] - ey));
    const curve = pts.length < 4 ? 0 : clamp((a2 - a1) * 2.2, -1, 1);
    doThrow(power, ang, curve);
  };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', () => { drag = null; });

  /* ---------- keyboard ---------- */
  const keys = {};
  addEventListener('keydown', (e) => {
    if (e.repeat && e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
    keys[e.code] = true;
    if (e.code === 'KeyF') fullscreen();
    if (mode === 'hub') {
      if (!$('qrBig').classList.contains('hide')) { if (e.code === 'Escape' || e.code === 'Enter') qrShow(false); return; }
      if (!$('onl').classList.contains('hide')) { if (e.code === 'Escape') onlBack(); return; }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') hubMove(-1);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') hubMove(1);
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Digit1') { e.preventDefault(); hubOk(false); }
      if (e.code === 'Digit2' && hub.step === 2 && !document.body.classList.contains('phone')) hubOk(true);
      if (e.code === 'Escape' || e.code === 'Backspace') hubBack();
      return;
    }
    if (e.code === 'Escape') { showHub(); return; }
    if (mode === 'row' || mode === 'rowcal') { if (RG.key(e, true)) e.preventDefault(); return; }
    if (!game) return;
    if (game.state === 'over' && (e.code === 'Enter' || e.code === 'Space')) { playAgain(); return; }
    if (game.state !== 'aim' || !mine(curP())) return;
    if (e.code === 'KeyS') useSkill();
    if (e.code === 'Space' && game.charge < 0) { e.preventDefault(); game.charge = 0; $('pow').classList.remove('hide'); }
  });
  addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'Space' && game && game.state === 'aim' && game.charge >= 0) { const c = game.charge; game.charge = -1; doThrow(0.15 + c * 0.85, 0, keys.KeyQ ? -0.7 : keys.KeyE ? 0.7 : 0); }
  });

  /* ---------- main loop ---------- */
  function update(dt) {
    if (mode === 'hub') { if (sport().k === 'bowling') demo.update(dt); return; }
    if (mode === 'cal') { calUpdate(dt); return; }
    if (!game) return;
    if (game.guest) { guestUpdate(dt); return; }
    const p = curP();
    if (game.online && netRole === 0) { snT += dt; if (snT >= (game.state === 'roll' ? 0.1 : 0.05)) { snT = 0; sendSnap(); } }
    if (game.state === 'intro') { game.t -= dt; if (game.t <= 0) { $('ov').classList.add('hide'); beginThrow(true); } return; }
    if (game.state === 'aim') {
      if (mine(p)) localAim(dt);
      else if (p.net && game.netX != null) { const k = Math.min(1, dt * 14); game.posX += (game.netX - game.posX) * k; game.aimA += (game.netA - game.aimA) * k; }
      game.timer -= dt; drawAim(p);
      if (p.cpu) { game.cpuT -= dt; if (game.cpuT <= 0) cpuThrow(); }
      else if (game.timer <= 0) doThrow(0.55, 0, 0);
      return;
    }
    if (game.state === 'roll') {
      const b = game.ball; game.acc += dt;
      for (let n = 0; game.acc >= SD && n < 40; n++) {
        game.acc -= SD; const ev = rollTick(true);
        for (const e of ev) {
          if (e.k === 'hit' || e.k === 'pin') { const q = game.pins.find((x) => x.n === e.n); game.knock++; if (q) { burst(q.x, 0.25, q.z, e.k === 'hit' ? 14 : 6, e.n === 5 ? 0xff7aa8 : 0x9fe4ff, 1.6); if (e.k === 'hit') burst(q.x, 0.2, q.z, 8, B.FRUITS[p.fruit] ? parseInt(B.FRUITS[p.fruit].c.slice(1), 16) : 0xffa53a, 1.2); } if (game.knock === 1 || game.knock % 3 === 0) sfx.crash(game.knock); }
        }
      }
      drawRoll(b, p);
      B.syncPins();
      if (b.done || b.z < S.HEAD_Z - 0.5) game.after += dt;
      if ((game.after > 1.0 && !S.moving(game.pins)) || game.after > 3.5) { game.state = 'count'; setTimeout(endThrow, 250); }
      return;
    }
  }
  /* aim / roll drawing, shared by the host and the online guest */
  function localAim(dt) {
    if (keys.ArrowLeft) game.posX = clamp(game.posX - dt * 0.5, -0.42, 0.42);
    if (keys.ArrowRight) game.posX = clamp(game.posX + dt * 0.5, -0.42, 0.42);
    if (keys.KeyA) game.aimA = clamp(game.aimA - dt * 0.04, -0.05, 0.05);
    if (keys.KeyD) game.aimA = clamp(game.aimA + dt * 0.04, -0.05, 0.05);
    if (game.charge >= 0) { game.charge = Math.min(1, game.charge + dt * 0.8); $('powI').style.height = 'calc(' + game.charge * 100 + '% - 8px)'; }
  }
  function drawAim(p) {
    B.placeBall(game.posX, 0, 0, vr(p), 0); B.setCam(game.posX * 0.8, 0.85, 2.6, game.posX * 0.3, 0, -9);
    B.showAim(aimPts(), true);
    const sec = Math.max(0, Math.ceil(game.timer));
    $('tsec').textContent = sec; $('ring').classList.toggle('low', game.timer < 5); $('ringArc').setAttribute('stroke-dasharray', (214 * Math.max(0, game.timer) / THROW_T).toFixed(1) + ' 214'); $('ringArc').setAttribute('stroke', game.timer < 5 ? '#ff3b5c' : '#19b6c9');
  }
  function drawRoll(b, p) {
    if (!b.done) { B.placeBall(b.x, b.gutter ? -0.09 : 0, b.z, b.r * VIS, b.roll); if (Math.random() < 0.7) B.dropTrail(b.x, b.z + b.r, parseInt(B.FRUITS[p.fruit].c.slice(1), 16)); }
    else B.hideBall();
    // the camera follows the ball, then stops in front of the pins
    const cz = Math.max(b.z + 2.2, -12.6);
    B.setCam(b.done ? 0 : b.x * 0.5, b.z > -12 ? 0.8 : 1.0, cz, b.done ? 0 : b.x * 0.4, 0.15, Math.max(b.z - 6, S.HEAD_Z - 0.4));
  }
  function burst(...a) { B.burst(...a); nfx('burst', ...a); }

  /* ---------- online bowling (host runs the game, guest draws it) ---------- */
  let netRole = -1, oppName = '', gotHi = false, snT = 0, posT = 0;
  const myName = () => (online(1) ? players[1].name : '');
  function onlMsg(h) { $('onlMsg').innerHTML = h || ''; $('onlMsg').classList.toggle('hide', !h); }
  function onlState(st) { $('onl').classList.toggle('hide', st === 'off'); $('mside').classList.toggle('onlon', st !== 'off'); $('onl').classList.toggle('wait', st === 'wait'); $('onlCancel').classList.toggle('hide', st !== 'wait'); }
  function onlBack() { NETB.close(); RG.netClose(); netRole = -1; onlMsg(''); onlState('off'); }
  const NETB = window.SOnline('sportsegar-bowl-v1-', {
    msg(h, w) { onlState(w ? 'wait' : 'pick'); onlMsg(h); },
    fail(h) { netRole = -1; onlState('pick'); onlMsg('<span class="bad">' + h + '</span>'); },
    open(isHost) { netRole = isHost ? 0 : 1; NETB.send({ t: 'hi', name: myName() }); if (isHost) hostTryStart(); },
    data(m) { if (netRole === 0) onNetHost(m); else if (netRole === 1) onNetGuest(m); else if (m.t === 'hi') { oppName = String(m.name || '').slice(0, 14); gotHi = true; } },
    lost() {
      netRole = -1;
      if (game && game.online) { bigCall('LAWAN TERPUTUS', 'Kembali ke menu…'); setTimeout(() => { if (game && game.online) showHub(); }, 2500); }
      else { onlState('pick'); onlMsg('<span class="bad">Koneksi dengan lawan terputus.</span>'); }
    }
  });
  function onlGo(kind) {
    const code = ($('onlCode').value || '').toUpperCase().replace(/[^A-Z]/g, ''); $('onlCode').value = code;
    if (sport().k === 'tenis') { if (kind === 'join' && code.length !== 4) { onlMsg('<span class="bad">Masukkan 4 huruf kode room dari temanmu.</span>'); return; } goTennis(kind, kind === 'join' ? code : ''); return; }
    if (sport().k === 'dayung') { RG.goOnline(kind, code); return; }
    store.set('bowlTheme', hub.th.bowling); oppName = ''; gotHi = false;
    if (kind === 'match') NETB.match(); else if (kind === 'host') NETB.host(); else NETB.join(code);
  }
  $('goOnl').onclick = () => { onlMsg(''); $('onlTitle').textContent = 'ONLINE · ' + sport().name; onlState('pick'); };
  $('onlBack').onclick = onlBack; $('onlCancel').onclick = () => { NETB.close(); RG.netClose(); netRole = -1; onlMsg(''); onlState('pick'); };
  $('onlMatch').onclick = () => onlGo('match'); $('onlHost').onclick = () => onlGo('host'); $('onlJoin').onclick = () => onlGo('join');
  $('onlCode').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') onlGo('join'); });
  function hostTryStart() { if (netRole === 0 && NETB.live && gotHi && !(game && game.online)) startGame(2, true); }
  // host -> guest: effects ('emo' goes both ways)
  function nfx(f, ...a) { if (!game || !game.online) return; if (netRole === 0 || (netRole === 1 && f === 'emo')) NETB.send({ e: 'fx', f, a }); }
  const r3 = (v) => Math.round(v * 1000) / 1000;
  function gState() { return { th: B.theme, cur: game.cur, state: game.state, standing: game.standing, tn: game.tn, usedSkill: game.usedSkill || null, players: game.players.map((p) => ({ key: p.key, name: p.name, rolls: p.rolls, skill: p.skill, armed: p.armed, streak: p.streak, fruit: p.fruit })) }; }
  function sendSnap() {
    if (game.state === 'aim') { NETB.send({ e: 's', k: 'a', x: r3(game.posX), aa: r3(game.aimA), tm: r3(game.timer) }); return; }
    if (game.state === 'roll' && game.ball && game.pins) { const b = game.ball; NETB.send({ e: 's', k: 'r', n: game.tick, sd: game.seed, rs: game.rs, w: game.waved ? 1 : 0, b: [b.x, b.z, b.vx, b.vz, b.roll, b.gutter, b.done ? 1 : 0], p: game.pins.map((q) => [q.x, q.z, q.vx, q.vz, q.h, q.vy, q.t, q.spin, q.down ? 1 : 0, q.gone ? 1 : 0]) }); }
  }
  function onNetHost(m) {
    if (m.t === 'hi') { oppName = String(m.name || '').slice(0, 14); gotHi = true; hostTryStart(); return; }
    if (m.e === 'fx' && m.f === 'emo') { emote(2, +m.a[1] || 0, String(m.a[2] || 'Lawan').slice(0, 14)); return; }
    if (!game || !game.online) return;
    if (m.t === 'again') { if (game.state === 'over') startGame(2, true); return; }
    const p = curP(); if (!p.net || game.state !== 'aim') return;
    if (m.t === 'pos') { game.netX = clamp(+m.x || 0, -0.42, 0.42); game.netA = clamp(+m.aa || 0, -0.05, 0.05); }
    if (m.t === 'skill') useSkill();
    if (m.t === 'throw') { game.posX = clamp(+m.x || 0, -0.42, 0.42); game.aimA = clamp(+m.aa || 0, -0.05, 0.05); game.netX = null; doThrow(m.p, m.a, m.c, m.sd); }
  }
  function onNetGuest(m) {
    if (m.e === 'g') { applyG(m.g); return; }
    if (!game || !game.guest) return;
    if (m.e === 'thr') { guestThrow(m); return; }
    if (m.e === 's') { if (m.k === 'a') game.snap = m; else if (game.lb && m.sd === game.seed) { game.fixQ.push(m); if (game.fixQ.length > 30) game.fixQ.shift(); } return; }
    if (m.e !== 'fx') return;
    const a = m.a || [];
    if (m.f === 'sfx') { if (sfx0[a[0]]) sfx0[a[0]](...(a[1] || [])); }
    else if (m.f === 'burst') B.burst(...a);
    else if (m.f === 'conf') B.confettiRain();
    else if (m.f === 'call') bigCall(a[0], a[1]);
    else if (m.f === 'toast') toast(a[0], a[1]);
    else if (m.f === 'cut') { const p = game.players[a[1]]; if (p) strikeCut(a[0], p, () => {}); }
    else if (m.f === 'intro') showIntro();
    else if (m.f === 'fin') finish();
    else if (m.f === 'emo') emote(+a[0] === 2 ? 2 : 1, +a[1] || 0, String(a[2] || 'Lawan').slice(0, 14));
  }
  function applyG(g) {
    if (!game || !game.guest) {
      game = { guest: true, online: true, players: [], cur: 0, state: 'wait', t: 0, standing: [], pins: S.newRack([]), ball: null, posX: 0, aimA: 0, timer: THROW_T, charge: -1, tn: -1, snap: null };
      mode = 'game'; B.setTheme(g.th); B.setViewShift(0); B.clearFx();
      $('menu').classList.add('hide'); onlState('off'); $('tbg').classList.add('off'); tennisBg(null); $('hud').classList.remove('hide'); $('menuBtn').classList.remove('hide');
    }
    const prevTn = game.tn, prevState = game.state;
    game.players = g.players.map((p, i) => Object.assign({}, p, { slot: i === 1 ? 1 : 0, net: i === 0, cpu: false }));
    game.cur = g.cur; game.standing = g.standing; if (!game.lb) game.usedSkill = g.usedSkill;
    if (!(prevState === 'roll' && game.lb && g.state === 'aim' && g.tn === prevTn)) game.state = g.state;
    game.tn = g.tn;
    if (g.state === 'aim' && prevTn !== g.tn) {
      game.pins = S.newRack(g.standing); B.rack(game.pins); B.clearFx(); game.posX = 0; game.aimA = 0; game.charge = -1; game.snap = null; game.ball = null; game.lb = false; game.fixQ = [];
      B.setFruit(curP().fruit); $('ov').classList.add('hide'); $('hud').classList.remove('hide');
    }
    renderScore(); renderCard(); updateHint(); pushViews();
  }
  function guestUpdate(dt) {
    const p = curP(), sn = game.snap; if (!p) return;
    if (game.state === 'intro') { game.t -= dt; if (game.t <= 0) $('ov').classList.add('hide'); return; }
    if (game.state === 'aim') {
      if (game.cur === 1) { localAim(dt); posT += dt; if (posT > 0.1) { posT = 0; NETB.send({ t: 'pos', x: r3(game.posX), aa: r3(game.aimA) }); } }
      else if (sn && sn.k === 'a') { const k = Math.min(1, dt * 14); game.posX += (sn.x - game.posX) * k; game.aimA += (sn.aa - game.aimA) * k; }
      if (sn && sn.k === 'a') game.timer = sn.tm; else game.timer = Math.max(0, game.timer - dt);
      drawAim(p); return;
    }
    if (!game.lb || !game.ball) return;
    // run the throw locally at a fixed step; when the host's state for a moment arrives, take it
    // (same result if both agree, a small correction if they drifted) and catch up to now
    const q = game.fixQ; let late = null;
    while (q.length && q[0].n <= game.tick) late = q.shift();
    if (late) { const to = game.tick; applyFix(late); while (game.tick < to) rollTick(false); }
    game.acc += dt;
    for (let n = 0; game.acc >= SD && n < 60; n++) {
      game.acc -= SD; rollTick(false);
      if (q.length && q[0].n === game.tick) applyFix(q.shift());
    }
    drawRoll(game.ball, p); B.syncPins();
  }
  // the host started a throw (its own, or the guest's after it arrived there)
  function guestThrow(m) {
    if (!game || !game.guest || !m.th) return;
    const th = Object.assign({}, m.th, { x: +m.th.x || 0, a: +m.th.a || 0, v: +m.th.v || 5, s: +m.th.s || 0 });
    if (game.lb && game.seed === (m.sd >>> 0)) { const nb = S.newBall(th), b = game.ball; b.r = nb.r; b.m = nb.m; b.s = nb.s; b.guide = nb.guide; b.tx = nb.tx; }
    else { game.pins = S.newRack(game.standing); B.rack(game.pins); startRoll(th, m.sd >>> 0); game.lb = true; }
    game.usedSkill = m.sk || null; game.state = 'roll'; B.showAim(null, false); $('pow').classList.add('hide');
  }
  function applyFix(f) {
    const b = game.ball, v = f.b || [];
    b.x = +v[0]; b.z = +v[1]; b.vx = +v[2]; b.vz = +v[3]; b.roll = +v[4]; b.gutter = +v[5] || 0; b.done = !!v[6];
    (f.p || []).forEach((u, i) => { const q = game.pins[i]; if (!q) return; q.x = +u[0]; q.z = +u[1]; q.vx = +u[2]; q.vz = +u[3]; q.h = +u[4]; q.vy = +u[5]; q.t = +u[6]; q.spin = +u[7]; q.down = !!u[8]; q.gone = !!u[9]; });
    game.rs = f.rs >>> 0 || 1; game.waved = !!f.w; game.tick = f.n;
  }
  function cpuThrow() {
    const st = game.standing, full = st.length === 10;
    let x, a = 0, s = 0, v;
    if (full) { x = 0.05 + rnd(-0.07, 0.07); v = rnd(0.55, 0.9); s = rnd(-0.15, 0.15); }
    else { const xs = st.map((n) => S.pinSpot(n).x); x = clamp(xs.reduce((m, q) => m + q, 0) / xs.length + rnd(-0.08, 0.08), -0.42, 0.42); v = rnd(0.6, 0.95); }
    const p = curP(); if (p.skill) { p.armed = true; }
    game.posX = x; doThrow(v, a, s);
  }

  /* ---------- Dayung Segar (rowgame.js) ---------- */
  const HOW0 = $('how').innerHTML, HOWSUB0 = $('howBtn').querySelector('span').textContent;
  const HOW_ROW = `<h2 class="rb">Cara main dayung</h2>
    <p><b>Dayung bergantian KIRI–KANAN</b> untuk maju. Ritme yang pas (tidak terlalu cepat, tidak terlalu lambat) menambah combo dan kecepatan.</p>
    <p><b>Belok / hindari batu:</b> dayung <b>dua kali di sisi yang sama</b>. Dua kali kiri = kayak bergeser ke kanan, dua kali kanan = bergeser ke kiri.</p>
    <p><b>HP sebagai stik:</b> mode <b>Tombol</b> (tekan KIRI / KANAN), atau mode <b>Sensor</b>: pegang HP mendatar dengan dua tangan seperti gagang dayung, lalu celupkan ujung kiri / kanan. Kalibrasi dulu lewat tombol "Kalibrasi sensor dayung" di HP.</p>
    <p><b>Tanpa HP:</b> ketuk sisi kiri / kanan layarmu, atau keyboard: P1 <b>A / D</b>, P2 <b>← / →</b>.</p>
    <p><b>Botol Segar</b> = boost kecil, <b>Botol Rasa</b> pink = boost besar, <b>5 buah</b> = TENAGA SEGAR. Tabrak batu = melambat dan ritme putus. Balapan sekitar 1 menit.</p>
    <button class="x" type="button" id="howClose">Tutup</button>`;
  let howK = '';
  function howFor(k) {
    const r = k === 'dayung' ? 'row' : 'b'; if (r === howK) return; howK = r;
    $('how').innerHTML = r === 'row' ? HOW_ROW : HOW0; $('howBtn').querySelector('span').textContent = r === 'row' ? 'Kontrol dayung' : HOWSUB0;
    $('howClose').onclick = () => $('how').classList.add('hide');
  }
  const RG = window.RowGame.setup({
    $, esc, hub, store, dropSVG, players, sfx0, audio, online, toPhone, pushViews, showHub, onlState, onlMsg,
    setMode(m) { mode = m; game = null; $('menu').classList.add('hide'); onlState('off'); $('tbg').classList.add('off'); tennisBg(null); $('hud').classList.add('hide'); $('menuBtn').classList.remove('hide'); $('c').classList.add('hide'); $('qrBig').classList.add('hide'); }
  });

  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    const row = mode === 'row' || mode === 'rowcal' || (mode === 'hub' && sport().k === 'dayung');
    musicTick(dt);
    if (row) RG.frame(dt); else { update(dt); if (!(mode === 'hub' && sport().k === 'tenis' && $('tfr').classList.contains('on'))) B.frame(now); }
    requestAnimationFrame(loop);
  }

  // boot
  connect(); showHub(); requestAnimationFrame(loop);
  window.__sport = { get game() { return game; }, hub, doThrow, startGame, showHub, hubOk, hubMove, RG, get mus() { return musKey; } };
})();
