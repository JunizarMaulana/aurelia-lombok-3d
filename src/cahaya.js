// Tiga suasana cahaya. Nilai langit adalah warna linear HDR; intensitas lain dikalikan terhadap nilai dasar material.
import { Vector3 } from 'three';
const v = (x, y, z) => new Vector3(x, y, z);

/** Urutan `langit`: zenit, tengah (jauh/dekat matahari), cakrawala (jauh/dekat), pendar matahari, awan terang (jauh/dekat), awan teduh (jauh/dekat), tanah. */
export const MODE = {
  siang: {
    nama: 'Siang Cerah', arah: v(0.56, 0.82, 0.36), matahari: 0xfff0dc, kuat: 6.6, kabut: 0xb9cad6, bayang: [-24, 24, 22, -22],
    langit: [v(0.09, 0.25, 0.62), v(0.17, 0.40, 0.82), v(0.24, 0.47, 0.84), v(0.40, 0.62, 0.90), v(0.60, 0.77, 0.95), v(0.55, 0.50, 0.40), v(1.15, 1.17, 1.20), v(1.55, 1.50, 1.42), v(0.66, 0.71, 0.80), v(0.82, 0.84, 0.88), v(0.30, 0.28, 0.20)],
    cakram: v(30, 28, 24), ukuran: 0.99992, bintang: 0, envLuar: 0.95, envDalam: 1.5, lampu: 0.3, pijar: 0.55, kolam: 0, sorot: 0, bloom: 0.1,
  },
  sunset: {
    nama: 'Sunset Lombok', arah: v(0.90, 0.10, -0.40), matahari: 0xff9a62, kuat: 0.6, kabut: 0x2a2d3c, bayang: [-26, 26, 22, -14],
    langit: [v(0.012, 0.030, 0.085), v(0.030, 0.062, 0.140), v(0.052, 0.082, 0.165), v(0.085, 0.088, 0.145), v(0.52, 0.205, 0.075), v(0.26, 0.095, 0.030), v(0.050, 0.055, 0.090), v(0.48, 0.19, 0.105), v(0.026, 0.036, 0.066), v(0.085, 0.062, 0.088), v(0.016, 0.015, 0.016)],
    cakram: v(0, 0, 0), ukuran: 0.99992, bintang: 0, envLuar: 2.8, envDalam: 0.7, lampu: 1.35, pijar: 1.1, kolam: 1.5, sorot: 1.1, bloom: 0.2,
  },
  malam: {
    nama: 'Malam Romantis', arah: v(0.88, 0.27, -0.36), matahari: 0x9db9f0, kuat: 0.8, kabut: 0x0b111d, bayang: [-24, 24, 18, -18],
    langit: [v(0.005, 0.010, 0.030), v(0.012, 0.022, 0.055), v(0.018, 0.030, 0.068), v(0.030, 0.045, 0.085), v(0.060, 0.078, 0.120), v(0.075, 0.095, 0.140), v(0.040, 0.050, 0.078), v(0.110, 0.130, 0.180), v(0.018, 0.024, 0.042), v(0.045, 0.055, 0.085), v(0.010, 0.010, 0.012)],
    cakram: v(2.6, 2.7, 2.9), ukuran: 0.99978, bintang: 1, envLuar: 4.2, envDalam: 0.34, lampu: 1.5, pijar: 1.15, kolam: 0.8, sorot: 1.1, bloom: 0.17,
  },
};
for (const m of Object.values(MODE)) m.arah.normalize();

/** Uniform bersama: isinya diganti di tempat, jadi langit, laut, dan kolam berubah serentak. */
export const SUN = MODE.sunset.arah.clone();
export const U = {
  uSky: { value: MODE.sunset.langit.map((c) => c.clone()) }, uSun: { value: SUN }, uDiscC: { value: MODE.sunset.cakram.clone() },
  uDiscR: { value: MODE.sunset.ukuran }, uStars: { value: 0 }, uPool: { value: MODE.sunset.kolam }, uSorot: { value: MODE.sunset.sorot },
};
export function setUniform(m) {
  SUN.copy(m.arah); m.langit.forEach((c, i) => U.uSky.value[i].copy(c)); U.uDiscC.value.copy(m.cakram);
  U.uDiscR.value = m.ukuran; U.uStars.value = m.bintang; U.uPool.value = m.kolam; U.uSorot.value = m.sorot;
}
