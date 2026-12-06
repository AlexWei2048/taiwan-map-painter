"""Build and verify the town table from the 175 transcribed official precinct rows."""
import argparse
import csv
import hashlib
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]
parser = argparse.ArgumentParser()
parser.add_argument("--original", type=Path)
parser.add_argument("--print-town-csv", action="store_true")
args = parser.parse_args()
ev = json.loads((here / "source.json").read_text())
cid = ev["contest_id"]
if args.original:
    with args.original.open("rb") as f:
        assert hashlib.file_digest(f, "sha256").hexdigest() == ev["sha256"]


def read(path, key):
    return json.loads((root / path).read_text())[key]


with (here / "precinct-transcription.csv").open(newline="", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))
assert len(rows) == len({r["precinct_id"] for r in rows}) == 175
assert Counter(int(r["pdf_page"]) for r in rows) == {336:22,337:27,338:27,339:26,340:27,341:28,342:18}
vals = ("ballot_1_votes", "ballot_2_votes", "ballot_3_votes", "invalid_votes", "registered_voters")
fields = (*vals, "valid_votes", "ballots_cast")
groups = defaultdict(Counter)
pages = defaultdict(set)
for r in rows:
    p = int(r["pdf_page"])
    assert p - 6 == int(r["printed_page"])
    v = {k: int(r[k]) for k in vals}
    assert min(v.values()) >= 0
    v["valid_votes"] = sum(v[k] for k in vals[:3])
    v["ballots_cast"] = v["valid_votes"] + v["invalid_votes"]
    assert v["ballots_cast"] <= v["registered_voters"]
    groups[r["town"]].update(v)
    pages[r["town"]].add(p)
assert len(groups) == 18
total = {k: sum(g[k] for g in groups.values()) for k in fields}
assert total == ev["districtTotals"]
contest = next(c for c in read("assets/history-local-2005.json", "contests") if c["contest_id"] == cid)
assert set(contest["scope_names"]) == groups.keys()
for k in ("valid_votes", "invalid_votes", "ballots_cast", "registered_voters"):
    assert contest[k] == total[k]
crosswalk = next(c for c in read("sources/history-2005-indigenous-town-code-reconciliation.json", "contests")
                 if c["contest_id"] == cid)["mappings"]
old = next(c for c in read("assets/history-council-town-2005.json", "contests") if c["contest_id"] == cid)["rows"]
old_by_town = defaultdict(dict)
for r in old:
    old_by_town[r["town"]][int(r["ballot_number"])] = r["votes"]
assert {m["town"] for m in crosswalk} == groups.keys()
assert len(crosswalk) == len(old_by_town) == 18
diff = 0
for m in crosswalk:
    t = m["town"]
    v = {int(r["ballot_number"]): r["votes"] for r in m["candidate_rows"]}
    assert v == old_by_town[m["original_town"]] == {i: groups[t][vals[i-1]] for i in range(1, 4)}, t
    assert m["profile"] == {k: groups[t][k] for k in fields[3:]}, t
    diff += sum(v[i] != old_by_town[t][i] for i in v)
assert sum(sum(old_by_town[t].values()) != groups[t]["valid_votes"] for t in groups) == 14
assert diff == ev["unmappedVoteCellsDiffer"], diff
if args.print_town_csv:
    w = csv.writer(sys.stdout, lineterminator="\n")
    w.writerow(("town", *fields, "pdf_pages"))
    for t, g in groups.items():
        w.writerow((t, *(g[k] for k in fields), "|".join(map(str, sorted(pages[t])))))
else:
    print(f"175 precincts; 18 towns; 54 corrected vote cells and 72 profile fields verified; {diff} raw-name vote cells differ")
    with (here / "town-returns.csv").open(newline="", encoding="utf-8") as f:
        published = list(csv.DictReader(f))
    assert len(published) == len(groups)
    for r in published:
        assert groups[r["town"]] == {k: int(r[k]) for k in fields}
        assert pages[r["town"]] == set(map(int, r["pdf_pages"].split("|")))
