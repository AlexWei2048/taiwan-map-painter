from collections import defaultdict
import csv
import hashlib
import json
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
data = json.loads((here / "evidence.json").read_text())
raw = list(csv.DictReader((here / "station-coverage.tsv").open(), delimiter="\t"))
assert len(raw) == 51
for cid, scope in data["coverage"].items():
    source_rows = [r for r in raw if r["contest_id"] == cid]
    assert [int(r["station_no"]) for r in source_rows] == list(range(1,scope["stations"]+1))
    assert len({r["village_raw"] for r in source_rows}) == scope["villages"]
    assert {int(r["pdf_page"]) for r in source_rows} == set(scope["pdfPages"])
    assignments = defaultdict(set)
    for r in source_rows:
        v, s = r["village_raw"], r["neighborhoods_raw"]
        assert int(r["printed_page"]) == int(r["pdf_page"]) + 83
        if s in {"全村", "全里"}:
            nums = {"all"}
        else:
            nums = set()
            for token in s.split("、"):
                parts = list(map(int, token.split("-")))
                nums.update(range(parts[0], parts[-1]+1))
        assert not (assignments[v] & nums)
        assert not assignments[v] or ("all" not in assignments[v] and "all" not in nums)
        assignments[v].update(nums)
    for nums in assignments.values():
        assert nums == {"all"} or nums == set(range(1,max(nums)+1))

if len(sys.argv) > 1:
    asset = json.loads(Path(sys.argv[1]).read_text())
    def objects(n):
        if isinstance(n, dict):
            yield n
            for c in n.values():
                yield from objects(c)
        elif isinstance(n, list):
            for c in n:
                yield from objects(c)
    for u in data["actualNewValues"]:
        contest = [o for o in objects(asset) if o.get("id") == u["contestId"] and "partial_candidate_returns" in o]
        assert len(contest) == 1
        match = [r for r in contest[0]["partial_candidate_returns"]["rows"] if r["name"] == u["name"]]
        assert len(match) == 1 and match[0].get(u["field"]) is None
        assert u["suggestedValue"] is False
if len(sys.argv) > 3:
    for key, path in zip(("stationNotice", "townGazette"), sys.argv[2:4]):
        assert hashlib.sha256(Path(path).read_bytes()).hexdigest() == data["sources"][key]["sha256"]
print("Passed: 51 ordered poll stations, 39 villages, distinct neighbor assignments; optional inputs checked when provided.")
