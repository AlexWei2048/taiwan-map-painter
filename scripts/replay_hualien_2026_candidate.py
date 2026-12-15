"""Build isolated candidate; archived initial count, not judicial recount."""
import csv,gzip,hashlib,json,sys
from pathlib import Path
from collections import defaultdict,Counter
root,out=map(Path,sys.argv[1:])
out.mkdir(parents=True,exist_ok=False)
def read(p):
    with gzip.open(p,'rt',encoding='utf-8',newline='') as f:return list(csv.DictReader(f))
def write(n,x):
    p=out/n
    p.write_text(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n',encoding='utf-8')
    return hashlib.sha256(p.read_bytes()).hexdigest()
s=read(root/'turnout/station-voting-statistics.csv.gz')
v=read(root/'mayor/station-candidate-votes.csv.gz')
fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
by=defaultdict(dict)
for x in v:
    k=(x['town_code'],x['station'])
    assert x['candidate_id'] not in by[k]
    by[k][x['candidate_id']]=int(x['votes'])
rows=[];keys=set()
for x in s:
    k=(x['office'],x['ballot'],x['station'])
    assert k not in keys;keys.add(k)
    st={f:int(x[f]) for f in fields}
    assert min(st.values())>=0 and st['registered_voters']>=st['ballots_cast']==st['valid_votes']+st['invalid_votes']
    votes=by.pop((x['town_code'],x['station'])) if x['office']=='mayor' else None
    if votes is not None:assert len(votes)==4 and sum(votes.values())==st['valid_votes']
    rows.append({'date':x['election_date'],'countyCode':x['county_code'],'office':x['office'],'ballot':x['ballot'],'contestId':x['district_id'],'station':x['station'],'townCode':x['town_code'],'townOriginal':x['town_name'],'unitId':None,'scopeStatus':'original_initial_count_no_village_allocation','statistics':st,'votes':votes,'sourceUrl':x['source_url']})
assert not by and len(rows)==1720 and len(keys)==1720
assert set(Counter((x['office'],x['ballot']) for x in rows).values())=={344}
assert sum(len(x['votes'] or {}) for x in rows)==1376
receipt={'schemaVersion':1,'baseline':'ba0bd1d61a5770db441396a7df1f1b049d3a3457','researchHeads':{'722':'b35373cfc4186709828292b59ad291899849bfe8','723':'ac9b774e904c8214f5e05c491930e1fcb624efe8'},'archivedFragments':436,'stationBallotRows':1720,'statisticsFields':6880,'candidateVoteCells':1376,'explicitZeros':75,'initialCountOnly':True,'freshIndependentDownload':False,'formalDataDelta':0,'onlineDataDelta':0,'candidateSha256':write('candidate.json',rows)}
write('receipt.json',receipt)
print(json.dumps(receipt,ensure_ascii=False))
