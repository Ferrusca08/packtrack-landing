/* UrbantIA — the building in WebGL. One builder, two scenes:
   - mount(host): the quote's live tower. Listens to 'urb:plan' {floors, casetas, keys, on} and lights
     one window column per resident feature, one crown segment per admin feature, one light per caseta feature.
   - mountHero(host): the hero tower. Its three layers (Caseta, Residentes, Administración) light in
     sequence, then separate as the hero scrolls away; HTML labels follow each layer.
   Both render only while something is moving and pause off-screen. The SVG in site.js is the baseline. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const C = { glass: 0x13315c, glassEm: 0x071a33, edge: 0x4fb8cc, off: 0x22406a, res: 0x4fb8cc, adm: 0xe3f6f8, cas: 0x7fa8ff };
const W = 2.6, D = 1.6, FH = 0.3, LOBBY = 0.55, CROWN = 0.36;
const ease = (cur, to, dt, rate = 10) => cur + (to - cur) * (1 - Math.exp(-dt * rate));
const near = (a, b) => Math.abs(a - b) > 0.002;

function stageFor(box) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement; cv.className = 'tw-gl'; cv.setAttribute('aria-hidden', 'true');
  box.appendChild(cv);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(28, 2, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x071426, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(4, 7, 5); scene.add(sun);
  const glow = new THREE.PointLight(C.edge, 0, 7, 2); scene.add(glow);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(2.4, 64), new THREE.MeshBasicMaterial({ color: 0x0b2545, transparent: true, opacity: 0.55 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.36, 2.4, 96), new THREE.MeshBasicMaterial({ color: C.edge, transparent: true, opacity: 0.25 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);
  return { renderer, scene, cam, glow };
}

// Builds the tower into three groups (caseta, res, adm) so each layer can move on its own
function buildTower(scene, keys, maxFloors) {
  const edgeMat = new THREE.LineBasicMaterial({ color: C.edge, transparent: true, opacity: 0.22 });
  const slab = (w, h, d) => {
    const g = new THREE.Group(), geo = new THREE.BoxGeometry(w, h, d);
    g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: C.glass, emissive: C.glassEm, roughness: 0.28, metalness: 0.35, transparent: true, opacity: 0.9 })));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
    return g;
  };
  const lits = [];
  const light = (w, h, onColor, parent, key) => {
    const m = new THREE.MeshBasicMaterial({ color: C.off, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); parent.add(mesh);
    const L = { m, mesh, key, on: false, onC: new THREE.Color(onColor), offC: new THREE.Color(C.off), k: 0 };
    lits.push(L); return L;
  };
  const layers = { cas: new THREE.Group(), res: new THREE.Group(), adm: new THREE.Group() };
  Object.values(layers).forEach(g => scene.add(g));

  // Caseta: lobby + up to 3 booths at the entrance
  const lobby = slab(W, LOBBY, D); lobby.position.y = LOBBY / 2; layers.cas.add(lobby);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.36), new THREE.MeshBasicMaterial({ color: 0x9fdbe6 }));
  door.position.set(0, 0.2, D / 2 + 0.002); layers.cas.add(door);
  const booths = [...Array(3)].map((_, b) => {
    const g = slab(0.5, 0.42, 0.5);
    g.position.set(-W / 2 - 0.55 - b * 0.7, 0.21, D / 2 + 0.25);
    const ls = keys.cas.map((k, i) => { const L = light(0.14, 0.1, C.cas, g, k); L.mesh.position.set(-0.1 + i * 0.2, 0.06, 0.252); return L; });
    g.userData = { a: 0, ta: 0, ls }; g.visible = false; layers.cas.add(g); return g;
  });

  // Residents: one window column per feature on the front, four mirrored on the side
  const cw = (W - 0.36) / keys.res.length;
  const floors = [...Array(maxFloors)].map((_, f) => {
    const g = slab(W, FH - 0.02, D);
    const wins = keys.res.map((k, i) => { const L = light(cw - 0.07, FH - 0.12, C.res, g, k); L.mesh.position.set(-W / 2 + 0.18 + cw * (i + 0.5), 0, D / 2 + 0.002); return L; });
    keys.res.slice(0, 4).forEach((k, i) => { const L = light(0.26, FH - 0.12, C.res, g, k); L.mesh.rotation.y = Math.PI / 2; L.mesh.position.set(W / 2 + 0.002, 0, -D / 2 + 0.3 + i * 0.34); wins.push(L); });
    g.userData = { y: LOBBY + FH * f + FH / 2, ty: LOBBY + FH * f + FH / 2, a: 0, ta: 0, wins };
    g.position.y = g.userData.y; g.visible = false; layers.res.add(g); return g;
  });

  // Administration: the crown, one segment per feature
  const crown = slab(W, CROWN, D); layers.adm.add(crown);
  const sw = (W - 0.3) / keys.adm.length;
  const crownLits = keys.adm.map((k, i) => { const L = light(sw - 0.1, 0.12, C.adm, crown, k); L.mesh.position.set(-W / 2 + 0.15 + sw * (i + 0.5), 0, D / 2 + 0.002); return L; });
  crown.userData = { y: LOBBY + CROWN / 2, ty: LOBBY + CROWN / 2 };

  // One animation step for everything; returns true while anything still moves
  const step = (dt) => {
    let moving = false;
    floors.forEach(g => {
      const u = g.userData; if (!g.visible) return;
      u.y = ease(u.y, u.ty, dt, 9); u.a = ease(u.a, u.ta, dt, 9);
      g.position.y = u.y; g.children[0].material.opacity = 0.9 * u.a; g.scale.setScalar(0.96 + 0.04 * u.a);
      if (near(u.y, u.ty) || near(u.a, u.ta)) moving = true; else if (u.ta === 0) g.visible = false;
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
    return { moving, litN };
  };
  // Shows n floors, `casetas` booths, and switches lights by layer and key
  const set = ({ n, casetas, on }) => {
    floors.forEach((g, f) => {
      const u = g.userData, show = f < n;
      u.ty = LOBBY + FH * f + FH / 2; u.ta = show ? 1 : 0;
      if (show && !g.visible) { g.visible = true; u.y = u.ty + 0.9; u.a = 0; }
      u.wins.forEach(L => { L.on = on.res.includes(L.key); });
    });
    crown.userData.ty = LOBBY + FH * n + CROWN / 2;
    crownLits.forEach(L => { L.on = on.adm.includes(L.key); });
    booths.forEach((g, b) => {
      const u = g.userData; u.ta = b < Math.min(3, casetas) ? 1 : 0;
      if (u.ta && !g.visible) g.visible = true;
      u.ls.forEach(L => { L.on = on.cas.includes(L.key); });
    });
  };
  return { layers, set, step, height: (n) => LOBBY + FH * n + CROWN };
}

function loop(host, box, render) {
  let raf = 0, last = 0;
  const tick = (t) => {
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    const moving = render(dt);
    raf = moving ? requestAnimationFrame(tick) : 0;
    if (!moving) last = 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  new IntersectionObserver(es => { if (es[0].isIntersecting) kick(); else { cancelAnimationFrame(raf); raf = 0; last = 0; } }).observe(host);
  return kick;
}

/* ── The quote's live tower ── */
export function mount(host) {
  const box = host.querySelector('.tw-svg');
  const { renderer, scene, cam, glow } = stageFor(box);
  let T = null, n = 3, yaw = 0, tyaw = 0;
  const frame = () => {
    const h = T ? T.height(n) : 2, cy = h * 0.48, dist = 6.2 + h * 1.15, a = -0.62 + yaw;
    cam.position.set(Math.sin(a) * dist, cy + dist * 0.42, Math.cos(a) * dist);
    cam.lookAt(-0.45, cy, 0); glow.position.set(0, h + 0.4, 1.2);
  };
  const kick = loop(host, box, (dt) => {
    let moving = false, litN = 0;
    if (T) ({ moving, litN } = T.step(dt));
    glow.intensity = ease(glow.intensity, T ? 2 + Math.min(4, litN / 20) : 0, dt, 6);
    yaw = ease(yaw, tyaw, dt, 5); if (near(yaw, tyaw)) moving = true;
    frame(); renderer.render(scene, cam);
    return moving;
  });
  const apply = (p) => {
    if (!T) T = buildTower(scene, p.keys, 12);
    n = p.floors; T.set({ n, casetas: p.casetas, on: p.on }); kick();
  };
  const resize = () => {
    const r = box.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix(); kick();
  };
  // Pointer tilts the view at most 10 degrees; nothing moves on its own
  host.addEventListener('pointermove', (e) => { const r = host.getBoundingClientRect(); tyaw = ((e.clientX - r.left) / r.width - 0.5) * 0.35; kick(); });
  host.addEventListener('pointerleave', () => { tyaw = 0; kick(); });
  new ResizeObserver(resize).observe(box);
  window.addEventListener('urb:plan', (e) => apply(e.detail));
  resize();
  if (window.urbPlan) apply(window.urbPlan);
  requestAnimationFrame(() => host.classList.add('gl'));
}

