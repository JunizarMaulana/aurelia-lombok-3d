import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeSky, bakeSky, SUN } from './sky.js';
import { MODE, setUniform } from './cahaya.js';
import { makeMaterials, uTime } from './materials.js';
import { buildWorld, BAYS } from './world.js';
import { setAnisotropy } from './textures.js';
import { stats } from './geo.js';
import { cursor, setupCursor } from './cursor.js';
import './portal.js';
import './setelan.js';
import './booking.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const FOV = 42;
// Titik kamera. Di kamar letaknya dekat tengah supaya menengok 90 derajat ke kedua sisi tetap punya jarak ke dinding.
// `via` = titik belok supaya kamera lewat pintu kaca, bukan menembus tembok.
const room = (x) => ({ pos: V(x + 0.5, 1.62, -0.75), look: V(x - 0.1, 1.02, -4.3), via: V(x - 0.4, 1.75, 3.2), box: [x - 1.95, x + 1.95, -5.4, -0.45] });
const VIEWS = {
  eksterior: { pos: V(-7.6, 3.5, 18.4), look: V(1.2, 1.55, 1.6) },
  kolam: { pos: V(-4.4, 1.95, 10.6), look: V(5.2, 0.25, 4.4) },
  ocean: room(BAYS.timur),
  // Private Pool Villa: dari ruang duduk memandang ke kolam, jadi airnya tetap dianimasikan.
  villa: { ...room(BAYS.tengah), pos: V(0.35, 1.62, -4.25), look: V(-0.1, 0.95, -0.9), live: true },
  lumbung: room(BAYS.barat),
};

let sun, pm, envScene, mode = 'sunset'; const envs = {};
let renderer, scene, camera, controls, composer, gtao, bloom, world, sky, current = 'eksterior', move = null, quality = 'auto', level = 2;

function fatal(msg) { $('muat').classList.add('gagal'); $('muat-teks').textContent = msg; }
const tick = () => new Promise((r) => setTimeout(r, 20));
const progress = async (t, p) => { $('muat-teks').textContent = t; $('muat-bar').style.transform = `scaleX(${p})`; await tick(); };

async function start() {
  try { renderer = new THREE.WebGLRenderer({ canvas: $('kanvas'), antialias: false, powerPreference: 'high-performance' }); }
  catch { return fatal('Browser ini tidak mendukung WebGL 2, jadi tampilan 3D tidak bisa dibuka. Formulir pemesanan tetap bisa dipakai.'); }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.transmissionResolutionScale = 0.6;
  setAnisotropy(renderer.capabilities.getMaxAnisotropy());

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xb9a7a0, 0.0008);
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.08, 6000);

  await progress('Menata langit senja', 0.15);
  pm = new THREE.PMREMGenerator(renderer); envScene = new THREE.Scene(); const envSky = makeSky(50);
  envSky.material.uniforms.uGround.value = 1; envScene.add(envSky);
  const envOut = envs.sunset = pm.fromScene(envScene, 0, 0.1, 100).texture, envIn = pm.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environment = envOut; scene.environmentIntensity = 0.52;

  sky = bakeSky(renderer); scene.add(sky);

  await progress('Menggambar serat kayu dan pori batu', 0.35);
  const M = makeMaterials(envOut, envIn);

  sun = new THREE.DirectionalLight(0xffb876, 11);
  sun.position.copy(SUN).multiplyScalar(60); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.2;
  Object.assign(sun.shadow.camera, { left: -21, right: 18, top: 15, bottom: -15, near: 5, far: 120 });
  scene.add(sun, sun.target);

  await progress('Membangun vila dan taman', 0.6);
  world = buildWorld(scene, M);
  // Gambar yang dekat dulu supaya piksel di belakangnya tidak dihitung percuma.
  const order = { daratan: 6, laut: 8, rinjani: 7, semak: 4, rumput: 5 };
  scene.traverse((o) => { if (o.isMesh && o !== sky) o.renderOrder = order[o.name] ?? (o.material.userData?.inside ? 2 : 0); });
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;

  controls = new OrbitControls(camera, $('kanvas'));
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.055, rotateSpeed: 0.55, zoomSpeed: 0.7, panSpeed: 0.6 });
  $('kanvas').style.touchAction = 'pan-y'; // geser vertikal di layar sentuh menggulir halaman
  setupCursor(controls, () => { move = null; });

  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  if (renderer.getContext().getExtension('EXT_color_buffer_float')) { rt.texture.format = THREE.RGBFormat; rt.texture.internalFormat = 'R11F_G11F_B10F'; } // HDR 32 bit, separuh beban memori
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.16, 0.7, 1.0); composer.addPass(bloom);
  const bs = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bs(w / 2, h / 2);
  composer.addPass(new OutputPass());
  lightTransmission();

  place('eksterior'); setLevel(level);
  let lw = innerWidth, lh = innerHeight;
  addEventListener('resize', () => {
    if (innerWidth === lw && Math.abs(innerHeight - lh) < 130 && matchMedia('(pointer: coarse)').matches) return; // bilah alamat ponsel
    lw = innerWidth; lh = innerHeight; still = false; rest = 0; apply(behind ? BEHIND : LEVELS[level]);
  });
  await progress('Menyalakan cahaya', 0.9);
  await renderer.compileAsync(scene, camera).catch(() => {});
  progress('Siap', 0.96); composer.render();
  $('muat').classList.add('selesai'); setTimeout(() => $('muat').remove(), 900);
  if (stats.repaired) console.warn(`Validasi geometri: ${stats.repaired} nilai diperbaiki`);
  Object.assign(window.aurelia, { siap: true, muatMs: Math.round(performance.now() - t0), scene, camera, controls, renderer, composer, stats });
  if (mode !== 'sunset') terapkanCahaya(mode);
  renderer.setAnimationLoop(loop);
}

