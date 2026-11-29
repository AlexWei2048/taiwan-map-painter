"""Conservatively extend 2026 council town detail from TaiwanVotes CSV.
Never allocate votes or overwrite a previously published row.
"""
import copy,csv,hashlib,io,json,re,sys,unicodedata
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.parse import quote
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from opencc import OpenCC
from guard_2026_snapshot import require_non_regression
from build_2026_official_results import save
ROOT=Path(__file__).resolve().parents[1]
asset=ROOT/"assets/history-2026.json"
manifest=ROOT/"assets/history-2026-availability.json"
old=json.loads(asset.read_text(encoding="utf-8"))
new=copy.deepcopy(old)
m=json.loads(manifest.read_text(encoding="utf-8"))
assert hashlib.sha256(asset.read_bytes()).hexdigest()==m["sha256"]
cc=OpenCC("t2s")
tc=OpenCC("s2t")
def norm(s):return re.sub(r"\s+","",cc.convert(str(s)).replace("臺","台"))
def name_key(s):
    return "".join(x for x in unicodedata.normalize("NFKC",norm(s)).casefold().replace("\u02bc","’") if not unicodedata.category(x).startswith(("P","Z")))
def han_prefix(s):
    match=re.fullmatch(r"([\u3400-\u9fff]{2,})([a-z\u00c0-\u024f]+)?",name_key(s))
    return match.group(1) if match else None
def names_match(raw,c,others):
    key=name_key(raw)
    names=[c["candidate_name"],c["candidate_name_official"]]
    if key and key in {name_key(n) for n in names}:return "normalized_exact"
    # Permit only omission of a Latin-script suffix from an identical full Han name.
    # No substitution of Han characters or conflicting Latin names.
    prefix=han_prefix(raw)
    if prefix and all(han_prefix(n)!=prefix for other in others if other["candidate_id"]!=c["candidate_id"] for n in (other["candidate_name"],other["candidate_name_official"])):
        for n in names:
            nk=name_key(n)
            if han_prefix(n)==prefix and (key==prefix or nk==prefix):
                return "identical_han_name_latin_suffix_omitted"
    return None
def official_county(s):return tc.convert(s).replace("台","臺")
def download(item):
    county,kind=item
    url="https://taiwanvotes.tw/data/csv/"+quote(kind+"_2026_"+official_county(county)+".csv")
    try:
        with urlopen(Request(url,headers={"User-Agent":"IslandPaletteDataAudit/1.0"}),timeout=20) as r:
            if not r.geturl().startswith(("https://taiwanvotes.tw/","https://www.taiwanvotes.tw/")):raise ValueError("redirect outside source")
            data=r.read(16000000)
        reader=csv.DictReader(io.StringIO(data.decode("utf-8-sig")))
        required={"縣市","鄉鎮市區","村里","選區","號次","候選人","得票數"}
        if not required.issubset(reader.fieldnames or []):raise ValueError("unexpected columns "+str(reader.fieldnames))
        return item,url,list(reader),hashlib.sha256(data).hexdigest(),None
    except Exception as e:return item,url,[],None,str(e)[:300]
towns=defaultdict(set)
existing=defaultdict(set)
primary={}
for row in old["rows"]:
    if row["type"]=="mayor" and row["level"]=="town":towns[row["county"]].add(row["town"])
    if row["type"]=="council":
        if row["level"]=="town":existing[row["candidateId"]].add(row["town"])
        if row["level"]=="district":primary[row["candidateId"]]=row
members=defaultdict(list)
for c in old["candidacies"]:members[c["contest_id"]].append(c)
groups=defaultdict(list)
for d in old["contests"]:
    if d["election_id"]!="2026-council" or any(existing[c["candidate_id"]] for c in members[d["contest_id"]]):continue
    kind={"regional":"縣市議員","plains":"平地原住民議員","mountain":"山地原住民議員"}.get(d["electorate"])
    if kind:groups[d["county_name"],kind].append(d)
def district_num(s):
    s=norm(s)
    match=re.fullmatch(r"(?:.*?[市县])?第?0*(\d+)(?:选举区)?(?:[（(].*?[）)])?",s)
    return int(match.group(1)) if match else None
