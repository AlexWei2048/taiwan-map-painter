#!/usr/bin/env bash
set -euo pipefail
mkdir -p ref
while IFS=$'\t' read -r file url; do curl -fsSL "$url" -o "ref/$file"; done < reference-inputs.tsv
