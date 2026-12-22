import json,csv,collections as C,re
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s')
def norm(s):return cc.convert(s).replace('臺','台').strip()
def district(s):
 s=norm(s)
 s=re.sub(r'第([一二三四五])选区',lambda m:'第'+str('一二三四五'.index(m[1])+1)+'选区',s).replace('选举区','选区')
 return s if s.endswith('选区') else s+'选区'
def intv(s):return int(s.strip().replace(',','')) if re.fullmatch(r'[0-9,]+',s.strip()) else None
root=Path('/tmp/islnext/main')
for y in [1995]:
 h=json.load(open(root/f'assets/history-legislative-{y}.json'));turn=json.load(open(root/f'assets/history-legislative-turnout-{y}.json'))['ballots']['regional']
 cont={district(e['district_name']):e for e in h['contests'] if e['electorate']=='regional'}
 cans=C.defaultdict(dict)
 for e in h['candidacies']:
  if ':regional:' in e['contest_id']:cans[e['contest_id']][e['ballot_number']]=e
 tvotes=C.defaultdict(dict)
 for r in h['rows']:
  if r['level']=='town' and r['electorate']=='regional':tvotes[(district(r['district']),r['town'])][str(int(r['number']))]=r['votes']
 stats=C.defaultdict(dict);issues=C.defaultdict(list);rawvotes=C.defaultdict(lambda:C.defaultdict(dict))
 for r in csv.DictReader(open(f'{y}-nccu-stats.csv',encoding='utf-8-sig')):
  if r['選舉別']!='區域':continue
  sc=r['縣市選區'];town=r['鄉鎮'];n=r['里'];d=district(sc)
  t=norm(town[len(sc):]) if town.startswith(sc) else None
  if not t or not n.startswith(town):issues[(d,t)].append(['label',n,town]);continue
  label=n[len(town):];k=(d,t)
  v=[intv(r[x]) for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
  if not label or label in stats[k]:issues[k].append(['duplicate_or_empty_stats',label])
  else:stats[k][label]=v
 for r in csv.DictReader(open(f'{y}-nccu-votes.csv',encoding='utf-8-sig')):
  if r['地區別']!='區域':continue
  sc=r['選區'];town=r['鄉鎮區'];n=r['里'];d=district(sc);t=norm(town[len(sc):]) if town.startswith(sc) else None;k=(d,t)
  if not t or not n.startswith(town):issues[k].append(['label',n,town]);continue
  label=n[len(town):];num=str(int(r['號次']));c=cont.get(d)
  if not c or num not in cans[c['contest_id']]:issues[k].append(['candidate',num]);continue
  p=cans[c['contest_id']][num]
  if re.sub(r'\s+','',norm(r['姓名']))!=re.sub(r'\s+','',p['candidate_name']):issues[k].append(['name',num,r['姓名'],p['candidate_name']])
  if label in rawvotes[k] and num in rawvotes[k][label] and rawvotes[k][label][num]!=intv(r['里_得票數']):issues[k].append(['conflicting_repeated_village_vote',label,num])
  rawvotes[k][label][num]=intv(r['里_得票數'])
 good={};bad={}
 for k,ss in stats.items():
  d,t=k;c=cont.get(d); vs=rawvotes[k];reason=list(issues[k])
  if not c:bad[str(k)]=[['unknown_district']];continue
  cn=c['county_name'];ce=cans[c['contest_id']];p=turn['town'].get(cn,{}).get(t);pv=tvotes.get(k)
  if set(ss)!=set(vs):reason.append(['vote_stats_scope_difference',len(ss),len(vs),len(set(ss)-set(vs)),len(set(vs)-set(ss))])
  for n,st in ss.items():
   vals=vs.get(n,{})
   if set(vals)!=set(ce) or any(x is None for x in vals.values()) or any(x is None for x in st):reason.append(['incomplete',n])
   elif sum(vals.values())!=st[2] or st[2]+st[3]!=st[1] or st[1]>st[0]:reason.append(['arithmetic',n,st,sum(vals.values())])
  if not reason:
   s=[sum(v[i] for v in ss.values()) for i in range(4)];v={n:sum(r[n] for r in vs.values()) for n in ce}
   if s!=p:reason.append(['parent_stats',s,p])
   if v!=pv:reason.append(['parent_votes',v,pv])
  if reason:bad[str(k)]=reason[:5]
  else:good[str(k)]=dict(county=cn,district=d,town=t,contest=c['contest_id'],stats=ss,votes=vs)
 print(y,'good towns',len(good),'units',sum(len(x['stats']) for x in good.values()),'votes',sum(sum(len(v) for v in x['votes'].values()) for x in good.values()),'bad towns',len(bad),'bad types',C.Counter(x[0][0] for x in bad.values()),'sample',list(bad.items())[:5],flush=True)
 json.dump({'good':good,'bad':bad},open(f'{y}-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
