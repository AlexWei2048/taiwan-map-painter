import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

here = Path(__file__).resolve().parent
pres = json.loads(Path("assets/history-president-1996.json").read_text())
assembly = json.loads(Path("sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json").read_text())
d = next(d for d in assembly["districts"] if d["county"] == "澎湖縣")
scope = {"馬公市": "马公市", "湖西鄉": "湖西乡", "白沙鄉": "白沙乡", "西嶼鄉": "西屿乡",
         "望安鄉": "望安乡", "七美鄉": "七美乡", "澎湖縣": ""}
townprofiles = {p["town"]: p["registered_voters"] for p in pres["townProfiles"] if p["county"] == "澎湖县"}
assert set(townprofiles) == set(scope.values()) - {""}
presv = {(r["town"], int(r["number"])): r["votes"] for r in pres["rows"] if r["county"] == "澎湖县"}
assemblyv = {(t["town"], v["number"]): v["votes"] for t in d["towns"] for v in t["votes"]}
assemblyv.update({("澎湖縣", v["number"]): v["votes"] for v in d["candidates"]})
assembly_n = {t["town"]: t["registered_voters"] for t in d["towns"]}
assembly_n["澎湖縣"] = d["registered_voters"]
seen, counts, sums = set(), Counter(), defaultdict(int)
with (here / "comparison.csv").open("w", encoding="utf-8", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(("date", "office", "page", "area", "field", "print_value", "baseline_value", "difference_print_minus_main", "comparison", "print_visible_prefix"))
    for row in csv.DictReader((here / "printed-summaries.csv").open(encoding="utf-8")):
        office, area = row["office"], row["area"]
        assert (office, area) not in seen
        seen.add((office, area))
        sub = scope[area]
        census = int(row["printed_citizen_count"])
        if sub:
            sums[office] += census
        n = (townprofiles[sub] if sub else sum(townprofiles.values())) if office == "president" else assembly_n[area]
        state = "matches_registered_voters" if census == n else "printed_citizen_count_differs_from_registered_voters"
        counts[office, state] += 1
        w.writerow(("1996-03-23", office, row["page"], area, "公民數", census, n, census - n, state, ""))
        v = presv if office == "president" else assemblyv
        for i in range(1, 5):
            raw = row[f"ballot_{i}"]
            base = v[sub if office == "president" else area, i]
            assert not raw or int(raw) == base
            state = "printed_votes_match" if raw else "cropped_print_not_verified"
            counts[office, state] += 1
            w.writerow(("1996-03-23", office, row["page"], area, f"ballot_{i}_votes", raw, base,
                        int(raw) - base if raw else "", state, row["ballot_4_visible_prefix_if_incomplete"] if not raw else ""))
assert len(seen) == 14
assert dict(sums) == {"president": 63533, "national-assembly": 63159}
assert counts["president", "printed_votes_match"] == 28
assert counts["national-assembly", "printed_votes_match"] == 25
assert counts["national-assembly", "cropped_print_not_verified"] == 3
assert counts["national-assembly", "printed_citizen_count_differs_from_registered_voters"] == 7
assert {c["number"]: c["votes"] for c in d["candidates"] if c["elected"]} == {1: 15507, 2: 9703}
print(dict(counts))
