"""Run with PDFs (pdftotext required) or check the extraction against the current repo."""
import argparse
import csv
import hashlib
import io
import json
import re
import subprocess
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]
ev = json.loads((here / "source.json").read_text())
cli = argparse.ArgumentParser()
cli.add_argument("--towns", type=Path)
cli.add_argument("--precincts", type=Path)
cli.add_argument("--register", type=Path)
cli.add_argument("--extract", action="store_true")
opts = cli.parse_args()
starts = [1,28,48,86,127,156,180,197,219,251,281,308,339,365,397,432,446,455]
names = "太保市 鹿草鄉 水上鄉 民雄鄉 新港鄉 大林鎮 溪口鄉 梅山鄉 朴子市 六腳鄉 東石鄉 布袋鎮 義竹鄉 中埔鄉 竹崎鄉 番路鄉 大埔鄉 阿里山鄉".split()
zh = str.maketrans("鄉鎮腳東義", "乡镇脚东义")
fields = ("ballot_1_votes","ballot_2_votes","valid_votes","invalid_votes","ballots_cast",
          "issued_not_cast","issued_ballots","unused_ballots","registered_voters")
headers = ("town","town_official","pdf_page",*fields,"turnout_percent_as_printed")
for path,key in [(opts.towns,"townPdf"), (opts.precincts,"precinctPdf"), (opts.register,"registerPdf")]:
    if path:
        with path.open("rb") as f:
            assert hashlib.file_digest(f, "sha256").hexdigest() == ev[key]["sha256"]


def page_lines(path):
    for page, chars in enumerate(subprocess.check_output(
            ["pdftotext","-layout",str(path),"-"], text=True).split("\f"), 1):
        for line in chars.splitlines():
            yield page, line.split()


def ints(tokens):
    return [int(s.replace(",","")) for s in tokens]


if opts.towns:
    batch = []
    for page, parts in page_lines(opts.towns):
        if parts and parts[0] in names:
            assert len(parts) == 11
            name, *counts, rate = parts
            batch.append((name.translate(zh), name, page, *ints(counts), rate))
    assert [r[1] for r in batch] == names
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(headers)
    writer.writerows(batch)
    if opts.extract:
        (here / "town-returns.csv").write_text(buf.getvalue(), encoding="utf-8")
    else:
        assert (here / "town-returns.csv").read_text() == buf.getvalue()
with (here / "town-returns.csv").open(encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
assert len(rows) == 18
assert [r["town_official"] for r in rows] == names
vals = {r["town"]: [int(r[k]) for k in fields] for r in rows}
for r in rows:
    a,b,v,i,c,u,e,n,reg = vals[r["town"]]
    assert a+b == v and v+i == c and c+u == e and e+n == reg
    assert (100*Decimal(c)/reg).quantize(Decimal(".01"), rounding=ROUND_HALF_UP) == Decimal(r["turnout_percent_as_printed"])
assert [sum(x[k] for x in vals.values()) for k in range(len(fields))] == ev["countyTotals"]
if opts.precincts:
    seen = set()
    agg = defaultdict(lambda: [0]*9)
    continued = False
    for page, parts in page_lines(opts.precincts):
        if parts and parts[0] == "231" and len(parts) < 10:
            continued = True
            continue
        if continued:
            assert len(parts) == 9 and parts[0].startswith("1-4")
            parts = ["231", *parts]
            continued = False
        if len(parts) < 10:
            continue
        if parts[0].isdigit():
            idx = int(parts[0])
        elif parts[1].isdigit():
            idx = int(parts[1])
        else:
            continue
        assert 1 <= idx <= 467 and idx not in seen, (page, parts)
        seen.add(idx)
        v = ints(parts[-8:])
        assert v[0]+v[1]==v[2] and v[2]+v[3]==v[4] and v[4]+v[5]==v[6], (page, idx)
        name = names[max(i for i,x in enumerate(starts) if x<=idx)].translate(zh)
        for i,x in enumerate([*v,v[6]+v[7]]):
            agg[name][i] += x
    assert seen == set(range(1,468)), sorted(set(range(1,468))-seen)
    assert agg == vals, {k:(agg[k],v) for k,v in vals.items() if agg[k]!=v}
db = json.loads((root / "assets/history-local-2005.json").read_text())
candidate_fields = {r["ballot_number"]:r for r in db["candidacies"] if r["contest_id"]==ev["contest_id"]}
for c in ev["candidates"]:
    assert all(candidate_fields[c["ballot_number"]][k]==v for k,v in c.items())
contest = next(c for c in db["contests"] if c["contest_id"]==ev["contest_id"])
assert contest["election_date"]==ev["actualElectionDate"] and contest["seats"]==1
points = {(r["town"],r["number"]):r["votes"] for r in db["rows"] if r["county"]=="嘉义县" and r["type"]=="mayor" and r["level"]=="town"}
profiles = {r["town"]:r for r in db["townProfiles"] if r["county"]=="嘉义县" and r["office"]=="mayor"}
assert len(points)==36 and set(profiles)==set(vals)
for name, values in vals.items():
    a,b,v,i,c,u,e,n,reg = values
    assert points[name,"1"]==a and points[name,"2"]==b
    for k in ("valid_votes","invalid_votes","ballots_cast","registered_voters"):
        assert profiles[name][k]==values[fields.index(k)]
        assert contest[k]==ev["countyTotals"][fields.index(k)]
print("18 towns; 36 candidate vote counts and 72 mandatory statistics verified" +
      ("; 467 original precinct rows reconcile" if opts.precincts else ""))
