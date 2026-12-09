#!/usr/bin/env python3
"""Check the research data against an unchanged 1998 main snapshot."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("assets", type=Path, help="Directory containing the two 1998 asset JSONs")
p.add_argument("--source-dir", type=Path, help="Optional saved image, HTML and mislabeled PDF")
a = p.parse_args()
def read(path):
    return json.loads(path.read_text(encoding="utf-8"))
e = read(Path(__file__).with_name("evidence.json"))
asset = read(a.assets / "history-local-1998.json")
town = read(a.assets / "history-council-town-1998.json")
contests = {z["contest_id"]: z for z in asset["contests"]}
result = {z["contest_id"]: z["rows"] for z in town["contests"]}
lien = e["findings"]["lien"]
assert len({x["contestId"] for x in lien}) == 4
assert len({n for x in lien for n in x["electedNames"]}) == 9
for x in lien:
    k = x["contestId"]
    actual = contests[k]
    assert actual["election_date"] == e["electionDate"]
    assert actual["scope_names"] == [x["scope"]]
    assert x["ndcScope"] != x["scope"]
    assert actual["seats"] == len(x["electedNames"])
    assert actual["valid_votes"] == x["valid_votes"]
    assert {row["town"] for row in result[k]} == {x["scope"]}
    assert sum(row["votes"] for row in result[k]) == x["valid_votes"]
    names = {c["candidate_name_official"] for c in asset["candidacies"]
             if c["contest_id"] == k and c["elected_official"]}
    assert names == set(x["electedNames"])
assert sum(x["valid_votes"] for x in lien) == 4688
h = e["findings"]["hualien"]
sums = Counter()
for row in result[h["contestId"]]:
    sums[row["town"]] += row["votes"]
assert set(sums) == set(h["historicalScope"])
assert sum(sums.values()) == h["valid_votes"] == contests[h["contestId"]]["valid_votes"]
assert sums["万荣乡"] == h["wanrongVoteSum"] == 39
c = e["findings"]["candidateCorrection"]
old = next(x for x in asset["candidacies"] if x["candidacy_id"] == c["candidateId"])
assert old["candidate_name_official"] == c["candidateName"]
assert old[c["field"]] is c["mainValue"] is False and c["suggestedValue"] is True
if a.source_dir:
    for key, name in [("lienCouncil", "lienc.html"), ("lienMap", "lien-scope.jpg"),
                      ("wrongAttachment", "lien-mislabeled.pdf")]:
        assert sha256((a.source_dir / name).read_bytes()).hexdigest() == e["sources"][key]["rawSha256"]
    html = (a.source_dir / "lienc.html").read_text(encoding="utf-8")
    assert "競選連任議員者，由議長或副議長主持。現在請上屆議長陳振清先生上台主持。" in html
print("Passed: four Lienchiang districts, nine elected names, 4,688 votes; Hualien D6 8,273 incl. Wanrong 39; one explicit incumbent correction")
