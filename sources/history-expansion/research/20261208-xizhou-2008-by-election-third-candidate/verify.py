"""Check new research and original file fingerprints against latest main."""
from pathlib import Path
import argparse
import hashlib
import json
import subprocess

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("repo", type=Path)
p.add_argument("--ref", default="origin/main")
p.add_argument("--originals", type=Path)
args = p.parse_args()
evidence = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
data = json.loads(subprocess.check_output(
    ["git", "-C", str(args.repo), "show", f"{args.ref}:assets/history-by-elections.json"]
))
contest, = [r for r in data["contests"] if r["id"] == evidence["contestId"]]
assert contest["date"] == evidence["date"] and contest["office"] == "township"
old = contest["partial_candidate_returns"]
assert old["expectedCandidates"] == evidence["candidateCountInOfficialMinutes"]
assert {r["name"] for r in old["rows"]} == {"呂炉山", "林連堂"}, "Recheck overlap with main"
winner, = [r for r in old["rows"] if r["elected"] is True]
assert winner["votes"] == 5331
new, = evidence["delta"]
assert new["name"] == "江淑芬"
assert new["gender"] == "女"
assert all(new[field] is None for field in ("number", "party", "votes", "elected", "incumbent"))
assert evidence["turnout"] is None and evidence["rosterComplete"] is False
if args.originals:
    for source in evidence["sources"]:
        raw = (args.originals / source["file"]).read_bytes()
        assert hashlib.sha256(raw).hexdigest() == source["sha256"], source["file"]
    print(f'PASS: {len(evidence["sources"])} original-file hashes')
print("PASS: research row is new against main; no invented 2008 registration or ballot values.")
