"""Read-only candidate generation; deliberately outside national totals."""
import csv,hashlib,json,sys
from pathlib import Path
P=Path(__file__).resolve().parent
K=("registered_voters","ballots_cast","valid_votes","invalid_votes")
SOURCE_TASK="136f4fa78d6e869fa24b867d"
PATH="sources/history-expansion/legislative-1989-secondary-staging.json"
BASE="4b7d8aaa212d3e40be660adb95e8a93f0833afe3"
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):return json.loads(p.read_text())
def need(ok, s):
    if not ok:raise SystemExit(s)
def generate(main,live,page):
    c=read(P/"local-mountain-source-control.json")
    need(sha(main)==sha(live)==c["targetSha256"],"staging baseline drift")
    need(sha(page)==c["page820Sha256"],"wrong city chronicle scan")
    d=read(main)
    need(d["year"]==1989 and d["date"]=="1989-12-02" and d["office"]=="legislative","event mismatch")
    q=[x for x in d["contests"] if x["electorate"]=="mountain"]
    need(len(q)==1 and q[0]["district"]=="山地山胞選舉區","national reference mismatch")
    nat={x["number"]:x for x in q[0]["candidates"]}
    local=d["localResearch"]
    need(not any(x.get("county")=="新竹市" and (x.get("district")==q[0]["district"] or x.get("electorate")=="mountain") for x in local["townGroups"]+local.get("localCandidateReturns",[])),"existing scoped mountain returns; do not duplicate")
    stats=[r for r in local["localStats"] if r["county"]=="新竹市" and r["ballot"]=="山地原住民"]
    need(len(stats)==1 and tuple(stats[0][k] for k in K)==(165,93,88,5),"published city control changed")
    with (P/"candidate-evidence.csv").open(newline="") as f:obs=list(csv.DictReader(f))
    mountain=[r for r in obs if r["electorate"]=="mountain"]; plains=[r for r in obs if r["electorate"]=="plains"]
    need(len(mountain)==6 and len(plains)==5,"unexpected city ballot rows")
    held=sum(int(r["hsinchu_city_votes_printed"]) for r in plains)
    ps=[r for r in local["localStats"] if r["county"]=="新竹市" and r["ballot"]=="平地原住民"]
    need(len(ps)==1 and held==48 and ps[0]["valid_votes"]==57,"plains not same conflict")
    results=[]
    for r in mountain:
        n=int(r["ballot_number"]); v=int(r["hsinchu_city_votes_printed"]); ref=nat[n]
        need(r["name"]==ref["name"] and v<=ref["votes"] and int(r["vote_page"])==820,"identity or geographic vote mismatch")
        results.append(dict(ballotNumber=n,candidateName=r["name"],votes=v,field="votes_in_city_reporting_scope",oldValue={"state":"not_connected"},nationwideReferenceVotes=ref["votes"],sourceId="hsinchu-820-table-3-5"))
    need(len({r["ballotNumber"] for r in results})==6 and sum(r["votes"] for r in results)==88 and 88+5==93<=165,"mountain count not reconciled")
    return dict(schemaVersion=1,baseSha=BASE,targetFile=PATH,status="review-only-city-local-reporting",taskId=SOURCE_TASK,relatedTasks=["27af7a38bbb4db576fbf152c"],electionDate=d["date"],office=d["office"],nature="regular",electorate="mountain",originalDistrict=q[0]["district"],reportingCounty="新竹市",grain="city-local-only",candidatePersonalVotes=results,formalCityStats={k:stats[0][k] for k in K},unchangedNationwide=True,legalAdditionalSeats=0,heldPlains={"candidatePrintedSubtotal":held,"existingCityValidVotes":57,"unallocated":9,"status":"conflict_hold_no_distribution"},notes=["地方志轉錄，表內山地6人只為新竹市全部地方票的可審候選，並非全域得票。","不改區域兩個票數異文；不把黨籍配對當正式推薦。"])
if __name__=="__main__":
    print(json.dumps(generate(*map(Path,sys.argv[1:4])),ensure_ascii=False,indent=2))
