# MD TO PDF

**personal tool to use**

> made because https://www.markdowntopdf.com/ now need to be paid to be able to export to pdf, so i just made my own to use it myself

Editor Markdown offline dengan live preview, diagram Mermaid, tabel, kustomisasi tampilan, dan export PDF. Semua library dibundle di folder `vendor/`, jadi tidak perlu internet saat dipakai.

## Setup awal

Prasyarat: **Node.js** v18 atau lebih baru (`node --version`).

Kalau ingin mengubah versi dependency atau membangun ulang `vendor/` dari npm:

```powershell
npm install
npm run setup
```

## Menjalankan

Dari dalam folder project:

```powershell
npm start
```

Lalu buka `http://localhost:4173`. Port bisa diganti lewat environment variable `PORT`.

> `npm start` hanya memakai Node.js bawaan. Selama `vendor/` ada, `node_modules/` tidak diperlukan.

## Pemakaian

- Tulis atau tempel Markdown di panel kiri — preview di kanan langsung update.
- Geser garis pemisah antar panel untuk mengubah lebar editor.
- Scroll editor dan preview tersinkron dua arah; tombol **⇅ Sinkron** di header preview untuk mematikan/mengaktifkan.
- **Buka .md** memuat file Markdown dari komputer; nama file dipakai sebagai nama PDF. **Contoh** memuat dokumen demo.
- **Pengaturan**: font, ukuran, jarak baris, warna, mode gelap, ukuran/orientasi kertas, margin, kualitas gambar, dan tema Mermaid.
- **Export PDF** atau tekan `Ctrl+S` / `Ctrl+Shift+E`.
- Draft dan pengaturan tersimpan otomatis di browser.

### Diagram Mermaid

Gunakan blok kode berbahasa `mermaid`:

````markdown
```mermaid
flowchart LR
  A[Markdown] --> B[Mermaid] --> C[PDF]
```
````

Diagram dirender jadi SVG lalu ikut ter-export ke PDF. Tema diagram bisa diganti di panel Pengaturan.

### Tabel

Tabel pipe standar (`| a | b |`) didukung langsung, termasuk perataan `:` kiri/tengah/kanan.

### Mode gelap

Aktifkan **Mode gelap** di Pengaturan untuk pratinjau dan PDF berlatar gelap.

## Catatan export PDF

- Export memakai **html2pdf.js** (html2canvas + jsPDF). Teks di PDF dirender sebagai gambar, jadi pilih **Kualitas gambar 2x/3x** untuk hasil lebih tajam (file lebih besar).
- Untuk memaksa halaman baru, tambahkan `<div class="page-break"></div>` di Markdown (HTML diizinkan dan dibersihkan dengan DOMPurify).
- Font yang tersedia adalah font yang terpasang di sistem. Font dari internet tidak diunduh agar tetap offline.

## Panduan untuk agen

Agen/AI yang membuat dokumen Markdown untuk tool ini sebaiknya membaca [AGENTS.md](AGENTS.md): berisi aturan render, hal yang harus dihindari, checklist sebelum export, dan template siap pakai.

## Struktur

```
md-local-pdf/
├─ AGENTS.md      # panduan penulisan Markdown
├─ index.html     # UI
├─ styles.css     # styling
├─ app.mjs        # render, Mermaid, settings, export
├─ server.mjs     # static server
├─ scripts/       # copy-vendor.mjs
├─ vendor/        # library offline
└─ package.json
```
