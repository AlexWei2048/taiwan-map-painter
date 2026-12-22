import json,collections as C
from pathlib import Path
r=json.load(open('county-archive-initial-review.json'));h=json.load(open('/tmp/isl1253/main/assets/history-local-2014.json'));out={}
for c,d in r.items():
 city=d['county'];base=json.load(open(f'/tmp/isl1253/main/assets/village-elections/2018-mayor-regional/{c}.json'));by={u['townCode']:(u['townOfficial'],u['town']) for u in base['units']};formalStats={x['town']:[x.get(k) for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']] for x in h['townProfiles'] if x['county']==city and x['office']=='mayor'};formalVotes=C.defaultdict(dict)
 for x in h['rows']:
  if x['county']==city and x['type']=='mayor' and x['level']=='town':formalVotes[x['town']][x['number']]=x['votes']
 votes=C.defaultdict(C.Counter);stats=C.defaultdict(lambda:[0]*4);scope={};issues=[];checks=0
 for k,u in d['rows'].items():
  _,tc,vc=k.split(':');known=by.get(c+tc)
  special={('10005','050','頭份鎮'):('頭份鎮','头份镇'),('10007','100','員林鎮'):('員林鎮','员林镇'),('09020','060','烏坵鄉'):('烏坵鄉','乌丘乡')}
  known=special.get((c,tc,u['townOfficial']),known)
  if not known or known[0]!=u['townOfficial']:issues.append(['townOriginalScope',tc,u['townOfficial'],known]);continue
  scope[tc]=[known[0],known[1]];votes[known[1]].update(u['votes']);stats[known[1]]=[a+b for a,b in zip(stats[known[1]],u['stats'])]
 if set(votes)!=set(formalVotes) or set(stats)!=set(formalStats):issues.append(['formalTownCoverage',sorted(set(votes)^set(formalVotes)),sorted(set(stats)^set(formalStats))])
 for town,v in votes.items():
  for n,x in v.items():
   if formalVotes[town].get(n)==x:checks+=1
   else:issues.append(['townVote',town,n,x,formalVotes[town].get(n)])
  for i,v in enumerate(stats[town]):
   if formalStats.get(town,[None]*4)[i]==v:checks+=1
   else:issues.append(['townStat',town,i,v,formalStats.get(town)])
 out[c]=dict(checks=checks,towns=len(votes),issues=issues,townCodeToName=scope)
 print(c,len(votes),checks,len(issues),issues[:2])
# Existing Hualien 2014 data: compare only names and exact official original scopes.
s=json.load(open('/tmp/isl1253/main/assets/village-elections/2014-mayor-regional/10015.json'));x={(u['townOfficial'],u['nameOfficial']):(list(u['statistics'][k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']),{id.rsplit(':',1)[1]:v for id,v in u['votes']}) for u in s['units']}
y={(u['townOfficial'],u['nameOfficial']):(u['stats'],u['votes']) for u in r['10015']['rows'].values()};out['10015']['existingMatched']=sum(x.get(k)==v for k,v in y.items());out['10015']['existingDiff']=[(k,x.get(k),v) for k,v in y.items() if x.get(k)!=v];print('Hualien existing',out['10015']['existingMatched'],len(out['10015']['existingDiff']),out['10015']['existingDiff'][:3])
Path('county-town-parent-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
