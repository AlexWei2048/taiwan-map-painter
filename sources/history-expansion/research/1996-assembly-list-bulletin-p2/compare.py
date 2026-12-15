"""Rebuild the original-bulletin comparison. Run from repository root."""
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

p = Path(__file__).resolve().parent
source = Path("sources/history-expansion/national-assembly-1996-list-roster-staging.json")
groups = json.loads(source.read_text(encoding="utf-8"))["groups"]
baseline = {(g["ballot"], g["party"], c["rank"]): c for g in groups for c in g["candidates"]}
expected = {
    ("overseas", "中國國民黨"): set(range(1, 20)),
    ("overseas", "民主進步黨"): set(range(1, 10)),
    ("overseas", "新黨"): set(range(1, 7)),
    ("national", "民主進步黨"): set(range(15, 37)),
    ("national", "新黨"): set(range(1, 19)),
    ("national", "綠色本土清新黨"): set(range(1, 4)),
}
seen = defaultdict(set)
counts = Counter()
with (p / "candidate-comparison.csv").open("w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(("election_date", "ballot", "nominating_party", "nomination_rank", "official_name_as_printed",
                "official_gender_as_printed", "pdf_page", "page_band_top_to_bottom",
                "baseline_name", "baseline_gender", "name_comparison", "gender_comparison"))
    for line in (p / "transcription.txt").read_text(encoding="utf-8").splitlines():
        ballot, party, start, band, fields = line.split("|")
        for rank, label in enumerate(fields.split(), int(start)):
            name, gender = label[:-1], label[-1]
            group = ballot, party
            assert rank not in seen[group] and gender in "男女"
            seen[group].add(rank)
            base = baseline[ballot, party, rank]
            name_cmp = "match" if name == base["name"] else "differs_from_baseline"
            gender_cmp = ("match" if gender == base["gender"] else
                          "no_baseline_value" if base["gender"] is None else "differs_from_baseline")
            counts[name_cmp, gender_cmp] += 1
            if (name_cmp, gender_cmp) != ("match", "match"):
                print(ballot, party, rank, base["name"], base["gender"], "=>", name, gender)
            w.writerow(("1996-03-23", ballot, party, rank, name, gender, 2, band,
                        base["name"], base["gender"], name_cmp, gender_cmp))
assert dict(seen) == expected
assert sum(counts.values()) == 77
print(counts)
