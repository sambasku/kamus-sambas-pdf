<p align="center">
  <img src="sambasku-v2.svg" alt="SambasKu" width="160" />
</p>

# Kamus Bahasa Sambas - Kamus Dwibahasa Sambas Indonesia (PDF)

Kamus Bahasa Sambas bentuk PDF: kata, peribahasa, ungkapan, dan idiom Bahasa
Sambas (Kalimantan Barat) dengan padanan Bahasa Indonesia. Gratis, teksnya
bisa dicari (bukan hasil scan), dan diupdate otomatis setiap minggu dari
dataset terbuka [sambasku/database](https://github.com/sambasku/database).

- PDF versi terbaru (URL stabil): <https://kamus.sambasku.com/Kamus-Bahasa-Sambas.pdf>
- Landing page: <https://kamus.sambasku.com/>
- Arsip per versi dataset: [releases](https://github.com/sambasku/kamus-sambas-pdf/releases)
- Ribuan entri, ratusan kontributor komunitas, CC BY-SA 4.0

## Isi kamus

- Kata, peribahasa, dan idiom (status published; `ungkapan` sengaja dikecualikan), urut abjad per huruf
- Per entri: lemma, ucap baca IPA (jika ada), varian kata, label pemakaian
  (kasar, informal, halus, dll), kelas kata, padanan Indonesia, definisi,
  dan contoh kalimat (jika ada)
- Halaman kredit: nama unik dari kolom sqlite `contributor_name` (kata,
  makna, terjemahan, contoh, varian, pelafalan yang tampil di PDF), diurut
  abjad dan bernomor. Lemma menampilkan nomor itu sebagai superscript.
  Dataset tanpa kolom itu, atau daftar kosong setelah saring `Anonim` /
  `Pengimpor Data CSV`, fallback ke `Warga Sambas`. API
  `/users/contributors`, `/users/verifiers`, `/about/team` tidak dipakai.
  Nama tim dan verifikator menyusul setelah diekspor ke sqlite. Detail:
  [`IMPLEMENT-CONTRIB-NAME.md`](IMPLEMENT-CONTRIB-NAME.md)

## Cara kerja

- GitHub Action mingguan (Senin 00:00 WIB) + manual (`workflow_dispatch`)
- Ambil latest release dataset, verifikasi SHA256, build PDF via Typst
  (font Libertinus Serif), rilis di repo ini dengan tag = versi dataset
  (`v8`, `v9`, ...). Dataset belum berubah (tag sudah ada) = skip,
  tidak buat rilis duplikat
- Saat rilis baru: PDF terbaru juga dideploy ke GitHub Pages dengan custom domain
  `kamus.sambasku.com` (URL stabil, bisa diindex mesin pencari); metadata PDF
  (title, description, keywords) diisi target pencarian "kamus bahasa sambas"
- Prasyarat domain (sekali saja): DNS Cloudflare record CNAME `kamus` ->
  `sambasku.github.io` dengan status "DNS only" (jangan proxy/orange cloud,
  supaya sertifikat HTTPS GitHub bisa terbit), lalu aktifkan "Enforce HTTPS"
  di Settings > Pages setelah deploy pertama

## Struktur

| File | Fungsi |
|------|--------|
| `scripts/build-pdf.mjs` | Baca `database.sqlite` (`node:sqlite`), susun entri, tulis `out/data.json`, panggil Typst |
| `template.typ` | Layout PDF: sampul, isi 2 kolom, header per huruf, kontributor, kolofon, metadata SEO |
| `site/index.html` | Landing page GitHub Pages (SEO + link PDF stabil) |
| `assets/logo-horizontal.png` | Logo SambasKu versi horizontal untuk latar gelap |
| `.github/workflows/generate-release.yml` | Download dataset, build, rilis mingguan, deploy Pages |

## Kredit & lisensi

- Data kamus dilisensikan CC BY-SA 4.0 (repo `sambasku/database`);
  PDF = karya turunan, berbagi lisensi yang sama
- Logo: sumber `assets/logo/logo_horizontal_alpha_dark.png` (superroot),
  diresample 1024px lebar

## Build lokal

```bash
mkdir -p dataset
gh release download latest -R sambasku/database --dir dataset \
  --pattern database.sqlite.gz --pattern manifest.json --pattern SHA256SUMS
gunzip dataset/database.sqlite.gz

# typst di PATH, atau arahkan TYPST_BIN
npm run build
# kredit per nama dari sqlite contributor_name; lihat IMPLEMENT-CONTRIB-NAME.md
# (jangan pakai API /users/contributors)
```

Butuh Node >= 24 (`node:sqlite`) dan binary [Typst](https://github.com/typst/typst/releases).
Hasil: `out/Kamus-Bahasa-Sambas-v{N}.pdf`.

Kata kunci: kamus bahasa sambas, bahasa sambas, kamus sambas, kosakata
sambas, dialek sambas, kamus bahasa daerah kalimantan barat, kamus dwibahasa,
peribahasa sambas, unduh kamus pdf.

## Website kamus

Jalankan `python3 -m http.server 8080 --directory site` lalu buka http://localhost:8080.
Folder `site/` menyertakan hasil kompilasi agar bisa langsung dihosting secara statis.

Setelah mengubah `web/lib.rs` atau mengganti PDF, pasang Poppler dan Rust,
jalankan `rustup target add wasm32-unknown-unknown` sekali, lalu `npm run build:web`.
Skrip mengambil sampul dari halaman pertama dan indeks dari halaman kedua.
Rust/WASM menghitung jumlah entri dan menentukan halaman untuk setiap huruf.
PDF.js 5.4.624 di `site/pdfjs/` merender halaman dan membaca teks untuk pencarian
lokal. Pencarian mencakup isi kamus tanpa sampul, indeks, kredit, kepala dan kaki
halaman. Gunakan panah kiri/kanan atau usap layar untuk membalik halaman.
Tautan Buka PDF tetap tersedia untuk pembaca bawaan browser.

Sitemap hanya memuat halaman buku dan PDF. URL alfabet lama dialihkan
dengan HTTP 301 ke indeks sambasku.com melalui site/_redirects.
Navigasi huruf dan pencarian tetap tersedia di pembaca tanpa URL lema.

### Pengembangan pembaca

Skill proyek [sambasku-reader](.agents/skills/sambasku-reader/SKILL.md) memuat pedoman
refactoring dan pengukuran. `site/app.js` mengoordinasikan dialog, sedangkan
`site/reader/` memisahkan pemuatan PDF, rendering, cache, navigasi, gesture,
pencarian, dan penyimpanan offline. Rust menentukan halaman pertama dan
terakhir pada setiap bentangan. Cache LRU membatasi ukuran piksel canvas
yang disimpan hingga 24 atau 48 MiB, di luar memori internal browser dan PDF.js.

- Jalankan `npm test` untuk pengujian logika dan integrasi WASM.
- Dengan Chrome terpasang, jalankan `npm ci --prefix tests/browser` sekali
  lalu `npm run test:browser`. Tes menyalakan server lokal sementara.
- Setelah mengubah aset web saja, jalankan `node web/offline.mjs` dan sertakan
  `site/offline.json` bersama perubahan. Untuk perubahan Rust atau PDF,
  `npm run build:web` sudah menjalankan langkah ini.

### Membaca offline

Di HTTPS atau localhost, pembaca mencoba menyimpan edisi lengkap setelah PDF
selesai dimuat. Gunakan koneksi aktif untuk pembukaan pertama dan tunggu
penyimpanan selesai. Mode hemat data yang terdeteksi menonaktifkan penyimpanan.
Service worker mengutamakan jaringan dan membuka salinan lokal saat jaringan
gagal. Penyimpanan bergantung pada dukungan dan kuota browser.
