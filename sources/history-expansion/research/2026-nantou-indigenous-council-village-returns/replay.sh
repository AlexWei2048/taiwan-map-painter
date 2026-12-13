#!/bin/sh
set -eu
[ "$#" = 1 ]
base=https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/cccfacba664febb4a8c77babc0bed8b893de60bf/sources/history-expansion/research/2026-nantou-magistrate-village-returns
for f in scope-originals.tgz reference-match.json; do [ -s "$f" ] || curl -fsS "$base/$f" -o "$f"; done
sha256sum -c files.sha256
tar -xzf scope-originals.tgz
tar -xzf ballot-scope-originals.tgz
mkdir -p raw
for f in raw-pages-??.tgz; do tar -xzf "$f" -C raw; done
python verify.py "$1"
sha256sum -c files.sha256
