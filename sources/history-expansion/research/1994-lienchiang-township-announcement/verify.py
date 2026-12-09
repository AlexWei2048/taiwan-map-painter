from pathlib import Path
import hashlib
import json
import sys

evidence = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
root = Path(sys.argv[1])
pdf = Path(sys.argv[2])
assert hashlib.sha256(pdf.read_bytes()).hexdigest() == evidence["source"]["sha256"]
asset = json.loads((root / evidence["baseline_path"]).read_text(encoding="utf-8"))
rows = evidence["rows"]
keys = {row["candidacy_id"] for row in rows}
assert len(rows) == len(keys) == 4
prefix = "1994-township:连江县:regional:"
stored = {row["candidacy_id"]: row for row in asset["candidacies"]
          if row["candidacy_id"].startswith(prefix) and row["elected_official"] is True}
assert set(stored) == keys
for row in rows:
    original = stored[row["candidacy_id"]]
    assert original["candidate_name_official"] == row["name"]
    assert original["elected_official"] is row["reported_elected"]
    assert original["incumbent_at_election"] is row["baseline_incumbent"]
    assert row["votes_in_source"] is None
print("PDF SHA-256 verified; 4 winner names and incumbency values match; no votes transcribed.")
