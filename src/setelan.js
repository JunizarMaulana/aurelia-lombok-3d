// Panel Settings: disimpan di browser ini saja. Nilai untuk semua pengunjung ada di config.js.
import { HOTEL } from './config.js';
const $ = (id) => document.getElementById(id), KUNCI = 'aurelia-setelan';
let simpan = {};
try { simpan = JSON.parse(localStorage.getItem(KUNCI)) || {}; } catch { /* penyimpanan diblokir: pakai bawaan */ }
export const setelan = {
  get gateway() { return simpan.gateway ?? HOTEL.gateway; },
  get nomor() { return simpan.nomor || HOTEL.whatsapp; },
  get diatur() { return simpan.gateway !== undefined; },
};
let opener = null;
const buka = (on) => { $('settings').classList.toggle('buka', on); $('settings').inert = !on; };
window.openSettings = () => {
  opener = document.activeElement; if ($('panel').classList.contains('buka')) window.closeBookingModal();
  $('set-gateway').value = setelan.gateway; $('set-nomor').value = setelan.nomor; $('set-status').textContent = ''; buka(true); $('set-gateway').focus({ preventScroll: true });
};
window.closeSettings = () => { if (!$('settings').classList.contains('buka')) return; buka(false); opener?.focus?.({ preventScroll: true }); };
window.saveSettings = (e) => {
  e.preventDefault(); if (!$('form-set').reportValidity()) return;
  const g = $('set-gateway').value.trim();
  simpan = { nomor: $('set-nomor').value.trim(), ...(g === HOTEL.gateway ? {} : { gateway: g }) };
  let ok = true; try { localStorage.setItem(KUNCI, JSON.stringify(simpan)); } catch { ok = false; }
  $('set-status').textContent = ok ? 'Tersimpan di browser ini.' : 'Berlaku sampai halaman ditutup, karena browser memblokir penyimpanan.';
  dispatchEvent(new Event('setelan'));
};
/** Hanya mengecek apakah server menjawab; tidak mengirim pesan. */
window.checkGateway = async () => {
  let u; try { u = new URL($('set-gateway').value); } catch { $('set-status').textContent = 'Alamat gateway belum benar.'; return; }
  $('set-status').textContent = 'Mengecek…';
  try { await fetch(u.origin, { mode: 'no-cors', signal: AbortSignal.timeout(4000) }); $('set-status').textContent = 'Server menjawab.'; }
  catch { $('set-status').textContent = 'Server tidak menjawab. Pesanan akan dibuka lewat wa.me.'; }
};
