#!/usr/bin/env python3
"""Verify the four candidate joins against a checkout, without certifying unseen documents."""
import json
from pathlib import Path

e= json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
a= json.loads(Path("assets/history-local-1994-council.json").read_text(encoding="utf-8"))
assert e["polling_date"]=="1994-01-29"
assert e["initial_announcement_date"]=="1994-02-05"
assert e["source"]["cited_letter_date"]=="1994-07-04"
assert e["source"]["original_notice_obtained"] is False
rows=e["rows"]
assert len(rows)==len({(r["district"],r["electorate"],r["number"]) for r in rows})==4
for r in rows:
    got=[c for d in a["districts"] if d["county"]==e["county"] and int(d["number"])==r["district"] and d["electorate"]==r["electorate"] for c in d["candidates"] if int(c[0])==r["number"] and c[1]==r["name"]]
    assert len(got)==1 and got[0][5] is r["elected_initial"] is True, r
print("4 initial-winner joins match; no vote, tenure, or post-election findings imported")
