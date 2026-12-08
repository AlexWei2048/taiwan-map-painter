import json
from decimal import Decimal
from pathlib import Path

d = json.loads(Path(__file__).with_name("evidence.json").read_text())
r = d["regular"]
c = r["countyProfile"]
assert (c["registeredVoters"], c["ballotsCast"], c["candidateCount"]) == (23944, 20753, 9)
assert f'{Decimal(c["ballotsCast"] * 100) / c["registeredVoters"]:.2f}' == "86.67"
assert len(r["winners"]) == len({w["district"] for w in r["winners"]}) == 5
assert sum(w["votes"] for w in r["winners"]) == 15967 < c["ballotsCast"]
assert all(w["elected"] and w["partyRecommendation"] is None for w in r["winners"])
assert c["validVotes"] is None and c["invalidVotes"] is None
assert r["notElectedEntry"]["participation"] == "appointed-continuation"
b = d["byElection"]
assert r["date"] < b["deathDate"] < b["date"] < b["swornDate"]
assert b["expectedCandidates"] == len(b["candidates"]) == 2
assert sum(x["elected"] for x in b["candidates"]) == b["seats"] == 1
assert b["candidates"][0]["votes"] == 3281 and b["candidates"][1]["votes"] is None
print("PASS: 1990 county profile and five partial returns; separate 1992 by-election roster and winner votes")
