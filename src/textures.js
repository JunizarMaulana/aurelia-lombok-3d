// Tekstur PBR prosedural: setiap tekstur menghasilkan map + roughnessMap + bumpMap dari <canvas>.
import * as THREE from 'three';

// --- acak & noise yang bisa diulang (tileable) ---
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const P = new Float32Array(65536);
{ const r = rng(7); for (let i = 0; i < P.length; i++) P[i] = r(); }
const lat = (x, y) => P[(Math.imul(x, 7919) + Math.imul(y, 104729)) & 65535];
const mod = (a, n) => ((a % n) + n) % n;

/** Noise nilai; u,v dalam 0..1, fx/fy = jumlah sel (bilangan bulat) sehingga tepinya menyambung. */
export function noise(u, v, fx, fy = fx, seed = 0) {
  const x = u * fx, y = v * fy, xi = Math.floor(x), yi = Math.floor(y);
  let a = x - xi, b = y - yi;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
  let x0 = xi % fx, y0 = yi % fy; if (x0 < 0) x0 += fx; if (y0 < 0) y0 += fy;
  let x1 = x0 + 1, y1 = y0 + 1; if (x1 === fx) x1 = 0; if (y1 === fy) y1 = 0;
  const sx = seed * 131, sy = seed * 57;
  const r0 = Math.imul(y0 + sy, 104729), r1 = Math.imul(y1 + sy, 104729), c0 = Math.imul(x0 + sx, 7919), c1 = Math.imul(x1 + sx, 7919);
  const p = P[(c0 + r0) & 65535], q = P[(c1 + r0) & 65535], r = P[(c0 + r1) & 65535], s = P[(c1 + r1) & 65535];
  return p + (q - p) * a + (r - p + (p - q - r + s) * a) * b;
}
export function fbm(u, v, fx, fy = fx, oct = 5, seed = 0) {
  let sum = 0, amp = 0.5, tot = 0;
  for (let i = 0; i < oct; i++) { sum += amp * noise(u, v, fx, fy, seed + i); tot += amp; amp *= 0.5; fx *= 2; fy *= 2; }
  return sum / tot;
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let maxAniso = 8;
export const setAnisotropy = (n) => { maxAniso = Math.min(4, n); };

function toTexture(canvas, srgb) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** fn(u, v, o) mengisi o = [r, g, b, roughness, height], semuanya 0..1. */
function pbr(w, h, fn) {
  const cs = [canvasOf(w, h), canvasOf(w, h), canvasOf(w, h)];
  const cx = cs.map((c) => c.getContext('2d'));
  const im = cx.map((c) => c.createImageData(w, h));
  const o = [0, 0, 0, 0, 0];
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) {
    fn(i / w, 1 - j / h, o);
    im[0].data[k] = o[0] * 255; im[0].data[k + 1] = o[1] * 255; im[0].data[k + 2] = o[2] * 255;
    im[1].data[k] = im[1].data[k + 1] = im[1].data[k + 2] = o[3] * 255;
    im[2].data[k] = im[2].data[k + 1] = im[2].data[k + 2] = o[4] * 255;
    im[0].data[k + 3] = im[1].data[k + 3] = im[2].data[k + 3] = 255;
  }
  cx.forEach((c, i) => c.putImageData(im[i], 0, 0));
  return { map: toTexture(cs[0], true), roughnessMap: toTexture(cs[1]), bumpMap: toTexture(cs[2]) };
}
const put = (o, r, g, b, rough, height) => { o[0] = clamp(r); o[1] = clamp(g); o[2] = clamp(b); o[3] = clamp(rough); o[4] = clamp(height); };
const TAU = Math.PI * 2;

/** Pola yang dipakai ulang dengan warna berbeda: [campuran, pengali, roughness, tinggi]. */
function field(w, h, fn) {
  const f = new Float32Array(w * h * 4), o = [0, 0, 0, 0];
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { fn(i / w, 1 - j / h, o); f[k] = o[0]; f[k + 1] = o[1]; f[k + 2] = o[2]; f[k + 3] = o[3]; }
  return f;
}
let woodF, slabF;

/** Kayu jati: serat memanjang searah U. */
export const wood = (a = [0.63, 0.47, 0.32], b = [0.40, 0.27, 0.165]) => {
  woodF ||= field(1024, 512, (u, v, o) => {
    const warp = fbm(u, v, 2, 5, 4, 3), ring = 0.5 + 0.5 * Math.sin(TAU * (v * 7 + warp * 3.2));
    const fibre = noise(u, v, 10, 230, 5) * 0.6 + noise(u, v, 28, 400, 6) * 0.4, tone = fbm(u, v, 2, 3, 3, 9);
    const pore = smooth(0.82, 1, noise(u, v, 50, 420, 8));
    o[0] = clamp(ring * 0.42 + fibre * 0.4 + tone * 0.45 - 0.16); o[1] = 1 - pore * 0.22;
    o[2] = 0.65 + fibre * 0.14 + pore * 0.06; o[3] = 0.7 - fibre * 0.35 - pore * 0.2 + ring * 0.08;
  });
  let k = 0;
  return pbr(1024, 512, (u, v, o) => { const t = woodF[k], d = woodF[k + 1]; put(o, mix(a[0], b[0], t) * d, mix(a[1], b[1], t) * d, mix(a[2], b[2], t) * d, woodF[k + 2], woodF[k + 3]); k += 4; });
};

