// ISI DI SINI sebelum situs dipublikasikan. Semua nilai di bawah masih contoh.
export const HOTEL = {
  whatsapp: '', // mis. '6281234567890'. Bila kosong, WhatsApp meminta pengunjung memilih kontak.
  gateway: 'http://localhost:3000/send-message', // WhatsApp Gateway (server.js); bisa diganti per browser di panel Settings
  peta: 'Senggigi, Lombok Barat, Nusa Tenggara Barat',
};
/** `view` = tampilan 3D yang dibuka tombol "Lihat di 3D". */
export const KAMAR = {
  ocean: { nama: 'Ocean View Suite', tarif: 2850000, tamu: 2, luas: 42, ranjang: '1 ranjang king', fasilitas: ['Teras menghadap laut', 'Panel jati dan tenun Sasak', 'Sudut baca'], teks: 'Suite di sisi timur, paling dekat dengan laut. Pintu kacanya terbuka ke teras batu dan kolam.' },
  villa: { nama: 'Private Pool Villa', tarif: 6400000, tamu: 6, luas: 165, ranjang: '3 ranjang, 2 kamar tidur', fasilitas: ['Kolam infinity 14 meter', 'Ruang duduk berdinding batu', 'Pintu kaca ke tepi kolam'], teks: 'Unit lantai dasar untuk rombongan, dengan ruang duduk berdinding batu yang terbuka ke tepi kolam.' },
  lumbung: { nama: 'Lumbung Heritage Room', tarif: 2100000, tamu: 2, luas: 38, ranjang: '2 ranjang tunggal', fasilitas: ['Dekat berugak di taman', 'Tenun Sasak di tiap ranjang', 'Teras taman'], teks: 'Kamar dengan sentuhan rumah Sasak, di sisi taman kelapa.' },
};