/* ── The hero tower ── */
const HERO_KEYS = { res: ['paq', 'pases', 'amen', 'avisos', 'asam', 'cuenta', 'ia'], cas: ['paq', 'vis'], adm: ['base', 'fin', 'asam', 'ia'] };
const HERO_FLOORS = 9, SEP = 0.75;

export function mountHero(host) {
  const box = host.querySelector('.ht-svg');
  const { renderer, scene, cam, glow } = stageFor(box);
  const T = buildTower(scene, HERO_KEYS, HERO_FLOORS);
  const labels = [...host.querySelectorAll('.ht-lab')];
  const on = { res: [], cas: [], adm: [] };
  T.set({ n: HERO_FLOORS, casetas: 2, on });
  // Floors are on from the start (only lights change), so skip their drop-in
  T.layers.res.children.forEach(g => { g.userData.y = g.userData.ty; g.userData.a = 1; g.position.y = g.userData.y; });
  T.layers.adm.children[0].userData.y = T.layers.adm.children[0].userData.ty;

  let sep = (window.urbHeroSep || 0) * SEP, tsep = sep, yaw = 0, tyaw = 0, pyaw = 0, syaw = 0;
  const h = T.height(HERO_FLOORS);
  const v = new THREE.Vector3();
  // Crown label at its top edge, caseta at the base, residents in the middle: keeps the three apart
  const anchors = { cas: 0.12, res: LOBBY + FH * HERO_FLOORS / 2, adm: LOBBY + FH * HERO_FLOORS + CROWN };
  const offset = { cas: 0, res: 1, adm: 2 };
  const frame = () => {
    const top = h + 2 * SEP, cy = top * 0.45, dist = 6.0 + top * 1.25, a = -0.55 + yaw;
    cam.position.set(Math.sin(a) * dist, cy + dist * 0.26, Math.cos(a) * dist);
    cam.lookAt(-0.3, cy, 0); glow.position.set(0, h + sep * 2 + 0.4, 1.2);
  };
  // Labels sit right of their layer's front edge, wherever the camera puts it
  const placeLabels = () => {
    const r = box.getBoundingClientRect(), hr = host.getBoundingClientRect();
    const pts = labels.map(el => {
      const k = el.dataset.layer;
      v.set(W / 2 + 0.3, anchors[k] + offset[k] * sep, D / 2).project(cam);
      return { el, x: (v.x + 1) / 2 * r.width + r.left - hr.left, y: (1 - v.y) / 2 * r.height + r.top - hr.top, h: el.offsetHeight };
    }).sort((a, b) => a.y - b.y);
    // Never let two labels overlap: push the lower one down
    for (let i = 1; i < pts.length; i++) {
      const min = pts[i - 1].y + (pts[i - 1].h + pts[i].h) / 2 + 14;
      if (pts[i].y < min) pts[i].y = min;
    }
    const x = Math.max(...pts.map(p => p.x));
    pts.forEach(p => { p.el.style.setProperty('--x', `${x}px`); p.el.style.setProperty('--y', `${p.y}px`); });
  };
  const kick = loop(host, box, (dt) => {
    let { moving, litN } = T.step(dt);
    sep = ease(sep, tsep, dt, 8); if (near(sep, tsep)) moving = true;
    T.layers.res.position.y = sep; T.layers.adm.position.y = sep * 2;
    yaw = ease(yaw, tyaw, dt, 5); if (near(yaw, tyaw)) moving = true;
    glow.intensity = ease(glow.intensity, 1.5 + Math.min(4, litN / 18), dt, 6);
    frame(); renderer.render(scene, cam); placeLabels();
    return moving;
  });
  // Lights follow the intro classes site.js sets on the host (same timing as the SVG)
  const sync = () => {
    on.cas = host.classList.contains('l-cas') ? HERO_KEYS.cas : [];
    on.res = host.classList.contains('l-res') ? HERO_KEYS.res : [];
    on.adm = host.classList.contains('l-adm') ? HERO_KEYS.adm : [];
    T.set({ n: HERO_FLOORS, casetas: 2, on }); kick();
  };
  new MutationObserver(sync).observe(host, { attributes: true, attributeFilter: ['class'] });
  // Scrolling the hero away separates the layers; scrolling back puts them together
  window.addEventListener('urb:hero', (e) => { tsep = e.detail.sep * SEP; syaw = Math.min(1, e.detail.sep) * 0.25; tyaw = syaw + pyaw; kick(); });
  // The pointer turns the building a little (at most ±9°), so it reads as an object, not a picture
  host.addEventListener('pointermove', (e) => { const r = host.getBoundingClientRect(); pyaw = ((e.clientX - r.left) / r.width - 0.5) * 0.32; tyaw = syaw + pyaw; kick(); });
  host.addEventListener('pointerleave', () => { pyaw = 0; tyaw = syaw; kick(); });
  const resize = () => {
    const r = box.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    cam.aspect = r.width / Math.max(1, r.height);
    // Shift the picture left so the labels have room on the right, as in the SVG
    if (matchMedia('(min-width: 1080px)').matches) cam.setViewOffset(r.width, r.height, r.width * 0.1, 0, r.width, r.height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix(); kick();
  };
  new ResizeObserver(resize).observe(box);
  resize(); sync();
  requestAnimationFrame(() => { host.classList.add('gl'); window.dispatchEvent(new Event('urb:hero-ready')); });
}
