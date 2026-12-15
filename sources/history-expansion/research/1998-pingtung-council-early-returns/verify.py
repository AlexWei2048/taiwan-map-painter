"""Extract 1998 Pingtung council district/town subtotal sheets, matching split pages."""
import argparse
from collections import defaultdict, Counter
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument("pdf", type=Path)
parser.add_argument("--repo", type=Path, default=Path.cwd())
parser.add_argument("--write", action="store_true")
args = parser.parse_args()
assert hashlib.sha256(args.pdf.read_bytes()).hexdigest() == "b30d31febd12476cf290c9aaa6bb2d691f386073d7b5f61765a8d20d1382fdab"
pages = subprocess.check_output(["pdftotext", "-layout", str(args.pdf), "-"], text=True).split("\f")
assert len(pages) == 140
here = Path(__file__).resolve().parent
base = json.loads((args.repo / "assets/history-local-1998.json").read_text())
shard = json.loads((args.repo / "assets/history-council-town-1998.json").read_text())
profiles = json.loads((args.repo / "sources/history-council-town-profiles-1998.json").read_text())
profiles = {x["contest_id"]: {r["town"]: r for r in x["town_profiles"]} for x in profiles["contests"]}
districts = {r["district_number"]: r for r in base["contests"]
             if r["county_name"] == "屏东县" and r["election_id"] == "1998-council"}
ids = {r["contest_id"]: i for i, r in districts.items()}
candidates = defaultdict(dict)
lower = defaultdict(dict)
town_names = {}
for r in base["candidacies"]:
    if r["contest_id"] in ids:
        candidates[ids[r["contest_id"]]][int(r["ballot_number"])] = r
for s in shard["contests"]:
    if s["contest_id"] in ids:
        for r in s["rows"]:
            town_names[r["town_official"].replace("臺", "台")] = r["town"]
            lower[ids[s["contest_id"]]][(r["town"], int(r["ballot_number"]))] = r["votes"]

