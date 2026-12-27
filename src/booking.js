// Formulir pemesanan: kirim JSON ke WhatsApp Gateway, dan bila server tidak menjawab buka wa.me.
import { KAMAR } from './config.js';
import { rp } from './portal.js';
import { setelan } from './setelan.js';

const $ = (id) => document.getElementById(id);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plus = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
const tgl = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); };
const malam = () => { const a = $('masuk').value, b = $('keluar').value; return a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 864e5) : 0; };
/** 0812… menjadi 62812…; format yang diminta wa.me dan umumnya gateway. */
export const nomor62 = (s) => s.replace(/\D/g, '').replace(/^0/, '62');

$('kamar').innerHTML = Object.entries(KAMAR).map(([id, k]) => `<option value="${id}">${k.nama}</option>`).join('');

let opener = null;
window.openBookingModal = (id) => {
  opener = document.activeElement; window.closeSettings();
  const v = id || document.body.dataset.view; if (KAMAR[v]) $('kamar').value = v;
  window.ubahLagi(false); window.ubahPesanan();
  $('panel').classList.add('buka'); $('panel').inert = false; $('nama').focus({ preventScroll: true });
};
window.closeBookingModal = () => { $('panel').classList.remove('buka'); $('panel').inert = true; opener?.focus?.({ preventScroll: true }); };

window.ubahPesanan = () => {
  const k = KAMAR[$('kamar').value], t = $('tamu');
  if ($('masuk').value) { $('keluar').min = plus($('masuk').value, 1); if (malam() < 1) $('keluar').value = plus($('masuk').value, 1); }
  t.max = k.tamu; if (+t.value > k.tamu) t.value = k.tamu; $('maks').textContent = `Maksimal ${k.tamu} tamu`;
  const n = malam();
  $('hitung').textContent = n > 0 ? `${rp(k.tarif)} × ${n} malam` : `${rp(k.tarif)} per malam`;
  $('total').textContent = rp(k.tarif * Math.max(1, n));
};
// Formulir dan kamar 3D saling mengikuti.
window.pilihKamarBooking = () => { window.ubahPesanan(); if (!document.body.classList.contains('di-portal')) window.pilihTampilan($('kamar').value); };
addEventListener('tampilan', (e) => { if (KAMAR[e.detail] && $('hasil').hidden) { $('kamar').value = e.detail; window.ubahPesanan(); } });

const waLink = (teks) => `https://wa.me/${nomor62(setelan.nomor)}?text=${encodeURIComponent(teks)}`;

/** true hanya bila gateway benar-benar menyatakan berhasil. */
async function lewatGateway(data) {
  const lokal = /^(localhost|127\.0\.0\.1|\[::1\]|)$/;
  // Situs yang sudah online tidak mencoba localhost milik pengunjung, kecuali alamatnya memang diatur di perangkat ini.
  if (!setelan.gateway || (!setelan.diatur && lokal.test(new URL(setelan.gateway).hostname) && !lokal.test(location.hostname))) return false;
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 4000);
  try {
    const r = await fetch(setelan.gateway, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: stop.signal });
    if (!r.ok) return false;
    const j = await r.json().catch(() => ({}));
    return j.success !== false && j.status !== false && j.status !== 'error' && !j.error;
  } catch { return false; } finally { clearTimeout(t); }
}

let sibuk = false;
window.kirimBooking = async (e) => {
  e.preventDefault();
  if (sibuk || !$('form').reportValidity()) return;
  const k = KAMAR[$('kamar').value], n = malam(), catatan = $('catatan').value.trim();
  const isi = ['Halo Aurelia Lombok, saya ingin memesan kamar.', '', `Kamar: ${k.nama}`, `Masuk: ${tgl($('masuk').value)}`, `Keluar: ${tgl($('keluar').value)} (${n} malam)`, `Tamu: ${$('tamu').value} orang`, `Nama: ${$('nama').value.trim()}`, `WhatsApp: ${$('wa').value.trim()}`, ...(catatan ? [`Catatan: ${catatan}`] : []), `Perkiraan total: ${rp(k.tarif * n)}`].join('\n');
  sibuk = true; $('kirim').disabled = true; $('kirim').textContent = 'Mengirim…';
  const ok = await lewatGateway({
    number: nomor62(setelan.nomor), message: isi,
    booking: { nama: $('nama').value.trim(), whatsapp: nomor62($('wa').value), kamar: k.nama, checkIn: $('masuk').value, checkOut: $('keluar').value, malam: n, tamu: +$('tamu').value, catatan, total: k.tarif * n },
  });
  sibuk = false; $('kirim').disabled = false; $('kirim').textContent = 'Kirim pesanan';
  $('ringkas').textContent = isi; $('buka-wa').href = waLink(isi); $('buka-wa').hidden = ok;
  $('status').textContent = ok ? 'Pesanan terkirim. Kami akan membalas lewat WhatsApp.' : 'Pesan Anda sudah siap. Tekan kirim di WhatsApp untuk meneruskannya.';
  $('tanpa-nomor').hidden = ok || !!setelan.nomor;
  $('form').hidden = true; $('hasil').hidden = false; $('hasil').focus();
  if (!ok) { const w = window.open($('buka-wa').href, '_blank'); if (w) w.opener = null; } // bila popup diblokir, tombolnya tetap ada
};
window.ubahLagi = (fokus = true) => { $('hasil').hidden = true; $('form').hidden = false; if (fokus) $('nama').focus(); };

const linkCepat = () => { $('wa-cepat').href = waLink('Halo Aurelia Lombok, saya ingin bertanya tentang ketersediaan kamar.'); };
addEventListener('setelan', linkCepat); linkCepat();
const now = iso(new Date());
$('masuk').min = now; $('masuk').value = plus(now, 7); $('keluar').value = plus(now, 9); window.ubahPesanan();
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if ($('panel').classList.contains('buka')) window.closeBookingModal(); window.closeSettings(); });
