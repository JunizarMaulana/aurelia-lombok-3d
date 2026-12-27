// Vila, interior, kolam, taman. Satuan meter; +x = laut, +z = halaman depan.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as G from './geo.js';
import { rng, noise, smooth, mix } from './textures.js';

export const POOL = { x0: -5, x1: 9, z0: 4.2, z1: 8.6, y: -0.06 };
export const BAYS = { barat: -5, tengah: 0, timur: 5 }; // timur = sisi laut
const SANTAI = { x: 2.7, z: 18.3, w: 5.6, d: 3.7 }; // dek berjemur di halaman, terlihat saat menengok ke kanan
const diSantai = (x, z, p = 0) => Math.abs(x - SANTAI.x) < SANTAI.w / 2 + p && Math.abs(z - SANTAI.z) < SANTAI.d / 2 + p;
const WARM = 0xffa757; // kira-kira 2700K

const ss = smooth;
export function landHeight(x, z) {
  const w = 2.2 * Math.sin(z * 0.055) + 1.1 * Math.sin(z * 0.13 + 1);
  let e = 1.6 * ss(9.3, 11, x) + 6.4 * ss(11, 34 + w, x);
  e += 8 * ss(38, 66, Math.abs(z + 6)) + 8 * ss(52, 84, -x);
  return -Math.min(e, 9);
}

