# Implementasi nama kontributor di PDF kamus

PDF membaca kolom sqlite `contributor_name` (schema dataset tetap
`schema_version = 1`). Tidak ada user id, username, atau role.

## Sumber

Repo [sambasku/database](https://github.com/sambasku/database) mengekspor
`contributor_name TEXT` nullable di tabel korpus:

- `words`
- `meanings`
- `meaning_translations`
- `examples`
- `word_variants`
- `lexical_relations`
- `pronunciations`
- `word_images`
- `word_audios`

PDF memakai nama dari entri yang tampil: kata published (bukan
`ungkapan`) plus makna, terjemahan, contoh, varian, dan pelafalan.
Gambar dan audio tidak dicetak, jadi tidak masuk daftar.

Jangan pakai API `/users/contributors`, `/users/verifiers`,
`/about/team`. Jangan query `created_by` / tabel `users`.

Nama tim dan verifikator belum ada di sqlite. Setelah diekspor, mereka
masuk daftar Kontributor yang sama, urut abjad, tanpa label peran.

## Linking lemma

1. Nama unik, buang kosong / `Anonim` / `Pengimpor Data CSV`.
2. Urut `localeCompare(..., "id")` case-insensitive. Nomor = indeks 1-based.
3. Halaman Kontributor menampilkan `1. Nama`.
4. Lemma menampilkan superscript nomor, contoh `adat` + `12,45`.
5. Jika kolom absen atau daftar kosong setelah saring: `Warga Sambas`,
   tanpa superscript.

Rilis dataset v8 belum punya kolom ini. Builder tahan dua bentuk.

## File

- [`scripts/credits.mjs`](scripts/credits.mjs) - kumpul nama, nomor, fallback
- [`scripts/build-pdf.mjs`](scripts/build-pdf.mjs) - isi `contributors` + `contrib` per entri
- [`template.typ`](template.typ) - superscript + daftar (2 kolom jika > 12 nama)
- [`scripts/check-pdf.mjs`](scripts/check-pdf.mjs) - cocokkan nomor dan nama kredit
- [`scripts/credits.test.mjs`](scripts/credits.test.mjs)

## Cek

```bash
sqlite3 dataset/database.sqlite "PRAGMA table_info(words);"
npm test
node scripts/build-pdf.mjs --data-only
```

- [x] Dataset lama tetap bisa di-build (fallback `Warga Sambas`)
- [x] Tidak ada query `created_by` / tabel `users`
- [ ] Dataset rilis baru punya `contributor_name`
- [ ] PDF kredit menampilkan nama nyata setelah rilis itu
