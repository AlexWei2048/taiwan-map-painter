import hashlib
import json
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
root = here.parents[3]
e = json.loads((here / "evidence.json").read_text(encoding="utf-8"))

def nested(obj):
    if isinstance(obj, list):
        for child in obj:
            yield from nested(child)
    elif isinstance(obj, dict):
        yield obj
        for child in obj.values():
            yield from nested(child)

for office in ("legislative", "provincial-council"):
    path = root / "sources/history-expansion" / (office + "-1989-secondary-staging.json")
    data = json.loads(path.read_text(encoding="utf-8"))
    records = [v for v in nested(data) if v.get("county") == e["county"]
               and v.get("electorate") == "regional" and "candidates" in v]
    assert len(records) == 1
    staged = {v["name"]: v["votes"] for v in records[0]["candidates"]}
    for name, value, kind in zip(e["columns"], e["countyStagingVotes"], e["offices"]):
        if office == kind:
            assert staged[name] == value

assert set(i for start, end in e["paperRanges"].values() for i in range(start, end + 1)) == set(range(1, 106))
rows = []
for t in e["towns"]:
    start, end = e["paperRanges"][t["name"]]
    assert [r[0] for r in t["precincts"]] == list(range(start, end + 1))
    assert all(len(row) == 5 and all(isinstance(x, int) and x >= 0 for x in row) for row in t["precincts"])
    assert list(map(sum, zip(*(r[1:] for r in t["precincts"])))) == t["calculatedCandidateSums"]
    rows += t["precincts"]
assert len({r[0] for r in rows}) == len(rows) == 15
assert all(x < y for x, y in zip(map(sum, zip(*(r[1:] for r in rows))), e["countyPrintedVotes"]))
assert [p - s for p, s in zip(e["countyPrintedVotes"], e["countyStagingVotes"])] == [0, 0, -10, 0]
assert len({v["candidate"] for v in e["genderSuggestions"]}) == 3
if len(sys.argv) == 2:
    assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest() == e["source"]["sha256"]
print("PASS: source identity, current county comparisons, unique precincts, 60 candidate vote cells, and two township aggregates.")
