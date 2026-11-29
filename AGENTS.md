# Panduan Agen — Menulis Markdown untuk MD → PDF Lokal

Instruksi ini untuk agen/AI yang diminta membuat file `.md` yang akan dibuka dengan **MD → PDF Lokal** lalu di-export ke PDF. Ikuti aturan di bawah supaya dokumen tampil sesuai pratinjau dan tidak terpotong saat export.

## 1. Mesin yang dipakai

| Bagian | Perilaku |
| :--- | :--- |
| Parser | markdown-it 14: `html: true`, `linkify: true`, `typographer: true`, `breaks: false` |
| Sanitizer | DOMPurify 3 — HTML diizinkan tetapi dibersihkan (atribut `target` ikut di-whitelist) |
| Diagram | Mermaid 11 dengan `securityLevel: 'strict'` |
| Export | html2pdf.js (html2canvas + jsPDF) — teks di PDF dirender sebagai gambar |
| Styling | `styles.css`, kelas `.markdown-body` |

Konsekuensi penting: **tidak ada** syntax highlighting berwarna, tidak ada KaTeX/MathJax, tidak ada font dari internet, dan tidak ada plugin task-list.

## 2. Aturan menulis

### Struktur dokumen

- Mulai dengan **tepat satu** `# Judul`, lalu lanjutkan `##` dan `###` secara berurutan. `h1` dan `h2` sudah mendapat garis bawah otomatis, jadi jangan menambahkan `---` tepat setelahnya kalau tidak ingin garis ganda.
- Pisahkan paragraf dengan baris kosong. Karena `breaks: false`, satu newline **tidak** berubah menjadi `<br>`. Untuk baris baru paksa: dua spasi di akhir baris, paragraf baru, atau `<br>`.
- `typographer: true` mengubah `--` → `–`, `---` → `—`, `...` → `…`, `(c)` → `©`, dan tanda kutip menjadi “ ”. Jika teks harus persis, hindari pola tersebut atau gunakan entity HTML.
- URL telanjang otomatis menjadi tautan (`linkify: true`). Jika tidak ingin jadi tautan, bungkus dengan backtick.

### Tabel

- Gunakan tabel pipe standar dengan baris alignment: `| :--- | :---: | ---: |`.
- Maksimal sekitar 5 kolom dan sel yang pendek. Tabel memakai `overflow-x: auto`; bagian yang melebar akan **terpotong** di PDF (A4 portrait dengan margin 12 mm memberi area isi sekitar 700 px).
- Jangan memasukkan baris baru di dalam sel.

### Kode

- Pakai fenced code block dengan tag bahasa (misalnya `js`, `json`, atau `powershell`). Tag hanya menambah kelas `language-...`, **tanpa** pewarnaan sintaks.
- Jaga panjang baris ≤ ~80 karakter. Blok `pre` punya `overflow-x: auto` dan konten di luar lebar tidak ikut tertangkap saat export.
- Inline code cukup dengan satu backtick.

### Diagram Mermaid

- Tulis di blok kode berbahasa `mermaid` pada baris sendiri, sebaiknya di level atas dokumen.
- Karena `securityLevel: 'strict'`: jangan memakai `click`, `href`, `javascript:`, `<script>`, atau tag HTML di dalam label.
- Jaga label tetap pendek. Bungkus dengan tanda kutip jika mengandung `:` / `;` / tanda kurung, misalnya `A["Teks: aman"]`.
- Untuk baris baru di label, hindari HTML. Jika terpaksa, coba `<br/>` lalu periksa preview karena sanitizer dapat menghilangkannya.
- Tema diagram diatur lewat panel **Pengaturan** (default / forest / neutral / dark), bukan di dalam file Markdown.
- Jika muncul kotak merah bertuliskan “Gagal merender diagram”, perbaiki sintaks sampai hilang sebelum export.

### Gambar

- Paling aman: data URI, misalnya `![alt](data:image/png;base64,...)`.
- Alternatif: letakkan file di folder project lalu pakai path absolut server, misalnya `![alt](/gambar.png)`.
- **Jangan** memakai path relatif seperti `gambar.png`: tombol **Buka .md** hanya memuat teks file, bukan base path-nya, sehingga path relatif di-resolve terhadap `http://localhost:4173/`, bukan folder file `.md`.
- URL internet hanya usable jika komputer sedang online; tool ini tidak mengunduh atau menyimpan gambar.

