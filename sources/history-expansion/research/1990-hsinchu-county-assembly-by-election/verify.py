#!/usr/bin/env python3
import json,sys
from pathlib import Path
from hashlib import sha256
d=json.loads(Path(__file__).with_name("evidence.json").read_text())
[a]=d["records"]
assert len(sys.argv)==6
stage,prod,queue=[json.loads(Path(x).read_text()) for x in sys.argv[1:4]]
assert not any(r["date"]==a["date"] for r in stage["records"])
assert not any(r["date"]==a["date"] and r.get("office")==a["office"] for r in prod["contests"])
assert not any(r.get("date")==a["date"] and r.get("office")==a["office"] for r in queue["records"])
assert a["date"]=="1990-06-16" and a["election_notice_date"]=="1990-05-01"
assert a["statistics"] is a["seat_count"] is a["townVotes"] is None
[w]=a["reported_winners"]
assert w["name"]=="陳濬全" and w["party_reported"]=="中國國民黨" and w["elected_reported"] is True
assert w["votes"] is w["party_formal"] is w["elected_official"] is w["ballot_number"] is None
for key,path in zip(("journal90","cec90"),sys.argv[4:]):
    assert sha256(Path(path).read_bytes()).hexdigest()==d["sources"][key]["sha256"]
print("OK: one new catalog event; reported winner distinct from formal fields; two original hashes")
