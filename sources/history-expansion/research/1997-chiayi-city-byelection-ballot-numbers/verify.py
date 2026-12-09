"""Verify election bulletin SHA-256 and exact pre-import candidate keys."""
from pathlib import Path
import hashlib
import json
import sys

evidence = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
asset = json.loads((Path(sys.argv[1]) / evidence["asset"]).read_text(encoding="utf-8"))
assert hashlib.sha256(Path(sys.argv[2]).read_bytes()).hexdigest() == evidence["source"]["sha256"]
matches = [c for c in asset["contests"] if c["id"] == evidence["contest_id"]]
assert len(matches) == 1 and matches[0]["date"] == evidence["date"]
originals = {c["name"]: c for c in matches[0]["candidates"]}
rows = evidence["rows"]
assert set(originals) == {row["name"] for row in rows}
assert len(rows) == len(originals) == 2 and {r["number"] for r in rows} == {1, 2}
for row in rows:
    original = originals[row["name"]]
    assert original["number"] is None
    assert original["votes"] == row["existing_votes"]
    assert original["elected"] is row["existing_elected"]
    assert original["party"] == row["party"] and original["gender"] == row["gender"]
print("Bulletin SHA-256 verified; 2 unique ballot numbers absent on baseline; 114417 existing candidate votes unchanged.")
assert sum(row["existing_votes"] for row in rows) == 114417
