/* Strike Segar! — 3D bowling alley (Three.js). Toon look shared with Smash Segar:
   MeshToonMaterial + ink back-face outlines, bright sky, water-bottle pins, fruit balls.
   Exposes window.BScene. Physics lives in sim.js (window.BSim). */
(function () {
  const S = window.BSim, INK = 0x12233a;
  const LANES = 5, PITCH = 1.86; // lanes -4..4, lane 0 is ours
  const FRUITS = {
    jeruk: { c: '#ff9a1f', d: '#e46a00', l: '#ffd27a', trail: 0xffa53a, name: 'Jeruk' },
    stroberi: { c: '#f0283f', d: '#b3102a', l: '#ff9aa8', trail: 0xff4f6d, name: 'Stroberi' },
    apel: { c: '#7dd23a', d: '#3f9a1c', l: '#e2ff9a', trail: 0x8be04a, name: 'Apel' },
    anggur: { c: '#8a3fe0', d: '#5a1aa8', l: '#d7b0ff', trail: 0xa76bff, name: 'Anggur' }
  };
  const THEMES = {
    arena: { name: 'Arena Segar', skyA: [0.86, 0.95, 1.0], skyB: [0.35, 0.72, 0.98], skyC: [0.16, 0.52, 0.92], fog: 0xd6efff, ground: 0xe6eef4, wall: 0x8a5a34, plate: 0x2fe0c8, plateTxt: '#12233a', rail: 0x9aabb9, hemi: 0.66, sun: 0.75 },
    beach: { name: 'Pantai', skyA: [0.9, 0.97, 1.0], skyB: [0.42, 0.8, 1.0], skyC: [0.2, 0.62, 0.98], fog: 0xdaf3ff, ground: 0xf3d79a, wall: 0xd9b26a, plate: 0xff6fa8, plateTxt: '#ffffff', rail: 0xd8c29a, hemi: 0.7, sun: 0.8 },
    city: { name: 'Atap Kota', skyA: [1.0, 0.74, 0.45], skyB: [0.98, 0.46, 0.38], skyC: [0.33, 0.17, 0.52], fog: 0x6b4a86, ground: 0x4c4064, wall: 0x2b2b3d, plate: 0xffd96b, plateTxt: '#12233a', rail: 0xb9b6c8, hemi: 0.55, sun: 0.55 }
  };

  let renderer, scene, cam, hemi, sun, sky, envGroup, laneGroup, pinMeshes = [], ballG, ballMesh, ballMat, aimGroup, trail = [], parts = [], confetti = [];
  let theme = 'arena', viewShift = 0, W = 1, H = 1;
  const camPos = new THREE.Vector3(0, 1.3, 2.6), camLook = new THREE.Vector3(0, 0.1, -18);
  const camPosT = camPos.clone(), camLookT = camLook.clone();

  /* ---------- helpers (same recipe as the tennis game) ---------- */
  const grad = (() => { const d = new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  function toon(color, rim = 0.3, extra = {}) {
    const m = new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: grad }, extra));
    if (rim) m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\nfloat rimF=1.0-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.0,1.0);gl_FragColor.rgb+=pow(rimF,2.6)*' + rim.toFixed(2) + ';'); };
    return m;
  }
  const olCache = {};
  function outline(mesh, t = 0.03) {
    const k = t.toFixed(3);
    if (!olCache[k]) olCache[k] = new THREE.ShaderMaterial({ uniforms: { t: { value: t }, c: { value: new THREE.Color(INK) } }, vertexShader: 'uniform float t;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*t,1.0);}', fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.0);}', side: THREE.BackSide });
    mesh.add(new THREE.Mesh(mesh.geometry, olCache[k])); return mesh;
  }
  const basic = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
  function cvTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
  let seed = 7; const srnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

  /* ---------- shared geometry/materials ---------- */
  let pinGeo, capGeo, bandGeo, pinMat, pinMatF, capMat, capMatF, bandTex, bandMat, bandMatF, laneTex, laneMat;
  function makeShared() {
    const prof = [[0, 0], [0.04, 0], [0.052, 0.008], [0.058, 0.03], [0.0605, 0.08], [0.0605, 0.2], [0.056, 0.235], [0.04, 0.275], [0.024, 0.305], [0.02, 0.33], [0.02, 0.345], [0, 0.345]].map(([r, y]) => new THREE.Vector2(r, y));
    pinGeo = new THREE.LatheGeometry(prof, 20);
    capGeo = new THREE.CylinderGeometry(0.023, 0.023, 0.04, 14);
    bandGeo = new THREE.CylinderGeometry(0.0625, 0.0625, 0.07, 20, 1, true);
    pinMat = toon(0xeaf8ff, 0.45); pinMatF = toon(0xffb3cf, 0.45);
    capMat = toon(0x0a7cff, 0.3); capMatF = toon(0xff5a1f, 0.3);
    bandTex = cvTex(256, 64, (x, w, h) => { x.fillStyle = '#0a7cff'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(0, h * 0.42, w, h * 0.16); });
    bandMat = toon(0xffffff, 0.2, { map: bandTex, side: THREE.DoubleSide });
    const ft = cvTex(256, 64, (x, w, h) => { x.fillStyle = '#ff5a8a'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd23f'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(20 + i * 44, h / 2, 9, 0, 7); x.fill(); } });
    bandMatF = toon(0xffffff, 0.2, { map: ft, side: THREE.DoubleSide });
    laneTex = cvTex(256, 2048, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d9772a'); g.addColorStop(0.55, '#e8913e'); g.addColorStop(1, '#f2a958'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let i = 1; i < 39; i++) { x.fillStyle = i % 2 ? 'rgba(201,119,43,.18)' : 'rgba(255,255,255,.08)'; x.fillRect(i * w / 39, 0, 1.5, h); }
      // targeting arrows at ~4.6 m and dots at ~2 m (lane is 18.3 m long, top of texture = pins)
      const zy = (m) => h * (1 - m / 19.2);
      x.fillStyle = '#b8641f';
      for (let a = -3; a <= 3; a++) { const cx = w / 2 + a * w * 0.13, cy = zy(4.6 + Math.abs(a) * 0.3); x.beginPath(); x.moveTo(cx, cy - 34); x.lineTo(cx + 7, cy); x.lineTo(cx - 7, cy); x.fill(); }
      for (let a = -4; a <= 4; a++) { x.beginPath(); x.arc(w / 2 + a * w * 0.1, zy(2.1), 4, 0, 7); x.fill(); }
      x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(w * 0.43, 0, w * 0.06, h);
    });
    laneMat = toon(0xe6e6e6, 0.05, { map: laneTex });
  }

  function makePin(f) {
    const g = new THREE.Group();
    const b = outline(new THREE.Mesh(pinGeo, f ? pinMatF : pinMat), 0.008); b.castShadow = true; g.add(b);
    const c = outline(new THREE.Mesh(capGeo, f ? capMatF : capMat), 0.006); c.position.y = 0.36; g.add(c);
    const band = new THREE.Mesh(bandGeo, f ? bandMatF : bandMat); band.position.y = 0.14; g.add(band);
    return g;
  }

  /* ---------- fruit balls ---------- */
  const ballTexCache = {};
  function fruitTex(k) {
    if (ballTexCache[k]) return ballTexCache[k];
    const F = FRUITS[k];
    return (ballTexCache[k] = cvTex(512, 256, (x, w, h) => {
      x.fillStyle = F.c; x.fillRect(0, 0, w, h);
      seed = 3; for (let i = 0; i < 240; i++) { x.fillStyle = k === 'stroberi' ? '#ffe27a' : 'rgba(0,0,0,.08)'; const r = k === 'stroberi' ? 3 : 2.2; x.beginPath(); x.ellipse(srnd() * w, 20 + srnd() * (h - 40), r, k === 'stroberi' ? r * 1.6 : r, 0, 0, 7); x.fill(); }
      if (k === 'anggur') { x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 4; for (let i = 0; i < 18; i++) { x.beginPath(); x.arc(srnd() * w, srnd() * h, 18, 0, 7); x.stroke(); } }
      if (k === 'apel') { x.fillStyle = 'rgba(240,40,63,.45)'; x.fillRect(w * 0.55, 0, w * 0.25, h); }
      // three finger holes
      x.fillStyle = '#12233a';
      for (const [px, py, r] of [[0.25, 0.36, 15], [0.31, 0.36, 15], [0.28, 0.55, 18]]) { x.beginPath(); x.arc(px * w, py * h, r, 0, 7); x.fill(); }
      // leaf on top
      x.fillStyle = '#3fbf3f'; x.fillRect(0, 0, w, 10);
    }));
  }
  function makeBall() {
    ballG = new THREE.Group();
    ballMat = toon(0xffffff, 0.5, { map: fruitTex('jeruk') });
    ballMesh = outline(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), ballMat), 0.05); ballMesh.castShadow = true;
    const leaf = outline(new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), toon(0x3fbf3f, 0.3)), 0.12); leaf.scale.set(0.32, 0.1, 0.18); leaf.position.set(0.12, 1.0, 0); leaf.rotation.z = -0.4; ballMesh.add(leaf);
    const gloss = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), basic(0xffffff, { transparent: true, opacity: 0.55 })); gloss.scale.set(0.35, 0.18, 0.12); gloss.position.set(-0.45, 0.62, 0.6); ballG.add(gloss);
    ballG.add(ballMesh);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 24), basic(0x0a0420, { transparent: true, opacity: 0.25, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = -0.99; sh.scale.set(1, 1, 0.9); ballG.add(sh);
    ballG.userData.gloss = gloss; ballG.userData.shadow = sh;
    scene.add(ballG);
  }
  function setFruit(k) { if (FRUITS[k]) { ballMat.map = fruitTex(k); ballMat.needsUpdate = true; ballG.userData.fruit = k; } }

  /* ---------- lanes, back wall, pins ---------- */
  function plateTex(txt, th, wide) {
    return cvTex(wide ? 576 : 256, 96, (x, w, h) => { x.fillStyle = '#' + new THREE.Color(th.plate).getHexString(); x.fillRect(0, 0, w, h); x.font = 'italic 800 ' + (txt.length > 3 ? 58 : 66) + 'px Rubik, Arial'; x.fillStyle = th.plateTxt; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, h / 2 + 4); });
  }
  function buildLanes() {
    if (laneGroup) { scene.remove(laneGroup); }
    laneGroup = new THREE.Group(); scene.add(laneGroup);
    const th = THEMES[theme], L = -S.HEAD_Z + 1.2, zc = -L / 2 + 0.2;
    const gutM = basic(0x262b38), railM = toon(th.rail, 0.25), capM = toon(0x1d222c, 0.1), deckM = toon(0xf6d39a, 0.1), sideM = toon(0x7a4a2a, 0.1);
    // approach floor
    const appr = new THREE.Mesh(new THREE.PlaneGeometry(PITCH * (LANES * 2 + 3), 7), toon(0xf3d7a4, 0.05)); appr.rotation.x = -Math.PI / 2; appr.position.set(0, -0.002, 3.4); appr.receiveShadow = true; laneGroup.add(appr);
    const foul = box(PITCH * (LANES * 2 + 3), 0.004, 0.04, basic(INK)); foul.position.set(0, 0.002, 0.02); laneGroup.add(foul);
    for (let i = -LANES; i <= LANES; i++) {
      const X = i * PITCH;
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(1.06, L), laneMat); lane.rotation.x = -Math.PI / 2; lane.position.set(X, 0, zc); lane.receiveShadow = true; laneGroup.add(lane);
      for (const s of [-1, 1]) {
        const g2 = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.02, L), gutM); g2.position.set(X + s * 0.645, -0.05, zc); laneGroup.add(g2);
        const lip = box(0.012, 0.06, L, sideM); lip.position.set(X + s * 0.535, -0.025, zc); laneGroup.add(lip);
      }
      const deck = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.1), deckM); deck.rotation.x = -Math.PI / 2; deck.position.set(X, 0.001, S.HEAD_Z - 0.45); laneGroup.add(deck);
      // kickback walls along the pin deck
      for (const s of [-1, 1]) { const kb = outline(box(0.06, 0.55, 2.2, toon(th.wall, 0.15)), 0.01); kb.position.set(X + s * 0.9, 0.27, S.HEAD_Z - 0.5); laneGroup.add(kb); }
      if (i < LANES) {
        // raised ball-return rail between this lane and the next
        const xm = X + PITCH / 2, rw = PITCH - 1.06 - 0.46 - 0.08;
        const rail = outline(box(rw, 0.16, L, railM), 0.01); rail.position.set(xm, 0.08, zc - 0.2); rail.castShadow = true; rail.receiveShadow = true; laneGroup.add(rail);
        const top = box(0.05, 0.005, L, basic(0xffffff)); top.position.set(xm, 0.163, zc - 0.2); laneGroup.add(top);
        for (const s of [-1, 1]) { const tube = box(0.04, 0.02, L, basic(0x8796a3)); tube.position.set(xm + s * 0.07, 0.168, zc - 0.2); laneGroup.add(tube); }
        const cap = outline(box(rw + 0.02, 0.17, 0.22, capM), 0.01); cap.position.set(xm, 0.085, -0.12); laneGroup.add(cap);
        // ball return hood on the approach
        
      }
      // neighbour pins (ours are managed separately)
      if (i !== 0) for (let n = 1; n <= 10; n++) { const p = makePin(n === 5); const sp = S.pinSpot(n); p.position.set(X + sp.x, 0, sp.z); laneGroup.add(p); }
    }
    // pit + back wall (masking unit) with lane number plates
    const pit = box(PITCH * (LANES * 2 + 3), 0.5, 1.6, basic(0x1b1d2a)); pit.position.set(0, -0.2, S.PIT_Z - 0.3); laneGroup.add(pit);
    const wall = outline(box(PITCH * (LANES * 2 + 3), 1.1, 0.3, toon(th.wall, 0.15)), 0.01); wall.position.set(0, 1.35, S.HEAD_Z - 1.15); laneGroup.add(wall);
    const back = box(PITCH * (LANES * 2 + 3), 0.9, 0.2, basic(0x1b1d2a)); back.position.set(0, 0.45, S.PIT_Z - 1.0); laneGroup.add(back);
    for (let i = -LANES; i <= LANES; i++) {
      const txt = i === 0 ? 'STRIKE SEGAR' : String(8 + i);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(i === 0 ? 1.3 : 0.62, 0.36), basic(0xffffff, { map: plateTex(txt, th, i === 0) }));
      pl.position.set(i * PITCH, 1.42, S.HEAD_Z - 0.99); laneGroup.add(pl);
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.05), basic(0xffffff)); lamp.position.set(i * PITCH, 0.86, S.HEAD_Z - 0.99); laneGroup.add(lamp);
    }
  }

  /* ---------- surroundings per theme ---------- */
  function tree(x, z, s, kind) {
    const g = new THREE.Group();
    if (kind === 'palm') {
      for (let k = 0; k < 6; k++) { const seg = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 8), toon(0xb5793a, 0.2)), 0.03); seg.position.set(k * 0.06, 0.45 + k * 0.85, 0); seg.rotation.z = -0.05 * k; g.add(seg); }
      for (let k = 0; k < 7; k++) { const lf = outline(new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.4, 6), toon(0x3fbf3f, 0.25)), 0.03); lf.position.set(0.4, 5.3, 0); lf.rotation.set(0, (k / 7) * Math.PI * 2, 1.9); lf.translateY(1.0); g.add(lf); }
    } else {
      const t = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.6, 8), toon(0x8a5a34, 0.2)), 0.03); t.position.y = 0.8; g.add(t);
      for (let k = 0; k < 3; k++) { const c = outline(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), toon(k ? 0x5ad46a : 0x3fbf3f, 0.3)), 0.05); c.scale.setScalar(1.1 - k * 0.15); c.position.set((k - 1) * 0.7, 2.2 + (k % 2) * 0.5, 0); g.add(c); }
    }
    g.position.set(x, 0, z); g.scale.setScalar(s); return g;
  }
  function building(x, z, w, h, d, col, lit) {
    const g = new THREE.Group();
    const tex = cvTex(128, 256, (c, cw, ch) => { c.fillStyle = col; c.fillRect(0, 0, cw, ch); for (let yy = 12; yy < ch - 10; yy += 22) for (let xx = 10; xx < cw - 14; xx += 22) { c.fillStyle = lit ? (Math.random() > 0.45 ? '#ffd96b' : 'rgba(0,0,0,.25)') : 'rgba(110,180,230,.55)'; c.fillRect(xx, yy, 12, 14); } });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(Math.max(1, w / 4), Math.max(1, h / 8));
    const b = outline(box(w, h, d, toon(0xffffff, 0.1, { map: tex })), 0.06); b.position.y = h / 2; g.add(b);
    g.position.set(x, 0, z); return g;
  }
  function signTex(txt, bg, fg) { return cvTex(512, 160, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.font = 'italic 800 112px Rubik, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 18; x.strokeStyle = '#12233a'; x.strokeText(txt, w / 2, h / 2 + 6); x.fillStyle = fg; x.fillText(txt, w / 2, h / 2 + 6); }); }
  function buildEnv() {
    if (envGroup) scene.remove(envGroup);
    envGroup = new THREE.Group(); scene.add(envGroup); seed = 11;
    const th = THEMES[theme];
    const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), toon(th.ground, 0.02)); g.rotation.x = -Math.PI / 2; g.position.y = -0.01; g.receiveShadow = true; envGroup.add(g);
    const zb = S.HEAD_Z - 4;
    if (theme === 'arena') {
      for (let i = 0; i < 16; i++) { const w = 4 + srnd() * 5, h = 8 + srnd() * 14; envGroup.add(building(-36 + i * 4.8 + srnd() * 2, zb - 16 - srnd() * 14, w, h, 4, ['#d8e8f4', '#e8f1f8', '#cfe0ee'][i % 3], false)); }
      for (let i = 0; i < 18; i++) envGroup.add(tree(-30 + i * 3.6 + srnd(), zb - 5 - srnd() * 3, 1.1 + srnd() * 0.5));
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) envGroup.add(tree(s * (LANES * PITCH + 4 + srnd() * 3), 2 - k * 6, 1 + srnd() * 0.4));
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.8), basic(0xffffff, { map: signTex('SEGAR!', '#ffffff', '#ff5a8a'), transparent: true })); sign.position.set(6, 7.5, zb - 8); envGroup.add(sign);
      const post = outline(box(0.3, 6, 0.3, toon(0x12233a)), 0.02); post.position.set(6, 3, zb - 8.1); envGroup.add(post);
    } else if (theme === 'beach') {
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 120), toon(0x1fa4e8, 0.2)); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.02, zb - 70); envGroup.add(sea);
      const foam = new THREE.Mesh(new THREE.PlaneGeometry(400, 1.2), basic(0xffffff)); foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.03, zb - 10); envGroup.add(foam);
      for (let i = 0; i < 12; i++) envGroup.add(tree(-30 + i * 5.5 + srnd() * 2, zb - 4 - srnd() * 4, 0.9 + srnd() * 0.4, 'palm'));
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) envGroup.add(tree(s * (LANES * PITCH + 4 + srnd() * 3), 1 - k * 7, 0.9 + srnd() * 0.3, 'palm'));
      for (let i = 0; i < 5; i++) { const u = new THREE.Group(); const pole = box(0.08, 2.4, 0.08, toon(0xffffff)); pole.position.y = 1.2; u.add(pole); const top = outline(new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.6, 10), toon(i % 2 ? 0xff5a8a : 0xffd23f, 0.3)), 0.03); top.position.y = 2.5; u.add(top); u.position.set(-24 + i * 12, 0, zb - 8); envGroup.add(u); }
      const sun2 = new THREE.Mesh(new THREE.CircleGeometry(8, 32), basic(0xfff39a, { fog: false })); sun2.position.set(40, 40, -150); envGroup.add(sun2);
    } else {
      for (let i = 0; i < 26; i++) { const w = 4 + srnd() * 6, h = 10 + srnd() * 30; envGroup.add(building(-60 + i * 4.8 + srnd() * 2, zb - 18 - srnd() * 25, w, h, 5, ['#3a1d6a', '#2e1a55', '#45207a'][i % 3], true)); }
      for (const s of [-1, 1]) { const rl = box(0.08, 1.1, 40, toon(0x8c86a8)); rl.position.set(s * (LANES * PITCH + 2), 0.55, -8); envGroup.add(rl); }
      for (let i = 0; i < 40; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), basic([0xffd96b, 0xff6fa8, 0x7fe0ff][i % 3])); b.position.set(-LANES * PITCH - 2 + (i / 39) * (LANES * PITCH * 2 + 4), 3.2 + Math.sin(i / 39 * Math.PI * 3) * 0.3, -2); envGroup.add(b); }
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.8), basic(0xffffff, { map: signTex('SEGAR!', '#2b2b3d', '#ffd96b') })); sign.position.set(-8, 14, zb - 20); envGroup.add(sign);
    }
    // sky + light per theme
    sky.material.uniforms.a.value.setRGB(...th.skyA); sky.material.uniforms.b.value.setRGB(...th.skyB); sky.material.uniforms.c.value.setRGB(...th.skyC);
    scene.fog.color.setHex(th.fog); hemi.intensity = th.hemi; sun.intensity = th.sun;
    renderer.shadowMap.needsUpdate = true;
  }

  /* ---------- aim line ---------- */
  function buildAim() {
    aimGroup = new THREE.Group(); scene.add(aimGroup);
    const m = basic(0x3fe07a, { transparent: true, opacity: 0.9, depthWrite: false });
    for (let i = 0; i < 60; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.035, 10), m); d.rotation.x = -Math.PI / 2; aimGroup.add(d); }
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 3), basic(0xffffff)); arrow.rotation.x = -Math.PI / 2; aimGroup.userData.arrow = arrow; aimGroup.add(arrow);
  }
  function showAim(pts, on) {
    aimGroup.visible = !!on; if (!on) return;
    const dots = aimGroup.children.filter((c) => c.geometry && c.geometry.type === 'CircleGeometry');
    dots.forEach((d, i) => { const p = pts[i]; d.visible = !!p; if (p) d.position.set(p[0], 0.012, p[1]); });
    const last = pts[Math.min(pts.length, dots.length) - 1]; if (last) { aimGroup.userData.arrow.position.set(last[0], 0.03, last[1] - 0.15); }
  }

  /* ---------- particles ---------- */
  const partGeo = new THREE.SphereGeometry(1, 8, 6);
  /* particle meshes are reused (no new material per particle), so a roll does not stutter on phones */
  const pool = { p: [], t: [] };
  function pmesh(kind, col, op, dw) {
    const m = pool[kind].pop() || new THREE.Mesh(partGeo, basic(col, { transparent: true, opacity: op, depthWrite: dw }));
    m.material.color.set(col); m.material.opacity = op; m.rotation.set(0, 0, 0); m.userData.kind = kind; return m;
  }
  function pfree(m) { scene.remove(m); const k = m.userData.kind; if (k && pool[k].length < 200) pool[k].push(m); }
  function burst(x, y, z, n, col, sp) {
    for (let i = 0; i < n; i++) { const m = pmesh('p', col, 0.95, true); const r = 0.025 + Math.random() * 0.04; m.scale.setScalar(r); m.position.set(x, y, z); scene.add(m); const a = Math.random() * Math.PI * 2, u = Math.random(); parts.push({ m, vx: Math.cos(a) * sp * u, vy: (0.6 + Math.random()) * sp * 0.8, vz: Math.sin(a) * sp * u - sp * 0.2, life: 0.8 + Math.random() * 0.5 }); }
  }
  function dropTrail(x, z, col) { const m = pmesh('t', col, 0.6, false); m.scale.set(0.06, 0.01, 0.06); m.position.set(x + (Math.random() - 0.5) * 0.04, 0.006, z); scene.add(m); trail.push({ m, life: 1.4 }); }
  function clearFx() { for (const p of [...parts, ...trail]) pfree(p.m); for (const p of confetti) scene.remove(p.m); parts = []; trail = []; confetti = []; }
  function confettiRain() { const cols = [0xffd23f, 0x0a7cff, 0xff5a1f, 0x3fbf3f, 0xff6fa8]; for (let i = 0; i < 120; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.1), basic(cols[i % 5], { side: THREE.DoubleSide })); m.position.set((Math.random() - 0.5) * 3, 2 + Math.random() * 2, S.HEAD_Z + (Math.random() - 0.3) * 3); scene.add(m); confetti.push({ m, vy: -0.8 - Math.random(), r: Math.random() * 6, life: 4 }); } }

  /* ---------- public API ---------- */
  function init(canvas) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    PHONE = matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) <= 600;
    PR_MAX = Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2); pr = PR_MAX; renderer.setPixelRatio(pr);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd6efff, 45, 140);
    cam = new THREE.PerspectiveCamera(42, 1, 0.05, 400);
    hemi = new THREE.HemisphereLight(0xdff4ff, 0x9a8a6a, 0.66); scene.add(hemi);
    sun = new THREE.DirectionalLight(0xffffff, 0.75); sun.position.set(6, 16, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -26, near: 1, far: 60 }); sun.target.position.set(0, 0, -10); scene.add(sun.target); sun.shadow.bias = -0.0006; scene.add(sun);
    sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'uniform vec3 a,b,c;varying vec3 p;void main(){float h=normalize(p).y;vec3 col=mix(a,b,smoothstep(0.0,0.25,h));col=mix(col,c,smoothstep(0.3,0.9,h));gl_FragColor=vec4(col,1.0);}' }));
    scene.add(sky);
    for (let i = 0; i < 9; i++) { const g = new THREE.Group(); const n = 4 + Math.floor(srnd() * 3); for (let j = 0; j < n; j++) { const s = outline(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), toon(0xffffff, 0.15)), 0.06); s.scale.setScalar(2.2 + srnd() * 2); s.position.set((j - n / 2) * 2.6, (srnd() - 0.3) * 1.4, srnd() * 1.5); g.add(s); } g.position.set(-80 + i * 20, 32 + srnd() * 20, -120 - srnd() * 40); scene.add(g); }
    makeShared(); makeBall(); buildAim();
    setTheme('arena');
    resize();
  }
  function setTheme(k) { theme = THEMES[k] ? k : 'arena'; buildLanes(); buildEnv(); rack([]); }

  /* pins: objects from BSim.newRack (or plain standing list) */
  let simPins = [];
  function rack(pins) {
    for (const m of pinMeshes) scene.remove(m); pinMeshes = [];
    simPins = pins;
    for (const p of pins) { const m = makePin(p.n === 5); m.userData.n = p.n; scene.add(m); pinMeshes.push(m); }
    syncPins(); renderer.shadowMap.needsUpdate = true;
  }
  function syncPins() {
    for (let i = 0; i < simPins.length; i++) {
      const p = simPins[i], m = pinMeshes[i];
      if (!p.fx && p.down && (p.vx || p.vz)) { const s = Math.hypot(p.vx, p.vz) || 1; p.fx = p.vx / s; p.fz = p.vz / s; }
      m.position.set(p.x, p.gone ? -0.5 : p.h, p.z);
      const tilt = p.down ? Math.min(1, p.t) * (Math.PI / 2 - 0.06) : 0;
      m.rotation.set(0, 0, 0);
      if (tilt) { const ax = new THREE.Vector3(p.fz || -1, 0, -(p.fx || 0)).normalize(); m.quaternion.setFromAxisAngle(ax, tilt); m.rotateY(p.spinA || 0); p.spinA = (p.spinA || 0) + p.spin * 0.004; m.position.y += 0.06 * Math.sin(tilt); }
    }
  }
  /* sweep fallen pins out (the rake), keep standing ones at their spots */
  function placeBall(x, y, z, r, rollA) { ballG.visible = true; ballG.position.set(x, y + r, z); ballG.scale.setScalar(r); ballMesh.rotation.set(-rollA, Math.PI / 2, 0); }
  function hideBall() { ballG.visible = false; }

  function setCam(px, py, pz, lx, ly, lz, snap) { camPosT.set(px, py, pz); camLookT.set(lx, ly, lz); if (snap) { camPos.copy(camPosT); camLook.copy(camLookT); } }
  function setViewShift(v) { viewShift = v; resize(); }
  function resize() {
    if (!renderer) return;
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false);
    cam.aspect = W / H;
    if (viewShift) cam.setViewOffset(W, H, -W * viewShift, 0, W, H); else cam.clearViewOffset();
    cam.fov = W / H < 1.2 ? 58 : 42; cam.updateProjectionMatrix();
  }
  let last = performance.now(), PHONE = false, PR_MAX = 1, pr = 1, fAcc = 0, fN = 0;
  /* dynamic resolution: drop the pixel ratio a step when frames are slow, raise it back when there is room */
  function adapt(raw) {
    fAcc += raw; fN++; if (fAcc < 1.5) return;
    const avg = fAcc / fN; fAcc = 0; fN = 0; let n = pr;
    if (avg > 1 / 40 && pr > 0.75) n = Math.max(0.75, pr - 0.25); else if (avg < 1 / 57 && pr < PR_MAX) n = Math.min(PR_MAX, pr + 0.25);
    if (n !== pr) { pr = n; renderer.setPixelRatio(pr); resize(); }
  }
  function frame(now) {
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now; if (raw < 0.5) adapt(raw);
    const k = 1 - Math.pow(0.0015, dt);
    camPos.lerp(camPosT, k); camLook.lerp(camLookT, k);
    cam.position.copy(camPos); cam.lookAt(camLook);
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; p.vy -= 6 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; if (p.m.position.y < 0.01) { p.m.position.y = 0.01; p.vy *= -0.3; } p.m.material.opacity = Math.max(0, Math.min(1, p.life * 2)); if (p.life <= 0) { pfree(p.m); parts.splice(i, 1); } }
    for (let i = trail.length - 1; i >= 0; i--) { const p = trail[i]; p.life -= dt; p.m.material.opacity = Math.max(0, p.life * 0.45); if (p.life <= 0) { pfree(p.m); trail.splice(i, 1); } }
    for (let i = confetti.length - 1; i >= 0; i--) { const p = confetti[i]; p.life -= dt; p.m.position.y += p.vy * dt; p.m.rotation.x += p.r * dt; p.m.rotation.y += p.r * 0.7 * dt; if (p.life <= 0 || p.m.position.y < 0) { scene.remove(p.m); confetti.splice(i, 1); } }
    renderer.render(scene, cam);
    return dt;
  }
  function shadowsNow() { renderer.shadowMap.needsUpdate = true; }

  window.BScene = { init, setTheme, rack, syncPins, placeBall, hideBall, setFruit, setCam, setViewShift, resize, frame, showAim, burst, dropTrail, clearFx, confettiRain, shadowsNow, FRUITS, THEMES, get theme() { return theme; } };
})();
