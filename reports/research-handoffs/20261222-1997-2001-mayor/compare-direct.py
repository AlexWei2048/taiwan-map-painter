import json,collections as C
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
x=json.load(open('verified-nccu-derived.json'));r={}
for y,cs in x.items():
 codes={a['area_name']:a['prv_code']+a['city_code'] for a in next(iter(json.load(open(f'{y}-county-profiles.json')).values()))}
 o={};r[y]=o
 for c,s in cs.items():
  k=codes[c]
  profiles={norm(a['area_name']):a for a in next(iter(json.load(open(f'{y}-{k}-profiles-D.json')).values()))}
  votes=C.defaultdict(dict)
  for a in next(iter(json.load(open(f'{y}-{k}-tickets-D.json')).values())):votes[norm(a['area_name'])][str(a['cand_no'])]=a['ticket_num']
  groups=C.defaultdict(list)
  for a in s['accepted']:groups[norm(a['townOfficial'])].append(a)
  errors=[];out=[]
  for t,us in groups.items():
   p=profiles[t];st=[p[j] for j in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']];a=[sum(u['stats'][i] for u in us) for i in range(4)];v=C.Counter()
   for u in us:v.update(u['votes'])
   if a!=st or dict(v)!=votes[t]:errors.append([t,a,st,v,votes[t]])
   else:out.extend(us)
  o[c]={'units':len(out),'votes':sum(len(u['votes']) for u in out),'towns':len(groups)-len(errors),'errors':errors}
  if errors:print(y,c,errors[:2])
 print(y,'direct matched',sum(z['units'] for z in o.values()),sum(z['votes'] for z in o.values()),'towns',sum(z['towns'] for z in o.values()))
json.dump(r,open('direct-reconciliation.json','w'),ensure_ascii=False,indent=2)
