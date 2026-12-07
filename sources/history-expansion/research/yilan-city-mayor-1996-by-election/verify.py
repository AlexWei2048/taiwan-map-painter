"""Check handoff arithmetic, source fingerprints, and no duplicate in baseline production."""
import hashlib
import json
from pathlib import Path
import sys

d = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
c, = d["contests"]
assert c["date"] == "1996-04-21"
assert c["id"] == f"by:township:{c['date']}:{c['county']}:{c['district']}"
a, b = c["candidates"]
assert (a["name"], a["votes"], a["elected"]) == ("郭時南", 15243, True)
assert (b["name"], b["votes"], b["elected"]) == ("吳攀龍", 14072, False)
assert a["votes"]-b["votes"] == c["arithmeticOnly"]["winnerMargin"] == 1171
assert a["votes"]+b["votes"] == c["arithmeticOnly"]["candidateVoteSum"] == 29315
assert a["number"] is None and b["number"] is None
assert a["incumbent"] is None and b["incumbent"] is None
assert c["turnout"] == dict(electorate=59837, ballots=None, valid=None, invalid=None)
assert 0 < c["arithmeticOnly"]["candidateVoteSum"] <= c["turnout"]["electorate"]
assert c["reportedPrecincts"] == 61
assert all(set(v) <= set(d["sources"]) for v in c["fieldEvidence"].values())
if len(sys.argv) > 1:
    db = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    assert not any(x["id"] == c["id"] or (x.get("date"), x.get("office"), x.get("county","").replace("蘭","兰").replace("縣","县")) == ("1996-04-21","township","宜兰县") for x in db["contests"])
if len(sys.argv) > 2:
    for s in d["sources"].values():
        if "sha256" in s:
            assert hashlib.sha256((Path(sys.argv[2])/s["local"]).read_bytes()).hexdigest() == s["sha256"]
print("PASS: new contest; both candidate returns, reported margin, and null official turnout fields")
