---
name: sambasku-reader
description: Audit, refactor, or test the SambasKu static PDF reader, Rust/WASM navigation, search, and web build in kamus-sambas-pdf. Use for reader reliability and performance work, not unrelated PDF editing.
---

# Pembaca SambasKu

- Pertahankan hosting statis di site/. Tautan Baca kamus harus membuka PDF langsung jika JavaScript atau WASM gagal. Muat PDF.js, worker, dan PDF setelah pembaca dibuka.
- Terapkan DRY dan SOLID melalui batas tanggung jawab. Ambil metadata alfabet sekali dari halaman kedua saat build. Pakai hasil yang sama untuk jumlah entri HTML dan indeks Rust. Sampul berdiri sendiri, lalu pasangan genap dan ganjil. Pertahankan pencarian dan navigasi lokal tanpa halaman SEO per lema. Gunakan tanda hubung ASCII untuk rentang.
- Pisahkan operasi PDF, cache, pencarian, dan interaksi dari koordinasi UI. Gunakan dependensi kecil yang bisa diuji. Pertahankan Rust untuk aturan navigasi. Ukur biaya pemindahan data sebelum memindahkan logika tambahan ke WASM.
- Bagikan pekerjaan yang sedang dimuat. Buang promise gagal agar percobaan berikutnya bisa berhasil. Jangan tampilkan indeks parsial atau hasil render yang sudah kedaluwarsa. Batalkan render saat berpindah, mengubah ukuran, atau menutup dialog. Batasi cache berdasarkan byte piksel dan batalkan prefetch saat pengguna bernavigasi.
- Jalankan npm test dan npm run build:web bila terkait. Periksa diff hasil build, jangan menimpa PDF pengguna. Uji lebar desktop dan ponsel, sampul, halaman akhir, pencarian dengan apostrof dan aksen, navigasi cepat, pembatalan gesture, tema, zoom, dan kegagalan jaringan sekali lalu buka kembali.
- Bandingkan waktu klik hingga sampul serta pencarian pertama dan lanjutan pada kondisi sama. Bedakan hasil lokal dari produksi. Pisahkan perubahan kode dari keputusan publikasi dan penggantian aset rilis.
