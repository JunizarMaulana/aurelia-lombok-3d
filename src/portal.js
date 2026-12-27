// Portal hotel: kartu kamar dari config, gulir halus, dan status "di portal".
import { HOTEL, KAMAR } from './config.js';
import ocean from '../foto/ocean.jpg';
import villa from '../foto/villa.jpg';
import lumbung from '../foto/lumbung.jpg';
import senja from '../foto/senja.jpg';
import berugak from '../foto/berugak.jpg';
import teras from '../foto/teras.jpg';
import vila from '../foto/vila.jpg';

const FOTO = { ocean, villa, lumbung, senja, berugak, teras, vila };
const $ = (id) => document.getElementById(id);
export const rp = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

$('daftar-kamar').innerHTML = Object.entries(KAMAR).map(([id, k]) => `
  <article class="kamar">
    <img src="${FOTO[id]}" alt="Render 3D ${k.nama}" width="960" height="600">
    <div class="isi">
      <h3>${k.nama}</h3>
      <p>${k.teks}</p>
      <dl><div><dt>Luas</dt><dd>${k.luas} m²</dd></div><div><dt>Tamu</dt><dd>Maks. ${k.tamu} orang</dd></div><div><dt>Ranjang</dt><dd>${k.ranjang}</dd></div></dl>
      <ul>${k.fasilitas.map((f) => `<li>${f}</li>`).join('')}</ul>
      <p class="harga"><strong>${rp(k.tarif)}</strong> per malam</p>
      <div class="aksi"><button class="utama" onclick="openBookingModal('${id}')">Pesan Sekarang</button><button class="garis" onclick="jumpToRoom3D('${id}')">Lihat di 3D</button></div>
    </div>
  </article>`).join('');
document.querySelectorAll('img[data-foto]').forEach((i) => { i.src = FOTO[i.dataset.foto]; });
$('arah').href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(HOTEL.peta);

/** scrollToPortal() membuka portal; scrollToPortal('harga') ke bagian tertentu; 'hero' kembali ke 3D. */
window.scrollToPortal = (id = 'tentang') => {
  const t = $(id); if (!t) return;
  t.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
  if (id !== 'hero') t.focus({ preventScroll: true });
};
const sync = () => {
  const p = scrollY / innerHeight;
  document.body.classList.toggle('lewat-hero', p > 0.12);
  document.body.classList.toggle('di-portal', p > 0.75);
};
addEventListener('scroll', sync, { passive: true }); addEventListener('resize', sync); sync();
