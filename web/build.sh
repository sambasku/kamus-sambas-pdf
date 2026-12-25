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
node --input-type=module - "$tmp/index.txt" <<'JS'
import { readFileSync, writeFileSync } from "node:fs"
const index = readFileSync(process.argv[2], "utf8")
const counts = index.matchAll(/^\s*[A-Z]\s+.+?\s+(\d+)\s+\d+\s*$/gm)
const total = Array.from(counts).reduce((sum, row) => sum + Number(row[1]), 0)
if (!total) throw Error("Jumlah entri tidak ditemukan")
const home = readFileSync("site/index.html", "utf8")
writeFileSync("site/index.html", home.replace(/<b id="total">[^<]+/, '<b id="total">' + total.toLocaleString("id-ID")))
JS
