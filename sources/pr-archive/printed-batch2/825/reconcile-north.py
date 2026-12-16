from pathlib import Path
from hashlib import sha256
from collections import Counter,defaultdict
import csv,gzip,json,re,sys
R=lambda p:json.loads(gzip.decompress(Path(p).read_bytes()))
code=sys.argv[1] if len(sys.argv)>1 else '10017'
city,priorId,ds,physical,stfile={'10017':('基隆市',762,(8,9),288,'station-scope-review'),'10018':('新竹市',761,(6,7),359,'station-returns')}[code]
o=Path('results-'+code);o.mkdir(exist_ok=True)
def W(n,x):
 p=o/n;b=(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
 p.write_bytes(gzip.compress(b,mtime=0) if p.suffix=='.gz' else b)
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
def norm(s):
 labels=re.split('[、，,]',s.strip('、'))
 assert all(labels) and len(labels)==len(set(labels)),s
 return tuple(sorted(labels))
SFILE=f'ref/{priorId}-{stfile}.json.gz';UFILE=f'ref/{priorId}-village-units.json.gz'
base=json.loads(Path(f'out-council/{code}-reconciliation.json').read_bytes())
D={d:{num:r['candidateId'] for num,r in base['ballotSheets'][f'第{d}選舉區']['candidates'].items()} for d in ds}
tv={}
TVFILES=[str(x) for x in sorted(Path('ref').glob(f'*{city}.csv'))];assert len(TVFILES)==2
for f in TVFILES:
 with open(f,encoding='utf-8-sig',newline='') as h:
  for no,r in enumerate(csv.DictReader(h),2):
   assert r['縣市']==city and r['屆期']=='2026'
   m=re.fullmatch(rf'{city}第(\d+)選舉區',r['選區']);assert m,r
   d=int(m[1]);id=D[d][r['號次']]
   k=(f'council:{code}:{d:02}',r['鄉鎮市區'],norm(r['村里']))
   b=tv.setdefault(k,[{},[],r['村里'],Path(f).name]);assert id not in b[0] and b[3]==Path(f).name,k
   b[0][id]=int(r['得票數'].replace(',',''));b[1].append(no)
assert all(len(b[0])==len(D[int(k[0][-2:])]) for k,b in tv.items())
prior=R(SFILE);S={(r['contestId'],r['station']):r for r in prior};assert len(S)==2*physical
priorUnits=R(UFILE);O={(r['contestId'],r['town'],tuple(sorted(x.get('village') or x.get('name') for x in r.get('villageMembers',r.get('members',[]))))):r for r in priorUnits};assert len(O)==len(priorUnits)
g=defaultdict(list);V=defaultdict(Counter);T=defaultdict(Counter)
for p in sorted(Path('out-council').glob(f'{code}-*-precinct.json.gz')):
 for a in R(p):
  if a['electorate']=='regional':continue
  station=(a['contestId'],a['station']);b=S.pop(station)
  assert a['townOriginal']==b['town']
  stats={k:a['statistics'][k] for k in K};assert stats==b['statistics'],station
  v=a['candidateVotes'];assert v==b['candidateVotes'] or b['candidateVotes'] is None and not stats['registered_voters'] and not any(v.values()),station
  u=(station[0],a['townOriginal'],norm(''.join(a['villageOriginalLines'])))
  g[u].append(dict(station=station[1],sheet=a['originalSheet'],excelRows=a['originalExcelRows'],rawLabelLines=a['villageOriginalLines'],priorScopeState=b['scopeState']))
  V[u].update(v);T[u].update(stats)
assert not S
insert=[];held=[];sup=[];count=Counter()
for u in sorted(set(g)|set(tv)|set(O)):
 actual=u in g; previous=O.get(u); previousTV=tv.get(u)
 row=dict(electionDate='2026-11-28',countyCode=code,office='council',contestId=u[0],town=u[1],originalMemberLabels=u[2],unit='village' if len(u[2])==1 else 'composite_villages',candidateVotes=V.get(u),statistics=T.get(u),worksheetRows=g.get(u,[]),taiwanVotesPrior=dict(candidateVotes=previousTV[0],csvRows=previousTV[1],label=previousTV[2],file=previousTV[3]) if previousTV else None,priorUnit=previous,electionDayExactBoundaryOrNeighborhoodVerified=False)
 same=actual and previousTV and V[u]==previousTV[0]
 oldSame=actual and previous and previous['candidateVotes']==V[u] and previous['statistics']==T[u]
 if oldSame:
  count['oldValueConfirmed']+=1
  if same:count['oldValueConfirmedWithTaiwanVotes']+=1
 elif same and not previous:
  insert.append(dict(status='exact_original_reporting_unit_candidate_reconciliation',**row))
 elif same and previous and (previous.get('coverage')=='partial' or previous.get('status')=='partial_town_has_unmapped_precincts') and set(previous['stationNumbers'])<={r['station'] for r in g[u]} and all(T[u][k]>=previous['statistics'][k] for k in K) and all(V[u][k]>=v for k,v in previous['candidateVotes'].items()):
  sup.append(dict(status='compare_replaces_partial_not_additive',**row))
 else:
  held.append(dict(status='scope_or_values_not_cross_reconciled_do_not_import',**row))
sources={f:sha256(Path(f).read_bytes()).hexdigest() for f in [SFILE,UFILE,*TVFILES]}
summary=dict(newUnits=len(insert),newFields=4*len(insert),effective=sum(r['statistics']['valid_votes'] for r in insert),compositeNew=sum(r['unit']!='village' for r in insert),explicitZeroElectorate=sum(not r['statistics']['registered_voters'] for r in insert),matchedStations=len(prior),priorUnits=len(O),oldValueConfirmed=count['oldValueConfirmed'],oldValueConfirmedWithTaiwanVotes=count['oldValueConfirmedWithTaiwanVotes'],partialReplacements=len(sup),held=len(held),heldWithOfficialElectorate=sum((r['statistics'] or {}).get('registered_voters',0)>0 for r in held),workbook=base['workbook'],zipSha256=base['zipSha256'],member=base['member'],memberSha256=base['memberSha256'],ballotSheets={k:v for k,v in base['ballotSheets'].items() if k in [f'第{d}選舉區' for d in ds]},referenceSha256=sources)
W('new-report-unit-statistics.json.gz',insert);W('partial-unit-replacements.json.gz',sup);W('held-scope-and-group-differences.json.gz',held);W('metrics-and-source.json',summary)
print({k:v for k,v in summary.items() if k not in ('ballotSheets','referenceSha256')})
print('partial',[(x['contestId'],x['town'],x['originalMemberLabels'],x['priorUnit']['statistics'],x['statistics']) for x in sup])
