import json,csv,collections as C
from pathlib import Path
flat=lambda p:[x for rows in json.load(open(p)).values() for x in rows]
raw=lambda f:[[v.strip("'")for v in r]for r in csv.reader(open(f+'-mirror.csv',encoding='utf-8-sig'))if r]
H=json.load(open('formal.json'));cn={r['county_official']:r['county']for r in H['rows']if r['level']=='county'}
towns={(r['county_official'],r['town_official']):r['town']for r in H['rows']if r['level']=='town'}
A={(r[0]+r[1],r[3],r[4]):r[5]for r in raw('elbase')}
oldCity={n:c for (c,d,l),n in A.items()if d=='000'and l=='0000'and c!='00000'}
ast={(r[0]+r[1],r[3],r[4]):tuple(int(r[i])for i in(9,8,6,7))for r in raw('elprof')if r[5]in('0','0000')and r[4]!='0000'}
av={(r[0]+r[1],r[3],r[4],int(r[6])):int(r[7])for r in raw('elctks')if r[5]in('0','0000')and r[4]!='0000'}
norm=lambda s:s.replace('臺','台') if s else s
F=('votable_population','vote_ticket','valid_ticket','invalid_ticket')
def directV(r):return [r[k]for k in F]
def vk(v):return v['dept_code'],v['li_code']
def vote_pairs(rs):
 a=C.defaultdict(dict);b=C.defaultdict(dict)
 for r in rs:
  d=b if r['is_vice']=='Y'else a;n=int(r['cand_no']);k=vk(r);assert n not in d[k];d[k][n]=r['ticket_num']
 assert a==b and all(set(x)=={1,2}for x in a.values())
 return a
out={};totalIssues=[]
for c in flat('city-profiles.json'):
 city=c['area_name'];co=c['prv_code']+c['city_code'];oc=oldCity[city];simple=cn[city]
 oldTown={norm(n):d for (o,d,l),n in A.items()if o==oc and d!='000'and l=='0000'}
 dp={norm(x['area_name']):x for x in flat(f'{co}-profiles-D.json')}
 dmap={x['dept_code']:norm(x['area_name'])for x in dp.values()}
 dVotes=vote_pairs(flat(f'{co}-tickets-D.json'));formal={r['town']:r for r in H['townProfiles']if r['county']==simple};fv=C.defaultdict(dict)
 for r in H['rows']:
  if r['county']==simple and r['level']=='town':fv[r['town']][int(r['number'])]=r['votes']
 rows={};rowsByTown=C.defaultdict(list);bad=C.defaultdict(list)
 vp=vote_pairs(flat(f'{co}-tickets-L.json'))
 for p in flat(f'{co}-profiles-L.json'):
  k=vk(p);name=p['area_name'];t=dmap.get(k[0]);old=oldTown.get(t)
  if old is None or A.get((oc,old,k[1]))!=name:
   mt=[d for(o,d,l),n in A.items()if o==oc and l==k[1] and n==name]
   if len(mt)==1:old=mt[0];t=norm(A[oc,old,'0000'])
   else:bad[t or 'unknown'].append(['unmatched archived key',k,name,t,mt]);continue
  tv=next((v for (c0,n),v in towns.items() if c0==city and norm(n)==t),None)
  if not tv:bad[t].append(['formal town name',t]);continue
  ap=ast.get((oc,old,k[1]));profileKey=(oc,old,k[1]);
  if ap is None:
   matches=[(key,val)for key,val in ast.items()if key[0]==oc and key[2]==k[1]]
   if len(matches)==1:profileKey,ap=matches[0]
  ar={n:av.get((oc,old,k[1],n))for n in (1,2)};s=directV(p);v=vp[k]
  item={'key':list(k),'name':name,'townOfficial':t,'town':tv,'archiveCode':[oc,old,k[1]],'profileArchiveCode':list(profileKey),'risTownCode':p['ris_prv_code']+p['ris_city_code']+p['ris_dept_code'],'stats':s,'votes':[v[1],v[2]]}
  if list(ap or [])!=s or ar!=v:bad[t].append(['source discrepancies',k,name,s,ap,v,ar])
  if s[2]+s[3]!=s[1]or not 0<=s[2]<=s[1]<=s[0]or sum(v.values())!=s[2]or min(s)<0:bad[t].append(['arithmetic',k,name,s,v])
  rowsByTown[t].append(item)
  uid=':'.join(k);assert uid not in rows;rows[uid]=item
 # TV verified aggregate by exact original town / village name and candidate numbers, no geography guessed.
 tv=list(csv.DictReader(open(f'{co}-tv.csv',encoding='utf-8-sig')))
 tvByTown=C.defaultdict(C.Counter);sourceByTown=C.defaultdict(C.Counter)
 for r in tv:tvByTown[norm(r['鄉鎮市區'])][r['村里'].strip(),int(r['號次'])]+=int(r['得票數'])
 for t,rr in rowsByTown.items():
  for r in rr:
   for n,v in enumerate(r['votes'],1):sourceByTown[t][r['name'].strip(),n]+=v
 for t in set(tvByTown)|set(sourceByTown):
  if tvByTown[t]!=sourceByTown[t]:
   bad[t].append(['TV vote differences',list((tvByTown[t]-sourceByTown[t]).items())[:10],list((sourceByTown[t]-tvByTown[t]).items())[:10]])
 for t,d in dp.items():
  rr=rowsByTown[t];ts=[sum(r['stats'][i]for r in rr)for i in range(4)];vs=[sum(r['votes'][i]for r in rr)for i in range(2)]
  ft=next((v for (c0,n),v in towns.items()if c0==city and norm(n)==t),None);f=formal.get(ft);dv=dVotes.get((d['dept_code'],'0000'))
  if ts!=directV(d)or dv!={1:vs[0],2:vs[1]}:bad[t].append(['direct town comparison',ts,directV(d),vs,dv])
  if not f or ts!=[f.get(k)for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]or fv[ft]!={1:vs[0],2:vs[1]}:bad[t].append(['formal town comparison',ts,f,vs,fv[ft]])
 valid={uid:r for uid,r in rows.items()if r['townOfficial']not in bad}
 out[co]={'county':simple,'countyOfficial':city,'oldCode':oc,'rawUnits':len(rows),'acceptedUnits':len(valid),'heldOriginalUnits':len(rows)-len(valid),'acceptedTownCount':len({r['townOfficial']for r in valid.values()}),'rows':valid,'held':dict(bad)}
 print(co,simple,'admit',len(valid),'/',len(rows),'held',[(t,len(v),str(v[0])[:180])for t,v in bad.items()][:7])
print('county',len(out),'admit',sum(x['acceptedUnits']for x in out.values()),'raw',sum(x['rawUnits']for x in out.values()),'held',sum(x['heldOriginalUnits']for x in out.values()))
Path('verified-archive.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
