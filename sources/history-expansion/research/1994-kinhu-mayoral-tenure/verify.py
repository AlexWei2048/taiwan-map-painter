import json, sys, hashlib
from pathlib import Path
root = Path(sys.argv[1]) if len(sys.argv)>1 else Path(".")
e = json.loads(Path(__file__).with_name("evidence.json").read_text())
fresh = root / "sources/history-1994-township.json"
tasks = root / "reports/backfill-task-library.json"
d = json.loads(fresh.read_text())
c = next(c for c in d["partial_counties"] if c["county"] == e["county"])
r = next(r for r in c["winners"] if r["town"] == e["town"])
assert c["election_date"] == e["date"] and r["name"] == "蔡福祿" and r["votes"] == 3135
assert r.get("incumbent_at_election") is None and e["candidate"]["mainValue"] is None
q = next(x for x in json.loads(tasks.read_text())["records"] if x["taskId"] == e["task"])
assert q["field"] == "candidate_results" and q["collectionState"] == "gap" and q["district"] == e["town"]
assert e["candidate"]["suggestedValue"] is False and not e["candidate"]["separatePreelectionActingAppointmentVerified"]
if len(sys.argv) > 2:
    for item, path in zip(e["observations"], sys.argv[2:], strict=False):
        assert hashlib.sha256(Path(path).read_bytes()).hexdigest() == item["sha256"], path
print("PASS 1994 Kinhu scope, unfilled incumbent, open ticket gap and supplied document fingerprints")
