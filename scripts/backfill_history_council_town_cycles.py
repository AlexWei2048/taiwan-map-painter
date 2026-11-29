"""Build independently validated historical council township vote archives.
Source: TaiwanVotes redistribution of CEC open data. No mutation of existing snapshots.
"""
import csv,io,json,hashlib,re,unicodedata
from pathlib import Path
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request,urlopen
from urllib.parse import quote
from opencc import OpenCC
ROOT=Path(__file__).resolve().parents[1]
YEARS=(1998,2002,2005,2006,2009,2010,2014,2018)
cc=OpenCC("t2s");tc=OpenCC("s2t")
BASE="https://taiwanvotes.tw/data/csv/"
CYCLES={1998:"1997-98",2002:"2001-02",2005:"2005-06",2006:"2005-06",2009:"2009-10",2010:"2009-10"}
ATTRIBUTION="中央選舉委員會（2026）「選舉資料庫（含選舉區資料）」，來源版本 2026-07-04+sha256:84740535b1f4。此開放資料依政府資料開放授權條款（第 1 版）公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。"
def norm(s):
    return re.sub(r"\s+","",cc.convert(unicodedata.normalize("NFKC",str(s))).replace("臺","台"))
def name(s):
    return "".join(c for c in norm(s).casefold().replace("ʼ","’") if not unicodedata.category(c).startswith(("P","Z")))
def district(s):
    m=re.fullmatch(r"(?:.*?[市县])?第?0*(\d+)(?:选举区|选区)?(?:[（(].*?[）)])?",norm(s))
    return int(m.group(1)) if m else None
