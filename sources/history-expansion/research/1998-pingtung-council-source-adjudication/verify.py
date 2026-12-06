#!/usr/bin/env python3
"""Verify NCCU's 16 district and 133 candidacy records; exclude birth data."""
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
    assert hashlib.sha256(data).hexdigest() == source["nccu"][key]["sha256"], key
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
base = load("assets/history-local-1998.json")
contests = {r["district_number"]: r for r in base["contests"]
            if r["election_id"] == "1998-council" and r["county_name"] == "屏东县"}
ids = {r["contest_id"]: d for d,r in contests.items()}
profiles = {ids[r["contest_id"]]: {t["official_town"]: t for t in r["town_profiles"]}
            for r in load("sources/history-council-town-profiles-1998.json")["contests"]
            if r["contest_id"] in ids}
cands = {(ids[r["contest_id"]], int(r["ballot_number"])): r for r in base["candidacies"]
         if r["contest_id"] in ids}
f = ["registered_voters", "ballots_cast", "valid_votes", "invalid_votes"]
dout, tout, cout, diffs = [], [], [], []
dvalues = {}
for row in rows("nccu.html"):
    if row[0] not in label:
        continue
    d = label[row[0]]
    assert len(row) == 15
    v = [int(row[i]) for i in (2,9,10,11)]
    assert v[1] == v[2] + v[3] and v[0] >= v[1]
    assert v == [contests[d][k] for k in f], (d, v)
    dvalues[d] = v
    dout.append([d, row[0], *v])
assert len(dout) == len(dvalues) == 16

for d in (8,9):
    prefix = list(label)[d-1]
    batch = {}
    for row in rows(f"d{d}.html"):
        if not row[0].startswith(prefix) or row[0] == prefix:
            continue
        assert len(row) == 6, row
        name = row[0][len(prefix):]
        v = [0 if k == "--" else int(k) for k in row[1:5]]
        # The NCCU dash is the printed zero code here only when the other three
        # counts and the existing source row reconcile. Preserve its position.
        raw_dashes = "|".join(k for k, raw in zip(f, row[1:5]) if raw == "--")
        assert v[1] == v[2] + v[3] and v[0] >= v[1]
        assert v == [profiles[d][name][k] for k in f], (d,name,v)
        batch[name] = v
        tout.append([d,name,*v,raw_dashes])
    assert set(batch) == set(profiles[d]), (d,set(batch)^set(profiles[d]))
    assert [sum(v[i] for v in batch.values()) for i in range(4)] == dvalues[d]
seen = set()
for row in rows("candidates.html"):
    if row[0] not in label:
        continue
    assert len(row) == 10, row
    district, name, ballot, sex, _birth, party, votes, share, elected, incumbent = row
    key = (label[district],int(ballot))
    assert key not in seen
    seen.add(key)
    cur = cands[key]
    nccu = [name, {"M":"男","F":"女"}[sex], party, int(votes), {"Y":True,"N":False}[elected], {"Y":True,"N":False}[incumbent]]
    for field, v in zip(["candidate_name_official","gender","party_name_official","votes","elected_official","incumbent_at_election"], nccu):
        old = cur[field]
        if field == "party_name_official" and old in ("無","無黨籍","無黨籍及未經政黨推薦") and v == "無黨籍及未經政黨推薦":
            continue
        if old != v:
            diffs.append([*key, field, v, old])
    cout.append([*key,name,sex,party,int(votes),share,elected,incumbent])
assert seen == set(cands) and len(seen) == 133, len(seen)
export("district-returns.csv", ["district","nccu_name",*f], dout)
export("district-8-9-town-returns.csv", ["district","nccu_town",*f,"nccu_printed_dash_fields"], tout)
export("candidacies.csv", "district ballot_number nccu_name sex printed_recommendation votes printed_share elected incumbent".split(), cout)
export("additional-differences.csv", "district ballot_number field nccu existing".split(), diffs)
print(f"{len(dout)} districts; {len(tout)} town reporting groups; {len(cout)} candidacies; differences: {diffs}")

with (here / "resolutions.csv").open(newline="") as src:
    decisions = list(csv.DictReader(src))
assert len(decisions) == 10
for r in decisions:
    d = int(r["district"])
    f_name = r["field"]
    if f_name == "registered_voters":
        if r["scope"] == "總計":
            v = dvalues[d][0]
        else:
            v, = [x[2] for x in tout if x[:2] == [d,r["scope"]]]
    else:
        v, = [x[2] for x in cout if x[:2] == [d,int(r["ballot_number"])]]
    assert str(v) == r["nccu"] == r["main"] and r["paper"] != r["nccu"]
    assert r["recommendation"] == "retain_current"
