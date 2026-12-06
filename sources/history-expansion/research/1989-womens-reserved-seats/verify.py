"""Check table transcription accounting, task IDs, and candidate joins."""
import json
from pathlib import Path

here = Path(__file__).resolve().parent
repo = here.parents[3]
load = lambda p: json.loads(p.read_text(encoding="utf-8"))
e = load(here / "evidence.json")
a, b, c, d = [e[k] for k in (
    "legislativeRegional", "provincialCouncilRegional",
    "taipeiCouncilExistingCorroboration", "kaohsiungCouncilReported")]
assert [sum(r[1] for r in section) for section in (a, b, c, d)] == e["printedColumnTotals"]
assert len(a) == 5 and a[0][:3] == ["台灣省", 5, "province-total-only"]
assert len(b) == 9 and len({row[0] for row in b}) == 9
tasks = {r["taskId"]: r for r in load(repo / "reports/backfill-task-library.json")["records"]}
assert all(tasks[r[3]]["year"] == 1989 and tasks[r[3]]["office"] == "provincial-council"
           and tasks[r[3]]["field"] == "reserved_seats" for r in b)
assert [r[0] for r in d] == [1, 2, 3, 5, 6]
prov = load(here.parent.parent / "provincial-council-1989-secondary-staging.json")
cn = e["candidateCrosscheck"][0]
tr = next(x for x in prov["contests"] if x["county"] == cn["district"])
candidates = {x["name"]: x for x in tr["candidates"]}
assert candidates[cn["name"]]["votes"] == cn["votes"] and candidates[cn["name"]]["elected"] is True
for key, status in (("otherElected", True), ("nonElectedWithMoreVotes", False)):
    name, votes = cn[key]
    assert candidates[name]["votes"] == votes and candidates[name]["elected"] is status
print("Verified table sums 9/9/6/5, 9 project task joins, and three Taichung candidate results.")
