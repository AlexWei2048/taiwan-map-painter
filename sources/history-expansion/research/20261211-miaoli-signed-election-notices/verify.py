"""Verify source bytes and match visual transcriptions to main. Run from source-PDF directory."""
from datetime import date
from hashlib import sha256
from pathlib import Path
import sys
import json
evidence, production, queue = [json.loads(Path(p).read_text()) for p in sys.argv[1:4]]
by_id = {v["id"]:v for v in production["contests"]}
queue_ids = {v["taskId"] for v in queue["records"]}
checked = []
for ev in evidence["contests"]:
    assert ev["taskId"] in queue_ids
    row = by_id[ev["id"]]
    assert (row["district"], row["term"], row["office"], row["nature"]) == (ev["town"], 18, "township", "by-election")
    assert row["seats"] == 1
    proposals = {x["field"]:x["new"] for x in ev["fields"]}
    assert row["date"] == proposals["date"]
    assert proposals["legalScopeText"] == ev["historicCounty"] + row["district"]
    assert not any(k in row for k in ("electionNotice", "registrationNotice", "legalScopeText", "registrationPeriod"))
    for kind in ("electionNotice", "registrationNotice"):
        doc = ev[kind]
        assert doc["pdfPage"] == 1
        assert sha256(Path(doc["fixture"]).read_bytes()).hexdigest() == doc["sha256"]
        assert proposals[kind + ".number"] == doc["number"]
        assert proposals[kind + ".issueDate"] == doc["issueDate"]
        checked.append(doc["number"])
    start, end = [date.fromisoformat(proposals["registrationPeriod"][k]) for k in ("start", "end")]
    assert (end-start).days + 1 == proposals["registrationPeriod"]["days"] == 3
    assert ev["electionNotice"]["issueDate"] < ev["registrationNotice"]["issueDate"] < start.isoformat() <= end.isoformat() < row["date"] < row["winnerAnnouncement"]["date"]
assert len(checked) == len(set(checked)) == 4
print("PASS: 4 original PDF fingerprints, 2 active tasks, election/registration/winner chronology and main date/seat agreement")