/** AO hanya dibuat saat pertama kali dipakai karena kompilasi shadernya lama. */
function makeAO() {
  gtao = new GTAOPass(scene, camera, 4, 4);
  gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.3, thickness: 0.8, scale: 1.15, samples: 12, screenSpaceRadius: false });
  gtao.blendIntensity = 0.85;
  const base = gtao.overrideVisibility.bind(gtao); // air, kaca, dan daun tidak ikut dihitung AO
  gtao.overrideVisibility = () => { base(); scene.traverse((o) => { if (o.userData.noAO) o.visible = false; }); };
  composer.insertPass(gtao, 1);
}

/** Buffer pembiasan air cukup berisi cekungan kolam dan tepinya; benda lain dilewati. */
function lightTransmission() {
  const keep = ['ubin', 'paving', 'batu', 'daratan', 'air'];
  for (const m of scene.children) {
    if (!m.isMesh || keep.includes(m.name || m.material.name)) continue;
    const g = m.geometry; let saved = null;
    m.onBeforeRender = () => { const t = renderer.getRenderTarget(); if (t && t !== composer.renderTarget1 && t !== composer.renderTarget2 && !(gtao && (t === gtao.normalRenderTarget))) { saved = g.drawRange.count; g.drawRange.count = 0; } };
    m.onAfterRender = () => { if (saved !== null) { g.drawRange.count = saved; saved = null; } };
  }
}

// ---------- kamera ----------
const base = { pos: new THREE.Vector3() }; // posisi kamera terakhir, titik awal saat berpindah tampilan
function limits(id) {
  const inside = !!VIEWS[id].box;
  Object.assign(controls, inside
    ? { minDistance: 0.6, maxDistance: 4.6, minPolarAngle: 1.05, maxPolarAngle: 1.75, enablePan: false }
    : { minDistance: 3, maxDistance: 34, minPolarAngle: 0.5, maxPolarAngle: 1.535, enablePan: true });
}
const portrait = () => camera.aspect < 0.9;
// Layar tegak: mundur sepanjang garis pandang agar komposisi tetap utuh.
const framed = (id) => { const v = VIEWS[id]; return portrait() && !v.box ? v.look.clone().lerp(v.pos, id === 'kolam' ? 1.25 : 1.4).setY(v.pos.y * 1.15) : v.pos.clone(); };
function place(id) { camera.position.copy(framed(id)); controls.target.copy(VIEWS[id].look); limits(id); controls.update(); base.pos.copy(camera.position); }

