// Hotel batu tiga lantai: fasad, balkon, kolam lengkung, dan teras. Ketiga kamar yang bisa dimasuki ada di lantai dasar.
import * as THREE from 'three';
import * as G from './geo.js';

/** Kolam setengah elips: sisi lurus di teras (z = z0), sisi lengkung menghadap taman dan laut. */
export const KOLAM = { cx: 2.15, z0: 4.2, a: 7.15, b: 5.6, y: -0.05, dalam: 1.45 };
export const diKolam = (x, z, p = 0) => z > KOLAM.z0 - p && ((x - KOLAM.cx) / (KOLAM.a + p)) ** 2 + ((z - KOLAM.z0) / (KOLAM.b + p)) ** 2 < 1;
export const SAYAP = { x0: -13.7, x1: -7.6, z0: -6.2, z1: -1.0 };
export const diSayap = (x, z, p = 0) => x > SAYAP.x0 - p && x < SAYAP.x1 + p && z > SAYAP.z0 - 1 - p && z < SAYAP.z1 + p;
export const PELATARAN = 11; // batas depan pelataran batu (z)

const L1 = 3.2, L2 = 3.45, L3 = 6.95, ATAP = 10.25;

const busur = (p, x, r, z0) => { for (let i = 0; i <= 72; i++) { const t = Math.PI * i / 72; p.push([x + Math.cos(t) * (KOLAM.a + r), z0 + Math.sin(t) * (KOLAM.b + r)]); } return p; };
const bentuk = (pts) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
/** Pelat mendatar setebal h dengan permukaan atas di y. */
const pelat = (shape, h, y) => { const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, y - h, 0); return g; };
const cincin = (p, q) => { const { cx, z0 } = KOLAM; return bentuk([...busur([], cx, q, z0), ...busur([], cx, p, z0).reverse()]); };

export function buatKolam(scene, B, M, { rbox, r }) {
  const { cx, z0, a, b, y, dalam } = KOLAM, penuh = (p) => bentuk(busur([], cx, p, z0));
  B.add(M.ubin, pelat(penuh(0.2), 0.1, -dalam));
  B.add(M.ubin, pelat(cincin(0, 0.24), dalam + 0.02, y + 0.022));             // dinding lengkung; airnya rata dengan bibir
  B.box(M.ubin, a * 2 + 0.4, dalam, 0.2, cx, -dalam / 2 - 0.02, z0 - 0.1);
  B.box(M.ubin, a * 1.1, 0.42, 0.5, cx - 0.4, -dalam + 0.21, z0 + 0.25);       // bangku di dalam air
  for (let i = 0; i < 4; i++) B.box(M.ubin, 0.34, 1.2 - i * 0.29, 1.5, cx - a + 0.85 + i * 0.34, -dalam + (1.2 - i * 0.29) / 2, z0 + 0.78);
  // palung limpahan di balik bibir, lalu tepian batu
  B.add(M.ubin, pelat(cincin(0.2, 0.85), 0.1, -0.6)); B.add(M.batu, pelat(cincin(0.8, 1.0), 2.4, -0.02)); B.add(M.paving, pelat(cincin(0.78, 1.22), 0.07, 0.04));
  const air = (shape, h) => {
    const g = new THREE.ShapeGeometry(shape, 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 2.6, p.getZ(i) / 2.6);
    const m = new THREE.Mesh(G.validate(g, 'air') || g, M.air); m.position.y = h; m.userData.noAO = true; m.receiveShadow = true; scene.add(m);
  };
  air(penuh(0.02), y); air(cincin(0.24, 0.8), -0.4);

  // pelataran batu di sekeliling kolam
  const luar = [[-9, z0 - 0.4], [cx - a - 0.8, z0 - 0.4], ...busur([], cx, 0.8, z0).reverse(), [cx + a + 0.8, z0], [9.2, z0 + 3.4], [9.2, PELATARAN], [-9, PELATARAN]];
  const s = bentuk([[-9, z0], [cx - a - 0.8, z0], ...busur([], cx, 0.8, z0).reverse().filter(([x, z]) => x < 9.2), [9.2, PELATARAN], [-9, PELATARAN]]); void luar;
  B.add(M.andesit, pelat(s, 0.3, -0.012));
  const u = 0.72;
  for (let x = -9; x < 9.1; x += u) for (let z = z0; z < PELATARAN - 0.1; z += u) {
    if ([[0, 0], [u, 0], [0, u], [u, u]].some(([i, j]) => diKolam(x + i, z + j, 1.12))) continue;
    rbox(M.paving, u - 0.012, 0.05, u - 0.012, 0.008, x + u / 2, (r() - 0.5) * 0.003, z + u / 2, { vary: 0.14 });
  }
  // teras depan hotel
  const w = 18 / 22, d = 4.2 / 5; for (let i = 0; i < 22; i++) for (let j = 0; j < 5; j++) rbox(M.paving, w - 0.012, 0.05, d - 0.012, 0.008, -9 + w * (i + 0.5), (r() - 0.5) * 0.003, d * (j + 0.5), { vary: 0.14 });
  for (let i = 0; i < 16; i++) rbox(M.paving, a * 2 / 16 - 0.006, 0.07, 0.4, 0.018, cx - a + a * 2 / 16 * (i + 0.5), 0.012, z0 - 0.16, { vary: 0.1 });
}

