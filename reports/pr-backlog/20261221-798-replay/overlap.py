import json,glob,collections,sys
read=lambda p:json.load(open(p))
a=read(sys.argv[1])['units']
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
def k(cid,t,m):return cid,t,tuple(sorted(m))
by_key={k(x['contestId'],x['townOfficial'],x.get('printedVillageLabels',[x['nameOfficial']])):x for x in a}
by_station={s:x['id'] for x in a for s in x['stationIds']}
members=collections.defaultdict(set)
for x in a:
 for m in x.get('printedVillageLabels',[x['nameOfficial']]):members[x['townOfficial'],m].add(x['id'])
for p in glob.glob('assets/village-precincts/2026-council-reporting-67000-plains*.json'):
 b=read(p); same=[];hold=[];dis=[]
 for r in b['units']:
  t=r['townOfficial'];g=k(r['contestId'],t,r['originalMembers']); ids={x['station'] for x in r['stationEvidence']}
  x=by_key.get(g);over=[m for m in r['originalMembers'] if members[t,m]]
  hits=set(by_station).intersection(ids)
  if x and set(x['stationIds'])==ids and x['statistics']==r['statisticsAfter'] and dict(x['votes'])==r['candidateVotesControlOnly']:same.append(g)
  elif x or over or hits:hold.append((g,over,sorted(hits),r['statisticsAfter'],x and x['statistics']))
  else:dis.append(g)
 print(p,len(b['units']),'identical',len(same),'different overlap',len(hold),'disjoint',len(dis));print('examples',hold);print('same',same[:5])
