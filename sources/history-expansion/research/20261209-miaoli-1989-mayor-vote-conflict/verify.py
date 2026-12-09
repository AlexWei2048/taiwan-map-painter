import json
from pathlib import Path
root = Path(__file__).resolve().parents[4]
def read(path):
    return json.loads((root / path).read_text(encoding="utf-8"))
e = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
p = "sources/history-expansion/"
official = read(p + "miaoli-1989-1990-primary-records.json")["profiles"]["mayor"]
g = read(p + "mayor-1989-provincial-winners-p411.json")
st = read(p + "mayor-1989-secondary-staging.json")
county = e["originalValues"]["county"]
for expected_key, actual_key in [("registered", "registered_voters"), ("ballots", "ballots_cast"), ("valid", "valid_votes"), ("invalid", "invalid_votes"), ("numberOfCandidates", "candidate_count")]:
    assert county[expected_key] == official[actual_key], (expected_key, actual_key)
assert county["numberOfCandidates"] == 3
assert county["registered"] >= county["ballots"] == county["valid"] + county["invalid"]
assert [v["votes"] for v in g["winners"] if v["county"] == "苗栗縣" and v["name"] == "張秋華"] == [147760]
def nested(obj):
    if isinstance(obj,list):
        for child in obj:
            yield from nested(child)
    elif isinstance(obj,dict):
        yield obj
        for child in obj.values():
            yield from nested(child)
candidates = [v["candidates"] for v in nested(st) if v.get("county") == "苗栗縣" and "candidates" in v]
assert len(candidates) == 1
votes = {v["name"]:v["votes"] for v in candidates[0]}
assert votes == {"張榮顯":14253,"張秋華":147760,"陳秀龍":87633}
confirmed = e["originalValues"]["confirmedOtherCandidateVotes"]
assert len(confirmed) == 2 and all(votes[row["candidate"]] == row["votes"] for row in confirmed)
adj = e["candidateVoteAdjudication"]
others = sum(v["votes"] for v in confirmed)
assert county["valid"] - others == adj["derivedFromOfficialTotalAndContemporaryOtherTwoVotes"] == votes["張榮顯"]
assert others + adj["rejectedAlternate"] == adj["alternateSum"] > county["ballots"]
assert adj["alternateSum"] - county["valid"] == adj["excessOverValid"]
alt = [v for v in read("assets/history-local-1993.json")["candidacies"] if v["candidacy_id"] == "1993-mayor:苗栗县:regional:苗栗县:1"]
assert len(alt) == 1 and alt[0]["candidate_name_official"] == "張秋華" and alt[0]["votes"] == adj["rejectedAlternate"]
print("PASS: 1989 official totals, original winner announcement, candidate-vote consistency, and 1993 cross-year check.")