export function buildWorld(scene, M) {
  const B = new G.Builder(), r = rng(2024);
  const rbox = (mat, w, h, d, rad, x, y, z, o = {}) => B.add(mat, new RoundedBoxGeometry(w, h, d, rad < 0.021 ? 1 : 3, Math.min(rad, w / 2.01, h / 2.01, d / 2.01)), { x, y, z, ...o });
  const cyl = (mat, r0, r1, h, x, y, z, o = {}) => B.add(mat, new THREE.CylinderGeometry(r0, r1, h, o.seg || 24), { x, y, z, grain: 'y', ...o });
  const lathe = (mat, pts, x, y, z, o = {}) => B.add(mat, G.lathe(pts), { x, y, z, grain: 'y', ...o });
  const lights = [];
  const light = (x, y, z, i, d) => { const l = new THREE.PointLight(WARM, i, d, 2); l.position.set(x, y, z); scene.add(l); lights.push(l); };

  terrain(scene, M);

  // ---------- pelataran & kolam ----------
  B.box(M.andesit, 18, 0.3, 11.2, 0, -0.17, -1.4);                      // plat dasar di bawah vila dan dek
  B.box(M.andesit, 4, 0.3, 5.6, -7, -0.17, 7); B.box(M.andesit, 14, 0.3, 1, 2, -0.17, 9.2);
  const paver = (x0, x1, z0, z1, nx, nz, mat = M.paving) => {
    const w = (x1 - x0) / nx, d = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) rbox(mat, w - 0.012, 0.05, d - 0.012, 0.008, x0 + w * (i + 0.5), 0 + (r() - 0.5) * 0.003, z0 + d * (j + 0.5), { vary: 0.16 });
  };
  paver(-9, -5.5, 4.2, 9.7, 4, 6);
  paver(-9, 9, 0.02, 1.0, 18, 1);
  paver(-9, 9, -7, -6.2, 18, 1); paver(-9, -7.7, -6.2, 0, 1, 6); paver(7.7, 9, -6.2, 0, 1, 6);
  // bibir kolam
  for (let i = 0; i < 16; i++) { const w = 14.5 / 16, x = -5.5 + w * (i + 0.5); rbox(M.paving, w - 0.006, 0.07, 0.52, 0.018, x, 0.005, 8.86, { vary: 0.12 }); rbox(M.paving, w - 0.006, 0.07, 0.42, 0.018, x, 0.005, 4.01, { vary: 0.12 }); }
  for (let i = 0; i < 5; i++) rbox(M.paving, 0.5, 0.07, 0.874, 0.018, -5.25, 0.005, 4.22 + 0.88 * (i + 0.5), { vary: 0.12 });
  paver(-5.5, 9, 9.12, 9.7, 18, 1);
  // dek jati: papan terpisah dengan celah
  const rows = 20, pw = 2.8 / rows;
  for (let j = 0; j < rows; j++) { let x = -9; while (x < 9) { const w = Math.min(9 - x, x === -9 ? 1 + r() * 2 : 2.4 + r() * 1.2); rbox(M.teak, w - 0.005, 0.03, pw - 0.007, 0.005, x + w / 2, 0.012, 1.0 + pw * (j + 0.5), { vary: 0.3, grain: 'x' }); x += w; } }
  // cekungan kolam
  const { x0, x1, z0, z1 } = POOL, pw2 = x1 - x0, pd = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dp = 1.45;
  B.box(M.ubin, pw2 + 0.4, 0.1, pd + 0.4, cx, -dp - 0.05, cz);
  B.box(M.ubin, pw2 + 0.4, dp, 0.2, cx, -dp / 2 - 0.02, z0 - 0.1); B.box(M.ubin, pw2 + 0.4, dp, 0.2, cx, -dp / 2 - 0.02, z1 + 0.1);
  B.box(M.ubin, 0.2, dp, pd + 0.4, x0 - 0.1, -dp / 2 - 0.02, cz);
  B.box(M.ubin, 0.22, 2.6, pd + 0.4, x1 + 0.11, -1.3 - 0.075, cz);
  for (let i = 0; i < 4; i++) B.box(M.ubin, 0.34, 1.2 - i * 0.29, 1.7, x0 + 0.17 + i * 0.34, -dp + (1.2 - i * 0.29) / 2, z0 + 0.9);
  // palung penampung limpahan
  B.box(M.batu, 0.25, 0.7, pd + 1.2, x1 + 1.25, -1.35, cz); B.box(M.ubin, 1.2, 0.1, pd + 0.8, x1 + 0.75, -1.65, cz);
  B.box(M.batu, 0.3, 2.2, 11.6, 9.05, -1.12, -1.6); B.box(M.batu, 0.3, 2.2, 1, 9.05, -1.12, 9.25);
  const wg = new THREE.PlaneGeometry(pw2 + 0.23, pd, 1, 1); wg.rotateX(-Math.PI / 2); scaleUV(wg, (pw2 + 0.2) / 2.6, pd / 2.6);
  const water = new THREE.Mesh(wg, M.air); water.position.set(cx + 0.115, POOL.y, cz); water.receiveShadow = true; water.userData.noAO = true; scene.add(water);
  const lower = new THREE.PlaneGeometry(0.92, pd + 0.4); lower.rotateX(-Math.PI / 2); scaleUV(lower, 0.4, 1.8);
  const w2 = new THREE.Mesh(lower, M.air); w2.position.set(x1 + 0.68, -1.32, cz); w2.userData.noAO = true; scene.add(w2);
  const fall = new THREE.PlaneGeometry(pd, 1.27); fall.rotateY(Math.PI / 2); scaleUV(fall, 1.8, 0.25);
  const w3 = new THREE.Mesh(fall, M.air); w3.position.set(x1 + 0.235, POOL.y - 0.635, cz); w3.userData.noAO = true; scene.add(w3);

  // ---------- badan vila ----------
  const H = 3.0, fy = 0.12;
  B.box(M.andesit, 15.4, 0.12, 6.2, 0, 0.05, -3);
  for (let j = 0; j < 34; j++) { let x = -7.4; const d = 5.9 / 34; while (x < 7.4) { const w = Math.min(7.4 - x, 1.6 + r() * 1.4); B.box(M.lantai, w - 0.004, 0.02, d - 0.004, x + w / 2, fy, -5.92 + d * (j + 0.5), { vary: 0.22, grain: 'x' }); x += w; } }
  B.box(M.plesterDalam, 15, H, 0.12, 0, H / 2, -5.95); B.box(M.batu, 15.4, H, 0.14, 0, H / 2, -6.09);
  for (const s of [-1, 1]) { B.box(M.batu, 0.16, H, 6.1, s * 7.62, H / 2, -3.02); B.box(M.plesterDalam, 0.1, H, 6, s * 7.49, H / 2, -3); }
  for (const x of [-2.5, 2.5]) B.box(M.plesterDalam, 0.16, H, 5.98, x, H / 2, -3);
  B.box(M.plesterDalam, 15.2, 0.08, 6.1, 0, H + 0.02, -3);
  for (let i = 0; i < 16; i++) B.box(M.teakDalam, 14.9, 0.09, 0.07, 0, H - 0.06, -5.7 + i * 0.37, { vary: 0.15 });
  for (const x of [-7.55, -2.5, 2.5, 7.55]) B.box(M.batu, 0.42, H, 0.42, x, H / 2, 0.02);
  B.box(M.tiang, 15.6, 0.26, 0.2, 0, H - 0.1, 0.02);
  // kusen tipis + kaca geser
  for (const bx of Object.values(BAYS)) {
    const a = bx - 2.29, W = 4.58, n = 4, w = W / n, top = 2.76;
    B.box(M.tiang, W, 0.05, 0.13, bx, 0.115, 0); B.box(M.tiang, W, 0.06, 0.13, bx, top + 0.03, 0);
    for (let i = 0; i < n; i++) {
      const open = i === (bx > 0 ? 1 : 2), x = a + w * (i + 0.5) + (open ? (bx > 0 ? -w * 0.9 : w * 0.9) : 0), z = open ? -0.06 : 0.02, f = 0.045;
      for (const s of [-1, 1]) B.box(M.tiang, f, top - 0.12, 0.045, x + s * (w - f) / 2, top / 2 + 0.06, z);
      for (const y of [0.16, top - 0.025]) B.box(M.tiang, w, f, 0.045, x, y, z);
      B.box(M.kaca, w - f * 2, top - 0.2, 0.008, x, top / 2 + 0.06, z);
      B.box(M.perunggu, 0.018, 0.32, 0.03, x + (w / 2 - 0.022) * (i < 2 ? 1 : -1), 1.08, z + 0.035);
    }
    for (const s of [-1, 1]) B.add(M.gorden, G.curtain(0.62, 2.72, bx + s * 3 + 9), { x: bx + s * 1.98, y: 0.13, z: -0.26 });
    B.box(M.gelapDalam, 4.8, 0.035, 0.035, bx, 2.87, -0.26);
  }
  // teras: tiang jati, lampu dinding
  for (const x of [-8.6, -5.1, -1.7, 1.7, 5.1, 8.6]) {
    cyl(M.tiang, 0.085, 0.1, 2.86, x, 1.47, 2.05, { vary: 0.2 }); cyl(M.andesit, 0.17, 0.2, 0.14, x, 0.08, 2.05);
    B.box(M.tiang, 0.1, 0.16, 4.6, x, 2.95, 0.05);
  }
  B.box(M.tiang, 18, 0.18, 0.13, 0, 2.92, 2.05);
  for (let i = 0; i < 30; i++) B.box(M.teak, 0.07, 0.09, 9.9, -8.9 + i * 0.614, 3.08, -2.6, { vary: 0.2 });
  B.box(M.teak, 18.9, 0.03, 10, 0, 3.14, -2.6, { grain: 'x' });
  for (const x of [-7.55, -2.5, 2.5, 7.55]) {
    B.box(M.perunggu, 0.09, 0.34, 0.05, x, 2.02, 0.255); cyl(M.lampu, 0.042, 0.042, 0.24, x, 2.02, 0.315, { seg: 16 });
    for (const y of [1.885, 2.155]) cyl(M.perunggu, 0.056, 0.056, 0.02, x, y, 0.315);
  }
  light(-2.5, 2.0, 0.75, 4.2, 6.5); light(2.5, 2.0, 0.75, 4.2, 6.5);
  // atap alang-alang
  roof(B, M, 9.75, 5.35, 4.9, 0.03, 0, -2.6, 3.06, 3.3, 15);

  berugak(B, M, -12.6, -0.2, light, r);

  // ---------- perabot luar ----------
  for (const x of [4.3, 6.9]) lounger(B, M, x, 2.95, rbox, cyl);
  table(M, cyl, 5.6, 2.65); drinks(M, lathe, cyl, 5.6, 0.4, 2.65);
  parasol(B, M, 5.6, 3.35, cyl);
  // handuk gulung di atas bangku jati
  rbox(M.teak, 1.15, 0.05, 0.38, 0.01, -3.2, 0.44, 3.0); for (const s of [-1, 1]) rbox(M.teak, 0.05, 0.42, 0.36, 0.01, -3.2 + s * 0.48, 0.22, 3.0);
  for (let i = 0; i < 4; i++) towel(B, M.kanvas, -3.5 + (i < 3 ? i * 0.17 : 0.17), i < 3 ? 0.545 : 0.68, 3.0);
  // pot besar + tanaman
  const pots = [[-8.3, 0.03, 3.4, 1.15], [8.35, 0.03, 0.6, 1.0], [-6.3, 0.03, 3.5, 0.8], [-8.4, 0.03, 9.0, 1.1], [0.0, 0.03, 0.62, 0]];
  const leaves = [];
  for (const [x, y, z, s] of pots) if (s) {
    B.add(M.keramik, G.lathe([[0, 0], [0.2, 0], [0.24, 0.03], [0.33, 0.3], [0.335, 0.45], [0.28, 0.58], [0.3, 0.63], [0.27, 0.64], [0.25, 0.58]], 40), { x, y, z, s, tint: s > 1.05 ? 0x8a7f72 : 0xc8b49c });
    cyl(M.tanah, 0.25 * s, 0.25 * s, 0.02, x, y + 0.57 * s, z); leaves.push([x, y + 0.56 * s, z, s * 1.05, 17]);
  }
  // lentera lantai
  for (const [x, z] of [[-4.6, 9.4], [2, 9.42], [8.4, 9.4], [-8.7, 6.4]]) lantern(B, M, x, 0.03, z);
  light(-4.6, 0.3, 9.4, 0.9, 3.2);
  // batu pijak ke halaman
  for (let i = 0; i < 9; i++) rbox(M.andesit, 1.15, 0.09, 0.52, 0.03, -7.2 - Math.sin(i * 0.45) * 0.5, -0.045, 10.3 + i * 0.74, { ry: (r() - 0.5) * 0.12, vary: 0.2 });

  // dek berjemur dan jalan setapak dari kolam
  { const { x, z, w, d } = SANTAI;
    B.box(M.andesit, w, 0.42, d, x, -0.2, z);
    for (let i = 0; i < 26; i++) B.box(M.teak, w + 0.06, 0.03, d / 26 - 0.008, x, 0.02, z - d / 2 + (i + 0.5) * d / 26, { grain: 'x', vary: 0.22 });
    for (const s of [-1, 1]) lounger(B, M, x + s * 1.3, z, rbox, cyl);
    table(M, cyl, x, z - 0.35); drinks(M, lathe, cyl, x, 0.4, z - 0.35); parasol(B, M, x, z + 0.35, cyl);
    for (const s of [-1, 1]) lantern(B, M, x + s * 2.5, 0.035, z - 1.55);
    for (let i = 0; i < 8; i++) rbox(M.andesit, 1.0, 0.09, 0.5, 0.03, 1.9 + Math.sin(i * 0.6) * 0.3, -0.02, 10.5 + i * 0.76, { ry: Math.sin(i * 2.3) * 0.07, vary: 0.2 }); }

  // ---------- interior ----------
  bedroom(B, M, BAYS.barat, rbox, cyl, lathe, true); light(BAYS.barat, 2.1, -3.3, 9, 5.6);
  living(B, M, BAYS.tengah, rbox, cyl, lathe); light(BAYS.tengah, 2.1, -3.1, 9, 5.6);
  bedroom(B, M, BAYS.timur, rbox, cyl, lathe, false); light(BAYS.timur, 2.1, -3.3, 9, 5.6);

  // ---------- taman ----------
  garden(scene, B, M, leaves, r);
  B.build(scene).forEach((m) => { if (m.material.userData.noAO) m.userData.noAO = true; });
  return { lights };
}

