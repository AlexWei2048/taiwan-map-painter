#!/usr/bin/env bash
set -euo pipefail
mkdir -p council-ref
curl -fsSL https://vote.cec.gov.tw/home/assets/all.zip -o all-home.zip
curl -fsSL https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/6ed5ae4e350cc8154a275ffd0fd78c9d148b1b0a/assets/history-2026.json -o history-2026.json
while IFS=$'\t' read -r dest url; do
  curl -fsSL "$url" -o "council-ref/$dest"
done < reference-inputs.tsv
