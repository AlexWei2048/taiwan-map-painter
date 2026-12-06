"""Check keyed archival candidate rows against a fresh repository snapshot."""
import argparse
import collections
import csv
import hashlib
import json
import re
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--repo", type=Path, default=Path.cwd())
parser.add_argument("--minutes", type=Path, help="Optional copy of CEC minutes PDF")
args = parser.parse_args()
here = Path(__file__).resolve().parent
evidence = json.loads((here / "evidence.json").read_text())
asset = json.loads((args.repo / "assets/history-local-2005.json").read_text())
by_num = {x["district_number"]: x for x in asset["contests"] if
          x["election_id"] == "2005-council" and x["county_name"] == "宜兰县"}
assert set(by_num) == set(range(1, 13))
districts = {v["contest_id"]: k for k, v in by_num.items()}
cand = {(districts[x["contest_id"]], int(x["ballot_number"])): x for x in
        asset["candidacies"] if x["contest_id"] in districts}
with (here / "candidate-returns.csv").open(newline="") as f:
    rows = list(csv.DictReader(f))
group = collections.defaultdict(list)
keys = set()
for r in rows:
    d, n = int(r["district"]), int(r["ballot_number"])
    assert (d, n) not in keys, (d, n)
    keys.add((d, n))
    x = cand[d, n]
    raw_party = re.sub(r"\s+", "", r["party_recommendation_raw"]) or "無"
    assert (r["candidate_name_original"], r["gender"], raw_party,
            int(r["votes"]), r["elected_at_return"] == "true") == (
                x["candidate_name_official"], x["gender"], x["party_name_official"],
                x["votes"], x["elected_official"]), (r, x)
    group[d].append(x)
assert len(rows) == len(cand) == len(keys) == 57
for d, x in by_num.items():
    assert sum(r["votes"] for r in group[d]) == x["valid_votes"], d
    assert sum(r["elected_official"] for r in group[d]) == x["seats"], d
for scope in evidence["scope"]:
    d = scope["district"]
    assert sorted(scope["towns_project"]) == sorted(by_num[d]["scope_names"]), d
    assert scope["electorate"] == by_num[d]["electorate"], d
if args.minutes:
    proof = evidence["sources"]["district8_cec_confirmation"]
    assert hashlib.sha256(args.minutes.read_bytes()).hexdigest() == proof["sha256"]
    page = subprocess.check_output(["pdftotext", "-f", "4", "-l", "4",
                                    "-layout", str(args.minutes), "-"], text=True)
    roster = {}
    for line in page.splitlines():
        m = re.match(r"\s*[1-5]\s+(\d+)\s+([\u4e00-\u9fff ]+?)\s+([\d,]+)\s+([是否])\s*$", line)
        if m:
            n, name, votes, elected = m.groups()
            roster[int(n)] = (name.replace(" ", ""), int(votes.replace(",", "")), elected == "是")
    assert len(roster) == 5
    for n, expected in roster.items():
        x = cand[8, n]
        assert (x["candidate_name_official"], x["votes"], x["elected_official"]) == expected
assert sum(x["elected_official"] for x in cand.values()) == 34
assert sum(x["votes"] for x in cand.values()) == 233505
print("57 candidates / 34 original winners / 233,505 votes / 12 district and scope matches")
