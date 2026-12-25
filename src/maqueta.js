/* UrbantIA — la maqueta: el condominio en 3D de la portada y el edificio de la cotización.
   Fuente de assets/maqueta.js (ver README, "Maqueta 3D"). site.js manda; este archivo solo dibuja:
   - mountWorld(host): lee window.urbWorld {v, p, freeA, freeB} (posición del scroll y de las tarjetas)
     y mueve la cámara entre las paradas del recorrido. En las páginas de cada función, urbWorld.route
     {hero, zoom, path, day} dice qué lugar enfoca la portada, cuál cada tarjeta y a qué hora del día.
     Avisa 'urb:pins' con dónde quedó cada parada.
   - mountQuote(host): el edificio de la cotización; escucha 'urb:plan'.
   Todo se modela aquí con geometría simple: no hay archivos de modelos que descargar. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Mesh, Group, Color, Vector3,
  MeshLambertMaterial, MeshBasicMaterial, BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, CapsuleGeometry,
  CanvasTexture, SRGBColorSpace, PCFSoftShadowMap, Matrix4, Euler, Quaternion, Shape, ExtrudeGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ease = (a, b, dt, r = 6) => a + (b - a) * (1 - Math.exp(-dt * r));
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (k) => k * k * (3 - 2 * k);
const L = (c, o = {}) => new MeshLambertMaterial({ color: c, ...o });

/* ── Piezas ── geometry goes into one bucket per material, merged at the end: few draw calls on phones */
const M = () => ({
  base: L(0xf3f7fc), wall: L(0xffffff), wall2: L(0xe4edf8), trim: L(0xc7d6ea), ink: L(0x17386a), roof: L(0xd7e3f2),
  grass: L(0x86cdb4), leaf: L(0x3fae92), leaf2: L(0x62c3a6), trunk: L(0xa9805c), road: L(0x54698c), paint: L(0xffffff),
  path: L(0xe9eef6), wood: L(0xd9a66c), box: L(0xd8a468), tape: L(0xf5dcb5), blue: L(0x155eef), cyan: L(0x4fb8cc),
  sun: L(0xffb84d), coral: L(0xff7d66), skin: L(0xd9a07c), skin2: L(0x9c6644), glass: L(0x8fc3e6, { emissive: 0x000000 }),
  warm: L(0xa9d2ec, { emissive: 0xffb347, emissiveIntensity: 0 }), water: L(0x43bfe0, { emissive: 0x1a86a8, emissiveIntensity: .25 }), tire: L(0x1b2a42),
});

function kit(mats, parent) {
  const buckets = new Map();
  const put = (m, g, x, y, z, rx = 0, ry = 0, rz = 0) => {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(1, 1, 1)));
    if (!buckets.has(m)) buckets.set(m, []); buckets.get(m).push(g);
  };
  const K = {
    put,
    // Box standing on y (bottom), rounded when r > 0
    box: (m, w, h, d, x, y, z, r = 0, ry = 0) => put(m, r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new BoxGeometry(w, h, d), x, y + h / 2, z, 0, ry),
    cyl: (m, r1, r2, h, x, y, z, s = 16) => put(m, new CylinderGeometry(r1, r2, h, s), x, y + h / 2, z),
    ball: (m, r, x, y, z) => put(m, new SphereGeometry(r, 14, 10), x, y, z),
    person: (body, x, y, z, skin = 'skin', s = 1) => {
      put(body, new CapsuleGeometry(.085 * s, .2 * s, 3, 10), x, y + .185 * s, z);
      put(skin, new SphereGeometry(.078 * s, 12, 10), x, y + .44 * s, z);
    },
    tree: (x, z, s = 1, y = .2, m = 'leaf') => {
      K.cyl('trunk', .045 * s, .06 * s, .34 * s, x, y, z, 7);
      K.ball(m, .32 * s, x, y + .58 * s, z); K.ball(m, .22 * s, x + .17 * s, y + .42 * s, z + .1 * s); K.ball(m, .2 * s, x - .17 * s, y + .46 * s, z + .05 * s);
    },
    done: () => {
      const out = {};
      buckets.forEach((gs, m) => {
        gs.forEach(g => { Object.keys(g.attributes).forEach(a => { if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a); }); });
        const mesh = new Mesh(mergeGeometries(gs), mats[m]); mesh.castShadow = m !== 'water' && m !== 'paint'; mesh.receiveShadow = true;
        parent.add(mesh); out[m] = mesh;
      });
      return out;
    },
  };
  return K;
}

