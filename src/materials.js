// Material PBR. envOut = langit asli, envIn = RoomEnvironment untuk ruang dalam.
import * as THREE from 'three';
import * as X from './textures.js';
import { SKY_GLSL } from './sky.js';
import { U } from './cahaya.js';

export const uTime = { value: 0 };

// Lampu titik: loop biasa (kompilasi lebih cepat) dan lampu di luar jangkauan dilewati.
{
  const src = THREE.ShaderChunk.lights_fragment_begin, a = src.indexOf('#if ( NUM_POINT_LIGHTS > 0 )'), b = src.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )');
  if (a < 0 || b < 0) throw new Error('Struktur shader three.js berubah');
  THREE.ShaderChunk.lights_fragment_begin = src.slice(0, a) + `#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		vec3 lv = pointLights[ i ].position - geometryPosition;
		if ( dot( lv, lv ) < pointLights[ i ].distance * pointLights[ i ].distance ) {
			getPointLightInfo( pointLights[ i ], geometryPosition, directLight );
			RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		}
	}
#endif
` + src.slice(b);
  // Permukaan yang membelakangi matahari tidak perlu membaca shadow map.
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replaceAll('( directLight.visible && receiveShadow ) ? getShadow(', '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow(');
}

const TRANSLUCENT = /* glsl */`
#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  float tl = max(dot(-normal, directionalLights[0].direction), 0.0);
  reflectedLight.directDiffuse += tl * directionalLights[0].color * diffuseColor.rgb * vec3(0.62, 0.66, 0.22) * 0.42;
#endif`;