function scaleUV(g, a, b) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a, u.getY(i) * b); }

function terrain(scene, M) {
  const N = 240, w = (s) => 24 * s + 110 * s ** 5, inPool = (x, z) => x > POOL.x0 - 0.35 && x < 10.4 && z > POOL.z0 - 0.35 && z < POOL.z1 + 0.35;
  const g = G.grid(N, N, (u, v) => {
    const x = w(u * 2 - 1) + 1, z = w(v * 2 - 1) + 3; let y = landHeight(x, z);
    const out = Math.max(Math.abs(x) - 9.5, z - 10, -7.5 - z, 0), k = ss(0, 9, out);
    y += k * (noise(x * 0.004 + 0.5, z * 0.004 + 0.5, 22, 22, 3) - 0.42) * 0.55 - 0.055;
    if (inPool(x, z)) y = -2.4; else if (Math.abs(x) < 8.7 && z < 9.4 && z > -6.7) y = -0.33;
    else if (diSantai(x, z, -0.1)) y = -0.33;
    return [x, y, z];
  }, true);
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.7, p.getZ(i) / 1.7);
  G.setColor(G.validate(g, 'daratan'), 1, 1, 1);
  const m = new THREE.Mesh(g, M.daratan); m.receiveShadow = true; m.name = 'daratan'; scene.add(m);

  const sg = new THREE.CircleGeometry(5000, 96); sg.rotateX(-Math.PI / 2); const sp = sg.attributes.position, su = sg.attributes.uv;
  for (let i = 0; i < sp.count; i++) su.setXY(i, sp.getX(i) / 17, sp.getZ(i) / 17);
  const sea = new THREE.Mesh(sg, M.laut); sea.position.y = -6; sea.name = 'laut'; sea.userData.noAO = true; scene.add(sea);

  // siluet Gunung Rinjani
  const mt = G.grid(260, 26, (u, v) => {
    const a = mix(-2.75, -0.35, u), peak = Math.exp(-(((u - 0.62) / 0.13) ** 2)) * 1.0 + Math.exp(-(((u - 0.42) / 0.17) ** 2)) * 0.52 + Math.exp(-(((u - 0.84) / 0.13) ** 2)) * 0.38;
    const edge = ss(0, 0.12, u) * ss(1, 0.88, u), rough = 0.72 + 0.4 * noise(u, 0.1, 38, 4, 3) + 0.2 * noise(u, v, 90, 9, 5) + 0.1 * noise(u, v, 220, 20, 7);
    const h = (peak * 430 + 38) * rough * edge * Math.pow(v, 1.25), d = 2300 + v * 620 + (noise(u, v, 60, 5, 9) - 0.5) * 260 * v;
    return [Math.cos(a) * d, -14 + h, Math.sin(a) * d];
  });
  G.setColor(mt, 0.42, 0.55, 0.5);
  const mm = new THREE.Mesh(mt, new THREE.MeshStandardMaterial({ color: 0x5d6e58, roughness: 1, vertexColors: true, side: THREE.DoubleSide, envMap: M.teak.envMap, envMapIntensity: 0.5 }));
  mm.name = 'rinjani'; mm.userData.noAO = true; scene.add(mm);
}

function roof(B, M, hx, hz, tx, tz, x, z, y, h, courses) {
  const prof = (t) => { const k = Math.pow(t, 0.86); return { y: h * (t * 0.9 + t * t * 0.1), hx: mix(hx, tx, k), hz: mix(hz, Math.max(tz, 0.1), k), r: mix(0.7, 0.05, t) }; };
  B.add(M.alang, G.thatchRoof(prof, courses), { x, y, z, uv: null });
  B.add(M.alang, G.fringe(hx + 0.04, hz + 0.04, 0.7, 0, 15000, 0.2), { x, y, z, uv: null, tint: 0xf4e6cc });
  // bubungan
  B.add(M.alang, new THREE.CapsuleGeometry(0.2, tx * 2 + 0.1, 8, 24), { x, y: y + h + 0.0, z, rz: Math.PI / 2, uv: 1.2, grain: 'y', tint: 0xcdb999 });
  for (let i = -5; i <= 5; i++) B.add(M.tiang, new THREE.TorusGeometry(0.205, 0.014, 8, 24), { x: x + i * tx / 5.2, y: y + h, z, ry: Math.PI / 2 });
}