/* ── Letreros flotantes ── what each person sees on their phone, drawn on a canvas and set on a rounded plate */
const FONT = (w, s) => `${w} ${s}px "Plus Jakarta Sans", system-ui, sans-serif`;
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
function face(w, h, draw) {
  const cv = document.createElement('canvas'), k = 300; cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const c = cv.getContext('2d'); c.scale(k / 100, k / 100); draw(c, w * 100, h * 100);
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const tick = (c, x, y, s, col = '#fff', lw = 3) => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - s, y); c.lineTo(x - s * .25, y + s * .7); c.lineTo(x + s, y - s * .7); c.stroke(); };
const txt = (c, s, x, y, f, col, al = 'left') => { c.font = f; c.fillStyle = col; c.textAlign = al; c.fillText(s, x, y); };
const INK = '#0B2545', MUT = '#5D6A7E';
const PLATES = {
  paq: [1.9, .62, (c, w, h) => { dot(c, 31, h / 2, 19, '#155EEF'); c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeRect(22.5, h / 2 - 8, 17, 16); c.beginPath(); c.moveTo(22.5, h / 2 - 2); c.lineTo(39.5, h / 2 - 2); c.stroke(); txt(c, 'Llegó tu paquete', 60, 28, FONT(800, 15), INK); txt(c, 'Código 971801', 60, 47, FONT(600, 13), MUT); }],
  vis: [1.12, 1.36, (c, w) => {
    const n = 11, s = 7, x0 = (w - n * s) / 2, y0 = 16; c.fillStyle = INK;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const eye = (i < 4 && j < 4) || (i > 6 && j < 4) || (i < 4 && j > 6); if (!eye && ((i * 7 + j * 13 + i * j) % 5 < 2)) c.fillRect(x0 + i * s, y0 + j * s, s, s); }
    [[0, 0], [8, 0], [0, 8]].forEach(([i, j]) => { c.fillStyle = INK; rr(c, x0 + i * s, y0 + j * s, 21, 21, 4); c.fill(); c.fillStyle = '#fff'; rr(c, x0 + i * s + 4, y0 + j * s + 4, 13, 13, 3); c.fill(); c.fillStyle = '#155EEF'; rr(c, x0 + i * s + 7, y0 + j * s + 7, 7, 7, 2); c.fill(); });
    c.fillStyle = '#E3F6EB'; rr(c, 14, 103, w - 28, 24, 12); c.fill(); txt(c, 'Pase válido', w / 2, 119.5, FONT(800, 12.5), '#0B6B36', 'center');
  }],
  amen: [1.5, 1.16, (c, w) => { c.fillStyle = '#4FB8CC'; rr(c, 0, 0, w, 30, 0); c.fill(); txt(c, 'Sábado', w / 2, 21, FONT(800, 15), INK, 'center'); txt(c, 'Asador 2', w / 2, 57, FONT(800, 18), INK, 'center'); txt(c, '14:00 a 18:00', w / 2, 75, FONT(600, 13), MUT, 'center'); c.fillStyle = '#E3F6EB'; rr(c, 28, 86, w - 56, 22, 11); c.fill(); txt(c, 'Reservado', w / 2, 101.5, FONT(800, 12), '#0B6B36', 'center'); }],
  fin: [1.5, 1.16, (c, w) => { txt(c, 'Cuota de diciembre', w / 2, 27, FONT(700, 13), MUT, 'center'); txt(c, '$2,400', w / 2, 60, FONT(800, 30), INK, 'center'); c.fillStyle = '#12A150'; rr(c, 32, 77, w - 64, 27, 13.5); c.fill(); tick(c, 51, 90.5, 5); txt(c, 'Pagada', w / 2 + 9, 95.5, FONT(800, 14), '#fff', 'center'); }],
  asam: [1.6, 1.1, (c, w) => { txt(c, 'Pintar la fachada', 16, 27, FONT(800, 15), INK); [['A favor', .78, '#155EEF', '78%'], ['En contra', .22, '#B9C7DA', '22%']].forEach(([n, k, col, l], i) => { const y = 46 + i * 31; txt(c, n, 16, y, FONT(700, 11.5), MUT); txt(c, l, w - 16, y, FONT(800, 11.5), INK, 'right'); c.fillStyle = '#E8EFFE'; rr(c, 16, y + 5, w - 32, 9, 4.5); c.fill(); c.fillStyle = col; rr(c, 16, y + 5, (w - 32) * k, 9, 4.5); c.fill(); }); }],
  adm: [1.9, 1.06, (c, w) => { txt(c, 'Cobranza del mes', 16, 26, FONT(700, 13), MUT); txt(c, '$259,200', 16, 58, FONT(800, 27), INK); txt(c, '90%', w - 16, 27, FONT(800, 16), '#0B6B36', 'right'); c.fillStyle = '#E2E7EF'; rr(c, 16, 74, w - 32, 11, 5.5); c.fill(); c.fillStyle = '#12A150'; rr(c, 16, 74, (w - 32) * .9, 11, 5.5); c.fill(); }],
  ia: [1.5, 2.3, (c, w, h) => {
    c.fillStyle = '#F4F6FA'; c.fillRect(0, 0, w, h); c.fillStyle = INK; c.fillRect(0, 0, w, 36); txt(c, 'Asistente', w / 2, 24, FONT(800, 14), '#fff', 'center');
    c.fillStyle = '#155EEF'; rr(c, 28, 50, w - 38, 48, 13); c.fill(); txt(c, '¿Hasta qué hora', 38, 69, FONT(600, 12.5), '#fff'); txt(c, 'abre la alberca?', 38, 86, FONT(600, 12.5), '#fff');
    c.fillStyle = '#fff'; rr(c, 10, 110, w - 32, 78, 13); c.fill(); txt(c, 'De 7:00 a 21:00,', 20, 131, FONT(800, 12.5), INK); txt(c, 'menos el lunes.', 20, 148, FONT(600, 12.5), INK); txt(c, 'Reglamento, art. 18', 20, 173, FONT(700, 10), '#0E7C8A');
    c.fillStyle = '#fff'; rr(c, 10, h - 32, w - 20, 22, 11); c.fill(); dot(c, w - 22, h - 21, 8, '#155EEF');
  }],
};
function plate(key, scale = 1) {
  const [w, h, draw] = PLATES[key], g = new Group(), r = key === 'ia' ? .2 : .14;
  const pad = key === 'ia' ? .07 : .03, hw = w / 2 + pad, hh = h / 2 + pad, q = r + pad, sh = new Shape();
  sh.moveTo(-hw + q, -hh); sh.lineTo(hw - q, -hh); sh.quadraticCurveTo(hw, -hh, hw, -hh + q); sh.lineTo(hw, hh - q); sh.quadraticCurveTo(hw, hh, hw - q, hh); sh.lineTo(-hw + q, hh); sh.quadraticCurveTo(-hw, hh, -hw, hh - q); sh.lineTo(-hw, -hh + q); sh.quadraticCurveTo(-hw, -hh, -hw + q, -hh);
  const back = new Mesh(new ExtrudeGeometry(sh, { depth: .1, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -.052), new MeshBasicMaterial({ color: key === 'ia' ? 0x0b2545 : 0xffffff }));
  back.castShadow = true;
  const rounded = face(w, h, (c, W, H) => { rr(c, 0, 0, W, H, r * 100); c.clip(); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); draw(c, W, H); });
  const f = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: rounded, transparent: true })); f.position.z = .052;
  g.add(back, f); g.scale.setScalar(scale); return g;
}

