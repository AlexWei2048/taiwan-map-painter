import json, sys
from pathlib import Path

ev = json.loads(Path(__file__).with_name("evidence.json").read_text())
prod, queue, prior = [json.loads(Path(x).read_text()) for x in sys.argv[1:4]]
contests = {x["id"]: x for x in prod["contests"]}
tasks = {x["taskId"] for x in queue["records"]}
for d in ev["incumbencyDeltas"]:
    rows = contests[d["contestId"]]["partial_candidate_returns"]["rows"]
    row, = [r for r in rows if r["name"] == d["name"]]
    assert row.get("incumbent") is None
    assert d["incumbent"] is False
    assert d["contestId"] + "#tickets" in tasks
lia, = ev["provisionalWinnerResearch"]
assert not contests[lia["contestId"]].get("partial_candidate_returns")
assert lia["contestId"] + "#tickets" in tasks
assert all(lia[k] is None for k in ("elected_official","votes","party","ballotNumber","incumbent"))
r, = [x for x in prior["candidacies"] if x["candidacy_id"] == lia["genderSupportingCandidacyId"]]
assert r["candidate_name_official"] == lia["name"] and r["gender"] == lia["gender"] and not r["elected_official"]
reg_winner, = [x for x in prior["candidacies"] if x["contest_id"] == r["contest_id"] and x["elected_official"]]
assert reg_winner["candidate_name_official"] == "黃國安"
print("4 currently-null incumbency fields, 3 open ticket gaps; Liuying provisional and official result/date evidence kept separate.")
