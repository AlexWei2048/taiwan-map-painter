"""Replay structured rows from archived CEC fragments, and audit against pinned main.
Usage: python verify.py <path-to-history-2026.json>
For local generation only: add --write. Python standard library only.
"""
from collections import Counter
from pathlib import Path
import csv, hashlib, html, io, json, re, sys, tarfile

HERE = Path(__file__).resolve().parent
ORIGIN = "https://vote.cec.gov.tw/2026-local/zh-TW/"
COUNTY = "連江縣"
TOWNS = {"010": ("南竿鄉", "南竿乡"), "020": ("北竿鄉", "北竿乡"),
         "030": ("莒光鄉", "莒光乡"), "040": ("東引鄉", "东引乡")}
BALLOTS = {"mayor": ("TC", "SC", "縣長"), "council": ("T1", "ST", "縣議員"), "township": ("TD", "SD", "鄉鎮市長")}
FIELDS = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes")
STATS_HEADER = ["投票所", "選舉人數", "投票數", "有效票數", "無效票數", "投票率%"]
VOTE_HEADER = ["註記", "號次", "姓名", "性別", "得票數", "得票率%", "推薦之政黨"]

def plain(s):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", "", s)).split())

def table(buf, header, title):
    source = buf.decode()
    found = plain(re.search(r"<b>(.*?)</b>", source).group(1))
    assert found == title, (found, title)
    assert [plain(s) for s in re.findall(r"<th\b[^>]*>(.*?)</th>", source, re.S)] == header
    body = re.search(r"<tbody>(.*?)</tbody>", source, re.S).group(1)
    return [[plain(x) for x in re.findall(r"<td\b[^>]*>(.*?)</td>", r, re.S)]
            for r in re.findall(r"<tr\b[^>]*>(.*?)</tr>", body, re.S)]

def number(v):
    assert re.fullmatch(r"[0-9]+(?:,[0-9]{3})*", v), v
    return int(v.replace(",", ""))

def votes(buf, title):
    answer = {}
    for mark, idx, name, sex, v, rate, party in table(buf, VOTE_HEADER, title):
        assert idx not in answer and name and sex and party, (idx,name,sex,party)
        answer[idx] = (name, sex, party, number(v), rate)
    return answer