### HTML dan page break

- HTML inline diizinkan tetapi disanitasi. Yang aman: `<div>`, `<span>`, `<br>`, `<input type="checkbox" disabled>`.
- Jangan pakai `<script>`, `<style>`, `<iframe>`, `<form>` interaktif, atau atribut event seperti `onclick`.
- Paksa halaman baru dengan elemen ini pada baris sendiri:

  ```html
  <div class="page-break"></div>
  ```

- Checkbox ala task-list: markdown-it tidak mengubah `- [ ]` menjadi checkbox. Gunakan HTML:

  ```markdown
  - <input type="checkbox" disabled> Selesai
  - <input type="checkbox" checked disabled> Selesai
  ```

### Yang tidak didukung

- Matematika LaTeX (`$...$`, `$$...$$`) — tidak ada KaTeX/MathJax, jadi tampil sebagai teks biasa.
- Syntax highlighting berwarna pada blok kode.
- Task-list Markdown standar (`- [x]`).
- Font, CSS, atau JavaScript dari internet.
- Emoji bergantung font sistem; aman dalam jumlah kecil (tool contoh memakai ✅), tetapi hindari jika harus identik di semua mesin.

## 3. Checklist sebelum export

- [ ] Preview tidak menampilkan “Gagal merender diagram”.
- [ ] Tidak ada scrollbar horizontal pada tabel atau blok kode.
- [ ] `<div class="page-break"></div>` hanya ada di tempat yang diinginkan.
- [ ] Pengaturan → **Kualitas gambar** = 2x atau 3x agar teks tajam (teks di PDF berupa gambar).
- [ ] Pengaturan → ukuran/orientasi kertas, margin, font, warna, dan mode gelap sudah sesuai.
- [ ] Nama file PDF sudah diisi (otomatis mengikuti nama file saat memakai **Buka .md**).
- [ ] Tekan **Export PDF** / `Ctrl+S` / `Ctrl+Shift+E`, lalu periksa hasilnya.

## 4. Template siap pakai

Jadikan kerangka awal dokumen baru. Perhatikan bahwa contoh ini sengaja memakai pagar empat backtick di luar supaya blok tiga backtick di dalamnya tetap terbaca sebagai kode.

````markdown
# Judul Dokumen

Paragraf pembuka yang menjelaskan isi dokumen secara singkat.

## Ringkasan

| Item | Status | Catatan |
| :--- | :---: | :--- |
| Markdown | ✅ | Didukung penuh |
| Tabel | ✅ | Gunakan baris alignment |
| Export PDF | ✅ | Kualitas gambar 2x/3x |

## Alur kerja

```mermaid
flowchart LR
    A[Tulis Markdown] --> B[Preview]
    B --> C{Periksa hasil}
    C -- Ya --> D[Export PDF]
    C -- Tidak --> A
```

## Contoh kode

```js
function halo(nama) {
  console.log(`Halo, ${nama}!`);
}
```

> Catatan: gunakan paragraf baru atau dua spasi di akhir baris untuk baris baru.

<div class="page-break"></div>

## Lampiran

- <input type="checkbox" checked disabled> Bagian utama selesai
- <input type="checkbox" disabled> Menunggu pemeriksaan
````

## 5. Prompt ringkas untuk agen

Salin instruksi ini saat meminta agen membuat dokumen:

> Buat file `.md` untuk di-export dengan **MD → PDF Lokal**. Ikuti `AGENTS.md` di folder project: satu `#` judul di awal, tabel pipe dengan baris alignment, blok kode ber-tag bahasa dengan baris ≤ 80 karakter, diagram hanya di blok kode berbahasa `mermaid` dengan `securityLevel: 'strict'`, gambar memakai data URI atau path absolut `/nama.png`, dan `<div class="page-break"></div>` untuk halaman baru. Jangan pakai LaTeX, syntax highlighting, task-list `- [ ]`, atau aset dari internet. Sertakan checklist sebelum export.
