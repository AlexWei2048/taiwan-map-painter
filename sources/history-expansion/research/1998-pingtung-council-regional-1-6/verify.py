"""Validate transcribed 1998 Pingtung council districts 1–6 from split original PDF."""
import argparse
from collections import defaultdict
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess

ap = argparse.ArgumentParser()
ap.add_argument("pdf", type=Path)
ap.add_argument("--repo", type=Path, default=Path.cwd())
ap.add_argument("--write", action="store_true")
args = ap.parse_args()
here = Path(__file__).resolve().parent
assert hashlib.sha256(args.pdf.read_bytes()).hexdigest() == "b30d31febd12476cf290c9aaa6bb2d691f386073d7b5f61765a8d20d1382fdab"
pages = subprocess.check_output(["pdftotext", "-layout", str(args.pdf), "-"], text=True).split("\f")
assert len(pages) == 140

def read(relative):
    return json.loads((args.repo / relative).read_text())
base = read("assets/history-local-1998.json")
profiles = {x["contest_id"]: {r["town"]: r for r in x["town_profiles"]}
            for x in read("sources/history-council-town-profiles-1998.json")["contests"]}
specs = {x["district_number"]: x for x in base["contests"]
         if x["election_id"] == "1998-council" and x["county_name"] == "屏东县"}
ids = {specs[i]["contest_id"]: i for i in range(1, 7)}
cand = defaultdict(dict)
low = defaultdict(dict)
town_map = {}
for c in base["candidacies"]:
    if c["contest_id"] in ids:
        cand[ids[c["contest_id"]]][int(c["ballot_number"])] = c
for s in read("assets/history-council-town-1998.json")["contests"]:
    if s["contest_id"] in ids:
        for r in s["rows"]:
            low[ids[s["contest_id"]]][(r["town"], int(r["ballot_number"]))] = r["votes"]
            town_map[r["town_official"].replace("臺", "台")] = r["town"]

# Left-to-right ranges. Each phase is (PDF page, candidate count, stats count).
parts = {
    1: [(1,6,0),(4,9,0),(7,9,0),(10,9,0),(13,6,3),(16,0,4)],
    2: [(19,7,0),(23,9,0),(27,3,6),(31,0,1)],
    3: [(35,7,0),(39,9,0),(43,9,0),(47,0,7)],
    4: [(51,7,0),(54,6,3),(57,0,4)],
    5: [(60,7,0),(62,0,7)],
    6: [(64,6,1),(66,0,6)],
}
fields = ("valid_votes", "invalid_votes", "ballots_cast", "issued_not_cast",
          "issued", "unused", "registered_voters")
candidate_rows, stats, differences = [], [], []
n_re = re.compile(r"^[\d\s]+$")
town_re = re.compile(r"^(\d+)\s+([\u3400-\u9fff]+[市鎮鄉])\s+([\d\s]+)$")

def pieces(n):
    return [l.strip() for l in pages[n-1].splitlines() if l.strip()]

