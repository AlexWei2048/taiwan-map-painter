"""Run from repository root: python3 sources/history-expansion/research/1994-penghu-council-contemporary-crosscheck/verify.py."""
from decimal import Decimal
import json
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text())
src = json.loads(Path("assets/history-local-1994-council.json").read_text())
db = {d["number"]: d for d in src["districts"] if d["county"] == e["county"]}
variants = {(v["district"], v["number"]): (v["printed"], v["main"]) for v in e["variants"]}
seen = set()
assert set(db) == {d["district"] for d in e["districts"]} == set(range(1, 7))
n = 0
reelected = 0
new = 0
district_winners = []
for district in e["districts"]:
    i = district["district"]
    baseline = db[i]
    paper = district["candidates"]
    assert len(paper) == len(baseline["candidates"])
    assert len({c["number"] for c in paper}) == len(paper)
    assert sum(c["votes"] for c in paper) == district["printedSubtotal"] == baseline["valid_votes"]
    district_winners.append(sum(c["elected"] for c in paper))
    for raw, c in zip(baseline["candidates"], paper):
        number, name, votes, _, _, won = raw
        assert (number, votes, won) == (c["number"], c["votes"], c["elected"])
        if name != c["printedName"]:
            key = (i, number)
            assert variants[key] == (c["printedName"], name)
            seen.add(key)
        if won:
            assert c["marker"] in ("△", "○")
            was = c["marker"] == "△"
            assert was == baseline["incumbent_sources"][str(number)]["value"]
            reelected += was
            new += not was
        else:
            assert c["marker"] is c["contemporaryStatus"] is None
        n += 1
assert seen == set(variants)
assert (n, reelected, new) == (42, 11, 8)
assert district_winners == [10, 3, 2, 2, 1, 1]
totals = e["countyStatistics"]
for k, out in [("registered_voters", "registeredVotersPrinted"), ("valid_votes", "validVotesPrinted"),
               ("invalid_votes", "invalidVotesPrinted"), ("ballots_cast", "ballotsCastDerived")]:
    assert sum(x[k] for x in db.values()) == totals[out]
assert totals["ballotsCastDerived"] == totals["validVotesPrinted"] + totals["invalidVotesPrinted"]
rate = (Decimal(totals["ballotsCastDerived"]) * 100 / totals["registeredVotersPrinted"]).quantize(Decimal(".01"))
assert rate == Decimal(str(totals["reportedTurnoutPercent"]))
print("PASS: 42 candidates across six districts; 19 results and individual reelection markers; one glyph variant; county checks")