function stage(box, { shadow = 1024, fov = 26 } = {}) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  const small = matchMedia('(max-width: 900px)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
  const cv = renderer.domElement; cv.className = 'gl-cv'; cv.setAttribute('aria-hidden', 'true'); box.appendChild(cv);
  const scene = new Scene(), cam = new PerspectiveCamera(fov, 1, .5, 120);
  const hemi = new HemisphereLight(0xffffff, 0xb9cfe8, 2.1); scene.add(hemi);
  const sun = new DirectionalLight(0xfff3dd, 2.2); sun.position.set(-6, 11, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(shadow, shadow); sun.shadow.radius = 5; sun.shadow.normalBias = .03; sun.shadow.bias = -.0004;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -7, near: 1, far: 34 }); scene.add(sun);
  return { renderer, scene, cam, hemi, sun, cv };
}

/* ── El condominio ── */
function buildWorld(scene) {
  const mats = M(), root = new Group(); scene.add(root);
  const K = kit(mats, root), { box, cyl, ball, person, tree } = K;
  // Ground: a floating slab with garden, sidewalk and street
  box('base', 12.4, .5, 9.6, 0, -.5, .2, .24);
  box('grass', 11.6, .1, 6.1, 0, 0, -1.2, .05);
  box('path', 12, .1, .7, 0, .0, 2.15, .04);
  box('road', 12, .06, 1.9, 0, .0, 3.6, .02);
  for (let i = 0; i < 8; i++) box('paint', .7, .02, .07, -5 + i * 1.45, .055, 3.6);
  box('path', 2.2, .13, 2.5, -.2, 0, 1, .03);            // driveway
  for (let i = 0; i < 5; i++) box('paint', .22, .02, .9, -1.05 + i * .42, .06, 2.85);

  // Main tower: lobby, 7 floors, roof garden
  const TX = .1, TZ = -2, TW = 3.6, TD = 2.3, FH = .62, F0 = .95, N = 7;
  box('ink', TW - .3, .8, TD - .3, TX, .1, TZ, .04);
  box('glass', 1.2, .6, .06, TX, .12, TZ + TD / 2 - .13, .02);
  box('wall', TW + .3, .13, TD + .5, TX, .85, TZ + .1, .05);
  for (let i = 0; i < 4; i++) cyl('wall', .06, .06, .78, TX - 1.5 + i, .1, TZ + TD / 2 + .15, 10);
  for (let f = 0; f < N; f++) {
    const y = F0 + f * FH;
    box(f % 2 ? 'wall' : 'wall2', TW, FH - .06, TD, TX, y, TZ, .04);
    box('trim', TW + .1, .07, TD + .1, TX, y + FH - .08, TZ, .02);
    for (let c = 0; c < 5; c++) {
      const x = TX - TW / 2 + .4 + c * .7, lit = (f * 3 + c * 5) % 7 < 3;
      if ((c === 1 || c === 3)) { // balconies
        box(lit ? 'warm' : 'glass', .5, .4, .05, x, y + .06, TZ + TD / 2, .01);
        box('wall', .64, .05, .34, x, y + .01, TZ + TD / 2 + .15, .02);
        box('cyan', .64, .17, .03, x, y + .06, TZ + TD / 2 + .31, .01);
      } else box(lit ? 'warm' : 'glass', .44, .34, .05, x, y + .1, TZ + TD / 2, .01);
    }
    for (let c = 0; c < 3; c++) { const lit = (f * 2 + c * 3) % 5 < 2; [1, -1].forEach(s => box(lit ? 'warm' : 'glass', .05, .34, .46, TX + s * TW / 2, y + .1, TZ - .68 + c * .68, .01)); }
  }
  const RY = F0 + N * FH - .02;
  box('roof', TW + .16, .1, TD + .16, TX, RY, TZ, .03);
  [[TW + .16, .04, 0, TD / 2 + .05], [TW + .16, .04, 0, -TD / 2 - .05], [.04, TD + .16, TW / 2 + .05, 0], [.04, TD + .16, -TW / 2 - .05, 0]].forEach(([w, d, x, z]) => box('cyan', w, .2, d, TX + x, RY + .1, TZ + z, .01));
  // Assembly on the roof: long table, neighbors, umbrella, plants
  box('wood', 1.7, .06, .5, TX + .1, RY + .34, TZ + .1, .02); [-.7, .9].forEach(x => box('ink', .06, .26, .3, TX + x, RY + .1, TZ + .1));
  [['blue', -.55, .55], ['coral', .05, .6, 'skin2'], ['sun', .65, .55], ['cyan', -.35, -.38, 'skin2'], ['ink', .35, -.38]].forEach(([m, x, z, s]) => person(m, TX + .1 + x, RY + .1, TZ + .1 + z, s, 1.05));
  person('coral', TX - 1.2, RY + .1, TZ + .1, 'skin', 1.15);
  [[-1.5, -.8], [1.5, -.8], [1.52, .85]].forEach(([x, z]) => { cyl('wall', .13, .1, .2, TX + x, RY + .1, TZ + z, 10); ball('leaf', .2, TX + x, RY + .42, TZ + z); });

  // Low wing on the left
  const WX = -3.6, WZ = -2.2;
  for (let f = 0; f < 3; f++) {
    const y = .1 + f * .64; box(f % 2 ? 'wall' : 'wall2', 2.7, .58, 1.9, WX, y, WZ, .04); box('trim', 2.8, .07, 2, WX, y + .56, WZ, .02);
    for (let c = 0; c < 4; c++) box((f + c * 2) % 3 === 0 ? 'warm' : 'glass', .42, .34, .05, WX - .96 + c * .64, y + .12, WZ + .95, .01);
    for (let c = 0; c < 2; c++) box((f + c) % 2 ? 'warm' : 'glass', .05, .34, .46, WX - 1.35, y + .12, WZ - .35 + c * .75, .01);
  }
  box('leaf2', 2.3, .1, 1.5, WX, 2.06, WZ, .05); [[-.7, .2], [.2, -.3], [.8, .3]].forEach(([x, z]) => ball('leaf', .2, WX + x, 2.25, WZ + z));

  // Pool terrace on the right
  const PX = 4.1, PZ = -1;
  box('path', 3, .14, 3.9, PX, .05, PZ, .05); box('wall', 2, .1, 2.2, PX - .1, .15, PZ - .55, .05); box('water', 1.76, .04, 1.96, PX - .1, .225, PZ - .55, .01);
  [[-.95, 1.25], [0, 1.25]].forEach(([x, z], i) => { box(i ? 'wall' : 'cyan', .3, .08, .8, PX + x, .3, PZ + z, .03); box('wood', .26, .1, .06, PX + x, .19, PZ + z - .3); box('wood', .26, .1, .06, PX + x, .19, PZ + z + .3); });
  cyl('wall', .03, .03, 1.1, PX + 1.15, .19, PZ + 1.1, 8); K.put('coral', new CylinderGeometry(.03, .62, .26, 10), PX + 1.15, 1.32, PZ + 1.1);
  person('sun', PX + .75, .19, PZ + 1.45); ball('skin', .08, PX + .25, .3, PZ - .5); K.put('coral', new CylinderGeometry(.17, .17, .07, 14), PX - .4, .28, PZ - .9);
  box('ink', .55, .4, .34, PX + 1.1, .19, PZ - 1.5, .04); box('trim', .5, .06, .3, PX + 1.1, .59, PZ - 1.5, .02); // grill

  // Gatehouse
  const CX = -2.75, CZ = 1.05;
  box('path', 2.4, .12, 1.7, CX - .1, .03, CZ, .04);
  box('wall', 1.15, .86, .95, CX, .14, CZ, .06); box('blue', 1.4, .12, 1.2, CX, 1, CZ, .05);
  box('warm', .7, .4, .05, CX, .46, CZ + .48, .01); box('warm', .05, .4, .55, CX + .58, .46, CZ, .01); box('wood', .84, .06, .2, CX, .4, CZ + .55, .02);
  person('ink', CX + .82, .15, CZ + .62, 'skin2', 1.2);
  [[-.95, .35, .42], [-.95, .1, .34], [-1.3, .4, .34]].forEach(([x, z, s], i) => { box('box', s, s * .8, s, CX + x, .15 + (i === 1 ? .34 : 0), CZ + (i === 1 ? .33 : z), .02); box('tape', .07, s * .8 + .01, s + .01, CX + x, .15 + (i === 1 ? .34 : 0), CZ + (i === 1 ? .33 : z)); });
  box('ink', .16, .5, .16, -1.45, .1, 1.55, .03);         // gate post

  // Garden
  tree(-5.3, .6, 1.15, .1); tree(-5.1, -1, .9, .1, 'leaf2'); tree(1.75, .9, 1.05, .1); tree(2.15, 1.55, .75, .1, 'leaf2'); tree(5.3, 1.45, .95, .1); tree(-5.35, -3.5, 1.1, .1); tree(2.35, -3.6, 1, .1, 'leaf2'); tree(5.3, -3.6, 1.1, .1);
  [[-1.55, -.35], [1.75, -.3], [1.2, .55]].forEach(([x, z]) => ball('leaf2', .2, x, .2, z));
  // Street lamps
  const bulbs = [[-4.4, 2.45], [1.3, 2.45], [4.6, 2.45]]; bulbs.forEach(([x, z]) => { cyl('ink', .025, .035, 1.25, x, .05, z, 8); box('ink', .3, .05, .1, x, 1.28, z + .08, .02); ball('warm', .07, x, 1.25, z + .1); });
  K.done();

  /* Moving pieces */
  const sub = (fn, x, y, z) => { const g = new Group(); const k = kit(mats, g); fn(k); k.done(); g.position.set(x, y, z); root.add(g); return g; };
  const wheels = (k, w, xs) => xs.forEach(x => [-1, 1].forEach(s => k.put('tire', new CylinderGeometry(.15, .15, .1, 14), x, .15, s * w, Math.PI / 2)));
  const van = sub(k => { k.box('wall', 1.35, .82, .78, -.18, .16, 0, .08); k.box('blue', 1.36, .16, .79, -.18, .34, 0, .02); k.box('wall2', .5, .56, .74, .72, .16, 0, .1); k.box('ink', .3, .24, .75, .77, .42, 0, .04); wheels(k, .36, [-.55, .62]); }, -8.4, .05, 4.05);
  const car = sub(k => { k.box('coral', 1.25, .32, .66, 0, .13, 0, .1); k.box('ink', .7, .26, .56, -.05, .42, 0, .09); k.box('coral', .56, .05, .54, -.05, .65, 0, .02); wheels(k, .3, [-.38, .38]); }, .15, .05, 6);
  car.rotation.y = Math.PI / 2;
  const gate = new Group(); { const k = kit(mats, gate); for (let i = 0; i < 6; i++) k.box(i % 2 ? 'wall' : 'coral', .3, .09, .06, .16 + i * .3, -.045, 0); k.done(); } gate.position.set(-1.42, .56, 1.55); root.add(gate);
  const parcel = sub(k => { k.box('box', .62, .5, .62, 0, 0, 0, .03); k.box('tape', .11, .505, .625, 0, 0, 0); k.box('paint', .2, .14, .01, -.16, .1, .312); }, -2.75, 1.12, 1.05);

  // What each stop shows, near its place. `at` is where the pin points, `pos` where the plate floats.
  const props = {
    paq: { at: [-2.75, 1.15, 1.05], pos: [-2.55, 2.45, 1.15], s: 1.05 },
    vis: { at: [-.1, .7, 1.6], pos: [.95, 1.75, 1.75], s: .95 },
    amen: { at: [4, .5, -1], pos: [4.1, 1.95, -.6], s: 1.05 },
    fin: { at: [1.2, 3.2, -.8], pos: [2.05, 3.55, -.15], s: 1.1 },
    asam: { at: [.2, 5.6, -1.9], pos: [.25, 6.75, -1.7], s: 1.1 },
    ia: { at: [-3.6, 2.4, -1.6], pos: [-3.6, 3.35, 0], s: 1.12 },
    adm: { at: [0, 3, -.8], pos: [-2.5, 4.3, -.5], s: 1.35 },
  };
  Object.entries(props).forEach(([k, p]) => { p.g = plate(k, .001); p.g.position.set(...p.pos); p.k = 0; root.add(p.g); });
  return { mats, root, van, car, gate, parcel, props };
}

