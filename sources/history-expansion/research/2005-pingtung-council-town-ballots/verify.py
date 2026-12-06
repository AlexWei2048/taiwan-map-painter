#!/usr/bin/env python3
"""Verify 2005 Pingtung council town candidate vote evidence."""
import argparse
import csv
import hashlib
import json
from html import unescape
from html.parser import HTMLParser
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("inputs", type=Path, help="Directory with four NCCU HTML responses")
ap.add_argument("--repo", type=Path, default=Path.cwd())
ap.add_argument("--write", action="store_true")
args = ap.parse_args()
here = Path(__file__).resolve().parent

class Table(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows, self.row, self.cell = [], [], None

    def handle_starttag(self, tag, attrs):
        if tag in ("td", "tr"):
            self.close_cell()
        if tag == "tr":
            self.close_row()
        if tag == "td":
            self.cell = []

    def handle_endtag(self, tag):
        if tag in ("td", "tr", "table"):
            self.close_cell()
        if tag in ("tr", "table"):
            self.close_row()

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)

    def close_cell(self):
        if self.cell is not None:
            self.row.append(" ".join("".join(self.cell).split()))
            self.cell = None

    def close_row(self):
        if self.row:
            self.rows.append(self.row)
            self.row = []

def load(key):
    return json.loads((args.repo / key).read_text())

def rows(key):
    p = args.inputs / key
    data = p.read_bytes()
    source = json.loads((here / "source.json").read_text())
    assert hashlib.sha256(data).hexdigest() == source[key]["sha256"], key
    assert "中華民國94年12月03日" in unescape(data.decode("utf-8-sig")), key
    h = Table()
    h.feed(data.decode("utf-8-sig"))
    return h.rows

def export(name, fields, data):
    with (here / name).open("w" if args.write else "r", encoding="utf-8", newline="") as f:
        if args.write:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(fields)
            w.writerows(data)
        else:
            assert list(csv.reader(f)) == [fields, *[[str(x) for x in r] for r in data]], name

from collections import Counter
nums = "一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六".split()
local = load("assets/history-local-2005.json")
districts = {r["contest_id"]: r["district_number"] for r in local["contests"]
             if r["election_id"] == "2005-council" and r["county_name"] == "屏东县"}
candidate = {(districts[r["contest_id"]], int(r["ballot_number"])): r
             for r in local["candidacies"] if r["contest_id"] in districts}
base = {}
for contest in load("assets/history-council-town-2005.json")["contests"]:
    if contest["contest_id"] in districts:
        for r in contest["rows"]:
            key = (districts[contest["contest_id"]],r["town_official"],int(r["ballot_number"]))
            assert key not in base
            base[key] = r["votes"]
profile = {(districts[c["contest_id"]],t["official_town"]): t["valid_votes"]
           for c in load("sources/history-council-town-profiles-2005.json")["contests"]
           if c["contest_id"] in districts for t in c["town_profiles"]}

seen, data, diffs = set(), [], []
st, sc = Counter(), Counter()
for d, num in enumerate(nums,1):
    prefix = f"屏東縣第{num}選區"
    filename = f"d{d}.html"
    for row in rows(filename):
        if not row[0].startswith(prefix):
            continue
        assert len(row) == 5
        area, name, ballot, raw, pct = row
        town = area[len(prefix):]
        ballot = int(ballot)
        key = (d,town,ballot)
        assert key not in seen and len(town) > 0 and (d,ballot) in candidate
        seen.add(key)
        # Do not materialize a candidate's unpublished town cell as zero.
        if not raw.isdigit():
            diffs.append([*key,"printed_non_numeric",raw,base.get(key,"")])
            votes = ""
        else:
            votes = int(raw)
            st[(d,town)] += votes
            sc[(d,ballot)] += votes
            if base.get(key) != votes:
                diffs.append([*key,"votes_or_unmatched_town",votes,base.get(key,"")])
        data.append([*key,name,raw,votes,pct,filename])
for key in sorted(set(base) - seen):
    diffs.append([*key,"no_printed_cell","",base[key]])
town_validation = []
for d,town in sorted(set(profile) | set(st)):
    v = st.get((d,town))
    p = profile.get((d,town))
    town_validation.append([d,town,"" if v is None else v,"" if p is None else p,
                            "" if v is None or p is None else v-p])
candidate_validation = [[d,b,sc[(d,b)],r["votes"],sc[(d,b)]-r["votes"]]
                        for (d,b),r in sorted(candidate.items())]
assert len(data) == 480 and all(type(r[5]) is int for r in data) and sum(r[5] == 0 for r in data) == 15
assert not diffs and seen == set(base)
assert len(town_validation) == 99 and all(r[-1] == 0 for r in town_validation)
assert len(candidate_validation) == 93 and all(r[-1] == 0 for r in candidate_validation)
export("candidate-town-votes.csv", "district town nccu_ballot printed_name printed_votes numeric_votes printed_share source_file".split(), data)
export("differences.csv", "district town ballot_number field nccu existing".split(), diffs)
export("town-rollups.csv", "district town candidate_sum vetted_valid delta".split(),town_validation)
export("candidate-rollups.csv", "district ballot_number town_sum district_votes delta".split(),candidate_validation)
print(len(data),len(town_validation),len(candidate_validation), "numeric",sum(type(r[5]) is int for r in data))
print(*diffs,sep="\n")
print("town rollups with unexplained gaps:",[r for r in town_validation if r[-1] != 0])
print("candidate rollups with unexplained gaps:",[r for r in candidate_validation if r[-1] != 0])