/** Plester kapur berpori. */
export const plaster = () => pbr(768, 768, (u, v, o) => {
  const big = fbm(u, v, 3, 3, 5, 1), fine = fbm(u, v, 60, 60, 3, 4);
  const pore = smooth(0.84, 1, noise(u, v, 340, 340, 12));
  const trowel = fbm(u, v, 6, 22, 3, 21);
  const k = 0.88 + (big - 0.5) * 0.2 + (fine - 0.5) * 0.07 - pore * 0.05 + (trowel - 0.5) * 0.06;
  put(o, k * 0.95, k * 0.905, k * 0.835, 0.88 + fine * 0.08, 0.5 + (fine - 0.5) * 0.5 + (trowel - 0.5) * 0.5 - pore * 0.2);
});

/** Batu alam susun khas Lombok, satu ulangan = 2 m. */
export const stackedStone = () => {
  const r = rng(31), rows = [];
  let y = 0;
  while (y < 1) {
    let h = 0.03 + r() * 0.038; if (1 - y - h < 0.03) h = 1 - y;
    const bricks = []; let x = r() * 0.08; const x0 = x;
    while (x < 1 + x0) { let w = 0.08 + r() * 0.19; if (1 + x0 - x - w < 0.07) w = 1 + x0 - x; bricks.push([x, w, r(), r(), r()]); x += w; }
    rows.push([y, h, bricks]); y += h;
  }
  return pbr(768, 768, (u, v, o) => {
    const wu = u + (noise(u, v, 26, 26, 2) - 0.5) * 0.005, wv = mod(v + (noise(u, v, 26, 26, 3) - 0.5) * 0.005, 1);
    const row = rows.find((q) => wv < q[0] + q[1]) || rows[rows.length - 1];
    let x = mod(wu, 1); if (x < row[2][0][0]) x += 1;
    const b = row[2].find((q) => x < q[0] + q[1]) || row[2][row[2].length - 1];
    const e = Math.min(x - b[0], b[0] + b[1] - x, wv - row[0], row[0] + row[1] - wv);
    const face = smooth(0.0002, 0.0042, e);
    const rough = fbm(u, v, 34, 34, 5, 7), big = fbm(u, v, 7, 9, 4, 17);
    const k = (0.36 + b[2] * 0.24 + (rough - 0.5) * 0.34 + (big - 0.5) * 0.16) * (0.38 + 0.62 * face);
    const warm = b[3] * 0.1;
    put(o, k * (1.05 + warm), k * (0.97 + warm * 0.3), k * (0.86 - warm * 0.4), 0.86 + rough * 0.1, face * (0.4 + b[4] * 0.35 + rough * 0.28));
  });
};

/** Dinding batu kapur potong (ashlar): balok rata dengan nat tipis, satu ulangan = 3.2 m. */
export const ashlar = () => {
  const r = rng(58), n = 8, rows = [];
  for (let i = 0; i < n; i++) { const b = []; let x = r() * 0.12; const x0 = x; while (x < 1 + x0) { let w = 0.19 + r() * 0.13; if (1 + x0 - x - w < 0.15) w = 1 + x0 - x; b.push([x, w, r(), r()]); x += w; } rows.push(b); }
  return pbr(1024, 1024, (u, v, o) => {
    const j = Math.min(n - 1, Math.floor(v * n)), row = rows[j]; let x = u; if (x < row[0][0]) x += 1;
    const b = row.find((q) => x < q[0] + q[1]) || row[row.length - 1], fv = v * n - j;
    const e = Math.min(x - b[0], b[0] + b[1] - x, Math.min(fv, 1 - fv) / n), face = smooth(0.0008, 0.0032, e);
    const fine = fbm(u, v, 60, 60, 4, 8), big = fbm(u, v, 4, 5, 5, 41), pit = smooth(0.8, 1, noise(u, v, 150, 90, 15)), noda = fbm(u, v, 22, 3, 4, 63);
    const k = (0.80 + (b[2] - 0.5) * 0.13 + (big - 0.5) * 0.26 + (fine - 0.5) * 0.13 - pit * 0.09 - smooth(0.52, 0.8, noda) * 0.12) * (0.55 + 0.45 * face);
    put(o, k * 0.93, k * (0.845 + b[3] * 0.02), k * 0.70, 0.84 + fine * 0.12, face * 0.6 + (fine - 0.5) * 0.28 - pit * 0.25);
  });
};

