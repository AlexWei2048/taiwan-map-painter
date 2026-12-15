"""Read-only map of archival statistics candidate; output only by explicit stdout."""
import csv
from decimal import Decimal
import hashlib
import json
from pathlib import Path
import sys

P = Path(__file__).resolve().parent
F = ("registered_voters","ballots_cast","valid_votes","invalid_votes")
TASK = "719d920e5bbda1c5c716975d"
BASE = "147b9a75922138f9891cc6a733819fcd0ddc7886"
TARGET = "sources/history-expansion/township-taipei-1990-official.json"
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def require(x, reason):
    if not x:
        raise SystemExit(reason)
def load(p): return json.loads(p.read_text())
def generate(formal, live, raw):
    e = load(P / "evidence-overview.json")
    require(sha(formal) == sha(live) == e["baseline_public_sha256"], "formal/Pages baseline drift")
    require(sha(raw) == e["source"]["sha256"], "original PDF does not match")
    d = load(formal)
    require((d["county"],d["date"],d["nature"],d["office"]) == ("臺北縣","1990-01-20","regular","township"),"contest scope changed")
    require(len(d["towns"]) == 29, "expected exactly 29 historic local contests")
    towns = {x["town"]:(i,x) for i,x in enumerate(d["towns"])}
    with (P/"replay-transcription.csv").open(newline="",encoding="utf-8") as fh:
        total,*lines=csv.DictReader(fh)
    require(total["town_as_printed"]=="總計" and set(towns)=={r["town_as_printed"] for r in lines} and len(lines)==29, "town key mismatch")
    fields = F+("issued_not_cast","population","candidates_male","candidates_female","elected_male","elected_female")
    for f in fields:
        require(int(total[f])==sum(int(r[f]) for r in lines), "county sum fails: "+f)
    result,checks,rates=[],[],[]
    for row in [total,*lines]:
        town,pg=row["town_as_printed"],int(row["pdf_page"])
        require(pg in (1,2) and int(row["printed_page"])==382+pg,"source page mismatch")
        v={f:int(row[f]) for f in F}
        require(v[F[0]]>=v[F[1]]==v[F[2]]+v[F[3]] and all(x>=0 for x in v.values()),"invalid ballot equation")
        extra=int(row["issued_not_cast"])
        require(0<=extra<=v[F[0]]-v[F[1]],"invalid uncast figure")
        printed=Decimal(row["turnout_pct_as_printed"])
        computed=(Decimal(100*v[F[1]])/v[F[0]]).quantize(Decimal("0.01"))
        if printed!=computed:
            rates.append([town,str(printed),str(computed)])
        if town=="總計":
            ptr="/county_partial_statistics"
            baseline=d["county_partial_statistics"]
            require(baseline[F[0]]==v[F[0]] and baseline["published_turnout_percent"]==str(printed) and all(baseline[x] is None for x in F[1:]),"county facts changed")
            previous={k:{"state":"null","value":None} for k in F[1:]}
            proposal={k:v[k] for k in F[1:]}
        else:
            idx,cur=towns[town]
            ptr=f"/towns/{idx}/statistics"
            require("statistics" not in cur,"refuse overwrite of local statistics")
            require(sum(x["votes"] for x in cur["candidates"])==cur["candidate_vote_sum"]==v[F[2]],"candidate roster ballot sum")
            for key,char in [("male","男"),("female","女")]:
                require(sum(c["gender"]==char for c in cur["candidates"])==int(row["candidates_"+key]),"candidate gender count")
                require(sum(c["gender"]==char and c["elected"] for c in cur["candidates"])==int(row["elected_"+key]),"elected gender count")
            previous={"statistics":{"state":"absent"}}
            proposal=v
        result.append(dict(town=town,level="county-aggregate" if town=="總計" else "township-contest",targetPointer=ptr,expected=previous,proposedCore=proposal,issuedNotCastAsPrinted=extra,printedTurnoutPct=str(printed),recomputedTurnoutPct=str(computed),rawPage=pg,printedPage=382+pg,evidenceId=f"official-overview-p{pg}",taskId=TASK))
        checks.append(dict(id=town,kind="turnout",electorate=v[F[0]],cast=v[F[1]],valid=v[F[2]],invalid=v[F[3]]))
    require(rates==[["中和市","58.26","58.30"]],"unexpected turnout-rate variation")
    require(sum(len(c["candidates"]) for i,c in towns.values())==78,"roster changed")
    return dict(schemaVersion=1,baseSha=BASE,targetFile=TARGET,targetSHA256=sha(formal),tasks=[TASK],contestDate=d["date"],county=d["county"],office=d["office"],nature=d["nature"],inputKind="guarded-research-candidate-not-production-patch",rows=result,
                counts=dict(townshipRows=29,newCoreTownshipFields=116,newCoreCountyFields=3,existingCountyElectorateControl=1,existingCandidateVoteControls=78,optionalTownIssuedNotCast=29,explicitZeroOptionalTown=sum(r["issued_not_cast"]=="0" for r in lines),countyIssuedNotCastControl=41),turnoutDiscrepancy=rates), checks

if __name__=="__main__":
    r,_=generate(*map(Path,sys.argv[1:4]))
    print(json.dumps(r,ensure_ascii=False,indent=2))