def csv_string(rows):
    fp = io.StringIO(newline="")
    writer = csv.DictWriter(fp, list(rows[0]), lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return fp.getvalue()

with tarfile.open(HERE / 'official-cec-fragments.tar.gz') as tf:
    raw = {m.name.removeprefix("./"): tf.extractfile(m).read() for m in tf.getmembers() if m.isfile()}
main = json.loads(Path(sys.argv[1]).read_text())
main_votes = [r for r in main["rows"] if r["county"]=="连江县"]
contests = {r["contest_id"]:r for r in main["contests"] if r["county_name"]=="连江县"}
main_mayor_towns = {r["town"]:r for r in main["townProfiles"] if r["county"]=="连江县" and r["office"]=="mayor"}
counter = Counter()
county_totals = {}
summary, station_stats, station_votes = [], [], []
for ballot,(vdir,sdir,label) in BALLOTS.items():
    county_stats = Counter()
    county_votes = Counter()
    scope = set()
    for i,(town,(name,main_name)) in enumerate(TOWNS.items(),1):
        district = f"{i:02}" if ballot=="council" else "00"
        start = f"09007{district}{town}000"
        prefix = f"{COUNTY} {label}選舉 " + (f"第{i}選舉區 " if ballot=="council" else "") + name
        sfile = f"{sdir}/{start}0000.html"
        rows=table(raw[sfile],STATS_HEADER,prefix+" 選舉概況")
        assert rows[0][0]=="總計"
        subtotal = list(map(number, rows[0][1:5]))
        town_actual = [0]*4
        vfile = f"{vdir}/{start}0000.html"
        idxfile = f"{vdir}/{start}0000_PS.json"
        ids = [f"{int(n):04}" for n in json.loads(raw[idxfile])]
        assert ids == [r[0] for r in rows[1:]] and len(ids)==len(set(ids))
        assert scope.isdisjoint(ids)
        scope.update(ids)
        officially_counted = votes(raw[vfile],prefix+" 候選人得票數")
        ckey = f"council:09007:{district}" if ballot=="council" else f"township:09007:09007{town}"
        parent = main_mayor_towns[main_name] if ballot=="mayor" else contests[ckey]
        assert subtotal==[parent[f] for f in FIELDS], (ballot,town,subtotal,parent)
        counter["main_town_or_contest_stat_fields"] += 4
        if ballot=="mayor":
            mr = [r for r in main_votes if r["type"]==ballot and r["level"]=="town" and r["town"]==main_name]
        else:
            mr = [r for r in main_votes if r["type"]==ballot and r["candidateId"].startswith(ckey+":") and r["level"] in ("district","town")]
        mrmap={}
        for r in mr:
            assert r["number"] not in mrmap or mrmap[r["number"]]==(r["votes"],r["candidateId"])
            mrmap[r["number"]] = (r["votes"],r["candidateId"])
        assert {k:v[3] for k,v in officially_counted.items()}=={k:v[0] for k,v in mrmap.items()}, (ballot,town,officially_counted,mrmap)
        counter["main_town_candidate_values"] += len(mrmap)
        vote_sum = Counter()
        for st, reg, cast, valid, invalid, rate in rows[1:]:
            fields = list(map(number,[reg,cast,valid,invalid]))
            a,b,c,d=fields
            assert a>=b==c+d and (abs(float(rate)-100*b/a)<0.006 if a else float(rate)==0)
            assert re.fullmatch(r"\d{4}",st)
            town_actual = [x+y for x,y in zip(town_actual,fields)]
            context = dict(election_date="2026-11-28",office=ballot,ballot="regional",county_code="09007",county_name=COUNTY,
                           town_code="09007"+town,town_name=name,district_id="mayor:09007" if ballot=="mayor" else ckey,station=st)
            station_stats.append(dict(context, **dict(zip(FIELDS,fields)), turnout_percent_raw=rate, source_url=ORIGIN+sfile))
            f=f"{vdir}/{start}{st}.html"
            sv=votes(raw[f],prefix+" 候選人得票數")
            assert {k:v[:3] for k,v in sv.items()}=={k:v[:3] for k,v in officially_counted.items()}
            assert sum(v[3] for v in sv.values())==c
            for k,(person,sex,party,v,pct) in sv.items():
                assert (abs(float(pct)-100*v/c)<0.006 if c else float(pct)==0), (f,k,pct,v,c)
                vote_sum[k]+=v
                station_votes.append(dict(context,candidate_number=k,candidate_id=mrmap[k][1],
                                          candidate_name_raw=person,sex_raw=sex,recommendation_raw=party,
                                          votes=v,vote_percent_raw=pct,source_url=ORIGIN+f))
        assert town_actual==subtotal
        assert dict(vote_sum)=={k:v[3] for k,v in officially_counted.items()}
        county_stats.update(dict(zip(FIELDS,subtotal)))
        if ballot=="mayor": county_votes.update(vote_sum)
        summary.append(dict(office=ballot,town=name,stations=ids,**dict(zip(FIELDS,subtotal)),
                            candidate_totals=dict(vote_sum), statistics_url=ORIGIN+sfile,votes_url=ORIGIN+vfile))
    assert scope=={f"{i:04}" for i in range(1,13)}
    assert county_stats["ballots_cast"]==county_stats["valid_votes"]+county_stats["invalid_votes"]
    county_totals[ballot]=dict(county_stats)
    if ballot=="mayor":
        assert all(n==contests["mayor:09007"][k] for k,n in county_stats.items())
        assert dict(county_votes)=={r["number"]:r["votes"] for r in main_votes if r["type"]=="mayor" and r["level"]=="county"}
        counter["main_county_mayor_fields"] = len(county_stats)+len(county_votes)
payload = dict(county_totals=county_totals,town_subtotals=summary,main_checks=dict(counter),
               count_station_ballots=len(station_stats),count_vote_cells=len(station_votes),
               explicit_zero_vote_cells=sum(r["votes"]==0 for r in station_votes))
manifest={k:{"url":ORIGIN+k,"sha256":hashlib.sha256(b).hexdigest()} for k,b in sorted(raw.items())}
assert len(manifest)==72, len(manifest)
def write_or_compare(name, content):
    p=HERE/name
    if "--write" in sys.argv:
        p.write_text(content,encoding="utf-8")
    else:
        assert p.read_bytes().decode()==content, name
def dump(x):
    return json.dumps(x,ensure_ascii=False,indent=2)+"\n"
write_or_compare("station-votes.csv",csv_string(station_votes))
write_or_compare("station-voting-statistics.csv",csv_string(station_stats))
write_or_compare("crosscheck.json",dump(payload))
write_or_compare("source-manifest.json",dump(manifest))
g=json.loads((HERE/"registered-voter-gender.json").read_text())
assert len(g["rows"])==12 and len({(r["office"],r["town"]) for r in g["rows"]})==12
subs={(r["office"],r["town"]):r["registered_voters"] for r in summary}
for r in g["rows"]:
    assert r["source_page"]==3
    assert r["old_male"] is None and r["old_female"] is None
    assert r["new_male"]+r["new_female"]==r["registered_voters"]==subs[r["office"],r["town"]]
for office, mf in g["county_totals_p2"].items():
    a=[r for r in g["rows"] if r["office"]==office]
    assert [sum(r[k] for r in a) for k in ("new_male","new_female")]==mf
    assert sum(mf)==county_totals[office]["registered_voters"]
    if office=="mayor":
        pr=contests["mayor:09007"]["registered_voters_source"]
    else:
        pr=next(r for r in main["countyElectorateProfiles"] if r["county"]=="连江县" and r["office"]==office)
    assert [pr["male"],pr["female"]]==mf
print("PASS",len(station_stats),len(station_votes),payload["explicit_zero_vote_cells"],county_totals,dict(counter))
