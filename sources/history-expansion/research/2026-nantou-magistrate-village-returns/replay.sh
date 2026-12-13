#!/bin/sh
set -eu
# In this research directory; give main's history-2026.json and map-villages-current-1.json.
[ "$#" = 2 ]
mkdir -p raw
tar -xzf scope-originals.tgz
for f in raw-pages-??.tgz; do tar -xzf "$f" -C raw; done
sha256sum -c files.sha256
python verify.py "$1" "$2"
sha256sum -c files.sha256
