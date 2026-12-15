"""From repo root: python verify.py path/to/original.pdf > evidence.json."""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

PDF = "https://web.cec.gov.tw/api/file/254e12cf-1297-412c-8a1f-a2bc6efcde9b.pdf"
SHA = "bf11c8574f4474aedaefccb68ddd53794227a234a8639c2ad5ae1fe0b37b3b11"
COUNTY = "台中市"
FIELDS = ("valid", "invalid", "cast", "issued_not_cast", "issued", "unused", "registered")
PARTIES = "合一行动联盟 中华统一促进党 亲民党 安定力量 台湾基进 时代力量 新党 喜乐岛联盟 中国国民党 一边一国行动党 劳动党 绿党 宗教联盟 民主进步党 台湾民众党 台湾维新 台澎党 国会政党联盟 台湾团结联盟".split()

pdf = Path(sys.argv[1])
assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SHA
pages = subprocess.check_output(["pdftotext", "-layout", str(pdf), "-"], text=True).split("\f")
rows = json.loads(Path("assets/history-legislative-2020.json").read_text())["rows"]
turn = json.loads(Path("assets/history-legislative-turnout-2020.json").read_text())["ballots"]
profiles = turn["regional"]["town"][COUNTY]
normalize = str.maketrans("區東豐龍潭烏霧寶慶清梧棲後勢岡", "区东丰龙潭乌雾宝庆清梧栖后势冈")

def page(n):
    out = {}
    for line in pages[n-1].splitlines():
        q = line.split()
        if q[:2] == ["總", "計"]:
            name, q = "-", q[2:]
        elif q and q[0].translate(normalize) in profiles:
            name, q = q[0].translate(normalize), q[1:]
        else:
            continue
        if not q or any(not re.fullmatch(r"[\d,]+(?:\.\d+)?", v) for v in q):
            continue
        assert name not in out, (n, name)
        out[name] = q
    return out

def combine(nums):
    ret = {}
    for n in nums:
        p = page(n)
        assert p and not (ret.keys() & p.keys())
        ret.update({name: (n, seq) for name, seq in p.items()})
    return ret

def vector(numbers):
    return [int(x.replace(",", "")) for x in numbers]

def get_group(ballot, district, vote_pages, stat_pages):
    votes, stats = combine(vote_pages), combine(stat_pages)
    assert votes.keys() == stats.keys()
    result = []
    for town, (p, line) in stats.items():
        vp, v = votes[town]
        n = vector(line[-8:-1])
        v = vector(v[:-8] if vp == p else v)
        if ballot == "party":  # Last five party columns share the statistics page.
            v += vector(line[:-8])
        valid, invalid, cast, not_cast, issued, unused, registered = n
        assert sum(v) == valid and valid + invalid == cast and cast + not_cast == issued and issued + unused == registered, (ballot, district, town, n, v)
        for_expected = [registered, cast, valid, invalid]
        ctx = turn[ballot]
        d = f"{COUNTY}第{district:02d}选区" if district else None
        if town == "-":
            expected = ctx["district"][COUNTY][str(district)] if d else ctx["county"][COUNTY]
            level = "district" if d else "county"
        else:
            expected = ctx["town"][COUNTY][town]
            level = "town"
        assert expected == for_expected, (ballot, district, town, expected, for_expected)
        rr = [r for r in rows if r["county"] == COUNTY and r["electorate"] == ballot
              and r["level"] == level and (town == "-" or r["town"] == town)
              and (not d or r["district"] == d)]
        found = {(r["party"] if ballot == "party" else int(r["number"])): r["votes"] for r in rr}
        expected_votes = dict(zip(PARTIES if ballot == "party" else range(1, len(v)+1), v))
        assert len(found) == len(rr) and found == expected_votes, (ballot, district, town, found, expected_votes)
        result.append(dict(town=town, candidateOrPartyVotes=v, totals=n, votePdfPage=vp, statisticsPdfPage=p))
    full, = (r for r in result if r["town"] == "-")
    for field in ("candidateOrPartyVotes", "totals"):
        assert list(map(sum, zip(*(r[field] for r in result if r["town"] != "-")))) == full[field], (ballot, district, field, result)
    return dict(ballot=ballot, district=district, rows=result)

groups = []
for i, (v, s) in enumerate([(1,1),(2,2),(3,4),(5,6),(7,8),(9,9),(10,10),(11,11)], 1):
    groups.append(get_group("regional", i, [v], [s]))
for name, v, s in [("plains",[106,108],[107,109]),("mountain",[110,112],[111,113]),("party",[374,376],[375,377])]:
    groups.append(get_group(name, None, v, s))
for ballot in turn:
    parts = [r["town"] for g in groups if g["ballot"] == ballot for r in g["rows"] if r["town"] != "-"]
    assert len(parts) == 29 and set(parts) == set(turn[ballot]["town"][COUNTY])
regional = [turn["regional"]["district"][COUNTY][str(i)] for i in range(1,9)]
assert list(map(sum, zip(*regional))) == turn["regional"]["county"][COUNTY]
out = {"source":PDF,"article":"https://web.cec.gov.tw/tcec/article/30446","sha256":SHA,
       "electionDate":"2020-01-11","retrievedOn":"2026-12-07","county":COUNTY,
       "fields":FIELDS,"partyBallotOrder":PARTIES,"taskIds":["2c41c39cdfcc13462c12d2a2","72cb1420009064c6f56c7aa3"],"groups":groups}
rendered = json.dumps(out, ensure_ascii=False, indent=2)
print(re.sub(r'(?m)^ {8}\{\n {10}"town":.*?^ {8}\}',
             lambda m: " " * 8 + json.dumps(json.loads(m[0]), ensure_ascii=False),
             rendered, flags=re.S))
