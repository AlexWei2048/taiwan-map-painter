"""Read fixed formal inputs and local primary files; never write production."""
import csv,hashlib,json,re,subprocess,sys
from decimal import Decimal
from pathlib import Path
P=Path(__file__).resolve().parent
TASK90="19f154f1a62889b7335e3185"
TASK94="33a764fb950cfb20a7c52332"
BASE="13f39997a08347862763dcb63ab90c823c4b6eb9"
KEYS=["registered_voters","ballots_cast","valid_votes","invalid_votes"]
PATHS=["sources/history-1994-township.json","assets/history-local-1994.json","history-coverage.js","sources/history-expansion/research/1989-1990-taoyuan/evidence.json"]
def load(p):return json.loads(p.read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def need(ok,why):
    if not ok:raise SystemExit(why)
def pdf(p,l,r):
    return subprocess.check_output(["pdftotext","-layout","-f",str(l),"-l",str(r),p,"-"],text=True,stderr=subprocess.DEVNULL).splitlines()
def generate(formal,live,originals):
    prev=load(P/"evidence.json")
    control=load(P/"taoyuan-intake-source.json")
    for path,n in zip(PATHS,["history-1994-township.json","history-local-1994.json","history-coverage.js","taoyuan-early.json"]):
        need(sha(formal/n)==sha(live/n)==control["targetSha256"][path],"formal/public base drift "+path)
    for k,s in prev["sources"].items():
        need(sha(originals/(k+".pdf"))==s["sha256"],"full PDF changed "+k)
    lines=pdf(originals/"guishan.pdf",16,16)
    g90=next(x for x in lines if "53,100" in x and "曾忠義" in x)
    g94=next(x for x in lines if "53,373" in x and "曾忠義" in x)
    need(re.search(r"79\s+1\s+20\s+53,100\s+3\s+_\s+_\s+40,258\s+39,058\s+1,200\s+_\s+曾忠義\s+75.82",g90),"unclosed Guishan 1990 source row")
    need(re.search(r"83\s+1\s+29\s+53,373\s+2\s+1\s+1\s+38,228\s+37,261\s+967\s+1\s+曾忠義\s+71.62",g94),"unclosed Guishan 1994 source row")
    for k in ("luzhu","luzhu_crosscheck"):
        a=pdf(originals/(k+".pdf"),5,5)
        b=pdf(originals/(k+".pdf"),6,6)
        need(any(re.search(r"79\s+1\s+20\s+32,083\s+3\s+3\s+0",x) and "11th" in x for x in a),"Luzhu left hold")
        need(any(re.search(r"27,680\s+26,983\s+696\s+1\s+曾文敬",x) for x in b),"Luzhu right hold")
    pz=pdf(originals/"pingzhen.pdf",12,13)
    need(any("陳進祥" in x and "79.02.28" in x for x in pz) and any("莊玉光" in x and "79.03.01" in x for x in pz),"term controls")
    matches=[]
    for fi,listkey in [("history-1994-township.json","partial_counties"),("history-local-1994.json","partialTownshipReturns")]:
        d=load(formal/fi)
        match=[(i,j,p) for i,x in enumerate(d[listkey]) if x["county"]=="桃園縣" and x.get("election_date")=="1994-01-29" for j,p in enumerate(x.get("profiles",[])) if p["town"]=="龜山鄉"]
        need(len(match)==1,"not a unique Guishan profile")
        i,j,prof=match[0]
        need([prof[k] for k in KEYS]==[53373,38228,37261,967] and prof["winner_name"]=="曾忠義" and "issued_not_cast" not in prof,"1994 value already exists or scope changed")
        matches.append(f"/{listkey}/{i}/profiles/{j}/issued_not_cast")
    county=[x for x in load(formal/"taoyuan-early.json")["yearbook_profiles"] if x["date"]=="1990-01-20" and x["office"]=="township"]
    need(len(county)==1 and [county[0][k] for k in ["registered",*KEYS[1:]]]==[779087,588471,569051,19420],"county archive changed")
    need("53100" not in (formal/"history-coverage.js").read_text() and "32083" not in (formal/"history-coverage.js").read_text(),"reinspect loader coverage")
    need(39058+1200==40258<=53100 and (Decimal(40258)*100/53100).quantize(Decimal(".01"))==Decimal("75.82"),"accepted row arithmetic")
    need(27680-26983-696==1,"conflict may be resolved; re-review")
    return dict(schemaVersion=1,baseSha=BASE,scope="1990/1994 原桃園縣定期鄉鎮市長",coreCandidates=5,optionalCandidates=1,
       scopedArchiveProposal=[
        dict(date="1990-01-20",town="龜山鄉",taskId=TASK90,expected="town profile not yet wired; county total already present",core=dict(zip(KEYS,[53100,40258,39058,1200])),sourceId="guishan-p16",retainedAsEvidenceOnly={"reportedWinner":"曾忠義","candidateCount":3,"printedTurnoutPct":"75.82","issuedNotCastRaw":"_"}),
        dict(date="1990-01-20",town="蘆竹鄉",taskId=TASK90,expected="town profile not yet wired; county total already present",core={"registered_voters":32083},sourceId="luzhu-p5",heldAsPrinted={"ballots_cast":27680,"valid_votes":26983,"invalid_votes":696,"issued_not_cast":1,"turnoutPct":"86.27","reason":"printed ballot components are short by one; neither edition is independent; none of these held values may land in runtime totals"})
       ],
       optionalProposal=dict(date="1994-01-29",town="龜山鄉",taskId=TASK94,field="issued_not_cast",expected="absent in both mirrors",value=1,sourceId="guishan-p16",targets=[dict(file=f,pointer=p) for f,p in zip(PATHS,matches)]),
       noProductionWrites=True,province=False)
if __name__=="__main__":
    print(json.dumps(generate(*map(Path,sys.argv[1:4])),ensure_ascii=False,indent=2))
