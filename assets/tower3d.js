/* UrbantIA — live tower (WebGL). Same contract as the SVG tower in site.js:
   listens to 'urb:plan' {floors, casetas, keys, on} and lights one layer per account,
   one window column per resident feature, one crown segment per admin feature and
   one light per caseta feature. Renders only while something is moving. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const C = {
  glass: 0x13315c, glassEm: 0x071a33, edge: 0x4fb8cc,
  off: 0x22406a, res: 0x4fb8cc, adm: 0xe3f6f8, cas: 0x7fa8ff, lobby: 0x0b2545,
};
const W = 2.6, D = 1.6, FH = 0.3, LOBBY = 0.55, CROWN = 0.36, MAXF = 12;

export function mount(host) {
  const box = host.querySelector('.tw-svg');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement;
  cv.className = 'tw-gl';
  cv.setAttribute('aria-hidden', 'true');
  box.appendChild(cv);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(28, 2, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x071426, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(4, 7, 5); scene.add(sun);
  const glow = new THREE.PointLight(C.edge, 0, 6, 2); scene.add(glow);

  const tower = new THREE.Group(); scene.add(tower);
  const glassMat = () => new THREE.MeshStandardMaterial({ color: C.glass, emissive: C.glassEm, roughness: 0.28, metalness: 0.35, transparent: true, opacity: 0.9 });
  const edgeMat = new THREE.LineBasicMaterial({ color: C.edge, transparent: true, opacity: 0.22 });
  const slab = (w, h, d) => {
    const g = new THREE.Group(), geo = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, glassMat()); g.add(m);
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
    return g;
  };
  // Lit things: each holds a material whose colour eases toward on/off
  const lits = [];
  const light = (w, h, onColor, parent, x, y, z) => {
    const m = new THREE.MeshBasicMaterial({ color: C.off, transparent: true, opacity: 1 });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z); parent.add(p);
    const L = { m, on: false, onC: new THREE.Color(onColor), offC: new THREE.Color(C.off), k: 0 };
    lits.push(L); return L;
  };

  // Ground
  const ground = new THREE.Mesh(new THREE.CircleGeometry(2.4, 64), new THREE.MeshBasicMaterial({ color: 0x0b2545, transparent: true, opacity: 0.55 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.36, 2.4, 96), new THREE.MeshBasicMaterial({ color: C.edge, transparent: true, opacity: 0.25 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);

  // Lobby
  const lobby = slab(W, LOBBY, D); lobby.position.y = LOBBY / 2; tower.add(lobby);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.36), new THREE.MeshBasicMaterial({ color: 0x9fdbe6 }));
  door.position.set(0, 0.2, D / 2 + 0.002); tower.add(door);

  // Floors: one window column per resident feature, on the front and mirrored on the side
  const floors = [], keysRes = [];
  const mkFloors = (resKeys) => {
    const cw = (W - 0.36) / resKeys.length;
    for (let f = 0; f < MAXF; f++) {
      const g = slab(W, FH - 0.02, D);
      const wins = resKeys.map((k, i) => light(cw - 0.07, FH - 0.12, C.res, g, -W / 2 + 0.18 + cw * (i + 0.5), 0, D / 2 + 0.002));
      const side = resKeys.slice(0, 4).map((k, i) => { const L = light(0.26, FH - 0.12, C.res, g, 0, 0, 0); L.m.side = THREE.DoubleSide; L.mesh = g.children.at(-1); L.mesh.rotation.y = Math.PI / 2; L.mesh.position.set(W / 2 + 0.002, 0, -D / 2 + 0.3 + i * 0.34); L.key = resKeys[i]; return L; });
      wins.forEach((L, i) => { L.key = resKeys[i]; });
      g.userData = { y: 0, ty: 0, a: 0, ta: 0, wins: [...wins, ...side] };
      g.visible = false; tower.add(g); floors.push(g);
    }
  };

  // Crown: one segment per admin feature
  const crown = slab(W, CROWN, D); tower.add(crown);
  const crownLits = [];
  const mkCrown = (admKeys) => {
    const sw = (W - 0.3) / admKeys.length;
    admKeys.forEach((k, i) => { const L = light(sw - 0.1, 0.12, C.adm, crown, -W / 2 + 0.15 + sw * (i + 0.5), 0, D / 2 + 0.002); L.key = k; crownLits.push(L); });
  };
  crown.userData = { y: LOBBY + CROWN / 2, ty: LOBBY + CROWN / 2 };

  // Casetas: up to 3 booths at the entrance, one light per caseta feature
  const booths = [];
  const mkBooths = (casKeys) => {
    for (let b = 0; b < 3; b++) {
      const g = slab(0.5, 0.42, 0.5);
      g.position.set(-W / 2 - 0.55 - b * 0.7, 0.21, D / 2 + 0.25);
      const ls = casKeys.map((k, i) => { const L = light(0.14, 0.1, C.cas, g, -0.1 + i * 0.2, 0.06, 0.252); L.key = k; return L; });
      g.userData = { a: 0, ta: 0, ls }; g.visible = false; scene.add(g); booths.push(g);
    }
  };

  let built = false, n = 3, plan = null, yaw = 0, tyaw = 0;
  const apply = (p) => {
    plan = p;
    if (!built) { mkFloors(p.keys.res); mkCrown(p.keys.adm); mkBooths(p.keys.cas); built = true; }
    n = p.floors;
    floors.forEach((g, f) => {
      const u = g.userData, show = f < n;
      u.ty = LOBBY + FH * f + FH / 2; u.ta = show ? 1 : 0;
      if (show && !g.visible) { g.visible = true; u.y = u.ty + 0.9; u.a = 0; }
      u.wins.forEach(L => { L.on = p.on.res.includes(L.key); });
    });
    crown.userData.ty = LOBBY + FH * n + CROWN / 2;
    crownLits.forEach(L => { L.on = p.on.adm.includes(L.key); });
    booths.forEach((g, b) => {
      const u = g.userData; u.ta = b < Math.min(3, p.casetas) ? 1 : 0;
      if (u.ta && !g.visible) g.visible = true;
      u.ls.forEach(L => { L.on = p.on.cas.includes(L.key); });
    });
    kick();
  };

  // Frame the tower: keep the whole height in view as floors are added
  const frame = () => {
    const h = LOBBY + FH * n + CROWN, cy = h * 0.48;
    const dist = 6.2 + h * 1.15;
    const a = -0.62 + yaw;
    cam.position.set(Math.sin(a) * dist, cy + dist * 0.42, Math.cos(a) * dist);
    cam.lookAt(-0.45, cy, 0);
    glow.position.set(0, h + 0.4, 1.2);
  };
  const resize = () => {
    const r = box.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix();
    kick();
  };

  let raf = 0, last = 0;
  const ease = (cur, to, dt, rate = 10) => cur + (to - cur) * (1 - Math.exp(-dt * rate));
  const tick = (t) => {
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    let moving = false;
    const near = (a, b) => Math.abs(a - b) > 0.002;
    floors.forEach(g => {
      const u = g.userData; if (!g.visible) return;
      u.y = ease(u.y, u.ty, dt, 9); u.a = ease(u.a, u.ta, dt, 9);
      g.position.y = u.y; g.children[0].material.opacity = 0.9 * u.a; g.children[1].material.opacity = 0.22;
      g.scale.setScalar(0.96 + 0.04 * u.a);
      if (near(u.y, u.ty) || near(u.a, u.ta)) moving = true;
      else if (u.ta === 0) g.visible = false;
    });
    const cu = crown.userData; cu.y = ease(cu.y, cu.ty, dt, 9); crown.position.y = cu.y; if (near(cu.y, cu.ty)) moving = true;
    booths.forEach(g => {
      const u = g.userData; if (!g.visible) return;
      u.a = ease(u.a, u.ta, dt, 9); g.scale.setScalar(Math.max(0.001, u.a));
      if (near(u.a, u.ta)) moving = true; else if (u.ta === 0) g.visible = false;
    });
    let litN = 0;
    lits.forEach(L => {
      const to = L.on ? 1 : 0; L.k = ease(L.k, to, dt, 14);
      if (near(L.k, to)) moving = true;
      L.m.color.copy(L.offC).lerp(L.onC, L.k); if (L.on) litN++;
    });
    glow.intensity = ease(glow.intensity, plan ? 2 + Math.min(4, litN / 20) : 0, dt, 6);
    yaw = ease(yaw, tyaw, dt, 5); if (near(yaw, tyaw)) moving = true;
    frame();
    renderer.render(scene, cam);
    raf = moving ? requestAnimationFrame(tick) : 0;
    if (!moving) last = 0;
  };
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }

  // Pointer tilts the view at most 10 degrees; nothing moves on its own
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    tyaw = ((e.clientX - r.left) / r.width - 0.5) * 0.35; kick();
  });
  host.addEventListener('pointerleave', () => { tyaw = 0; kick(); });
  new ResizeObserver(resize).observe(box);
  window.addEventListener('urb:plan', (e) => apply(e.detail));
  // Pause when off-screen, resume on return
  new IntersectionObserver(es => { if (es[0].isIntersecting) kick(); else { cancelAnimationFrame(raf); raf = 0; } }).observe(host);

  resize();
  if (window.urbPlan) apply(window.urbPlan);
  requestAnimationFrame(() => host.classList.add('gl'));
}