/** Berugak: gazebo Sasak beratap lumbung. */
function berugak(B, M, x, z, light, r) {
  const box = (...a) => B.box(...a);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    B.add(M.tiang, new THREE.CylinderGeometry(0.075, 0.09, 2.5, 20), { x: x + sx * 1.35, y: 1.25, z: z + sz * 1.15, grain: 'y' });
    B.add(M.andesit, new THREE.CylinderGeometry(0.18, 0.22, 0.2, 24), { x: x + sx * 1.35, y: 0.03, z: z + sz * 1.15 });
  }
  for (let i = 0; i < 18; i++) box(M.teak, 3, 0.035, 0.14, x, 0.62, z - 1.24 + i * 0.146, { vary: 0.25 });
  for (const s of [-1, 1]) { box(M.tiang, 3.0, 0.13, 0.07, x, 0.54, z + s * 1.28); box(M.tiang, 0.07, 0.13, 2.6, x + s * 1.48, 0.54, z); box(M.tiang, 3.4, 0.12, 0.1, x, 2.45, z + s * 1.15); box(M.tiang, 0.1, 0.12, 2.9, x + s * 1.35, 2.52, z); }
  B.add(M.kanvas, new RoundedBoxGeometry(2.5, 0.13, 2.1, 5, 0.05), { x, y: 0.7, z, tint: 0xe9dcc6 });
  const c = [0xd9c7a8, 0x7a2f22, 0xe8dcc8];
  for (let i = 0; i < 3; i++) B.add(M.kanvas, G.pillow(0.55, 0.2, 0.5, i + 2), { x: x - 0.75 + i * 0.7, y: 0.98, z: z - 0.85, rx: 1.15, tint: c[i] });
  box(M.teak, 0.6, 0.04, 0.4, x + 0.1, 0.87, z + 0.25); for (const s of [-1, 1]) box(M.teak, 0.05, 0.1, 0.36, x + 0.1 + s * 0.24, 0.81, z + 0.25);
  const pts = [[0, 1.95, 1.75], [0.16, 1.82, 1.62], [0.32, 1.80, 1.55], [0.52, 1.72, 1.42], [0.7, 1.52, 1.12], [0.85, 1.32, 0.72], [0.95, 1.2, 0.36], [1, 1.12, 0.1]];
  const prof = (t) => { let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1], k = Math.min(1, (t - a[0]) / (b[0] - a[0])); return { y: 2.5 * Math.pow(t, 0.92), hx: mix(a[1], b[1], k), hz: mix(a[2], b[2], k), r: 0.4 }; };
  B.add(M.alang, G.thatchRoof(prof, 12, 130, 0.05), { x, y: 2.5, z, uv: null });
  B.add(M.alang, G.fringe(1.97, 1.77, 0.4, 0, 4500, 0.16), { x, y: 2.5, z, uv: null, tint: 0xf4e6cc });
  B.add(M.alang, new THREE.CapsuleGeometry(0.13, 2.3, 6, 20), { x, y: 5.0, z, rz: Math.PI / 2, uv: 1.2, grain: 'y', tint: 0xcdb999 });
  B.add(M.lampu, new THREE.SphereGeometry(0.09, 20, 14), { x, y: 2.05, z }); B.add(M.rotan, new THREE.SphereGeometry(0.17, 24, 16, 0, 6.3, 0.35, 1.0), { x, y: 2.05, z });
  box(M.perunggu, 0.01, 0.45, 0.01, x, 2.4, z);
  light(x, 1.95, z, 3.4, 5);
  B.box(M.andesit, 1.2, 0.3, 0.45, x, 0.1, z + 1.7);
}

function lounger(B, M, x, z, rbox, cyl) {
  for (const s of [-1, 1]) rbox(M.teak, 0.055, 0.075, 1.95, 0.012, x + s * 0.32, 0.3, z);
  for (const s of [-1, 1]) for (const q of [-0.8, 0.78]) rbox(M.teak, 0.055, 0.27, 0.055, 0.01, x + s * 0.32, 0.15, z + q);
  for (let i = 0; i < 12; i++) rbox(M.teak, 0.6, 0.02, 0.075, 0.006, x, 0.335, z + 0.93 - i * 0.105, { vary: 0.2 });
  rbox(M.kanvas, 0.62, 0.095, 1.24, 0.042, x, 0.395, z + 0.32, { tint: 0xf3ead9 });
  const a = 0.72; // sandaran
  rbox(M.kanvas, 0.62, 0.095, 0.78, 0.042, x, 0.395 + Math.sin(a) * 0.37, z - 0.3 - Math.cos(a) * 0.37, { rx: a, tint: 0xf3ead9 });
  rbox(M.teak, 0.6, 0.025, 0.76, 0.008, x, 0.335 + Math.sin(a) * 0.37, z - 0.33 - Math.cos(a) * 0.38, { rx: a });
  B.add(M.kanvas, G.pillow(0.5, 0.15, 0.3, x), { x, y: 0.79, z: z - 0.63, rx: a, tint: 0xa6573a });
  towel(B, M.kanvas, x, 0.51, z + 0.62, 0.5);
}
function towel(B, mat, x, y, z, len = 0.32) {
  const g = new THREE.CylinderGeometry(0.067, 0.067, len, 28, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.09 * (a + Math.PI) / 6.283; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals(); const alongX = len > 0.4;
  B.add(mat, g, { x, y, z, rz: alongX ? Math.PI / 2 : 0, rx: alongX ? 0 : Math.PI / 2, tint: 0xfffaf0, vary: 0.06 });
  // spiral gulungan di ujung
  const sp = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * 19, q = 0.006 + 0.056 * t; sp.push(new THREE.Vector3(Math.cos(a) * q, 0, Math.sin(a) * q)); }
  for (const s of [-1, 1]) B.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 90, 0.0035, 5), alongX ? { x: x + s * len / 2, y, z, rz: Math.PI / 2, tint: 0xefe6d6 } : { x, y, z: z + s * len / 2, rx: Math.PI / 2, tint: 0xefe6d6 });
}
function table(M, cyl, x, z) { cyl(M.teak, 0.25, 0.25, 0.03, x, 0.385, z, { seg: 40, grain: 'x' }); cyl(M.teak, 0.03, 0.045, 0.35, x, 0.2, z); cyl(M.teak, 0.16, 0.17, 0.025, x, 0.04, z, { grain: 'x' }); }
function drinks(M, lathe, cyl, x, y, z) {
  for (const [dx, dz] of [[-0.09, 0.05], [0.08, 0.09]]) { lathe(M.gelas, [[0, 0], [0.03, 0], [0.034, 0.12], [0.032, 0.12], [0.029, 0.01]], x + dx, y, z + dz, { uv: 1 }); cyl(M.keramik, 0.028, 0.026, 0.08, x + dx, y + 0.05, z + dz, { tint: 0xe08a2e }); cyl(M.rotan, 0.003, 0.003, 0.17, x + dx + 0.01, y + 0.1, z + dz, { rz: 0.16, seg: 8 }); }
  lathe(M.keramik, [[0, 0], [0.05, 0], [0.1, 0.045], [0.095, 0.045], [0.045, 0.012]], x + 0.02, y, z - 0.1);
  for (let i = 0; i < 3; i++) cyl(M.keramik, 0.03, 0.03, 0.05, x + 0.02 + Math.cos(i * 2.1) * 0.035, y + 0.05, z - 0.1 + Math.sin(i * 2.1) * 0.035, { tint: i ? 0xd9992f : 0x8f9c37, seg: 14 });
}
function parasol(B, M, x, z, cyl) {
  cyl(M.andesit, 0.3, 0.32, 0.08, x, 0.06, z, { seg: 40 }); cyl(M.teak, 0.024, 0.026, 2.65, x, 1.36, z);
  const n = 8, R = 1.55, g = G.grid(n * 10, 12, (u, v) => {
    const a = u * Math.PI * 2, k = (u * n) % 1, sag = Math.sin(k * Math.PI), rr = R * v * (1 - 0.085 * sag * v);
    return [Math.cos(a) * rr, 0.52 * (1 - v * v * 0.55 - v * 0.45) - 0.035 * sag * v, Math.sin(a) * rr];
  });
  B.add(M.kanvas, g, { x, y: 2.17, z, tint: 0xf0e6d2 });
  const val = G.grid(n * 12, 3, (u, v) => { const a = u * Math.PI * 2, k = (u * n) % 1, s = Math.sin(k * Math.PI), rr = R * (1 - 0.085 * s); return [Math.cos(a) * rr, -0.035 * s - v * (0.13 + 0.02 * Math.sin(k * 25)), Math.sin(a) * rr]; });
  B.add(M.kanvas, val, { x, y: 2.17, z, tint: 0xf0e6d2 });
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; B.add(M.teak, new THREE.BoxGeometry(1.0, 0.016, 0.016), { x: x + Math.cos(a) * 0.46, y: 2.18, z: z + Math.sin(a) * 0.46, ry: -a, rz: 0.24 }); }
  B.add(M.teak, new THREE.SphereGeometry(0.035, 16, 12), { x, y: 2.72, z });
}
function lantern(B, M, x, y, z) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(M.perunggu, 0.016, 0.34, 0.016, x + sx * 0.1, y + 0.18, z + sz * 0.1);
  for (const q of [0.012, 0.35]) B.box(M.perunggu, 0.235, 0.02, 0.235, x, y + q, z);
  B.add(M.perunggu, new THREE.ConeGeometry(0.15, 0.09, 4), { x, y: y + 0.405, z, ry: Math.PI / 4 }); B.add(M.perunggu, new THREE.TorusGeometry(0.045, 0.006, 8, 24), { x, y: y + 0.48, z });
  B.add(M.keramik, new THREE.CylinderGeometry(0.04, 0.04, 0.13, 20), { x, y: y + 0.09, z, tint: 0xfff3dc }); B.add(M.lampu, new THREE.SphereGeometry(0.016, 12, 10), { x, y: y + 0.185, z });
}

