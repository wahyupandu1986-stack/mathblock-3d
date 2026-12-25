# MATHBLOCK — Petualangan Angka 3D

Game matematika HTML 3D bergaya balok, dengan 8 pulau terapung, tekstur tanah dan batu buatan sendiri, semak tertiup angin, air terjun, kolam reflektif, awan lembut, burung dan kupu-kupu terbang, pemandu, serta lentera di jembatan. Dilengkapi 3 tingkat kesulitan, karakter yang bisa diganti warna, ambience angin dan alam, kristal bonus, checkpoint, dan rekor lokal.

## Jalankan

```sh
npm install
npm start
```

Buka **http://127.0.0.1:4173**. Setelah dependensi terpasang, permainan dan semua tekstur/model berjalan tanpa internet; font daring memiliki font cadangan.

## Kontrol

- **W A S D / panah**: bergerak.
- **Spasi**: lompat.
- **Shift**: berlari.
- **Seret layar**: putar kamera.
- **Esc**: jeda / lanjut.
- **Checkpoint**: kembali ke pulau terakhir yang selesai.
- Pada layar kecil, gunakan tombol arah dan lompat di layar.

Hitung soal di pojok kiri atas, lalu berjalan masuk ke gerbang dengan jawaban yang benar. Jawaban salah atau jatuh mengurangi satu nyawa. Ambil kristal untuk bonus, selesaikan delapan pulau, kemudian raih piala di pulau terakhir.

## Pemeriksaan

```sh
npm run check
node smoke-test.mjs
```

Pemeriksaan browser memerlukan `puppeteer-core` dan Google Chrome di komputer, serta server yang sedang berjalan. Tangkapan layar disimpan di folder `screenshots/`.
