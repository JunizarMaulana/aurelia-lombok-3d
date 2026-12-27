// Kubah langit golden hour: gradasi atmosfer, cahaya di sekitar matahari, dan awan.
import * as THREE from 'three';

import { SUN, U } from './cahaya.js';
export { SUN };

/** Warna atmosfer tanpa awan; dipakai juga oleh laut agar cakrawala menyatu. */
export const SKY_GLSL = /* glsl */`
uniform vec3 uSky[11];
vec3 skyBase(vec3 d, vec3 s) {
  float y = max(d.y, 0.0);
  float az = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(s.xz));
  vec3 zen = uSky[0];
  vec3 mid = mix(uSky[1], uSky[2], az);
  vec3 hor = mix(uSky[3], uSky[4], az * az);
  vec3 c = mix(mid, zen, smoothstep(0.10, 0.85, y));
  c = mix(hor, c, 1.0 - exp(-y * mix(7.5, 4.6, az)));
  float m = max(dot(d, s), 0.0);
  c += uSky[5] * (0.55 * pow(m, 7.0) + 1.1 * pow(m, 60.0));
  return c;
}`;

const frag = /* glsl */`
uniform vec3 uSun; uniform float uGround; varying vec3 vDir;
${SKY_GLSL}
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  vec3 c = skyBase(d, uSun);
  if (d.y > 0.0) {
    vec2 p = d.xz / (d.y + 0.16);
    vec2 w = vec2(fb(p * 0.9 + 2.0), fb(p * 0.9 + 9.0));
    float cirrus = smoothstep(0.52, 0.95, fb(p * vec2(0.75, 2.3) + w * 1.4 + 4.0)) * 0.4;
    float cum = smoothstep(0.55, 0.78, fb(p * 1.15 + w * 0.7 + 17.0));
    float cumL = smoothstep(0.55, 0.78, fb(p * 1.15 + w * 0.7 + 17.0 + normalize(uSun.xz) * 0.16));
    float m = max(dot(d, uSun), 0.0);
    vec3 lit = mix(uSky[6], uSky[7], pow(m, 3.0));
    vec3 shade = mix(uSky[8], uSky[9], pow(m, 2.0));
    vec3 cc = mix(lit, shade, clamp(cumL * 0.9, 0.0, 1.0));
    float fade = smoothstep(0.015, 0.20, d.y);
    c = mix(c, lit * 1.05, cirrus * fade);
    c = mix(c, cc, cum * 0.82 * fade);
  } else {
    c = mix(c, uSky[10], uGround * smoothstep(0.0, -0.12, d.y));
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Langit dihitung sekali ke cubemap, lalu tinggal dibaca; cakram matahari tetap digambar tajam. */
export function bakeSky(renderer, size = 1024) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
  const s = new THREE.Scene(), src = makeSky(50), tm = renderer.toneMapping;
  s.add(src);
  const cam = new THREE.CubeCamera(0.1, 100, rt);
  const bake = () => { renderer.toneMapping = THREE.NoToneMapping; cam.update(renderer, s); renderer.toneMapping = tm; };
  bake();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tSky: { value: rt.texture }, uSun: U.uSun, uDiscC: U.uDiscC, uDiscR: U.uDiscR, uStars: U.uStars },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform samplerCube tSky; uniform vec3 uSun, uDiscC; uniform float uDiscR, uStars; varying vec3 vDir;
      float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      void main(){ vec3 d = normalize(vDir); vec3 c = textureCube(tSky, d).rgb;
        float disc = smoothstep(uDiscR - 0.0001, uDiscR, dot(d, uSun));
        if (uStars > 0.0 && d.y > 0.0) {
          vec3 p = d * 170.0, i = floor(p); float h = h31(i);
          vec3 o = vec3(h31(i + 7.1), h31(i + 3.7), h31(i + 1.3)) * 0.6 + 0.2;
          float s = step(0.982, h) * smoothstep(0.17, 0.0, length(p - i - o)) * (0.25 + 1.5 * pow(h31(i + 9.9), 4.0));
          c += s * vec3(0.85, 0.92, 1.0) * uStars * (1.0 - disc) * smoothstep(0.02, 0.25, d.y) * smoothstep(0.075, 0.035, c.b);
        }
        c = mix(c, c + uDiscC, disc); gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(5200, 48, 32), mat);
  m.userData.bake = bake; m.name = 'langit'; m.frustumCulled = false; m.renderOrder = 10; m.userData.noAO = true; return m;
}

export function makeSky(radius = 5200) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: U.uSun, uSky: U.uSky, uGround: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: frag,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), mat);
  m.name = 'langit'; m.frustumCulled = false; m.userData.noAO = true;
  return m;
}
