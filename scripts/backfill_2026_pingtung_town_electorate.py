"""Fill null electorate sex counts in the published 2026 Pingtung snapshot."""
import copy
import hashlib
import json
from pathlib import Path
from guard_2026_snapshot import require_non_regression
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"sources/election-2026/results-staging/pingtung-town-electorate-20261130.json"
ASSET=ROOT/"assets/history-2026.json"
MANIFEST=ROOT/"assets/history-2026-availability.json"
REPORT=ROOT/"reports/2026-pingtung-town-electorate-audit-20261130.json"

def reconcile(old, src):
    assert old["year"]==src["year"]==2026 and src["county"]=="屏东县"
    rows=src["towns"]
    assert len(rows)==len({r[0] for r in rows})==33
    for offset,total in ((1,src["mayor_total"]),(4,src["township_total"])):
        assert all(len(r)==7 and all(type(x)==int and x>=0 for x in r[offset:offset+3]) and r[offset]==r[offset+1]+r[offset+2] for r in rows)
        assert [sum(r[offset+i] for r in rows) for i in range(3)]==total
    new=copy.deepcopy(old)
    keys=("registered_voters_male","registered_voters_female")
    verified=[]; added=[]; unresolved=[]
    def apply(matches,r,label):
        if len(matches)!=1:
            unresolved.append({"record":label,"reason":"nonunique match","count":len(matches)})
            return
        p=matches[0]
        if p.get("registered_voters")!=r[0]:
            unresolved.append({"record":label,"reason":"registered total differs","snapshot":p.get("registered_voters"),"source":r[0]})
            return
        if any(p.get(k) is not None and p[k]!=v for k,v in zip(keys,r[1:])):
            unresolved.append({"record":label,"reason":"gender conflict","snapshot":[p.get(k) for k in keys],"source":r[1:]})
            return
        verified.append(label)
        fields=[]
        for k,v in zip(keys,r[1:]):
            if p.get(k) is None:
                p[k]=v
                fields.append(k)
        if fields:
            added.append({"record":label,"fields_added":fields})
    for name,*r in rows:
        apply([p for p in new.get("townProfiles",[]) if p["county"]==src["county"] and p["town"]==name and p["office"]=="mayor"],r[:3],"mayor_town:"+name)
        apply([p for p in new["contests"] if p["county_name"]==src["county"] and p["election_id"]=="2026-township" and p["district_name"]==name],r[3:],"township:"+name)
    key="pingtungTownElectorate20261130"
    if added:
        record={"path":str(SOURCE.relative_to(ROOT)),"source_url":src["source_url"],"method":"unique town and office match; exact registered total; null fields only"}
        if key in new["provenance"] and new["provenance"][key]!=record:
            raise ValueError("provenance conflict")
        new["provenance"][key]=record
    require_non_regression(old,new)
    return new,{"year":2026,"county":src["county"],"source":str(SOURCE.relative_to(ROOT)),"checked":len(verified)+len(unresolved),"verified":verified,"unresolved":unresolved,"added":added,"added_fields":sum(len(r["fields_added"]) for r in added)}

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
