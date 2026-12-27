# Aurelia Lombok 3D

Situs demo resort di Lombok: hotel 3D yang bisa dijelajahi, portal informasi hotel, dan form booking lewat WhatsApp.

## Membuka

Buka `index.html` (isinya sama dengan `aurelia-lombok-3d.html`). Perlu internet, karena Three.js, Tailwind CSS, dan font diambil dari CDN.

## Fitur

- Lima tampilan 3D: Eksterior, Kolam, Ocean View Suite, Private Pool Villa, Lumbung Heritage Room
- Mode cahaya Siang Cerah, Sunset Lombok, dan Malam Romantis
- Mode Kursor: menengok 90° ke kanan dan kiri tanpa klik
- Form booking dengan hitungan harga, dikirim ke WhatsApp Gateway atau `wa.me`

## Mengubah

```
npm install
npm run build
```

- `src/config.js`: nomor WhatsApp, alamat gateway, harga, dan data kamar
- `src/index.html`: teks, alamat, dan ulasan
- `src/hotel.js`: fasad hotel, balkon, kolam, dan teras
- `render/`: skrip Blender untuk membuat gambar hotel yang realistis (`bangun.py` menyusun adegan, `potret.py` merender)
- `src/world.js`: kamar, perabot, dan taman 3D
- `src/cahaya.js`: warna ketiga mode cahaya

Jangan mengubah `index.html` di folder utama secara langsung, karena akan ditimpa saat build.

## WhatsApp Gateway

Pesanan dikirim sebagai `POST` JSON `{ number, message, booking }` ke `http://localhost:3000/send-message`. Alamatnya bisa diganti di panel Pengaturan. Bila server tidak menjawab, `wa.me` terbuka dengan pesan yang sudah terisi. Server gateway tidak termasuk di repo ini.

## Data contoh

Harga, alamat, rating, jarak, dan ulasan masih contoh. Ganti dengan data asli sebelum situs dipakai untuk hotel sungguhan.

Render di `foto/depan-asli.jpg` memakai tekstur, tanaman, dan langit dari [Poly Haven](https://polyhaven.com) (CC0).
