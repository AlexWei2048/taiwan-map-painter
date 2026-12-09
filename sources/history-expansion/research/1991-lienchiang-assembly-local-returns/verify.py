import json
from pathlib import Path

d = json.loads(Path(__file__).with_name("evidence.json").read_text())
def sums(rows):
    return [sum(col) for col in zip(*(r["candidateVotes"] for r in rows))]
stations = d["stations"]
counties = d["county"]
assert len({(r["town"], r["asPrintedScope"]) for r in stations}) == len(stations) == 13
assert len(d["towns"]) == 4
for t, count in zip(d["towns"], [6, 4, 2, 1]):
    rows = [r for r in stations if r["town"] == t["town"]]
    assert len(rows) == count and t["candidateVotes"] == sums(rows)
    assert t["validVotes"] == sum(t["candidateVotes"])
    assert t["registeredVoters"] is t["invalidVotes"] is t["ballotsCast"] is None
assert sums(d["towns"]) == [1276, 830, 309] == counties["candidateVotes"]
assert sum(counties["candidateVotes"]) == counties["validVotes"] == counties["ballotsCast"] - counties["invalidVotes"] == 2415
assert counties["registeredVoters"] == 3162
diff = [(r["asPrintedScope"], i) for r in stations for i, (x, y) in enumerate(zip(r["rawCandidateVotes"], r["candidateVotes"])) if x != y]
assert diff == [("橋仔", 2)]
print("PASS: 13 station rows, 4 towns, 3 candidates, 1 explicitly derived zero, all county checks")
