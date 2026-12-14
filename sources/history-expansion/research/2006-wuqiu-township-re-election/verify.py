"""Verify the staged Wuqiu re-election figures; does not edit production."""
import json
from decimal import Decimal
from pathlib import Path

d = json.loads(Path(__file__).with_name("evidence.json").read_text())
c = d["contest"]
assert c["date"] == "2006-12-23" and c["nature"] == "re-election"
assert c["excludeFromByElectionCatalog"] and c["excludeFromByElectionDenominator"]
candidates = d["candidates"]
total, *stations = d["statistics"]
assert [r["station"] for r in stations] == [1, 2]
assert [r["number"] for r in candidates] == [1, 2]
assert len({r["name"] for r in candidates}) == len(candidates)
assert sum(r["elected"] for r in candidates) == c["seats"]
assert [r["votes"] for r in candidates] == total["candidateVotes"]
for r in [total, *stations]:
    assert sum(r["candidateVotes"]) == r["validVotes"]
    assert r["validVotes"] + r["invalidVotes"] == r["ballotsCast"]
    assert 0 <= r["ballotsCast"] <= r["registeredVoters"]
    rate = Decimal(r["ballotsCast"] * 100) / r["registeredVoters"]
    assert f"{rate:.2f}%" == r["turnoutPrinted"]
for field in ["registeredVoters", "ballotsCast", "validVotes", "invalidVotes"]:
    assert sum(r[field] for r in stations) == total[field]
assert [sum(col) for col in zip(*(r["candidateVotes"] for r in stations))] == total["candidateVotes"]
print("OK: 2 candidates, 2 polling stations, 4 district totals, 3 printed turnout rates and separate re-election type")
