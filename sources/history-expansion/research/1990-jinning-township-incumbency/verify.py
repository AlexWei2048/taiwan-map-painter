"""Verify source fingerprints, date normalization and candidate match."""
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
import sys

e = json.loads(Path(__file__).with_name("evidence.json").read_text("utf-8"))
baseline, *pdfs = [Path(a) for a in sys.argv[1:]]
assert len(pdfs) == 3
for src, p in zip(e["sources"].values(), pdfs):
    assert sha256(p.read_bytes()).hexdigest() == src["sha256"]
b = json.loads(baseline.read_text("utf-8"))
row, = e["rows"]
w, = [w for w in b["regular"]["winners"] if
      w["district"] == row["district"] and w["name"] == row["name"]]
assert b["regular"]["date"] == e["date"] and w["votes"] == row["existingVotes"]
assert w["incumbent"] is row["oldValue"] is None
assert all(r["district"] != row["district"] for r in b["incumbencyReview"]["rows"])
for t in row["terms"]:
    for field, raw in zip(("from", "through"), t["raw"].split("～")):
        y, m, d = map(int, raw.split("."))
        assert date(y + 1911, m, d).isoformat() == t[field]
first, second = row["terms"]
assert first["from"] <= e["date"] <= first["through"] < second["from"]
assert row["newValue"] is True and e["retained"][0]["incumbent_at_election"] is None
print("3 source hashes, baseline null, date conversion and in-office interval verified")
