#!/usr/bin/env python3
"""Reconcile the 2005 Pingtung township original returns; exclude dates of birth."""
import argparse
import csv
import hashlib
from html import unescape
import json
import re
import subprocess
from pathlib import Path
from collections import defaultdict

ap = argparse.ArgumentParser()
ap.add_argument("original", type=Path)
ap.add_argument("--repo", type=Path, default=Path.cwd())
ap.add_argument("--write", action="store_true")
ap.add_argument("--nccu", type=Path)
args = ap.parse_args()
here = Path(__file__).resolve().parent
sha = hashlib.sha256(args.original.read_bytes()).hexdigest()
assert sha == "cb52be46f21e12e3fe4fdb229e087717ac2436e4f290d8029350cd33162b2bdc"
pages = subprocess.check_output(["pdftotext","-layout",str(args.original),"-"], text=True).split("\f")
base = json.loads((args.repo/"assets/history-local-2005.json").read_text())
contests = {r["district_name_official"]: r for r in base["contests"]
            if r["election_id"] == "2005-township" and r["county_name"] == "屏东县"}
ids = {r["contest_id"]:n for n,r in contests.items()}
names = {n.replace("霧臺", "霧台"): n for n in contests}
names.update({n:n for n in contests})
candidates = {(ids[r["contest_id"]],int(r["ballot_number"])): r
              for r in base["candidacies"] if r["contest_id"] in ids}
roster, stats, diffs, rollup = [], [], [], []
totals, summary_votes, printed = {}, {}, {}
stats_fields = "valid_votes invalid_votes ballots_cast issued_not_cast issued unused registered_voters".split()

for p in (1,2):
    lines = pages[p-1].splitlines()
    for i,line in enumerate(lines):
        cells = line.split()
        if not cells or cells[0] not in names:
            continue
        raw_town = cells[0]
        town = names[raw_town]
        assert town not in totals and len(cells)==9, (p,line)
        values = list(map(lambda t:int(t.replace(",","")),cells[1:8]))
        a,b,c,d,e,f,g = values
        cv = [int(n.replace(",","")) for n in lines[i+1].split()]
        printed_names = lines[i-1].split()
        if town == "獅子鄉":
            assert printed_names[-2:] == ["呂","義"]
            printed_names = printed_names[:-2] + ["呂義"]
        assert len(cv) == len(printed_names) and sum(cv)==a and a+b==c and g>=c
        assert abs(100*c/g-float(cells[8]))<=.00501, (town,cells[8])
        for k,n in enumerate(printed_names,1):
            summary_votes[(town,k)] = (n,cv[k-1],p)
        for k,v in zip(stats_fields,values):
            if k in contests[town] and contests[town][k] != v:
                diffs.append([town,"",k,v,contests[town][k],p])
        for label,left,right in [("cast + issued_not_cast = issued",c+d,e),("issued + unused = registered",e+f,g)]:
            if left != right:
                rollup.append([town,p,label,left,right])
        totals[town] = a
        stats.append([town,raw_town,p,*values,cells[8]])

for p in range(3,8):
    town = None
    lines = pages[p-1].splitlines()
    for li,line in enumerate(lines):
        if not re.search(r"\b\d{3}/\d\d/\d\d\b",line):
            continue
        left,right = re.split(r"\b\d{3}/\d\d/\d\d\b",line,maxsplit=1)
        l = left.split()
        if l[0] in names:
            town = names[l.pop(0)]
        ballot = int(l.pop(0))
        sex = l.pop()
        name = "".join(l)
        r = right.split()
        elected = r.pop()
        raw_votes = r.pop()
        votes = int(raw_votes.replace(",",""))
        party = "".join(r)
        assert town is not None and sex in ("男","女") and elected in ("是","否")
        key = (town,ballot)
        assert key not in printed
        printed[key] = votes
        curr = candidates[key]
        paper_summary, summary_vote, summary_page = summary_votes[key]
        assert votes==summary_vote
        for k,v in [("candidate_name_official",name),("gender",sex),("party_name_official",party),("votes",votes),("elected_official",elected=="是")]:
            old = curr[k]
            if k=="party_name_official" and not v and old=="無":
                continue
            if v != old:
                diffs.append([town,ballot,k,v,old,p])
        if paper_summary!=name:
            diffs.append([town,ballot,"summary_name_vs_roster",paper_summary,name,f"{summary_page};{p}"])
        roster.append([town,ballot,name,sex,party,raw_votes,votes,elected,p])

