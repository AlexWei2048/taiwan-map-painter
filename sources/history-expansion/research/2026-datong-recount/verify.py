import json
import sys
from pathlib import Path

data = json.loads(Path("assets/history-2026.json").read_text())
case = json.loads(Path(__file__).with_name("evidence.json").read_text())
state = "recount" if "--recount" in sys.argv else "prior"
result = case["turnout"][state]
contest, = (row for row in data["contests"] if row["contest_id"] == case["contestId"])
assert {key: contest[key] for key in result} == result
assert result["registered_voters"] >= result["ballots_cast"]
assert result["ballots_cast"] == result["valid_votes"] + result["invalid_votes"]
cands = [row for row in data["candidacies"] if row["contest_id"] == case["contestId"]]
assert len(cands) == len(case["candidates"]) == 2
expected = {item["ballotNumber"]: item for item in case["candidates"]}
assert set(expected) == {c["ballot_number"] for c in cands}
for cand in cands:
    e = expected[cand["ballot_number"]]
    votes = e[state + "Votes"]
    assert cand["candidate_name_official"].split()[0] == e["courtName"]
    assert cand["votes"] == votes and abs(cand["vote_share"] - 100 * votes / result["valid_votes"]) < 0.000001
    assert cand["elected_official"] == e["electedUnchangedValue"]
    row, = (r for r in data["rows"] if r["candidateId"] == cand["candidacy_id"])
    assert (row["level"], row["town"], row["votes"], row["elected"]) == (
        "town", case["town"], votes, e["electedUnchangedValue"])
old = [c["priorVotes"] for c in case["candidates"]]
new = [c["recountVotes"] for c in case["candidates"]]
assert sum(old) == case["turnout"]["prior"]["valid_votes"]
assert sum(new) == case["turnout"]["recount"]["valid_votes"]
assert new[1] - new[0] == old[1] - old[0] == 2
print(f"Datong: {state} candidate, town, turnout, and margin checks passed")
