import collections as C,gzip,json,glob,sys
from pathlib import Path
root=Path(sys.argv[1])
results={}
for f in sorted(glob.glob('pr/*.json.gz')):
 n=int(Path(f).name.split('-')[0]); x=json.load(gzip.open(f,'rt')); nkey=Path(f).name.split('-')[1];z={}
 for u in x:
  cid=u.get('countyCode','10004'); ballot=u.get('electorate','plains' if n==776 else 'mountain')
  key=(cid,ballot)
  if key not in z:
   p=root/f'assets/village-elections/2026-council-{ballot}/{cid}.json'
   src=json.load(open(p))
   by={}
   for k in src['units']:
    xk=(k['contestId'],k['townOfficial'],k['nameOfficial'])
    assert xk not in by,(xk,p)
    by[xk]=k
   z[key]=by
  cid=u.get('contestId','council:10004:12')
  parsed=(cid,u['town'],u.get('originalLabel',u.get('rawVillageLabel')))
  mapped=z[key].get(parsed)
  actual=u.get('candidateVotes') or {v['candidateId']:v['votes'] for v in u.get('votes',[])}
  stats0=u.get('mappedPrecinctStatistics') if u.get('fullyMappedStatistics') else u.get('statistics')
  if isinstance(stats0,dict) and not all(k in stats0 for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')):stats0=None
  if len(actual) and stats0:assert sum(actual.values())==stats0['valid_votes']
  r=results.setdefault(n,C.Counter())
  r['originalUnits']+=1;r['candidateCells']+=len(actual)
  if stats0:r['sourceStatsSupported']+=4
  if mapped is None:
   r['notExactOnMain']+=1
   r['votesNotExactOnMain']+=len(actual)
   if stats0:r['statsNotExactOnMain']+=4
   continue
  r['exactUnitOnMain']+=1
  prior=dict(mapped['votes'])
  if actual==prior:r['exactVotesOnMain']+=len(actual)
  else:
   r['voteUnitsDiffer']+=1
   r['matchedVoteCellsWithinDiff']+=sum(prior.get(k)==v for k,v in actual.items())
  if stats0:
   if stats0==mapped['statistics']:r['exactStatsOnMain']+=4
   else:r['statsUnitsDiffer']+=1
   if not all(rk in mapped['statistics'] and mapped['statistics'][rk] is not None for rk in stats0):r['statsOnMainIncomplete']+=1
for n,r in results.items(): print(n,dict(r))
Path('pr_review_totals.json').write_text(json.dumps(results,ensure_ascii=False,separators=(',',':'))+'\n')