def write(path,d):
    path.write_text(json.dumps(d,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
def download(item):
    year,county,kind=item
    trad=tc.convert(county).replace("台","臺")
    url=BASE+quote(f"{kind}_{CYCLES.get(year,year)}_{trad}.csv")
    try:
        with urlopen(Request(url,headers={"User-Agent":"IslandPaletteHistoricalAudit/1.0"}),timeout=25) as r:
            if not r.geturl().startswith(("https://taiwanvotes.tw/","https://www.taiwanvotes.tw/")):raise ValueError("unexpected redirect")
            raw=r.read(20000001)
        if len(raw)>20000000:raise ValueError("file too large")
        reader=csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
        if not {"縣市","鄉鎮市區","村里","選區","號次","候選人","得票數"}.issubset(reader.fieldnames or []):raise ValueError("unexpected schema")
        return item,url,hashlib.sha256(raw).hexdigest(),list(reader),None
    except Exception as e:return item,url,None,[],str(e)[:250]
all_groups=defaultdict(list);snapshots={};members={};existing={}
for y in YEARS:
    path=ROOT/f"assets/history-local-{y}.json"
    s=json.loads(path.read_text(encoding="utf-8"));snapshots[y]=(s,hashlib.sha256(path.read_bytes()).hexdigest())
    dest=ROOT/f"assets/history-council-town-{y}.json"
    prior=json.loads(dest.read_text(encoding="utf-8")) if dest.exists() else None
    if prior and prior["baseSnapshotSha256"]!=snapshots[y][1]:raise ValueError("base snapshot changed")
    existing[y]=prior["contests"] if prior else []
    done={x["contest_id"] for x in existing[y]}
    by=defaultdict(list)
    for c in s["candidacies"]:by[c["contest_id"]].append(c)
    for c in s["contests"]:
        if not c["election_id"].endswith("-council") or c["contest_id"] in done:continue
        kind={"regional":"縣市議員","plains":"平地原住民議員","mountain":"山地原住民議員","indigenous":"原住民議員"}.get(c["electorate"])
        if not kind:continue
        # Legacy city council contests may be labelled separately in the archive.
        all_groups[y,c["county_name"],kind].append(c);members[c["contest_id"]]=by[c["contest_id"]]
results=defaultdict(list);audits=defaultdict(list)
with ThreadPoolExecutor(max_workers=8) as pool:
    for key,url,digest,rows,error in pool.map(download,sorted(all_groups)):
        year,county,kind=key
        a={"county":county,"kind":kind,"url":url,"sha256":digest,"sourceRows":len(rows),"accepted":[],"rejected":[]}
        audits[year].append(a)
        if error:a["error"]=error;continue
        by=defaultdict(list)
        for r in rows:
            if norm(r["縣市"])==norm(county):by[district(r["選區"])].append(r)
        for contest in all_groups[key]:
            did=contest["contest_id"];cs=members[did];number=contest.get("district_number") or district(contest["district_name"])
            try:
                local=by[number]
                if not local or not cs:raise ValueError("no matching district or candidate roster")
                ids={str(int(c["ballot_number"])):c for c in cs}
                if len(ids)!=len(cs):raise ValueError("ambiguous ballot")
                counts=defaultdict(lambda:defaultdict(int));seen=set();labels={}
                for r in local:
                    t=norm(r["鄉鎮市區"])
                    if not re.fullmatch(r"[\u3400-\u9fff]{1,15}[市镇乡区]",t):raise ValueError("missing township level")
                    b=str(int(r["號次"]));c=ids[b];cid=c["candidacy_id"]
                    if name(r["候選人"]) not in {name(c["candidate_name"]),name(c.get("candidate_name_official",c["candidate_name"]))}:raise ValueError("candidate name mismatch "+b)
                    v=int(r["得票數"].replace(",",""))
                    if v<0:raise ValueError("negative vote")
                    k=(cid,t,norm(r["村里"]))
                    if k in seen:raise ValueError("duplicate leaf")
                    seen.add(k);counts[cid][t]+=v;labels[t]=r["鄉鎮市區"]
                if set(counts)!={c["candidacy_id"] for c in cs}:raise ValueError("incomplete candidate roster")
                sets=[set(counts[c["candidacy_id"]]) for c in cs]
                if not sets[0] or any(x!=sets[0] for x in sets):raise ValueError("inconsistent township coverage")
                if any(sum(counts[c["candidacy_id"]].values())!=c["votes"] for c in cs):raise ValueError("candidate vote sums disagree")
                if sum(c["votes"] for c in cs)!=contest["valid_votes"]:raise ValueError("contest total mismatch")
                scope={norm(x) for x in contest.get("scope_names",[]) if x}
                if len(sets[0])==1 and sets[0]!=scope:raise ValueError("single town requires explicit matching historical scope")
                if contest["electorate"]=="regional" and scope and sets[0]!=scope:
                    # Only the documented Kinmen spelling variant may be reconciled.
                    alias=lambda t:t.replace("乌坵乡","乌丘乡")
                    if county!="金门县" or {alias(t) for t in sets[0]}!={alias(t) for t in scope}:
                        raise ValueError("regional scope differs: "+json.dumps({"archive":sorted(scope),"csv":sorted(sets[0])},ensure_ascii=False))
                entries=[{"candidacy_id":c["candidacy_id"],"ballot_number":c["ballot_number"],"town":t,"town_official":labels[t],"votes":v} for c in cs for t,v in sorted(counts[c["candidacy_id"]].items())]
                results[year].append({"contest_id":did,"county":county,"electorate":contest["electorate"],"district":contest["district_name"],"source_url":url,"source_sha256":digest,"rows":entries})
                a["accepted"].append({"contest_id":did,"towns":len(sets[0]),"rows":len(entries)})
            except (KeyError,ValueError,TypeError) as e:a["rejected"].append({"contest_id":did,"reason":str(e)})
report={"source_index":"https://taiwanvotes.tw/download/","attribution":ATTRIBUTION,"license":"https://data.gov.tw/license","secondary_source":"https://taiwanvotes.tw/","scope":"Additional archive; not part of the existing website aggregate or historical completeness count.","years":{}}
for y in YEARS:
    expected=sum(len(v) for k,v in all_groups.items() if k[0]==y)
    entries=results[y];path=ROOT/f"assets/history-council-town-{y}.json"
    payload={"schemaVersion":1,"year":y,"baseSnapshotSha256":snapshots[y][1],"sourceIndex":report["source_index"],"attribution":ATTRIBUTION,"license":report["license"],"secondarySource":report["secondary_source"],"contests":existing[y]+entries}
    if entries:
        assert len({c["contest_id"] for c in payload["contests"]})==len(payload["contests"])
        write(path,payload)
    report["years"][str(y)]={"expected_remaining_before":expected,"previously_accepted":len(existing[y]),"accepted":len(entries),"rows":sum(len(c["rows"]) for c in entries),"remaining":expected-len(entries),"requests":audits[y]}
write(ROOT/"reports/history-council-town-cycle-retry-20261130.json",report)
print(json.dumps({y:{k:v for k,v in a.items() if k!="requests"} for y,a in report["years"].items()},ensure_ascii=False))
