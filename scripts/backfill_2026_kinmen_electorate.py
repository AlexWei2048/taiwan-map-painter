"""Retrieve the official Kinmen A3 town table, reconcile the existing snapshot."""
import copy
import hashlib
import json
import re
import subprocess
import tempfile
from pathlib import Path
from guard_2026_snapshot import require_non_regression
from backfill_2026_hsinchu_miaoli_electorate import coverage,check
from discover_2026_electorate_sources_batch6 import get
ROOT=Path(__file__).resolve().parents[1]
DISCOVERY=ROOT/"reports/2026-electorate-source-discovery-batch6-20261130.json"
SOURCE=ROOT/"sources/election-2026/results-staging/kinmen-electorate-20261130.json"
ASSET=ROOT/"assets/history-2026.json"
MANIFEST=ROOT/"assets/history-2026-availability.json"
REPORT=ROOT/"reports/2026-kinmen-electorate-audit-20261130.json"
A3="https://web.cec.gov.tw/api/file/948e7cc2-1ecf-44d2-bf9c-8fa14af2eae3.pdf"
NAMES={"金城鎮":"金城镇","金沙鎮":"金沙镇","金湖鎮":"金湖镇","金寧鄉":"金宁乡","烈嶼鄉":"烈屿乡","烏坵鄉":"乌坵乡"}
KEYS=("registered_voters_male","registered_voters_female")
def numbers(line):
    return [int(x.replace(",","")) for x in re.findall(r"\d[\d,]*",line)]
def source():
    d=json.loads(DISCOVERY.read_text(encoding="utf-8"))
    f=next(x for x in d["files"] if x["url"].endswith("0473d666-cc3d-4a44-9934-c5125343e667.pdf"))
    line=next(l for l in f["text_preview"].splitlines() if "66,077" in l and "44,102" in l and "10,880" in l)
    vals=numbers(line)
    assert len(vals)==9
    council=[[i+1,*vals[3*i:3*i+3]] for i in range(3)]
    check([r[1:] for r in council],[121059,59663,61396])
    out={"year":2026,"county":"金门县","notice":"https://web.cec.gov.tw/kmec/article/66144","council_source":f["url"],"council_sha256":f["sha256"],"council":council,"council_total":[121059,59663,61396],"town_source":A3,"towns":[],"town_method":"First two labelled vote types only, exact six-town aggregate and row identity; no approximation."}
    try:
        raw,url=get(A3)
        assert raw.startswith(b"%PDF")
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"a3.pdf";p.write_bytes(raw)
            txt=subprocess.run(["pdftotext","-layout",str(p),"-"],check=True,capture_output=True,timeout=20).stdout.decode("utf-8","replace")
        out["town_sha256"]=hashlib.sha256(raw).hexdigest()
        out["town_text"]=txt[:20000]
        # Header must place county executive before township executive.
        # Accept only a single uniquely identified row per town.
        assert re.search(r"縣長\s*選舉",txt) and re.search(r"鄉\s*[（(]?\s*鎮\s*[）)]?\s*長\s*選舉",txt)
        towns=[]
        for traditional,simplified in NAMES.items():
            matches=[l for l in txt.splitlines() if re.match(r"^\s*"+traditional+r"\s+\d",l)]
            assert len(matches)==1,traditional
            v=numbers(matches[0])
            assert len(v)>=6
            towns.append([simplified,*v[:6]])
        check([r[1:4] for r in towns],[121150,59708,61442])
        check([r[4:7] for r in towns],[120893,59583,61310])
        out["towns"]=towns
        out["town_status"]="validated"
    except Exception as e:
        out["town_status"]="unresolved"
        out["town_error"]=str(e)
    return out
def reconcile(old,src):
    assert old["year"]==src["year"]==2026
    new=copy.deepcopy(old)
    added=[]; verified=[]; unresolved=[]
    def apply(matches,r,label,url):
        if len(matches)!=1:
            unresolved.append({"record":label,"reason":"nonunique match","matches":len(matches)})
            return
        p=matches[0]
        if p.get("registered_voters")!=r[0] or r[0]!=sum(r[1:]):
            unresolved.append({"record":label,"reason":"registered total differs","snapshot":p.get("registered_voters"),"source":r[0]})
            return
        if any(p.get(k) is not None and p[k]!=v for k,v in zip(KEYS,r[1:])):
            unresolved.append({"record":label,"reason":"existing gender field differs"})
            return
        verified.append(label)
        fields=[]
        for k,v in zip(KEYS,r[1:]):
            if p.get(k) is None:
                p[k]=v
                fields.append(k)
        if fields:added.append({"record":label,"fields_added":fields,"source_url":url})
    county=src["county"]
    for num,*r in src["council"]:
        apply([p for p in new["contests"] if p["county_name"]==county and p["election_id"]=="2026-council" and p["contest_id"].split(":")[-1].isdigit() and int(p["contest_id"].split(":")[-1])==num],r,"council:"+str(num),src["council_source"])
    for name,*r in src["towns"]:
        # Preserve the official alias as an explicit alternative spelling.
        names={name,"乌丘乡"} if name=="乌坵乡" else {name}
        apply([p for p in new.get("townProfiles",[]) if p["county"]==county and p["town"] in names and p["office"]=="mayor"],r[:3],"mayor_town:"+name,src["town_source"])
        apply([p for p in new["contests"] if p["county_name"]==county and p["election_id"]=="2026-township" and p["district_name"] in names],r[3:],"township:"+name,src["town_source"])
    if added:
        new["provenance"]["kinmenElectorate20261130"]={"path":str(SOURCE.relative_to(ROOT)),"method":"official district table and independently reconciled A3 town data; null fields only"}
    require_non_regression(old,new)
    return new,{"year":2026,"checked":len(verified)+len(unresolved),"verified":verified,"unresolved":unresolved,"added":added,"added_fields":sum(len(r["fields_added"]) for r in added),"town_status":src["town_status"],"town_error":src.get("town_error"),"coverage_before":coverage(old),"coverage_after":coverage(new)}
def main():
    src=source()
    SOURCE.write_text(json.dumps(src,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    raw=ASSET.read_bytes()
    manifest=json.loads(MANIFEST.read_text(encoding="utf-8"))
    assert hashlib.sha256(raw).hexdigest()==manifest["sha256"]
    old=json.loads(raw)
    new,report=reconcile(old,src)
    if new!=old:
        payload=(json.dumps(new,ensure_ascii=False,indent=2)+"\n").encode()
        ASSET.write_bytes(payload)
        manifest["sha256"]=hashlib.sha256(payload).hexdigest()
        MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in report.items() if not k.startswith("coverage_")},ensure_ascii=False))
if __name__=="__main__":main()
