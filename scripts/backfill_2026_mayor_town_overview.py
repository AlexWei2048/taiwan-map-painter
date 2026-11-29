"""Backfill missing mayor town overview fields from official county-level tables.
Keep every prior numerical value; record conflicts without silently replacing them.
"""
import copy,hashlib,json,re
from pathlib import Path
from urllib.request import Request,urlopen
from concurrent.futures import ThreadPoolExecutor
from collections import defaultdict
from bs4 import BeautifulSoup
from opencc import OpenCC
from guard_2026_snapshot import require_non_regression
from build_2026_official_results import save
ROOT=Path(__file__).resolve().parents[1]
asset=ROOT/"assets/history-2026.json"
manifest=ROOT/"assets/history-2026-availability.json"
old=json.loads(asset.read_text(encoding="utf-8"))
new=copy.deepcopy(old)
baseline=copy.deepcopy(old)
m=json.loads(manifest.read_text(encoding="utf-8"))
assert hashlib.sha256(asset.read_bytes()).hexdigest()==m["sha256"]
fields=("registered_voters","ballots_cast","valid_votes","invalid_votes")
cc=OpenCC("t2s")
def norm(s):return re.sub(r"\s+","",cc.convert(str(s)).replace("臺","台"))
def integer(s):
    s=re.sub(r"[,，\s]","",s)
    if not re.fullmatch(r"[0-9]+",s):raise ValueError("not integer")
    return int(s)
votes=defaultdict(lambda:defaultdict(int))
for r in old["rows"]:
    if r["type"]=="mayor" and r["level"]=="town":votes[r["county"]][r["town"]]+=r["votes"]
assert sum(len(x) for x in votes.values())==368
def fetch(c):
    county=c["county_name"]
    url="https://vote.cec.gov.tw/2026-local/zh-TW/SC/"+c["contest_id"].split(":")[1]+"0"*12+".html"
    report={"county":county,"source_url":url,"records":[]}
    try:
        with urlopen(Request(url,headers={"User-Agent":"IslandPaletteDataAudit/1.0"}),timeout=20) as r:
            if not r.geturl().startswith("https://vote.cec.gov.tw/2026-local/zh-TW/"):raise ValueError("unexpected redirect")
            raw=r.read(3000000)
        report["sha256"]=hashlib.sha256(raw).hexdigest()
        soup=BeautifulSoup(raw,"html.parser",from_encoding="utf-8")
        content=norm(soup.get_text(" ",strip=True)+" "+" ".join(x.get("alt","") for x in soup.find_all("img")))
        if "11/2900:21" not in content and "最终计票结果" not in content:raise ValueError("final count unconfirmed")
        if norm(county) not in content or "长选举" not in content or "选举概况" not in content:raise ValueError("wrong overview")
        expected={norm(t):t for t in votes[county]}
        rows={};total=None
        for table in soup.find_all("table"):
            trs=table.find_all("tr")
            if not trs:continue
            labels=norm(trs[0].get_text(" ",strip=True))
            if not all(k in labels for k in ("选举人数","投票数","有效票数","无效票数","投票率")):continue
            for tr in trs[1:]:
                cells=[x.get_text(" ",strip=True) for x in tr.find_all(["td","th"],recursive=False)]
                if len(cells)!=6:continue
                label=norm(cells[0])
                if label not in expected and label not in ("总计","合计"):continue
                n,b,v,i=map(integer,cells[1:5]);rate=float(cells[5].strip().rstrip("%"))
                if not 0<=v<=b<=n or b!=v+i or n<=0 or abs(100*b/n-rate)>0.00501:raise ValueError("invalid arithmetic")
                values=(n,b,v,i)
                if label in ("总计","合计"):
                    if total is not None and total!=values:raise ValueError("conflicting totals")
                    total=values
                else:
                    town=expected[label]
                    if town in rows:raise ValueError("duplicate town")
                    if v!=votes[county][town]:raise ValueError("candidate town vote mismatch "+town)
                    rows[town]=values
        if set(rows)!=set(votes[county]):raise ValueError("incomplete town coverage")
        if total!=tuple(sum(x[k] for x in rows.values()) for k in range(4)):raise ValueError("town sums differ from county table")
        if total!=tuple(c[k] for k in fields):
            report["county_total_conflict"]={"published":{k:c[k] for k in fields},"official":dict(zip(fields,total))}
            # Existing county turnout can be wrong; do not introduce incompatible town data.
            return report
        report["records"]=[{"town":t,**dict(zip(fields,values))} for t,values in sorted(rows.items())]
    except Exception as e:report["error"]=str(e)[:300]
    return report
with ThreadPoolExecutor(max_workers=6) as pool:reports=list(pool.map(fetch,[c for c in old["contests"] if c["election_id"]=="2026-mayor"]))
profiles={(p["county"],p["town"]):p for p in new["townProfiles"]}
baseline_profiles={(p["county"],p["town"]):p for p in baseline["townProfiles"]}
added=[];confirmed=[];conflicts=[]
for report in reports:
    county=report["county"]
    for r in report["records"]:
        key=(county,r["town"]);p=profiles.get(key)
        if p and any(p.get(k) is not None and p[k]!=r[k] for k in fields):
            conflicts.append({"county":county,**r,"published":{k:p.get(k) for k in fields},"source_url":report["source_url"]});continue
        missing=[k for k in fields if not p or p.get(k) is None]
        entry={"county":county,**r,"source_url":report["source_url"],"fields_added":missing}
        if not missing:confirmed.append(entry);continue
        if not p:
            p={"office":"mayor","county":county,"town":r["town"],"source_url":report["source_url"],"source_date":"2026-11-29"}
            new["townProfiles"].append(p);profiles[key]=p
        for k in missing:p[k]=r[k]
        if p.get("profile_status")=="registered_and_valid_only":
            # Explicit, monotonic status promotion; all prior numerical/source fields retained.
            entry["previous_profile_status"]=p["profile_status"]
            p["profile_status"]="complete"
            baseline_profiles[key]["profile_status"]=None
        p["official_overview_source"]={"url":report["source_url"],"dataTime":"11/29 00:21","sha256":report["sha256"]}
        added.append(entry)
def complete(s):return sum(all(p.get(k) is not None for k in fields) for p in s["townProfiles"])
audit={"year":2026,"before":complete(old),"after":complete(new),"expected_towns":368,"added":added,"confirmed":confirmed,"conflicts":conflicts,"requests":reports,"method":"Official county mayor overview reconciled against every town candidate total and county totals; retain all prior numeric data."}
path=ROOT/"reports/2026-mayor-town-official-overview-audit.json"
save(audit,path)
if added:
    new["provenance"]["officialMayorTownOverview20261129"]={"path":str(path.relative_to(ROOT)),"added":added,"confirmed_count":len(confirmed),"conflict_count":len(conflicts)}
    require_non_regression(baseline,new)
    save(new,asset);m["sha256"]=hashlib.sha256(asset.read_bytes()).hexdigest();save(m,manifest)
print(json.dumps({"before":audit["before"],"after":audit["after"],"conflicts":len(conflicts),"confirmed":len(confirmed)},ensure_ascii=False))
