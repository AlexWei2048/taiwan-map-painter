"""From repository root: python3 sources/history-expansion/research/1994-penghu-township-contemporary-returns/verify.py"""
import csv
from decimal import Decimal
import json
from pathlib import Path

here = Path(__file__).parent
data = json.loads((here / "evidence.json").read_text())
main = json.loads(Path("assets/history-local-1994.json").read_text())
county = data["county"]
assert not [r for r in main["contests"] if r.get("county") in (county, "澎湖县")]
prior = {w["town"]: w["name"] for rec in main["partialTownshipReturns"]
         if rec["county"] == county for w in rec.get("winners", [])}
rows = data["contests"]
assert len(rows) == len({d["town"] for d in rows}) == len(prior) == 6
assert sum(len(d["candidates"]) for d in rows) == 14
for district in rows:
    candidates = district["candidates"]
    assert {c["number"] for c in candidates} == set(range(1, len(candidates) + 1))
    assert len({c["name"] for c in candidates}) == len(candidates)
    assert sum(c["votes"] for c in candidates) == district["validVotesPrinted"]
    elected = [c for c in candidates if c["elected"]]
    assert len(elected) == district["seats"] == 1
    assert elected[0]["name"] == prior[district["town"]]
    assert elected[0]["votes"] == max(c["votes"] for c in candidates)
    assert all(c["formalPartyRecommendation"] is None and c["incumbentAtElection"] is None for c in candidates)
    assert all(district[k] is None for k in ("registeredVoters", "invalidVotes", "ballotsCast"))
summary = data["countyStatistics"]
assert sum(d["validVotesPrinted"] for d in rows) == summary["validVotesPrinted"] == 44187
assert summary["ballotsCastPrinted"] is None
assert summary["ballotsCastDerived"] == summary["validVotesPrinted"] + summary["invalidVotesPrinted"] == 46170
assert summary["ballotsCastDerived"] <= summary["registeredVotersPrinted"]
calc = (Decimal(100) * summary["ballotsCastDerived"] / summary["registeredVotersPrinted"]).quantize(Decimal(".01"))
assert calc == Decimal(str(summary["derivedTurnoutPercent"])) == Decimal("72.06")
assert Decimal(str(summary["reportedTurnoutPercent"])) - calc == Decimal(".01")
with (here / "candidates.csv").open(newline="") as f:
    table = [(x["town"], int(x["number"]), x["name"], int(x["votes"]), x["elected"] == "true") for x in csv.DictReader(f)]
assert table == [(d["town"], c["number"], c["name"], c["votes"], c["elected"]) for d in rows for c in d["candidates"]]
print("PASS: six contests, fourteen candidacies, six winners match current partial records; candidate and county arithmetic reconciled")
