#!/bin/sh
set -eu
# Run from this research directory; arguments are main's assets/history-2026.json and assets/map-villages-current-2.json.
[ "$#" = 2 ]
base=https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/aa3f424764bd212121e396469a25fccc49179d86/sources/history-expansion/research/2026-chiayi-city-mayor-village-returns
for f in 0110020.json 0110020_deptLiNeighbor.json 10020_deptLi.json voter.json reference-match.json; do
 [ -s "$f" ] || curl -fsS "$base/$f" -o "$f"
done
sha256sum -c reproduced-data.sha256
mkdir -p raw
for f in ballot-pages-01.tgz ballot-pages-02.tgz; do
 tar -xzf "$f" -C raw
done
python verify.py "$1" "$2"
sha256sum -c reproduced-data.sha256
