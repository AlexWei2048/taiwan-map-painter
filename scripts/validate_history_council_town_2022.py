"""Validate 2022 existing town-level rows against the certified candidate snapshot.
This is a normalization of already stored source rows, not newly acquired votes.
"""
import hashlib,json,re,unicodedata
from collections import defaultdict
from pathlib import Path
from opencc import OpenCC
ROOT=Path(__file__).resolve().parents[1]
cc=OpenCC("t2s")
def norm(s):return re.sub(r"\s+","",cc.convert(unicodedata.normalize("NFKC",str(s or ""))).replace("臺","台").replace("坵","丘"))
def name(s):return "".join(c for c in norm(s).casefold() if not unicodedata.category(c).startswith(("P","Z")))
def kind(s):return {"plainsIndigenous":"plains","mountainIndigenous":"mountain"}.get(s,s)
def district(s):
    m=re.search(r"第0*(\d+)(?:选举区|选区)",norm(s))
    return int(m[1]) if m else None
def key(c,e,d):return norm(c),kind(e),district(d)
def dump(p,d):p.write_text(json.dumps(d,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
path=ROOT/"assets/history-2022.json";raw=path.read_bytes();s=json.loads(raw);sha=hashlib.sha256(raw).hexdigest()
contests=[c for c in s["contests"] if c["election_id"]=="2022-council"]
assert len(contests)==215
members=defaultdict(list)
for c in s["candidacies"]:members[c["contest_id"]].append(c)
rows=defaultdict(list)
for r in s["rows"]:
    if r["type"]=="council" and r["level"]=="town":rows[key(r["county"],r["electorate"],r["district"])].append(r)
payload={"schemaVersion":1,"year":2022,"baseSnapshotSha256":sha,"sourceIndex":"https://taiwanvotes.tw/download/","attribution":"中選會選舉資料庫（含選舉區資料）；TaiwanVotes 轉錄，政府資料開放授權條款第1版。","license":"https://data.gov.tw/license","contests":[]}
audit={"source":"assets/history-2022.json","sha256":sha,"expected":215,"existing_town_rows":sum(map(len,rows.values())),"accepted":[],"rejected":[],"method":"validate and normalize existing source rows; no new raw vote acquisition"}
seen_contest=set()
for c in contests:
    cid=c["contest_id"];cs=members[cid];k=key(c["county_name"],c["electorate"],c.get("district_name_official") or c["district_name"])
    try:
        if not k[2] or k in seen_contest:raise ValueError("ambiguous contest key")
        seen_contest.add(k)
        local=rows[k]
        ids={str(int(p["ballot_number"])):p for p in cs}
        if not local or not ids or len(ids)!=len(cs):raise ValueError("missing candidate or town rows")
        counts=defaultdict(dict);labels={}
        for r in local:
            t=norm(r["town"]);n=str(int(r["number"]));p=ids[n]
            if not re.fullmatch(r"[\u3400-\u9fff]{1,15}[市镇乡区]",t):raise ValueError("invalid town label")
            if name(r["name"]) not in {name(p["candidate_name"]),name(p["candidate_name_official"])}:raise ValueError("candidate name mismatch "+n)
            if t in counts[n]:raise ValueError("duplicate town row")
            v=r["votes"]
            if not isinstance(v,int) or v<0:raise ValueError("invalid votes")
            counts[n][t]=v;labels[t]=r["town"]
        if set(counts)!=set(ids) or len({frozenset(v) for v in counts.values()})!=1:raise ValueError("inconsistent candidate coverage")
        if any(sum(counts[n].values())!=p["votes"] for n,p in ids.items()):raise ValueError("candidate total differs")
        if sum(p["votes"] for p in cs)!=c["valid_votes"]:raise ValueError("district valid vote mismatch")
        scope={norm(t) for t in c.get("scope_names",[]) if t}
        if kind(c["electorate"])=="regional" and scope and set(labels)!=scope:raise ValueError("regional scope differs "+str(sorted(scope^set(labels))))
        if len(labels)==1 and set(labels)!=scope:raise ValueError("single town not independently supported")
        entries=[{"candidacy_id":p["candidacy_id"],"ballot_number":p["ballot_number"],"town":t,"town_official":labels[t],"votes":v} for n,p in ids.items() for t,v in sorted(counts[n].items())]
        payload["contests"].append({"contest_id":cid,"county":c["county_name"],"electorate":kind(c["electorate"]),"district":c["district_name"],"source_url":"https://taiwanvotes.tw/download/","source_snapshot_sha256":sha,"geographic_method":"validated_existing_snapshot_rows","rows":entries})
        audit["accepted"].append({"contest_id":cid,"rows":len(entries)})
    except (ValueError,KeyError,TypeError) as e:audit["rejected"].append({"contest_id":cid,"county":c["county_name"],"district":c["district_name"],"reason":str(e)})
dest=ROOT/"assets/history-council-town-2022.json"
if dest.exists():raise ValueError("refusing to overwrite existing archive")
if payload["contests"]:dump(dest,payload)
audit["accepted_count"]=len(audit["accepted"]);audit["rows"]=sum(x["rows"] for x in audit["accepted"])
dump(ROOT/"reports/history-council-town-2022-audit-20261130.json",audit)
print(json.dumps({k:audit[k] for k in ("expected","existing_town_rows","accepted_count","rows","rejected")},ensure_ascii=False))
