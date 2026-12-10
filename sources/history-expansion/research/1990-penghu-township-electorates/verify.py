#!/usr/bin/env python3
"""Usage: python verify.py BASELINE.json JAN17.jpg JAN23.jpg"""
import hashlib
import json
import sys
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
b = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
assert (b["election_date"], b["county"], b["nature"]) == (e["election_date"], e["county"], e["nature"])
for key, path in zip(("electorates", "turnout"), sys.argv[2:], strict=True):
    assert hashlib.sha256(Path(path).read_bytes()).hexdigest() == e["sources"][key]["sha256"]
data = {r["town"]: r for r in b["districts_and_towns"] if r["office"] == "township"}
assert len(data) == 6 and sum(len(r["candidates"]) for r in data.values()) == 13
valid = {k: sum(c["votes"] for c in v["candidates"]) for k, v in data.items()}
assert all(n == data[k]["sum_candidate_votes"] for k, n in valid.items())
records = {r["town"]: r for r in e["records"]}
assert len(records) == len(e["records"]) == 4
digit = dict(zip("〇一二三四五六七八九", "0123456789"))
for k, r in records.items():
    assert r["field"] == "registered_voters" and r["old_value"] is None
    assert int("".join(digit[c] for c in r["raw"])) == r["new_value"]
    if k is not None:
        assert data[k]["registered_voters"] is None and r["new_value"] >= valid[k]
total = records[None]["new_value"]
assert total != e["comparison"]["council_registered_county_not_for_township"]
assert total >= sum(valid.values())
assert total - sum(records[k]["new_value"] for k in records if k is not None) >= sum(v for k, v in valid.items() if k not in records)
print(f"4 electorate observations; 6 towns / 13 candidates, {sum(valid.values()):,} summed votes; both image checksums match")
