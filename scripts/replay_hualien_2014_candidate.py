"""Read-only candidate build after independently retrieved PDF byte replay.
Original labels are retained; no village IDs or boundaries are inferred."""
import csv, gzip, hashlib, json, sys
from collections import Counter, defaultdict
from pathlib import Path
root, out = map(Path, sys.argv[1:])
out.mkdir(parents=True, exist_ok=False)
stats = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
def read(path):
    with (gzip.open(path,'rt',encoding='utf-8',newline='') if path.suffix=='.gz' else path.open(encoding='utf-8',newline='')) as f:
        return list(csv.DictReader(f))
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def write(name, data):
    path = out/name
    path.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n', encoding='utf-8')
    return sha(path)
def counts(r):
    s={k:int(r[k]) for k in stats}
    assert min(s.values())>=0 and s['registered_voters']>=s['ballots_cast']==s['valid_votes']+s['invalid_votes']
    return s
def row(r, office, cid, votes):
    s=counts(r)
    assert all(v>=0 for v in votes.values()) and sum(votes.values())==s['valid_votes']
    return {'date':'2014-11-29','countyCode':'10015','office':office,'ballot':r['ballot'],'contestId':cid,'station':r['station_original'].zfill(4),'townOriginal':r['town_original'],'villageOriginal':r['village_original'],'villageCode':None,'boundaryStatus':'unverified','statistics':s,'votes':votes,'sourcePages':r.get('pdf_pages') or ';'.join(r[k] for k in ('page_geography','page_votes_and_turnout','page_electorate')),'sourceRow':int(r['table_data_row'])}
mayor=read(root/'mayor/station-returns.csv')
cstats=read(root/'council/station-statistics.csv.gz')
cvotes=read(root/'council/station-candidate-votes.csv.gz')
cp=json.loads((root/'council/crosscheck.json').read_text())
assert not cp['core_differences'], cp['core_differences']
def ck(r):return (r['district_id'],r['station_original'])
by=defaultdict(dict)
for x in cvotes:
    v=by[ck(x)]; k=x['candidate_number']; assert k not in v
    v[k]=int(x['votes'])
assert set(by)=={ck(x) for x in cstats}
data=[row(x,'mayor','mayor:10015',{str(i):int(x[f'vote_{i}']) for i in range(1,7)}) for x in mayor]
data += [row(x,'council',x['district_id'],by[ck(x)]) for x in cstats]
keys={(x['office'],x['ballot'],x['station']) for x in data}
assert len(keys)==len(data)==1200
groups=Counter((x['office'],x['ballot']) for x in data)
assert len(groups)==4 and set(groups.values())=={300}
assert sum(len(x['votes']) for x in data)==7364
assert sum(v==0 for x in data for v in x['votes'].values())==550
village_groups={(x['office'],x['contestId'],x['townOriginal'],x['villageOriginal']) for x in data}
assert len(village_groups)==708
receipt={'schemaVersion':1,'baseline':'ba0bd1d61a5770db441396a7df1f1b049d3a3457','researchHeads':{'729':'0d8d2779ad96ecfd2f47374740e50c8cff22ea96','730':'2a4795db3e323ae70f0d1b31e408fbd592d3cee4'},'sourceHashes':{k:sha(root/k/'cec-precinct-votes.pdf') for k in ('mayor','council')},'stationBallotRows':len(data),'candidateVoteCells':7364,'statisticsFields':4800,'originalLabelGroups':708,'explicitZeros':550,'historicalVillageCodesVerified':0,'exactBoundariesVerified':0,'formalDataDelta':0,'onlineDataDelta':0,'candidateSha256':write('candidate.json',data)}
write('receipt.json',receipt)
print(json.dumps(receipt,ensure_ascii=False))