/** Lubang jendela: persegi atau melengkung di atas. */
function lubang({ x, y, w, h, arch }, k = 0) {
  const p = new THREE.Path(), a = w / 2 + k, y0 = y, ys = arch ? y + h - w / 2 : y + h + k;
  p.moveTo(x - a, y0); p.lineTo(x + a, y0); p.lineTo(x + a, ys);
  if (arch) p.absarc(x, ys, a, 0, Math.PI, false); else p.lineTo(x - a, ys);
  p.lineTo(x - a, y0); return p;
}
const jadiShape = (path) => new THREE.Shape(path.getPoints(24));

export function buatHotel(scene, B, M, { rbox, cyl, lathe, light }) {
  const ext = (mat, shape, t, x, y, z, o = {}) => B.add(mat, new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 24 }), { x, y, z, ...o });
  /** Dinding x0..x1, y0..y1 dengan lubang; permukaan depannya di z. */
  const dinding = (x0, x1, y0, y1, z, lub, o = {}, t = 0.34) => {
    const s = new THREE.Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((q) => new THREE.Vector2(...q))); s.holes = lub.map((l) => lubang(l));
    ext(M.fasad, s, t, 0, 0, z - t, o);
  };
  /** Bingkai batu, kusen perunggu, kaca, dan gorden untuk satu lubang. */
  const jendela = (l, z, { kolom = 2, ambang = [], kunci = true, gorden = true } = {}, o = {}) => {
    const { x, y, w, h, arch } = l, ys = arch ? y + h - w / 2 : y + h, f = 0.055, zk = z - 0.2;
    const s = jadiShape(lubang(l, 0.17)); s.holes = [lubang(l)]; ext(M.trim, s, 0.12, 0, 0, z - 0.03, o);
    if (arch && kunci) B.box(M.trim, 0.22, 0.42, 0.2, x, y + h + 0.1, z + 0.05, o);
    if (!arch) { B.box(M.trim, w + 0.62, 0.1, 0.26, x, y + h + 0.32, z + 0.1, o); B.box(M.trim, w + 0.46, 0.08, 0.17, x, y + h + 0.23, z + 0.06, o); }
    const k = jadiShape(lubang(l)); k.holes = [lubang({ ...l, y: y + f, w: w - f * 2, h: h - f * 2 })]; ext(M.kusen, k, 0.07, 0, 0, zk, o);
    for (let i = 1; i < kolom; i++) { const q = x - w / 2 + w * i / kolom, top = arch ? ys + Math.sqrt(Math.max(0, (w / 2) ** 2 - (q - x) ** 2)) : ys; B.box(M.kusen, f, top - y, 0.06, q, (top + y) / 2, zk + 0.03, o); }
    for (const q of ambang) B.box(M.kusen, w, f, 0.06, x, q, zk + 0.03, o);
    B.add(M.kaca, new THREE.ShapeGeometry(jadiShape(lubang(l)), 24), { z: zk + 0.03, ...o });
    if (gorden) for (const q of [-1, 1]) B.add(M.gorden, G.curtain(Math.min(0.5, w * 0.27), ys - y + (arch ? w * 0.22 : 0), x + q + y), { x: x + q * (w / 2 - 0.2), y: y + 0.02, z: zk - 0.24, ...o });
  };
  /** Ruang menyala di balik jendela. */
  const ruang = (x0, x1, y, h, z, d = 3.1) => {
    const c = (x0 + x1) / 2, w = x1 - x0;
    B.box(M.hangat, w, h, 0.06, c, y + h / 2, z - d); for (const q of [x0, x1]) B.box(M.hangat, 0.06, h, d, q, y + h / 2, z - d / 2);
    B.box(M.hangat, w, 0.06, d, c, y + h, z - d / 2); B.box(M.lantai, w, 0.06, d, c, y + 0.01, z - d / 2);
    B.box(M.gelapDalam, w * 0.62, 1.2, 0.05, c, y + 0.75, z - d + 0.06); B.box(M.tenun, w * 0.3, 0.7, 0.03, c, y + 1.95, z - d + 0.06);
    for (const q of [-1, 1]) { lathe(M.kap, [[0.2, 0], [0.13, 0.26]], c + q * w * 0.37, y + 1.05, z - d + 0.45); cyl(M.logamDalam, 0.02, 0.03, 1.05, c + q * w * 0.37, y + 0.53, z - d + 0.45, { seg: 10 }); }
    lathe(M.kap, [[0.3, 0], [0.26, 0.24]], c, y + h - 0.75, z - d * 0.5);
  };
  const pagar = (x0, z0, x1, z1, y, h = 0.98) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.125)), ry = -Math.atan2(z1 - z0, x1 - x0), len = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    B.box(M.besi, len, 0.045, 0.06, cx, y + h, cz, { ry }); for (const q of [0.1, h - 0.17]) B.box(M.besi, len, 0.022, 0.026, cx, y + q, cz, { ry });
    for (let i = 0; i <= n; i++) { const t = i / n, px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t, b = i % 8 === 0; B.box(M.besi, b ? 0.04 : 0.014, h, b ? 0.04 : 0.014, px, y + h / 2, pz, { ry }); if (!b && i % 2) B.add(M.besi, new THREE.TorusGeometry(0.042, 0.006, 5, 12), { x: px, y: y + h - 0.11, z: pz, ry }); }
  };
  /** Lis bertingkat di sekeliling blok (sisi depan, kiri, kanan). */
  const lis = (x0, x1, z0, z1, y, k = 1, gigi = true) => {
    [[0.06, 0.1, 0.07], [0.16, 0.1, 0.16], [0.28, 0.13, 0.26]].forEach(([p, h, dy]) => B.box(M.trim, x1 - x0 + p * 2 * k, h * k, z1 - z0 + p * k, (x0 + x1) / 2, y + dy * k, (z0 + z1 + p * k) / 2));
    if (!gigi) return;
    for (let x = x0 + 0.08; x < x1; x += 0.2 * k) B.box(M.trim, 0.1 * k, 0.1 * k, 0.1 * k, x, y + 0.08 * k, z1 + 0.11 * k);
    for (let z = z0 + 0.1; z < z1; z += 0.2 * k) for (const q of [x0 - 0.11 * k, x1 + 0.11 * k]) B.box(M.trim, 0.1 * k, 0.1 * k, 0.1 * k, q, y + 0.08 * k, z);
  };
  const pilaster = (x, y0, y1, z, w = 0.5) => {
    B.box(M.trim, w, y1 - y0, 0.16, x, (y0 + y1) / 2, z + 0.07); B.box(M.trim, w + 0.12, 0.24, 0.24, x, y0 + 0.12, z + 0.09);
    B.box(M.trim, w + 0.08, 0.08, 0.22, x, y1 - 0.3, z + 0.08); B.box(M.trim, w + 0.16, 0.14, 0.28, x, y1 - 0.08, z + 0.1);
  };
  const tiang = (x, z, h) => lathe(M.trim, [[0, 0], [0.27, 0], [0.27, 0.1], [0.23, 0.14], [0.25, 0.2], [0.195, 0.26], [0.19, 1.1], [0.165, h - 0.34], [0.2, h - 0.3], [0.17, h - 0.26], [0.17, h - 0.2], [0.27, h - 0.08], [0.27, h], [0, h]], x, 0.02, z);
  const lampuDinding = (x, y, z) => {
    B.box(M.besi, 0.13, 0.3, 0.03, x, y, z + 0.015); B.box(M.besi, 0.02, 0.02, 0.14, x, y + 0.12, z + 0.08);
    for (const s of [-1, 1]) for (const q of [-1, 1]) B.box(M.besi, 0.012, 0.32, 0.012, x + s * 0.07, y, z + 0.16 + q * 0.07);
    B.add(M.besi, new THREE.ConeGeometry(0.13, 0.12, 4), { x, y: y + 0.22, z: z + 0.16, ry: Math.PI / 4 }); B.box(M.besi, 0.17, 0.02, 0.17, x, y - 0.16, z + 0.16); cyl(M.lampu, 0.035, 0.035, 0.2, x, y - 0.03, z + 0.16, { seg: 12 });
  };

  // ---------- blok utama ----------
  const Z = 0.2, X = 7.75;
  for (const s of [-1, 1]) B.box(M.fasad, 0.24, L1 + 0.1, 6.4, s * 7.68, L1 / 2, -3.02, { grain: 'z' });
  B.box(M.fasad, 15.5, ATAP, 0.2, 0, ATAP / 2, -6.15);
  for (const x of [-7.5, -2.5, 2.5, 7.5]) { B.box(M.fasad, 0.5, L1, 0.34, x, L1 / 2, 0.08); pilaster(x, 0.02, L1 - 0.02, 0.2, 0.44); }
  B.box(M.fasad, 15.5, 0.46, 0.34, 0, 2.98, 0.09);
  lis(-X, X, -6.2, Z, L1 - 0.12, 0.7, false);
  // lantai 2 dan 3
  for (const bx of [-5, 5]) {
    const a = bx > 0 ? 2.5 : -X, b = bx > 0 ? X : -2.5;
    const w2 = [-1.18, 1.18].map((d) => ({ x: bx + d, y: L2 + 0.02, w: 1.5, h: 2.45 })), w3 = [-1.18, 1.18].map((d) => ({ x: bx + d, y: L3 + 0.02, w: 1.4, h: 2.55, arch: true }));
    dinding(a, b, L1, ATAP, Z, [...w2, ...w3]);
    w2.forEach((l) => jendela(l, Z, { ambang: [L2 + 1.98] })); w3.forEach((l) => jendela(l, Z, { ambang: [L3 + 1.86] }));
    ruang(bx - 2.42, bx + 2.42, L2 - 0.02, 3.1, -0.2); ruang(bx - 2.42, bx + 2.42, L3 - 0.02, 3.1, -0.2);
    // balkon lantai 2 di atas tiang, balkon lantai 3 di atas konsol
    const p0 = bx - 2.62, p1 = bx + 2.62;
    B.box(M.trim, 5.24, 0.2, 1.9, bx, L2 - 0.12, 1.12); B.box(M.trim, 5.36, 0.09, 1.98, bx, L2 - 0.02, 1.12); B.box(M.trim, 5.0, 0.22, 0.3, bx, L2 - 0.33, 1.86);
    pagar(p0 + 0.06, 1.98, p1 - 0.06, 1.98, L2 + 0.02); for (const q of [p0 + 0.06, p1 - 0.06]) pagar(q, 0.3, q, 1.98, L2 + 0.02);
    for (const d of [-2.35, 2.35]) tiang(bx + d, 1.86, L2 - 0.44);
    B.box(M.trim, 5.0, 0.18, 1.05, bx, L3 - 0.1, 0.7); B.box(M.trim, 5.12, 0.08, 1.13, bx, L3 - 0.01, 0.7);
    for (const d of [-2.2, -1.1, 0, 1.1, 2.2]) { B.box(M.trim, 0.16, 0.2, 0.8, bx + d, L3 - 0.28, 0.6); B.box(M.trim, 0.16, 0.22, 0.4, bx + d, L3 - 0.46, 0.4); }
    pagar(p0 + 0.18, 1.16, p1 - 0.18, 1.16, L3 + 0.03); for (const q of [p0 + 0.18, p1 - 0.18]) pagar(q, 0.3, q, 1.16, L3 + 0.03);
    lampuDinding(bx, L2 + 1.75, Z); lampuDinding(bx, L3 + 1.75, Z);
  }
  // bagian tengah menonjol dengan jendela lengkung dua lantai
  const Zc = 0.62, besar = { x: 0, y: L2 + 0.02, w: 3.0, h: 6.05, arch: true };
  dinding(-2.5, 2.5, L1, ATAP + 0.35, Zc, [besar], {}, 0.6);
  jendela(besar, Zc, { kolom: 4, ambang: [L2 + 1.5, L2 + 3.0, L2 + 4.55], gorden: false });
  { const s = jadiShape(lubang(besar, 0.42)); s.holes = [lubang(besar, 0.3)]; ext(M.trim, s, 0.1, 0, 0, Zc - 0.02); }
  for (const x of [-2.18, 2.18]) pilaster(x, L2, ATAP + 0.3, Zc, 0.46);
  B.box(M.hangat, 4.8, 6.7, 0.06, 0, L2 + 3.35, -3.4); for (const q of [-2.4, 2.4]) B.box(M.hangat, 0.06, 6.7, 3.5, q, L2 + 3.35, -1.65); B.box(M.hangat, 4.8, 0.06, 3.5, 0, L2 + 6.72, -1.65); B.box(M.lantai, 4.8, 0.06, 3.5, 0, L2, -1.65);
  B.box(M.trim, 4.8, 0.16, 0.9, 0, L2 + 3.1, -2.95); pagar(-2.35, -2.5, 2.35, -2.5, L2 + 3.18);
  for (const [k, n, y] of [[0.62, 14, 0], [0.4, 9, 0.34], [0.2, 5, 0.62]]) { B.add(M.logamDalam, new THREE.TorusGeometry(k, 0.016, 8, 40), { y: L2 + 4.0 + y, z: -1.4, rx: Math.PI / 2 }); for (let i = 0; i < n; i++) { const t = i / n * 6.283; B.add(M.lampu, new THREE.SphereGeometry(0.045, 10, 8), { x: Math.cos(t) * k, y: L2 + 4.08 + y, z: -1.4 + Math.sin(t) * k }); } }
  B.box(M.logamDalam, 0.02, 2.0, 0.02, 0, L2 + 5.6, -1.4);
  B.box(M.trim, 5.0, 0.2, 1.6, 0, L2 - 0.12, 1.35); B.box(M.trim, 5.12, 0.09, 1.68, 0, L2 - 0.02, 1.35); B.box(M.trim, 4.9, 0.22, 0.3, 0, L2 - 0.33, 1.98); pagar(-2.45, 2.12, 2.45, 2.12, L2 + 0.02);
  for (const x of [-7.5, 7.5]) for (const [p, q] of [[L2, L3 - 0.25], [L3, ATAP]]) pilaster(x, p, q, Z, 0.46);
  for (const [a, b] of [[-X, -2.5], [2.5, X]]) { B.box(M.trim, b - a, 0.14, 0.12, (a + b) / 2, L3 - 0.25, Z + 0.05); }
  // sisi samping lantai 2 dan 3
  for (const s of [-1, 1]) {
    const o = { parent: new THREE.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * X, 0, -3.0) }, dl = [-1.5, 1.5];
    const l3 = dl.map((x) => ({ x, y: L3 + 0.3, w: 1.2, h: 2.1, arch: true })), l2 = s > 0 ? dl.map((x) => ({ x, y: L2 + 0.3, w: 1.2, h: 2.0 })) : [];
    dinding(-3.2, 3.2, L1, ATAP, 0, [...l3, ...l2], o, 0.24); [...l3, ...l2].forEach((l) => { jendela(l, 0, { gorden: false }, o); B.box(M.hangat, l.w, l.h, 0.03, l.x, l.y + l.h / 2, -0.3, o); });
  }
  lis(-X, X, -6.2, Z, ATAP - 0.02, 1.25); lis(-2.55, 2.55, -1, Zc, ATAP + 0.32, 1.25);
  B.box(M.trim, 15.4, 0.12, 6.3, 0, ATAP + 0.42, -3);
  const cap = (x0, z0, x1, z1, y, h = 0.72) => { // pagar batu di atap
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 0.24), ry = -Math.atan2(z1 - z0, x1 - x0);
    B.box(M.trim, len, 0.12, 0.22, (x0 + x1) / 2, y + 0.06, (z0 + z1) / 2, { ry }); B.box(M.trim, len + 0.1, 0.11, 0.27, (x0 + x1) / 2, y + h, (z0 + z1) / 2, { ry });
    const ts = [[0.05, 0], [0.075, 0.14], [0.045, 0.34], [0.05, h - 0.2]];
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; B.add(M.trim, G.lathe(ts, 10), { x: x0 + (x1 - x0) * t, y: y + 0.12, z: z0 + (z1 - z0) * t }); }
    for (const [x, z] of [[x0, z0], [x1, z1]]) { B.box(M.trim, 0.4, h + 0.14, 0.4, x, y + h / 2 + 0.04, z); B.add(M.trim, new THREE.SphereGeometry(0.15, 18, 12), { x, y: y + h + 0.26, z }); }
  };
  const ya = ATAP + 0.46; cap(-X, Z, -2.75, Z, ya); cap(2.75, Z, X, Z, ya); cap(-X, -6, -X, Z, ya); cap(X, -6, X, Z, ya); cap(-2.5, Zc, 2.5, Zc, ya + 0.34, 0.8);

  // ---------- sayap barat dua lantai dengan teras atap ----------
  { const { x0, x1, z0, z1 } = SAYAP, H = 6.7, xs = [-12.55, -10.7, -8.85];
    B.box(M.andesit, x1 - x0 + 0.5, 0.4, z1 - z0 + 2.6, (x0 + x1) / 2, -0.16, (z0 + z1) / 2 + 0.9);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) rbox(M.paving, 0.75, 0.05, 0.86, 0.008, x0 + 0.2 + i * 0.765, 0.05, z1 + 0.45 + j * 0.875, { vary: 0.14 });
    const a = xs.map((x) => ({ x, y: 0.08, w: 1.36, h: 2.75, arch: true })), b = xs.map((x) => ({ x, y: L2 + 0.02, w: 1.15, h: 2.35 }));
    dinding(x0, x1, 0, H, z1, [...a, ...b]); a.forEach((l) => jendela(l, z1, { ambang: [2.1] })); b.forEach((l) => jendela(l, z1, { ambang: [L2 + 1.85] }));
    ruang(x0 + 0.3, x1 - 0.2, 0.06, 3.0, z1 - 0.4); ruang(x0 + 0.3, x1 - 0.2, L2, 3.0, z1 - 0.4);
    B.box(M.fasad, 0.3, H, z1 - z0, x0 + 0.15, H / 2, (z0 + z1) / 2, { grain: 'z' }); B.box(M.fasad, x1 - x0, H, 0.3, (x0 + x1) / 2, H / 2, z0 + 0.1);
    lis(x0, x1, z0, z1, L1 - 0.1, 0.7, false); lis(x0, x1, z0, z1, H - 0.06, 1.05);
    B.box(M.paving, x1 - x0, 0.14, z1 - z0, (x0 + x1) / 2, H + 0.32, (z0 + z1) / 2);
    for (const x of [x0 + 0.24, -11.62, -9.78]) for (const [p, q] of [[0.06, L1 - 0.04], [L2 - 0.1, H - 0.02]]) pilaster(x, p, q, z1, 0.36);
    B.box(M.trim, 5.7, 0.16, 0.85, -10.7, L2 - 0.1, z1 + 0.42); pagar(-13.5, z1 + 0.8, -7.9, z1 + 0.8, L2 - 0.02); for (const q of [-13.5, -7.9]) pagar(q, z1, q, z1 + 0.8, L2 - 0.02);
    for (const x of [-13.2, -11.62, -9.78, -8.1]) { B.box(M.trim, 0.15, 0.2, 0.6, x, L2 - 0.27, z1 + 0.3); }
    pagar(x0 + 0.1, z1 + 0.05, x1, z1 + 0.05, H + 0.4); pagar(x0 + 0.1, z0, x0 + 0.1, z1 + 0.05, H + 0.4);
    lampuDinding(-11.62, 2.15, z1 + 0.14); lampuDinding(-9.78, 2.15, z1 + 0.14);
  }
  for (const x of [-7.5, -2.5, 2.5, 7.5]) lampuDinding(x, 2.1, Z + 0.15);
  light(-2.5, 2.1, 1.0, 5.2, 7.5); light(2.5, 2.1, 1.0, 5.2, 7.5); light(-10.7, 2.3, 0.4, 5, 7);
}
