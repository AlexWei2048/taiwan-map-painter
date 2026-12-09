"""Run verify.py against the pinned or refreshed main runtime asset and the source scan."""
import argparse
import hashlib
import json
from pathlib import Path

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("asset", type=Path)
    ap.add_argument("scan", type=Path)
    args = ap.parse_args()
    ev = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
    base = json.loads(args.asset.read_text(encoding="utf-8"))
    assert hashlib.sha256(args.scan.read_bytes()).hexdigest() == ev["source"]["sha256"]
    rows = ev["records"]
    assert len(rows) == len({r["contest_id"] for r in rows}) == len({r["task_id"] for r in rows}) == 6
    assert sum(r["registered_voters"] for r in rows) == ev["county_registered_voters_printed"] == ev["existing_county_crosscheck"]["county_registered_voters_printed"]
    contests = {r["contest_id"]: r for r in base["contests"]}
    for r in rows:
        original = contests[r["contest_id"]]
        assert original["registered_voters"] is None, f"Already filled: {r['contest_id']}"
        assert 0 < original["valid_votes"] <= r["registered_voters"]
    print("6 unique pending electorates; source SHA-256 and 64,068 total verified.")

if __name__ == "__main__":
    main()