audits=[];added=[]
with ThreadPoolExecutor(max_workers=6) as pool: downloads=list(pool.map(download,sorted(groups)))
for item,url,rows,digest,error in downloads:
    county,kind=item
    report={"county":county,"kind":kind,"source_url":url,"sha256":digest,"rows_read":len(rows),"error":error,"accepted":[],"rejected":[]}
    audits.append(report)
    if error:continue
    bynum=defaultdict(list)
    for r in rows:
        if norm(r["縣市"])==norm(county):bynum[district_num(r["選區"])].append(r)
    townmap={norm(t):t for t in towns[county]}
    for d in groups[item]:
        did=d["contest_id"];num=int(did.split(":")[-1]);cs=members[did]
        try:
            local=bynum[num]
            if not local:raise ValueError("no matching district")
            byballot={str(int(c["ballot_number"])):c for c in cs}
            counts=defaultdict(lambda:defaultdict(int));seen=set();aliases=set()
            for r in local:
                t=townmap.get(norm(r["鄉鎮市區"]))
                if not t:raise ValueError("missing/unrecognized township")
                b=str(int(r["號次"]));c=byballot[b];cid=c["candidate_id"]
                method=names_match(r["候選人"],c,cs)
                if not method:raise ValueError("name mismatch: "+json.dumps({"ballot":b,"csv":r["候選人"],"display":c["candidate_name"],"official":c["candidate_name_official"]},ensure_ascii=False))
                if norm(r["候選人"]) not in {norm(c["candidate_name"]),norm(c["candidate_name_official"])}:
                    aliases.add((cid,r["候選人"],c["candidate_name_official"],method))
                v=int(r["得票數"].replace(",",""))
                if v<0:raise ValueError("negative vote")
                k=(cid,t,norm(r["村里"]))
                if k in seen:raise ValueError("duplicate or ambiguous lowest level row")
                seen.add(k);counts[cid][t]+=v
            if set(counts)!={c["candidate_id"] for c in cs}:raise ValueError("incomplete roster")
            coverage=[set(counts[c["candidate_id"]]) for c in cs]
            if not coverage[0] or any(x!=coverage[0] for x in coverage):raise ValueError("inconsistent township coverage")
            if any(sum(counts[c["candidate_id"]].values())!=c["votes"] for c in cs):raise ValueError("candidate sums disagree")
            # Regional boundaries must be explicitly named; never turn a district-only aggregate into town rows.
            if len(coverage[0])==1:raise ValueError("single-town data requires independent scope verification")
            for c in cs:
                cid=c["candidate_id"]
                for town,v in sorted(counts[cid].items()):
                    new["rows"].append({**primary[cid],"level":"town","town":town,"votes":v})
            itemreport={"contest_id":did,"towns":sorted(coverage[0]),"candidate_count":len(cs),"added_rows":sum(len(x) for x in counts.values()),"source_url":url,"name_aliases":sorted(aliases)}
            added.append(itemreport);report["accepted"].append(itemreport)
        except (ValueError,KeyError,TypeError) as e:report["rejected"].append({"contest_id":did,"reason":str(e)})
report_path=ROOT/"reports/2026-council-town-final-name-audit.json"
audit={"year":2026,"source":"視覺化速查選舉資料庫（taiwanvotes.tw）","source_index":"https://taiwanvotes.tw/download/","license":"https://creativecommons.org/licenses/by/4.0/","original_license":"https://data.gov.tw/license","source_version":"2026-07-04+sha256:84740535b1f4","method":"Aggregate village counts to town, exact candidate identity and vote-total reconciliation; only add missing complete districts; derived secondary source pending official cross-check","downloads":audits,"added":added,"missing_before":sum(len(v) for v in groups.values()),"missing_after":sum(len(v) for v in groups.values())-len(added)}
save(audit,report_path)
if added:
    new["provenance"]["taiwanVotesCouncilTownFinalName20261129"]={"path":str(report_path.relative_to(ROOT)),"source":audit["source"],"license":audit["license"],"original_license":audit["original_license"],"source_version":audit["source_version"],"added":added}
    require_non_regression(old,new)
    save(new,asset);m["sha256"]=hashlib.sha256(asset.read_bytes()).hexdigest();save(m,manifest)
print(json.dumps({"downloads":len(audits),"districts_added":len(added),"rows_added":sum(r["added_rows"] for r in added)},ensure_ascii=False))