/** Batu lantai (limestone / andesit) tanpa nat; natnya geometri asli. */
export const slab = (base = [0.62, 0.58, 0.51], rMin = 0.72) => {
  slabF ||= field(512, 512, (u, v, o) => {
    const n = fbm(u, v, 5, 5, 6, 2), s = noise(u, v, 190, 190, 5), vein = Math.abs(fbm(u, v, 3, 4, 5, 33) - 0.5);
    o[0] = n; o[1] = 0.84 + (n - 0.5) * 0.42 + (s - 0.5) * 0.13 - smooth(0.02, 0, vein) * 0.07; o[3] = 0.5 + (n - 0.5) * 0.45 + (s - 0.5) * 0.35;
  });
  let i = 0;
  return pbr(512, 512, (u, v, o) => { const k = slabF[i + 1]; put(o, base[0] * k, base[1] * k, base[2] * k, rMin + slabF[i] * 0.18, slabF[i + 3]); i += 4; });
};

/** Ubin batu hijau Sukabumi untuk kolam, 12 x 12 ubin per ulangan. */
export const poolTile = () => pbr(768, 768, (u, v, o) => {
  const n = 12, tx = Math.floor(u * n), ty = Math.floor(v * n), fx = u * n - tx, fy = v * n - ty;
  const e = Math.min(fx, 1 - fx, fy, 1 - fy), f = smooth(0.02, 0.055, e);
  const c = lat(tx + 9, ty + 40), c2 = lat(tx + 90, ty + 4), g = fbm(u, v, 40, 40, 4, 3);
  const k = 0.66 + c * 0.32 + (g - 0.5) * 0.36;
  put(o, mix(0.62, mix(0.27, 0.40, c2) * k, f), mix(0.68, 0.62 * k, f), mix(0.64, mix(0.53, 0.60, c2) * k, f), mix(0.85, 0.28 + g * 0.2, f), f * 0.7 + g * 0.2);
});

/** Linen/katun: anyaman benang, warnanya diatur lewat tint. */
export const linen = () => pbr(512, 512, (u, v, o) => {
  const n = 88, jx = noise(u, v, 6, n, 3), jy = noise(u, v, n, 6, 4);
  const a = Math.sin(TAU * u * n), b = Math.sin(TAU * v * n);
  const over = (Math.floor(u * n) + Math.floor(v * n)) & 1;
  const w = over ? Math.abs(a) : Math.abs(b), slub = (jx + jy) * 0.5;
  const k = 0.84 + w * 0.09 + (slub - 0.5) * 0.17;
  put(o, k, k * 0.985, k * 0.955, 0.93 + slub * 0.05, w * 0.55 + slub * 0.4);
});

/** Alang-alang: helaian searah V. */
export const thatch = () => pbr(768, 1024, (u, v, o) => {
  const uu = u + (noise(u, v, 24, 10, 2) - 0.5) * 0.012;
  const a = noise(uu, v, 230, 5, 3), b = noise(uu, v, 430, 9, 4), big = fbm(u, v, 6, 5, 4, 8), gap = smooth(0.33, 0.1, a);
  const k = (0.42 + a * 0.3 + b * 0.34 + (big - 0.5) * 0.5) * (1 - gap * 0.55);
  put(o, 0.68 * k, 0.555 * k, 0.40 * k, 0.88 + b * 0.1, a * 0.6 + b * 0.4 - gap * 0.2);
});

/** Kain tenun Sasak: pita dan belah ketupat. */
export const tenun = () => {
  const cols = [[0.42, 0.09, 0.075], [0.80, 0.68, 0.48], [0.10, 0.11, 0.20], [0.66, 0.34, 0.12]];
  return pbr(512, 512, (u, v, o) => {
    const q = 48, x = Math.floor(u * 512 / 4) / 128, y = Math.floor(v * 512 / 4) / 128;
    const band = y * 4, bi = Math.floor(band), bf = band - bi;
    let c = bi % 2 ? 2 : 0;
    const d = Math.abs(mod(x * 6, 1) - 0.5) + Math.abs(bf - 0.5);
    if (d < 0.46) c = 1; if (d < 0.36) c = bi % 2 ? 0 : 2; if (d < 0.22) c = 3; if (d < 0.1) c = 1;
    if (bf < 0.05 || bf > 0.95) c = 3; else if (bf < 0.09 || bf > 0.91) c = 1;
    const th = 0.85 + 0.15 * Math.abs(Math.sin(TAU * v * q * 2)) + (noise(u, v, 128, 60, 2) - 0.5) * 0.25;
    put(o, cols[c][0] * th, cols[c][1] * th, cols[c][2] * th, 0.95, th * 0.6);
  });
};

