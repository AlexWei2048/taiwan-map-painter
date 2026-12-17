"""Rebuild evidence from the visual transcription; run in repo root."""
import csv
import json
from collections import Counter
from pathlib import Path

p = Path(__file__).resolve().parent
staging = Path("sources/history-expansion/national-assembly-1996-list-roster-staging.json")
groups = json.loads(staging.read_text(encoding="utf-8"))["groups"]
base = {(g["ballot"], g["party"], c["rank"]): c for g in groups for c in g["candidates"]}
seen = set()
sex = Counter()
with (p / "candidate-comparison.csv").open("w", encoding="utf-8", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(("election_date", "ballot", "nominating_party", "nomination_rank", "official_name_as_printed",
                "official_gender_as_printed", "pdf_page", "page_band_top_to_bottom",
                "baseline_name", "baseline_gender", "name_comparison", "gender_comparison"))
    for line in (p / "transcription.txt").read_text(encoding="utf-8").splitlines():
        party, start, band, fields = line.split("|")
        for rank, item in enumerate(fields.split(), int(start)):
            key = ("national", party, rank)
            name, gender = item[:-1], item[-1]
            assert key not in seen and gender in "男女"
            seen.add(key)
            old = base[key]
            name_cmp = "match" if name == old["name"] else "differs_from_baseline"
            gender_cmp = ("no_baseline_value" if old["gender"] is None else
                          "match" if gender == old["gender"] else "differs_from_baseline")
            sex[party, gender] += 1
            w.writerow(("1996-03-23", *key, name, gender, 1, band,
                        old["name"], old["gender"], name_cmp, gender_cmp))
            if name_cmp != "match" or gender_cmp != "no_baseline_value":
                print(key, old["name"], old["gender"], "=>", name, gender)
assert seen == {("national", p, r) for p, n in (("中國國民黨", 68), ("民主進步黨", 14)) for r in range(1, n + 1)}
print(len(seen), sex)
