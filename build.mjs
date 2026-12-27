// Menggabungkan sumber menjadi satu HTML. Three.js, Tailwind, dan font diambil dari CDN; kode tidak diperkecil supaya bisa dibaca.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', external: ['three', 'three/addons/*'], write: false, legalComments: 'none', loader: { '.jpg': 'dataurl' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('src/index.html', 'utf8').replace('/*BUNDLE*/', () => js);
for (const f of ['aurelia-lombok-3d.html', 'index.html']) writeFileSync(f, html); // isi keduanya sama; index.html untuk GitHub Pages
console.log(`aurelia-lombok-3d.html ${(html.length / 1024).toFixed(0)} KB`);
