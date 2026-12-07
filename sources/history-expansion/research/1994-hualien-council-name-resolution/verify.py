"""Reproduce the 1994 Hualien D5 name comparison without modifying production."""
import argparse
import hashlib
import json
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]
parser = argparse.ArgumentParser()
parser.add_argument("--originals", type=Path)
args = parser.parse_args()
e = json.loads((here / "evidence.json").read_text())
requirements = json.loads((root / "config/election-data-requirements.json").read_text())
assert e["date"] >= requirements["cutoffInclusive"]
baseline = json.loads((root / "assets/history-local-1994-council.json").read_text())
[d] = [d for d in baseline["districts"] if (d["county"], d["number"]) == (e["county"], e["district"])]
[c] = [r for r in d["candidates"] if r[0] == e["ballotNumberExisting"]]
assert c[1] == e["existing"] == e["suggested"] == "曾玉霞" and c[5] is True
assert sum(r[2] for r in d["candidates"]) == d["valid_votes"]
assert sum(r[5] is True for r in d["candidates"]) == d["seats"]
assert d["valid_votes"] + d["invalid_votes"] == d["ballots_cast"] <= d["registered_voters"]
assert [(r["printedPage"], r["nameRaw"]) for r in e["sources"]] == [
    (9, e["suggested"]), (23, e["suggested"]), (19, e["variant"])
]
if args.originals:
    for s in e["sources"]:
        assert hashlib.sha256((args.originals / s["scan"]).read_bytes()).hexdigest() == s["sha256"]
print("Hualien D5: 3 source spellings compared; 6 candidates, 6128 valid votes, 2 winning seats reconcile.")
