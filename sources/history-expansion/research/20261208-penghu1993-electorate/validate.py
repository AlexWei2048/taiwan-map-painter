"""Run from repository root: python3 sources/history-expansion/research/20261208-penghu1993-electorate/validate.py"""
from decimal import Decimal
import json
from pathlib import Path

data = json.loads(Path(__file__).with_name("evidence.json").read_text())
rows = json.loads(Path("assets/history-by-elections.json").read_text())["contests"]
matches = [row for row in rows if row["id"] == data["contestId"]]
assert len(matches) == 1
current = matches[0]
p = data["countyObservation"]
conflict = data["conflict"]
prev = current["partial_turnout"]
assert prev["electorate"] is None and current["turnout"] is None
assert prev["electorateConflict"]["countyAsPrinted"] == p["registeredVoters"] == conflict["countyGazettePrinted"]
assert conflict["recommendCountyRegisteredVoters"] == p["registeredVoters"]
assert prev["electorateConflict"]["townSum"] == conflict["existingTownElectorateSum"]
assert prev["ballots"] == p["ballotsCast"] and prev["invalid"] == p["invalidVotes"]
assert p["validVotesPrinted"] is None
total = sum(c["votes"] for c in p["candidateVotes"])
assert total == p["ballotsCast"] - p["invalidVotes"] == prev["valid"] == data["derivedChecks"]["candidateVotesSum"] == data["derivedChecks"]["ballotsMinusInvalid"]
assert [(c["number"], c["name"], c["votes"]) for c in current["candidates"]] == [(c["number"], c["name"], c["votes"]) for c in p["candidateVotes"]]
assert [c["name"] for c in current["candidates"] if c["elected"]] == [p["winner"]]
towns = {t["name"]: t for t in current["partial_town_results"]}
printed = data["townObservations"]["printedSubtotals"]
assert len(printed) == len(towns) == len({t["name"] for t in printed}) == 6
for t in printed:
    doc = t["votesByBallotNumber"]
    old = towns[t["name"]]
    assert doc == {str(c["number"]): c["votes"] for c in old["candidates"]}
    assert sum(doc.values()) == old["turnout"]["valid"]
for k in ("ballots", "valid", "invalid"):
    assert sum(t["turnout"][k] for t in towns.values()) == prev[k]
for c in p["candidateVotes"]:
    assert sum(t["votesByBallotNumber"][str(c["number"])] for t in printed) == c["votes"]
town_sum = sum(t["turnout"]["electorate"] for t in towns.values())
assert town_sum == conflict["existingTownElectorateSum"]
assert town_sum - p["registeredVoters"] == conflict["discrepancy"] == 270
pct = lambda denominator: (Decimal(100) * p["ballotsCast"] / denominator).quantize(Decimal(".01"))
assert pct(p["registeredVoters"]) == Decimal(str(p["reportedTurnoutPercent"])) == Decimal(str(data["derivedChecks"]["turnoutWithCountyNumberRounded"]))
assert pct(town_sum) == Decimal(str(data["derivedChecks"]["turnoutWithTownSumRounded"]))
print("PASS: unique contest; county numbers; 12 town-candidate values; 270-person conflict; turnout arithmetic")
