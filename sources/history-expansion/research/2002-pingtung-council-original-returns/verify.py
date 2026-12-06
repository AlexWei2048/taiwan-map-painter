"""Validate transcribed 2002 Pingtung council districts 1–6 from split original PDF."""
import argparse
from collections import defaultdict
import csv
import hashlib
import html
import json
from pathlib import Path
import re
import subprocess

ap = argparse.ArgumentParser()
ap.add_argument("pdf", type=Path)
ap.add_argument("--repo", type=Path, default=Path.cwd())
ap.add_argument("--write", action="store_true")
ap.add_argument("--nccu-html", type=Path)
args = ap.parse_args()
here = Path(__file__).resolve().parent
assert hashlib.sha256(args.pdf.read_bytes()).hexdigest() == "97e50e866f22d9f1466ad94c54fd21a3802cf34b8edd74becb01248eae0631a3"
pages = subprocess.check_output(["pdftotext", "-layout", str(args.pdf), "-"], text=True).split("\f")
assert len(pages) == 135

def read(relative):
    return json.loads((args.repo / relative).read_text())
base = read("assets/history-local-2002.json")
profiles = {x["contest_id"]: {r["town"]: r for r in x["town_profiles"]}
            for x in read("sources/history-council-town-profiles-2002.json")["contests"]}
specs = {x["district_number"]: x for x in base["contests"]
         if x["election_id"] == "2002-council" and x["county_name"] == "屏东县"}
ids = {specs[i]["contest_id"]: i for i in range(1, 17)}
cand = defaultdict(dict)
low = defaultdict(dict)
town_map = {}
for c in base["candidacies"]:
    if c["contest_id"] in ids:
        cand[ids[c["contest_id"]]][int(c["ballot_number"])] = c
for s in read("assets/history-council-town-2002.json")["contests"]:
    if s["contest_id"] in ids:
        for r in s["rows"]:
            low[ids[s["contest_id"]]][(r["town"], int(r["ballot_number"]))] = r["votes"]
            town_map[r["town_official"].replace("臺", "台")] = r["town"]

# Left-to-right ranges. Each phase is (PDF page, candidate count, stats count).
parts = {
    1: [(1,6,0),(4,9,0),(7,9,0),(10,9,0),(13,1,7)],
    2: [(16,7,0),(20,9,0),(24,1,7)],
    3: [(28,7,0),(32,9,0),(36,7,2),(40,0,5)],
    4: [(44,7,0),(47,5,4),(50,0,3)],
    5: [(53,7,0),(55,0,7)],
    6: [(57,4,3),(59,0,4)],
    7: [(61,2,3),(62,0,4)],
    8: [(63,2,5),(78,0,2)],
    9: [(93,1,5),(96,0,2)],
    10: [(99,2,5),(104,0,2)],
    11: [(109,3,4),(112,0,3)],
    12: [(115,2,5),(118,0,2)],
    13: [(121,1,5),(124,0,2)],
    14: [(127,1,5),(128,0,2)],
    15: [(129,3,4),(131,0,3)],
    16: [(133,5,2),(134,0,5)],
}
fields = ("valid_votes", "invalid_votes", "ballots_cast", "issued_not_cast",
          "issued", "unused", "registered_voters")
candidate_rows, stats, differences, internal, station_sums = [], [], [], [], []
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
    if d == 8:
        # The first summary sheet line-wraps the name around numerical row 26.
        i = ll.index("三地門")
        assert ll[i+1].split()[0] == "26" and ll[i+2] == "鄉"
        ll[i:i+3] = ["26 三地門鄉 " + ll[i+1].split(maxsplit=1)[1]]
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
        for check, obtained, printed in (
            ("candidate sum",sum(votes),detail["valid_votes"]),
            ("valid + invalid",detail["valid_votes"]+detail["invalid_votes"],detail["ballots_cast"]),
            ("cast + issued not cast",detail["ballots_cast"]+detail["issued_not_cast"],detail["issued"]),
            ("issued + unused",detail["issued"]+detail["unused"],detail["registered_voters"]),
        ):
            if obtained != printed:
                internal.append((d,town,check,obtained,printed,pgs))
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
                prior_town = "地门乡" if d == 9 and proj == "三地门乡" else proj
                if prior_town != proj and i == 0:
                    differences.append(("town_name",d,proj,"",proj,prior_town,pgs))
                key = prior_town,number
                assert key not in observed, (d,key)
                observed.add(key)
                candidate_rows.append((d,town,number,name,vote,str(pg)))
                if vote != low[d].get(key):
                    differences.append(("town_votes",d,proj,number,vote,low[d].get(key),str(pg)))
        for field in ("valid_votes","invalid_votes","ballots_cast","registered_voters"):
            if row_idx == 0 and detail[field] != spec[field]:
                differences.append((field,d,"總計","",detail[field],spec[field],pgs))
            if proj:
                prior_town = "地门乡" if d == 9 and proj == "三地门乡" else proj
                comparison = profile.get(prior_town,{}).get(field)
                if detail[field] != comparison:
                    differences.append((field,d,proj,"",detail[field],comparison,pgs))
    for proj, n in sorted(set(low[d])-observed):
        differences.append(("unprinted_town_vote",d,proj,n,"",low[d][proj,n],pgs))
    if len(towns) > 1:
        for j,v in enumerate(row_matrix[0]):
            if sum(r[j] for r in row_matrix[1:]) != v:
                col = str(cids[j]) if j < len(cids) else fields[j-len(cids)]
                internal.append((d,"總計","sum of town rows " + col,sum(r[j] for r in row_matrix[1:]),v,pgs))
    print(d, len(cids), len(observed), len(towns) - (len(towns)>1))

