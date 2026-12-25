from pathlib import Path
from collections import Counter
from hashlib import sha256
import json,gzip,zipfile
L=lambda p:json.loads((gzip.decompress if p.endswith('.gz') else lambda b:b)(Path(p).read_bytes()))
H=lambda p:sha256(Path(p).read_bytes()).hexdigest()
P='2026-council-reporting-10010-mountain.json'; S='2026-council-mountain-10010.json'
for f in (P,S,'2026-council-indigenous-11-district-intake.json'):
 assert H('main-'+f)==H('live-'+f),f
assert H('main-'+P)==H('old-pub.json')
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
src=L('metrics-and-source.json')
assert H('all-home.zip')==src['zipSha256']
with zipfile.ZipFile('all-home.zip') as zz:
 raw=zz.read(src['member'])
 assert raw==gzip.decompress(Path('cec-chiayi-county-table-3-2.xls.gz').read_bytes())
 assert sha256(raw).hexdigest()==src['memberSha256']
for f,v in src['priorInputsSha256'].items(): assert H(f)==v,f
for f in ('metrics-and-source.json','held-original-and-prior-labels.json.gz','new-reporting-unit-statistics.json.gz'):
 assert L(f)==L('results-chiayi/'+f),f
assert H('review.json')=='280cf4b57868ca505881a70a3a1e360690cd46b592a776f1f169ba83c6824275'
orig={x['station']:x for x in L('out-council/10010-07-precinct.json.gz')}
station={x['station']:x for x in L('main-'+S)['stations']}
assert len(orig)==len(station)==540 and orig.keys()==station.keys()
for i,a in orig.items():
 b=station[i]
 assert a['contestId']==b['contestId'] and a['townOriginal']==b['townOfficial'] and a['villageOriginalLines']==b['originalLabels'] and b['unitId'] is None
 assert {k:a['statistics'][k] for k in F}==b['statistics']
 assert {x[0]:x[2] for x in b['votes']}==a['candidateVotes'] and [b['sourceLocator']['row'],*b['sourceLocator']['continuationRows']]==a['originalExcelRows']
legacy=L('ref/772-station-returns.json.gz')
assert {a['station'] for a in legacy}==station.keys() and len(legacy)==540
blank=0
for a in legacy:
 b=station[a['station']]
 assert a['town']==b['townOfficial'] and a['statistics']==b['statistics']
 v={q[0]:q[2] for q in b['votes']}
 if a['candidateVotes'] is None:
  assert all(q==0 for q in v.values()) and b['statistics']['registered_voters']==0
  blank+=1
 else: assert a['candidateVotes']==v
assert blank==339
old=L('candidate-chiayi-county-mountain-reporting.json.gz')['units']
pub=L('main-'+P)['units']
assert len(pub)==len(old)==148 and {r['reportingKey']:r for r in old}=={r['reportingKey']:{k:v for k,v in r.items() if k not in ('researchPR','researchHead')} for r in pub}
prior=L('ref/772-partial-village-units.json.gz')
tv=L('ref/772-public-original-units.json.gz')
wide=[x for x in L('review.json')['groupControls'] if x['county']=='10010']
assert len(wide)==6
key=lambda x:(x.get('town',x.get('townOfficial')),tuple(sorted(x.get('originalReportedMemberLabels',x.get('originalMembers',x.get('scopeMembersRaw',[m['village'] for m in x.get('villageMembers',[])]))))))
def overlap(row, test):
 a,b=key(row),key(test)
 return a[0]==b[0] and bool(set(a[1])&set(b[1]))
items=[]
for x in L('held-original-and-prior-labels.json.gz'):
 if 'statistics' not in x:
  q=x['priorPartialUnit']
  items.append(dict(reason='prior_label_without_exact_xls_group',town=q['town'],labels=key(q)[1],stations=q['stationNumbers']))
  continue
 st={r['station'] for r in x['originalRows']}
 p=[r['reportingKey'] for r in pub if overlap(x,r)]
 a=[dict(labels=key(r)[1],stations=r['stationNumbers']) for r in prior if overlap(x,r)]
 t=[r['csvLine'] for r in tv if overlap(x,r)]
 w=[dict(locator=r['group'],stations=sorted(st&set(r['originalStations']))) for r in wide if st&set(r['originalStations'])]
 assert not st & {e['station'] for r in pub for e in r['stationEvidence']}
 overlap_prior_stations=sorted(st & {s for r in prior for s in r['stationNumbers']})
 for e in x['originalRows']:
  q=orig[e['station']]
  assert e['rawLabels']==q['villageOriginalLines'] and e['excelRows']==q['originalExcelRows']
 assert x['statistics']=={f:sum(orig[i]['statistics'][f] for i in st) for f in F}
 reason='nonzero_retained' if x['statistics'][F[0]] else 'wide_same_station' if w else 'published_original_label_overlap' if p else 'prior_scope_station_overlap' if overlap_prior_stations else 'prior_scope_label_overlap' if a else 'candidate'
 items.append(dict(reason=reason,town=x['town'],labels=key(x)[1],stations=sorted(st),statistics=x['statistics'],excelRows=x['originalRows'],alreadyPublishedReportKeys=p,priorScopeMatches=a,priorScopeStationOverlap=overlap_prior_stations,taiwanVotesComparisonLines=t,broaderGroupStationMatches=w))
c=Counter(x['reason'] for x in items)
assert len(items)==80 and c['candidate']==0
q=L('village-backfill-queue.json')
task=[t for t in q['tasks'] if t['id']=='village:2026-council-mountain:10010']
assert len(task)==1 and task[0]['reportingUnitRows']==148
d=dict(date='2026-11-28',countyCode='10010',ballot='mountain',contestId='council:10010:07',baselineMain=Path('main').read_text().strip(),taskId=task[0]['id'],researchPR=823,researchHead='cc7b47b86b4a3f87818df37e38064ca3b9d4b950',formalReportedUnits=148,formalReportedFields=592,formalStations=540,older772ComparableVoteCells=540-blank,newReleaseExplicitXlsZeroVsLegacyBlank=blank,districtControl={f:sum(r['statistics'][f] for r in station.values()) for f in F},sourceArchive=src['zipSha256'],workbook=src['memberSha256'],mainAndLiveFileSha256={f:H('main-'+f) for f in (P,S,'2026-council-indigenous-11-district-intake.json')},remainingRetainedCounts=dict(c),candidateNewUnits=[],records=items)
Path('post982-chiayi-scope-audit.json').write_text(json.dumps(d,sort_keys=True,ensure_ascii=False,indent=2)+'\n')
print(c,d['mainAndLiveFileSha256'])
