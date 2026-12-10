import collections, json, re, sys
from decimal import Decimal, ROUND_HALF_UP

RATES = """
大甲區 8.70 2290
大安區 15.38 2290
外埔區 18.29 2290
清水區 21.58 2290
梧棲區 27.33 2290
沙鹿區 23.38 2290
龍井區 27.99 2290
大肚區 28.52 2290
烏日區 13.86 2290
后里區 22.33 2290
豐原區 18.69 2160
神岡區 27.44 2160
大雅區 37.58 2160
潭子區 21.19 2160
西屯區 14.49 2160
南屯區 17.56 2160
北屯區 13.79 2160
北區 11.98 2160
中區 6.67 2160
西區 6.25 2160
東區 16.47 2220
南區 12.14 2220
太平區 25.58 2220
大里區 18.41 2220
霧峰區 25.32 2220
東勢區 17.00 2220
石岡區 23.08 2220
新社區 29.51 2220
和平區 23.47 2220
"""

def rounded(turnout, electors):
    return (Decimal(turnout) * 100 / electors).quantize(Decimal(".01"), rounding=ROUND_HALF_UP)

def build(baseline, elector_text):
    official = collections.Counter()
    ids = []
    for code, name, station, electors in re.findall(r'^\s*(\d{8})\s+(\S+區)\s+(\d+)\s+([\d,]+)\s*$', elector_text, re.M):
        official[(code, name)] += int(electors.replace(',', ''))
        ids.append(int(station))
    assert sorted(ids) == list(range(1, 36))
    rates = {n: (Decimal(rate), int(t)) for n,rate,t in (l.split() for l in RATES.strip().splitlines())}
    c = next(x for x in baseline["contests"] if x["id"] == "by:council:2024-04-13:台中市:15")
    rows = []
    for d in c["partial_town_results"]:
        e = official[(d['code'], d['name'])]
        v = sum(x["votes"] for x in d["candidates"])
        assert (e,v) == (d["turnout"]["electorate"],d["turnout"]["valid"])
        assert d["turnout"]["ballots"] is None and d["turnout"]["invalid"] is None
        rate,t = rates[d["name"]]
        candidates = [b for b in range(v, e+1) if rounded(b,e)==rate]
        assert len(candidates)==1, (d['name'], candidates)
        b, = candidates
        rows.append(dict(district=d['name'],code=d['code'],electorate=e,valid=v,displayedTurnoutPercent=str(rate),videoSecond=t,derivedBallots=b,derivedInvalid=b-v))
    assert len(rows)==len(official)==len(rates)==29
    totals = tuple(sum(row[k] for row in rows) for k in ("electorate","derivedBallots","valid","derivedInvalid"))
    assert totals == tuple(c["turnout"][k] for k in ("electorate","ballots","valid","invalid")) == (10851,2312,2300,12)
    return rows

if __name__=="__main__":
    with open(sys.argv[1],encoding="utf-8") as f:
        baseline=json.load(f)
    with open(sys.argv[2],encoding="utf-8") as f:
        rows=build(baseline,f.read())
    if len(sys.argv)==4:
        with open(sys.argv[3],encoding="utf-8") as f:
            assert rows==json.load(f)["rows"]
    else:
        print(json.dumps(rows,ensure_ascii=False))
