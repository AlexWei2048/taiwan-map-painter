import hashlib,json,csv,collections as C,glob,re
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
root=Path('/tmp/islnext/main/assets');fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
key=lambda x:tuple(x[f] for f in ['prv_code','city_code','area_code','dept_code','li_code'])
ps=lambda x:[x[a] for a in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
def rows(k):return ([v.strip().lstrip("'") for v in x] for x in csv.reader(open('1994-'+k+'.csv',encoding='utf-8-sig')))
def direct(k,l):return [x for f in glob.glob(f'1994-*-{k}-{l}.json') for rr in json.load(open(f)).values() for x in rr]
def iv(s):return int(s.strip().replace(',','')) if re.fullmatch(r'[0-9,]+',s.strip()) else None
names={tuple(x[:5]):x[5] for x in rows('elbase')};p={tuple(x[:5]):[int(x[i]) for i in (9,8,6,7)] for x in rows('elprof') if x[5]=='0'}
v=C.defaultdict(dict)
for x in rows('elctks'):
 if x[5]=='0':
  k=tuple(x[:5]);assert x[6] not in v[k];v[k][x[6]]=int(x[7])
dt={key(x):x for x in direct('profiles','D')};dv=C.defaultdict(dict)
for x in direct('tickets','D'):
 k=key(x);n=str(x['cand_no']);assert n not in dv[k];dv[k][n]=x['ticket_num']
form=json.load(open(root/'history-governor-1994.json'));cs={x['ballot_number']:x for x in form['candidacies']};tp={(norm(x['county']),norm(x['town'])):[x.get(f) for f in fields] for x in form['townProfiles']};ft={(norm(x['county']),norm(x['town'])):x['town'] for x in form['townProfiles']};assert len(tp)==len(form['townProfiles']);tv=C.defaultdict(dict)
for x in form['rows']:
 if x['level']=='town':tv[(norm(x['county']),norm(x['town']))][str(x['number'])]=x['votes']
np=C.defaultdict(dict);nv=C.defaultdict(lambda:C.defaultdict(dict));issues=C.defaultdict(list);derived=set();cn=[names[k] for k in names if k[0]!='00' and k[1]!='000' and k[2:]==('00','000','0000')]
def parse(t):
 h=[c for c in cn if t.startswith(c)];return (h[0],t[len(h[0]):]) if len(h)==1 else (None,None)
for r in csv.DictReader(open('1994-nccu-stats.csv',encoding='utf-8-sig')):
 t=r['鄉鎮'].strip();n=r['里'].strip();c,tn=parse(t)
 if not c or not n.startswith(t):continue
 k=(norm(c),norm(tn));name=n[len(t):]
 if name in np[k]:issues[k].append(['duplicate_stats',name])
 a=[iv(r[x]) for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
 if a[3] is None and r['里_無效票數'].strip()=='--' and a[1] is not None and a[1]==a[2]:a[3]=0;derived.add((k,name))
 np[k][name]=a
for r in csv.DictReader(open('1994-nccu-votes.csv',encoding='utf-8-sig')):
 t=r['鄉鎮區'].strip();n=r['里'].strip();c,tn=parse(t)
 if not c or not n.startswith(t):continue
 k=(norm(c),norm(tn));name=n[len(t):];no=str(int(r['號次']));val=iv(r['里_得票數'])
 if no not in cs or norm(r['姓名'])!=cs[no]['candidate_name']:issues[k].append(['candidate_identity',no,r['姓名']])
 if no in nv[k][name]:issues[k].append(['duplicate_vote',name,no])
 nv[k][name][no]=val
good=[];bad={};counts=C.Counter();derivedVote=set()
for k,ra in p.items():
 if k[3]=='000' or k[4]!='0000':continue
 cO=names[k[:2]+('00','000','0000')];tO=names[k];c,t=norm(cO),norm(tO);K=(c,t);reason=list(issues[K]);r=dt.get(k);s=np.get(K);w=nv.get(K)
 if not r or ps(r)!=ra or dv[k]!=v[k]:reason.append(['direct_parent_mismatch'])
 if ra!=tp.get(K) or v[k]!=tv.get(K):reason.append(['formal_parent_mismatch',ra,tp.get(K)])
 if not s or not w or set(s)!=set(w):reason.append(['scope_diff',len(s or {}),len(w or {})])
 if not reason:
  for n,a in s.items():
   z=w[n]
   absent=set(cs)-set(z)
   if absent and all(v[k].get(no)==0 for no in absent) and all(x is not None for x in z.values()) and a[2] is not None and sum(z.values())==a[2]:
    for no in absent:z[no]=0;derivedVote.add((K,n,no))
   if any(x is None for x in a) or set(z)!=set(cs) or any(x is None for x in z.values()) or sum(z.values())!=a[2] or a[2]+a[3]!=a[1] or a[1]>a[0]:reason.append(['original_village_incomplete_or_conflict',n,a,z]);break
 if not reason:
  if [sum(x[i] for x in s.values()) for i in range(4)]!=ra or {n:sum(x[n] for x in w.values()) for n in cs}!=v[k]:reason.append(['town_rollup_mismatch'])
 if reason:bad[':'.join(k)]={'county':c,'town':t,'n':len(s or {}),'reason':reason[:3]};continue
 count=len(s);counts.update({'units':count,'votes':count*5,'stats':count*4,'derivedZero':sum((K,n) in derived for n in s),'derivedVoteZero':sum((K,n,no) in derivedVote for n in s for no in cs)})
 good.append(dict(key=k,county=c,countyOfficial=cO,town=t,townOfficial=tO,formalTown=ft[K],code=r['ris_prv_code']+r['ris_city_code'],townCode=r['ris_prv_code']+r['ris_city_code']+r['ris_dept_code'],contest=cs['1']['contest_id'],units=[{'key':[*k[:4],hashlib.sha256(n.encode()).hexdigest()[:14]],'nameOfficial':n,'stats':a,'votes':w[n],'derivedInvalidZero':(K,n) in derived,'derivedVoteZeros':[no for no in cs if (K,n,no) in derivedVote]} for n,a in s.items()]))
print('accepted towns',len(good),counts,'held',len(bad),C.Counter(x['reason'][0][0] for x in bad.values()),'sample',list(bad.items())[:4],flush=True)
json.dump({'good':good,'bad':bad,'counts':counts},open('1994-official-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
