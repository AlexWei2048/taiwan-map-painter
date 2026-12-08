"""Usage: python verify.py BY_ELECTION_JSON QUEUE_JSON REGULAR_1998_JSON ORIGINALS_DIR"""
import hashlib
import json
import sys
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text())
by, queue, reg = [json.loads(Path(p).read_text()) for p in sys.argv[1:4]]
raw = Path(sys.argv[4])
b = next(x for x in by["contests"] if x["id"] == e["contestId"])
q = next(x for x in queue["records"] if x["taskId"] == e["taskId"])
assert q["field"] == "tickets" and q["research"] is None
assert b["status"] == "catalog-only" and b["candidates"] is None and b["seats"] is None
p = e["preview"]
assert (b["date"], b["term"], b["districtNumber"]) == (p["date"], p["term"], p["districtNumber"])
assert p["date"] < p["swornInDate"] and p["scheduledSeats"] == 1
r = [x for x in reg["candidacies"] if x["contest_id"] == b["electorateEvidence"]["regularContestId"] and x["elected_official"]]
assert len(r) == 2 and {x["candidate_name_official"] for x in r} == {"周五六", "王峻潭"}
assert set(p["scopeNames"]) == set(b["electorateEvidence"]["scopeNames"]) and len(p["scopeNames"]) == 4
rs = p["partialCandidateReturns"]
assert not rs["rosterComplete"] and rs["expectedCandidates"] is None
c, = rs["rows"]
assert c["name"] == "江仲祥" and c["elected"] is True and c["gender"] == "男" and c["incumbent"] is False
assert all(c[k] is None for k in ("votes", "number", "party"))
s = e["sources"]
checks = [(x["file"] + ".jpg", x["sha256"]) for x in s["record"]["images"]] + [
    ("1744.jpg", s["budget"]["image"]["sha256"]), ("chronology.pdf", s["timeline"]["sha256"]),
    ("later.pdf", s["samePersonBulletin"]["sha256"]),
]
for f, fingerprint in checks:
    assert hashlib.sha256((raw / f).read_bytes()).hexdigest() == fingerprint, f
print("PASS: 6 source file fingerprints, original baseline, candidate gap, seat and scope reconciliation")
