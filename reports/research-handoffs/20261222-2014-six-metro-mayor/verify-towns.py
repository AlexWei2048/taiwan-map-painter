import json,collections as C
from pathlib import Path
r=json.load(open('metro-exact-archive-review.json'));h=json.load(open('/tmp/isl1253/main/assets/history-local-2014.json'));cc={'63000':'台北市','65000':'新北市','68000':'桃园市','66000':'台中市','67000':'台南市','64000':'高雄市'};out={}
for c,d in r.items():
 city=cc[c];base=json.load(open(f'/tmp/isl1253/main/assets/village-elections/2018-mayor-regional/{c}.json'));by={x['townCode']:(x['townOfficial'],x['town']) for x in base['units']};formalStats={x['town']:[x.get(k) for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']] for x in h['townProfiles'] if x['county']==city and x['office']=='mayor'};formalVotes=C.defaultdict(dict)
 for x in h['rows']:
  if x['county']==city and x['type']=='mayor' and x['level']=='town':formalVotes[x['town']][x['number']]=x['votes']
 towns={};scope={}
 for k,u in d['rows'].items():
  _,tc,vc=k.split(':');x=by[c+tc];assert x[0]==u['townOfficial'];assert x[0] not in towns or towns[x[0]]==x[1];towns[x[0]]=x[1];scope[tc]=[x[0],x[1]]
 issues=[];checks=0
 assert set(towns.values())==set(formalStats)==set(formalVotes)
 for t,display in towns.items():
  vs=d['townVotes'][t];st=d['townStats'][t]
  for no,n in vs.items():
   if formalVotes[display].get(no)!=n:issues.append([t,no,n,formalVotes[display].get(no)])
   else:checks+=1
  for i,n in enumerate(st):
   if formalStats[display][i]!=n:issues.append([t,i,n,formalStats[display][i]])
   else:checks+=1
 out[c]={'towns':len(towns),'checks':checks,'issues':issues,'townCodeToName':scope}
 print(c,len(towns),checks,len(issues),issues[:5])
Path('metro-town-parent-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
