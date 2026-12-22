import json,csv,collections as C
from pathlib import Path
flat=lambda f:[r for arr in json.load(open(f)).values() for r in arr]
A=json.load(open('/tmp/islnext/main/assets/history-national-assembly-2005.json'));bn={tuple(r[:5]):r[5] for r in csv.reader(open('elbase.csv',encoding='utf-8-sig'))};P={tuple(r[:5]):[int(r[i]) for i in (9,8,6,7)] for r in csv.reader(open('elprof.csv',encoding='utf-8-sig')) if r[5].strip()=='0'}
V=C.defaultdict(dict)
for r in csv.reader(open('elctks.csv',encoding='utf-8-sig')):
 if r[5].strip()=='0':V[tuple(r[:5])][int(r[6])]=int(r[7])
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];directFields=['votable_population','vote_ticket','valid_ticket','invalid_ticket'];out={}
formal={(r['county'],r['town']):r for r in A['counties']+A['towns']}
for c in flat('city-profiles.json'):
 co=c['prv_code']+c['city_code'];county=c['area_name'];directTown={r['dept_code']:r['area_name'] for r in flat(co+'-profiles-D.json')};issues=[];rows={};dt=C.defaultdict(C.Counter)
 for r in flat(co+'-tickets-L.json'):
  k=(r['prv_code'],r['city_code'],r['area_code'],r['dept_code'],r['li_code']);n=r['cand_no']
  if n in dt[k]:issues.append(['duplicate vote',k,n])
  dt[k][n]=r['ticket_num']
 for r in flat(co+'-profiles-L.json'):
  k=(r['prv_code'],r['city_code'],r['area_code'],r['dept_code'],r['li_code']);n=r['area_name'];p=[r[f] for f in directFields];v=dt[k]
  if bn.get(k)!=n or P.get(k)!=p or V.get(k)!=v:issues.append(['original difference',k,n,bn.get(k),p,P.get(k),dict(v),V.get(k)])
  if min(p)<0 or sum(v.values())!=p[2] or p[2]+p[3]!=p[1] or p[1]>p[0] or len(v)!=12:issues.append(['arithmetic',k,p,dict(v)])
  if k in rows:issues.append(['duplicate profile',k])
  town=directTown.get(k[3])
  if not town:issues.append(['missing town',k])
  rows[k]={'nameOfficial':n,'townOfficial':town,'risTownCode':r['ris_prv_code']+r['ris_city_code']+r['ris_dept_code'],'stats':p,'votes':v}
 for k in set(dt)-set(rows):issues.append(['vote without profile',k])
 ag=C.defaultdict(C.Counter);st=C.defaultdict(lambda:[0]*4)
 for k,v in rows.items():ag[v['townOfficial']].update(v['votes']);st[v['townOfficial']]=[a+b for a,b in zip(st[v['townOfficial']],v['stats'])]
 for town in set(directTown.values()):
  ref=formal.get((county,town))
  if not ref or st[town]!=[ref[f] for f in fields] or ag[town]!={r['number']:r['votes'] for r in ref['votes']}:issues.append(['parent mismatch',county,town,st[town],ref])
 f=formal[(county,'')]
 if [sum(p[i] for p in st.values()) for i in range(4)]!=[f[k] for k in fields]:issues.append(['county profile',county])
 count=C.Counter()
 for v in ag.values():count.update(v)
 if count!={r['number']:r['votes'] for r in f['votes']}:issues.append(['county votes',county])
 out[co]={'county':county,'units':len(rows),'votes':sum(len(r['votes']) for r in rows.values()),'stats':4*len(rows),'issues':issues,'rows':{':'.join(k):v for k,v in rows.items()}}
 if issues:print(co,county,len(issues),str(issues[:2])[:1000])
print('total',len(out),sum(d['units'] for d in out.values()),sum(d['votes'] for d in out.values()),sum(d['stats'] for d in out.values()),sum(len(d['issues']) for d in out.values()))
Path('verified.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
