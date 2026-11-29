"""Extend separate historical council town archives from pinned CEC raw tables.
Never rebuild or overwrite base election snapshots.
"""
import hashlib,json,re,unicodedata
from pathlib import Path
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request,urlopen
from urllib.parse import quote
from build_history_local import source_contests,classify,norm,read_table,code
ROOT=Path(__file__).resolve().parents[1]
REV="e1ddf82858b64ab41572e7dece0119d528d0c858"
BASE="https://raw.githubusercontent.com/kiang/db.cec.gov.tw/"+REV+"/voteData/"
CEC="https://data.cec.gov.tw/選舉資料庫/votedata.zip"
FOLDERS={1998:["1998縣市議員/區域"]}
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
# Explicit, independently corroborated character restorations from the existing
# original-data import audit. The raw code point, ballot and votes must all agree.
name_repairs={
 ("2005-council:桃园县:regional:第3选举区","2"):("王\ue0fb樺","王松樺",5661),
 ("2005-council:桃园县:regional:第10选举区","5"):("\ue11e中傑","閻中傑",15543),
 ("2005-council:台中县:regional:第7选举区","8"):("\ue11e嘉明","閻嘉明",538),
 ("2005-council:云林县:regional:第4选举区","12"):("詹\ue0ac凱","詹㨗凱",5443),
}
def alternatives(archive,folder,ct,roster,cs):
    """Independently reconstruct towns from explicit official geographic keys.
    Consider non-overlapping levels separately, never sum subtotals and leaves."""
    path="mirror/voteData/"+folder
    base={tuple(r[:5]):r[5] for r in read_table(archive,path,"elbase") if len(r)>=6}
    counties={k[:2] for k,v in base.items() if norm(v)==norm(ct["county"]) and not any(code(z) for z in k[2:])}
    if len(counties)!=1:return [],{"reason":"county key ambiguous"}
    county=next(iter(counties));region=ct["region"];numbers=set(roster)
    geos=defaultdict(dict);conflict=False
    for r in read_table(archive,path,"elctks"):
        if len(r)<10 or tuple(r[:2])!=county or code(r[2])!=region or not r[6].isdigit() or not r[7].isdigit() or not code(r[3]):continue
        g=tuple(r[:5])+(code(r[5]),);n=str(int(r[6]));v=int(r[7])
        if n not in numbers:continue
        if n in geos[g] and geos[g][n]!=v:conflict=True
        geos[g][n]=v
    if conflict:return [],{"reason":"conflicting raw duplicates"}
    towns=sorted({g[3] for g in geos})
    labels={};label_candidates={}
    for t in towns:
        # Prefer the explicit district/town aggregate label; otherwise only use
        # a unique label from the same county and the same administrative code.
        explicit={v for k,v in base.items() if k[:2]==county and code(k[2])==region and k[3]==t and not code(k[4])}
        other={v for k,v in base.items() if k[:2]==county and k[3]==t and not code(k[4])}
        opts=explicit or other;label_candidates[t]=sorted(opts)
        if len({norm(v) for v in opts})==1:labels[t]=sorted(opts)[0]
    variants=[];evidence={"county_code":list(county),"region":region,"town_codes":towns,"label_candidates":label_candidates,"levels":{}}
    for level in ("town","village","precinct"):
        sel=[g for g in geos if (not code(g[4]) and not g[5]) if level=="town"] if level=="town" else [g for g in geos if code(g[4]) and (not g[5] if level=="village" else bool(g[5]))]
        if not sel:continue
        if any(set(geos[g])!=numbers for g in sel):
            evidence["levels"][level]={"reason":"incomplete raw candidate roster"};continue
        detail=defaultdict(lambda:dict.fromkeys(numbers,0))
        for g in sel:
            for n,v in geos[g].items():detail[g[3]][n]+=v
        diffs=[{"ballot":p["ballot_number"],"expected":p["votes"],"actual":sum(v[str(int(p["ballot_number"]))] for v in detail.values())} for p in cs if sum(v[str(int(p["ballot_number"]))] for v in detail.values())!=p["votes"]]
        evidence["levels"][level]={"geos":len(sel),"towns":sorted(detail),"candidate_differences":diffs}
        if not diffs and all(t in labels for t in detail):
            variants.append((level,dict(detail),{t:labels[t] for t in detail}))
    return variants,evidence
