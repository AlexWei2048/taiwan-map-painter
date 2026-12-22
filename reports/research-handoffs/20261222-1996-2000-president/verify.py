import json,csv,collections as C
from pathlib import Path
root=Path('/tmp/islnext/main/assets');flat=lambda p:[x for rows in json.load(open(p)).values() for x in rows]
def raw(y,t):return [[v.strip("'") for v in r] for r in csv.reader(open(f'{y}-{t}.csv',encoding='utf-8-sig')) if r]
summary={}
for y in (1996,2000):
 H=json.load(open(root/f'history-president-{y}.json'))
 cn={r['county_official']:r['county'] for r in H['rows'] if r['level']=='county'}
 towns={(r['county_official'],r['town_official']):r['town'] for r in H['rows'] if r['level']=='town'}
 base={(r[0]+r[1],r[3],r[4]):r[5] for r in raw(y,'elbase')}
 oldCity={n:c for (c,d,l),n in base.items() if d=='000' and l=='0000' and c!='00000'}
 ast={(r[0]+r[1],r[3],r[4]):tuple(int(r[i]) for i in (9,8,6,7)) for r in raw(y,'elprof') if r[5].strip() in ('0','0000') and r[4]!='0000'}
 av={(r[0]+r[1],r[3],r[4],int(r[6])):int(r[7]) for r in raw(y,'elctks') if r[5].strip() in ('0','0000') and r[4]!='0000'}
 out={}
 for c in flat(f'{y}-city-profiles.json'):
  city=c['area_name'];co=c['prv_code']+c['city_code'];oc=oldCity[city];simple=cn[city]
  oldTown={n:d for (o,d,l),n in base.items() if o==oc and d!='000' and l=='0000'}
  dt={x['dept_code']:x['area_name'] for x in flat(f'{y}-{co}-profiles-D.json')}
  formal={r['town']:r for r in H['townProfiles'] if r['county']==simple}
  can={int(r['ballot_number']):r for r in H['candidacies'] if r['contest_id']==f'president:{y}:{simple}'}
  fv=C.defaultdict(dict)
  for r in H['rows']:
   if r['county']==simple and r['level']=='town':fv[r['town']][int(r['number'])]=r['votes']
  rows={};issues=[]
  for p in flat(f'{y}-{co}-profiles-L.json'):
   k=(p['dept_code'],p['li_code']);name=p['area_name'];t=dt.get(k[0]);old=oldTown.get(t)
   if old is None or base.get((oc,old,k[1]))!=name:
    mt=[(d,old_name) for (o,d,l),old_name in base.items() if o==oc and l==k[1] and old_name==name]
    if len(mt)==1:old=mt[0][0];t=base[oc,old,'0000']
    else:issues.append(['archive name',k,name,t,base.get((oc,old,k[1])),mt]);continue
   stats=tuple(p[f] for f in ('votable_population','vote_ticket','valid_ticket','invalid_ticket'))
   if stats!=ast.get((oc,old,k[1])):issues.append(['archive stats',k,stats,ast.get((oc,old,k[1]))])
   if (city,t) not in towns:issues.append(['formal town name',city,t]);continue
   rows[k]={'name':name,'townOfficial':t,'town':towns[city,t],'risTownCode':p['ris_prv_code']+p['ris_city_code']+p['ris_dept_code'],'archiveCode':[oc,old,k[1]],'stats':stats,'votes':{}}
  for v in flat(f'{y}-{co}-tickets-L.json'):
   if v['is_vice']=='Y':continue
   k=(v['dept_code'],v['li_code']);n=v['cand_no'];value=v['ticket_num']
   if k not in rows:issues.append(['missing profile',k]);continue
   r=rows[k]
   if v['cand_name']!=can[n]['candidate_name_official']:issues.append(['name',n,v['cand_name'],can[n]['candidate_name_official']])
   if av.get((*r['archiveCode'],n))!=value:issues.append(['archive vote',k,n,value,av.get((*r['archiveCode'],n))])
   r['votes'][n]=value
  agg=C.defaultdict(C.Counter); stat=C.defaultdict(lambda:[0]*4)
  for r in rows.values():
   agg[r['town']].update(r['votes']);stat[r['town']]=[a+b for a,b in zip(stat[r['town']],r['stats'])]
  for t,p in formal.items():
   ref=[p[k] for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]
   if stat[t]!=ref:issues.append(['formal town stats',t,ref,stat[t]])
   if fv[t]!=agg[t]:issues.append(['formal town vote',t,fv[t],dict(agg[t])])
  # Original TV rows compared by exact printed town + village + ballot. Duplicate rows compare as aggregates only.
  tv=list(csv.DictReader(open(f'{y}-tv-{city}.csv',encoding='utf-8-sig')))
  a=C.Counter((r['townOfficial'],r['name'].strip(),n,val) for r in rows.values() for n,val in r['votes'].items())
  b=C.Counter((r['鄉鎮市區'],r['村里'].strip(),int(r['號次']),int(r['得票數'])) for r in tv)
  def total(v):
   c=C.Counter()
   for k,num in v.items():c[k[:3]]+=k[3]*num
   return c
  d,e=total(a)-total(b),total(b)-total(a)
  if d or e:issues.append(['TV discrepancies',list(d.items())[:30],list(e.items())[:30]])
  out[co]={'county':simple,'countyOfficial':city,'oldCode':oc,'rows':{':'.join(k):r for k,r in rows.items()},'issues':issues,'tvExact':(a&b).total(),'tvRows':len(tv),'tvAggregateMatch':not(d or e)}
  if issues:print(y,co,city,'issues',len(issues),str(issues[:2])[:1800],flush=True)
 summary[y]=out
 print(y,'counties',len(out),'units',sum(len(c['rows']) for c in out.values()),'issues',sum(len(c['issues']) for c in out.values()),'TV exact',sum(c['tvExact'] for c in out.values()),'TV rows',sum(c['tvRows'] for c in out.values()),flush=True)
Path('verified.json').write_text(json.dumps(summary,ensure_ascii=False,separators=(',',':'))+'\n')
