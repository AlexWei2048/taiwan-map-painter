import csv,json,collections as C,hashlib,glob
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
H=json.load(open('/tmp/islnext/main/assets/history-provincial-council-1994.json')); fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
cs=C.defaultdict(dict);district={};towns={}
for x in H['contests']:
 if x['electorate']=='regional':district[norm(x['district_name'])]=x
for x in H['candidacies']:cs[x['contest_id']][x['ballot_number']]=x
def raw(t):return ([a.strip() for a in x] for x in csv.reader(open('區域-'+t+'.csv',encoding='utf-8-sig')))
stats={tuple(x[:5]):[int(x[i])for i in (9,8,6,7)]for x in raw('elprof') if x[5]=='0'}
votes=C.defaultdict(dict)
for x in raw('elctks'):
 if x[5]=='0':votes[tuple(x[:5])][x[6]]=int(x[7])
for x in raw('elbase'):
 if x[2]=='00' and x[3]!='000' and x[4]=='0000':towns[tuple(x[:2]),norm(x[5])]=(tuple(x[:5]),x[5])
G=json.load(open('/tmp/isl1994gov/1994-official-preflight.json'))
gov={(norm(x['county']),norm(x['town'])):x for x in G['good']}
dp={};dv=C.defaultdict(dict)
key=lambda x:tuple(x[k]for k in ['prv_code','city_code','area_code','dept_code','li_code'])
for f in glob.glob('*-profiles-D.json'):
 for rr in json.load(open(f)).values():
  for x in rr:dp[key(x)]=x
for f in glob.glob('*-tickets-D.json'):
 for rr in json.load(open(f)).values():
  for x in rr:dv[key(x)][str(x['cand_no'])]=x['ticket_num']
variants=set()
np=C.defaultdict(dict);nv=C.defaultdict(lambda:C.defaultdict(dict));issues=C.defaultdict(list);heldSource=C.Counter();derived=set()
def find(d,t,n):
 if not t.startswith(d) or not n.startswith(t):return None
 q=district.get(norm(d))
 if q is None:heldSource[d]+=1;return None
 return (q['contest_id'],norm(t[len(d):])),n[len(t):]
for r in csv.DictReader(open('nccu-stats.csv',encoding='utf-8-sig')):
 if r['選舉別']!='區域':continue
 a=find(r['縣市選區'].strip(),r['鄉鎮'].strip(),r['里'].strip())
 if not a:continue
 k,n=a;z=[r[x].strip()for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
 if z[-1]=='--' and all(x.isdigit()for x in z[:3]) and z[1]==z[2]:z[-1]='0';derived.add((k,n))
 if n in np[k]:issues[k].append(['duplicate-stat',n])
 np[k][n]=[int(x) if x.isdigit() else None for x in z]
for r in csv.DictReader(open('nccu-votes.csv',encoding='utf-8-sig')):
 if r['地區別']!='區域':continue
 a=find(r['選區'].strip(),r['鄉鎮區'].strip(),r['里'].strip())
 if not a:continue
 k,n=a;no=str(int(r['號次']));c=cs[k[0]].get(no)
 if not c or norm(c['candidate_name_official'])!=norm(r['姓名']):
  pp='无党籍' if r['推薦政黨']=='無黨籍及未經政黨推薦' else norm(r['推薦政黨'])
  if c and int(r['選區_得票數'])==c['votes'] and pp==norm(c['party_name']) and r['性別']==('M' if c['gender']=='男' else 'F') and (r['當選否']=='Y')==c['elected_official']:
   variants.add((c['candidacy_id'],r['姓名'],c['candidate_name_official']))
  else:issues[k].append(['candidate-name',no,r['姓名'],None if not c else c['candidate_name_official']])
 if no in nv[k][n]:issues[k].append(['duplicate-vote',n,no])
 v=r['里_得票數'];nv[k][n][no]=int(v) if v.isdigit() else None
good=[];bad=[];ds=C.Counter()
for t in H['townProfiles']:
 if t['electorate']!='regional':continue
 id=t['contest_id'];k=(id,norm(t['town']));z=np.get(k,{});w=nv.get(k,{})
 a=[t[x]for x in fields];v={str(r['number']):r['votes']for r in H['rows'] if r['level']=='town' and r['contest_id']==id and r['town']==t['town']}
 reason=list(issues[k]);q=towns.get((tuple(id.split(':')[-1].split('|')),k[1]));code,official=q if q else (None,t['town'])
 if not code or stats.get(code)!=a or any(v.get(n)!=x for n,x in votes.get(code,{}).items()) or any(v[n]!=0 for n in set(v)-set(votes.get(code,{}))):reason.append(['raw_parent_diff'])
 d=dp.get(code);vv0=dv.get(code,{})
 if not d or [d[x]for x in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]!=a or any(v.get(n)!=x for n,x in vv0.items()) or any(v[n]!=0 for n in set(v)-set(vv0)):reason.append(['direct_parent_diff'])
 if not z or set(z)!=set(w):reason.append(['missing_scope',len(z),len(w)])
 out=[]
 if not reason:
  for n,b in z.items():
   vv=w[n];missing=set(cs[id])-set(vv)
   if missing and all(v.get(no)==0 for no in missing) and all(x is not None for x in vv.values()) and sum(vv.values())==b[2]:
    for no in missing:vv[no]=0
   if len(b)!=4 or any(x is None for x in b) or set(vv)!=set(cs[id]) or any(x is None for x in vv.values()) or b[2]!=sum(vv.values()) or b[1]!=b[2]+b[3] or b[1]>b[0]:reason.append(['row_conflict',n,b,vv]);break
   out.append(dict(nameOfficial=n,stats=b,votes=vv,derivedInvalidZero=(k,n)in derived,derivedVoteZeros=sorted(missing),key=[*code[:4],hashlib.sha256(n.encode()).hexdigest()[:14]]))
 if not reason and ([sum(x['stats'][i]for x in out)for i in range(4)]!=a or {no:sum(x['votes'][no]for x in out)for no in cs[id]}!=v):reason.append(['rollup_diff'])
 g=gov.get((norm(t['county']),norm(t['town'])))
 if not g or not d or g['townCode']!=d['ris_prv_code']+d['ris_city_code']+d['ris_dept_code']:reason.append(['same-day-code-diff'])
 if reason:bad.append(dict(town=t['town'],county=t['county'],district=t['district'],code=code,rows=len(z),reason=reason[:3]));continue
 ds['groups']+=len(out);ds['votes']+=sum(len(u['votes'])for u in out);ds['statistics']+=len(out)*4
 good.append(dict(town=norm(t['town']),formalParentTown=t['town'],townOfficial=official,county=norm(t['county']),code=code,contestId=id,townCode=g['townCode'] if g else None,countyCode=g['code'] if g else None,units=out))
print('accepted',len(good),ds,'held',len(bad),C.Counter(x['reason'][0][0]for x in bad),'no official code',sum(not x['townCode'] for x in good),'sample',str(bad[:4])[:2000])
json.dump({'good':good,'bad':bad,'unmatchedSources':heldSource,'counts':ds,'nameVariants':sorted(variants)},open('preflight.json','w'),ensure_ascii=False,separators=(',',':'))
