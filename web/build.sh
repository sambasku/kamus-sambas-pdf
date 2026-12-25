#!/bin/sh
set -eu
pdf=site/Kamus-Bahasa-Sambas.pdf
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
pdftotext -layout -f 2 -l 2 "$pdf" "$tmp/index.txt"
awk 'BEGIN {print "&["}
  $1 ~ /^[A-Z]$/ && $(NF-1) ~ /^[0-9]+$/ && $NF ~ /^[0-9]+$/ {
    printf "(b\047%s\047,%d,%d),\n",$1,$(NF-1),$NF
    seen++
  }
  END {print "]"; if (!seen) exit 1}' "$tmp/index.txt" > "$tmp/index.rs"
INDEX_RS="$tmp/index.rs" rustc --edition 2021 --target wasm32-unknown-unknown \
  --crate-type cdylib -C opt-level=z -C strip=symbols web/lib.rs -o site/kamus.wasm
pdftoppm -singlefile -scale-to 850 -jpeg "$pdf" site/cover
if [ -n "${KAMUS_DATA:-}" ]; then
  node web/seo.mjs "$KAMUS_DATA" "$tmp/index.txt"
fi
