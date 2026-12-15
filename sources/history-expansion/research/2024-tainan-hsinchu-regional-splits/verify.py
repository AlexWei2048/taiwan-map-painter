"""Reproduce the research JSON from the CEC archive: python verify.py votedata.zip."""
import csv
import hashlib
import io
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path
from zipfile import ZipFile

BASE = "votedata/votedata/voteData/2024總統立委/區域立委/"
SHA = "84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a"
TARGETS = {("67", "000"): ("台南市", "东区", "320", {"05", "06"}),
           ("10", "004"): ("新竹县", "竹北市", "010", {"01", "02"})}
asset = json.loads(Path("assets/history-legislative-2024.json").read_text())
stats = json.loads(Path("assets/history-legislative-turnout-2024.json").read_text())["ballots"]["regional"]
archive = Path(sys.argv[1])
with archive.open("rb") as fp:
    h = hashlib.sha256()
    for chunk in iter(lambda: fp.read(1024 * 1024), b""):
        h.update(chunk)
assert h.hexdigest() == SHA
with ZipFile(archive) as z:
    raw = {n: z.read(BASE + n) for n in ("elbase.csv", "elprof.csv", "elctks.csv")}

def parse(name):
    for line, r in enumerate(csv.reader(io.StringIO(raw[name].decode("utf-8-sig"))), 1):
        if tuple(r[:2]) in TARGETS:
            yield line, r

def add(values):
    return list(map(sum, zip(*values)))

def key(r):
    return tuple(x.strip() for x in r[:6])

def is_part(k):
    return k[3] == TARGETS[k[:2]][2] and k[2] in TARGETS[k[:2]][3]

names, subtotals, votes, precincts, pv = {}, {}, defaultdict(dict), defaultdict(dict), defaultdict(dict)
for line, r in parse("elbase.csv"):
    k = tuple(r[:5])
    if k[4] == "0000" and is_part(k):
        assert k[:4] not in names
        names[k[:4]] = (r[5], line)
for line, r in parse("elprof.csv"):
    k = key(r)
    if not is_part(k):
        continue
    v, b, c, a = map(int, r[6:10])
    assert a >= c == v + b and min(a, c, v, b) >= 0
    if k[4:] == ("0000", "0000"):
        assert k[:4] not in subtotals
        subtotals[k[:4]] = ([a,c,v,b], line)
    elif k[4] != "0000" and k[5] != "0000":
        assert k not in precincts[k[:4]]
        precincts[k[:4]][k] = [a,c,v,b]
for line, r in parse("elctks.csv"):
    k = key(r)
    if not is_part(k):
        continue
    no, count = map(int, r[6:8])
    if k[4:] == ("0000", "0000"):
        assert no not in votes[k[:4]]
        votes[k[:4]][no] = [count, line]
    elif k[4] != "0000" and k[5] != "0000":
        assert no not in pv[k]
        pv[k][no] = count

assert len(names) == 4 and names.keys() == subtotals.keys() == votes.keys() == precincts.keys()
assert set(pv) == {k for part in precincts.values() for k in part}
out = []
for k in sorted(names):
    county, town, _, _ = TARGETS[k[:2]]
    d = int(k[2])
    num, numline = subtotals[k]
    existing = [r for r in asset["rows"] if r["county"] == county and r["town"] == town
                and r["district"] == f"{county}第{d:02d}选区"
                and r["level"] == "town" and r["electorate"] == "regional"]
    candidate = {int(r["number"]):r["votes"] for r in existing}
    assert len(candidate) == len(existing) and candidate == {i:x[0] for i,x in votes[k].items()}
    assert sum(candidate.values()) == num[2]
    assert add(precincts[k].values()) == num
    station = Counter()
    for s, v in precincts[k].items():
        assert candidate.keys() == pv[s].keys() and sum(pv[s].values()) == v[2]
        station.update(pv[s])
    assert dict(station) == candidate
    out.append({"county":county,"town":town,"district":d,"cecGeographyCode":k,
                "sourceTown":names[k][0],"baseLine":names[k][1],"profileLine":numline,
                "registeredCastValidInvalid":num,"candidateVotesByNumber":candidate,
                "candidateLineByNumber":{i:v[1] for i,v in votes[k].items()},
                "precinctCount":len(precincts[k]),"sameAsWholeDistrict":num==stats["district"][county][str(d)]})
for county, town, _, _ in TARGETS.values():
    pair = [r for r in out if r["county"] == county and r["town"] == town]
    assert len(pair) == 2 and add(r["registeredCastValidInvalid"] for r in pair) == stats["town"][county][town]
assert not any(row["sameAsWholeDistrict"] for row in out)
result = {"date":"2024-01-13","retrievedOn":"2026-12-07",
          "catalog":"https://data.gov.tw/dataset/13119",
          "archive":"https://data.cec.gov.tw/選舉資料庫/votedata.zip",
          "archiveSha256":SHA,"memberDirectory":BASE,
          "memberSha256":{n:hashlib.sha256(b).hexdigest() for n,b in raw.items()},
          "taskIds":{"台南市":["f693a06e03347c411626d937"],"新竹县":["b972b45bfe1d9f76ed536a2b"]},
          "sourceNote":"Official CEC download. Same source family as the repository turnout totals; not an independent source for closing broad verification tasks.",
          "records":out}
print(json.dumps(result, ensure_ascii=False, indent=2))
