"""Read official Nantou 1994 regular-election XLS and reconcile prior transcriptions.
Usage: python extract.py 3-11.xls consolidated.xls returns.csv history-local-1994.json
Requires xlrd; prints research JSON only.
"""
import csv, hashlib, json, sys
from pathlib import Path
import xlrd

p, q, g, official = map(Path, sys.argv[1:])
expected = ["0f20965c9c63a82fcc14890eb7f5c9a189b24bf9ead1a4dcaf90815217ed1edb","44643004baf78653647e1252566176599abff6dbbce4dd2469f6a79c489e7457"]
gaz = {r["town"]: r for r in csv.DictReader(g.open(encoding="utf-8"))}
keys = ["registered_voters","ballots_cast","valid_votes","invalid_votes"]
current = {r["district_name_official"]: r for r in json.loads(official.read_text())["contests"] if r.get("county_name")=="南投县" and r.get("election_id")=="1994-township"}
def read(path, checksum):
    assert hashlib.sha256(path.read_bytes()).hexdigest()==checksum
    result=[]
    w=xlrd.open_workbook(str(path))
    for name in ("3-11","3-11-1"):
        s=w.sheet_by_name(name)
        town=None
        for i in range(s.nrows):
            v=s.row_values(i)
            if v[0] in gaz: town=v[0]
            if v[2]!=83:continue
            g=gaz[town]
            assert v[3:5]==[1,29] and v[13]==g["winner"] and v[6]==int(g["candidate_count"])
            voters,cast,valid,invalid=map(int,[v[5],*v[9:12]])
            assert voters==int(g["registered_voters"]) and voters>=cast==valid+invalid
            assert int(g["winner_votes"])<=valid
            if town in current: assert [current[town][k] for k in keys]==[voters,cast,valid,invalid]
            printed=v[16 if name=="3-11" else 15]
            result.append({"town":town,"sheet":name,"row":i+1,"taskId":g["task_id"],"winnerAsPrinted":v[13],"candidateCount":int(v[6]),"turnout":dict(zip(keys,[voters,cast,valid,invalid])),"printedRate":printed,"yearbookPartyCells":v[14:16] if name=="3-11" else v[14:15],"gazetteRecommendationAsPrinted":g["recommendation_as_printed"],"recomputedRate":round(100*cast/voters,2),"gazetteBallotsAsPrinted":int(g["ballots_cast_as_printed"]),"gazetteRateAsPrinted":g["turnout_pct_as_printed"],"existingCompleteProfile":town in current})
    return result
aa,bb=[read(w,h) for w,h in zip([p,q],expected)]
assert aa==bb and len({r["town"] for r in aa})==len(gaz)==13
assert len(current)==2 and sum(r["existingCompleteProfile"] for r in aa)==2
assert {r["town"] for r in aa if r["turnout"]["ballots_cast"]!=r["gazetteBallotsAsPrinted"]}=={"竹山鎮","名間鄉"}
assert {r["town"] for r in aa if r["printedRate"]!=r["recomputedRate"]}=={"埔里鎮","草屯鎮"}
print(json.dumps(aa,ensure_ascii=False,indent=2))