for d, layout in parts.items():
    cids = sorted(cand[d])
    assert cids == list(range(1, sum(k for _, k, _ in layout)+1))
    assert len(cids) == len(cand[d])
    n, first_names, first_stats = layout[0]
    ll = pieces(n)
    idx = next(i for i,l in enumerate(ll) if l.startswith("總計"))
    towns = ["總計"]
    row_matrix = [list(map(int, ll[idx].split()[1:]))]
    assert len(row_matrix[0]) == first_names + first_stats
    name_list = next(l.split()[1:] for l in ll if l.startswith("候選人姓名"))
    assert len(name_list) == first_names
    for line in ll[idx+1:]:
        if not (h := town_re.fullmatch(line)):
            break
        i,t,v = h.groups()
        assert int(i) == len(towns)
        towns.append(t)
        row_matrix.append(list(map(int, v.split())))
    names_with_pages = [(m,n) for m in name_list]
    for pg, nn, ns in layout[1:]:
        lns = pieces(pg)
        if nn:
            # Candidate numbers and names are the first two rows, possibly after the date.
            h_i = next(i for i,l in enumerate(lns)
                       if l.split()[0].isdigit() and int(l.split()[0]) == len(names_with_pages)+1)
            assert list(map(int, lns[h_i].split()[:nn])) == list(
                range(len(names_with_pages)+1, len(names_with_pages)+nn+1)), (d, pg)
            names = lns[h_i+1].split()
            assert len(names) == nn, (d, pg, names)
            names_with_pages.extend((name,pg) for name in names)
            after = lns[h_i+2:]
        else:
            after = lns[next(i for i,l in enumerate(lns) if "選舉人數" in l)+1:]
        rows = []
        for ln in after:
            if n_re.fullmatch(ln):
                cols = [int(v) for v in ln.split()]
                assert len(cols) == nn+ns, (d, pg, ln)
                rows.append(cols)
                if len(rows) == len(towns):
                    break
        assert len(rows) == len(towns), (d, pg, len(rows))
        for k,r in enumerate(rows):
            row_matrix[k].extend(r)
    assert len(names_with_pages) == len(cids)
    spec = specs[d]
    assert sum(ns for _,_,ns in layout) == len(fields)
    profile = profiles.get(spec["contest_id"], {})
    observed = set()
    pgs = ",".join(str(pg) for pg,_,_ in layout)
    for row_idx,(town, vals) in enumerate(zip(towns, row_matrix)):
        assert len(vals) == len(cids) + len(fields)
        votes, detail = vals[:len(cids)], dict(zip(fields, vals[len(cids):]))
        assert sum(votes) == detail["valid_votes"], (d, town, "vote balance")
        assert detail["valid_votes"] + detail["invalid_votes"] == detail["ballots_cast"], (d,town)
        assert detail["ballots_cast"] + detail["issued_not_cast"] == detail["issued"], (d,town)
        assert detail["issued"] + detail["unused"] == detail["registered_voters"], (d,town)
        if len(towns) == 1:
            town = next(iter({s for s,_ in low[d]}))
            proj = town
        else:
            proj = town_map.get(town.replace("臺","台")) if row_idx else None
            if row_idx:
                assert proj
        stats.append((d, town, *detail.values(), pgs))
        for i,vote in enumerate(votes):
            number = cids[i]
            name, pg = names_with_pages[i]
            official = cand[d][number]["candidate_name_official"]
            if row_idx == 0 and name != official:
                differences.append(("candidate_name",d,"總計",number,name,official,str(pg)))
            if row_idx == 0 and vote != cand[d][number]["votes"]:
                differences.append(("district_votes",d,"總計",number,vote,cand[d][number]["votes"],str(pg)))
            if proj:
                key = proj,number
                assert key not in observed and key in low[d], (d, key)
                observed.add(key)
                candidate_rows.append((d,town,number,name,vote,str(pg)))
                if vote != low[d][key]:
                    differences.append(("town_votes",d,proj,number,vote,low[d][key],str(pg)))
        for field in ("valid_votes","invalid_votes","ballots_cast","registered_voters"):
            if row_idx == 0 and detail[field] != spec[field]:
                differences.append((field,d,"總計","",detail[field],spec[field],pgs))
            if proj:
                comparison = profile.get(proj,{}).get(field)
                if detail[field] != comparison:
                    differences.append((field,d,proj,"",detail[field],comparison,pgs))
    assert observed == set(low[d]), (d, observed ^ set(low[d]))
    if len(towns) > 1:
        for j,v in enumerate(row_matrix[0]):
            assert sum(r[j] for r in row_matrix[1:]) == v, (d,j,v)
    print(d, len(cids), len(observed), len(towns) - (len(towns)>1))

for name, headers, rows in [
    ("district-town-statistics.csv","district,reporting_scope,valid_votes,invalid_votes,ballots_cast,issued_not_cast,issued,unused,registered_voters,pdf_pages",stats),
    ("town-candidate-votes.csv","district,town,ballot_number,printed_name,votes,pdf_page",candidate_rows),
    ("differences.csv","field,district,reporting_scope,ballot_number,original,existing,pdf_pages",differences),
]:
    if args.write:
        with (here/name).open("w", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(headers.split(","))
            w.writerows(rows)
    else:
        with (here/name).open(newline="") as f:
            assert list(csv.reader(f))[1:] == [[str(v) if v is not None else "" for v in r] for r in rows]
print(len(candidate_rows), len(stats), len(differences))
print(*differences, sep="\n")
