#!/usr/bin/env bash
set -euo pipefail
b=https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter
curl -fsSL https://vote.cec.gov.tw/home/assets/all.zip -o all-home.zip
curl -fsSL "$b/6ed5ae4e350cc8154a275ffd0fd78c9d148b1b0a/assets/history-2026.json" -o history-2026.json
for spec in 64000:kaohsiung:51ffee99ec64ae2abc3a190599244f2d5b7c4c81 66000:taichung:56e1cf9359392aa193887f9d0a3585b37dd555ca 67000:tainan:096c02d4249dfed0f24970592e467ae69fef0b3b; do
  IFS=: read -r code city rev <<<"$spec"
  for f in station-statistics.json.gz village-returns.json.gz; do
    curl -fsSL "$b/$rev/sources/history-expansion/research/2026-$city-mayor-village-returns/$f" -o "$code-$f"
  done
done
for i in 01 02 03 04; do
  f="precinct-votes-$i.json.gz"
  curl -fsSL "$b/ffce6ed4dad6246bc797979c786651cf61b7651d/sources/history-expansion/research/2026-kaohsiung-mayor-precinct-candidate-returns-seven-districts/$f" -o "$f"
done
