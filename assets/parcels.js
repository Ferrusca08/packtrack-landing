/* UrbantIA — parcel scene (WebGL + real physics).
   site.js runs the story (read label → confirm → land → notify) and works without this file.
   Here a scanned parcel falls with Rapier physics into its apartment's bin and reports
   'urb:parcel-landed' when it settles. Physics runs in the bins' plane (2D); three.js draws it in 3D. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
import RAPIER from 'https://cdn.jsdelivr.net/npm/@dimforge/rapier2d-compat@0.14.0/rapier.es.js';

const BINS = 4, BW = 1.5, WALL = 1.4, SPAN = BINS * BW, MAXB = 12;
const binX = (i) => -SPAN / 2 + BW * (i + 0.5);
const SIZES = [[0.86, 0.6], [1.05, 0.5], [0.66, 0.66], [0.95, 0.7], [0.74, 0.46]];

export async function mount(host) {
  await RAPIER.init();
  const stage = host.querySelector('.pk-bins');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement; cv.className = 'pk-gl'; cv.setAttribute('aria-hidden', 'true');
  stage.appendChild(cv);

  const scene = new THREE.Scene();
  // Orthographic, tilted 14° down: bins map linearly to the width, so the HTML tags line up
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xdbe8ff, 0x071426, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(-3, 6, 6); scene.add(sun);

  // Physics world: floor + bin walls
  const world = new RAPIER.World({ x: 0, y: -9.81 });
  const fixed = (x, y, hx, hy) => world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy).setTranslation(x, y).setFriction(0.9));
  fixed(0, -0.1, SPAN / 2 + 0.5, 0.1);
  for (let i = 0; i <= BINS; i++) fixed(-SPAN / 2 + BW * i, WALL / 2, 0.04, WALL / 2);

  // Bins drawn as glass walls with a floor light each
  const glass = new THREE.MeshStandardMaterial({ color: 0x13315c, emissive: 0x071a33, roughness: 0.3, metalness: 0.3, transparent: true, opacity: 0.85 });
  const edge = new THREE.LineBasicMaterial({ color: 0x4fb8cc, transparent: true, opacity: 0.35 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); scene.add(m); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge)); return m; };
  add(new THREE.BoxGeometry(SPAN + 0.3, 0.14, 1.3), glass, 0, -0.07, 0);
  for (let i = 0; i <= BINS; i++) add(new THREE.BoxGeometry(0.08, WALL, 1.3), glass, -SPAN / 2 + BW * i, WALL / 2, 0);
  // Back panel of each bin: lights up when its parcel arrives
  const pads = [...Array(BINS)].map((_, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(BW - 0.12, WALL), new THREE.MeshBasicMaterial({ color: 0x4fb8cc, transparent: true, opacity: 0 }));
    m.position.set(binX(i), WALL / 2, -0.64); scene.add(m); return m;
  });

  const boxMat = new THREE.MeshStandardMaterial({ color: 0xc9d6ea, roughness: 0.55, metalness: 0.05 });
  const tapeMat = new THREE.MeshBasicMaterial({ color: 0x4fb8cc });
  const parcels = [];
  const spawn = (bin, x, y, size, vy = 0) => {
    const [w, h] = size;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setLinvel(0, vy).setAngvel((Math.random() - 0.5) * 1.2).setLinearDamping(0.2));
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2).setRestitution(0.18).setFriction(0.85).setDensity(1), body);
    const g = new THREE.BoxGeometry(w, h, 0.62);
    const mesh = new THREE.Mesh(g, boxMat); mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x0b2545, transparent: true, opacity: 0.25 })));
    const tape = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.07), tapeMat); tape.position.z = 0.312; mesh.add(tape);
    scene.add(mesh);
    const P = { body, mesh, bin, tx: binX(bin), born: performance.now() };
    parcels.push(P);
    if (parcels.length > MAXB) { const old = parcels.shift(); world.removeRigidBody(old.body); scene.remove(old.mesh); }
    return P;
  };
  // Parcels already waiting in caseta, settled before the first frame
  [[0, 0], [1, 2], [2, 1], [2, 4], [3, 3]].forEach(([b, s]) => spawn(b, binX(b) + (Math.random() - 0.5) * 0.3, 0.6 + Math.random(), SIZES[s]));
  for (let i = 0; i < 240; i++) world.step();

  const resize = () => {
    const r = stage.getBoundingClientRect(), aspect = r.width / Math.max(1, r.height);
    const halfW = (SPAN + 0.4) / 2;
    const halfH = halfW / aspect, cy = halfH - 0.35;
    cam.left = -halfW; cam.right = halfW; cam.top = halfH; cam.bottom = -halfH;
    cam.position.set(0, cy + 5 * Math.sin(0.24), 5 * Math.cos(0.24)); cam.lookAt(0, cy, 0);
    cam.updateProjectionMatrix();
    renderer.setSize(r.width, r.height, false);
    kick();
  };

  let falling = null, raf = 0, acc = 0, last = 0;
  const step = 1 / 60;
  const tick = (t) => {
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    acc += dt;
    while (acc >= step) {
      // Scanned parcel is drawn toward its bin while it is above the walls
      if (falling) {
        const b = falling.body, p = b.translation(), v = b.linvel();
        if (p.y > WALL + 0.3) b.setLinvel({ x: v.x + ((falling.tx - p.x) * 9 - v.x * 3) * step, y: v.y }, true);
      }
      world.step(); acc -= step;
    }
    let moving = false;
    parcels.forEach(P => {
      const p = P.body.translation();
      P.mesh.position.set(p.x, p.y, 0); P.mesh.rotation.z = P.body.rotation();
      if (!P.body.isSleeping()) moving = true;
    });
    pads.forEach(m => { if (m.material.opacity > 0.12) { m.material.opacity *= 0.99; moving = true; } });
    if (falling) {
      const b = falling.body, v = b.linvel(), p = b.translation();
      if (p.y < WALL && Math.hypot(v.x, v.y) < 0.25) {
        pads.forEach(m => { m.material.opacity = 0; }); pads[falling.bin].material.opacity = 0.5;
        window.dispatchEvent(new CustomEvent('urb:parcel-landed', { detail: { bin: falling.bin } }));
        falling = null;
      }
      moving = true;
    }
    renderer.render(scene, cam);
    raf = moving ? requestAnimationFrame(tick) : 0;
    if (!moving) last = 0;
  };
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }

  window.addEventListener('urb:parcel', (e) => {
    const { bin, size } = e.detail;
    falling = spawn(bin, binX(bin) + (bin < 2 ? 0.9 : -0.9), 4.4, SIZES[size % SIZES.length], -1);
    kick();
  });
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(es => { if (es[0].isIntersecting) kick(); else { cancelAnimationFrame(raf); raf = 0; } }).observe(host);
  window.parcelGL = true;
  resize();
  requestAnimationFrame(() => host.classList.add('gl'));
}
