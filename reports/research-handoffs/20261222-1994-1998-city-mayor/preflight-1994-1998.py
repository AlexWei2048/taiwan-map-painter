import csv,json,collections as C,glob
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s')
norm=lambda x:cc.convert(x).replace('臺','台').strip()
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
nf=['里_選舉人數','里_投票數','里_有效票數','里_無效票數']
root=Path('/tmp/islnext/main/assets')
for y in (1994,1998):
 def read(k):return ([a.strip() for a in r] for r in csv.reader(open(f'{y}-{k}.csv',encoding='utf-8-sig')))
 key=lambda r:(r[0],r[3],r[4])
 names={key(r):r[5] for r in read('elbase')}
 stats={};votes=C.defaultdict(dict)
 for r in read('elprof'):
  if r[5]=='0': assert key(r) not in stats;stats[key(r)]=[int(r[i]) for i in (9,8,6,7)]
 for r in read('elctks'):
  if r[5]=='0':assert r[6] not in votes[key(r)];votes[key(r)][r[6]]=int(r[7])
 H=json.load(open(root/f'history-local-{y}.json'))
 good=[];bad=[];np={};nv=C.defaultdict(dict);dup=set();derived=set();cs={};variants={}
 for p,c in [('01','台北'),('02','高雄')]:
  county=c+'市';cs[p]={str(x['ballot_number']):x for x in H['candidacies'] if x['contest_id'].startswith(f'{y}-mayor:{county}:regional:')}
  for r in csv.DictReader(open(f'{y}-{c}-stats.csv',encoding='utf-8-sig')):
   co=r['地區別'];t=r['鄉鎮'];n=r['里']
   if not t.startswith(co) or not n.startswith(t):continue
   k=(p,norm(t[len(co):]),norm(n[len(t):]));a=[r[x] for x in nf]
   if a[3]=='--' and all(x.isdigit() for x in a[:3]) and a[1]==a[2]:a[3]='0';derived.add(k)
   if k in np:dup.add(k)
   if all(x.isdigit() for x in a):np[k]=list(map(int,a))
  for r in csv.DictReader(open(f'{y}-{c}-votes.csv',encoding='utf-8-sig')):
   co=r['地區'];t=r['鄉鎮區'];n=r['里']
   if not t.startswith(co) or not n.startswith(t):continue
   k=(p,norm(t[len(co):]),norm(n[len(t):]));no=str(int(r['號次']));v=r['里_得票數']
   if no in nv[k] or no not in cs[p]:dup.add(k)
   elif norm(r['姓名'])!=norm(cs[p][no]['candidate_name_official']):
    p0=norm(r['推薦政黨']).replace('无党籍及未经政党推荐','无党籍')
    if int(r['地區_得票數'])==cs[p][no]['votes'] and p0==norm(cs[p][no]['party_name']) and {'M':'男','F':'女'}.get(r['性別'])==cs[p][no]['gender']:
     variants[(p,no)]=[r['姓名'].strip(),cs[p][no]['candidate_name_official'],r['地區_得票數'],r['推薦政黨'],r['性別']]
    else:dup.add(k)
   if v.isdigit():nv[k][no]=int(v)
 dp={};dv=C.defaultdict(dict);dn={}
 for l in ('D','L'):
  for f in glob.glob(f'{y}-*-profiles-{l}.json'):
   for rows in json.load(open(f)).values():
    for x in rows:
     k=(x['prv_code'],x['dept_code'],x['li_code']);dp[k]=[x[a] for a in ('votable_population','vote_ticket','valid_ticket','invalid_ticket')];dn[k]=x
  for f in glob.glob(f'{y}-*-tickets-{l}.json'):
   for rows in json.load(open(f)).values():
    for x in rows:
     k=(x['prv_code'],x['dept_code'],x['li_code']);dv[k][str(x['cand_no'])]=x['ticket_num']
 groups=C.defaultdict(list)
 for k in names:
  if k[0] in ('01','02') and k[1]!='000' and k[2]!='0000':groups[k[:2]+('0000',)].append(k)
 for k,us in groups.items():
  p=k[0];co=norm(names[(p,'000','0000')]);town=norm(names[k]);reason=[];a=stats.get(k);v=votes.get(k);direct=bool(dp)
  ft=[x for x in H['townProfiles'] if x['office']=='mayor' and x['county']==co and norm(x['town'])==town];fv={str(x['number']):x['votes'] for x in H['rows'] if x['type']=='mayor' and x['county']==co and x['level']=='town' and norm(x['town'])==town}
  if len(ft)!=1 or [ft[0].get(z) for z in fields]!=a or fv!=v:reason.append(['formal',a,ft,v,fv])
  if direct and (dp.get(k)!=a or dv.get(k)!=v):reason.append(['directParent',dp.get(k),dv.get(k)])
  out=[];seen=set()
  for u in us:
   n=names[u];nk=(p,town,norm(n));s=stats.get(u);w=votes.get(u)
   if nk in seen or (nk in dup and not (y==1994 and p=='02')) or not s or not w or set(w)!=set(cs[p]) or sum(w.values())!=s[2] or s[1]!=s[2]+s[3] or s[1]>s[0]:reason.append(['rawRow',u,n,s,w]);continue
   seen.add(nk)
   if not (y==1994 and p=='02') and (np.get(nk)!=s or nv.get(nk)!=w):reason.append(['nccuRow',u,n,s,np.get(nk),w,nv.get(nk)])
   if direct and (dp.get(u)!=s or dv.get(u)!=w or norm(dn[u]['area_name'])!=norm(n)):reason.append(['directRow',u,n,dp.get(u),dv.get(u)])
   out.append({'key':u,'nameOfficial':n,'stats':s,'votes':w})
  if len(out)!=len(us) or [sum(x['stats'][i] for x in out) for i in range(4)]!=a or {no:sum(x['votes'].get(no,0) for x in out) for no in cs[p]}!=v:reason.append(['rollup'])
  if reason:bad.append({'town':town,'city':co,'n':len(us),'issues':reason[:4]})
  else:good.append({'city':co,'town':town,'key':k,'direct':direct,'nameVariants':{no:z for (p0,no),z in variants.items()if p0==p},'townCode': None if k not in dn else dn[k]['ris_prv_code']+dn[k]['ris_city_code']+dn[k]['ris_dept_code'],'units':out})
 print(y,'good towns',len(good),'groups',sum(len(g['units']) for g in good),'votes',sum(len(u['votes']) for g in good for u in g['units']),'bad towns',len(bad),'reason',C.Counter(x['issues'][0][0] for x in bad),'sample',str(bad[:2])[:800])
 json.dump({'good':good,'bad':bad},open(f'{y}-early-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
