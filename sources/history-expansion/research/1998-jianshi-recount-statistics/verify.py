#!/usr/bin/env python3
"""Reconcile all original precinct numbers and the separate court recount version."""
import argparse
import csv
from hashlib import sha256
import json
from html import unescape
import re
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--repo", type=Path, default=Path("."))
parser.add_argument("--decision-html", type=Path)
args = parser.parse_args()
folder = Path(__file__).resolve().parent

def load(p):
    return json.loads(p.read_text(encoding="utf-8"))

e = load(folder / "evidence.json")
old = load(args.repo / e["existingRecountEvidence"])
db = load(args.repo / "assets/history-local-1998.json")
task_db = load(args.repo / "reports/backfill-task-library.json")
task = next(t for t in task_db["records"] if t["taskId"] == e["taskId"])
assert task["field"] == "source_conflict" and task["auditStatus"] == "conflict"
assert e["contestId"] == old["contestId"]
official = next(c for c in db["contests"] if c["contest_id"] == e["contestId"])
assert official["election_date"] == e["electionDate"]
with (folder / e["originalPrecinctEvidence"]["file"]).open(newline="", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))
assert [int(r["counting_station"]) for r in rows] == list(range(274, 286))
assert all(int(x) >= 0 for r in rows for x in r.values())
orig = [sum(int(r[f"ballot_{n}_votes"]) for r in rows) for n in (1, 2, 3)]
bad0 = sum(int(r["invalid_votes"]) for r in rows)
assert orig == [r["votes"] for r in old["original"]] == [1424, 935, 1422]
assert (sum(orig), bad0, sum(orig) + bad0) == (official["valid_votes"], official["invalid_votes"], official["ballots_cast"])
rec = e["judicialRecountTotals"]
trial = rec["trial"]
trial_votes = [trial[f"ballot{n}Votes"] for n in (1, 2, 3)]
delta = [rec["appealNewlyValidFromTrial"][str(n)] for n in (1, 2, 3)]
final = [v + d for v, d in zip(trial_votes, delta)]
assert final == [votes for _, votes in old["courtRevision"]["ballotVotes"]]
assert sum(trial_votes) + trial["invalidVotes"] == rec["ballotsCast"]
assert trial["invalidVotes"] - sum(delta) == rec["invalidVotes"]
assert sum(final) == rec["validVotes"]
assert rec["registeredVoters"] == official["registered_voters"]
assert rec["registeredVoters"] >= rec["ballotsCast"] == rec["validVotes"] + rec["invalidVotes"] == official["ballots_cast"]
assert rec["reproclamationDate"] is None and rec["reproclamationSource"] is None
if args.decision_html:
    assert sha256(args.decision_html.read_bytes()).hexdigest() == e["courtDecision"]["sourceSha256"]
    page = re.sub(r"<script\b.*?</script>", "", args.decision_html.read_text(encoding="utf-8"), flags=re.S)
    page = unescape(re.sub(r"<[^>]+>", "\n", page))
    line = next(line for line in page.splitlines() if "原得票數則分別" in line and "原無效票分別" in line)
    digits = str.maketrans("０一二三四五六七八九", "0123456789")
    vals = [int(word.translate(digits)) for word in re.findall(r"([０一二三四五六七八九]+)票\s*\(", line)]
    assert len(vals) == 48
    keys = ("ballot_1_votes", "ballot_3_votes", "ballot_2_votes", "invalid_votes")
    assert vals == [int(r[key]) for key in keys for r in rows]

print("PASS: 12 original counting stations / 48 transcribed cells; initial, trial and appeal counts reconcile; no reproclamation inferred")