// Camera stops: target, angle around the building, height angle, and the radius that must fit on screen
const HOME = { t: [-.05, 2.05, -.2], yaw: .42, el: .36, w: 13.4, h: 9.3 };
const STOPS = [
  { k: 'paq', t: [-2.6, 1.45, 1], yaw: -.28, el: .3, w: 4.2, h: 3.7 },
  { k: 'vis', t: [.1, 1.05, 1.7], yaw: .3, el: .34, w: 4.4, h: 3.5 },
  { k: 'amen', t: [4, 1.1, -.7], yaw: .55, el: .48, w: 4.6, h: 3.8 },
  { k: 'fin', t: [1.05, 3.35, -.7], yaw: .4, el: .12, w: 4.4, h: 3.7 },
  { k: 'asam', t: [.2, 6.05, -1.9], yaw: -.25, el: .34, w: 4.6, h: 3.6 },
  { k: 'ia', t: [-3.4, 3.05, -.3], yaw: -.2, el: .14, w: 4.4, h: 4.1 },
];
// Extra stop for the feature pages: the whole building, from the left
const PLACES = { ...Object.fromEntries(STOPS.map((s) => [s.k, s])), home: HOME, adm: { k: 'adm', t: [-.6, 3.1, -1], yaw: -.42, el: .24, w: 8.4, h: 7.4 } };
const posesOf = (R) => R._ ??= {
  hero: { ...PLACES[R.hero], w: PLACES[R.hero].w * (R.zoom || 1), h: PLACES[R.hero].h * (R.zoom || 1) },
  // Each card turns a little around its place, so swiping always moves the building
  path: (R.path || []).map((k, i, a) => { const s = PLACES[k], z = k === 'home' ? 1 : 1.3; return { ...s, w: s.w * z, h: s.h * z, yaw: s.yaw + (i - (a.length - 1) / 2) * .17 }; }),
};
// Light through the day: 0 = morning, 1 = night
const DAY = [
  { at: 0, sky: 0xffffff, gnd: 0xb9cfe8, hi: 2.1, sun: 0xfff3dd, si: 2.2, lamp: 0 },
  { at: .55, sky: 0xffeedd, gnd: 0xc3bfdc, hi: 1.9, sun: 0xffc98a, si: 2.3, lamp: .35 },
  { at: 1, sky: 0xa9bcf2, gnd: 0x5a6ba8, hi: 1.55, sun: 0x9fb4ff, si: .95, lamp: 1.35 },
];
const cA = new Color(), cB = new Color();
function setDay(S, mats, k) {
  let i = k < DAY[1].at ? 0 : 1; const a = DAY[i], b = DAY[i + 1], t = clamp((k - a.at) / (b.at - a.at));
  S.hemi.color.copy(cA.set(a.sky)).lerp(cB.set(b.sky), t); S.hemi.groundColor.copy(cA.set(a.gnd)).lerp(cB.set(b.gnd), t); S.hemi.intensity = lerp(a.hi, b.hi, t);
  S.sun.color.copy(cA.set(a.sun)).lerp(cB.set(b.sun), t); S.sun.intensity = lerp(a.si, b.si, t); mats.warm.emissiveIntensity = lerp(a.lamp, b.lamp, t);
  mats.water.emissiveIntensity = lerp(.25, .75, k);
}

