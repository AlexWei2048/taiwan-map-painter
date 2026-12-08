"""Run from the repository root: python verify.py Taipei-election-record.pdf."""
import hashlib
import json
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

COUNTY = "台北市"
FIELDS = ("valid", "invalid", "cast", "issued_not_cast", "issued", "unused", "registered")
SHA = "87923cf4b3d00fd9703e93b183949ae4d341adb430512713a52ae0d2077c8a02"
PARTIES = "小民参政欧巴桑联盟 台湾绿党 台湾双语无法党 台湾基进 中华统一促进党 民主进步党 制度救世岛 时代力量 中国国民党 司法改革党 新党 台湾民众党 台湾维新 亲民党 人民最大党 台湾团结联盟".split()
pdf = Path(sys.argv[1])
assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SHA
pages = {}
for a, b in [(441, 441), (546, 557), (672, 675), (924, 925)]:
    txt = subprocess.check_output(["pdftotext", "-f", str(a), "-l", str(b), "-layout", str(pdf), "-"], text=True)
    pages.update(enumerate(txt.split("\f")[:b-a+1], a))

def read(name):
    return json.loads(Path(f"assets/history-{name}-2024.json").read_text())

lrows = read("legislative")["rows"]
turn = read("legislative-turnout")["ballots"]
p = read("president")
p_county, = (c for c in p["contests"] if c["county_name"] == COUNTY)
p_stats = {r["town"]: r for r in p["townProfiles"] if r["county"] == COUNTY}
core = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes")
normalize = str.maketrans("區萬華內義", "区万华内义")
towns = turn["regional"]["town"][COUNTY]
split = defaultdict(list)

def read_page(n):
    out = {}
    for line in pages[n].splitlines():
        vals = line.split()
        if vals[:2] == ["總", "計"]:
            town, vals = "-", vals[2:]
        elif vals and vals[0].translate(normalize) in towns:
            town, vals = vals[0].translate(normalize), vals[1:]
        else:
            continue
        if vals and all(re.fullmatch(r"[\d,]+(?:\.\d+)?", v) for v in vals):
            assert town not in out
            out[town] = vals
    return out

def ints(v):
    return [int(x.replace(",", "")) for x in v]

def add(vectors):
    return list(map(sum, zip(*vectors)))

def grouped(ballot, d, vp, sp):
    district_name = f"{COUNTY}第{d:02d}选区" if d else None
    vote, stat = read_page(vp), read_page(sp)
    assert vote and vote.keys() == stat.keys()
    group = []
    for town, row in stat.items():
        n = ints(row[-8:-1])
        v = ints(vote[town][:-8] if vp == sp else vote[town])
        if ballot == "party":
            v += ints(row[:-8])
        valid, invalid, cast, issued_not_cast, issued, unused, registered = n
        assert valid == sum(v) and cast == valid + invalid and issued == cast + issued_not_cast and registered == issued + unused
        is_total = town == "-"
        value = [registered, cast, valid, invalid]
        if ballot == "president":
            reference = [((p_county if is_total else p_stats[town])[f]) for f in core]
            rows = p["rows"]
        else:
            t = turn[ballot]
            if is_total:
                reference = t["district"][COUNTY][str(d)] if d else t["county"][COUNTY]
            elif d:
                split[town].append((d, value))
                reference = None
            else:
                reference = t["town"][COUNTY][town]
            rows = lrows
        if reference is not None:
            assert value == reference, (ballot, d, town, value, reference)
        level = ("district" if d else "county") if is_total else "town"
        relevant = [r for r in rows if r["county"] == COUNTY and r["level"] == level
                    and r["electorate"] == ("regional" if ballot == "president" else ballot)
                    and (is_total or r["town"] == town) and (not d or r["district"] == district_name)]
        indexed = {(r["party"] if ballot == "party" else int(r["number"])): r["votes"] for r in relevant}
        expected = dict(zip(PARTIES if ballot == "party" else range(1, len(v)+1), v))
        assert len(indexed) == len(relevant) and indexed == expected, (ballot, d, town, indexed, expected)
        group.append(dict(town=town, votes=v, statistics=n))
    total, = [r for r in group if r["town"] == "-"]
    for key in ("votes", "statistics"):
        assert add(r[key] for r in group if r["town"] != "-") == total[key]
    return dict(ballot=ballot, district=d, votePdfPage=vp, statisticsPdfPage=sp, rows=group)

groups = [grouped("regional", i, v, s) for i, (v, s) in enumerate(
    [(546,547),(548,548),(549,550),(551,551),(552,553),(554,554),(555,555),(556,557)], 1)]
groups += [grouped(name, None, v, s) for name, v, s in [
    ("president",441,441),("plains",672,673),("mountain",674,675),("party",924,925)]]
assert set(split) == set(towns)
for town, parts in split.items():
    assert add(v for d, v in parts) == towns[town]
assert add(turn["regional"]["district"][COUNTY].values()) == turn["regional"]["county"][COUNTY]
new = [{"town":town,"district":d,"registered_cast_valid_invalid":v}
       for town, parts in split.items() if len(parts) > 1 for d, v in parts]
assert {(r["town"],r["district"]) for r in new} == {
    ("士林区",1),("士林区",2),("松山区",3),("松山区",7),("中正区",5),("中正区",8)}
result = {"article":"https://web.cec.gov.tw/mect/article/44163",
    "pdf":"https://web.cec.gov.tw/api/file/9667278e-089f-4d14-b3a9-ad2dafc6114d.pdf",
    "sha256":SHA,"retrievedOn":"2026-12-07","electionDate":"2024-01-13",
    "county":COUNTY,"statisticsFields":FIELDS,"partiesInBallotOrder":PARTIES,
    "taskIds":["9734db890b8ab9a2b1f9947e","ab690082de043fddf0b1ae11","1d423716a08e4fc0c67da3a7","77acea66abf069d1e5c7f300"],
    "groups":groups,"newRegionalTurnoutSplits":new}
render = json.dumps(result, ensure_ascii=False, indent=2)
print(re.sub(r'(?m)^ {8}\{\n {10}"town":.*?^ {8}\}',
             lambda m: " " * 8 + json.dumps(json.loads(m[0]), ensure_ascii=False),
             render, flags=re.S))
