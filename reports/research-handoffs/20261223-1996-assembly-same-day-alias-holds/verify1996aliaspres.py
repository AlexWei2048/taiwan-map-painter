import json,hashlib,collections as C
from pathlib import Path
R=lambda f:json.load(open(f));sha=lambda f:hashlib.sha256(Path(f).read_bytes()).hexdigest()
P=R('1996-alias-proof.json');pins=R('pres-pins.json')+[x for x in R('alias-pins.json') if '-pres-' in x[0]]
assert all(sha(f)==h for f,u,h in pins)
P['presPins']=pins
for tc,x in P['towns'].items():
 c=x['county'];d=R('1996-president-regional-'+c+'.json');cand={q['id']:int(q['number'])for q in d['candidates']}
 key=lambda q:':'.join(q[k]for k in ['prv_code','city_code','area_code','dept_code','li_code'])
 prof={key(q):q for a in R(c+'-pres-profiles.json').values()for q in a}
 v=C.defaultdict(dict)
 for a in R(c+'-pres-tickets.json').values():
  for q in a:v[key(q)][q['cand_no']]=q['ticket_num']
 for u in d['units']:
  if u['townCode']!=tc:continue
  k=u['originalReportingKey'];p=prof[k]
  assert p['area_name']==u['nameOfficial'] and p['ris_prv_code']+p['ris_city_code']+p['ris_dept_code']==tc
  assert [p[k]for k in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]==[u['statistics'][k]for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
  av={cand[i]:n for i,n in u['votes']}
  assert all(av.get(i)==n for i,n in v[k].items()) and all(v[k].get(i,0)==n for i,n in av.items())
 x['presidentVerifiedAllUnits']=len([u for u in d['units']if u['townCode']==tc])
print('all original CEC president rosters, votes, stats match',sum(x['presidentVerifiedAllUnits']for x in P['towns'].values()))
json.dump(P,open('1996-alias-proof.json','w'),ensure_ascii=False,indent=2)
