"""Validate research task linkage, attendance cross-check and original hashes."""
import argparse
from datetime import date
from hashlib import sha256
import json
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]
p = argparse.ArgumentParser()
p.add_argument("--originals", type=Path)
args = p.parse_args()
def read(path):
    return json.loads((root / path).read_text())
r = read(here / "evidence.json")
old = r["rosters"]["old_columns"]
new = r["rosters"]["new_columns"]
assert len(old) == len(set(old)) == 27
assert len(new) == len(set(new)) == 28
d = {x["number"]: x for x in read("assets/history-local-1994-council.json")["districts"] if x["county"] == r["county"]}
assert len(d) == 8
e = set()
for n, x in d.items():
    assert len({c[0] for c in x["candidates"]}) == len(x["candidates"]), n
    assert sum(c[2] for c in x["candidates"]) == x["valid_votes"], n
    assert sum(c[5] for c in x["candidates"]) == x["seats"], n
    e.update(c[1] for c in x["candidates"] if c[5])
assert len(e) == 28 and set(new) - e == {"楊勇傳"} and e - set(new) == {"楊永傳"}
assert sum(len(x["candidates"]) for x in d.values()) == 71
assert sum(x["valid_votes"] for x in d.values()) == 148355
audit = next(y for row in read("reports/data-completeness.matrix.json")["offices"]["council"]["rows"] if row["county"] == r["county"] for y in row["years"] if y["year"] == 1994)
assert audit["dataStatus"] == r["baseline_status"] == "partial"
tasks = {t["taskId"]: t for t in read("reports/backfill-task-library.json")["records"] if (t["year"], t["county"], t["office"], t["field"], t["auditStatus"]) == (1994, r["county"], "council", "incumbent_at_election", "missing")}
prior = read("reports/1994-keelung-incumbency-followup-20261201.json")["records"]
prior_keys = {(t["district"], t["ballot_number"]) for t in prior if t["county"] == r["county"]}
seen = set()
for x in r["field_tasks"]:
    tid = x["taskId"]
    assert tid in tasks and tid not in seen and tasks[tid]["recordId"] == x["recordId"]
    assert x["name_task"] == tasks[tid]["name"]
    seen.add(tid)
    district = d[x["district"]]
    assert (x["district"], x["ballot"]) not in prior_keys
    c = next(c for c in district["candidates"] if c[0] == x["ballot"])
    assert [c[1], c[2], c[5]] == [x["official_name"], x["votes"], x["elected_in_main"]]
    assert c[1] in old and (c[1] in new) == c[5] and x["proposed_value"] is True
    if c[1] == "侯永利":
        assert x["feb_session_attendance"] is None and x["feb16"] == "chair_reports_death_on_feb16"
    else:
        assert x["feb_session_attendance"] > 0
    assert set(x["evidence"]) <= r["sources"].keys()
poll = date.fromisoformat(r["poll_date"])
assert (poll-date(1993,11,11)).days == 79 and (date(1994,2,16)-poll).days == 18
assert len(seen) == 12 and len({x["district"] for x in r["field_tasks"]}) == 5
if args.originals:
    for x in r["sources"].values():
        assert sha256((args.originals / x["file"]).read_bytes()).hexdigest() == x["sha256"], x["file"]
print(f"PASS: 12 missing tasks across 5 districts; 8 districts, 71 candidates, 28 seats, 148355 votes; 1 unresolved roster name")
if args.originals:
    print(f"PASS: {len(r['sources'])} original fingerprints")
