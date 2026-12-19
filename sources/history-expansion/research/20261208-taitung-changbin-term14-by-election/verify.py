"""Check against an up-to-date git checkout (or FETCH_HEAD), without touching production."""
import argparse
import json
from pathlib import Path
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("repo", type=Path)
parser.add_argument("--ref", default="origin/main")
args = parser.parse_args()
root = Path(__file__).resolve().parent
lead = json.loads((root / "evidence.json").read_text(encoding="utf-8"))


def read(path):
    return json.loads(subprocess.check_output(
        ["git", "-C", str(args.repo), "show", f"{args.ref}:{path}"]
    ))


assert lead["productionImportAllowed"] is False
assert not lead["candidateRows"]
assert all(lead[key] is None for key in ("pollDate", "turnout", "formalWinner", "formalParty"))
assert lead["pollDateAfter"] < lead["reportedAsPastBy"]
for anchor in lead["mainAnchors"]:
    data = read(anchor["path"])
    contests = [r for r in data["contests"] if r["contest_id"] == anchor["contestId"]]
    assert len(contests) == 1 and contests[0]["election_date"] == anchor["date"], anchor
    rows = [r for r in data["candidacies"] if r["contest_id"] == anchor["contestId"]
            and r["candidate_name_official"] == anchor["officialName"]]
    assert len(rows) == 1, anchor
    key = "elected" if "elected" in anchor else "incumbent"
    field = "elected_official" if key == "elected" else "incumbent_at_election"
    assert rows[0][field] is anchor[key], anchor
matches = [r["id"] for r in read("assets/history-by-elections.json")["contests"]
           if r["office"] == "township"
           and any(x in str(r["district"]) for x in ("長濱", "长滨"))]
assert not matches, f"Possible catalog overlap: {matches}"
print("PASS: two regular-election anchors; no Changbin township by-election in main; no premature import fields.")
