"""Validate all five 2026 Taitung ballot categories against original overview pages.
Usage: python verify.py PAGES_DIR HISTORY_JSON PRIOR_CSV_DIR [--write]
PRIOR_CSV_DIR includes roster.csv, mayor.csv, township.csv, regional.csv, indigenous.csv.
"""
import csv
import hashlib
import html
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

BASE = "https://vote.cec.gov.tw/2026-local/zh-TW/"
STATS = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes")
FIELDS = ("election_date","county_code","office","electorate","district","town_raw",
          "station",*STATS,"turnout_pct_raw","source_file")
OUT = Path(__file__).parent

def readcsv(p):
    with p.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))

def cells(t, tag):
    return [html.unescape(re.sub(r"<[^>]+>", "", a)).strip()
            for a in re.findall(fr"<{tag}\b[^>]*>(.*?)</{tag}>", t, re.S)]

def vec(x, keys=STATS):
    return tuple(int(x[k]) for k in keys)

def aggregate(vectors):
    return tuple(map(sum, zip(*vectors, strict=True)))

def review(pages, history, prior, write=False):
    h = json.loads(history.read_bytes())
    r = readcsv(prior/"roster.csv")
    towns = list(dict.fromkeys(x["town_raw"] for x in r))
    assert len(towns) == 16 and len(r) == 236
    assert [x["station"] for x in r] == [f"{i:04d}" for i in range(1,237)]
    station_sets = {t:{x["station"] for x in r if x["town_raw"]==t} for t in towns}
    tc = {(x["town"],x["office"]):x for x in h["townProfiles"] if x["county"]=="台东县"}
    cs = {x["contest_id"]:x for x in h["contests"] if x["county_name"]=="台东县"}
    candidate, candidate_counts, parts = Counter(), Counter(), defaultdict(set)
    for p in ("mayor","township","regional","indigenous"):
        for x in readcsv(prior/(p+".csv")):
            e = x.get("electorate","regional")
            d = int(x.get("district") or 0)
            key = x["office"], e, d, x["town_raw"], x["station"]
            candidate[key] += int(x["votes"])
            candidate_counts[key] += 1
            parts[x["office"],e,d].add(x["town_raw"])
    assert len(candidate) == 1180 and all(candidate_counts.values())
    # Exact town-code order is verified against each official table header and roster.
    simplified = "台东市 成功镇 关山镇 卑南乡 鹿野乡 池上乡 东河乡 长滨乡 太麻里乡 大武乡 绿岛乡 海端乡 延平乡 金峰乡 达仁乡 兰屿乡".split()
    map_name = dict(zip(towns,simplified,strict=True))
    files, group, complete, rows, seen = {}, defaultdict(list), [], [], set()
    cat = defaultdict(list)
    municipality_comparisons = 0
    for (office,e,d), tt in sorted(parts.items()):
        for t in sorted(tt, key=towns.index):
            code = (towns.index(t)+1)*10
            prefix = {"mayor":"SC","township":"SD","council":"ST"}[office]
            path = f"{prefix}/10014{d:02d}{code:03d}0000000.html"
            raw = (pages/path).read_bytes()
            files[path] = hashlib.sha256(raw).hexdigest()
            s = raw.decode()
            name = {"mayor":"縣長","township":"鄉鎮市長","council":"縣議員"}[office]
            label = ('(平地原住民)' if e=='plains' else '(山地原住民)' if e=='mountain' else '')
            p = f"第{d}選舉區{label} " if d else ""
            assert f"<b>臺東縣 {name}選舉 {p}{t} 選舉概況</b>" in s, path
            headers = cells(s.split("<thead>")[1].split("</thead>")[0],"th")
            assert headers == ["投票所","選舉人數","投票數","有效票數","無效票數","投票率%"], (path,headers)
            body = s.split("<tbody>")[1].split("</tbody>")[0]
            record, ids, expected = [], set(), None
            for tr in re.findall(r"<tr>(.*?)</tr>",body,re.S):
                sn,*counts,pct = cells(tr,"td")
                assert len(counts)==4 and all(re.fullmatch(r"\d+(?:,\d{3})*",v) for v in counts)
                v = tuple(int(x.replace(",","")) for x in counts)
                assert v[0]>=v[1]==v[2]+v[3], (path,sn,v)
                if sn == '總計':
                    assert expected is None
                    expected = (v,pct)
                    continue
                assert sn in station_sets[t] and sn not in ids, (path,sn)
                ids.add(sn)
                key = office,e,d,t,sn
                assert key in candidate and candidate[key] == v[2], (path,sn,v,candidate.get(key))
                assert key not in seen
                seen.add(key)
                record.append(v)
                rows.append(dict(zip(FIELDS,("2026-11-28","10014",office,e,str(d) if d else "",t,sn,
                                              *map(str,v),pct,path),strict=True)))
            assert ids == station_sets[t] and aggregate(record) == expected[0], (path,expected)
            total,pct = expected
            if office=="township":
                old=cs[f"township:10014:10014{code:03d}"]
                assert old["scope_names"] == [map_name[t]] and vec(old)==total, (path,old,total)
                municipality_comparisons+=1
            elif office=="mayor":
                assert vec(tc[map_name[t],"mayor"])==total, (path,total)
                municipality_comparisons+=1
            else:
                assert map_name[t] in cs[f"council:10014:{d:02d}"]["scope_names"][0]
            group[office,e,d].append(total)
            cat[office,e].append(total)
            complete.append({"office":office,"electorate":e,"district":d or None,"town_raw":t,
                             **dict(zip(STATS,total,strict=True)),"turnout_pct_raw":pct,
                             "source_file":path})
    assert seen == set(candidate) and len(rows)==1180 and len(files)==80
    for d in range(1,17):
        e="regional" if d<=6 else "plains" if d<=11 else "mountain"
        assert aggregate(group["council",e,d]) == vec(cs[f"council:10014:{d:02d}"])
    assert aggregate(group["mayor","regional",0]) == vec(cs["mayor:10014"])
    zh = [{"office":o,"electorate":e,**dict(zip(STATS,aggregate(v),strict=True))}
          for (o,e),v in sorted(cat.items())]
    m = {"baseURL":BASE,"pageSHA256":files,"checks":{"stationBallotRows":len(rows),
        "stationCoreCells":len(rows)*4,"townBallotSubtotalRows":len(complete),
        "stationCandidateSumMatches":len(seen),"verifiedExistingTownProfiles":municipality_comparisons,
        "verifiedExistingDistrictProfiles":16,"verifiedExistingCountyProfiles":1,
        "zeroElectorateRows":sum(int(x["registered_voters"])==0 for x in rows)},
        "totalsByOfficeAndElectorate":zh}
    docs = [("station-voting-statistics.csv",rows),("town-ballot-subtotals.json",complete),
            ("source-manifest.json",m)]
    for name,data in docs:
        p = OUT/name
        if write and name.endswith(".csv"):
            with p.open("w",encoding="utf-8",newline="") as f:
                writer=csv.DictWriter(f,FIELDS,lineterminator="\n")
                writer.writeheader()
                writer.writerows(data)
        elif write:
            p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
        elif name.endswith(".csv"):
            assert readcsv(p)==data
        else:
            assert json.loads(p.read_bytes())==data
    print("PASS",m["checks"],zh)

if __name__=="__main__":
    review(*map(Path,sys.argv[1:4]),write="--write" in sys.argv)
