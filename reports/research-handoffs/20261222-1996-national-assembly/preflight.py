import csv,json,glob,collections as C,re,hashlib
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
H=json.load(open('formal.json'));fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
cs=C.defaultdict(dict);district={}
for x in H['contests']:
 if x['electorate']=='regional':district[norm(x['district_name'])]=x
for x in H['candidacies']:cs[x['contest_id']][x['ballot_number']]=x
def raw(t):return ([a.strip() for a in x] for x in csv.reader(open('1996-'+t+'.csv',encoding='utf-8-sig')))
stats={tuple(x[:5]):[int(x[i])for i in (9,8,6,7)]for x in raw('elprof') if x[5]=='0'}
votes=C.defaultdict(dict)
for x in raw('elctks'):
 if x[5]=='0':votes[tuple(x[:5])][x[6]]=int(x[7])
dp={};dv=C.defaultdict(dict)
key=lambda x:tuple(x[k]for k in ['prv_code','city_code','area_code','dept_code','li_code'])
for f in glob.glob('*-profiles-D.json'):
 for rr in json.load(open(f)).values():
  for x in rr:dp[key(x)]=x
for f in glob.glob('*-tickets-D.json'):
 for rr in json.load(open(f)).values():
  for x in rr:dv[key(x)][str(x['cand_no'])]=x['ticket_num']
np=C.defaultdict(dict);nv=C.defaultdict(lambda:C.defaultdict(dict));issues=C.defaultdict(list);heldSource=C.Counter();derived=set()
def find(d,t,n):
 if not t.startswith(d) or not n.startswith(t):return None
 q=district.get(norm(d))
 if q is None:
  alt=norm(d)+'选区'
  q=district.get(alt)
 if q is None:
  heldSource[d]+=1;return None
 tn=norm(t[len(d):]);aliases={('national-assembly:1996:regional:03|001|01','树林市'):'树林镇',('national-assembly:1996:regional:03|001|03','芦洲市'):'芦洲乡',('national-assembly:1996:regional:03|001|07','汐止市'):'汐止镇',('national-assembly:1996:regional:03|006|04','太平市'):'太平乡'}
 return (q['contest_id'],aliases.get((q['contest_id'],tn),tn)),n[len(t):]
for r in csv.DictReader(open('1996-nccu-stats.csv',encoding='utf-8-sig')):
 d=r['縣市選區'].strip();t=r['鄉鎮'].strip();n=r['里'].strip()
 if r['選舉別']!='區域':continue
 a=find(d,t,n)
 if not a:continue
 k,n=a;z=[r[x].strip()for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
 if z[-1]=='--' and all(x.isdigit()for x in z[:3]) and z[1]==z[2]:z[-1]='0';derived.add((k,n))
 if n in np[k]:issues[k].append(['duplicate-stat',n])
 np[k][n]=[int(x) if x.isdigit() else None for x in z]
for r in csv.DictReader(open('1996-nccu-votes.csv',encoding='utf-8-sig')):
 if r['地區別']!='區域':continue
 d=r['選區'].strip();t=r['鄉鎮區'].strip();n=r['里'].strip()
 a=find(d,t,n)
 if not a:continue
 k,n=a;no=str(int(r['號次']));c=cs[k[0]].get(no)
 if not c or norm(c['candidate_name_official'])!=norm(r['姓名']):issues[k].append(['candidate-name',no,r['姓名'],None if not c else c['candidate_name_official']])
 if no in nv[k][n]:issues[k].append(['duplicate-vote',n,no])
 v=r['里_得票數'];nv[k][n][no]=int(v) if v.isdigit() else None
good=[];bad=[];ds=C.Counter()
for t in H['townProfiles']:
 if t['electorate']!='regional':continue
 code=tuple(t['source_code'].split('|'));id=t['contest_id'];k=(id,norm(t['town']));z=np.get(k,{});w=nv.get(k,{})
 a=[t[x]for x in fields];v={str(r['number']):r['votes']for r in H['rows'] if r['level']=='town' and r['contest_id']==id and r['town']==t['town']}
 reason=list(issues[k]);d=dp.get(code);dv0=dv.get(code,{})
 # compare sparse zero only where formal evidence already independently proves omitted source zero
 if not d or [d[x]for x in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]!=a or any(v.get(n)!=x for n,x in dv0.items()) or set(v)-set(dv0) and any(v[n]!=0 for n in set(v)-set(dv0)):reason.append(['direct_parent_missing_or_diff'])
 if stats.get(code)!=a or any(v.get(n)!=x for n,x in votes.get(code,{}).items()):reason.append(['raw_parent_diff'])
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
 if reason:bad.append(dict(town=t['town'],county=t['county'],district=t['district'],code=code,rows=len(z),reason=reason[:3]));continue
 ds['groups']+=len(out);ds['votes']+=sum(len(u['votes'])for u in out);ds['statistics']+=len(out)*4
 good.append(dict(town=t['town'],townOfficial=t['source_town_name'],county=t['county'],code=code,contestId=id,townCode=d['ris_prv_code']+d['ris_city_code']+d['ris_dept_code'],units=out))
print('accepted',len(good),ds,'held',len(bad),C.Counter(x['reason'][0][0]for x in bad),'unmatched source',len(heldSource),'sample',str(bad[:4])[:2000])
json.dump({'good':good,'bad':bad,'unmatchedSources':heldSource,'counts':ds},open('preflight.json','w'),ensure_ascii=False,separators=(',',':'))
