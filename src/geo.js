// Geometri prosedural, validasi NaN, dan penggabungan mesh per material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise, clamp } from './textures.js';

export const stats = { checked: 0, repaired: 0 };

/** Memastikan tidak ada NaN/Infinity pada atribut; nilai rusak diganti 0 dan dicatat. */
export function validate(geo, name = '') {
  for (const key of Object.keys(geo.attributes)) {
    const a = geo.attributes[key].array; let bad = 0;
    for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { a[i] = 0; bad++; }
    if (bad) { stats.repaired += bad; console.warn(`[validasi] ${name || geo.type}.${key}: ${bad} nilai tidak valid diperbaiki`); }
  }
  stats.checked++;
  return geo;
}

const R = rng(99);

/** UV skala dunia (meter) per segitiga, dengan serat searah sumbu `grain`. */
function worldUV(g, metres, grain) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), gi = 'xyz'.indexOf(grain);
  const ou = R(), ov = R();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(c); const n = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)];
    const m = n[0] > n[1] && n[0] > n[2] ? 0 : n[1] > n[2] ? 1 : 2;
    const ax = [0, 1, 2].filter((k) => k !== m);
    if (gi === ax[1]) ax.reverse();
    for (let k = 0; k < 3; k++) {
      uv[(i + k) * 2] = p.getComponent(i + k, ax[0]) / metres + ou;
      uv[(i + k) * 2 + 1] = p.getComponent(i + k, ax[1]) / metres + ov;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function setColor(g, r, gr, b) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gr; c[i * 3 + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

const E = new THREE.Euler(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), T = new THREE.Vector3(), S = new THREE.Vector3();
const tintC = new THREE.Color();

/** Menyatukan titik yang identik menjadi geometri berindeks; GPU memproses jauh lebih sedikit titik. */
export function weld(g) {
  const keys = ['position', 'normal', 'uv', 'color'].filter((k) => g.attributes[k]), n = g.attributes.position.count;
  if (g.index || n < 60) return g;
  const src = keys.map((k) => [g.attributes[k].array, g.attributes[k].itemSize]), width = src.reduce((a, s) => a + s[1], 0);
  const q = new Int32Array(n * width), scale = { position: 20000, normal: 300, uv: 8000, color: 250 };
  for (let v = 0, o = 0; v < n; v++) src.forEach(([a, z], s) => { const m = scale[keys[s]]; for (let c = 0; c < z; c++) q[o++] = Math.round(a[v * z + c] * m); });
  let size = 1; while (size < n * 2) size *= 2;
  const table = new Int32Array(size).fill(-1), index = new Uint32Array(n), keep = new Uint32Array(n); let count = 0;
  for (let v = 0; v < n; v++) {
    let h = 17; for (let c = 0, o = v * width; c < width; c++) h = Math.imul(h ^ q[o + c], 16777619) ^ (h >>> 13);
    h &= size - 1;
    for (;;) {
      const t = table[h]; if (t < 0) { table[h] = count; keep[count] = v; index[v] = count++; break; }
      const a = keep[t] * width, b = v * width; let same = true; for (let c = 0; c < width; c++) if (q[a + c] !== q[b + c]) { same = false; break; }
      if (same) { index[v] = t; break; } h = (h + 1) & (size - 1);
    }
  }
  const out = new THREE.BufferGeometry();
  src.forEach(([a, z], s) => { const d = new Float32Array(count * z); for (let i = 0; i < count; i++) for (let c = 0; c < z; c++) d[i * z + c] = a[keep[i] * z + c]; out.setAttribute(keys[s], new THREE.BufferAttribute(d, z)); });
  out.setIndex(new THREE.BufferAttribute(index, 1));
  stats.titik = (stats.titik || 0) + count; stats.asal = (stats.asal || 0) + n;
  return out;
}

export class Builder {
  constructor() { this.bins = new Map(); }
  /** o: x,y,z, rx,ry,rz, s, uv (meter per ulangan; null = pakai UV asli), grain, tint, vary, parent (Matrix4) */
  add(mat, geo, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (o.uv !== null) worldUV(g, o.uv ?? mat.userData.metres ?? 1, o.grain || 'x');
    tintC.set(o.tint ?? 0xffffff); const v = 1 + (R() - 0.5) * (o.vary ?? 0);
    setColor(g, tintC.r * v, tintC.g * v, tintC.b * v);
    const s = o.s ?? 1;
    M.compose(T.set(o.x || 0, o.y || 0, o.z || 0), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), S.set(s, s, s));
    if (o.parent) M.premultiply(o.parent);
    g.applyMatrix4(M); g.morphAttributes = {};
    validate(g, mat.name);
    if (!this.bins.has(mat)) this.bins.set(mat, []);
    this.bins.get(mat).push(g);
  }
  box(mat, w, h, d, x, y, z, o = {}) {
    const grain = o.grain || (w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z');
    this.add(mat, new THREE.BoxGeometry(w, h, d), { x, y, z, ...o, grain });
  }
  build(scene) {
    const out = [];
    for (const [mat, list] of this.bins) {
      const all = mergeGeometries(list, false); if (!all) throw new Error('Gagal menggabungkan ' + mat.name);
      const g = weld(all);
      const m = new THREE.Mesh(g, mat); m.name = mat.name;
      m.castShadow = !mat.userData.noCast; m.receiveShadow = !mat.userData.noReceive;
      scene.add(m); out.push(m);
    }
    this.bins.clear();
    return out;
  }
}

/** Kisi (nu x nv) dari fungsi f(u, v) -> [x, y, z]. */
export function grid(nu, nv, f, flip = false) {
  const p = [], uv = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  const w = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    flip ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix); g.computeVertexNormals();
  return g;
}

/** Bantal: tebal di tengah, sudut meruncing, sisi sedikit melengkung ke dalam. */
export function pillow(w, h, d, seed = 1) {
  const n = 18, half = (sg) => grid(n, n, (a, b) => {
    const u = a * 2 - 1, v = b * 2 - 1;
    const t = Math.pow(clamp((1 - u ** 2) * (1 - v ** 2)), 0.42);
    const wr = (noise(a, b, 5, 5, seed) - 0.5) * 0.18 * t;
    return [u * w / 2 * (1 - 0.075 * (1 - v * v) * Math.abs(u)), sg * h / 2 * t * (1 + wr), v * d / 2 * (1 - 0.075 * (1 - u * u) * Math.abs(v))];
  }, sg > 0);
  return joinIndexed(half(1), half(-1));
}
function joinIndexed(a, b) { return mergeGeometries([a.toNonIndexed(), b.toNonIndexed()]); }

/** Selimut yang jatuh di tiga sisi kasur, dengan kerutan halus. */
export function drape(w, l, drop, foot, seed = 1, wrinkle = 0.022) {
  const W = w + drop * 2, L = l + foot;
  return grid(56, 44, (a, b) => {
    const sx = (a - 0.5) * W, sz = b * L, r = 0.05;
    const dx = Math.max(0, Math.abs(sx) - w / 2), dz = Math.max(0, sz - l), dd = Math.max(dx, dz);
    const fold = Math.sin((dx > dz ? sz : sx) * 17 + seed + noise(a, b, 5, 5, seed) * 4) * 0.018 * clamp(dd / 0.2);
    const wr = (noise(a, b, 7, 9, seed) - 0.5) * wrinkle + (noise(a, b, 17, 13, seed + 3) - 0.5) * wrinkle * 0.45;
    const ex = clamp(dx / r) * r * 0.7, ez = clamp(dz / r) * r * 0.7;
    return [clamp(sx, -w / 2, w / 2) + Math.sign(sx) * (ex + (dx > 0 ? fold : 0)), -dd + (dd > 0 ? 0.0 : wr), Math.min(sz, l) + ez + (dz > 0 ? fold : 0)];
  }, true);
}

export function curtain(w, h, seed = 1) {
  const folds = Math.max(3, Math.round(w / 0.13));
  return grid(folds * 8, 10, (a, b) => {
    const amp = 0.045 * (0.7 + 0.3 * noise(a, b, 4, 3, seed));
    return [(a - 0.5) * w * (1 - 0.05 * Math.sin(b * Math.PI)), b * h, Math.sin(a * folds * Math.PI * 2 + (noise(a, b, 5, 2, seed) - 0.5) * 1.3) * amp];
  });
}

/** Cincin persegi bersudut bulat; k = 0..1 keliling. */
function ring(k, hx, hz, r) {
  r = Math.min(r, hx, hz);
  const a = hx - r, b = hz - r, q = Math.PI * r / 2, per = 4 * (a + b + q); let s = k * per;
  const segs = [[2 * b, (t) => [hx, -b + t, 1, 0]], [q, (t) => arc(a, b, r, t / q * Math.PI / 2)], [2 * a, (t) => [a - t, hz, 0, 1]], [q, (t) => arc(-a, b, r, Math.PI / 2 + t / q * Math.PI / 2)],
    [2 * b, (t) => [-hx, b - t, -1, 0]], [q, (t) => arc(-a, -b, r, Math.PI + t / q * Math.PI / 2)], [2 * a, (t) => [-a + t, -hz, 0, -1]], [q, (t) => arc(a, -b, r, Math.PI * 1.5 + t / q * Math.PI / 2)]];
  for (const [len, f] of segs) { if (len > 0 && s <= len) return f(s); s -= len; }
  return [hx, -b, 1, 0];
}
const arc = (cx, cz, r, t) => [cx + Math.cos(t) * r, cz + Math.sin(t) * r, Math.cos(t), Math.sin(t)];

/** Atap alang-alang: profil [t] -> {y,hx,hz,r}; tiap lapis menonjol seperti susunan jerami asli. */
export function thatchRoof(profile, courses, seg = 220, lift = 0.07) {
  const pos = [], uv = [], ix = [], sub = 4, rows = courses * sub; let row = 0, slope = 0, prev = null;
  // Titik keliling dihitung dari cincin dasar agar setiap kolom tetap sejajar lereng.
  const base = profile(0);
  for (let c = 0; c < courses; c++) for (let j = 0; j <= sub; j++) {
    const t = (c + j / sub) / courses, q = profile(Math.min(t, 1)), out = lift * (1 - j / sub);
    if (prev) slope += Math.hypot(q.y - prev.y, q.hz - prev.hz); prev = q;
    for (let i = 0; i <= seg; i++) {
      const k = i / seg, [bx, bz, nx, nz] = ring(k, base.hx, base.hz, base.r);
      const ragged = j === 0 ? (noise(k, c / courses, 210, courses, 4) - 0.5) * 0.07 : 0;
      const bump = (noise(k, t, 40, 12, 6) - 0.5) * 0.05;
      pos.push(bx / base.hx * q.hx + nx * (out + bump), q.y + out * 0.35 - (j === 0 ? 0.035 : 0) + ragged, bz / base.hz * q.hz + nz * (out + bump));
      uv.push(k * Math.round(4 * (base.hx + base.hz) / 1.6), slope / 1.6);
    }
    if (row > 0) for (let i = 0; i < seg; i++) { const w = seg + 1, a = (row - 1) * w + i, b = a + 1, d = a + w, e = d + 1; ix.push(a, d, b, b, d, e); }
    row++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Rumbai jerami di tepi atap. */
export function fringe(hx, hz, r, y, count, len) {
  const pos = [], uv = [], q = rng(12);
  for (let i = 0; i < count; i++) {
    const [x, z, nx, nz] = ring(q(), hx, hz, r), off = (q() - 0.75) * 0.24, L = len * (0.45 + q() * 0.75), w = 0.004 + q() * 0.007;
    const X = x + nx * off, Z = z + nz * off, tx = -nz * w, tz = nx * w, sx = (q() - 0.5) * 0.07, sz = (q() - 0.5) * 0.07;
    pos.push(X - tx, y + 0.07, Z - tz, X + tx, y + 0.07, Z + tz, X + sx + nx * 0.04, y - L, Z + sz + nz * 0.04);
    const u = q(); uv.push(u, 0, u + 0.004, 0, u, 0.1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}

/** Pelepah kelapa: tulang melengkung dengan anak daun satu per satu. */
export function frond(L = 3.1, seed = 1) {
  const q = rng(seed), pos = [], uv = [];
  const at = (t) => new THREE.Vector3(L * (t - 0.14 * t ** 3), L * (0.26 * t - 0.62 * t * t), 0);
  const tri = (a, b, c, ua, ub, uc) => { pos.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc); };
  const N = 12;
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N, a = at(t0), b = at(t1), w0 = 0.032 * (1 - t0 * 0.9), w1 = 0.032 * (1 - t1 * 0.9);
    const A = [a.x, a.y, -w0], B = [a.x, a.y, w0], C = [b.x, b.y, -w1], D = [b.x, b.y, w1];
    tri(A, B, C, [t0, 0.49], [t0, 0.51], [t1, 0.49]); tri(B, D, C, [t0, 0.51], [t1, 0.51], [t1, 0.49]);
  }
  const n = 46;
  for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
    const t = 0.13 + 0.86 * (i + q() * 0.5) / n, o = at(t), len = 0.82 * Math.pow(Math.max(0.02, Math.sin(Math.PI * (0.14 + t * 0.8))), 0.7) * (0.85 + q() * 0.3);
    const fwd = 0.35 + t * 0.55 + (q() - 0.5) * 0.12, droop = 0.32 + q() * 0.4, w = 0.021 + 0.007 * q();
    const pt = (s) => [o.x + fwd * len * s, o.y + 0.13 * len * s - droop * len * s * s, sd * len * s * (1 - 0.12 * s)];
    const p0 = pt(0), p1 = pt(0.38), p2 = pt(0.74), p3 = pt(1);
    const off = (p, k) => [[p[0] - w * k, p[1], p[2]], [p[0] + w * k, p[1] + 0.01 * k, p[2]]];
    const [a, b] = off(p0, 0.5), [c, d] = off(p1, 1), [e, f] = off(p2, 0.7);
    const v = (s) => [[s, 0.2], [s, 0.8]], [u0, u1] = v(0), [u2, u3] = v(0.38), [u4, u5] = v(0.74);
    tri(a, b, c, u0, u1, u2); tri(b, d, c, u1, u3, u2); tri(c, d, e, u2, u3, u4); tri(d, f, e, u3, u5, u4); tri(e, f, p3, u4, u5, [1, 0.5]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return setColor(validate(g, 'pelepah'), 1, 1, 1);
}

/** Satu daun lebar melengkung (pisang hias / heliconia). */
export function broadLeaf(L = 1, W = 0.3, droop = 0.55) {
  const g = grid(12, 4, (u, v) => {
    const w = W * Math.pow(clamp(Math.sin(Math.PI * Math.pow(u, 0.75))), 0.8) * (v - 0.5), k = Math.max(0, u - 0.0);
    return [L * (k - 0.2 * k * k), L * (0.75 * k - droop * k * k) + Math.abs(v - 0.5) * W * 0.28, w];
  }, true);
  return setColor(validate(g, 'daun lebar'), 1, 1, 1);
}

/** Semak: ratusan daun pada kubah, normal mengikuti kubah agar cahayanya lembut. */
export function bush(count = 260, seed = 3) {
  const q = rng(seed), pos = [], nor = [], uv = [], col = [], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const y = q() * 1.15 - 0.15, th = q() * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - y * y));
    n.set(Math.cos(th) * r, y, Math.sin(th) * r); const rad = 0.55 + 0.45 * Math.sqrt(q()) * (0.75 + 0.35 * noise(th / 6.2832, y * 0.5 + 0.5, 6, 5, seed));
    a.set(q() - 0.5, q() - 0.2, q() - 0.5).addScaledVector(n, 0.8).normalize(); b.set(q() - 0.5, q() - 0.5, q() - 0.5).cross(a).normalize();
    const c = n.clone().multiplyScalar(rad), L = 0.15 + q() * 0.13, w = L * 0.24, shade = 0.35 + 0.65 * (rad - 0.5) * 2 * (0.75 + q() * 0.4);
    const A = c, B = c.clone().addScaledVector(a, L * 0.5).addScaledVector(b, w), C = c.clone().addScaledVector(a, L * 0.5).addScaledVector(b, -w), D = c.clone().addScaledVector(a, L); D.y -= L * 0.2;
    for (const [p, U, V] of [[A, 0, 0.5], [B, 0.5, 1], [C, 0.5, 0], [B, 0.5, 1], [D, 1, 0.5], [C, 0.5, 0]]) {
      pos.push(p.x, p.y, p.z); uv.push(U, V); const m = n.clone().addScaledVector(a, 0.35).normalize(); nor.push(m.x, m.y, m.z); col.push(shade, shade, shade);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return validate(g, 'semak');
}

/** Rumpun rumput pendek. */
export function tuft(blades = 9, seed = 2) {
  const q = rng(seed), pos = [], nor = [], uv = [], col = [];
  for (let i = 0; i < blades; i++) {
    const a = q() * 6.283, r = q() * 0.09, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.035 + q() * 0.05, w = 0.004, b = q() * 6.283, l = h * (0.3 + q() * 0.7);
    const dx = Math.cos(b), dz = Math.sin(b), px = -dz * w, pz = dx * w;
    const p = [[x - px, 0, z - pz], [x + px, 0, z + pz], [x + dx * l * 0.35 - px * 0.7, h * 0.65, z + dz * l * 0.35 - pz * 0.7], [x + dx * l * 0.35 + px * 0.7, h * 0.65, z + dz * l * 0.35 + pz * 0.7], [x + dx * l, h, z + dz * l]];
    for (const k of [0, 1, 2, 1, 3, 2, 2, 3, 4]) { pos.push(...p[k]); nor.push(dx * 0.25, 0.94, dz * 0.25); uv.push(k / 4, 0.25); const s = k < 2 ? 0.45 : k < 4 ? 0.95 : 1.25; col.push(s, s, s); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return validate(g, 'rumput');
}

/** Batu taman: bola yang dikikis noise. */
export function rock(seed = 1) {
  const s = new THREE.SphereGeometry(1, 36, 24), p = s.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const u = Math.atan2(v.z, v.x) / 6.28318 + 0.5, w = clamp(v.y * 0.5 + 0.5, 0, 0.999);
    const pole = 1 - Math.abs(v.y) ** 6, n = 0.78 + ((noise(u, w, 4, 3, seed) - 0.5) * 0.55 + (noise(u, w, 11, 8, seed + 2) - 0.5) * 0.16) * pole;
    p.setXYZ(i, v.x * n * 1.15, Math.max(v.y * n * 0.66, -0.3), v.z * n * 0.9);
  }
  s.computeVertexNormals(); return s;
}

/** Batang melengkung dari titik-titik lintasan. */
export function trunk(curve, r0, r1, uvLen) {
  const n = 26, m = 14, fr = curve.computeFrenetFrames(n, false);
  return grid(m, n, (a, b) => {
    const i = Math.round(b * n), c = curve.getPoint(b), t = a * Math.PI * 2, r = (r0 + (r1 - r0) * b) * (1 + 0.75 * Math.exp(-b * 16));
    const N = fr.normals[i], B = fr.binormals[i];
    return [c.x + r * (Math.cos(t) * N.x + Math.sin(t) * B.x), c.y + r * (Math.cos(t) * N.y + Math.sin(t) * B.y), c.z + r * (Math.cos(t) * N.z + Math.sin(t) * B.z)];
  });
}
export const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), seg);