// ---------- kamar ----------
function bed(B, M, x, w, rbox, seed, o = {}) {
  const zb = -5.62, L = 2.05, zc = zb + L / 2, top = 0.62;
  rbox(M.teakDalam, w + 0.14, 0.15, L + 0.12, 0.02, x, 0.29, zc + 0.02, { grain: 'x' }); rbox(M.gelapDalam, w - 0.2, 0.12, L - 0.3, 0.01, x, 0.18, zc);
  rbox(M.linen, w, 0.27, L, 0.075, x, 0.48, zc, { tint: 0xfffaf2 });
  B.add(M.linen, G.drape(w + 0.05, 1.42, 0.27, 0.27, seed), { x, y: top + 0.045, z: zb + 0.66, tint: 0xfdf7ec });
  const fold = G.drape(w + 0.06, 0.3, 0.25, 0.02, seed + 4, 0.012); B.add(M.linen, fold, { x, y: top + 0.065, z: zb + 0.62, tint: 0xf1e7d6 });
  // selendang tenun di kaki ranjang
  B.add(M.tenun, G.drape(w + 0.08, 0.46, 0.3, 0.0, seed + 7, 0.012), { x, y: top + 0.066, z: zb + 1.5, uv: 0.7, grain: 'z' });
  const n = w > 1.5 ? 2 : 1, pw = w > 1.5 ? 0.78 : 0.72;
  for (let i = 0; i < n; i++) {
    const px = x + (n === 2 ? (i - 0.5) * 0.86 : 0);
    B.add(M.linen, G.pillow(pw, 0.24, 0.5, seed + i), { x: px, y: top + 0.24, z: zb + 0.2, rx: 1.08, tint: 0xfffbf4 });
    B.add(M.linen, G.pillow(pw - 0.05, 0.22, 0.46, seed + i + 5), { x: px + 0.02, y: top + 0.19, z: zb + 0.4, rx: 0.85, rz: 0.02, tint: 0xf6ecdc });
    if (n === 2) B.add(M.linen, G.pillow(0.48, 0.18, 0.46, seed + i + 9), { x: x + (i - 0.5) * 0.62, y: top + 0.19, z: zb + 0.6, rx: 0.95, ry: (i - 0.5) * 0.16, tint: 0xa9633f });
  }
  B.add(M.tenun, G.pillow(n === 2 ? 0.62 : 0.44, 0.15, 0.3, seed + 13), { x, y: top + 0.155, z: zb + (n === 2 ? 0.8 : 0.63), rx: 0.95, uv: 0.45 });
}
function lampTable(B, M, x, z, lathe) {
  B.add(M.teakDalam, new RoundedBoxGeometry(0.5, 0.04, 0.42, 3, 0.01), { x, y: 0.56, z }); B.add(M.teakDalam, new RoundedBoxGeometry(0.46, 0.17, 0.38, 3, 0.01), { x, y: 0.44, z });
  B.box(M.logamDalam, 0.1, 0.012, 0.015, x, 0.45, z + 0.198);
  for (const s of [-1, 1]) for (const q of [-1, 1]) B.box(M.teakDalam, 0.032, 0.26, 0.032, x + s * 0.2, 0.25, z + q * 0.16);
  lathe(M.keramikDalam, [[0, 0], [0.065, 0], [0.105, 0.07], [0.1, 0.15], [0.035, 0.23], [0.022, 0.29]], x, 0.58, z, { tint: 0xb9a893 });
  lathe(M.kap, [[0.165, 0], [0.115, 0.22]], x, 0.86, z);
}
function frame(B, M, x, y, z, w, h) {
  B.box(M.gelapDalam, w + 0.06, h + 0.06, 0.025, x, y, z); B.box(M.tenun, w, h, 0.012, x, y, z + 0.016, { uv: 0.75 });
}
function pendant(B, M, x, z, y = 2.12, s = 1) {
  B.box(M.logamDalam, 0.008, 2.9 - y, 0.008, x, (2.9 + y) / 2, z);
  B.add(M.rotanDalam, G.lathe([[0.03, 0.27], [0.12, 0.255], [0.24, 0.16], [0.29, 0.02], [0.295, 0]], 40), { x, y: y - 0.12, z, s });
  B.add(M.lampu, new THREE.SphereGeometry(0.05, 20, 14), { x, y: y - 0.02, z });
}
/** Profil vas yang melengkung halus, tinggi h. */
const vas = (h) => [[0, 0], ...new THREE.SplineCurve([[0.2, 0], [0.33, 0.2], [0.35, 0.42], [0.27, 0.68], [0.115, 0.87], [0.15, 1]].map(([a, b]) => new THREE.Vector2(a * h, b * h))).getPoints(26).map((p) => [p.x, p.y]), [h * 0.12, h]];
/** Isi dinding samping: tenun berbingkai di atas rak jati. s = 1 dinding kanan, -1 dinding kiri. */
function sisi(B, M, cx, s, z, lathe, { w = 1.05, h = 0.7, y = 1.86, rak = true, seri = 1 } = {}) {
  const X = cx + s * 2.4;
  for (let i = 0; i < seri; i++) { const q = z + (i - (seri - 1) / 2) * (w + 0.16);
    B.box(M.gelapDalam, 0.03, h + 0.06, w + 0.06, X - s * 0.015, y, q); B.box(M.tenun, 0.012, h, w, X - s * 0.034, y, q, { uv: 0.75 }); }
  if (!rak) return;
  const t = 1.2; B.add(M.teakDalam, new RoundedBoxGeometry(0.24, 0.05, 1.3, 2, 0.008), { x: X - s * 0.12, y: t, z, grain: 'z' });
  [[-0.5, 0.24, 0x8d7a66], [-0.27, 0.15, 0xd8cab4], [0.5, 0.2, 0x5b5148]].forEach(([dz, k, c]) => lathe(M.keramikDalam, vas(k), X - s * 0.12, t + 0.025, z + dz, { tint: c }));
  books(B, M, X - s * 0.13, t + 0.025, z + 0.16);
}
function plantPot(B, M, x, z, s, tint) {
  B.add(M.keramikDalam, G.lathe([[0, 0], [0.13, 0], [0.19, 0.18], [0.185, 0.32], [0.17, 0.32], [0.16, 0.27], [0, 0.27]]), { x, y: 0.13, z, s, tint });
}
function bedroom(B, M, cx, rbox, cyl, lathe, twin) {
  // dinding kepala ranjang: panel bilah jati
  rbox(M.gelapDalam, 4.5, 1.42, 0.04, 0.005, cx, 0.86, -5.86);
  for (let i = 0; i < 37; i++) B.box(M.teakDalam, 0.075, 1.4, 0.035, cx - 2.2 + i * 0.1222, 0.86, -5.825, { vary: 0.22 });
  rbox(M.teakDalam, 4.6, 0.045, 0.13, 0.01, cx, 1.585, -5.83);
  if (twin) {
    bed(B, M, cx - 0.98, 1.15, rbox, 21); bed(B, M, cx + 0.98, 1.15, rbox, 34); lampTable(B, M, cx, -5.5, lathe);
    frame(B, M, cx - 0.98, 2.15, -5.87, 0.62, 0.78); frame(B, M, cx + 0.98, 2.15, -5.87, 0.62, 0.78);
  } else {
    bed(B, M, cx, 1.85, rbox, 3); lampTable(B, M, cx - 1.42, -5.5, lathe); lampTable(B, M, cx + 1.42, -5.5, lathe);
    frame(B, M, cx, 2.17, -5.87, 1.9, 0.72);
  }
  rug(B, M, cx, -3.2, 3.4, 2.2, 0xcdbb9d);
  pendant(B, M, cx, -3.1, 2.2, 1.15);
  // bangku kaki ranjang + kursi baca
  if (!twin) { rbox(M.teakDalam, 1.35, 0.05, 0.4, 0.012, cx, 0.5, -3.15); for (const s of [-1, 1]) for (const q of [-1, 1]) rbox(M.teakDalam, 0.05, 0.36, 0.05, 0.008, cx + s * 0.6, 0.31, -3.15 + q * 0.14); rbox(M.linen, 1.3, 0.09, 0.38, 0.04, cx, 0.565, -3.15, { tint: 0xd8c5a4 }); towel(B, M.linen, cx - 0.3, 0.68, -3.15); towel(B, M.linen, cx - 0.13, 0.68, -3.15); }
  armchair(B, M, cx - 1.75, -1.65, 0.75, rbox, twin ? 0x8c8f7a : 0xe5d7bd);
  cyl(M.teakDalam, 0.19, 0.19, 0.025, cx - 1.05, 0.6, -1.35, { seg: 36, grain: 'x' }); cyl(M.gelapDalam, 0.018, 0.024, 0.46, cx - 1.05, 0.36, -1.35);
  lathe(M.keramikDalam, [[0, 0], [0.03, 0], [0.042, 0.03], [0.04, 0.07], [0.036, 0.07], [0.03, 0.01]], cx - 1.05, 0.613, -1.32, { tint: 0xefe5d5 });
  // meja konsol di dinding samping
  rbox(M.teakDalam, 0.42, 0.05, 1.5, 0.01, cx + 2.16, 0.88, -2.6, { grain: 'z' }); for (const q of [-0.66, 0.66]) rbox(M.teakDalam, 0.38, 0.76, 0.045, 0.008, cx + 2.16, 0.49, -2.6 + q, { grain: 'y' });
  mirror(B, M, cx + 2.4, 1.72, -2.6);
  lathe(M.keramikDalam, vas(0.36), cx + 2.14, 0.905, -3.1, { tint: 0x7c6a58 });
  books(B, M, cx + 2.14, 0.905, -2.2);
  plantPot(B, M, cx + 2.1, -4.2, 1.2, 0xb8a58c);
  sisi(B, M, cx, 1, -1.05, lathe); sisi(B, M, cx, -1, -1.75, lathe, { w: 0.5, h: 0.66, y: 1.75, rak: false, seri: 2 });
}
function rug(B, M, x, z, w, d, tint) {
  B.add(M.karpet, new RoundedBoxGeometry(w, 0.022, d, 2, 0.01), { x, y: 0.142, z, tint });
  for (const s of [-1, 1]) for (let i = 0; i < 60; i++) B.box(M.karpet, 0.09, 0.006, 0.008, x + s * (w / 2 + 0.035), 0.136, z - d / 2 + (i + 0.5) * d / 60, { tint, vary: 0.3 });
}
function mirror(B, M, x, y, z) {
  B.add(M.teakDalam, new THREE.TorusGeometry(0.42, 0.028, 14, 60), { x: x - 0.02, y, z, ry: Math.PI / 2 });
  M.cermin ||= Object.assign(new THREE.MeshStandardMaterial({ name: 'cermin', color: 0xdadfe0, metalness: 1, roughness: 0.04, envMap: M.linen.envMap, envMapIntensity: 0.7 }), { userData: { metres: 1 } });
  B.add(M.cermin, new THREE.CylinderGeometry(0.41, 0.41, 0.01, 48), { x: x - 0.01, y, z, rz: Math.PI / 2 });
}
function books(B, M, x, y, z) {
  const c = [0x7a3527, 0xd9c9ad, 0x3d4a45]; let h = y;
  c.forEach((t, i) => { const th = 0.028 + i * 0.006; B.add(M.linen, new RoundedBoxGeometry(0.17 - i * 0.012, th, 0.24 - i * 0.02, 2, 0.004), { x, y: h + th / 2, z, ry: i * 0.17, tint: t }); h += th; });
}
function armchair(B, M, x, z, ry, rbox, tint) {
  const P = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0.13, z), o = { parent: P };
  for (const s of [-1, 1]) { rbox(M.teakDalam, 0.05, 0.6, 0.05, 0.015, s * 0.36, 0.3, 0.32, o); rbox(M.teakDalam, 0.05, 0.86, 0.05, 0.015, s * 0.36, 0.4, -0.36, { ...o, rx: -0.2 }); rbox(M.teakDalam, 0.07, 0.035, 0.78, 0.015, s * 0.36, 0.61, -0.02, o); rbox(M.teakDalam, 0.04, 0.06, 0.7, 0.01, s * 0.36, 0.3, 0, o); }
  rbox(M.teakDalam, 0.7, 0.06, 0.04, 0.01, 0, 0.3, 0.32, o); rbox(M.rotanDalam, 0.66, 0.5, 0.025, 0.01, 0, 0.62, -0.4, { ...o, rx: -0.2 });
  rbox(M.linen, 0.66, 0.15, 0.68, 0.06, 0, 0.4, 0, { ...o, tint }); rbox(M.linen, 0.64, 0.5, 0.14, 0.06, 0, 0.7, -0.3, { ...o, rx: -0.2, tint });
  B.add(M.tenun, G.pillow(0.44, 0.15, 0.3, 4), { ...o, y: 0.62, z: -0.14, rx: 1.15, uv: 0.45 });
}
function living(B, M, cx, rbox, cyl, lathe) {
  B.box(M.batuDalam, 4.84, 2.9, 0.06, cx, 1.5, -5.87); rug(B, M, cx, -3.35, 3.6, 2.5, 0xb9a483);
  // sofa
  const z = -4.75, t = { tint: 0xe9dcc5 };
  rbox(M.teakDalam, 2.85, 0.09, 0.95, 0.02, cx, 0.27, z); for (const s of [-1, 1]) for (const q of [-1, 1]) rbox(M.teakDalam, 0.06, 0.12, 0.06, 0.01, cx + s * 1.33, 0.18, z + q * 0.38);
  for (const s of [-1, 0, 1]) { rbox(M.linen, 0.86, 0.2, 0.82, 0.075, cx + s * 0.87, 0.42, z + 0.05, t); rbox(M.linen, 0.85, 0.5, 0.22, 0.09, cx + s * 0.87, 0.7, z - 0.32, { ...t, rx: -0.16 }); }
  for (const s of [-1, 1]) rbox(M.linen, 0.17, 0.42, 0.92, 0.07, cx + s * 1.38, 0.52, z, t);
  [[-1.05, 0xa55b38, 0.2], [-0.62, 0xf4ead8, -0.1], [1.05, 0x75806a, -0.22]].forEach(([dx, c, a], i) => B.add(M.linen, G.pillow(0.5, 0.18, 0.48, i + 40), { x: cx + dx, y: 0.74, z: z - 0.08 + i * 0.02, rx: 1.2, ry: a, tint: c }));
  B.add(M.tenun, G.pillow(0.55, 0.16, 0.34, 51), { x: cx + 0.6, y: 0.67, z: z + 0.03, rx: 1.12, ry: -0.08, uv: 0.45 });
  // meja kopi dari dua balok jati
  rbox(M.teakDalam, 1.3, 0.09, 0.7, 0.025, cx, 0.47, -3.25, { grain: 'x' }); for (const s of [-1, 1]) rbox(M.teakDalam, 0.1, 0.3, 0.6, 0.02, cx + s * 0.46, 0.28, -3.25, { grain: 'y' });
  books(B, M, cx - 0.35, 0.515, -3.2); lathe(M.keramikDalam, [[0, 0], [0.07, 0], [0.17, 0.06], [0.165, 0.065], [0.065, 0.015]], cx + 0.25, 0.515, -3.25, { tint: 0x6f665b });
  for (let i = 0; i < 4; i++) B.add(M.keramikDalam, new THREE.SphereGeometry(0.036, 18, 14), { x: cx + 0.25 + Math.cos(i * 1.7) * 0.06, y: 0.57, z: -3.25 + Math.sin(i * 1.7) * 0.06, tint: i % 2 ? 0xc77a2a : 0x99a040 });
  armchair(B, M, cx - 1.75, -2.45, 1.2, rbox, 0xc9b592); armchair(B, M, cx + 1.75, -2.45, -1.2, rbox, 0xc9b592);
  // rak dinding, lampu lantai, gantung
  rbox(M.teakDalam, 2.6, 0.05, 0.24, 0.008, cx, 1.62, -5.71);
  [[-1, 0.3, 0x8d7a66], [-0.72, 0.2, 0xd8cab4], [0.85, 0.34, 0x5b5148]].forEach(([dx, h, c]) => lathe(M.keramikDalam, vas(h), cx + dx, 1.645, -5.71, { tint: c }));
  frame(B, M, cx + 0.1, 2.0, -5.76, 0.95, 0.62); books(B, M, cx + 0.62, 1.645, -5.71);
  cyl(M.logamDalam, 0.13, 0.14, 0.025, cx + 1.95, 0.15, -5.1); cyl(M.logamDalam, 0.01, 0.01, 1.4, cx + 1.95, 0.85, -5.1, { seg: 10 }); lathe(M.kap, [[0.21, 0], [0.15, 0.28]], cx + 1.95, 1.5, -5.1);
  for (const dx of [-0.75, 0, 0.75]) pendant(B, M, cx + dx, -3.25, 2.3 - Math.abs(dx) * 0.18, 0.72);
  plantPot(B, M, cx - 2.0, -5.3, 1.45, 0x857563); plantPot(B, M, cx + 2.1, -3.95, 1.1, 0xb8a58c);
  sisi(B, M, cx, 1, -4.1, lathe, { w: 0.6, h: 0.8, y: 1.62, rak: false, seri: 2 }); sisi(B, M, cx, -1, -3.95, lathe);
}

