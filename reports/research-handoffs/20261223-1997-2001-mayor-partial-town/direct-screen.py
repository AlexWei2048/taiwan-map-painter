import json,csv,collections as C
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');n=lambda x:cc.convert(x).replace('臺','台').strip()
S=json.load(open('screen.json'));out={}
for k,s in S.items():
 y,co=k.split('-');files=[Path(k+'-'+suffix) for suffix in ('profiles.json','tickets.json','tv.csv')]
 if not all(p.exists() for p in files):print(k,'missing',[p.name for p in files if not p.exists()]);continue
 prof={n(z['area_name']):z for v in json.load(open(files[0])).values() for z in v}
 votes=C.defaultdict(dict)
 for z in [z for v in json.load(open(files[1])).values() for z in v]:
  t=n(z['area_name']);no=str(z['cand_no']);assert no not in votes[t];votes[t][no]=z['ticket_num']
 tv=C.defaultdict(dict);dup=set()
 for z in csv.DictReader(open(files[2],encoding='utf-8-sig')):
  a=(n(z['鄉鎮市區']),n(z['村里']));no=str(int(z['號次']))
  if no in tv[a]:dup.add(a)
  tv[a][no]=int(z['得票數'].replace(',',''))
 groups=C.defaultdict(list)
 for u in s['accepted']:groups[n(u['townOfficial'])].append(u)
 good=[];held={}
 for t,us in groups.items():
  st=[sum(u['stats'][i] for u in us)for i in range(4)]
  vv={i:sum(u['votes'][i] for u in us) for i in us[0]['votes']}
  d=prof.get(t)
  if not d or st!=[d[f] for f in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']] or vv!=votes.get(t):held[t]=['direct D',st,[d[f] for f in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']] if d else None];continue
  if any((t,n(u['nameOfficial'])) in dup or tv.get((t,n(u['nameOfficial'])))!=u['votes'] for u in us):held[t]='TV';continue
  if len({n(u['nameOfficial']) for u in us})!=len(us):held[t]='normalization collision';continue
  for u in us:good.append({**u,'townCode':'source:'+co+d['ris_dept_code'],'originalTownKey':[d['prv_code'],d['city_code'],d['area_code'],d['dept_code'],d['li_code']]})
 out[k]={**s,'accepted':good,'directHeld':held}
 print(k,len(good),'towns',len(groups)-len(held),'held',list(held.items())[:2])
print('TOTAL',sum(len(a['accepted']) for a in out.values()))
Path('direct-screen.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
