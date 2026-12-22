import csv,collections as C,json,unicodedata as U,re
from pathlib import Path
norm=lambda x:re.sub(r'\s+','',U.normalize('NFKC',x or '')).replace('臺','台')
cn=['','一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八']
res={}
for y in [1994,1998,2002,2006]:
 raw=lambda k:list(csv.reader(open(f'{y}-區域-{k}.csv',encoding='utf-8-sig')))
 base={tuple(x[:5]):x[5]for x in raw('elbase')};v=raw('elctks');s=raw('elprof');cand=raw('elcand');st={tuple(x[:5]):[int(x[i])for i in (9,8,6,7)]for x in s if x[5]=='0'};vv=C.defaultdict(dict)
 for x in v:
  if x[5]=='0':
   k=tuple(x[:5]);n=int(x[6]);assert n not in vv[k];vv[k][n]=int(x[7])
 for city,p in [('台北','01'),('高雄','02')]:
  cs={k:row for k,row in base.items() if k[0]==p and k[4]!='0000'};ncv=C.defaultdict(dict);ncs={};dup=[]
  for x in csv.DictReader(open(f'{y}-{city}-nccu-votes.csv',encoding='utf-8-sig')):
   if x['地區別']!='區域' or not x['里_得票數'].strip().isdigit():continue
   k=norm(x['里']);n=int(x['號次']);val=int(x['里_得票數']);
   if n in ncv[k] and ncv[k][n]!=val:dup.append((k,n,ncv[k][n],val))
   ncv[k][n]=val
  for x in csv.DictReader(open(f'{y}-{city}-nccu-stats.csv',encoding='utf-8-sig')):
   if x['選舉別']!='區域':continue
   try:q=[int(x[k])for k in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
   except:continue
   k=norm(x['里']);
   if k in ncs and ncs[k]!=q:dup.append((k,ncs[k],q))
   ncs[k]=q
  info=C.Counter();mismatch=[];used=set()
  for k,name in cs.items():
   nm=norm(city+'市第'+cn[int(k[2])]+'選區'+base[k[:4]+('0000',)]+name);used.add(nm); st0=st.get(k);v0=vv[k];
   rawok=bool(st0 and st0[0]>=st0[1] and st0[1]==sum(st0[2:]) and st0[2]==sum(v0.values()));info['groups']+=1;info['raw_votes']+=len(v0);info['arithmetic_ok']+=rawok
   if ncv.get(nm)==v0:info['nccu_votes_exact']+=1
   elif nm not in ncv:info['nccu_vote_missing']+=1;mismatch.append((nm,'vote_name',k))
   else:info['nccu_vote_conflict']+=1;mismatch.append((nm,'vote_conflict',[(i,a,ncv[nm].get(i))for i,a in v0.items() if ncv[nm].get(i)!=a][:5]))
   if ncs.get(nm)==st0:info['nccu_stats_exact']+=1
   elif nm not in ncs:info['nccu_stats_missing']+=1
   else:info['nccu_stats_conflict']+=1;mismatch.append((nm,'stats_conflict',st0,ncs[nm]))
   if rawok and ncv.get(nm)==v0 and ncs.get(nm)==st0:info['all_exact']+=1;info['accepted_vote_cells']+=len(v0)
  res[f'{y}-{city}']={'counts':dict(info),'unmatchedNccuVotes':len(set(ncv)-used),'duplicates':dup[:40],'mismatch':mismatch[:100]};print(y,city,dict(info),'unmatched',len(set(ncv)-used),'dupes',len(dup),flush=True)
json.dump(res,open('crosscheck.json','w'),ensure_ascii=False,indent=2)
