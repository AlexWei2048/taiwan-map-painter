"""Fill only missing 2026 turnout fields using final CEC overview tables.
No candidate, winner, map, or already populated statistic is replaced.
"""
import copy, hashlib, json, re, sys
from pathlib import Path
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen
from bs4 import BeautifulSoup
from opencc import OpenCC
sys.path.insert(0,str(Path(__file__).resolve().parent))
from guard_2026_snapshot import require_non_regression
from build_2026_official_results import save

ROOT=Path(__file__).resolve().parents[1]
asset=ROOT/"assets/history-2026.json"
manifest=ROOT/"assets/history-2026-availability.json"
old=json.loads(asset.read_text(encoding="utf-8"))
new=copy.deepcopy(old)
m=json.loads(manifest.read_text(encoding="utf-8"))
assert hashlib.sha256(asset.read_bytes()).hexdigest()==m["sha256"]
assert old["year"]==2026 and len(old["contests"])==447
fields=("registered_voters","ballots_cast","valid_votes","invalid_votes")
cc=OpenCC("t2s")
def norm(s):
    return re.sub(r"\s+","",cc.convert(str(s)).replace("臺","台"))
def num(s):
    s=re.sub(r"[,，\s]","",s)
    if not re.fullmatch(r"[0-9]+",s): raise ValueError("not an integer")
    return int(s)
base="https://vote.cec.gov.tw/2026-local/zh-TW/"
jobs=defaultdict(list)
totals=defaultdict(int)
for c in old["candidacies"]: totals[c["contest_id"]]+=c["votes"]
for c in new["contests"]:
    if all(c.get(k) is not None for k in fields): continue
    p=c["contest_id"].split(":")
    if p[0]=="council": url=base+"ST/"+p[1]+"0"*12+".html"
    elif p[0]=="township": url=base+"SD/"+p[1]+"00"+p[2][-3:]+"0"*7+".html"
    else: continue
    jobs[url].append(c)
def retrieve(item):
    url,cs=item
    try:
        req=Request(url,headers={"User-Agent":"IslandPaletteDataAudit/1.0"})
        with urlopen(req,timeout=15) as r:
            if not r.geturl().startswith(base): raise ValueError("unexpected redirect")
            raw=r.read(3000000)
        soup=BeautifulSoup(raw,"html.parser",from_encoding="utf-8")
        content=norm(soup.get_text(" ",strip=True)+" "+" ".join(x.get("alt","") for x in soup.find_all("img")))
        if "11/2900:21" not in content and "最終計票結果" not in content and "最终计票结果" not in content:
            raise ValueError("final data timestamp not confirmed")
        if "选举概况" not in content or norm(cs[0]["county_name"]) not in content:
            raise ValueError("overview identity not confirmed")
        is_council=cs[0]["election_id"]=="2026-council"
        if ("议员选举" if is_council else "长选举") not in content:
            raise ValueError("office not confirmed")
        if not is_council and norm(cs[0]["district_name"]) not in content:
            raise ValueError("town not confirmed")
        rows=[]
        for table in soup.find_all("table"):
            trs=table.find_all("tr")
            if not trs: continue
            labels=norm(trs[0].get_text(" ",strip=True))
            if not all(k in labels for k in ("选举人数","投票数","有效票数","无效票数","投票率")): continue
            for tr in trs[1:]:
                cells=[x.get_text(" ",strip=True) for x in tr.find_all(["td","th"],recursive=False)]
                if len(cells)!=6: continue
                try:
                    n,b,v,i=map(num,cells[1:5])
                    rate=float(cells[5].strip().rstrip("%"))
                    if not 0<=v<=b<=n or b!=v+i or n<=0 or abs(100*b/n-rate)>0.00501: continue
                    rows.append((norm(cells[0]),n,b,v,i))
                except (ValueError,TypeError): continue
        result=[]
        for c in cs:
            did=c["contest_id"]
            if is_council:
                want=int(did.split(":")[-1])
                matches=[r for r in rows if (match:=re.fullmatch(r"(?:.*?市|.*?县)?第0*(\d+)选举区(?:[（(].*?[）)])?",r[0])) and int(match.group(1))==want]
            else:
                matches=[r for r in rows if r[0] in ("总计","合计",norm(c["district_name"]))]
                matches=list({r[1:]:r for r in matches}.values())
            if len(matches)!=1: continue
            _,n,b,v,i=matches[0]
            proposed=dict(zip(fields,(n,b,v,i)))
            if v!=totals[did] or c.get("valid_votes")!=v: continue
            if any(c.get(k) is not None and c[k]!=value for k,value in proposed.items()): continue
            result.append({"contest_id":did,**proposed,"source_url":url,"source_data_time":"2026-11-29 00:21 or final"})
        return {"url":url,"requested":len(cs),"records":result,"unmatched":[{"contest_id":c["contest_id"],"expected_registered":c.get("registered_voters"),"expected_valid":c.get("valid_votes")} for c in cs if c["contest_id"] not in {r["contest_id"] for r in result}],"table_rows":rows if len(result)!=len(cs) else [],"sha256":hashlib.sha256(raw).hexdigest()}
    except Exception as e:
        return {"url":url,"requested":len(cs),"records":[],"error":str(e)[:300]}
with ThreadPoolExecutor(max_workers=5) as pool:
    reports=list(pool.map(retrieve,sorted(jobs.items())))
byid={c["contest_id"]:c for c in new["contests"]}
records=[]
for report in reports:
    for r in report["records"]:
        c=byid[r["contest_id"]]
        added=[k for k in fields if c.get(k) is None]
        if not added: continue
        for k in added: c[k]=r[k]
        records.append({**r,"fields_added":added})
require_non_regression(old,new)
for p in new.get("countyElectorateProfiles",[]):
    cs=[c for c in new["contests"] if c["election_id"]=="2026-township" and c["county_id"]==p["county_id"]]
    known=[c["registered_voters"] for c in cs if c.get("registered_voters") is not None]
    if sum(known)>p["registered_voters"] or len(known)==len(cs) and sum(known)!=p["registered_voters"]:
        raise ValueError("county electorate reconciliation failed: "+p["county"])
audit={"year":2026,"method":"Official final CEC overview; only fill nulls after candidate vote, turnout and county electorate reconciliation","requests":reports,"records":records,"before":{k:sum(c.get(k) is not None for c in old["contests"]) for k in fields},"after":{k:sum(c.get(k) is not None for c in new["contests"]) for k in fields}}
report_path=ROOT/"reports/2026-final-two-overview-audit.json"
save(audit,report_path)
if records:
    new["provenance"]["finalTwoOfficialOverview20261129"]={"path":str(report_path.relative_to(ROOT)),"records":records}
    require_non_regression(old,new)
    save(new,asset)
    m["sha256"]=hashlib.sha256(asset.read_bytes()).hexdigest()
    save(m,manifest)
print(json.dumps({"requests":len(reports),"added_contests":len(records),"before":audit["before"],"after":audit["after"]},ensure_ascii=False))
