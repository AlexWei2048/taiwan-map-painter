"""Verify the source fingerprints and confirm the single candidate gap in main."""
from pathlib import Path
import hashlib
import json
import sys

d = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
asset, news, report = map(Path, sys.argv[1:])
for path, source in zip((news, report), d["sources"][:2], strict=True):
    assert hashlib.sha256(path.read_bytes()).hexdigest() == source["sha256"]
rows = [r for r in json.loads(asset.read_text(encoding="utf-8"))["candidacies"] if r["candidacy_id"] == d["candidate_id"]]
assert len(rows) == 1
r = rows[0]
assert r["candidate_name_official"] == d["candidate_name_official"]
assert r["contest_id"] == d["contest_id"]
assert int(r["ballot_number"]) == d["ballot_number_as_printed"]
assert r["votes"] == d["votes_as_printed"]
assert r["gender"] is None
print("Two original fingerprints and one unresolved candidate field verified.")
