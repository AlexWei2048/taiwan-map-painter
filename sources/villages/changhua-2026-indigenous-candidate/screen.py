import csv,gzip,json,re,unicodedata as u,hashlib,xlrd,os
from pathlib import Path
from collections import Counter
root=Path(os.environ['ISLAND_REPO']).resolve()
J=lambda p:json.loads(p.read_bytes())
G=lambda p:json.load(gzip.open(p,'rt'))
N=lambda z:u.normalize('NFC',z.strip()).replace('･','．')
members=lambda aa:sorted({N(i) for x in aa for i in re.split(r'[、，,\n]+',x) if i.strip()})
K=['registered_voters','ballots_cast','valid_votes','invalid_votes']
def read(v,ids):
 a=list(map(lambda x:int(x.replace(',','')),v[:len(ids)+7]))
 t=a[len(ids):]
 assert sum(a[:len(ids)])==t[0] and t[0]+t[1]==t[2]<=t[6]
 return dict(zip(ids,a)),dict(zip(K,(t[6],t[2],t[0],t[1])))
w=xlrd.open_workbook('changhua.xls')
res={}
for b,d in [('plains','09'),('mountain','10')]:
 cid='council:10007:'+d
 S=w.sheet_by_name('第'+str(int(d))+'選舉區'); ids=[]
 roster={x['ballot_number']:x for x in J(root/'assets/history-2026.json')['candidacies'] if x['contest_id']==cid}
 for i,s in enumerate(S.row_values(2)[3:3+len(roster)],1):
  k,name,_=s.split('\n'); assert int(k)==i
  assert ''.join(N(name).split())==''.join(N(roster[k]['candidate_name_official']).split())
  ids.append(roster[k]['candidacy_id'])
 src={x['station']:x for x in G('station-ballot-statistics.json.gz') if x['contestId']==cid}
 off={}; towns={}; town=None; last=None; county=None
 for j in range(5,S.nrows):
  t,v,s,*n=S.row_values(j)
  if not any([t,v,s,*n]):continue
  if t:
   assert not v and not s
   if '合計' in t or '總計' in t or t=='彰化縣':county=read(n,ids);continue
   town=t;towns[t]=read(n,ids);last=None;continue
  if not s and not any(n) and v:off[last]['labels'].append(v);off[last]['rows'].append(j+1);continue
  s=s.zfill(4);assert s.isdecimal() and s not in off
  votes,stats=read(n,ids)
  assert town==src[s]['town'] and stats==src[s]['statistics']
  off[s]=dict(town=town,labels=[v],votes=votes,stats=stats,rows=[j+1]); last=s
 def add(rows,k,keys):return {k2:sum(x[k][k2] for x in rows) for k2 in keys}
 assert set(off)==set(src) and len(off)==1087
 for t,(vo,st) in towns.items():
  the=[x for x in off.values() if x['town']==t]
  assert (add(the,'votes',ids),add(the,'stats',K))==(vo,st)
 assert add(list(off.values()),'votes',ids)=={x['candidacy_id']:x['votes'] for x in roster.values()}
 if county: assert county==(add(list(off.values()),'votes',ids),add(list(off.values()),'stats',K))
 previous=[y for p in (root/'assets/village-precincts').glob('2026-council-reporting-10007-'+b+'*.json') for y in J(p)['units']]
 stats=Counter(); selected=[]
 for x in G('original-village-units.json.gz'):
  if x['contestId']!=cid:continue
  ss=x['mappedStationNumbers']; names=members(x['memberVillages'])
  if len(names)!=1 or not ss or not x['fullyMappedStatistics'] or x['mappingStatus']!='mapped_statistics_reconciled':stats['not_unique_complete']+=1;continue
  oo=[off[s] for s in ss]
  if any(o['town']!=x['town'] for o in oo) or names!=members([m for o in oo for m in o['labels']]) or add(oo,'votes',ids)!=x['candidateVotes'] or add(oo,'stats',K)!=x['fullyMappedStatistics'] or any(src[s]['scopeStatus']!='explicit_scope_matches_original_unit' or members(src[s]['evidenceOnlyScopeVillages'])!=names for s in ss) or set(ss)!={s for s,o in off.items() if o['town']==x['town'] and o['stats']['registered_voters']>0 and set(names).intersection(members(o['labels']))}:
   stats['not_exact_workbook_and_scope']+=1;continue
  overlaps=[u for u in previous if u['townOfficial']==x['town'] and (set(members(u['originalMembers'])).intersection(names) or set(ss).intersection(v['station'] for v in u['stationEvidence']))]
  if overlaps: stats['exact_with_archive_overlap']+=1
  else:stats['exact_without_archive_overlap']+=1
  selected.append({**x,'workbookRows':[off[s]['rows'] for s in ss],'overlappingArchiveRows':len(overlaps)})
 print(b, len(towns),len(previous),stats)
 print('new without archive overlap:',[(x['town'],x['memberVillages'],x['sourceValidVotes']) for x in selected if not x['overlappingArchiveRows']])
 res[b]={'countyControl':county,'counts':dict(stats),'validatedCandidateRows':selected}
Path('screen.json').write_text(json.dumps(res,ensure_ascii=False)+'\n')
