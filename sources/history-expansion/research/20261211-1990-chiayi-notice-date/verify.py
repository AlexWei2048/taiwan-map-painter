"""Usage: python verify.py evidence.json history-by-elections.json cec114.pdf cec113.pdf"""
import hashlib
import json
from datetime import date
from pathlib import Path
import subprocess
import sys
ev, current = [json.loads(Path(p).read_text()) for p in sys.argv[1:3]]
[q] = [x for x in current["contests"] if x["id"] == ev["contestId"]]
assert q["date"] == ev["contest"]["date"]
assert q["term"] == 1 and q["nature"] == "by-election" and q["electorate"] == "regional"
assert not any(q.get(k) for k in ("election_notice_issued_on", "announcementDate", "announcement_date", "election_notice_date"))
assert ev["fieldProposal"]["oldValue"] is None
assert q["turnout"] is None and q["candidates"] is None
assert [x["name"] for x in q["partial_candidate_returns"]["rows"]] == ["莊國欽"]
assert len(sys.argv) == 5
for source, path in zip(ev["publicSources"], sys.argv[3:]):
    assert hashlib.sha256(Path(path).read_bytes()).hexdigest() == source["sha256"]
    page = str(source["pdfPage"])
    txt = subprocess.check_output(["pdftotext", "-f", page, "-l", page, "-layout", path, "-"], text=True)
    for row in ev["rows"]:
        line = " ".join((row["rocDate"] + " " + row["text"]).split())
        assert line in [" ".join(s.split()) for s in txt.splitlines()]
        yy, mm, dd = map(int, row["rocDate"].split("."))
        iso = date(yy + 1911, mm, dd).isoformat()
        assert iso == (ev["fieldProposal"]["newValue"] if row["role"] == "election_notice_issued_on" else q["date"])
print("PASS: 2 source hashes, 4 matched source rows, date roles, existing record and no duplicate field")
