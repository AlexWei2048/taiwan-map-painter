"""Run from repository root: python3 sources/history-expansion/research/2007-township-by-election-catalog-gaps/verify.py."""
import datetime as dt
import json
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text())
db = json.loads(Path("assets/history-by-elections.json").read_text())["contests"]
rows = e["records"]
keys = {s["key"] for s in e["sources"]}
assert len(keys) == len(e["sources"])
assert len(rows) == len({(r["county"], r["district"]) for r in rows}) == 3
for r in rows:
    assert r["formalBallot"] is None
    assert set(r["sourceKeys"]) <= keys
    assert not [d for d in db if d["office"] == "township" and d["county"] == r["county"]
                and d["district"] == r["district"] and d["term"] == r["term"]]
candidate = next(r for r in rows if r["status"] == "recommend-catalog-only")
assert [r["caseId"] for r in rows if r["caseId"]] == [candidate["caseId"]]
assert candidate["caseId"] == f'by:township:{candidate["date"]}:{candidate["county"]}:{candidate["district"]}'
assert dt.date.fromisoformat(candidate["date"]).weekday() == 5
assert (dt.date.fromisoformat(candidate["scheduledResultNoticeDate"]) - dt.date.fromisoformat(candidate["date"])).days == 7
assert candidate["confirmedElected"] is None
assert all(r["date"] is None and r["caseId"] is None for r in rows if r is not candidate)
c = next(r for r in rows if r["district"] == "成功鎮")
assert c["yearEvidence"]["preferredResearchYear"] == 2006
assert c["status"] == "hold-for-polling-date-conflict" and c["date"] is None and c["caseId"] is None
assert {"chenggong_cy_2006", "chenggong_udn_repost"} <= set(c["sourceKeys"])
print("PASS: three unique catalog gaps, one date-backed proposal, two leads not promoted, no duplicate main records")
