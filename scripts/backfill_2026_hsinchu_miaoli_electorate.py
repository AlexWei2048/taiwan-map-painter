"""Reconcile official Hsinchu City and Miaoli electorate data; audit remaining sex-count gaps."""
import copy
import hashlib
import json
from collections import defaultdict
from pathlib import Path
from guard_2026_snapshot import require_non_regression

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"sources/election-2026/results-staging/hsinchu-city-miaoli-electorate-20261130.json"
ASSET=ROOT/"assets/history-2026.json"
MANIFEST=ROOT/"assets/history-2026-availability.json"
REPORT=ROOT/"reports/2026-hsinchu-miaoli-electorate-audit-20261130.json"
KEYS=("registered_voters_male","registered_voters_female")

def coverage(shard):
    groups=defaultdict(lambda: {"expected":0,"complete":0,"missing":[],"invalid":[]})
    for p in shard["contests"]:
        key=(p["county_name"],p["election_id"].removeprefix("2026-"))
        groups[key]["expected"]+=1
        inspect(p,p["contest_id"],groups[key])
    for p in shard.get("townProfiles",[]):
        if p["office"]!="mayor":
            continue
        key=(p["county"],"mayor_town")
        groups[key]["expected"]+=1
        inspect(p,p["town"],groups[key])
    return [{"county":county,"office":office,**data} for (county,office),data in sorted(groups.items())]

def inspect(p,label,g):
    a,b=(p.get(k) for k in KEYS)
    if a is None or b is None:
        g["missing"].append(label)
    elif type(a)!=int or type(b)!=int or min(a,b)<0 or a+b!=p.get("registered_voters"):
        g["invalid"].append(label)
    else:
        g["complete"]+=1

def check(rows,expected):
    assert all(len(r)==3 and all(type(v)==int and v>=0 for v in r) and r[0]==r[1]+r[2] for r in rows)
    assert [sum(r[i] for r in rows) for i in range(3)]==expected

def reconcile(old,src):
    assert old["year"]==src["year"]==2026
    new=copy.deepcopy(old)
    added=[]; verified=[]; unresolved=[]
    def apply(matches,r,label,url):
        if len(matches)!=1:
            unresolved.append({"record":label,"reason":"nonunique match","matches":len(matches)})
            return
        p=matches[0]
        if p.get("registered_voters")!=r[0]:
            unresolved.append({"record":label,"reason":"registered total differs","snapshot":p.get("registered_voters"),"source":r[0]})
            return
        if any(p.get(k) is not None and p[k]!=v for k,v in zip(KEYS,r[1:])):
            unresolved.append({"record":label,"reason":"existing gender field differs","snapshot":[p.get(k) for k in KEYS],"source":r[1:]})
            return
        verified.append(label)
        fields=[]
        for k,v in zip(KEYS,r[1:]):
            if p.get(k) is None:
                p[k]=v
                fields.append(k)
        if fields:
            added.append({"record":label,"fields_added":fields,"source_url":url})
    for d in src["counties"]:
        county=d["county"]
        towns=d["towns"]; council=d["council"]
        offices=d["town_columns"][1:]
        assert len(towns)==len({r[0] for r in towns})==(3 if county=="新竹市" else 18)
        assert len(council)==len({r[0] for r in council})==d["regional_districts"]+2
        assert all(len(r)==1+3*len(offices) for r in towns)
        assert [r[0] for r in council]==list(range(1,len(council)+1))
        totals={}
        for i,office in enumerate(offices):
            totals[office]=d["totals"][3*i:3*i+3]
            check([r[1+3*i:4+3*i] for r in towns],totals[office])
        check([r[1:] for r in council],d["council_total"])
        check([r[1:] for r in council[:d["regional_districts"]]],totals["regional"])
        assert council[-2][1:]==totals["plains"] and council[-1][1:]==totals["mountain"]
        apply([p for p in new["contests"] if p["county_name"]==county and p["election_id"]=="2026-mayor"],totals["mayor"],"mayor:"+county,d["town_source"])
        for num,*r in council:
            apply([p for p in new["contests"] if p["county_name"]==county and p["election_id"]=="2026-council" and p["contest_id"].split(":")[-1].isdigit() and int(p["contest_id"].split(":")[-1])==num],r,"council:"+county+":"+str(num),d["district_source"])
        for name,*r in towns:
            apply([p for p in new.get("townProfiles",[]) if p["county"]==county and p["town"]==name and p["office"]=="mayor"],r[:3],"mayor_town:"+county+":"+name,d["town_source"])
            if "township" in offices:
                i=offices.index("township")
                apply([p for p in new["contests"] if p["county_name"]==county and p["election_id"]=="2026-township" and p["district_name"]==name],r[3*i:3*i+3],"township:"+county+":"+name,d["town_source"])
    key="hsinchuMiaoliElectorate20261130"
    if added:
        record={"path":str(SOURCE.relative_to(ROOT)),"method":"unique district match and exact electorate totals; fill null only"}
        if key in new["provenance"] and new["provenance"][key]!=record:
            raise ValueError("provenance conflict")
        new["provenance"][key]=record
    require_non_regression(old,new)
    return new,{"year":2026,"source":str(SOURCE.relative_to(ROOT)),"checked":len(verified)+len(unresolved),"verified":verified,"unresolved":unresolved,"added":added,"added_fields":sum(len(r["fields_added"]) for r in added),"coverage_before":coverage(old),"coverage_after":coverage(new),"coverage_scope":"Existing contests and mayor-town profiles only; does not claim absent geographic rows are complete."}

def main():
    raw=ASSET.read_bytes()
    manifest=json.loads(MANIFEST.read_text(encoding="utf-8"))
    assert hashlib.sha256(raw).hexdigest()==manifest["sha256"]
    old=json.loads(raw)
    new,report=reconcile(old,json.loads(SOURCE.read_text(encoding="utf-8")))
    if new!=old:
        payload=(json.dumps(new,ensure_ascii=False,indent=2)+"\n").encode()
        ASSET.write_bytes(payload)
        manifest["sha256"]=hashlib.sha256(payload).hexdigest()
        MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in report.items() if not k.startswith("coverage_")},ensure_ascii=False))
if __name__=="__main__":
    main()
