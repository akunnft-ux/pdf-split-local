# PDF Split & Cut — Lokal & Privat

Aplikasi web **client-side murni** untuk memotong/mengekstrak halaman PDF.
Semua pemrosesan berjalan di browser kamu via **Web Worker** — file PDF tidak
pernah di-upload ke mana pun, bahkan tidak ke server. Cocok untuk dokumen rahasia.

## Fitur
- ✂️ **Ekstrak halaman tertentu** — pilih via teks (`1,3,5, 8-10, 15-`) atau centang per halaman.
- 📚 **Split per range** — bagi jadi banyak file (`1-10 Bab1`, `11-25 Bab2`, …) atau "bagi rata N bagian".
- ⚡ **Powerful** — mampu memproses ribuan halaman tanpa membekukan UI (diproses di Web Worker + virtual list).
- 🔒 **Offline total** — `pdf-lib` di-vendor lokal, tidak ada koneksi internet saat dipakai.

## Cara menjalankan (lokal)
Buka lewat server statis lokal (direkomendasikan agar Web Worker aktif optimal):

```bash
cd pdf-split-local
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

Atau cukup **double-click `index.html`** (beberapa browser memblokir Web Worker
dari `file://`; kalau tombol Proses error, gunakan perintah server di atas).

## Struktur
```
pdf-split-local/
├── index.html
├── css/styles.css
├── js/app.js        # UI, virtual list, parser range
├── js/worker.js     # pemrosesan PDF (pdf-lib) di background thread
└── vendor/pdf-lib.min.js
```