export function mountWorld(host) {
  const box = host.querySelector('.w-canvas'), S = stage(box, { shadow: matchMedia('(max-width: 900px)').matches ? 1024 : 2048 });
  const W = buildWorld(S.scene), { renderer, scene, cam, cv } = S, TAN = Math.tan(cam.fov * Math.PI / 360);
  let vw = 1, vh = 1, raf = 0, last = 0, seen = true, awake = 0, T = 0, t0 = 0, drag = 0, vel = 0, down = null, first = true;
  const cur = { t: new Vector3(...HOME.t), yaw: HOME.yaw, el: HOME.el, dist: 40, cx: .5, cy: .5, day: 0 }, v3 = new Vector3();
  const st = () => window.urbWorld || { v: 0, p: 0, freeA: { x: .5, y: .5, w: 1, h: .5 }, freeB: { x: .5, y: .3, w: 1, h: .4 } };
  // Distance at which a w×h box fills the free area of the screen (the part text does not cover)
  const fit = (s, f) => Math.max(s.h / (2 * TAN * f.h), s.w / (2 * TAN * f.w * (vw / vh)));
  const goal = () => {
    const { v, p, freeA, freeB, route: R } = st(), H0 = R ? posesOf(R).hero : HOME, list = R ? posesOf(R).path : STOPS, n = list.length;
    const i = Math.max(0, Math.min(n - 2, Math.floor(p))), k = smooth(clamp(p - i)), A = list[i] || H0, B = list[i + 1] || A, e = smooth(v), fB = freeB || freeA;
    const mid = Math.sin(k * Math.PI) * (A.k === B.k ? .06 : .22); // pull back a little between stops so the trip reads
    const o = { t: A.t.map((a, j) => lerp(H0.t[j], lerp(a, B.t[j], k), e)), yaw: lerp(H0.yaw, lerp(A.yaw, B.yaw, k), e), el: lerp(H0.el, lerp(A.el, B.el, k), e) };
    o.dist = lerp(fit(H0, freeA), lerp(fit(A, fB), fit(B, fB), k) * (1 + mid), e);
    o.cx = lerp(freeA.x, fB.x, e); o.cy = lerp(freeA.y, fB.y, e);
    o.day = window.urbShot?.day ?? (R ? lerp(R.day[0], R.day[1], e * clamp(p / Math.max(1, n - 1))) : e * clamp(p / 5));
    return o;
  };
  const wake = (s = 9) => { awake = Math.max(awake, T + s); if (!raf && seen) { last = 0; raf = requestAnimationFrame(tick); } };
  const place = (o, dt) => {
    const r = first ? 1e3 : 7;
    ['x', 'y', 'z'].forEach((a, j) => { cur.t[a] = ease(cur.t[a], o.t[j], dt, r); });
    ['yaw', 'el', 'dist', 'cx', 'cy', 'day'].forEach(k => { cur[k] = ease(cur[k], o[k], dt, r); });
    const sway = Math.sin(T * .35) * .05 * (1 - st().v), a = cur.yaw + drag + sway;
    cam.position.set(cur.t.x + Math.sin(a) * Math.cos(cur.el) * cur.dist, cur.t.y + Math.sin(cur.el) * cur.dist, cur.t.z + Math.cos(a) * Math.cos(cur.el) * cur.dist);
    cam.lookAt(cur.t); cam.setViewOffset(vw, vh, (.5 - cur.cx) * vw, (.5 - cur.cy) * vh, vw, vh);
  };
  const act = (dt) => { // the life of the building
    const { v, p, route: R } = st(), q = T - t0, now = Math.round(p);
    // Where the visitor is looking, and which plate floats there (feature pages show the phone in the tour instead)
    const key = R ? (v < .5 || !R.path ? R.hero : R.path[now]) : v > .5 ? STOPS[now].k : null, tag = R ? (v < .4 ? R.hero : null) : v > .55 ? STOPS[now].k : null;
    const vx = q < 2.2 ? lerp(-8.4, -3.1, 1 - Math.pow(1 - clamp(q / 2.2), 3)) : -3.1; W.van.position.x = vx;
    const visit = R ? (key === 'vis' ? 1 : 0) : v > .5 ? clamp(1 - Math.abs(p - 1) * 1.6) : 0, open = R ? visit && v > .3 : visit > .35;
    W.gate.rotation.z = ease(W.gate.rotation.z, open ? 1.25 : .03, dt, 5);
    const cz = R ? (R.hero !== 'vis' ? 5.35 : v < .5 ? 2.6 : .55) : v < .5 ? 5.35 : p > 1.4 ? .55 : lerp(5.35, 2.6, visit); W.car.position.z = ease(W.car.position.z, cz, dt, 2.6); W.car.visible = W.car.position.z < 5.2;
    W.car.scale.setScalar(clamp((5.2 - W.car.position.z) * 2.5, .001, 1));
    const paqOn = tag === 'paq';
    const py = paqOn ? 1.42 + Math.sin(T * 2.2) * .06 : 1.12; W.parcel.position.y = ease(W.parcel.position.y, py, dt, 6); W.parcel.rotation.y = ease(W.parcel.rotation.y, paqOn ? W.parcel.rotation.y + .6 : 0, dt, paqOn ? 1 : 4);
    Object.entries(W.props).forEach(([k, P], i) => {
      const on = tag === k ? 1 : 0; P.vel = (P.vel || 0) + ((on - P.k) * 170 - (P.vel || 0) * 17) * dt; P.k = clamp(P.k + P.vel * dt, 0, 1.2);
      const h = window.urbHop, hs = h && h.k === k ? Math.max(0, 1 - (performance.now() - h.t) / 600) : 0;
      P.g.visible = P.k > .01; P.g.scale.setScalar(Math.max(.001, P.k * P.s * (1 + Math.sin(hs * Math.PI) * .16)));
      P.g.position.y = P.pos[1] + Math.sin(T * 1.6 + i) * .04; P.g.quaternion.copy(cam.quaternion);
    });
    setDay(S, W.mats, cur.day);
    host.style.setProperty('--day', cur.day.toFixed(3)); host.style.setProperty('--v', clamp(v * 2 - 1).toFixed(2));
  };
  const pins = [...host.querySelectorAll('.w-pin')];
  const pin = () => { const o = 1 - clamp(st().v * 2.6); if (o <= 0 && pin.off) return; pin.off = o <= 0;
    pins.forEach(el => { v3.set(...W.props[el.dataset.k].at).project(cam); el.style.transform = `translate(${((v3.x + 1) / 2 * vw).toFixed(1)}px,${((1 - v3.y) / 2 * vh).toFixed(1)}px)`; });
    host.style.setProperty('--pins', o.toFixed(2)); host.classList.toggle('pins-off', o < .4); };
  let skip = 0;
  function tick(t) {
    raf = 0; if (!seen) return;
    const dt = Math.min(.05, (t - (last || t - 16)) / 1000); last = t; T += dt;
    if (!down) { drag += vel * dt; vel *= Math.exp(-dt * 4); if (st().v > .5) drag = ease(drag, 0, dt, 1.6); }
    place(goal(), dt); act(dt); first = false; renderer.render(scene, cam); pin();
    if (T < awake || down || Math.abs(vel) > .02) raf = requestAnimationFrame(tick);
  }
  const resize = () => { const r = box.getBoundingClientRect(); vw = r.width; vh = Math.max(1, r.height); renderer.setSize(vw, vh, false); cam.aspect = vw / vh; cam.updateProjectionMatrix(); wake(1); };
  new ResizeObserver(resize).observe(box);
  window.addEventListener('urb:world', () => wake(7));
  // Sideways drags turn the building; vertical ones keep scrolling the page (touch-action: pan-y)
  cv.addEventListener('pointerdown', e => { down = { x: e.clientX, t: performance.now() }; vel = 0; cv.setPointerCapture?.(e.pointerId); wake(12); });
  cv.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - down.x, n = performance.now(); drag -= dx * .009; vel = clamp(-dx * .009 / Math.max(.008, (n - down.t) / 1000), -5, 5); down = { x: e.clientX, t: n }; if (Math.abs(dx) > 1) host.classList.add('touched'); });
  const up = () => { if (down && performance.now() - down.t > 90) vel = 0; down = null; wake(9); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  new IntersectionObserver(es => { seen = es[0].isIntersecting; if (seen) wake(6); }).observe(host);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(6); });
  resize(); T = 0; t0 = window.urbShot ? -10 : .25; if (window.urbShot) window.urbMaqueta = { W, S, render: () => { first = true; place(goal(), 1); for (let i = 0; i < 90; i++) act(.03); place(goal(), 1); act(.0); renderer.render(scene, cam); } };
  wake(14);
  requestAnimationFrame(() => requestAnimationFrame(() => { host.classList.add('gl'); window.dispatchEvent(new Event('urb:world-ready')); }));
}

