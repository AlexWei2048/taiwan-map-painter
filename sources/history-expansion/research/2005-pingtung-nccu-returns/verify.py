#!/usr/bin/env python3
"""Verify NCCU turnout and candidate details; omit personal birth data."""
import argparse
import csv
import hashlib
import json
import re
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

nums = "一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六".split()
label = {f"屏東縣第{n}選區": i for i,n in enumerate(nums, 1)}
base = load("assets/history-local-2005.json")
contests = {r["district_number"]: r for r in base["contests"]
            if r["election_id"] == "2005-council" and r["county_name"] == "屏东县"}
ids = {r["contest_id"]: d for d,r in contests.items()}
profiles = {ids[r["contest_id"]]: {t["official_town"]: t for t in r["town_profiles"]}
            for r in load("sources/history-council-town-profiles-2005.json")["contests"]
            if r["contest_id"] in ids}
cands = {(ids[r["contest_id"]], int(r["ballot_number"])): r for r in base["candidacies"]
         if r["contest_id"] in ids}
f = ["registered_voters", "ballots_cast", "valid_votes", "invalid_votes"]
dout, tout, cout, diffs, checks = [], [], [], [], []
dvalues = {}
from collections import Counter
valid_sums = Counter()
winner_counts = Counter()

def compare(d, scope, obs, exp, keys):
    for k, v, old in zip(keys, obs, exp):
        if v != old:
            diffs.append([d,scope,k,v,old])

for row in rows("districts.html"):
    if row[0] not in label:
        continue
    d = label[row[0]]
    assert len(row) == 15
    v = [int(row[i]) for i in (2,9,10,11)]
    assert v[1] == v[2] + v[3] and v[0] >= v[1]
    compare(d,row[0],v,[contests[d][k] for k in f],f)
    dvalues[d] = v
    dout.append([d,row[0],*v,int(row[3]),int(row[6])])
assert len(dout) == len(dvalues) == 16

for d in range(1,17):
    prefix = list(label)[d-1]
    batch = {}
    for row in rows(f"d{d}.html"):
        if not row[0].startswith(prefix) or row[0] == prefix:
            continue
        assert len(row) == 6, row
        name = row[0][len(prefix):]
        # Preserve the printed dash positions; compare zero only as a
        # separate normalized interpretation, not an imputed number.
        v = [0 if k == "--" else int(k) for k in row[1:5]]
        raw_dashes = "|".join(k for k, raw in zip(f,row[1:5]) if raw == "--")
        assert v[1] == v[2]+v[3] and v[0] >= v[1], (d,name,v)
        old = profiles[d].get(name)
        if old:
            compare(d,name,v,[old[k] for k in f],f)
        else:
            diffs.append([d,name,"reporting_scope_absent_from_vetted_source","present","absent"])
        assert name not in batch
        batch[name] = v
        tout.append([d,name,*v,raw_dashes])
    for k in sorted(set(profiles[d])-set(batch)):
        diffs.append([d,k,"reporting_scope_absent_from_nccu","absent","present"])
    checks.append([d,len(batch),len(profiles[d]),*[sum(v[i] for v in batch.values())-dvalues[d][i] for i in range(4)]])

seen = set()
for row in rows("candidates.html"):
    if row[0] not in label:
        continue
    assert len(row) == 10, row
    district, name, ballot, sex, _birth, party, votes, share, elected, incumbent = row
    d = label[district]
    key = (d,int(ballot))
    assert key not in seen
    seen.add(key)
    cur = cands[key]
    nccu = [name, {"M":"男","F":"女"}[sex], party, int(votes), {"Y":True,"N":False}[elected], {"Y":True,"N":False}[incumbent]]
    for field, v in zip(["candidate_name_official","gender","party_name_official","votes","elected_official","incumbent_at_election"], nccu):
        old = cur[field]
        if field == "party_name_official":
            if old in ("無","無黨籍","無黨籍及未經政黨推薦") and v == "無黨籍及未經政黨推薦":
                continue
            if old.replace("臺","台") == v.replace("臺","台"):
                continue
        if old != v:
            diffs.append([d,f"ballot {key[1]}",field,v,old])
    assert abs(float(share.rstrip("%")) - 100 * int(votes) / dvalues[d][2]) <= 0.00501, (key,share)
    valid_sums[d] += int(votes)
    winner_counts[d] += elected == "Y"
    cout.append([*key,name,sex,party,int(votes),share,elected,incumbent])
assert seen == set(cands) and len(seen) == 93
assert all(valid_sums[d]==v[2] for d,v in dvalues.items())
assert all(winner_counts[d]==w==contests[d]["seats"] for d,_,_,_,_,_,_,w in dout)
assert all(sum(k[0]==d for k in seen)==n for d,_,_,_,_,_,n,_ in dout)
export("districts.csv", ["district","nccu_name",*f,"candidate_count","winner_count"], dout)
export("towns.csv", ["district","nccu_town",*f,"nccu_printed_dash_fields"], tout)
export("candidates.csv", "district ballot_number nccu_name sex printed_recommendation votes printed_share elected incumbent".split(), cout)
export("differences.csv", "district scope field nccu existing".split(), diffs)
export("town-sum-delta.csv", ["district","nccu_town_groups","existing_town_groups", *f],checks)
print(f"{len(dout)} districts; {len(tout)} town reporting groups; {len(cout)} candidacies; differences:",*diffs,sep="\n")
print("nonzero town rollup differences:",[r for r in checks if any(r[3:])])
