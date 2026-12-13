#!/bin/sh
set -eu
[ "$#" = 2 ]
base=https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/cccfacba664febb4a8c77babc0bed8b893de60bf/sources/history-expansion/research/2026-nantou-magistrate-village-returns
for f in scope-originals.tgz reference-match.json; do
 [ -s "$f" ] || curl -fsS "$base/$f" -o "$f"
done
[ -s compare-mayor.json.gz ] || curl -fsS "$base/station-returns.json.gz" -o compare-mayor.json.gz
sha256sum -c files.sha256
tar -xzf scope-originals.tgz
mkdir -p raw
for f in raw-pages-??.tgz; do tar -xzf "$f" -C raw; done
python verify.py "$1" "$2"
sha256sum -c files.sha256
