"""Equate a full regional roster by district and ballot number, not by county labels."""
import csv
import json
from collections import Counter
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
root = Path(sys.argv[1]) if len(sys.argv) > 1 else here.parents[3]
sources = json.loads((here / "sources.json").read_text())["sources"]
sources = {x["key"]: x for x in sources}
a = json.loads((root / "assets/history-provincial-council-1994.json").read_text())
prefix = "provincial-council:1994:regional:"
wanted = {prefix + x["districtCode"] for x in sources.values()}
active = {c["candidacy_id"]: c for c in a["candidacies"] if c["contest_id"] in wanted}
assert len(active) == 45
seen, counts, anomalies = set(), Counter(), []
with (here / "roster.csv").open(newline="") as f:
    for r in csv.DictReader(f):
        code = r["district_code"]
        source = sources[r["source_key"]]
        assert code == source["districtCode"]
        key = f'{prefix}{code}:{r["number"]}'
        assert key not in seen
        seen.add(key)
        c = active[key]
        counts[r["source_key"]] += 1
        for observed, actual in [("name_printed","candidate_name"),("gender_printed","gender"),("recommended_party_printed","party_name")]:
            if observed == "recommended_party_printed" and not r[observed]:
                counts["blank_party"] += 1
                if c[actual] not in ("无党籍","無黨籍","無",""):
                    anomalies.append((key,observed,r[observed],c[actual]))
            elif c[actual] != r[observed]:
                anomalies.append((key,observed,r[observed],c[actual]))

assert len(seen) == 45 and seen == set(active)
assert all(counts[k] == s["candidateCount"] for k, s in sources.items())
assert counts["blank_party"] == 16
assert not anomalies, anomalies
print(f'{len(seen)} candidates / {len(sources)} regional contests: exact names, genders, and {len(seen)-counts["blank_party"]} printed recommendations; {counts["blank_party"]} blank cells retained.')
