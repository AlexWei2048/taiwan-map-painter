from pathlib import Path
import gzip,json
from hashlib import sha256
from collections import Counter,defaultdict
from decimal import Decimal
from lxml import html
J=lambda f:json.loads(gzip.decompress(Path(f).read_bytes()) if f.endswith('.gz') else Path(f).read_bytes())
for f,x in J('sources.json').items():assert sha256(Path(f).read_bytes()).hexdigest()==x['sha256'],f
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
def num(s):return int(s.replace(',',''))
def page(f):
 b=Path(f).read_bytes();h=html.fromstring(b.decode('utf-8-sig'));t=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 return t,[[u.text_content().strip() for u in r.xpath('./td')] for r in h.xpath('//tbody/tr')],sha256(b).hexdigest()
countyTitle,city,_=page('county.html')
assert countyTitle=='臺北市 直轄市長選舉 候選人得票數' and len(city)==6
m=J('history-2026.json')
candidacyId={str(r['number']):r['candidateId'] for r in m['rows'] if r['candidateId'].startswith('mayor:63000:') and r['level']=='county'}
cd={r[1]:r for r in city};assert cd.keys()==candidacyId.keys()
original=J('station-statistics.json.gz');village=J('village-returns.json.gz');oldidx=J('official-page-index.json.gz')
c=J('coverage.json');selected=set(c['completedNewAdministrativeDistricts'])
all_towns={r['town'] for r in original}; assert len(all_towns)==12 and selected and '中山區' not in selected and selected<=all_towns
rr=[];idx={};grp=defaultdict(list);towns=defaultdict(list);differences=[];retained=[]
def path(r):return f"TC/6300000{r['townCecId']}000{r['station']}.html"
S={r['station']:r for r in original};assert len(S)==len(original)==1790
old=0
for r in original:
 sid,town=r['station'],r['town']; p=path(r);f=p.replace('/','_')
 if town=='中山區':
  assert f in oldidx and oldidx[f]['url'].endswith(p)
  old+=1
  continue
 if town not in selected:continue
 label,tab,digest=page('raw/'+f)
 assert label==f'臺北市 直轄市長選舉 {town} 候選人得票數',(p,label)
 assert len(tab)==len(cd) and {r[1] for r in tab}==cd.keys()
 for x in tab:
  assert x[1:4]==cd[x[1]][1:4] and x[6]==cd[x[1]][6],(p,x)
 votes={candidacyId[u[1]]:num(u[4]) for u in tab}
 assert sum(votes.values())==r['statistics']['valid_votes'],(sid,votes,r)
 valid=r['statistics']['valid_votes']
 if valid:
  assert all(abs(Decimal(u[5])-Decimal(100*num(u[4]))/Decimal(valid))<=Decimal('0.00501') for u in tab),(sid,tab,valid)
 row={**r,'candidateVotes':votes,'candidatePage':f,'candidatePageSha256':digest,'status':'new_official_precinct_candidate_return'}
 idx[f]=dict(url='https://vote.cec.gov.tw/2026-local/zh-TW/'+p,sha256=digest,table=label,ballotNumbers=[u[1] for u in tab])
 rr.append(row);grp[town,r['village']].append(row);towns[town].append(row)
assert old==158 and len(rr)==sum(r['town'] in selected for r in original)
def ag(x,k):
 t=Counter()
 for u in x:t.update(u[k])
 return dict(t)
for ref in village:
 town,n=ref['town'],ref['village'];k=(town,n)
 if town not in selected:continue
 rows=grp[k]; voted=ag(rows,'candidateVotes');stats=ag(rows,'statistics')
 assert stats==ref['statistics'] and sorted(ref['stationNumbers'])==sorted(x['station'] for x in rows),(k,ref,rows)
 for id,v in voted.items():
  if v!=ref['candidateVotes'][id]:
   differences.append(dict(town=town,village=n,candidateId=id,oldValue=ref['candidateVotes'][id],officialPrecinctRollup=v,officialStationPageFiles=[r['candidatePage'] for r in rows]))
 retained.append(dict(town=town,village=n,referenceMapId=ref['referenceMapId'],statistics=stats,candidateVotes=voted,priorCandidateVotes=ref['candidateVotes'],candidateVerifiedByOfficialStations=sorted(x['station'] for x in rows)))
acc=[]
for town,rows in sorted(towns.items()):
 a=ag(rows,'candidateVotes')
 b=ag([x for x in village if x['town']==town],'candidateVotes')
 assert a==b,(town,a,b)
 acc.append(dict(town=town,precincts=len(rows),villages=len({r['village'] for r in rows}),statistics=ag(rows,'statistics'),candidateVotes=a))
if selected|{'中山區'}==all_towns:
 totals=Counter(ag(rr,'candidateVotes'));totals.update(ag([x for x in village if x['town']=='中山區'],'candidateVotes'))
 assert dict(totals)=={candidacyId[x[1]]:num(x[4]) for x in city}
 assert dict(totals)=={r['candidateId']:r['votes'] for r in m['rows'] if r['candidateId'].startswith('mayor:63000:') and r['level']=='county'}
metric=dict(candidateCells=6*len(rr),newCandidatePrecincts=len(rr),newAdministrativeDistricts=len(selected),newlyIndependentlyCheckedVillages=len(retained),preexistingZhongshanPrecincts=old,coverageCityCompleteAfterPriorEvidence=selected|{'中山區'}==all_towns,uncoveredAdministrativeDistricts=sorted(all_towns-selected-{'中山區'}),villageCandidateCellsChecked=6*len(retained),villageCandidateDifferences=len(differences),selectedDistrictDetails=acc,exactElectionDayBoundariesConfirmed=False)
out=Path('out');out.mkdir(exist_ok=True)
def w(n,x):
 b=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 (out/n).write_bytes(gzip.compress(b,mtime=0) if n.endswith('.gz') else b)
w('metrics.json',metric);w('village-candidate-rollup.json.gz',retained);w('village-candidate-differences.json',differences)
for i,r in enumerate(acc,1):
 t=r['town'];shard=[z for z in rr if z['town']==t]
 w(f'precinct-votes-{i:02}.json.gz',shard)
 w(f'official-page-index-{i:02}.json.gz',{z['candidatePage']:idx[z['candidatePage']] for z in shard})
print(json.dumps({k:v for k,v in metric.items() if k!='selectedDistrictDetails'},ensure_ascii=False))