function go(id) {
  if (!VIEWS[id]) return;
  const from = VIEWS[current], to = VIEWS[id];
  const prev = current; current = id;
  document.querySelectorAll('nav [data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === id)));
  document.body.dataset.view = id; dispatchEvent(new CustomEvent('tampilan', { detail: id }));
  document.querySelector(`nav [data-view="${id}"]`).scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' });
  const grass = scene?.getObjectByName('rumput'); if (grass) grass.visible = !VIEWS[id].box;
  if (!controls) return;
  if (calm) return place(id);
  const end = framed(id), path = [base.pos.clone()];
  if (from.via && prev !== id) path.push(from.via.clone());
  if (to.via && prev !== id) path.push(to.via.clone());
  path.push(end);
  const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');
  if (path[0].distanceTo(end) < 0.05) return place(id);
  controls.minDistance = 0; controls.maxDistance = Infinity; controls.minPolarAngle = 0; controls.maxPolarAngle = Math.PI;
  move = { id, curve, t: 0, dur: Math.min(3.4, 1.5 + curve.getLength() * 0.07), look0: controls.target.clone(), look1: to.look };
}

function clampRoom() {
  const b = VIEWS[current].box, p = camera.position;
  if (b) { p.x = THREE.MathUtils.clamp(p.x, b[0], b[1]); p.z = THREE.MathUtils.clamp(p.z, b[2], b[3]); p.y = THREE.MathUtils.clamp(p.y, 0.45, 2.7); camera.lookAt(controls.target); }
  else {
    const t = controls.target; t.set(THREE.MathUtils.clamp(t.x, -14, 14), THREE.MathUtils.clamp(t.y, 0, 5), THREE.MathUtils.clamp(t.z, -8, 14));
    if (p.y < 0.4) p.y = 0.4;
  }
}

// Mode Kursor: kamera menengok di tempat seperti kepala. Posisi tidak berubah, hanya yaw dan pitch.
const YAW = THREE.MathUtils.degToRad(90), PITCH = THREE.MathUtils.degToRad(15), UP = new THREE.Vector3(0, 1, 0);
function followCursor(dt) {
  const [x, y] = cursor.step(dt); if (!x && !y) return;
  camera.rotateOnWorldAxis(UP, -x * YAW); // kursor kanan = menengok kanan
  camera.rotateX(y * PITCH);              // kursor atas = menengok atas
}

// ---------- suasana cahaya ----------
const lampu = [], dasar = new Map(); // nilai asli lampu dan material, dicatat sekali
function terapkanCahaya(id) {
  const m = MODE[id], lama = Object.values(envs); mode = id; setUniform(m);
  sky.userData.bake();
  const env = envs[id] ||= pm.fromScene(envScene, 0, 0.1, 100).texture;
  if (!lampu.length) world.lights.forEach((l) => lampu.push([l, l.intensity]));
  for (const [l, i] of lampu) l.intensity = i * m.lampu;
  scene.traverse((o) => {
    const a = o.material; if (!a || a.isShaderMaterial) return;
    if (!dasar.has(a)) dasar.set(a, { env: a.envMapIntensity, pijar: a.emissiveIntensity, luar: lama.includes(a.envMap) });
    const d = dasar.get(a); if (d.luar) a.envMap = env;
    a.envMapIntensity = d.env * (d.luar ? m.envLuar : m.envDalam); a.emissiveIntensity = d.pijar * m.pijar;
  });
  scene.environment = env; scene.environmentIntensity = 0.52 * m.envLuar; scene.fog.color.set(m.kabut);
  sun.color.set(m.matahari); sun.intensity = m.kuat; sun.position.copy(SUN).multiplyScalar(60);
  const [left, right, top, bottom] = m.bayang; Object.assign(sun.shadow.camera, { left, right, top, bottom }); sun.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true; bloom.strength = m.bloom;
  still = false; rest = 0; if (!behind) apply(LEVELS[level]); warm = 0; acc = frames = 0;
}

// ---------- loop & kualitas ----------
let ceil = 0, last = 0, acc = 0, frames = 0, warm = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
  if (!calm) uTime.value += dt;
  if (move) {
    move.t = Math.min(1, move.t + dt / move.dur);
    const k = move.t < 0.5 ? 4 * move.t ** 3 : 1 - (-2 * move.t + 2) ** 3 / 2;
    move.curve.getPointAt(k, camera.position); controls.target.lerpVectors(move.look0, move.look1, k);
    camera.lookAt(controls.target);
    if (move.t >= 1) { const id = move.id; move = null; limits(id); controls.update(); }
  } else { controls.update(); clampRoom(); }
  base.pos.copy(camera.position);
  followCursor(dt); camera.updateMatrixWorld();
  sky.position.copy(camera.position);
  if (portalMode()) composer.render(dt);
  else if (!stillShot(dt)) { composer.render(dt); adapt(dt); }
}

