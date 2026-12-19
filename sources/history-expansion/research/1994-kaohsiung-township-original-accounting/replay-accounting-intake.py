"""Prepare scoped optional ballot-accounting proposals, never write production."""
import csv, hashlib, json, sys
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
P=Path(__file__).resolve().parent
BASE="147b9a75922138f9891cc6a733819fcd0ddc7886"
TASK="b8a6840b2c9ce5f7b1674723"
TARGETS=["sources/history-1994-township.json","assets/history-local-1994.json"]
CORE=("registered_voters","ballots_cast","valid_votes","invalid_votes")
OPTIONAL=("issued_not_cast","issued_ballots","unused_ballots")
def load(path): return json.loads(path.read_text(encoding="utf-8"))
def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def read(name):
    with (P/name).open(newline="",encoding="utf-8") as f:
        return list(csv.DictReader(f))
def check(ok,msg):
    if not ok: raise SystemExit(msg)
def rate(a,b):
    return str((Decimal(a)*100/b).quantize(Decimal(".01"),rounding=ROUND_HALF_UP))
def generate(source,asset,published,public_asset,original):
    inputs=(source,asset)
    info=load(P/"intake-source-control.json")
    check(sha(original)==info["originalPdfSha256"],"original mismatch")
    for i,live in enumerate((published,public_asset)):
        check(sha(inputs[i])==sha(live)==info["targetSha256"][TARGETS[i]],"main / Pages / pinned baseline differ")
    src,run=map(load,inputs)
    groups=[(i,c) for i,c in enumerate(src["counties"]) if c["county"]=="高雄縣"]
    check(len(groups)==1 and src["date"]=="1994-01-29" and run["year"]==1994,"date or original county changed")
    j,g=groups[0]
    profiles={x["town"]:(i,x) for i,x in enumerate(g["districts"])}
    contests={c["contest_id"]:(i,c) for i,c in enumerate(run["contests"]) if c["contest_id"].startswith("1994-township:高雄县:regional:")}
    cand={c["candidacy_id"]:c for c in run["candidacies"]}
    rows=read("town-accounting.csv"); people=read("candidate-image-crosscheck.csv")
    check(len(profiles)==len(contests)==len(rows)==27 and len({r["town"] for r in rows})==27,"scope count changed")
    check(len(people)==66 and len({r["candidacy_id"] for r in people})==66,"nominee controls")
    for r in people:
        v=cand[r["candidacy_id"]]
        check(int(r["votes"])==v["votes"] and (r["marked_elected"]=="True") is v["elected_official"] and r["main_name"]==v["candidate_name_official"],"existing candidate facts changed")
    out=[]; checked=[]; control=[]; rates=0
    all_fields=CORE+OPTIONAL
    for r in rows:
        t=r["town"]; ci=r["contest_id"]; pi,x=profiles[t]; si,y=contests[ci]
        v={f:int(r[f]) for f in all_fields}
        check(t==y["district_name_official"] and y["election_date"]=="1994-01-29","historical town mismatch")
        check([v[f] for f in CORE]==x["profile"]==[y[f] for f in CORE],"formal core conflict")
        n,c,w,i=(v[f] for f in CORE); un,issued,unused=(v[f] for f in OPTIONAL)
        check(all(q>=0 for q in v.values()) and n>=c==w+i and issued==c+un and n==issued+unused,"ballot accounting")
        check(rate(issued,n)==r["printed_turnout_pct"] and rate(c,n)==r["calc_cast_turnout_pct"],"denominator drift")
        rates+=rate(issued,n)!=rate(c,n)
        check(sum(int(q["votes"]) for q in people if q["town"]==t)==w,"vote controls changed")
        statuses=[]
        for f in OPTIONAL:
            exists=f in x or f in y
            if exists: check(f in x and f in y and x[f]==y[f]==v[f],"optional field overlap: "+ci+"/"+f)
            statuses.append(exists)
        check(len(set(statuses))==1,"partially occupied group")
        row=dict(town=t,contestId=ci,sourcePage=int(r["pdf_page"]),printedPage=int(r["printed_page"]),evidenceId="accounting-p"+r["pdf_page"],values={k:v[k] for k in OPTIONAL},rawIssuedRate=r["printed_turnout_pct"],rawCastRate=r["calc_cast_turnout_pct"])
        check(row["printedPage"]==row["sourcePage"]+2 and row["sourcePage"] in [1,2],"source locator")
        if statuses[0]:
            control.append(row)
        else:
            out.append(dict(**row,expected={"state":"missing_in_both_mirrors"},targets=[dict(file=TARGETS[0],pointer=f"/counties/{j}/districts/{pi}"),dict(file=TARGETS[1],pointer=f"/contests/{si}")]))
        checked.append(dict(id=t,kind="turnout",electorate=n,cast=c,valid=w,invalid=i))
    check(len(out)==26 and len(control)==1 and control[0]["town"]=="梓官鄉","proposal scope changed")
    check(rates==8,"unexpected turnout-rate differences")
    sums={k:sum(int(r[k]) for r in rows) for k in all_fields}
    printed=dict(zip(all_fields,(753209,596289,582302,13987,32,596321,156889)))
    check(all(sums[k]==printed[k] for k in all_fields if k!="unused_ballots") and printed["unused_ballots"]==sums["unused_ballots"]+1,"county control mismatches")
    check(g["profile_totals"]==[printed[k] for k in CORE],"county formal core changed")
    return dict(schemaVersion=1,baseSha=BASE,taskId=TASK,office="township",nature="regular",date="1994-01-29",county="高雄縣",status="optional-only-needs-main-adapter",newOptionalValues=78,noCoreIncrement=True,mirroredLocations=156,issuedNotCastOriginalZeros=sum(x["values"]["issued_not_cast"]==0 for x in out),rows=out,alreadyAdopted=control,countyControl=dict(asPrinted=printed,townSum=sums,preserveUnusedBallotDifference=1),differentRateDenominatorCount=rates),checked
if __name__=="__main__":
    d,_=generate(*map(Path,sys.argv[1:6]))
    print(json.dumps(d,ensure_ascii=False,indent=2))