# First left and right subtotal pages, any single-town case, and first stats field
# on each right page. Right-side rows align positionally but also reconcile counts.
spec = {
    7:(68,69,"琉球鄉",3), 8:(70,85,None,5), 9:(100,103,None,5),
    10:(106,111,None,3), 11:(116,118,None,5), 12:(120,123,None,3),
    13:(126,129,None,5), 14:(132,133,None,5), 15:(134,136,None,6),
    16:(138,139,"霧臺鄉",5),
}
labels = ["valid", "invalid", "cast", "issued_not_cast", "issued", "unused", "registered"]
stats_rows, candidate_rows, diagnostics, names_diff, stats_diff, profile_diffs, missing_profiles = [], [], [], [], [], [], []
for district, (left_i, right_i, only_town, split) in spec.items():
    left = pages[left_i-1]
    right = pages[right_i-1]
    x = districts[district]
    yard = sorted(candidates[district])
    names = next(l.split()[1:] for l in left.splitlines() if l.strip().startswith("候選人姓名"))
    assert len(yard) == len(names), district
    for n, name in zip(yard, names):
        if name != candidates[district][n]["candidate_name_official"]:
            names_diff.append((district, n, name, candidates[district][n]["candidate_name_official"], left_i))
    rightrows = []
    for ln in right.splitlines():
        ln = ln.strip()
        if re.fullmatch(r"[\d ]+", ln):
            r = [int(v) for v in ln.split()]
            if len(r) == 7 - split:
                rightrows.append(r)
    local = []
    for ln in left.splitlines():
        ln = ln.strip()
        if m := re.fullmatch(r"(?:總計|(\d+)\s+([\u3400-\u9fff]+[市鎮鄉]))\s+([\d ]+)", ln):
            ordinal, town, values = m.groups()
            if only_town and ordinal:
                continue
            v = list(map(int, values.split()))
            assert len(v) == len(yard) + split, (district, m.groups(), v)
            if ordinal:
                assert int(ordinal) == len(local), (district, ln)
            local.append((town, v))
            if only_town:
                break
        elif not ln and local:
            break
    assert len(local) > 1 or only_town, district
    assert len(rightrows) >= len(local), (district, rightrows)
    votes_full, stats_full = {}, {}
    for (town, lvals), rvals in zip(local, rightrows):
        who = town or only_town or "總計"
        votev = lvals[:len(yard)]
        stat = dict(zip(labels, lvals[len(yard):] + rvals))
        assert sum(votev) == stat["valid"], (district, who, votev, stat)
        assert stat["valid"] + stat["invalid"] == stat["cast"], (district, who, stat)
        assert stat["cast"] + stat["issued_not_cast"] == stat["issued"], (district, who, stat)
        assert stat["issued"] + stat["unused"] == stat["registered"], (district, who, stat)
        votes_full[who] = votev
        stats_full[who] = stat
        stats_rows.append((district, who, *[stat[k] for k in labels], left_i, right_i))
    summary = only_town or "總計"
    for key, column in (("valid", "valid_votes"), ("invalid", "invalid_votes"), ("cast", "ballots_cast"),
                        ("registered", "registered_voters")):
        if stats_full[summary][key] != x[column]:
            stats_diff.append((district, column, stats_full[summary][key], x[column], left_i, right_i))
    assert [candidates[district][n]["votes"] for n in yard] == votes_full[summary], district
    if not only_town:
        for column in labels:
            assert sum(row[column] for town,row in stats_full.items() if town != summary) == stats_full[summary][column]
        for i,v in enumerate(votes_full[summary]):
            assert sum(row[i] for town,row in votes_full.items() if town != summary) == v
    observed = {}
    for town, votev in votes_full.items():
        if town == "總計":
            continue
        assert town.replace("臺", "台") in town_names, (district, town)
        name = town_names[town.replace("臺", "台")]
        current = profiles.get(x["contest_id"], {}).get(name)
        if not current:
            missing_profiles.append((district, name, left_i, right_i))
        else:
            for raw, field in (("valid", "valid_votes"), ("invalid", "invalid_votes"),
                               ("cast", "ballots_cast"), ("registered", "registered_voters")):
                if current.get(field) != stats_full[town][raw]:
                    profile_diffs.append((district, name, field, stats_full[town][raw], current.get(field), left_i, right_i))
        for n, count in zip(yard, votev):
            observed[name,n] = count
            candidate_rows.append((district, town, n, count, left_i))
    assert set(observed) == set(lower[district]), (district, observed.keys() ^ lower[district].keys())
    for key,v in observed.items():
        existing = lower[district][key]
        if v != existing:
            diagnostics.append((district, *key, v, existing))
    print(district, len(observed), len(stats_full))
for f,h,rows in [
    ("town-and-district-statistics.csv","district,reporting_scope_as_printed,valid,invalid,ballots_cast,issued_not_cast,issued,unused,registered_voters,left_pdf_page,right_pdf_page",stats_rows),
    ("town-candidate-returns.csv","district,town_original,ballot_number,votes,pdf_page",candidate_rows),
    ("town-profile-missing.csv","district,town,left_pdf_page,right_pdf_page",missing_profiles),
    ("town-profile-differences.csv","district,town,field,official,vetted_source_profile,left_pdf_page,right_pdf_page",profile_diffs),
    ("district-statistics-differences.csv","district,field,official_table,existing,left_pdf_page,right_pdf_page",stats_diff),
    ("name-variants.csv","district,ballot_number,official_table_name,existing_name,pdf_page",names_diff),
    ("vote-discrepancies.csv","district,town_project,ballot_number,official_votes,existing_votes",diagnostics),
]:
    if args.write:
        with (here/f).open("w", newline="") as out:
            w = csv.writer(out, lineterminator="\n")
            w.writerow(h.split(","))
            w.writerows(rows)
    else:
        with (here/f).open(newline="") as inp:
            assert list(csv.reader(inp))[1:] == [list(map(str, v)) for v in rows]
print(len(stats_rows), len(candidate_rows), len(diagnostics))
print(diagnostics[:20], names_diff, stats_diff, profile_diffs, missing_profiles)
