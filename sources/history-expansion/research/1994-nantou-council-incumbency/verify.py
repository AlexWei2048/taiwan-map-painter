"""Check field-task linkage, official roster comparison and vote reconciliation."""
import argparse
import csv
import hashlib
import json
from pathlib import Path

here = Path(__file__).resolve().parent
p = argparse.ArgumentParser()
p.add_argument("--originals", type=Path, help="Directory containing the two original volume subdirectories")
args = p.parse_args()
root = here.parents[3]
def read(path):
    return json.loads((root / path).read_text())
ev = read(here / "evidence.json")
originals = ev["sources"]
if args.originals:
    for s in originals.values():
        assert hashlib.sha256((args.originals / s["file"]).read_bytes()).hexdigest() == s["sha256"], s
a = read("assets/history-local-1994-council.json")
districts = {d["number"]: d for d in a["districts"] if d["county"] == "南投縣"}
tasks = {t["taskId"]: t for t in read("reports/backfill-task-library.json")["records"]}
snap = [
    y for co in read("reports/data-completeness.matrix.json")["offices"]["council"]["rows"]
    if co["county"] == "南投县" for y in co["years"] if y["year"] == 1994
]
assert len(snap) == 1 and snap[0]["dataStatus"] == "partial"
prior_path = "sources/history-expansion/research/1990-nantou-yunlin/nantou-1990-council.csv"
with (root / prior_path).open() as f:
    prior = {r["name"]: r for r in csv.DictReader(f)}
r1, r2, oath = (set(ev["rosters"][key]) for key in ("october_seating", "november_seating", "march_oath"))
assert len(r1) == len(r2) == 35 and r1 == r2 and len(oath) == 37
elected = set()
for n, d in districts.items():
    assert sum(c[2] for c in d["candidates"]) == d["valid_votes"], n
    assert sum(c[5] for c in d["candidates"]) == d["seats"], n
    assert len({c[0] for c in d["candidates"]}) == len(d["candidates"]), n
    elected.update(c[1] for c in d["candidates"] if c[5])
assert len(districts) == 7 and len(elected) == 37
assert sum(len(d["candidates"]) for d in districts.values()) == 73
assert sum(d["valid_votes"] for d in districts.values()) == 271015
assert len(r2 & oath) == ev["official_reelected_count"] == 14
assert oath - elected == {"許孟映", "陳採鳳"} and elected - oath == {"許孟晪", "陳彩鳳"}
seen = set()
for row in ev["field_tasks"]:
    task = tasks[row["taskId"]]
    assert task["recordId"] == row["recordId"]
    assert task["name"] == row["name_task"]
    assert task["field"] == "incumbent_at_election" and task["auditStatus"] == "missing"
    district = districts[row["district"]]
    assert task["electorate"] == district["electorate"]
    assert row["taskId"] not in seen
    seen.add(row["taskId"])
    c = next(c for c in district["candidates"] if c[0] == row["ballot"])
    assert [c[1], c[2], c[5]] == [row["name_ballot"], row["votes"], row["elected_in_main"]]
    name = row["name_in_two_old_charts"]
    assert name in r1 & r2
    if row["proposed_value"] is True:
        assert name == c[1] and (name in prior or name == "張王青" and "張玉青" in prior and name in oath)
        assert (name in oath) == c[5]
    else:
        assert name != c[1] and name in prior and name in oath
assert len(seen) == 17 and sum(r["proposed_value"] is True for r in ev["field_tasks"]) == 15
print("PASS: 17 active task keys (15 suggestions, 2 names held), 7 district vote/seat totals, 37/37 oath comparison with 2 annotated forms, 14 re-elected")
if args.originals:
    print(f"PASS: {len(originals)} original scan hashes")
