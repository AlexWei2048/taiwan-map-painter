#!/usr/bin/env bash
set -euo pipefail
mkdir -p ref
while IFS=$'\t' read -r f u; do curl -fsSL "$u" -o "ref/$f"; done < reference-inputs.tsv
