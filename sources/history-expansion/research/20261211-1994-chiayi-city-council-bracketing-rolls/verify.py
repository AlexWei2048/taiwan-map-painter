"""Verify the research proposal against main's data/tasks and local source bytes."""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path

p = ArgumentParser(description=__doc__)
p.add_argument("data", type=Path)
p.add_argument("tasks", type=Path)
p.add_argument("scans", type=Path, help="Download originals as named in evidence.json; save the XLSX as 03-08.meta")
a = p.parse_args()
def read(path):
    return json.loads(path.read_text(encoding="utf-8"))

e = read(Path(__file__).with_name("evidence.json"))
source = e["externalSource"]
assert sha256((a.scans / "03-08.meta").read_bytes()).hexdigest() == source["catalogSha256"]
items = source["items"]
scans = [s for item in items.values() for s in item["scans"]]
assert len(scans) == len({s["file"] for s in scans}) == 6
for s in scans:
    assert sha256((a.scans / s["file"]).read_bytes()).hexdigest() == s["sha256"], s["file"]

date = e["election"]["date"]
before, after = e["rolls"]
assert items[before["attendanceId"]]["dates"][1] < date < items[after["attendanceId"]]["dates"][0]
for roll in before, after:
    names = roll["seatingBySeatNumber"]
    assert len(names) == len(set(names)) == 22
    assert names == roll["attendanceByColumnFromRight"]
sitting = set(before["seatingBySeatNumber"])
assert sitting == set(after["seatingBySeatNumber"])

candidates = {}
known = {}
for d in read(a.data)["districts"]:
    if d["county"] != e["election"]["county"] or d["electorate"] != "regional":
        continue
    assert sum(r[2] for r in d["candidates"]) == d["valid_votes"]
    for n, name, *_ in d["candidates"]:
        key = (d["number"], n)
        assert key not in candidates
        candidates[key] = name
        if str(n) in d["incumbent_sources"]:
            known[key] = d["incumbent_sources"][str(n)]["value"]
assert len(candidates) == 35 and len(known) == 19
assert sum(v is True for v in known.values()) == 17
assert all((candidates[k] in sitting) == v for k, v in known.items())

task_map = {t["taskId"]: t for t in read(a.tasks)["records"]}
seen = set()
for r in e["records"]:
    k = (r["districtNumber"], r["candidate"]["ballotNumber"])
    assert k not in seen and k not in known
    seen.add(k)
    assert r["candidate"]["originalName"] == candidates[k] and candidates[k] not in sitting
    t = task_map[r["taskId"]]
    assert t["recordId"] == r["recordId"] == f"1994-council-counties:嘉义市:regional:第{k[0]}选举区:{k[1]}"
    assert t["field"] == r["field"] == "incumbent_at_election" and t["auditStatus"] == "missing"
    assert r["oldValue"] is None and set(r["sourceIds"]) == set(items)
    if k == (1, 5):
        assert r["newValue"] is None and r["verification"] == "pending_identity"
        assert r["rawValue"]["similarListedName"] in sitting
    else:
        assert r["newValue"] is False
assert seen == set(candidates) - set(known)
assert sum(r["newValue"] is False for r in e["records"]) == 15
print("PASS: 6 scans and catalog match hashes; 2×22 full rolls match; 35 candidates; 2 district vote totals; 16 task IDs; 15 proposed false, 1 held; 19 existing values agree and are untouched.")