# Rightmost district-1 segment reports candidate #34 and all accounting columns
# on three pages. The leading row is the district subtotal, not a station.
station_data = []
for page_no in (13,14,15):
    rows = [[int(x) for x in l.split()] for l in pieces(page_no) if n_re.fullmatch(l)]
    assert all(len(row) == 8 for row in rows)
    if page_no == 13:
        expected_summary, *rows = rows
    station_data.extend((page_no,r) for r in rows)
left_ids = []
for pn in (1, 2, 3):
    for line in pieces(pn):
        m = re.match(r"^[^\d]+?(\d+)\s+(?:\d+\s+){5}\d+\s*$", line)
        if m and int(m[1]) == len(left_ids)+1:
            left_ids.append(int(m[1]))
assert left_ids == list(range(1,116)) and len(station_data) == len(left_ids)
for j, name in enumerate(["candidate_34_votes", *fields]):
    subtotal = sum(r[j] for _,r in station_data)
    station_sums.append((name, subtotal, expected_summary[j], "13,14,15"))
for i,(page_no,v) in enumerate(station_data):
    _,valid,inv,cast,not_cast,issued,unused,registered = v
    if valid + inv != cast or cast + not_cast != issued or issued + unused != registered:
        internal.append((1, f"station {i+1}", "station printed columns", json.dumps(v), "", str(page_no)))

for name, headers, rows in [
    ("district-town-statistics.csv","district,reporting_scope,valid_votes,invalid_votes,ballots_cast,issued_not_cast,issued,unused,registered_voters,pdf_pages",stats),
    ("town-candidate-votes.csv","district,town,ballot_number,printed_name,votes,pdf_page",candidate_rows),
    ("district1-precinct-sums.csv","field,sum_of_printed_precinct_cells,printed_district_total,pdf_pages",station_sums),
    ("internal-arithmetic.csv","district,scope,calculation,calculated,printed,pdf_pages",internal),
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
print(*differences, *internal, *station_sums, sep="\n")

if args.nccu_html:
    raw = args.nccu_html.read_text(encoding="utf-8-sig", errors="replace")
    nccu = []
    rx = r"<td[^>]*>\s*<a[^>]*>\s*([^<]+)</a></td>((?:<td[^>]*>[^<]+</td>){14})"
    for name, result in re.findall(rx, raw):
        name = html.unescape(name)
        if not (name.startswith("屏東縣") and name.endswith("選區")):
            continue
        cells = re.findall(r"<td[^>]*>([^<]+)</td>", result)
        num = len(nccu) + 1
        a = specs[num]
        normalized = tuple(map(int,(cells[1],cells[8],cells[9],cells[10])))
        assert normalized == tuple(a[k] for k in ("registered_voters","ballots_cast","valid_votes","invalid_votes")), (num, name, normalized)
        nccu.append((num,name,*normalized))
    assert len(nccu) == 16
    path = here / "nccu-district-statistics.csv"
    if args.write:
        with path.open("w", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(["district","name","registered","cast","valid","invalid"])
            w.writerows(nccu)
    else:
        with path.open(newline="") as f:
            assert list(csv.reader(f))[1:] == [list(map(str,r)) for r in nccu]
    print("NCCU district statistics: 16 rows match current; district 1 registered 151,532")
