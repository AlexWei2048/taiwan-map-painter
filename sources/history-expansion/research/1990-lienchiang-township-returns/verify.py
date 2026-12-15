import json
from pathlib import Path

d = json.loads(Path(__file__).with_name("evidence.json").read_text())
districts = d["districts"]
assert len({r["district"] for r in districts}) == d["contest"]["districtCount"] == 4
assert sum(len(r["candidates"]) for r in districts) == d["contest"]["expectedCandidates"] == 5
for r in districts:
    assert sum(x["elected"] for x in r["candidates"]) == r["seats"] == 1
    assert r["validVotes"] == sum(x["votes"] for x in r["candidates"])
    assert r["registeredVoters"] is None
    if r["ballotsCast"] is not None:
        assert r["ballotsCast"] == r["validVotes"] + r["invalidVotes"]
    else:
        assert r["invalidVotes"] is None
assert sum(r["validVotes"] for r in districts) == d["county"]["validVotes"] == 2471
assert [sum(col) for col in zip(*(s["candidateVotes"] for s in d["juguangSubareaReturns"]))] == [x["votes"] for x in districts[2]["candidates"]]
assert sum(x["incumbent"] for r in districts for x in r["candidates"]) == 2
print("PASS: four district returns, five candidates, four winners, two Juguang subdivisions and Dongyin valid + invalid = cast")
