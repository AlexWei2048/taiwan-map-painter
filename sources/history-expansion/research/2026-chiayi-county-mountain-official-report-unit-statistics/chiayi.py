"""Official Table 3-2 and earlier TaiwanVotes label-level reconciliation."""
from pathlib import Path
from hashlib import sha256
import json,gzip,re
from collections import Counter,defaultdict
R=lambda p:json.loads(gzip.decompress(Path(p).read_bytes()))
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
inputs=[Path(f'ref/772-{f}.json.gz') for f in ['station-returns','partial-village-units','public-original-units']]
pStation,pGroups,pTV=map(R,inputs)
S={r['station']:r for r in pStation}; assert len(S)==540
o=Path('results-chiayi');o.mkdir(exist_ok=True)
def write(n,x):
 p=o/n
 b=(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
 p.write_bytes(gzip.compress(b,mtime=0) if p.suffix=='.gz' else b)
g=defaultdict(list);v=defaultdict(Counter);s=defaultdict(Counter);stationMatches=0
for r in R('out-council/10010-07-precinct.json.gz'):
 prior=S.pop(r['station'])
 assert prior['contestId']==r['contestId']=='council:10010:07' and prior['town']==r['townOriginal']
 st={k:r['statistics'][k] for k in K};assert st==prior['statistics']
 rv=r['candidateVotes'];pv=prior['candidateVotes']
 assert rv==pv or pv is None and not st['registered_voters'] and not any(rv.values()),(r,prior)
 stationMatches+=1
 parts=tuple(sorted(re.split('[、，,]', ''.join(r['villageOriginalLines']).strip('、'))))
 assert parts and all(parts) and len(parts)==len(set(parts))
 k=(prior['town'],parts)
 g[k].append(dict(station=r['station'],sheet=r['originalSheet'],excelRows=r['originalExcelRows'],rawLabels=r['villageOriginalLines'],priorScopeState=prior['scopeState']))
 v[k].update(rv);s[k].update(st)
assert not S and stationMatches==540
def unique(rows,key):
 a={key(r):r for r in rows};assert len(a)==len(rows);return a
old=unique(pGroups,lambda r:(r['town'],tuple(sorted(x['village'] for x in r['villageMembers']))))
tv=unique(pTV,lambda r:(r['town'],tuple(sorted(r['scopeMembersRaw']))))
new=[];hold=[];priorVerified=0
for k in sorted(g):
 p=old.get(k);t=tv.get(k)
 if p is not None and p['candidateVotes']==v[k] and p['statistics']==s[k]:
  priorVerified+=1;continue
 row=dict(electionDate='2026-11-28',countyCode='10010',office='council',electorate='mountain',contestId='council:10010:07',town=k[0],unit='village' if len(k[1])==1 else 'composite_villages',originalReportedMemberLabels=k[1],candidateVotes=v[k],statistics=s[k],originalRows=g[k],priorTaiwanVotes=t,priorPartialUnit=p,exactLegalNeighborhoodOrBoundaryVerified=False)
 if p is None and t is not None and t['candidateVotes']==v[k]:new.append(dict(status='exact_original_reporting_unit_candidate_reconciliation',**row))
 else:hold.append(dict(status='retain_as_original_comparison_do_not_import',**row))
for k in sorted(set(old)-set(g)):hold.append(dict(status='prior_label_not_a_separate_workbook_unit',priorPartialUnit=old[k]))
assert len(pGroups)==priorVerified+len(set(old)-set(g)) and priorVerified==155 and len(new)==148
base=json.loads(Path('out-council/10010-reconciliation.json').read_bytes())
summary=dict(newUnits=len(new),newStatsFields=4*len(new),newCompositeUnits=sum(r['unit']=='composite_villages' for r in new),genuineZeroElectorateUnits=sum(not r['statistics']['registered_voters'] for r in new),effective=sum(r['statistics']['valid_votes'] for r in new),recheckedExistingUnits=priorVerified,stationMatches=stationMatches,workbookOnlyOrConflictComparisons=len(hold),positiveElectorateHeld=sum(r.get('statistics',{}).get('registered_voters',0)>0 for r in hold),zipUrl=base['workbook'],zipSha256=base['zipSha256'],member=base['member'],memberSha256=base['memberSha256'],ballotSheet=base['ballotSheets']['第7選舉區'],priorInputsSha256={str(p):sha256(p.read_bytes()).hexdigest() for p in inputs})
write('new-reporting-unit-statistics.json.gz',new);write('held-original-and-prior-labels.json.gz',hold);write('metrics-and-source.json',summary)
print({k:x for k,x in summary.items() if k not in ('ballotSheet','priorInputsSha256')})
for r in hold:
 if r.get('statistics',{}).get('registered_voters'):print(r['town'],r['originalReportedMemberLabels'],dict(r['statistics']),r['priorTaiwanVotes'] and r['priorTaiwanVotes']['candidateVotes'])