assert len(contests)==len(totals)==33 and set(printed)==set(candidates)==set(summary_votes)
assert all(sum(v for (t,b),v in printed.items() if t==town)==n for town,n in totals.items())
assert sum(r[-2]=="是" for r in roster)==33
assert all(sum(r[-2]=="是" and r[0]==town for r in roster)==1 for town in totals)
town = None
station = 0
subtotals = {}
precincts = defaultdict(list)
for p in range(8,51):
    lines = pages[p-1].splitlines()
    for li,line in enumerate(lines):
        if m := re.fullmatch(r"\s*([^\d.]+?合\s*計)\s+([\d ,]+)\s*",line):
            town = names[re.sub(r"\s+","",m[1])[:-2]]
            subtotal = [int(x.replace(",","")) for x in m[2].split()]
            assert town not in subtotals
            subtotals[town] = (p,subtotal)
        if m := re.match(r"^\s*(\d+)\.",line):
            assert int(m[1]) == station+1, (p,m[1],station)
            station += 1
            cells = re.search(r"((?:\s+\d[\d,]*)+)\s*$",line)
            if not cells or len(cells[1].split()) != len(subtotals[town][1]):
                cells = re.fullmatch(r"\s*((?:\d[\d,]*\s+)*\d[\d,]*)\s*",lines[li+1])
            assert cells, (p,station,line)
            vals = [int(x.replace(",","")) for x in cells[1].split()]
            assert len(vals) == len(subtotals[town][1]), (p,station,vals,line)
            precincts[town].append((p,vals))
assert station==620 and set(subtotals)==set(totals)
station_rollups = []
for sr in stats:
    town, _, summary_page = sr[:3]
    subtotal_page, tally = subtotals[town]
    orig = [printed[(town,b)] for b in range(1,len(tally)-6)] + sr[3:10]
    assert len(tally) == len(orig)
    batch = precincts[town]
    pg_range = f"{batch[0][0]}-{batch[-1][0]}"
    cols = [f"candidate_{i}_votes" for i in range(1,len(tally)-6)] + stats_fields
    for col,a,paper,prec in zip(cols,orig,tally,map(sum,zip(*(r for _,r in batch)))):
        station_rollups.append([town,col,a,paper,prec,summary_page,subtotal_page,pg_range,len(batch)])

def out(name, fields, data):
    with (here/name).open("w" if args.write else "r",encoding="utf-8",newline="") as fh:
        if args.write:
            w = csv.writer(fh,lineterminator="\n")
            w.writerow(fields)
            w.writerows(data)
        else:
            assert list(csv.reader(fh)) == [fields,*[[str(v) for v in r] for r in data]]
out("town-statistics.csv",["town","printed_town","pdf_page",*stats_fields,"printed_turnout_pct"],stats)
out("candidate-roster.csv","town ballot_number printed_name gender printed_recommendation raw_votes votes elected pdf_page".split(),roster)
out("differences.csv","town ballot_number field printed comparison pdf_page".split(),diffs)
out("accounting-anomalies.csv","town pdf_page relation calculated printed".split(),rollup)
out("precinct-rollups.csv","town field original_summary printed_subtotal summed_precincts summary_pdf_page subtotal_pdf_page precinct_pdf_pages precinct_count".split(),station_rollups)
print("precinct deltas",*[r for r in station_rollups if len(set(r[2:5]))>1],sep="\n")
if args.nccu:
    evidence_bytes = args.nccu.read_bytes()
    assert hashlib.sha256(evidence_bytes).hexdigest() == "2043b97fb84faaab33488a8ae35d1e6f74fe0ebf704b9320e4da8ee1624c8465"
    neighborhood_row = re.search(r'<tr>[^<]*<td[^>]*>\s*屏東縣瑪家鄉</a></td><td[^>]*><a\s+href="[^"]*">胡國輝</a></td>(.*?)</tr>',unescape(evidence_bytes.decode()))
    assert neighborhood_row and [v.strip() for v in re.findall(r"<td[^>]*>([^<]+)</td>",neighborhood_row[1])][0:5:4] == ["02","1118"]
print(len(roster),len(stats),sum(bool(r[4]) for r in roster),"recommended")
print(*diffs, *rollup,sep="\n")
