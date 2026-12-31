# SPJKU DMN v3 · Tampilan (GitHub Pages)

Realisasi anggaran, kelengkapan berkas pertanggungjawaban, dan pengajuan keuangan Biro SDM dan Organisasi.
Repositori ini hanya berisi tampilan. Data dan rahasia ada di server Google Apps Script.

## Isi folder

```
index.html          halaman utama
css/style.css       gaya terang, gelap, dan cetak
js/config.js        ALAMAT SERVER, satu-satunya berkas yang perlu diisi
js/00_core.js …     modul aplikasi, dimuat sesuai nomor
vendor/             pustaka dan huruf, disimpan di sini agar tidak bergantung situs lain
ikon/ manifest.json untuk dipasang di HP
sw.js               menyimpan berkas tampilan supaya cepat dan bisa dibuka saat internet putus
```

## Mengisi alamat server

Buka `js/config.js`, isi `GAS_URL` dengan alamat Aplikasi web Apps Script yang berakhiran `/exec`.

## Memperbarui situs

1. Ganti berkas yang berubah. **Jangan menimpa `js/config.js`.**
2. Naikkan `VERSI` di `sw.js`, misalnya dari `spjku3-3.2.0-4` menjadi `spjku3-3.2.0-5`. Pengguna akan mendapat ajakan muat ulang.
3. Kirim ke GitHub:

```bash
git add .
git commit -m "Perubahan yang dibuat"
git push
```

Situs berubah dalam 1 sampai 2 menit.

## Jangan dimasukkan ke sini

Berkas server (`*.gs`, `appsscript.json`), token Fonnte, kunci API AI, dan data anggaran. Repositori ini terbuka untuk umum.
