"""Fill missing electorate gender fields only after exact snapshot reconciliation."""
import copy
import hashlib
import json
from pathlib import Path
from guard_2026_snapshot import require_non_regression

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"sources/election-2026/results-staging/electorate-gender-batch-20261130.json"
ASSET=ROOT/"assets/history-2026.json"
MANIFEST=ROOT/"assets/history-2026-availability.json"
REPORT=ROOT/"reports/2026-electorate-gender-batch-audit-20261130.json"

def check(rows,expected):
    assert all(len(r)==3 and all(type(v)==int and v>=0 for v in r) and r[0]==r[1]+r[2] for r in rows)
    assert [sum(r[i] for r in rows) for i in range(3)]==expected

def reconcile(old,src):
    assert old["year"]==src["year"]==2026
    assert len(src["mayor"])==22 and len({r[0] for r in src["mayor"]})==22
    check([r[1:] for r in src["mayor"]],src["mayor_total"])
    new=copy.deepcopy(old)
    added=[]; verified=[]; unresolved=[]
    keys=("registered_voters_male","registered_voters_female")
    def apply(matches,row,label,source):
        if len(matches)!=1:
            unresolved.append({"record":label,"reason":"missing or ambiguous match","matches":len(matches)})
            return
        p=matches[0]
        if p.get("registered_voters")!=row[0]:
            unresolved.append({"record":label,"reason":"registered total differs","snapshot":p.get("registered_voters"),"source":row[0]})
            return
        if any(p.get(k) is not None and p[k]!=v for k,v in zip(keys,row[1:])):
            unresolved.append({"record":label,"reason":"existing gender value differs","snapshot":[p.get(k) for k in keys],"source":row[1:]})
            return
        verified.append(label)
        fields=[]
        for k,v in zip(keys,row[1:]):
            if p.get(k) is None:
                p[k]=v
                fields.append(k)
        if fields:
            added.append({"record":label,"fields_added":fields,"source_url":source})
    for county,*r in src["mayor"]:
        apply([p for p in new["contests"] if p["county_name"]==county and p["election_id"]=="2026-mayor"],r,"mayor:"+county,src["sources"]["mayor"])
    for data in src["counties"]:
        county=data["county"]; url=src["sources"][data["source"]]
        towns=data["towns"]; council=data["council"]
        assert len({r[0] for r in towns})==len(towns)
        assert len({r[0] for r in council})==len(council)
        check([r[1:] for r in council],data["council_total"])
        check([r[1:4] for r in towns],next(r[1:] for r in src["mayor"] if r[0]==county))
        check([r[4:7] for r in towns],data["township_total"])
        for num,*r in council:
            apply([p for p in new["contests"] if p["county_name"]==county and p["election_id"]=="2026-council" and p["contest_id"].split(":")[-1].isdigit() and int(p["contest_id"].split(":")[-1])==num],r,"council:"+county+":"+str(num),url)
        for name,*r in towns:
            apply([p for p in new.get("townProfiles",[]) if p["county"]==county and p["town"]==name and p["office"]=="mayor"],r[:3],"mayor_town:"+county+":"+name,url)
            apply([p for p in new["contests"] if p["county_name"]==county and p["election_id"]=="2026-township" and p["district_name"]==name],r[3:],"township:"+county+":"+name,url)
    provenance={"path":str(SOURCE.relative_to(ROOT)),"sources":src["sources"],"method":"exact electorate total and unique contest match; null fields only"}
    k="electorateGenderBatch20261130"
    if added:
        if k in new["provenance"] and new["provenance"][k]!=provenance:
            raise ValueError("provenance conflict")
        new["provenance"][k]=provenance
    require_non_regression(old,new)
    return new,{"year":2026,"source":str(SOURCE.relative_to(ROOT)),"checked":len(verified)+len(unresolved),"verified":verified,"unresolved":unresolved,"added":added,"added_fields":sum(len(r["fields_added"]) for r in added)}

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
    print(json.dumps(report,ensure_ascii=False))

if __name__=="__main__":
    main()
