import json,csv,collections as C,glob,re
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
root=Path('/tmp/islnext/main/assets')
key=lambda x:tuple(x[f] for f in ['prv_code','city_code','dept_code','li_code'])
csvkey=lambda x:tuple(x[i] for i in (0,1,3,4))
ps=lambda x:[x[a] for a in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
def rows(y,k):return ([v.strip().lstrip("'") for v in x] for x in csv.reader(open(f'{y}-{k}.csv',encoding='utf-8-sig')))
def direct(y,k,l):return [x for f in glob.glob(f'{y}-*-{k}-{l}.json') for rr in json.load(open(f)).values() for x in rr]
def iv(s):return int(s.strip().replace(',','')) if re.fullmatch(r'[0-9,]+',s.strip()) else None
def nccu(y):
 counties=[x[5] for x in rows(y,'elbase') if x[0]!='00' and x[3:5]==['000','0000']]
 def parsed(t):
  hits=[x for x in counties if t.startswith(x)];return hits[0] if len(hits)==1 else None
 pv={};v=C.defaultdict(dict);dups=set()
 for r in csv.DictReader(open(f'{y}-nccu-stats.csv',encoding='utf-8-sig')):
  t=r['鄉鎮選區'].strip();n=r['里'].strip();c=parsed(t)
  if c is None:continue
  if not n.startswith(t) or not t.startswith(c):continue
  k=(norm(c),norm(t[len(c):]),n[len(t):]);a=[iv(r[x]) for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
  derived=False
  if a[3] is None and r['里_無效票數'].strip()=='--' and a[1] is not None and a[1]==a[2]:a[3]=0;derived=True
  if k in pv:dups.add(k)
  pv[k]=(a,derived)
 for r in csv.DictReader(open(f'{y}-nccu-votes.csv',encoding='utf-8-sig')):
  t=r['地區'].strip();n=r['里'].strip();c=parsed(t)
  if c is None:continue
  if not n.startswith(t) or not t.startswith(c):continue
  k=(norm(c),norm(t[len(c):]),n[len(t):]);no=str(int(r['號次']));val=iv(r['里_得票數'])
  if no in v[k]:dups.add(k)
  v[k][no]=val
 return pv,v,dups
for y in (2002,2005):
 names={csvkey(x):x[5] for x in rows(y,'elbase')};p={csvkey(x):[int(x[i]) for i in (9,8,6,7)] for x in rows(y,'elprof') if x[5]=='0'}
 v=C.defaultdict(dict)
 for x in rows(y,'elctks'):
  if x[5]=='0':
   k=csvkey(x);assert x[6] not in v[k];v[k][x[6]]=int(x[7])
 dp={};dv=C.defaultdict(dict);dt={};dvt=C.defaultdict(dict);dup=set()
 for x in direct(y,'profiles','L'):
  k=key(x)
  if k in dp:dup.add(k)
  dp[k]=x
 for x in direct(y,'tickets','L'):
  k=key(x);n=str(x['cand_no'])
  if n in dv[k]:dup.add(k)
  dv[k][n]=x
 for x in direct(y,'profiles','D'):dt[key(x)[:3]]=x
 for x in direct(y,'tickets','D'):
  k=key(x)[:3];n=str(x['cand_no'])
  if n in dvt[k]:dup.add(k)
  dvt[k][n]=x['ticket_num']
 form=json.load(open(root/f'history-local-{y}.json'));cont={(c['county_name'],c['district_name']):c for c in form['contests'] if c['election_id']==f'{y}-township'}
 cs=C.defaultdict(dict)
 for a in form['candidacies']:
  if a['contest_id'].startswith(f'{y}-township:'):cs[a['contest_id']][str(a['ballot_number'])]=a
 tv=C.defaultdict(dict)
 if y==2005:
  for f in glob.glob('鄉鎮市長_2005*.csv'):
   for r in csv.DictReader(open(f,encoding='utf-8-sig')):
    if not r['村里']:continue
    z=(norm(r['縣市']),norm(r['鄉鎮市區']),norm(r['村里']));n=str(int(r['號次']));tv[z][n]=tv[z].get(n,0)+int(r['得票數'])
 np,nv,nd=nccu(y)
 gr=C.defaultdict(list)
 for k in names:
  if k[3]!='0000' and k[2]!='000':gr[k[:3]].append(k)
 good=[];bad={};counts=C.Counter();issues=[]
 for t,kk in gr.items():
  cO=names.get(t[:2]+('000','0000'));tO=names.get(t+('0000',))
  if not cO or not tO:bad[str(t)]=['missing_source_scope'];continue
  c,tn=norm(cO),norm(tO);con=cont.get((c,tn));r=dt.get(t);pa=p.get(t+('0000',));vv=v.get(t+('0000',));reason=[]
  if not con:reason.append(['missing_formal_contest'])
  elif not r or not dvt.get(t):reason.append(['missing_direct_town'])
  elif ps(r)!=pa or dvt[t]!=vv:reason.append(['direct_parent_mismatch'])
  if not reason:
   if pa!=[con.get(f) for f in fields] or vv!={n:a['votes'] for n,a in cs[con['contest_id']].items()}:reason.append(['formal_parent_mismatch'])
   if r['area_name']!=tO:reason.append(['town_label_mismatch'])
  if not reason and (any(x in dup or not dv.get(x) for x in kk) or {x for x in dv if x[:3]==t}!=set(kk)):reason.append(['direct_village_scope'])
  st={};der={};nccuDiff=[];tvDiff=[]
  if not reason:
   for k in kk:
    n=names[k];k2=(c,tn,n)
    d={a:x['ticket_num'] for a,x in dv[k].items()}
    if d!=v.get(k) or any(x['area_name']!=n for x in dv[k].values()):reason.append(['direct_vote_mismatch',n]);break
    if set(d)!=set(cs[con['contest_id']]):reason.append(['candidate_scope',n]);break
    for a,x in dv[k].items():
     xname=re.sub(r'\s+','',x['cand_name']);f=cs[con['contest_id']][a]['candidate_name'];f=re.sub(r'\s+','',f)
     if xname!=f and norm(xname)!=norm(f):reason.append(['name_conflict',a,xname,f]);break
    if reason:break
    if y==2002:
     z=np.get(k2)
     if not z or k2 in nd or any(x is None for x in z[0]) or nv.get(k2)!=d:reason.append(['nccu_stats_or_votes_incomplete',n,z]);break
     st[k]=z[0];der[k]=z[1]
    else:
     q=dp.get(k)
     if not q or q['area_name']!=n or ps(q)!=p.get(k):reason.append(['direct_stats_mismatch',n]);break
     st[k]=p[k];der[k]=False
     if np.get(k2,(None,False))[0]!=st[k] or nv.get(k2)!=d or k2 in nd:nccuDiff.append(n)
     if tv.get((c,tn,norm(n)))!=d:tvDiff.append(n)
    s=st[k]
    if sum(d.values())!=s[2] or s[2]+s[3]!=s[1] or s[1]>s[0]:reason.append(['village_arithmetic',n]);break
  if not reason and ([sum(st[k][i] for k in kk) for i in range(4)]!=pa or {a:sum(v[k][a] for k in kk) for a in vv}!=vv):reason.append(['town_rollup_mismatch'])
  if reason:
   bad[':'.join(t)]={'county':c,'town':tn,'n':len(kk),'reason':reason};continue
  counts.update({'units':len(kk),'votes':sum(len(v[k]) for k in kk),'stats':4*len(kk),'derivedZero':sum(der.values()),'nccuExactTowns':not nccuDiff,'tvExactTowns':y==2005 and not tvDiff})
  good.append(dict(key=t,county=c,countyOfficial=cO,town=tn,townOfficial=tO,code=r['ris_prv_code']+r['ris_city_code'],townCode=r['ris_prv_code']+r['ris_city_code']+r['ris_dept_code'],contest=con['contest_id'],date=con['election_date'],nccuConflicts=nccuDiff,tvConflicts=tvDiff,units=[{'key':k,'nameOfficial':names[k],'stats':st[k],'votes':v[k],'derivedInvalidZero':der[k]} for k in kk]))
 print(y,'raw',sum(map(len,gr.values())),'direct',len(dv),len(dp),len(dt),'accepted towns',len(good),'counts',counts,'held',len(bad),C.Counter(x['reason'][0][0] for x in bad.values()),'sample',list(bad.items())[:3],flush=True)
 json.dump({'good':good,'bad':bad,'counts':counts},open(f'{y}-official-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