// Saat portal menutupi layar, 3D tetap hidup sebagai latar buram beresolusi rendah.
let behind = false;
function portalMode() {
  const on = document.body.classList.contains('di-portal');
  if (on !== behind) { behind = on; still = false; rest = 0; apply(on ? BEHIND : LEVELS[level]); warm = 0; acc = frames = 0; }
  return on;
}

// Di dalam kamar tidak ada yang bergerak: begitu kamera diam, render satu bingkai kualitas penuh lalu istirahat.
const seen = new THREE.Matrix4(); let rest = 0, still = false;
function stillShot(dt) {
  const moved = camera.matrixWorld.elements.some((v, i) => Math.abs(v - seen.elements[i]) > 2e-4);
  if (moved) seen.copy(camera.matrixWorld);
  if (moved || move || !VIEWS[current].box || VIEWS[current].live || quality === 'ringan') { rest = 0; if (still) { still = false; apply(LEVELS[level]); warm = 0; acc = frames = 0; } return false; }
  if (still) return true;
  rest += dt; if (rest < 0.35) return false;
  still = true; apply(LEVELS[0]); composer.render(0); return true;
}
const BEHIND = { dpr: 0.45, ao: false, tr: 0.4, aa: 2 };
const LEVELS = [{ dpr: 1.5, ao: true, tr: 0.6, aa: 4 }, { dpr: 1.25, ao: false, tr: 0.5, aa: 4 }, { dpr: 1, ao: false, tr: 0.5, aa: 4 }, { dpr: 0.85, ao: false, tr: 0.36, aa: 2 }, { dpr: 0.7, ao: false, tr: 0.32, aa: 2 }];
function setLevel(n) { level = n; still = false; rest = 0; apply(LEVELS[n]); warm = 0; acc = frames = 0; }
let active = LEVELS[2];
function apply(L) {
  active = L; if (L.ao && !gtao) makeAO(); if (gtao) gtao.enabled = L.ao;
  for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== L.aa) { t.samples = L.aa; t.dispose(); }
  renderer.transmissionResolutionScale = L.tr; resize();
}
function adapt(dt) {
  if (quality !== 'auto' || document.hidden || ++warm < 25) return;
  acc += dt; if (++frames < 45) return;
  const ms = acc / frames * 1000; acc = frames = 0; window.aurelia.ms = ms;
  // Mulai dari tengah: turun bila berat, naik bila GPU masih longgar. Sekali turun tidak naik lagi.
  if (ms > (level === 3 ? 40 : 28) && level < 4) { ceil = level + 1; setLevel(level + 1); } else if (ms < 17.5 && level > ceil && !move) setLevel(level - 1);
}
function resize() {
  const w = innerWidth, h = innerHeight; if (!w || !h) return;
  const was = camera.aspect < 0.9; camera.aspect = w / h; camera.updateProjectionMatrix();
  const d = Math.min(Math.max(devicePixelRatio || 1, 1), active.dpr);
  renderer.setPixelRatio(d); renderer.setSize(w, h, false); composer.setPixelRatio(d); composer.setSize(w, h);
  if (was !== portrait() && !move) place(current);
}

// ---------- handler untuk HTML ----------
let tunda = 0;
window.setLighting = (id) => {
  if (!MODE[id]) return;
  document.querySelectorAll('[data-cahaya]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cahaya === id)));
  if (!window.aurelia.siap) return void (mode = id); // diterapkan begitu 3D siap
  clearTimeout(tunda); $('tirai').classList.add('tutup'); // redup sebentar supaya pergantian terasa seperti potongan film
  tunda = setTimeout(() => { if (id !== mode) terapkanCahaya(id); requestAnimationFrame(() => requestAnimationFrame(() => $('tirai').classList.remove('tutup'))); }, calm ? 0 : 280);
};
const t0 = performance.now();
window.aurelia = { siap: false, cursor, base, info: () => ({ view: current, mode, level, still, dpr: renderer.getPixelRatio(), moving: !!move, ms: window.aurelia.ms, ...stats }) };
window.pilihTampilan = window.switchRoom = (id) => go(id);
window.jumpToRoom3D = (id) => { window.scrollToPortal('hero'); go(id); };
window.gantiKualitas = (v) => { quality = v; ceil = 0; if (composer) setLevel({ auto: 2, tinggi: 0, sedang: 1, ringan: 3 }[v] ?? 2); };

start().catch((e) => { console.error(e); fatal('Tampilan 3D gagal dimuat. Coba muat ulang halaman ini.'); });
