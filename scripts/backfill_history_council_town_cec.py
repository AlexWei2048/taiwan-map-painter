"""Extend separate historical council town archives from pinned CEC raw tables.
Never rebuild or overwrite base election snapshots.
"""
import hashlib,json,re,unicodedata
from pathlib import Path
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request,urlopen
from urllib.parse import quote
from build_history_local import source_contests,classify,norm
ROOT=Path(__file__).resolve().parents[1]
REV="e1ddf82858b64ab41572e7dece0119d528d0c858"
BASE="https://raw.githubusercontent.com/kiang/db.cec.gov.tw/"+REV+"/voteData/"
CEC="https://data.cec.gov.tw/選舉資料庫/votedata.zip"
FOLDERS={1998:["1998縣市議員/"+x for x in ("區域","山原","平原")]+["1998直轄市議員/"+x for x in ("區域","原住民")],2002:["2002縣市議員/"+x for x in ("區域","山原","平原")]+["2002直轄市議員(區域)","2002直轄市議員(原住民)"],2005:["2005縣市議員/"+x for x in ("區域","山原","平原")],2006:["2006直轄市議員(區域)","2006直轄市議員(原住民)"]}
TABLES=("elbase","elcand","elctks","elpaty","elprof")
def nk(s):
    return "".join(c for c in unicodedata.normalize("NFKC",norm(s)).casefold().replace("ʼ","’") if not unicodedata.category(c).startswith(("P","Z")))
def write(p,d):p.write_text(json.dumps(d,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
def fetch(pair):
    folder,table=pair;url=BASE+quote(folder+"/"+table+".csv",safe="/")
    with urlopen(Request(url,headers={"User-Agent":"IslandPaletteHistoricalAudit/1.0"}),timeout=60) as r:
        b=r.read(60000001)
    if len(b)>60000000:raise ValueError("source exceeds limit")
    return table,b,{"url":url,"sha256":hashlib.sha256(b).hexdigest(),"bytes":len(b)}
class Archive:
    def __init__(self,folder,raw):self.folder=folder;self.raw=raw
    def read(self,path):return self.raw[path.rsplit("/",1)[-1].removesuffix(".csv")]
report={"source":CEC,"mirror":"https://github.com/kiang/db.cec.gov.tw","mirrorCommit":REV,"license":"https://data.gov.tw/license","years":{}}
for y,folders in FOLDERS.items():
    path=ROOT/f"assets/history-local-{y}.json";raw=path.read_bytes();s=json.loads(raw)
    digest=hashlib.sha256(raw).hexdigest()
    dest=ROOT/f"assets/history-council-town-{y}.json"
    if dest.exists():payload=json.loads(dest.read_text(encoding="utf-8"));assert payload["baseSnapshotSha256"]==digest
    else:payload={"schemaVersion":1,"year":y,"baseSnapshotSha256":digest,"sourceIndex":CEC,"attribution":"中選會選舉資料庫，政府資料開放授權條款第1版；kiang/db.cec.gov.tw 原始資料鏡像。","license":report["license"],"contests":[]}
    done={c["contest_id"] for c in payload["contests"]}
    pending={c["contest_id"]:c for c in s["contests"] if c["election_id"]==f"{y}-council" and c["contest_id"] not in done}
    members=defaultdict(list)
    for c in s["candidacies"]:members[c["contest_id"]].append(c)
    key=lambda county,kind,district:(norm(county),kind,norm(district))
    bykey=defaultdict(list)
    for cid,c in pending.items():bykey[key(c["county_name"],c["electorate"],c["district_name"])].append(c)
    a={"before":len(pending),"sources":[],"accepted":[],"rejected":[]};report["years"][str(y)]=a
    added=set()
    for folder in folders:
        proof={"folder":folder};a["sources"].append(proof)
        try:
            with ThreadPoolExecutor(max_workers=5) as pool:files=list(pool.map(fetch,[(folder,t) for t in TABLES]))
            archive=Archive(folder,{t:b for t,b,p in files});proof["files"]=[p for t,b,p in files]
            info=classify(folder)
            if not info or info[0]!="council":raise ValueError("folder classification failed")
            original=list(source_contests(archive,"mirror/voteData/"+folder,*info))
        except Exception as e:proof["error"]=str(e)[:400];continue
        for ct in original:
            matches=bykey.get(key(ct["county"],ct["electorate"],ct["district"]),[])
            if len(matches)!=1:continue
            c=matches[0];cid=c["contest_id"]
            if cid in added:raise ValueError("duplicate source contest "+cid)
            cs=members[cid]
            try:
                roster={p["number"]:p for p in ct["roster"]}
                if len(roster)!=len(cs) or set(roster)!={str(int(p["ballot_number"])) for p in cs}:raise ValueError("candidate roster differs")
                for p in cs:
                    n=str(int(p["ballot_number"]));original=roster[n]
                    if nk(original["name"]) not in {nk(p["candidate_name"]),nk(p.get("candidate_name_official",p["candidate_name"]))}:raise ValueError("candidate name differs "+n)
                labels=ct["town_labels"];detail=ct["detail"]
                if not detail or set(detail)!=set(labels):raise ValueError("missing official town labels")
                if any(set(v)!=set(roster) for v in detail.values()):raise ValueError("incomplete town candidate totals")
                if any(sum(v[str(int(p["ballot_number"]))] for v in detail.values())!=p["votes"] for p in cs):raise ValueError("town sum differs from archived candidate votes")
                if sum(p["votes"] for p in cs)!=c["valid_votes"]:raise ValueError("valid vote total mismatch")
                if any(v<0 for row in detail.values() for v in row.values()):raise ValueError("negative vote")
                names={norm(t) for t in labels.values()}
                if len(names)!=len(labels):raise ValueError("ambiguous township labels")
                scope={norm(t) for t in c.get("scope_names",[]) if t}
                if c["electorate"]=="regional" and scope and scope!=names:raise ValueError("existing regional scope differs")
                entries=[{"candidacy_id":p["candidacy_id"],"ballot_number":p["ballot_number"],"town":norm(labels[t]),"town_official":labels[t],"votes":detail[t][str(int(p["ballot_number"]))]} for p in cs for t in sorted(detail)]
                item={"contest_id":cid,"county":c["county_name"],"electorate":c["electorate"],"district":c["district_name"],"source_url":proof["files"][2]["url"],"source_sha256":proof["files"][2]["sha256"],"source_mirror_commit":REV,"rows":entries}
                payload["contests"].append(item);added.add(cid);a["accepted"].append({"contest_id":cid,"rows":len(entries),"towns":len(labels)})
            except (ValueError,KeyError,TypeError) as e:a["rejected"].append({"contest_id":cid,"reason":str(e)})
    a["remaining"]=sorted(set(pending)-added);a["added_rows"]=sum(x["rows"] for x in a["accepted"])
    assert len({c["contest_id"] for c in payload["contests"]})==len(payload["contests"])
    if added:write(dest,payload)
write(ROOT/"reports/history-council-town-cec-retry-20261130.json",report)
print(json.dumps({y:{"before":a["before"],"added":len(a["accepted"]),"rows":a["added_rows"],"remaining":len(a["remaining"])} for y,a in report["years"].items()},ensure_ascii=False))
