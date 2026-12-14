#!/usr/bin/env python3
"""Usage: python verify.py candidate-return-tables.json map193.jpg b0017_215.jpg b0216_374.jpg"""
import hashlib
import json
import sys
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
b = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
assert (b["election_date"], b["county"], b["nature"]) == (e["election_date"], e["county"], e["nature"])
for source, path in zip(("xiyu", "wangan", "qimei"), sys.argv[2:], strict=True):
    assert hashlib.sha256(Path(path).read_bytes()).hexdigest() == e["sources"][source]["sha256"]
holders = {i["town"]: i for i in e["officeholders"]}
date = e["election_date"]
assert all(o["term_start"] <= date < o["successor_start"] for o in holders.values())
assert all(date <= o.get("explicit_term_end", date) for o in holders.values())
base = {(d["town"], c["ballot_number"]): c for d in b["districts_and_towns"] if d["office"] == "township" and d["town"] in holders for c in d["candidates"]}
assert set(base) == {(r["town"], r["ballot_number"]) for r in e["records"]} and len(base) == len(e["records"]) == 5
for r in e["records"]:
    c = base[(r["town"], r["ballot_number"])]
    assert c["candidate_name"] == r["candidate"] and c["incumbent_at_election"] is r["old_value"] is None
    assert r["new_value"] == (r["candidate"] == holders[r["town"]]["name"])
assert sum(r["new_value"] for r in e["records"]) == 1
print("5 unique candidates across 3 townships; 1 incumbent and 4 non-incumbents; 3 image hashes checked")