/** Anyaman rotan. */
export const rattan = () => pbr(512, 512, (u, v, o) => {
  const n = 16, x = u * n, y = v * n, over = (Math.floor(x) + Math.floor(y)) & 1;
  const fx = x % 1, fy = y % 1, p = over ? fy : fx, l = over ? fx : fy;
  const h = Math.sin(p * Math.PI) * (0.55 + 0.45 * Math.sin(l * Math.PI)), s = noise(u, v, 60, 60, 2);
  const k = 0.35 + h * 0.6 + (s - 0.5) * 0.18;
  put(o, 0.72 * k, 0.53 * k, 0.33 * k, 0.6 + s * 0.2, h);
});

export const grassGround = () => pbr(512, 512, (u, v, o) => {
  const a = noise(u, v, 120, 120, 2), b = fbm(u, v, 8, 8, 5, 4), k = 0.45 + a * 0.5 + (b - 0.5) * 0.6;
  put(o, 0.27 * k + b * 0.03, 0.37 * k, 0.12 * k, 0.92, a * 0.7 + b * 0.3);
});
export const sand = () => pbr(512, 512, (u, v, o) => {
  const a = noise(u, v, 250, 250, 2), b = fbm(u, v, 6, 9, 5, 4), k = 0.84 + (a - 0.5) * 0.16 + (b - 0.5) * 0.25;
  put(o, 0.83 * k, 0.74 * k, 0.59 * k, 0.93, b * 0.7 + a * 0.3);
});
/** Kulit batang kelapa: cincin bekas pelepah searah V. */
export const palmBark = () => pbr(256, 512, (u, v, o) => {
  const w = v * 9 + (fbm(u, v, 5, 9, 3, 4) - 0.5) * 0.55, r = mod(w, 1), g = noise(u, v, 60, 12, 5);
  const ring = smooth(0, 0.14, r) * (1 - 0.35 * r), k = 0.3 + ring * 0.38 + (g - 0.5) * 0.28;
  put(o, 0.80 * k, 0.72 * k, 0.61 * k, 0.9, ring * 0.7 + g * 0.3);
});
/** Daun: urat tengah di v = 0.5. */
export const leaf = () => pbr(256, 128, (u, v, o) => {
  const d = Math.abs(v - 0.5), rib = smooth(0.05, 0.01, d), side = 0.5 + 0.5 * Math.sin(TAU * (u * 14 - d * 7));
  const n = fbm(u, v, 5, 4, 4, 3), k = 0.6 + side * 0.13 + n * 0.45;
  put(o, 0.235 * k + rib * 0.16, 0.36 * k + rib * 0.14, 0.095 * k + rib * 0.05, 0.42 + n * 0.22, side * 0.3 + rib * 0.6);
});
export const metal = () => pbr(256, 256, (u, v, o) => {
  const n = fbm(u, v, 12, 60, 4, 3); put(o, 0.18 + n * 0.05, 0.15 + n * 0.04, 0.12 + n * 0.03, 0.34 + n * 0.22, n);
});
export const ceramic = () => pbr(256, 256, (u, v, o) => {
  const n = fbm(u, v, 6, 20, 4, 3), k = 0.8 + (n - 0.5) * 0.35; put(o, k * 0.86, k * 0.78, k * 0.68, 0.5 + n * 0.35, n);
});

/** Normal map gelombang yang menyambung: jumlahan gelombang berarah acak. */
export function waveNormal(size = 256, seed = 5, maxK = 13, steep = 1) {
  const r = rng(seed), W = [];
  for (let i = 0; i < 34; i++) {
    const a = r() * TAU, k = 1.5 + r() * r() * maxK, kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k);
    const m = Math.hypot(kx, ky); if (m > 0) W.push([kx, ky, r() * TAU, 1 / m ** 1.15]);
  }
  // Tabel kosinus per gelombang: size bilangan pangkat dua, jadi indeks cukup di-mask.
  const tab = W.map((q) => Float32Array.from({ length: size }, (_, n) => Math.cos(TAU * n / size + q[2]) * q[3]));
  const c = canvasOf(size, size), g = c.getContext('2d'), im = g.createImageData(size, size);
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k += 4) {
    let dx = 0, dy = 0;
    for (let n = 0; n < W.length; n++) { const w = W[n], s = tab[n][(w[0] * i + w[1] * j) & (size - 1)]; dx += s * w[0]; dy += s * w[1]; }
    const nx = -dx * 0.13 * steep, ny = dy * 0.13 * steep, l = 1 / Math.hypot(nx, ny, 1);
    im.data[k] = (nx * l * 0.5 + 0.5) * 255; im.data[k + 1] = (ny * l * 0.5 + 0.5) * 255; im.data[k + 2] = (l * 0.5 + 0.5) * 255; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return toTexture(c);
}