export function makeMaterials(envOut, envIn) {
  const M = {};
  const std = (name, tex, metres, o = {}) => {
    const { inside, sheen, cast = true, ...rest } = o;
    const C = sheen ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const m = new C({ ...tex, roughness: 1, metalness: 0, vertexColors: true, envMap: inside ? envIn : envOut, envMapIntensity: inside ? 0.3 : 0.52, bumpScale: 1, ...rest });
    if (sheen) { m.sheen = 0.55; m.sheenRoughness = 0.6; m.sheenColor = new THREE.Color(0xfff1df); }
    m.name = name; m.userData = { metres, noCast: !cast, inside };
    return (M[name] = m);
  };
  const both = { side: THREE.DoubleSide };
  const teak = X.wood(), dark = X.wood([0.40, 0.27, 0.175], [0.21, 0.135, 0.085]), pale = X.wood([0.74, 0.55, 0.36], [0.52, 0.345, 0.2]);
  const plaster = X.plaster(), stone = X.stackedStone(), lime = X.slab(), linen = X.linen(), thatch = X.thatch();
  const metal = X.metal(), ceramic = X.ceramic(), rattan = X.rattan(), leaf = X.leaf(), ten = X.tenun();

  // luar
  std('teak', teak, 1.5, { bumpScale: 1.6 });
  std('tiang', dark, 1.6, { bumpScale: 1.6 });
  std('plester', plaster, 2.2, { bumpScale: 1.2 });
  std('batu', stone, 1.6, { bumpScale: 5 });
  // batu fasad: diterangi lampu sorot dari bawah tiap lantai (dihitung di shader, tanpa lampu tambahan)
  const sorot = (m) => { m.onBeforeCompile = (s) => {
    s.uniforms.uSorot = U.uSorot;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN; uniform float uSorot;').replace('#include <opaque_fragment>', `
      if (uSorot > 0.0) {
        float lt = vW.y < 3.4 ? 0.0 : (vW.y < 6.9 ? 3.45 : 6.95), dy = max(vW.y - lt, 0.0), q = abs(vN.z) > 0.5 ? vW.x : vW.z;
        float dx = abs(mod(q + 1.25, 2.5) - 1.25), sb = 0.24 + dy * 0.26;
        float naik = exp(-dx * dx / (sb * sb)) * exp(-dy * 0.52) * smoothstep(0.0, 0.25, dy) * 1.5;
        float turun = exp(-max(lt + 3.3 - vW.y, 0.0) * 1.1) * 0.20;
        float arah = vN.z > 0.5 ? 1.0 : (abs(vN.x) > 0.5 ? 0.6 : (vN.y < -0.5 ? 0.9 : 0.14));
        outgoingLight += diffuseColor.rgb * vec3(1.0, 0.56, 0.23) * (naik + turun + 0.05) * arah * uSorot * step(-6.0, vW.z);
      }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'sorot'; return m; };
  sorot(std('fasad', X.ashlar(), 3.2, { bumpScale: 2.2 }));
  sorot(std('trim', X.slab([0.80, 0.735, 0.62], 0.74), 1.6, { bumpScale: 0.9 }));
  std('besi', metal, 0.5, { metalness: 0.5, color: 0x2a2622, envMapIntensity: 0.6 });
  std('kusen', metal, 0.5, { metalness: 0.5, color: 0x3a2c20, envMapIntensity: 0.6 });
  const hangat = std('hangat', plaster, 2.4, { inside: true, emissive: 0xff9440, emissiveIntensity: 0.6, cast: false }); hangat.emissiveMap = plaster.map;
  std('paving', lime, 1.3, { bumpScale: 1.4 });
  std('andesit', X.slab([0.30, 0.295, 0.285], 0.78), 1.1, { bumpScale: 1.8 });
  std('alang', thatch, 1, { ...both, bumpScale: 5 });
  std('kanvas', linen, 0.55, { ...both, sheen: true, bumpScale: 0.5 });
  std('perunggu', metal, 0.6, { metalness: 0.75, envMapIntensity: 0.7 });
  std('keramik', ceramic, 0.8, { ...both });
  std('rotan', rattan, 0.32, { ...both, bumpScale: 2 });
  std('kerikil', X.slab([0.47, 0.44, 0.39], 0.85), 0.8, { bumpScale: 2.5, ...both });
  std('batang', X.palmBark(), 1, { ...both, bumpScale: 5 });
  std('tanah', X.slab([0.17, 0.125, 0.09], 0.92), 0.5, {});

  // dalam
  std('teakDalam', pale, 1.6, { inside: true, bumpScale: 0.9 });
  std('gelapDalam', dark, 1.6, { inside: true, bumpScale: 0.9 });
  std('lantai', X.wood([0.60, 0.45, 0.31], [0.44, 0.31, 0.20]), 2.0, { inside: true, bumpScale: 0.6 });
  std('plesterDalam', plaster, 2.4, { inside: true, bumpScale: 1.1 });
  std('batuDalam', stone, 1.7, { inside: true, bumpScale: 3.5 });
  std('linen', linen, 0.5, { inside: true, sheen: true, ...both, bumpScale: 0.5 });
  std('tenun', ten, 0.8, { inside: true, sheen: true, ...both, bumpScale: 1 });
  std('karpet', linen, 1.5, { inside: true, bumpScale: 3 });
  std('rotanDalam', rattan, 0.3, { inside: true, ...both, bumpScale: 2 });
  std('keramikDalam', ceramic, 0.7, { inside: true, ...both });
  std('logamDalam', metal, 0.5, { inside: true, metalness: 0.8, envMapIntensity: 0.8 });
  M.gorden = std('gorden', linen, 0.6, { inside: true, sheen: true, ...both, bumpScale: 0.5, emissive: 0xffe2bf, emissiveIntensity: 0.05 });

  // kolam: ubin dengan kaustik bergerak
  const tile = std('ubin', X.poolTile(), 1.32, { bumpScale: 1.5, cast: false });
  tile.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime; s.uniforms.uPool = U.uPool;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform float uTime, uPool;
      float caus(vec2 p) { p = mod(p, 6.28318) - 250.0; float t = uTime * 0.55, c = 1.0; vec2 i = p;
        for (int n = 0; n < 4; n++) { float k = t * (1.0 - 0.28 / float(n + 1)); i = p + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x));
          c += 1.0 / length(vec2(p.x / (sin(i.x + k) / 0.005), p.y / (cos(i.y + k) / 0.005))); }
        c = 1.17 - pow(c / 4.0, 1.4); return pow(abs(c), 8.0); }`)
      .replace('#include <opaque_fragment>', `float cz = clamp(caus(vW.xz * 3.1 + vW.y * 1.4), 0.0, 1.6) * smoothstep(-0.03, -0.35, vW.y);
        outgoingLight *= 0.8 + cz * 1.1;
        outgoingLight += uPool * diffuseColor.rgb * vec3(0.10, 0.52, 0.58) * (0.35 + cz * 0.9) * smoothstep(0.0, -0.3, vW.y); // lampu bawah air
        #include <opaque_fragment>`);
  };

  // air kolam: transmisi fisik, ior 1.33
  const wn = X.waveNormal(256, 5, 13, 0.55);
  const water = new THREE.MeshPhysicalMaterial({
    name: 'air', color: 0xf2ffff, roughness: 0.05, metalness: 0, transmission: 1, ior: 1.33, thickness: 0.55,
    attenuationColor: new THREE.Color(0x58c9c4), attenuationDistance: 1.5, normalMap: wn, normalScale: new THREE.Vector2(0.27, 0.27), envMap: envOut, envMapIntensity: 1.0,
  });
  water.onBeforeCompile = (s) => { s.uniforms.uTime = uTime; s.fragmentShader = scrollNormals(s.fragmentShader, 1.0, 0.018); };
  water.userData = { noCast: true }; M.air = water;

  // laut lepas
  const sea = new THREE.MeshStandardMaterial({ name: 'laut', color: 0x0c4a5a, roughness: 0.13, metalness: 0, normalMap: X.waveNormal(512, 11, 22, 1.0), normalScale: new THREE.Vector2(0.42, 0.42), envMap: envOut, envMapIntensity: 1.0, fog: false });
  sea.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime; s.uniforms.uSun = U.uSun; s.uniforms.uSky = U.uSky;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = scrollNormals(s.fragmentShader, 1.0, 0.012)
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform vec3 uSun;\n${SKY_GLSL}\n${HEIGHT_GLSL}
        float n2(vec2 p) { return sin(p.x) * sin(p.y); }`)
      .replace('#include <color_fragment>', `
        float depthS = -6.0 - landH(vW.xz);
        float wob = 0.35 * n2(vW.xz * 0.31) + 0.2 * n2(vW.zx * 0.83 + 2.0);
        diffuseColor.rgb = mix(vec3(0.16, 0.42, 0.40), diffuseColor.rgb, smoothstep(0.0, 1.6, depthS + wob * 0.4));
        float lap = fract((depthS + wob) * 0.9 + uTime * 0.07);
        float foam = smoothstep(0.80, 0.97, lap) * smoothstep(1.7, 0.1, depthS) + smoothstep(0.16, 0.0, depthS + wob * 0.12);
        foam *= 0.6 + 0.4 * n2(vW.xz * 5.3 + sin(vW.zx * 2.1));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.86, 0.82), clamp(foam, 0.0, 0.85));`)
      .replace('#include <opaque_fragment>', `
        vec3 vd = vW - cameraPosition; float dist = length(vd); vd.y = 0.004 * dist;
        float fz = 1.0 - exp(-dist * dist * 2.6e-7);
        outgoingLight = mix(outgoingLight, skyBase(normalize(vd), uSun), fz);
        #include <opaque_fragment>`);
  };
  sea.userData = { noCast: true }; M.laut = sea;

  // kaca: hanya menambahkan pantulan di atas pemandangan di baliknya, seperti kaca bening sungguhan
  const glass = new THREE.MeshPhysicalMaterial({ name: 'kaca', color: 0x050706, roughness: 0.02, metalness: 0, reflectivity: 0.9, clearcoat: 1.0, clearcoatRoughness: 0.02, envMap: envOut, envMapIntensity: 0.5,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  glass.userData = { noCast: true, noReceive: true, noAO: true, metres: 1 }; glass.vertexColors = false; M.kaca = glass;
  const clear = glass.clone(); clear.name = 'gelas'; clear.envMap = envIn; clear.userData = { ...glass.userData }; M.gelas = clear;

  // lampu 2700K
  const lamp = new THREE.MeshStandardMaterial({ name: 'lampu', color: 0xffe6c4, emissive: 0xffb066, emissiveIntensity: 3.2, roughness: 0.9, side: THREE.DoubleSide });
  lamp.userData = { noCast: true }; M.lampu = lamp;
  M.lampuJauh = new THREE.MeshBasicMaterial({ name: 'lampuJauh', color: 0xffb060, fog: false }); M.lampuJauh.userData = { noCast: true };
  const shade = std('kap', linen, 0.4, { inside: true, ...both, emissive: 0xffb469, emissiveIntensity: 1.15, cast: false });
  shade.emissiveMap = linen.map;

  // vegetasi
  const leafMat = (name, color, sway, dome) => {
    const m = new THREE.MeshStandardMaterial({ ...leaf, name, color, roughness: 1, bumpScale: 0.6, vertexColors: true, side: THREE.DoubleSide, envMap: envOut, envMapIntensity: 0.7 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = uTime;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5 + instanceMatrix[0].x * 2.0;
          float am = ${sway.toFixed(4)} * dot(position.xz, position.xz);
          transformed.y += sin(uTime * 1.3 + ph) * am; transformed.z += sin(uTime * 0.9 + ph * 1.7) * am * 1.3;
        #endif`);
      s.uniforms.uSorot = U.uSorot;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSorot;').replace('#include <project_vertex>', `#include <project_vertex>
        vec3 wp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vec3 ip = instanceMatrix[3].xyz;
        vSorot = exp(-max(wp.y, 0.0) * 0.85) * smoothstep(24.0, 12.0, length(ip.xz - vec2(-1.0, 5.0))) * smoothstep(-0.2, 0.7, sin(ip.x * 1.9 + ip.z * 1.3));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSorot; varying float vSorot;')
        .replace('#include <lights_fragment_end>', TRANSLUCENT).replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(1.0, 0.62, 0.24) * vSorot * uSorot * ' + (name === 'rumput' ? '0.25' : '1.6') + ';\n#include <opaque_fragment>');
      if (dome) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
    };
    m.customProgramCacheKey = () => name;
    m.userData = { noAO: true }; return (M[name] = m);
  };
  leafMat('pelepah', 0xf2f0c0, 0.011, false);
  leafMat('daunLebar', 0xd8f0c8, 0.02, false);
  leafMat('semak', 0xe0ecc0, 0.012, true);
  leafMat('rumput', 0xe9f2b4, 0.5, true);

  // tanah: rumput -> pasir mengikuti ketinggian
  const gr = X.grassGround(), sd = X.sand();
  const land = std('daratan', gr, 1, { bumpScale: 2, cast: false });
  land.onBeforeCompile = (s) => {
    s.uniforms.tSand = { value: sd.map };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D tSand;').replace('#include <map_fragment>', `
      vec3 gA = texture2D(map, vMapUv).rgb, gB = texture2D(map, vMapUv * 0.137 + 0.3).rgb;
      vec3 sa = texture2D(tSand, vMapUv * 0.6).rgb * mix(vec3(0.62, 0.58, 0.52), vec3(1.0), smoothstep(-5.9, -5.2, vW.y));
      float k = smoothstep(-3.1, -4.3, vW.y + (gB.g - 0.2) * 5.0);
      diffuseColor.rgb *= mix(gA * (0.55 + gB * 2.6), sa, k);`);
  };
  return M;
}

/** Ketinggian daratan; rumus yang sama dipakai di CPU (world.js) dan di shader laut. */
export const HEIGHT_GLSL = /* glsl */`
float landH(vec2 p) {
  float w = 2.2 * sin(p.y * 0.055) + 1.1 * sin(p.y * 0.13 + 1.0);
  float e = 1.6 * smoothstep(9.3, 11.0, p.x) + 6.4 * smoothstep(11.0, 34.0 + w, p.x);
  e += 8.0 * smoothstep(38.0, 66.0, abs(p.y + 6.0)) + 8.0 * smoothstep(52.0, 84.0, -p.x);
  return -min(e, 9.0);
}`;

function scrollNormals(src, scale, speed) {
  return src.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <normal_fragment_maps>', `
    vec2 wu = vNormalMapUv * ${scale.toFixed(2)}; float wt = uTime * ${speed.toFixed(4)};
    vec2 na = texture2D(normalMap, wu + vec2(wt, wt * 0.6)).xy * 2.0 - 1.0;
    vec2 nb = texture2D(normalMap, wu * 0.61 + vec2(-wt * 0.8, wt * 0.5) + 0.37).xy * 2.0 - 1.0;
    vec2 nc = texture2D(normalMap, wu * 0.13 + vec2(wt * 0.2, -wt * 0.15)).xy * 2.0 - 1.0;
    normal = normalize(tbn * normalize(vec3((na + nb + nc * 0.7) * normalScale, 1.0)));`);
}