/* ── El edificio de la cotización ── one floor per few apartments, one window column per resident feature,
   one roof light per admin feature, one booth per gate. Draws only when something changes. */
export function mountQuote(host) {
  const box = host.querySelector('.tw-svg'), { renderer, scene, cam } = stage(box, { shadow: 512 }), mats = M(), W = 2.7, D = 1.7, FH = .34, LOB = .55, MAX = 12;
  let P = null, raf = 0, last = 0, seen = false, yaw = .55, tyaw = .55, h = 3, ch = 3, down = null;
  const mesh = (m, w, hh, d, r = .03) => { const o = new Mesh(new RoundedBoxGeometry(w, hh, d, 2, r), m); o.castShadow = o.receiveShadow = true; return o; };
  const OFF = new Color(0xc3d1e4), lamps = [];
  const lamp = (g, key, col, w, hh, d, x, y, z) => { const m = new MeshBasicMaterial({ color: OFF.clone() }), o = new Mesh(new BoxGeometry(w, hh, d), m); o.position.set(x, y, z); g.add(o); const l = { m, key, on: 0, k: 0, c: new Color(col) }; lamps.push(l); return l; };
  const gnd = new Mesh(new CylinderGeometry(3, 3, .16, 56), mats.grass); gnd.position.set(-.35, -.08, .1); gnd.receiveShadow = true; scene.add(gnd);
  const rim = new Mesh(new CylinderGeometry(3.12, 3.02, .3, 56), mats.base); rim.position.set(-.35, -.2, .1); scene.add(rim);
  const lob = mesh(mats.ink, W - .2, LOB, D - .2); lob.position.y = LOB / 2; scene.add(lob);
  const door = mesh(mats.glass, .8, .4, .05, .01); door.position.set(0, .22, D / 2 - .09); scene.add(door);
  const trees = new Group(); { const k = kit(mats, trees); k.tree(1.95, .9, .95, 0); k.tree(1.75, -1, .8, 0, 'leaf2'); k.tree(-1.9, -1.3, 1.05, 0); k.done(); } scene.add(trees);
  let floors, crown, booths;
  const build = (keys) => {
    const cw = (W - .3) / keys.res.length;
    floors = [...Array(MAX)].map((_, f) => { const g = new Group(), b = mesh(f % 2 ? mats.wall : mats.wall2, W, FH - .04, D); g.add(b); const t = mesh(mats.trim, W + .07, .045, D + .07, .01); t.position.y = FH / 2 - .02; g.add(t);
      const ls = keys.res.map((k, i) => lamp(g, k, 0x155eef, cw - .09, FH - .15, .03, -W / 2 + .15 + cw * (i + .5), -.01, D / 2));
      keys.res.slice(0, 4).forEach((k, i) => ls.push(lamp(g, k, 0x155eef, .03, FH - .15, .25, W / 2, -.01, D / 2 - .28 - i * .38)));
      g.visible = false; g.position.y = LOB + FH * (f + .5); scene.add(g); return { g, ls, a: 0, v: 0, ta: 0, y: LOB + FH * (f + .5) }; });
    crown = { g: new Group(), y: LOB, ty: LOB }; crown.g.add(mesh(mats.roof, W + .1, .1, D + .1)); const sw = (W - .3) / keys.adm.length;
    crown.ls = keys.adm.map((k, i) => { const b = mesh(mats.wall, sw - .12, .3, .8); b.position.set(-W / 2 + .15 + sw * (i + .5), .2, 0); crown.g.add(b); return lamp(crown.g, k, 0xffb02e, sw - .26, .16, .03, -W / 2 + .15 + sw * (i + .5), .2, .41); }); scene.add(crown.g);
    booths = [0, 1, 2].map(b => { const g = new Group(), w = mesh(mats.wall, .55, .5, .5); w.position.y = .25; g.add(w); const r = mesh(mats.blue, .68, .09, .64); r.position.y = .53; g.add(r); const ls = keys.cas.map((k, i) => lamp(g, k, 0x12b5a0, .17, .17, .03, -.12 + i * .24, .3, .25)); g.position.set(-W / 2 - .5 - b * .74, 0, D / 2 + .3 - b * .42); g.scale.setScalar(.001); scene.add(g); return { g, ls, a: 0, ta: 0 }; });
  };
  const kick = () => { if (!raf && seen) { last = 0; raf = requestAnimationFrame(tick); } };
  function tick(t) {
    raf = 0; const dt = Math.min(.04, (t - (last || t - 16)) / 1000); last = t; let mv = !!down;
    const near = (a, b, e = .002) => { if (Math.abs(a - b) > e) mv = true; };
    if (P) {
      floors.forEach((F, i) => { F.v += ((F.ta - F.a) * 190 - F.v * 19) * dt; F.a += F.v * dt; near(F.a, F.ta); F.g.visible = F.a > .02; F.g.scale.set(clamp(F.a, .01, 1.1), clamp(F.a, .01, 1.2), clamp(F.a, .01, 1.1)); F.g.position.y = F.y + (1 - clamp(F.a)) * .5; });
      crown.y = ease(crown.y, crown.ty, dt, 9); near(crown.y, crown.ty); crown.g.position.y = crown.y + .03;
      booths.forEach(B => { B.a = ease(B.a, B.ta, dt, 9); near(B.a, B.ta); B.g.visible = B.a > .02; B.g.scale.setScalar(Math.max(.001, B.a)); });
      lamps.forEach(l => { l.k = ease(l.k, l.on, dt, 10); near(l.k, l.on); l.m.color.copy(OFF).lerp(l.c, l.k); });
    }
    ch = ease(ch, h, dt, 6); near(ch, h); yaw = ease(yaw, tyaw, dt, 7); near(yaw, tyaw);
    const TAN = Math.tan(cam.fov * Math.PI / 360), dist = Math.max((ch + 1.5) / (2 * TAN), 7.9 / (2 * TAN * cam.aspect)), cy = ch * .46;
    cam.position.set(-.35 + Math.sin(yaw) * dist * .94, cy + dist * .3, Math.cos(yaw) * dist * .94); cam.lookAt(-.35, cy, 0); renderer.render(scene, cam);
    if (mv) raf = requestAnimationFrame(tick);
  }
  const apply = (p) => {
    if (!P) build(p.keys); P = p; h = LOB + FH * p.floors + .4; crown.ty = LOB + FH * p.floors;
    floors.forEach((F, i) => { F.ta = i < p.floors ? 1 : 0; F.ls.forEach(l => { l.on = p.on.res.includes(l.key) ? 1 : 0; }); });
    crown.ls.forEach(l => { l.on = p.on.adm.includes(l.key) ? 1 : 0; });
    booths.forEach((B, i) => { B.ta = i < Math.min(3, p.casetas) ? 1 : 0; B.ls.forEach(l => { l.on = p.on.cas.includes(l.key) ? 1 : 0; }); }); kick();
  };
  const resize = () => { const r = box.getBoundingClientRect(); if (!r.width) return; renderer.setSize(r.width, r.height, false); cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix(); kick(); };
  host.addEventListener('pointerdown', e => { down = { x: e.clientX }; kick(); });
  host.addEventListener('pointermove', e => { if (!down) return; tyaw -= (e.clientX - down.x) * .012; down.x = e.clientX; kick(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => host.addEventListener(n, () => { if (down) { down = null; tyaw = .55 + Math.round((tyaw - .55) / (2 * Math.PI)) * 2 * Math.PI; kick(); } }));
  new ResizeObserver(resize).observe(box);
  new IntersectionObserver(es => { seen = es[0].isIntersecting; kick(); }).observe(host);
  window.addEventListener('urb:plan', e => apply(e.detail)); resize(); if (window.urbPlan) apply(window.urbPlan);
  requestAnimationFrame(() => host.classList.add('gl'));
}
