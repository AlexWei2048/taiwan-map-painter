"""Validate separate read batches and explicitly retain reconciliation differences."""
import csv
import hashlib
import json
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
root = next(p for p in here.parents if (p / "docs/election-data-standard.md").exists())
meta = json.loads((here / "evidence.json").read_text())
base = json.loads((root / "sources/history-expansion/penghu-mayor-1989-and-1993-review.json").read_text())
b = next(x for x in base["elections"] if x["date"] == meta["election_date"])
bm = {t["name"]: t["stats_as_printed"]["valid_votes"] for t in b["towns"]}
fields = list(meta["candidate_keys"])
def read(p):
    with p.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))
rows = read(here / "precinct-evidence.csv")
tab = read(here / "town-aggregates.csv")
assert [int(r["printed_precinct_number"]) for r in rows] == list(range(1,79))
assert all(r[c].isdigit() for r in rows for c in fields)
assert len(tab) == 3
for rr, meta_row in zip(tab, meta["town_aggregates"], strict=True):
    assert rr["town"] == meta_row["town"]
    a, z = int(rr["printed_first"]), int(rr["printed_last"])
    sub = [r for r in rows if r["town"] == rr["town"]]
    assert [int(r["printed_precinct_number"]) for r in sub] == list(range(a,z+1))
    for c in fields:
        assert sum(int(r[c]) for r in sub) == int(rr[c]) == meta_row[c]
    assert int(rr["baseline_mayor"]) == bm[rr["town"]]
    assert int(rr["mayor_delta"]) == int(rr["mayor_1"]) - bm[rr["town"]]
assert meta["counts"]["new_research_candidate_cells"] == 4*len(rows)
if len(sys.argv) >= 2:
    p = Path(sys.argv[1])
    assert hashlib.sha256(p.read_bytes()).hexdigest() == meta["prior"]["precinct_blob_sha256"]
    combined = rows + read(p)
    assert [int(r["printed_precinct_number"]) for r in combined] == list(range(1,106))
    for check in meta["county_comparison"]:
        assert sum(int(r[check["field"]]) for r in combined) == check["research_transcribed_105"]
        assert check["research_transcribed_105"] - check["period_county_as_printed"] == check["transcript_minus_print"]
        assert check["period_county_as_printed"] - check["current_county"] == check["print_minus_main"]
if len(sys.argv) >= 4:
    for source, name in zip(meta["sources"], sys.argv[2:4], strict=True):
        assert hashlib.sha256(Path(name).read_bytes()).hexdigest() == source["sha256"]
print("78 new precincts, 312 candidate vote observations; combined 105-group reconciliation retains differences.")
