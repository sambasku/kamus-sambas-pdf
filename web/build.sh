#!/bin/sh
set -eu
pdf=site/Kamus-Bahasa-Sambas.pdf
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
pdftotext -layout -f 2 -l 2 "$pdf" "$tmp/index.txt"
node web/index.mjs "$tmp/index.txt" "$tmp/index.rs"
INDEX_RS="$tmp/index.rs" rustc --edition 2021 --target wasm32-unknown-unknown \
  --crate-type cdylib -C opt-level=z -C strip=symbols web/lib.rs -o site/kamus.wasm
pdftoppm -singlefile -scale-to 850 -jpeg "$pdf" site/cover
node web/offline.mjs
