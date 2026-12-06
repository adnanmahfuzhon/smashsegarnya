/* Dayung Segar! — 3D river (Three.js), same toon look as Smash Segar and Strike Segar.
   Own canvas (#c2) and renderer, so the bowling scene stays as it is. Rules live in rowsim.js (window.RSim).
   Exposes window.RScene. Split screen = one render per player view (viewport + scissor). */
(function () {
  const S = window.RSim, INK = 0x12233a;
  const COL = { 1: [0x0a7cff, 0x9fdcff, '#0a7cff'], 2: [0xff5a1f, 0xffd08a, '#ff5a1f'], cpu: [0x1fbf5a, 0xb6ffc0, '#1fbf5a'] };
  const THEMES = {
    kebun: { name: 'Kebun Buah', sky: ['#2b9bff', '#8fd2ff', '#e2f6ff'], fog: 0xcdeeff, w1: 0x0a86cc, w2: 0x35c9e0, hemiG: 0x9ccf7a },
    pantai: { name: 'Pantai Tropis', sky: ['#1f93ff', '#7fd0ff', '#e8fbff'], fog: 0xd2f3ff, w1: 0x0aa6d6, w2: 0x6fe8e0, hemiG: 0xd8c890 },
    kota: { name: 'Kanal Kota', sky: ['#3a8cff', '#9ccfff', '#ffe9cf'], fog: 0xdbe6f5, w1: 0x0b78b8, w2: 0x2aa6c8, hemiG: 0xa0a8b8 }
  };
  let renderer, scene, hemi, sun, W = 1, H = 1, pr = 1, PR_MAX = 1;
  let world = null, track = null, theme = 'kebun', boats = [], chunks = [], items3d = [[], []], rocks3d = [], fx = [], conf = [], podium = null, startLamps = null;
  let waterTex, foamTex, wakeTex, sparkM, viewShift = 0;
  const cams = []; // one smoothed camera per view slot

  /* ---------- helpers ---------- */
  const at = (s, off) => new THREE.Vector3(S.cx(s) + (off || 0), 0, -s);
  const fwd = (s) => at(s + 1).sub(at(s)).normalize();
  const yaw = (s) => { const f = fwd(s); return Math.atan2(-f.x, -f.z); };
  const bankPos = (s, o) => { const c = at(s), f = fwd(s); return new THREE.Vector3(c.x - f.z * o, 0, c.z + f.x * o); };
  function rnd(seed) { let s = seed; return () => ((s = Math.sin(s * 9301 + 49297) * 233280) - Math.floor(s)); }
  let R = rnd(7);
  function tex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
  const grad = (() => { const d = new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const toonC = {};
  function toon(color, rim = 0.3, extra) {
    const k = color + '|' + rim; if (!extra && toonC[k]) return toonC[k];
    const m = new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: grad }, extra || {}));
    if (rim) m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\nfloat rimF=1.0-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.0,1.0);gl_FragColor.rgb+=pow(rimF,2.6)*' + rim.toFixed(2) + ';'); };
    if (!extra) toonC[k] = m; return m;
  }
  const olC = {};
  function ol(mesh, t = 0.03) {
    const k = t.toFixed(3);
    if (!olC[k]) olC[k] = new THREE.ShaderMaterial({ uniforms: { t: { value: t }, c: { value: new THREE.Color(INK) } }, vertexShader: 'uniform float t;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*t,1.0);}', fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.0);}', side: THREE.BackSide });
    mesh.add(new THREE.Mesh(mesh.geometry, olC[k])); mesh.castShadow = true; return mesh;
  }
  const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
  const M = {};
  const mat = (k, c, o) => M[k] || (M[k] = new THREE.MeshPhongMaterial(Object.assign({ color: c, shininess: 40, specular: 0x333333 }, o || {})));
  const outM = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  function mesh(geo, m, o) { o = o || {}; const me = new THREE.Mesh(geo, m); if (o.out) { const q = new THREE.Mesh(geo, outM); q.scale.setScalar(1 + o.out); me.add(q); } return me; }
  const G = {};
  function geos() {
    G.sph = new THREE.SphereGeometry(1, 16, 10); G.sphH = new THREE.SphereGeometry(1, 24, 16); G.sphL = new THREE.SphereGeometry(1, 8, 6);
    G.cyl = new THREE.CylinderGeometry(1, 1, 1, 10); G.ico = new THREE.IcosahedronGeometry(1, 1); G.box = new THREE.BoxGeometry(1, 1, 1); G.cone = new THREE.ConeGeometry(1, 1, 10);
  }

  /* static decor is built as plain meshes into a "chunk" (a stretch of river), then turned into instanced meshes:
     one draw call per part type per chunk, and whole chunks behind or far ahead of a camera are skipped */
  function chunkFor(s) { const i = Math.max(0, Math.floor((s + 80) / 70)); while (chunks.length <= i) chunks.push({ s0: chunks.length * 70 - 80, g: new THREE.Group(), list: [] }); return chunks[i]; }
  function addDecor(obj, s) { obj.updateMatrixWorld(true); chunkFor(s).list.push(obj); }
  function bakeChunks() {
    const tmp = new THREE.Matrix4();
    for (const c of chunks) {
      const buckets = new Map();
      for (const o of c.list) o.traverse((m) => {
        if (!m.isMesh) return;
        if (Array.isArray(m.material) || m.userData.solo) { const q = new THREE.Mesh(m.geometry, m.material); q.matrixAutoUpdate = false; q.matrix.copy(m.matrixWorld); q.castShadow = false; c.g.add(q); return; }
        const k = m.geometry.uuid + m.material.uuid; let b = buckets.get(k); if (!b) buckets.set(k, (b = { geo: m.geometry, mat: m.material, ms: [] })); b.ms.push(m.matrixWorld.clone());
      });
      for (const b of buckets.values()) { const im = new THREE.InstancedMesh(b.geo, b.mat, b.ms.length); b.ms.forEach((mm, i) => im.setMatrixAt(i, mm)); im.frustumCulled = false; c.g.add(im); }
      c.list = []; world.add(c.g);
    }
    void tmp;
  }

  /* ---------- river and banks ---------- */
  function ribbon(s0, s1, step, cols, colorFn, material, yFn) {
    const pos = [], col = [], uv = [], idx = [], n = Math.round((s1 - s0) / step) + 1, cc = new THREE.Color();
    for (let i = 0; i < n; i++) { const s = s0 + i * step, c = at(s), f = fwd(s), nx = -f.z, nz = f.x;
      cols.forEach((o, j) => { pos.push(c.x + nx * o, yFn(o, s, j), c.z + nz * o); cc.set(colorFn(o, s, j)); col.push(cc.r, cc.g, cc.b); uv.push(o / 9, s / 9); }); }
    const m = cols.length; for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const me = new THREE.Mesh(g, material); me.receiveShadow = true; world.add(me); return me;
  }
  let bcols, by;
  function yAt(o) { o = Math.abs(o); for (let j = 1; j < bcols.length; j++) if (o <= bcols[j]) { const t = (o - bcols[j - 1]) / (bcols[j] - bcols[j - 1]); return by[j - 1] + (by[j] - by[j - 1]) * t; } return 9; }

  /* ---------- props (same art as the concept images) ---------- */
  function tree(p, kind, sc) {
    const g = new THREE.Group(); g.position.copy(p); g.scale.setScalar(sc || 1);
    const tr = mesh(G.cyl, mat('trunk', 0x9a6236)); tr.scale.set(0.35, 2.6, 0.35); tr.position.y = 1.3; g.add(tr);
    if (kind === 'orange') { const cr = mesh(G.sph, mat('leafD', 0x3fae4a), { out: 0.05 }); cr.scale.set(2.3, 2.0, 2.3); cr.position.y = 3.7; g.add(cr);
      for (let i = 0; i < 7; i++) { const a = i * 2.4, y = 3.2 + ((i * 37) % 10) / 10 * 1.8, f = mesh(G.sphL, mat('or', 0xff9a1f, { shininess: 90, specular: 0x886644 })); f.scale.setScalar(0.32); f.position.set(Math.cos(a) * 2.05, y, Math.sin(a) * 2.05); g.add(f); } }
    else if (kind === 'pine') { const c = mesh(G.cone, mat('pine', 0x2f9e55), { out: 0.05 }); c.scale.set(1.9, 4.5, 1.9); c.position.y = 4.3; g.add(c); }
    else if (kind === 'palm') { tr.scale.set(0.3, 5, 0.3); tr.position.y = 2.5; tr.rotation.z = 0.12; for (let i = 0; i < 6; i++) { const l = mesh(G.sph, mat('palm', 0x45c24a), { out: 0.06 }); l.scale.set(2.4, 0.18, 0.6); const a = i / 6 * Math.PI * 2; l.position.set(Math.cos(a) * 1.7 + 0.3, 4.9, Math.sin(a) * 1.7); l.rotation.y = -a; l.rotation.z = 0.35 * Math.cos(a) - 0.1; g.add(l); } }
    else { const cr = mesh(G.sph, mat('leaf', 0x5cc94f), { out: 0.05 }); cr.scale.set(2.2, 2.1, 2.2); cr.position.y = 3.8; g.add(cr); const c2 = mesh(G.sph, mat('leaf2', 0x6fd65a), { out: 0.05 }); c2.scale.setScalar(1.4); c2.position.set(1.1, 4.9, 0.5); g.add(c2); }
    return g;
  }
  function bush(p, sc) {
    const g = new THREE.Group(); g.position.copy(p);
    for (let i = 0; i < 3; i++) { const b = mesh(G.sph, mat('bush', 0x4fbd4a), { out: 0.07 }); b.scale.setScalar(sc * (0.7 + i * 0.15)); b.position.set((i - 1) * sc * 0.9, sc * 0.5, 0); g.add(b); }
    const k = Math.floor(R() * 3), fl = mesh(G.sphL, mat('fl' + k, [0xff6fa8, 0xffe14d, 0xffffff][k])); fl.scale.setScalar(0.22 * sc); fl.position.set(0.3, sc * 1.1, 0.6); g.add(fl); return g;
  }
  const umbT = {};
  function umbrella(p, col) {
    const g = new THREE.Group(); g.position.copy(p);
    const pole = mesh(G.cyl, mat('white', 0xffffff)); pole.scale.set(0.08, 3, 0.08); pole.position.y = 1.5; g.add(pole);
    if (!umbT[col]) umbT[col] = new THREE.MeshPhongMaterial({ map: tex(256, 32, (c, w, h) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#ffffff' : col; c.fillRect(i * w / 12, 0, w / 12, h); } }), shininess: 60 });
    if (!G.umb) G.umb = new THREE.ConeGeometry(1.8, 0.8, 12);
    const top = mesh(G.umb, umbT[col], { out: 0.04 }); top.position.y = 3.1; g.add(top);
    const tw = mesh(G.box, mat('towel' + col, new THREE.Color(col).getHex())); tw.scale.set(1.2, 0.05, 2.2); tw.position.set(1.2, 0.05, 0.4); tw.rotation.y = 0.3; g.add(tw); return g;
  }
  const winC = {};
  function winMat(col) { return winC[col] || (winC[col] = new THREE.MeshLambertMaterial({ map: tex(128, 256, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); for (let y = 12; y < h - 10; y += 28) for (let x = 12; x < w - 10; x += 30) { c.fillStyle = '#bfe8ff'; c.fillRect(x, y, 18, 18); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x, y, 6, 18); } }) })); }
  const bCols = ['#ffd9a8', '#ffb3c0', '#bfe3ff', '#fff1a8', '#c9f2c2', '#e7d3ff', '#ffffff'];
  function building(p, ry, w, h, d, i) {
    const g = new THREE.Group(); g.position.copy(p); g.rotation.y = ry; const wm = winMat(bCols[i % bCols.length]);
    const b = mesh(G.box, wm, { out: 0.008 }); b.scale.set(w, h, d); b.position.y = h / 2; g.add(b);
    const rf = mesh(G.box, mat('roofE', 0x12233a)); rf.scale.set(w + 0.6, 0.5, d + 0.6); rf.position.y = h + 0.25; g.add(rf);
    if (i % 3 === 0) { const aw = mesh(G.box, mat('aw' + i % 2, i % 2 ? 0xff5a1f : 0x0a7cff), { out: 0.02 }); aw.scale.set(w * 0.8, 0.3, 1.6); aw.position.set(0, 3.2, d / 2 + 0.8); aw.rotation.x = 0.25; g.add(aw); }
    return g;
  }
  function lamp(p) {
    const g = new THREE.Group(); g.position.copy(p);
    const pl = mesh(G.cyl, mat('lampP', 0x2d3e55), { out: 0.1 }); pl.scale.set(0.12, 5, 0.12); pl.position.y = 2.5; g.add(pl);
    const hd = mesh(G.sph, mat('lampH', 0xfff3a6, { emissive: 0x886611 }), { out: 0.08 }); hd.scale.set(0.45, 0.35, 0.45); hd.position.y = 5.2; g.add(hd); return g;
  }
  let signTex = null;
  function bridge(s) {
    const g = new THREE.Group(); g.position.copy(at(s)); g.rotation.y = yaw(s); const hw = track.half + 5;
    const deck = mesh(G.box, mat('brd', 0xe8dcc0), { out: 0.01 }); deck.scale.set(hw * 2, 1.2, 5); deck.position.y = 7.2; g.add(deck);
    [-1, 1].forEach((z) => { for (let i = -hw + 1; i <= hw - 1; i += 1.5) { const b = mesh(G.cyl, mat('white', 0xffffff)); b.scale.set(0.12, 1, 0.12); b.position.set(i, 8.3, z * 2.3); g.add(b); } const r = mesh(G.box, mat('brR', 0x0a7cff), { out: 0.03 }); r.scale.set(hw * 2, 0.25, 0.25); r.position.set(0, 8.8, z * 2.3); g.add(r); });
    [-1, 1].forEach((sd) => { const p = mesh(G.box, mat('brd', 0xe8dcc0), { out: 0.02 }); p.scale.set(4, 8, 6); p.position.set(sd * (track.half + 2.5), 3.6, 0); g.add(p); });
    if (!signTex) signTex = new THREE.MeshBasicMaterial({ map: tex(512, 80, (c, w, h) => { c.fillStyle = '#ffe14d'; c.fillRect(0, 0, w, h); c.fillStyle = '#12233a'; c.font = 'italic 800 56px Rubik, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SEGAR!', w / 2, h / 2 + 3); }) });
    for (const sd of [1, -1]) { const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6), signTex); sign.userData.solo = 1; sign.position.set(0, 7.2, sd * 2.55); sign.rotation.y = sd > 0 ? 0 : Math.PI; g.add(sign); }
    return g;
  }
  function giant(p, k, sc, ry) {
    const g = new THREE.Group(); g.position.copy(p); g.rotation.y = ry || 0;
    if (k === 'o') { const o = mesh(G.sph, mat('gOr', 0xff9a1f, { shininess: 90, specular: 0xffffff }), { out: 0.03 }); o.scale.setScalar(sc); o.position.y = sc * 0.85; g.add(o); const l = mesh(G.sph, mat('leafD', 0x3fae4a), { out: 0.08 }); l.scale.set(sc * 0.5, sc * 0.12, sc * 0.25); l.position.set(sc * 0.25, sc * 1.8, 0); l.rotation.z = 0.4; g.add(l); }
    else if (k === 'm') {
      if (!G.melR) { G.melR = new THREE.CylinderGeometry(1, 1, 0.5, 24, 1, false, 0, Math.PI); G.melF = new THREE.CylinderGeometry(0.86, 0.86, 0.52, 24, 1, false, 0, Math.PI); }
      const rind = mesh(G.melR, mat('rind', 0x2fa84a), { out: 0.04 }); rind.scale.setScalar(sc); rind.rotation.x = Math.PI / 2; g.add(rind);
      const fl = mesh(G.melF, mat('melon', 0xff4f6a, { shininess: 60 })); fl.scale.setScalar(sc); fl.rotation.x = Math.PI / 2; g.add(fl);
      for (let i = 0; i < 7; i++) { const a = 0.3 + i * 0.4, sd = mesh(G.sphL, mat('seed', 0x2a1d1d)); sd.scale.set(0.06 * sc, 0.1 * sc, 0.06 * sc); sd.position.set(Math.cos(a) * 0.55 * sc, Math.sin(a) * 0.55 * sc, 0.28 * sc); g.add(sd); }
    } else {
      const b = mesh(G.sph, mat('straw', 0xff3b5c, { shininess: 90, specular: 0xffffff }), { out: 0.04 }); b.scale.set(sc, sc * 1.15, sc); b.position.y = sc * 1.1; g.add(b);
      const t = mesh(G.cone, mat('straw', 0xff3b5c)); t.scale.set(sc * 0.95, sc * 0.9, sc * 0.95); t.rotation.x = Math.PI; t.position.y = sc * 0.25; g.add(t);
      for (let i = 0; i < 5; i++) { const l = mesh(G.sph, mat('leafD', 0x3fae4a), { out: 0.08 }); l.scale.set(sc * 0.45, sc * 0.1, sc * 0.2); const a = i / 5 * 6.28; l.position.set(Math.cos(a) * sc * 0.35, sc * 2.2, Math.sin(a) * sc * 0.35); l.rotation.y = -a; l.rotation.z = -0.3; g.add(l); }
      for (let i = 0; i < 12; i++) { const a = i * 2.3, y = 0.6 + ((i * 7) % 10) / 10 * 1.2, sd = mesh(G.sphL, mat('sseed', 0xffe14d)); sd.scale.setScalar(0.07 * sc); sd.position.set(Math.cos(a) * sc, sc * y, Math.sin(a) * sc); g.add(sd); }
    }
    return g;
  }
  function bannerTex(label) {
    return tex(1024, 128, (c, w, h) => {
      if (label === 'FINISH') { for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#12233a' : '#ffffff'; c.fillRect(x * 32, y * 32, 32, 32); } c.fillStyle = '#ffe14d'; c.fillRect(280, 8, 464, 112); c.strokeStyle = '#12233a'; c.lineWidth = 8; c.strokeRect(280, 8, 464, 112); }
      else { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#0a7cff'); gr.addColorStop(1, '#19b6c9'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }
      c.fillStyle = label === 'FINISH' ? '#12233a' : '#ffffff'; c.font = 'italic 800 92px Rubik, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, w / 2, h / 2 + 6);
    });
  }
  const pillM = {};
  function arch(s, label, lamps) {
    const g = new THREE.Group(); g.position.copy(at(s)); g.rotation.y = yaw(s); const hw = track.half + 2;
    if (!pillM.m) pillM.m = new THREE.MeshPhongMaterial({ map: tex(64, 256, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#0a7cff'; c.fillRect(0, i * 32, w, 32); } }), shininess: 80 });
    [-1, 1].forEach((sd) => { const pl = mesh(G.cyl, pillM.m, { out: 0.05 }); pl.scale.set(0.7, 12, 0.7); pl.position.set(sd * hw, 6, 0); g.add(pl); const fl = mesh(G.sph, mat('gOr', 0xff9a1f), { out: 0.06 }); fl.scale.setScalar(1.1); fl.position.set(sd * hw, 12.6, 0); g.add(fl); });
    const side = mat('bnS', 0x0a7cff), bt = new THREE.MeshPhongMaterial({ map: bannerTex(label) });
    const bn = mesh(new THREE.BoxGeometry(hw * 2 + 1, 3.2, 0.6), [side, side, side, side, bt, bt], { out: 0.02 }); bn.position.y = 10.6; g.add(bn);
    if (lamps) {
      const box = mesh(new THREE.BoxGeometry(6.6, 2.2, 0.8), mat('lampBox', 0x1b2b40), { out: 0.04 }); box.position.set(0, 7.9, 0); g.add(box);
      startLamps = [0, 1, 2].map((i) => { const l = new THREE.Mesh(G.sph, new THREE.MeshBasicMaterial({ color: 0x3a3f46 })); l.scale.setScalar(0.75); l.position.set((i - 1) * 2.1, 7.9, 0.45); g.add(l); const l2 = l.clone(); l2.position.z = -0.45; g.add(l2); return [l, l2]; });
    }
    world.add(g); return g;
  }
  function stands(s, sd, len) {
    const g = new THREE.Group(), o = sd * (track.half + 7), p = bankPos(s, o); p.y = yAt(o); g.position.copy(p); g.rotation.y = yaw(s) + (sd > 0 ? Math.PI / 2 : -Math.PI / 2); // front row at the water, rows climb away from it
    const cols = [0x0a7cff, 0xff5a1f, 0xffd23f, 0x1fbf5a, 0xff5a8a, 0xffffff, 0x8a3fd6];
    for (let r = 0; r < 4; r++) {
      const st = mesh(G.box, mat('stand', 0xe8f1f8), { out: 0.01 }); st.scale.set(len, 1, 2); st.position.set(0, r + 0.5, r * 2); g.add(st);
      for (let i = 0; i < len / 1.1; i++) { if (R() < 0.15) continue; const ci = Math.floor(R() * cols.length); const bd = mesh(G.cyl, mat('fan' + ci, cols[ci])); bd.scale.set(0.32, 0.8, 0.28); bd.position.set(-len / 2 + 0.6 + i * 1.1, r + 1.4, r * 2); g.add(bd);
        const hd = mesh(G.sphL, mat('skin' + (i % 3), [0xf5c49a, 0xd99a6c, 0xa86a45][i % 3])); hd.scale.setScalar(0.27); hd.position.set(-len / 2 + 0.6 + i * 1.1, r + 2.05, r * 2); g.add(hd); }
    }
    const roof = mesh(G.box, mat('roof', 0xff5a1f), { out: 0.01 }); roof.scale.set(len + 2, 0.4, 9); roof.position.set(0, 7.5, 4); g.add(roof);
    [-1, 1].forEach((e) => { const pl = mesh(G.cyl, mat('white', 0xffffff)); pl.scale.set(0.25, 7.5, 0.25); pl.position.set(e * (len / 2 + 0.5), 3.75, 8); g.add(pl); });
    addDecor(g, s);
  }
  function bunting(s, h) {
    const g = new THREE.Group(), a = at(s, -track.half - 2), b = at(s, track.half + 2), n = 18; if (!G.flag) G.flag = new THREE.ConeGeometry(0.45, 1, 3);
    for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y = (h || 8.5) - Math.sin(t * Math.PI) * 1.2 - 0.6; const f = new THREE.Mesh(G.flag, mat('bf' + (i % 4), [0x0a7cff, 0xff5a1f, 0xffd23f, 0x1fbf5a][i % 4])); f.position.copy(p); f.rotation.x = Math.PI; f.rotation.y = yaw(s); g.add(f); }
    addDecor(g, s);
  }

  /* ---------- pickups and rocks ---------- */
  let bottleParts = null;
  function bottle(pink) {
    if (!bottleParts) {
      const prof = [[0, 0], [0.62, 0], [0.7, 0.15], [0.7, 1.5], [0.6, 1.75], [0.32, 2.05], [0.28, 2.3], [0, 2.3]].map((a) => new THREE.Vector2(a[0], a[1]));
      const lbl = (p) => new THREE.MeshPhongMaterial({ map: tex(512, 128, (c, w, h) => { c.fillStyle = p ? '#ff9a1f' : '#0a7cff'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'italic 800 70px Rubik, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p ? 'RASA ★' : 'SEGAR', w / 2, h / 2 + 4); }), shininess: 80 });
      bottleParts = { body: new THREE.LatheGeometry(prof, 20), water: new THREE.CylinderGeometry(0.6, 0.6, 1.1, 18), lb: new THREE.CylinderGeometry(0.715, 0.715, 0.55, 20, 1, true), ring: new THREE.TorusGeometry(1.5, 0.14, 8, 32), disc: new THREE.CircleGeometry(1.5, 32),
        m: [0, 1].map((p) => ({ body: new THREE.MeshPhongMaterial({ color: p ? 0xffc3d8 : 0xbfeeff, transparent: true, opacity: 0.85, shininess: 150, specular: 0xffffff }), water: new THREE.MeshPhongMaterial({ color: p ? 0xff5a8a : 0x29b6f6, shininess: 120, specular: 0xffffff }), lb: lbl(p),
          cap: mat(p ? 'capP' : 'capB', p ? 0xff3b7a : 0x0a7cff, { shininess: 90 }), ring: basic(p ? 0xff7aa8 : 0xffe14d, { transparent: true, opacity: 0.9 }), disc: basic(p ? 0xff9ac0 : 0xfff3a0, { transparent: true, opacity: 0.35, depthWrite: false }) })) };
    }
    const B = bottleParts, m = B.m[pink ? 1 : 0], g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
    inner.add(mesh(B.body, m.body, { out: 0.05 }));
    const w = mesh(B.water, m.water); w.position.y = 0.65; inner.add(w);
    const lb = mesh(B.lb, m.lb); lb.position.y = 1.0; inner.add(lb);
    const cap = mesh(G.cyl, m.cap, { out: 0.08 }); cap.scale.set(0.34, 0.3, 0.34); cap.position.y = 2.42; inner.add(cap);
    inner.children.forEach((c) => { c.castShadow = true; });
    const ring = new THREE.Mesh(B.ring, m.ring); ring.rotation.x = Math.PI / 2; ring.position.y = 0.26; g.add(ring);
    const disc = new THREE.Mesh(B.disc, m.disc); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.25; g.add(disc);
    for (let i = 0; i < 4; i++) { const sp = new THREE.Sprite(sparkM); const a = i / 4 * 6.28; sp.position.set(Math.cos(a) * 1.3, 1 + i * 0.4, Math.sin(a) * 1.3); sp.scale.setScalar(0.6); g.add(sp); }
    g.scale.setScalar(pink ? 1.35 : 1.15); g.userData.inner = inner; return g;
  }
  function fruit(kind) {
    const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
    if (kind === 'jeruk') { const o = mesh(G.sphH, mat('or2', 0xff9a1f, { shininess: 110, specular: 0xffffff }), { out: 0.07 }); o.scale.setScalar(0.75); o.position.y = 0.55; inner.add(o); const l = mesh(G.sph, mat('leafD', 0x3fae4a), { out: 0.1 }); l.scale.set(0.32, 0.08, 0.16); l.position.set(0.15, 1.3, 0); inner.add(l); }
    else if (kind === 'anggur') { [[0, 0, 0], [0.5, 0, 0], [0.25, 0.45, 0], [-0.25, 0.4, 0.1], [0.1, -0.4, 0.1], [0.55, -0.4, 0], [-0.3, -0.1, 0.3]].forEach((a) => { const b = mesh(G.sph, mat('grape', 0x8a3fd6, { shininess: 120, specular: 0xffffff }), { out: 0.08 }); b.scale.setScalar(0.36); b.position.set(a[0] - 0.2, a[1] + 0.9, a[2]); inner.add(b); }); }
    else { const b = mesh(G.sphH, mat('straw', 0xff3b5c, { shininess: 90, specular: 0xffffff }), { out: 0.07 }); b.scale.set(0.6, 0.7, 0.6); b.position.y = 0.8; inner.add(b); const t = mesh(G.cone, mat('straw', 0xff3b5c)); t.scale.set(0.58, 0.6, 0.58); t.rotation.x = Math.PI; t.position.y = 0.3; inner.add(t); const l = mesh(G.sph, mat('leafD', 0x3fae4a), { out: 0.1 }); l.scale.set(0.4, 0.08, 0.4); l.position.y = 1.45; inner.add(l); }
    if (!G.fring) G.fring = new THREE.RingGeometry(0.9, 1.15, 28);
    const rg = new THREE.Mesh(G.fring, basic(0xffffff, { transparent: true, opacity: 0.7, depthWrite: false })); rg.rotation.x = -Math.PI / 2; rg.position.y = 0.06; g.add(rg);
    g.userData.inner = inner; return g;
  }
  function rock(sc) {
    const g = new THREE.Group();
    const r = mesh(G.ico, mat('rock', 0x6f7d8e, { flatShading: true, shininess: 10 }), { out: 0.05 }); r.scale.set(1.8 * sc, 1.3 * sc, 1.5 * sc); r.rotation.set(0.3, 1, 0.2); r.position.y = 0.3; r.castShadow = true; g.add(r);
    const t = mesh(G.ico, mat('rockT', 0x95a3b3, { flatShading: true, shininess: 10 })); t.scale.set(1.1 * sc, 0.6 * sc, sc); t.position.y = 1.2 * sc; t.rotation.set(0.5, 0.2, 0); g.add(t);
    if (!G.rf) G.rf = new THREE.RingGeometry(1.7, 2.6, 24);
    const f = new THREE.Mesh(G.rf, new THREE.MeshBasicMaterial({ map: foamTex, color: 0xffffff, transparent: true, depthWrite: false })); f.scale.setScalar(sc); f.rotation.x = -Math.PI / 2; f.position.y = 0.06; g.add(f);
    return g;
  }

  /* ---------- the paddler: round water-ball mascot "Bola Air" (concept option B) ---------- */
  function faceOn(g, pos, sad) {
    const eyeW = basic(0xffffff), pup = basic(INK), f = new THREE.Group(); f.position.copy(pos); g.add(f);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), eyeW); e.scale.set(0.085, 0.11, 0.05); e.position.set(s * 0.13, 0.06, 0); ol(e, 0.25); f.add(e);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), pup); p.position.set(s * 0.12, 0.05, 0.04); f.add(p);
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 4), eyeW); sh.position.set(s * 0.11 + 0.01, 0.08, 0.08); f.add(sh);
      const ck = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), basic(0xff7aa2, { transparent: true, opacity: 0.75 })); ck.scale.set(0.06, 0.035, 0.02); ck.position.set(s * 0.24, -0.08, -0.01); f.add(ck);
      if (sad) { const br = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.026, 0.02), pup); br.position.set(s * 0.13, 0.2, 0.01); br.rotation.z = -s * 0.42; f.add(br); }
    }
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14, Math.PI), pup); m.rotation.z = sad ? 0 : Math.PI; m.position.set(0, sad ? -0.14 : -0.1, 0.01); f.add(m);
    if (sad) { const tear = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), basic(0x9fe4ff, { transparent: true, opacity: 0.95 })); tear.scale.y = 1.4; tear.position.set(0.13, -0.04, 0.05); f.add(tear); }
    return f;
  }
  function numDecal(n) { return new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ transparent: true, map: tex(128, 128, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 58, 0, 7); c.fill(); c.lineWidth = 8; c.strokeStyle = '#12233a'; c.stroke(); c.fillStyle = '#12233a'; c.font = 'italic 800 78px Rubik, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 64, 68); }) })); }
  function charB(color, o) {
    o = o || {}; const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
    const body = ol(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), toon(color, 0.42)), 0.035 / 0.55); body.scale.set(0.56, 0.52, 0.56); body.position.y = 0.55; g.add(body);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), basic(0xffffff, { transparent: true, opacity: 0.85 })); gl.scale.set(0.07, 0.14, 0.04); gl.position.set(-0.32, 0.78, 0.36); gl.rotation.set(0, -0.7, 0.5); g.add(gl);
    const gl2 = gl.clone(); gl2.position.set(0.32, 0.78, -0.36); gl2.rotation.set(0, Math.PI - 0.7, 0.5); g.add(gl2);
    const curl = ol(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.05, 10, 20, Math.PI * 1.5), toon(color, 0.4)), 0.02); curl.position.set(0.02, 1.12, 0); curl.rotation.z = 0.6; g.add(curl);
    const drop = ol(new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), toon(color, 0.4)), 0.02); drop.position.set(-0.16, 1.2, 0); g.add(drop);
    const hb = ol(new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.055, 10, 36), toon(0xffffff, 0.3)), 0.015); hb.rotation.x = Math.PI / 2; hb.position.y = 0.82; g.add(hb);
    const hb2 = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.02, 6, 36), toon(0xffd23f, 0.2)); hb2.rotation.x = Math.PI / 2; hb2.position.y = 0.82; g.add(hb2);
    [-1, 1].forEach((s) => { const t = ol(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.1), toon(0xffffff, 0.2)), 0.02); t.position.set(s * 0.08, 0.72, -0.56); t.rotation.z = s * 0.5; g.add(t); });
    faceOn(g, new THREE.Vector3(0, 0.58, 0.5), o.sad);
    if (o.num) { const d = numDecal(o.num); d.position.set(0, 0.45, -0.55); d.rotation.y = Math.PI; g.add(d); }
    if (o.feet) { const footM = toon(new THREE.Color(color).multiplyScalar(0.78).getHex(), 0.2); for (const s of [-1, 1]) { const f = ol(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), footM), 0.25); f.scale.set(0.15, 0.08, 0.21); f.position.set(s * 0.18, 0.05, 0.06); root.add(f); } }
    return { root, bodyG: g };
  }
  function paddle(color, light, len) {
    len = len || 1.9; const pad = new THREE.Group();
    const shaft = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 10), toon(INK, 0.2)), 0.012); shaft.rotation.z = Math.PI / 2; pad.add(shaft);
    [-1, 1].forEach((sd) => { const bl = ol(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), toon(sd < 0 ? color : 0xffffff, 0.4)), 0.02); bl.scale.set(0.26, 0.13, 0.035); bl.position.x = sd * (len / 2 + 0.18); pad.add(bl);
      const hd = ol(new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), toon(light, 0.3)), 0.025); hd.position.x = sd * 0.34; pad.add(hd); });
    return pad;
  }
  function tagSprite(txt, col) {
    const t = tex(256, 96, (c, w, h) => { c.fillStyle = col; c.strokeStyle = '#12233a'; c.lineWidth = 8; c.beginPath(); if (c.roundRect) c.roundRect(8, 8, w - 16, h - 30, 30); else c.rect(8, 8, w - 16, h - 30); c.fill(); c.stroke(); c.beginPath(); c.moveTo(w / 2 - 16, h - 24); c.lineTo(w / 2, h - 6); c.lineTo(w / 2 + 16, h - 24); c.fill(); c.fillStyle = '#fff'; c.font = 'italic 800 46px Rubik, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, h / 2 - 8); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(3.2, 1.2, 1); s.renderOrder = 10; return s;
  }
  let splashG = null;
  function kayak(key, label) {
    const [color, light, css] = COL[key] || COL[1], g = new THREE.Group(), k = new THREE.Group(); g.add(k);
    const hull = ol(new THREE.Mesh(G.sphH, toon(color, 0.45)), 0.03); hull.scale.set(0.95, 0.42, 3.7); hull.position.y = 0.12; k.add(hull);
    const deck = new THREE.Mesh(G.sphH, toon(0xffffff, 0.3)); deck.scale.set(0.5, 0.3, 3.1); deck.position.y = 0.3; k.add(deck);
    const gl = new THREE.Mesh(G.sph, basic(0xffffff, { transparent: true, opacity: 0.6 })); gl.scale.set(0.1, 0.05, 1.6); gl.position.set(-0.55, 0.38, -1.2); k.add(gl);
    const rim = ol(new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.1, 10, 28), toon(0x1b2b40, 0.2)), 0.02); rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1.4, 1); rim.position.set(0, 0.52, 0.2); k.add(rim);
    const C = charB(color, { num: label === 'CPU' ? 'C' : label.slice(1) }); C.root.scale.setScalar(1.75); C.root.position.set(0, -0.05, 0.2); C.root.rotation.y = Math.PI; k.add(C.root);
    const pad = paddle(color, light); pad.position.set(0, 0.72, 0.42); C.root.add(pad);
    const wk = new THREE.Mesh(new THREE.PlaneGeometry(5, 12), new THREE.MeshBasicMaterial({ map: wakeTex, transparent: true, depthWrite: false })); wk.rotation.x = -Math.PI / 2; wk.position.set(0, 0.06, 5.8); g.add(wk);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.6, 32), new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, depthWrite: false, opacity: 0.9 })); ring.rotation.x = -Math.PI / 2; ring.scale.set(1.1, 3.5, 1); ring.position.y = 0.05; g.add(ring);
    const tag = tagSprite(label, css); tag.position.y = 3.6; if (label === 'CPU') tag.scale.set(3.6, 1.35, 1); g.add(tag);
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 14), new THREE.MeshBasicMaterial({ color: 0xff7aa8, transparent: true, opacity: 0, depthWrite: false })); trail.rotation.x = -Math.PI / 2; trail.position.set(0, 0.09, 8); g.add(trail);
    world.add(g);
    return { g, k, C, pad, wk, tag, trail, key, padA: 0, bob: Math.random() * 6, lastPadT: 9 };
  }

  /* ---------- effects ---------- */
  function splash(p, n, col, up) {
    if (!splashG) splashG = new THREE.SphereGeometry(1, 8, 6);
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(splashG, new THREE.MeshPhongMaterial({ color: col || 0xffffff, transparent: true, opacity: 0.95, shininess: 100 })); const sc = 0.08 + Math.random() * 0.14; m.scale.setScalar(sc); m.position.copy(p); scene.add(m);
      fx.push({ m, vx: (Math.random() - 0.5) * 3, vy: (up || 2.5) + Math.random() * 2.5, vz: (Math.random() - 0.5) * 3, life: 0.8 + Math.random() * 0.4 }); }
  }
  function confetti(center, n, spread) {
    const cols = [0x0a7cff, 0xff5a1f, 0xffd23f, 0x1fbf5a, 0xff5a8a, 0xffffff]; if (!G.conf) G.conf = new THREE.PlaneGeometry(0.35, 0.6);
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(G.conf, basic(cols[i % cols.length], { side: THREE.DoubleSide })); m.position.set(center.x + (Math.random() - 0.5) * spread, center.y + Math.random() * 10, center.z + (Math.random() - 0.5) * spread); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); scene.add(m); conf.push({ m, vy: -1.5 - Math.random() * 1.5, r: (Math.random() - 0.5) * 6, life: 7 }); }
  }

  /* ---------- build a track ---------- */
  function build(themeKey, tr) {
    theme = THEMES[themeKey] ? themeKey : 'kebun'; track = tr; R = rnd(7);
    if (world) { scene.remove(world); world.traverse((o) => { if (o.geometry && !Object.values(G).includes(o.geometry) && !(bottleParts && Object.values(bottleParts).includes(o.geometry))) o.geometry.dispose(); }); }
    clearFx(); world = new THREE.Group(); scene.add(world); chunks = []; items3d = [[], []]; rocks3d = []; boats = []; podium = null; startLamps = null;
    const th = THEMES[theme], h = tr.half, S0 = -80, S1 = tr.L + 140;
    scene.fog.color.setHex(th.fog); hemi.groundColor.setHex(th.hemiG);
    scene.background = tex(4, 512, (g, w, hh) => { const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.55, th.sky[1]); gr.addColorStop(1, th.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, w, hh); });
    // water
    const wcols = []; for (let o = -h - 1; o <= h + 1; o += 1.5) wcols.push(o);
    const c1 = new THREE.Color(th.w1), c2 = new THREE.Color(th.w2), tmp = new THREE.Color();
    ribbon(S0, S1, 2, wcols, (o) => tmp.copy(c1).lerp(c2, Math.pow(Math.min(1, Math.abs(o) / h), 1.6)).getHex(), new THREE.MeshLambertMaterial({ map: waterTex, vertexColors: true }), () => 0);
    // banks
    bcols = [h - 0.8, h + 0.4, h + 1.6, h + 3, h + 5.5, h + 10, h + 19, h + 37, h + 67, h + 117, h + 207];
    by = theme === 'kota' ? [-0.8, 2.6, 2.6, 2.6, 2.6, 2.6, 2.6, 2.7, 3, 5, 9] : theme === 'pantai' ? [-0.8, 0, 0.2, 0.35, 0.5, 0.6, 0.8, 1.2, 2.2, 5, 9] : [-0.8, 0.05, 0.45, 0.75, 0.95, 1.1, 1.3, 1.7, 2.6, 5, 9];
    const bc = theme === 'kota' ? [0xb9a78a, 0xe8dcc0, 0xeef1f4, 0xeef1f4, 0x8d99a6, 0x8d99a6, 0xdfe4ea, 0xcfd6de, 0xbfc8d2, 0xa3e07f, 0xb2e48e] : theme === 'pantai' ? [0xf6e2ae, 0xf9e8bb, 0xfbecc4, 0xfbecc4, 0xf8e6b6, 0xf3dda4, 0xd6e58c, 0x9edc6a, 0x97de72, 0xa3e07f, 0xb2e48e] : [0xf2d9a0, 0xf4dfab, 0xb9e27a, 0x86d65c, 0x7bd052, 0x74ca4c, 0x7fd457, 0x8bd963, 0x97de72, 0xa3e07f, 0xb2e48e];
    const bankM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    [-1, 1].forEach((sd) => ribbon(S0, S1, 3, bcols.map((o) => o * sd), (o, s, j) => { const c = new THREE.Color(bc[j]); if (j >= 3) { const n = Math.sin(s * 0.11 + j) * 0.5 + 0.5; c.offsetHSL(0, 0, (n - 0.5) * 0.05); } return c.getHex(); }, bankM, (o, s, j) => by[j] + (j > 6 ? Math.sin(s / 40 + j) * 1.5 : 0)));
    const foamM = new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, depthWrite: false, vertexColors: true });
    [-1, 1].forEach((sd) => ribbon(S0, S1, 2, [sd * (h - 1.4), sd * (h - 0.2)], () => 0xffffff, foamM, () => 0.04));
    // decor per theme
    const put = (obj, s) => addDecor(obj, s);
    const shoreRock = (s, sd) => { const o = sd * (h - 0.4 + R() * 0.6), p = bankPos(s, o); const r = mesh(G.ico, mat('rockB', 0x9aa8b8, { flatShading: true }), { out: 0.05 }); r.scale.set(1.2, 0.8, 1).multiplyScalar(0.6 + R() * 0.6); r.position.copy(p); r.position.y = 0.1; r.rotation.set(R(), R(), R()); put(r, s); };
    if (theme === 'kebun') for (let s = S0; s < S1; s += 6.5) [-1, 1].forEach((sd) => {
      const o = sd * (h + 4 + R() * 6), p = bankPos(s + R() * 3, o); p.y = yAt(o) - 0.1; const k = R(); put(tree(p, k < 0.35 ? 'orange' : k < 0.55 ? 'pine' : k < 0.7 ? 'palm' : 'round', 0.8 + R() * 0.5), s);
      const o2 = sd * (h + 14 + R() * 30), p2 = bankPos(s + R() * 4, o2); p2.y = yAt(o2) - 0.1; put(tree(p2, R() < 0.4 ? 'orange' : R() < 0.5 ? 'pine' : 'round', 1 + R() * 0.7), s);
      if (R() < 0.5) { const o3 = sd * (h + 1.6 + R() * 1.5), p3 = bankPos(s + R() * 4, o3); p3.y = yAt(o3); put(bush(p3, 0.7 + R() * 0.4), s); }
      if (R() < 0.3) shoreRock(s + R() * 4, sd);
    });
    if (theme === 'pantai') for (let s = S0; s < S1; s += 7) [-1, 1].forEach((sd) => {
      const o = sd * (h + 6 + R() * 5), p = bankPos(s + R() * 3, o); p.y = yAt(o) - 0.1; put(tree(p, 'palm', 1 + R() * 0.4), s);
      if (R() < 0.45) { const o3 = sd * (h + 1.8 + R() * 3), p3 = bankPos(s + R() * 4, o3); p3.y = yAt(o3); put(umbrella(p3, ['#ff5a1f', '#0a7cff', '#ff5a8a', '#1fbf5a', '#ffc21f'][Math.floor(R() * 5)]), s); }
      const o2 = sd * (h + 21 + R() * 25), p2 = bankPos(s + R() * 4, o2); p2.y = yAt(o2) - 0.1; put(tree(p2, R() < 0.6 ? 'palm' : 'round', 1 + R() * 0.6), s);
      if (R() < 0.25) shoreRock(s + R() * 4, sd);
    });
    if (theme === 'kota') {
      let bi = 0;
      for (let s = S0; s < S1; s += 11) [-1, 1].forEach((sd) => {
        const pl = bankPos(s, sd * (h + 2)); pl.y = 2.6; put(lamp(pl), s);
        if (R() < 0.6) { const pt = bankPos(s + 5, sd * (h + 6.5)); pt.y = 2.6; put(tree(pt, 'round', 0.8), s); }
        const w = 8 + R() * 6, hh = 10 + R() * 26, pb = bankPos(s + R() * 2, sd * (h + 17 + R() * 4)); pb.y = 2.6; put(building(pb, yaw(s) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2), w, hh, 9, bi++), s);
        if (R() < 0.5) { const pb2 = bankPos(s + 5, sd * (h + 35 + R() * 10)); pb2.y = 2.6; put(building(pb2, yaw(s) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2), 10, 20 + R() * 30, 10, bi++), s); }
      });
      [0.24, 0.5, 0.76].forEach((f) => { const s = Math.round(tr.L * f); put(bridge(s), s); });
    } else {
      for (let s = 60, i = 0; s < tr.L + 60; s += 70 + R() * 40, i++) { const sd = i % 2 ? 1 : -1, o = sd * (h + 8), p = bankPos(s, o); p.y = yAt(o); const k = 'oms'[i % 3]; put(giant(p, k, k === 'm' ? 4 : k === 'o' ? 3.2 : 2.6, yaw(s) + (sd > 0 ? -1 : 1) * 1.1), s); }
    }
    // hills and clouds
    for (let i = 0; i < 46; i++) { const s = S0 + i * 17; [-1, 1].forEach((sd) => { const o = sd * (h + 137 + R() * 120), p = bankPos(s, o), hl = new THREE.Mesh(G.sph, new THREE.MeshLambertMaterial({ color: new THREE.Color(0x7cc95a).offsetHSL(R() * 0.04, 0, R() * 0.08) })); hl.scale.set(40 + R() * 40, 18 + R() * 30, 40 + R() * 30); hl.position.set(p.x, -4, p.z); hl.userData.solo = 1; put(hl, s); }); }
    const cloudM = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xbfdfff, emissiveIntensity: 0.45, fog: false });
    for (let i = 0; i < 26; i++) { const g = new THREE.Group(), s = S0 + R() * (S1 - S0) + 120, p = bankPos(s, (R() - 0.5) * 500); g.position.set(p.x, 70 + R() * 50, p.z); for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(G.sphL, cloudM); c.scale.set(10 + R() * 8, 6 + R() * 4, 8 + R() * 6); c.position.set((k - 2) * 9, R() * 4, R() * 6); g.add(c); } put(g, Math.max(S0, s - 150)); }
    // lane divider buoys
    if (!G.buoy) G.buoy = new THREE.SphereGeometry(1, 12, 8);
    for (let s = -10; s < tr.L + 30; s += 2.6) { const i = Math.round(s / 2.6) % 2, b = mesh(G.buoy, mat(i ? 'buoyW' : 'buoyY', i ? 0xffffff : 0xffd23f, { shininess: 100, specular: 0xffffff }), { out: 0.12 }); b.scale.set(0.42, 0.32, 0.42); b.position.copy(at(s)); b.position.y = 0.12; put(b, s); }
    // start / finish
    arch(8, 'START', true); arch(tr.L, 'FINISH');
    stands(4, -1, 30); stands(4, 1, 30); stands(tr.L + 6, -1, 40); stands(tr.L + 6, 1, 40); bunting(tr.L - 10); bunting(tr.L - 25);
    const line = (s, op) => { const fl = new THREE.Mesh(new THREE.PlaneGeometry(h * 2 + 2, 2.2), new THREE.MeshBasicMaterial({ map: tex(512, 40, (c) => { for (let x = 0; x < 26; x++) for (let y = 0; y < 2; y++) { c.fillStyle = (x + y) % 2 ? '#12233a' : '#fff'; c.fillRect(x * 20, y * 20, 20, 20); } }), transparent: true, opacity: op })); fl.position.copy(at(s)); fl.position.y = 0.08; fl.rotation.x = -Math.PI / 2; fl.rotation.z = yaw(s); world.add(fl); };
    line(tr.L, 0.85); line(1.5, 0.6);
    bakeChunks();
    // rocks and pickups, in both lanes
    const lc = tr.lane.c;
    for (const r of tr.rocks) for (const lane of [-1, 1]) { const g = rock(r.r / 1.25); g.position.copy(at(r.s, lane * lc + r.x)); g.rotation.y = r.id * 1.7; world.add(g); rocks3d.push({ g, s: r.s }); }
    for (const it of tr.items) [-1, 1].forEach((lane, li) => { const g = it.k === 'fruit' ? fruit(it.f) : bottle(it.k === 'pink'); g.position.copy(at(it.s, lane * lc + it.x)); g.rotation.y = yaw(it.s); g.userData.s = it.s; g.userData.ph = it.id * 0.7; g.userData.sc0 = g.scale.x; world.add(g); items3d[li][it.id] = g; });
    setLights(0);
  }

  function setLights(n) { // start lamps: 0 = all off, 1..3 red count, 4 = green
    if (!startLamps) return;
    startLamps.forEach((pair, i) => pair.forEach((l) => l.material.color.setHex(n === 4 ? 0x3fe07a : i < n ? 0xff3b3b : 0x3a3f46)));
  }
  function take(laneIdx, id) { const g = items3d[laneIdx] && items3d[laneIdx][id]; if (!g || g.userData.gone) return; g.userData.gone = 1; g.userData.pop = 0.35; const p = g.position.clone(); p.y += 1; splash(p, 10, g.userData.inner && g.children.length > 3 ? 0xffe14d : 0xffffff, 3); }
  function resetItems() { for (const L of items3d) for (const g of Object.values(L)) { g.userData.gone = 0; g.userData.pop = 0; g.visible = true; g.scale.setScalar(g.userData.sc0); } }

  /* boats: list of { key: 1 | 2 | 'cpu', label: 'P1' ... } */
  function setBoats(list) { for (const b of boats) world.remove(b.g); boats = list.map((b) => kayak(b.key, b.label)); }
  /* place boat i from sim state {lane,s,x,v,padS,padT,boostT,stunT,fin} */
  function place(i, st, dt) {
    const b = boats[i]; if (!b) return;
    const off = st.lane * track.lane.c + st.x; b.g.position.copy(at(st.s, off)); b.g.rotation.y = yaw(st.s) - (st.vo || 0) * 0.04;
    b.bob += dt * (2 + st.v * 0.2); b.k.position.y = Math.sin(b.bob) * 0.05;
    // paddle: a stroke dips the blade on its side and pulls it back; idle sway otherwise
    let target = Math.sin(b.bob * 0.7) * 0.12;
    if (st.padT < 0.55) { const e = Math.sin(Math.min(1, st.padT / 0.55) * Math.PI); target = st.padS * 0.62 * e; }
    b.padA += (target - b.padA) * Math.min(1, dt * 18);
    // the mascot (and its paddle) is turned 180° inside the boat, so its local x points to the boat's left: flip the signs
    b.pad.rotation.z = b.padA; b.pad.rotation.y = st.padT < 0.55 ? st.padS * 0.35 * Math.sin(st.padT / 0.55 * Math.PI) : 0;
    b.C.bodyG.rotation.z = b.padA * 0.25;
    if (st.padT < b.lastPadT && st.padT < 0.2) { const side = new THREE.Vector3(st.padS * 2.3, 0.15, 0.3).applyMatrix4(b.g.matrixWorld); splash(side, 7, 0xffffff, 1.8); }
    b.lastPadT = st.padT;
    b.k.rotation.z = st.stunT > 0 ? Math.sin(st.stunT * 25) * 0.18 : -b.padA * 0.08;
    b.wk.material.opacity = Math.min(1, st.v / 8); b.wk.scale.y = 0.6 + Math.min(1, st.v / 10) * 0.6; b.wk.position.z = 5.8 * b.wk.scale.y;
    b.trail.material.opacity = st.boostT > 0 ? 0.5 : Math.max(0, b.trail.material.opacity - dt * 2);
    if (st.boostT > 0 && Math.random() < 0.5) { const p = new THREE.Vector3((Math.random() - 0.5) * 2, 0.3, 2.5).applyMatrix4(b.g.matrixWorld); splash(p, 1, Math.random() < 0.5 ? 0xff7aa8 : 0xffe14d, 1.2); }
  }
  /* podium on a floating dock past the finish. order: [{key,label}] winner first; win=false for a draw */
  const badge = (num, sub, col) => tex(256, 256, (c, w, h) => { c.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 100 : 122; c.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#12233a'; c.fill(); c.beginPath(); c.arc(w / 2, h / 2, 92, 0, 7); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(w / 2, h / 2, 80, 0, 7); c.fillStyle = col; c.fill(); c.font = 'italic 800 104px Rubik, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 12; c.strokeStyle = '#12233a'; c.strokeText(num, w / 2, h / 2 - 6); c.fillStyle = '#fff'; c.fillText(num, w / 2, h / 2 - 6); c.font = '800 24px "Plus Jakarta Sans", Arial'; c.fillStyle = '#12233a'; c.fillText(sub, w / 2, h / 2 + 58); });
  function showPodium(order, win) {
    if (podium) world.remove(podium.g);
    for (const b of boats) b.g.visible = false;
    const s = track.L + 52, base = at(s), g = new THREE.Group(); g.position.copy(base); g.rotation.y = yaw(s) + Math.PI; g.scale.setScalar(2.2); world.add(g);
    const WX = 0.45, LX = -1.85, WH = win ? 1.3 : 1.0, LH = win ? 0.75 : 1.0, Y0 = 0.46;
    const dock = ol(new THREE.Mesh(new THREE.BoxGeometry(10, 0.25, 6.2), toon(0xc98a48, 0.2)), 0.02); dock.position.set(-0.7, 0.02, 0); dock.receiveShadow = true; g.add(dock);
    for (let i = 0; i < 12; i++) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 6.2), basic(0x9a6236)); pl.position.set(-5.3 + i * 0.82, 0.15, 0); g.add(pl); }
    for (const sx of [-5.2, 3.8]) for (const sz of [-2.8, 2.8]) { const b = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 12), toon(0x9a6236, 0.2)), 0.02); b.position.set(sx, 0.3, sz); g.add(b); }
    const stage = ol(new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.85, 0.28, 56), toon(0x0a7cff, 0.35)), 0.025); stage.position.set(-0.7, 0.28, 0); g.add(stage);
    const stTop = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.35, 0.04, 56), toon(0xd8f3ff, 0.2)); stTop.position.set(-0.7, 0.44, 0); stTop.receiveShadow = true; g.add(stTop);
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), basic(i % 2 ? 0xffe14d : 0xffffff)); b.position.set(-0.7 + Math.sin(a) * 3.72, 0.3, Math.cos(a) * 3.72); g.add(b); }
    const block = (x, hh, m, num, sub, col) => {
      const b = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1, hh, 48), m), 0.025); b.position.set(x, Y0 + hh / 2, 0); b.receiveShadow = true; g.add(b);
      const cap = ol(new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, 0.12, 48), toon(0xffffff, 0.3)), 0.02); cap.position.set(x, Y0 + hh + 0.06, 0); g.add(cap);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.985, 0.045, 8, 48), toon(0xff8a00, 0.3)); band.rotation.x = Math.PI / 2; band.position.set(x, Y0 + hh * 0.82, 0); g.add(band);
      const bs = Math.min(0.95, hh * 0.95), bd = new THREE.Mesh(new THREE.PlaneGeometry(bs, bs), new THREE.MeshBasicMaterial({ map: badge(num, sub, col), transparent: true })); bd.position.set(x, Y0 + hh * 0.44, 1.02); g.add(bd);
    };
    block(WX, WH, toon(0xffc21f, 0.45), '1', win ? 'JUARA' : 'SERI', '#ff9d1f'); block(LX, LH, toon(win ? 0xb9d4ec : 0xffc21f, 0.45), win ? '2' : '1', win ? '' : 'SERI', win ? '#5aa9e6' : '#ff9d1f');
    const rays = tex(512, 512, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,240,150,.95)'); gr.addColorStop(0.55, 'rgba(255,225,77,.45)'); gr.addColorStop(1, 'rgba(255,225,77,0)'); c.fillStyle = gr; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; c.beginPath(); c.moveTo(w / 2, h / 2); c.arc(w / 2, h / 2, w / 2, a, a + Math.PI / 16); c.closePath(); c.fill(); } });
    const sunM = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: rays, transparent: true, depthWrite: false, fog: false })); sunM.position.set(WX, 3.0, -2.6); g.add(sunM);
    const trophy = new THREE.Group(), tp = [[0, 0], [0.26, 0], [0.26, 0.06], [0.09, 0.1], [0.06, 0.26], [0.08, 0.32], [0.3, 0.42], [0.34, 0.72], [0.33, 0.76]].map((a) => new THREE.Vector2(a[0], a[1]));
    trophy.add(ol(new THREE.Mesh(new THREE.LatheGeometry(tp, 28), toon(0xffc21f, 0.6, { side: THREE.DoubleSide })), 0.02));
    for (const sx of [-1, 1]) { const hd = ol(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 16, Math.PI * 1.2), toon(0xffc21f, 0.5)), 0.02); hd.position.set(sx * 0.34, 0.56, 0); hd.rotation.z = sx > 0 ? -Math.PI * 0.6 : Math.PI * 1.6; trophy.add(hd); }
    trophy.scale.setScalar(0.85); trophy.position.set(WX + 0.95, Y0 + WH + 0.95, 0); trophy.rotation.y = 0.4; if (win) g.add(trophy);
    const a = order[0], b = order[1], ca = COL[a.key] || COL[1], cb = COL[b.key] || COL[2];
    const wC = charB(ca[0], { num: a.label === 'CPU' ? 'C' : a.label.slice(1), feet: true }); wC.root.position.set(WX, Y0 + WH + 0.12, 0); g.add(wC.root);
    const wp = paddle(ca[0], ca[1], 1.5); wp.position.set(0, 1.42, 0.05); wp.rotation.z = 0.18; wC.root.add(wp);
    const lC = charB(cb[0], { sad: !!win, num: b.label === 'CPU' ? 'C' : b.label.slice(1), feet: true }); lC.root.position.set(LX, Y0 + LH + 0.12, 0); lC.root.rotation.y = 0.25; g.add(lC.root);
    const lp = paddle(cb[0], cb[1], 1.5); lp.position.set(0, win ? 0.42 : 1.42, win ? 0.42 : 0.05); lp.rotation.set(0, 0, win ? -0.5 : -0.18); lC.root.add(lp);
    g.updateMatrixWorld(true);
    const cw = new THREE.Vector3(0, 3, 0); g.localToWorld(cw); confetti(cw, 220, 24);
    const cp = new THREE.Vector3(1.9, 2.5, 8.4), lk = new THREE.Vector3(1.9, 1.95, 0); g.localToWorld(cp); g.localToWorld(lk);
    podium = { g, w: wC, l: lC, wy: Y0 + WH + 0.12, t: 0, win, cp, lk };
  }
  function hidePodium() { if (podium) { world.remove(podium.g); podium = null; } for (const b of boats) b.g.visible = true; }

  /* ---------- cameras and rendering ---------- */
  function camFor(slot) { if (!cams[slot]) cams[slot] = { c: new THREE.PerspectiveCamera(60, 1, 0.1, 520), p: new THREE.Vector3(), l: new THREE.Vector3(), init: false }; return cams[slot]; }
  function chaseTarget(st, o) {
    o = o || {}; const off = st.lane * track.lane.c + st.x * 0.85, f = fwd(st.s), c = at(st.s, off), back = o.back || 11.5;
    const p = new THREE.Vector3(c.x - f.x * back, o.up || 5.2, c.z - f.z * back), l = at(st.s + (o.ahead || 18), off * 0.8); l.y = 1.2; return [p, l];
  }
  function aimSun(p) { sun.position.set(p.x - 30, 70, p.z + 40); sun.target.position.copy(p); }
  function cull(sCam) { for (const c of chunks) c.g.visible = c.s0 + 70 > sCam - 40 && c.s0 < sCam + 380; for (const L of items3d) for (const g of Object.values(L)) if (!g.userData.gone) g.visible = Math.abs(g.userData.s - sCam - 60) < 140; for (const r of rocks3d) r.g.visible = Math.abs(r.s - sCam - 60) < 140; }
  /* views: [{ st, x, y, w, h, own, o }] in CSS px. st = boat state followed by the camera, own = index of the boat whose tag is hidden */
  let lastT = performance.now(), fAcc = 0, fN = 0, time = 0;
  function adapt(raw) { fAcc += raw; fN++; if (fAcc < 1.5) return; const avg = fAcc / fN; fAcc = 0; fN = 0; let n = pr; if (avg > 1 / 40 && pr > 0.75) n = Math.max(0.75, pr - 0.25); else if (avg < 1 / 57 && pr < PR_MAX) n = Math.min(PR_MAX, pr + 0.25); if (n !== pr) { pr = n; renderer.setPixelRatio(pr); resize(); } }
  function tick() {
    const now = performance.now(), raw = (now - lastT) / 1000, dt = Math.min(0.05, raw); lastT = now; if (raw < 0.5) adapt(raw); time += dt;
    waterTex.offset.y = (waterTex.offset.y - dt * 0.06) % 1;
    for (const L of items3d) for (const g of Object.values(L)) {
      if (g.userData.gone) { if (g.userData.pop > 0) { g.userData.pop -= dt; g.scale.multiplyScalar(1 + dt * 3); if (g.userData.pop <= 0) g.visible = false; } else g.visible = false; continue; }
      const inner = g.userData.inner; if (inner) { inner.position.y = 0.15 + Math.sin(time * 2.4 + g.userData.ph) * 0.15; inner.rotation.y += dt * 1.2; }
    }
    for (let i = fx.length - 1; i >= 0; i--) { const p = fx[i]; p.life -= dt; p.vy -= 9 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.material.opacity = Math.max(0, Math.min(1, p.life * 2)); if (p.life <= 0 || p.m.position.y < -0.3) { scene.remove(p.m); p.m.material.dispose(); fx.splice(i, 1); } }
    for (let i = conf.length - 1; i >= 0; i--) { const p = conf[i]; p.life -= dt; p.m.position.y += p.vy * dt; p.m.rotation.x += p.r * dt; p.m.rotation.y += p.r * 0.7 * dt; if (p.life <= 0 || p.m.position.y < 0) { scene.remove(p.m); conf.splice(i, 1); } }
    if (podium) { podium.t += dt; podium.w.root.position.y = podium.wy + (podium.win ? Math.abs(Math.sin(podium.t * 4)) * 0.35 : 0); }
    return dt;
  }
  function render(views) {
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.setClearColor(INK); renderer.clear();
    views.forEach((v, i) => {
      const C = camFor(i), cam = C.c;
      if (v.podium && podium) { C.p.copy(podium.cp); C.l.copy(podium.lk); C.init = true; }
      else if (v.free) { C.p.copy(v.free[0]); C.l.copy(v.free[1]); C.init = true; }
      else { const [p, l] = chaseTarget(v.st, v.o); if (!C.init || v.snap) { C.p.copy(p); C.l.copy(l); C.init = true; } else { const k = Math.min(1, (v.dt || 0.016) * 6); C.p.lerp(p, k); C.l.lerp(l, k * 1.5); } }
      cam.position.copy(C.p); cam.lookAt(C.l); cam.fov = v.fov || 60; cam.aspect = v.w / v.h;
      if (v.shift) cam.setViewOffset(v.w, v.h, -v.w * v.shift, 0, v.w, v.h); else cam.clearViewOffset();
      cam.updateProjectionMatrix();
      const sc = v.podium ? track.L + 52 : v.st ? v.st.s : track.L / 2; cull(v.podium ? sc - 40 : sc - 10);
      aimSun(v.podium && podium ? podium.lk : v.st ? at(v.st.s, v.st.lane * track.lane.c) : C.l);
      boats.forEach((b, j) => { b.tag.visible = j !== v.own; });
      const y = H - v.y - v.h; renderer.setViewport(v.x, y, v.w, v.h); renderer.setScissor(v.x, y, v.w, v.h); renderer.setScissorTest(true);
      renderer.render(scene, cam);
    });
    renderer.setScissorTest(false);
  }
  function resize() { if (!renderer) return; W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); }
  function clearFx() { for (const p of fx) scene.remove(p.m); for (const p of conf) scene.remove(p.m); fx = []; conf = []; }

  function init(canvas) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const PHONE = matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) <= 600;
    PR_MAX = Math.min(devicePixelRatio || 1, PHONE ? 1.25 : 1.5); pr = PR_MAX; renderer.setPixelRatio(pr);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false;
    scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcdeeff, 150, 480);
    hemi = new THREE.HemisphereLight(0xffffff, 0x9ccf7a, 0.62); scene.add(hemi);
    sun = new THREE.DirectionalLight(0xfff6e8, 0.62); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 }); sun.shadow.bias = -0.0008; scene.add(sun, sun.target);
    geos();
    waterTex = tex(512, 512, (g, w, h) => { g.fillStyle = '#cfeaf2'; g.fillRect(0, 0, w, h); const r = rnd(3); for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, l = 20 + r() * 60; g.strokeStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`; g.lineWidth = 2 + r() * 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 6, x + l, y); g.stroke(); } for (let i = 0; i < 80; i++) { g.fillStyle = 'rgba(120,200,230,.25)'; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 40, 6 + r() * 6, 0, 0, 7); g.fill(); } }, true);
    foamTex = tex(256, 64, (g, w, h) => { const r = rnd(9); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`; g.beginPath(); g.ellipse(r() * w, h * 0.5 + (r() - 0.5) * h * 0.5, 6 + r() * 14, 3 + r() * 5, 0, 0, 7); g.fill(); } }, true);
    wakeTex = tex(256, 512, (c, w, h) => { const r = rnd(5); for (let i = 0; i < 220; i++) { const t = r(), y = t * h, spread = 20 + t * 100, sd = r() < 0.5 ? -1 : 1, x = w / 2 + sd * (spread * (0.75 + r() * 0.35)); c.fillStyle = `rgba(255,255,255,${(1 - t) * 0.9})`; c.beginPath(); c.ellipse(x, y, 4 + r() * 10 * (1 - t * 0.5), 3 + r() * 5, 0, 0, 7); c.fill(); } });
    sparkM = new THREE.SpriteMaterial({ map: tex(64, 64, (c) => { c.translate(32, 32); c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 30, a = i / 8 * 6.283; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); }), transparent: true, depthWrite: false });
    resize();
  }

  window.RScene = { init, build, setBoats, place, take, resetItems, _items: () => items3d, setLights, showPodium, hidePodium, render, tick, resize, clearFx, splash, at, fwd, yaw, COL, THEMES,
    get track() { return track; }, get theme() { return theme; }, get ready() { return !!renderer; }, get boats() { return boats; }, get canvas() { return renderer && renderer.domElement; } };
})();