report={"source":CEC,"mirror":"https://github.com/kiang/db.cec.gov.tw","mirrorCommit":REV,"license":"https://data.gov.tw/license","years":{}}
for y,folders in FOLDERS.items():
    if y==2006:continue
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
                repairs=[]
                for p in cs:
                    n=str(int(p["ballot_number"]));original=roster[n]
                    if nk(original["name"]) not in {nk(p["candidate_name"]),nk(p.get("candidate_name_official",p["candidate_name"]))}:
                        fix=name_repairs.get((cid,n))
                        if not fix or original["name"]!=fix[0] or nk(fix[1])!=nk(p.get("candidate_name_official",p["candidate_name"])) or original["votes"]!=fix[2] or p["votes"]!=fix[2]:
                            raise ValueError("candidate name differs "+n)
                        repairs.append({"ballot":n,"raw":fix[0],"restored":fix[1],"votes":fix[2],"evidence":"sources/history-local-audit.json#years/2005/differences"})
                labels=ct["town_labels"];detail=ct["detail"];method="original_parser"
                def matches(detail,labels):
                    return bool(detail) and set(detail)==set(labels) and all(set(v)==set(roster) for v in detail.values()) and all(sum(v[str(int(p["ballot_number"]))] for v in detail.values())==p["votes"] for p in cs)
                if not matches(detail,labels):
                    variants,diagnostic=alternatives(archive,folder,ct,roster,cs)
                    a.setdefault("diagnostics",[]).append({"contest_id":cid,**diagnostic})
                    # Multiple independently reconciling levels may be used only
                    # if they produce identical town totals and labels.
                    if not variants and cid=="1998-council:桃园县:regional:第1选举区":
                        # District contains exactly one officially identified town.
                        # This is a geographic identity, not a recovered raw town tally.
                        if {norm(t) for t in ct["scope"]}=={"桃园市"} and {norm(t) for t in c["scope_names"]}=={"桃园市"} and diagnostic.get("town_codes")==["001"] and diagnostic.get("label_candidates",{}).get("001")==["桃園市"] and all(roster[str(int(p["ballot_number"]))]["votes"]==p["votes"] for p in cs):
                            variants=[("derived_single_town_from_official_scope",{"001":{str(int(p["ballot_number"])):p["votes"] for p in cs}},{"001":"桃園市"})]
                    if not variants:raise ValueError("no fully labelled independently reconciling raw geographic level")
                    signatures={json.dumps({norm(l[t]):v for t,v in d.items()},sort_keys=True,ensure_ascii=False) for _,d,l in variants}
                    if len(signatures)!=1:raise ValueError("raw geographic levels disagree")
                    method,detail,labels=variants[0]
                if not matches(detail,labels):raise ValueError("town reconciliation failed")
                if sum(p["votes"] for p in cs)!=c["valid_votes"]:raise ValueError("valid vote total mismatch")
                if any(v<0 for row in detail.values() for v in row.values()):raise ValueError("negative vote")
                names={norm(t) for t in labels.values()}
                if len(names)!=len(labels):raise ValueError("ambiguous township labels")
                scope={norm(t) for t in c.get("scope_names",[]) if t}
                if c["electorate"]=="regional" and scope and scope!=names:raise ValueError("existing regional scope differs")
                entries=[{"candidacy_id":p["candidacy_id"],"ballot_number":p["ballot_number"],"town":norm(labels[t]),"town_official":labels[t],"votes":detail[t][str(int(p["ballot_number"]))]} for p in cs for t in sorted(detail)]
                item={"contest_id":cid,"county":c["county_name"],"electorate":c["electorate"],"district":c["district_name"],"source_url":proof["files"][2]["url"],"source_sha256":proof["files"][2]["sha256"],"source_mirror_commit":REV,"geographic_method":method,"name_repairs":repairs,"rows":entries}
                payload["contests"].append(item);added.add(cid);a["accepted"].append({"contest_id":cid,"rows":len(entries),"towns":len(labels),"method":method,"name_repairs":repairs})
            except (ValueError,KeyError,TypeError) as e:a["rejected"].append({"contest_id":cid,"reason":str(e)})
    a["remaining"]=sorted(set(pending)-added);a["added_rows"]=sum(x["rows"] for x in a["accepted"])
    assert len({c["contest_id"] for c in payload["contests"]})==len(payload["contests"])
    if added:write(dest,payload)
write(ROOT/"reports/history-council-town-taoyuan-1998-20261130.json",report)
print(json.dumps({y:{"before":a["before"],"added":len(a["accepted"]),"rows":a["added_rows"],"remaining":len(a["remaining"])} for y,a in report["years"].items()},ensure_ascii=False))