// ---------- taman ----------
function garden(scene, B, M, potLeaves, r) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const inst = (raw, mat, list, cast = true) => {
    const geo = G.weld(raw);
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, rx, ry, rz, k, col], i) => { q.setFromEuler(e.set(rx, ry, rz, 'YXZ')); m4.compose(p.set(x, y, z), q, s.set(k, k, k)); im.setMatrixAt(i, m4); im.setColorAt(i, col || c.set(0xffffff)); });
    if ([...im.instanceMatrix.array].some((v) => !Number.isFinite(v))) throw new Error('Matriks instans tidak valid: ' + mat.name);
    G.stats.checked++; im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; im.userData.noAO = true; im.name = mat.name; scene.add(im); return im;
  };
  const tone = (a = 0.25) => new THREE.Color(1 + (r() - 0.5) * a * 1.4, 1 + (r() - 0.5) * a, 1 + (r() - 0.5) * a * 0.6);

  // pohon kelapa
  const F = [[], []], palms = [[-10.6, 6.3, 6.6, 0.9, 0.5], [-9.9, -8.6, 8.2, -0.5, 0.4], [11.6, -3.2, 7.4, 1.5, 0.5], [12.8, 1.4, 6.3, 1.9, 0.9], [-16.5, 3.8, 7.6, -0.7, 0.8], [4.2, -10.5, 9.2, 0.5, -0.3], [-3.5, -12, 8.4, -0.6, 0.3], [10.4, -9.2, 8.8, 0.9, -0.5], [-17.5, -6, 9, -0.9, 0.2], [15.5, -8.5, 7.2, 1.8, 0], [15, 17.5, 7.0, 1.7, 0.7], [-15, -13, 9.5, -0.4, 0], [0.5, -17, 9.8, 0.6, 0.2], [8.5, -17, 9.2, 0.3, 0.5], [-24, 2, 8.4, -0.5, 0.5], [-22, -11, 9.3, 0.6, 0.2], [17, 21, 6.6, 1.8, 0.4]];
  const acak = r, asli = palms.length; palms.push([8.4, 21.8, 7.0, 1.3, 0.5], [-3.6, 27.5, 7.8, -0.5, 0.7], [9.2, 16.4, 6.2, 1.5, -0.2]);
  for (const [i, [x, z, h, lx, lz]] of palms.entries()) {
    if (i === asli) r = rng(77); // tanaman tambahan tidak menggeser tata letak yang sudah ada
    const y = landHeight(x, z) - 0.15, cv = new THREE.CatmullRomCurve3([new THREE.Vector3(x, y, z), new THREE.Vector3(x + lx * 0.45, y + h * 0.35, z + lz * 0.45), new THREE.Vector3(x + lx * 0.85, y + h * 0.7, z + lz * 0.85), new THREE.Vector3(x + lx, y + h, z + lz)]);
    const g = G.trunk(cv, 0.165, 0.095), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * h / 1.25);
    B.add(M.batang, g, { uv: null, vary: 0.2 });
    const n = 25; for (let i = 0; i < n; i++) { const k = i / n, a = i * 2.39996 + r() * 0.3; F[i % 2].push([x + lx + Math.cos(a) * 0.05, y + h + 0.05 + 0.12 * (1 - k), z + lz - Math.sin(a) * 0.05, (r() - 0.5) * 0.5, a, mix(1.15, -0.62, Math.pow(k, 0.8)) + (r() - 0.5) * 0.12, 0.8 + r() * 0.3 + (k > 0.15 ? 0.1 : -0.15), k > 0.93 ? new THREE.Color(1.9, 1.25, 0.8) : tone(0.3)]); }
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(); B.add(M.kerikil, new THREE.SphereGeometry(0.115, 14, 12), { x: x + lx + Math.cos(a) * 0.2, y: y + h - 0.14 - r() * 0.12, z: z + lz + Math.sin(a) * 0.2, tint: i % 3 ? 0x8b8a3e : 0x9a7a3a }); }
  }
  r = acak;
  F.forEach((l, i) => inst(G.frond(3.1, i + 1), M.pelepah, l));

  // tanaman daun lebar
  const L = [], clump = (x, y, z, k, n) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.5, t = i / n; L.push([x + Math.cos(a) * 0.05 * k, y, z - Math.sin(a) * 0.05 * k, (r() - 0.5) * 0.3, a, mix(0.75, -0.1, t) + (r() - 0.5) * 0.15, k * (0.65 + r() * 0.45), tone(0.35)]); } };
  potLeaves.forEach((q) => clump(...q));
  for (const [x, z, k] of [[BAYS.barat + 2.1, -4.2, 0.62], [BAYS.timur + 2.1, -4.2, 0.62], [-2, -5.3, 0.95], [2.1, -3.95, 0.6]]) clump(x, 0.45, z, k, 12);
  const beds = [[-9.7, 1.6], [-9.8, 4.4], [-9.6, 7.6], [-9.8, 9.6], [-14.9, 2.0], [-14.8, -2.2], [-10.3, -3.2], [-10.4, -6.0], [10.6, 10.6], [9.7, 11.0], [10.3, -6.4], [-12.2, -3.4], [-6.0, 12.4], [11.4, 13.2]];
  for (const [x, z] of beds) for (let i = 0; i < 3; i++) { const X = x + (r() - 0.5) * 1.1, Z = z + (r() - 0.5) * 1.1; clump(X, landHeight(X, Z) - 0.03, Z, 0.75 + r() * 0.75, 12); }
  const tepi = [[-0.7, 16.3], [-0.8, 18.6], [-0.6, 20.6], [2.2, 20.9], [6.2, 20.6], [6.3, 17.9]];
  r = rng(78); for (const [x, z] of tepi) for (let i = 0; i < 2; i++) clump(x + (r() - 0.5) * 0.6, landHeight(x, z) - 0.05, z + (r() - 0.5) * 0.6, 0.7 + r() * 0.6, 12); r = acak;
  inst(G.broadLeaf(1, 0.27, 0.62), M.daunLebar, L);

  // semak & pepohonan latar
  const S = [], sh = (x, z, k, y = 0) => S.push([x, landHeight(x, z) + k * 0.25 + y, z, 0, r() * 6.28, 0, k, tone(0.4).multiplyScalar(0.75 + r() * 0.5)]);
  for (const [x, z] of beds) for (let i = 0; i < 3; i++) sh(x + (r() - 0.5) * 1.6, z + (r() - 0.5) * 1.6, 0.28 + r() * 0.35);
  for (let i = 0; i < 20; i++) sh(-9 + i * 0.95 + r() * 0.5, -8.4 - r() * 0.8, 0.6 + r() * 0.5);
  for (let i = 0; i < 95; i++) { const a = -2.95 + r() * 2.35, d = 17 + r() * 24, x = Math.cos(a) * d - 2, z = Math.sin(a) * d - 2; if (x < 13) for (let j = 0; j < 3; j++) sh(x + (r() - 0.5) * 2.6, z + (r() - 0.5) * 2.6, 1.0 + r() * 1.3, j * (0.7 + r() * 0.8)); }
  for (let i = 0; i < 26; i++) { const z = -14 + r() * 40, x = -20 - r() * 12; for (let j = 0; j < 2; j++) sh(x, z + r() * 2, 1 + r() * 1.3, j * 1.1); }
  for (let i = 0; i < 34; i++) { const x = 11.5 + r() * 9, z = -16 + r() * 40; if (z < 1 || z > 10.5) sh(x, z, 0.3 + r() * 0.5); }
  r = rng(79); for (const [x, z] of [...tepi, [4.5, 21.2], [0.4, 21]]) for (let i = 0; i < 2; i++) sh(x + (r() - 0.5) * 1.1, z + (r() - 0.5) * 1.1, 0.3 + r() * 0.35); r = acak;
  inst(G.bush(210, 3), M.semak, S);

  // rumput: hanya dekat kamera, di luar perkerasan
  const T = []; let guard = 0;
  while (T.length < 9000 && guard++ < 80000) {
    const x = -20 + r() * 31, z = -8 + r() * 27; if (x > -9.1 && x < 10.6 && z < 9.75 || diSantai(x, z, 0.15) || (Math.abs(x - 1.9) < 0.7 && z < 16.3)) continue; if (Math.hypot(x + 7.2, z - 13) > 13 && r() < 0.6) continue;
    if (Math.abs(x + 12.6) < 1.6 && Math.abs(z + 0.2) < 1.4) continue;
    const out = Math.max(Math.abs(x) - 9.5, z - 10, -7.5 - z, 0), y = landHeight(x, z) + ss(0, 9, out) * (noise(x * 0.004 + 0.5, z * 0.004 + 0.5, 22, 22, 3) - 0.42) * 0.55 - 0.06;
    T.push([x, y, z, 0, r() * 6.28, 0, 0.9 + r() * 0.85, tone(0.5)]);
  }
  inst(G.tuft(8), M.rumput, T, false);

  // batu taman & kerikil
  const rocks = [[-9.6, 6.2, 0.42], [-10.3, 5.5, 0.26], [10.9, 9.9, 0.5], [-9.7, 10.5, 0.36], [-10.4, 10.9, 0.2], [-14.6, 0.6, 0.34], [13, 7, 0.7], [14.5, 3.4, 0.9], [12.6, -1, 0.55], [17, 9, 1.0], [-5.4, 12.6, 0.3], [20, 1, 1.1], [22, 13, 1.3], [24.5, 6, 0.9], [23, -8, 1.4]];
  rocks.forEach(([x, z, k], i) => B.add(M.kerikil, G.rock(i + 1), { x, y: landHeight(x, z) + k * 0.12, z, s: k, ry: i * 1.7, uv: 0.8 / k, vary: 0.3 }));
  for (let i = 0; i < 150; i++) { const side = r() < 0.5, x = side ? -9.12 - r() * 0.3 : -9 + r() * 18, z = side ? -5 + r() * 14.6 : 9.82 + r() * 0.3, k = 0.025 + r() * 0.045; B.add(M.kerikil, new THREE.IcosahedronGeometry(k, 1), { x, y: -0.02, z, ry: r() * 6, vary: 0.6 }); }
}
