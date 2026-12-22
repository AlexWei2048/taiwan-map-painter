import csv,json,collections as C,glob,re,hashlib
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];H=json.load(open('/tmp/islnext/main/assets/history-local-1998.json'));cont={(norm(x['county_name']),norm(x['district_name'])):x for x in H['contests'] if x['election_id']=='1998-township'};cs=C.defaultdict(dict)
for a in H['candidacies']:
 if a['contest_id'].startswith('1998-township:'):cs[a['contest_id']][str(a['ballot_number'])]=a
def raw(f):return ([v.strip().lstrip("'") for v in x] for x in csv.reader(open('1998-'+f+'.csv',encoding='utf-8-sig')))
key=lambda x:(x['prv_code'],x['city_code'],'00',x['dept_code'],x['li_code'])
ck=lambda x:(x[0],x[1],'00',x[3],x[4])
names={ck(x):x[5]for x in raw('elbase')};p={ck(x):[int(x[i])for i in (9,8,6,7)]for x in raw('elprof') if x[5]=='0'};v=C.defaultdict(dict)
for x in raw('elctks'):
 if x[5]=='0':assert x[6] not in v[ck(x)];v[ck(x)][x[6]]=int(x[7])
dt={};dv=C.defaultdict(dict)
for f in glob.glob('*-profiles-D.json'):
 for a in json.load(open(f)).values():
  for x in a:dt[key(x)]=x
for f in glob.glob('*-tickets-D.json'):
 for a in json.load(open(f)).values():
  for x in a:dv[key(x)][str(x['cand_no'])]=x['ticket_num']
counties=[n for k,n in names.items() if k[0]!='00' and k[2:]==('00','000','0000')];np=C.defaultdict(dict);nv=C.defaultdict(lambda:C.defaultdict(dict));issues=C.defaultdict(list);derived=set();variants=C.defaultdict(dict)
def parse(t,n):
 h=[c for c in counties if t.startswith(c)]
 if len(h)!=1 or not n.startswith(t):return None
 c=h[0];return (norm(c),norm(t[len(c):])),n[len(t):]
def iv(x):return int(x.strip().replace(',','')) if re.fullmatch(r'[0-9,]+',x.strip()) else None
for r in csv.DictReader(open('1998-nccu-stats.csv',encoding='utf-8-sig')):
 a=parse(r['鄉鎮選區'].strip(),r['里'].strip())
 if not a:continue
 k,n=a;z=[iv(r[x])for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
 if z[3] is None and r['里_無效票數'].strip()=='--' and z[1] is not None and z[1]==z[2]:z[3]=0;derived.add((k,n))
 if n in np[k]:issues[k].append(['duplicate_stat',n])
 np[k][n]=z
for r in csv.DictReader(open('1998-nccu-votes.csv',encoding='utf-8-sig')):
 a=parse(r['地區'].strip(),r['里'].strip())
 if not a:continue
 k,n=a;no=str(int(r['號次']));con=cont.get(k);c=cs.get(con['contest_id'],{}).get(no) if con else None
 if c and norm(c['candidate_name_official'])!=norm(r['姓名']):
  # Exact same election/town and ballot number, all parent cells and party/gender must match.
  party=norm(r['推薦政黨']).replace('无党籍及未经政党推荐','无党籍')
  if iv(r['地區_得票數'])==c['votes'] and party==norm(c['party_name']) and {'M':'男','F':'女'}.get(r['性別'])==c['gender']:
   variants[k][no]=[r['姓名'].strip(),c['candidate_name_official'],c['votes'],r['推薦政黨'],r['性別']]
  else:issues[k].append(['candidate_name_conflict',no,r['姓名'],c['candidate_name_official']])
 if no in nv[k][n]:issues[k].append(['duplicate_vote',n,no])
 nv[k][n][no]=iv(r['里_得票數'])
good=[];bad=[];counts=C.Counter()
for k,a in p.items():
 if k[3]=='000' or k[4]!='0000':continue
 cO=names[k[:2]+('00','000','0000')];tO=names[k];c,t=norm(cO),norm(tO);K=(c,t);con=cont.get(K);reason=list(issues[K]);r=dt.get(k);z=np.get(K,{});w=nv.get(K,{});v0=v[k];out=[]
 if c=='连江县':reason.append(['original_named_groups_do_not_establish_full_legal_village_scope'])
 if not con:reason.append(['formal_missing'])
 elif not r or [r[f]for f in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]!=a or dv.get(k)!=v0:reason.append(['direct_parent_mismatch'])
 elif [con.get(f)for f in fields]!=a or {n:x['votes']for n,x in cs[con['contest_id']].items()}!=v0:reason.append(['formal_parent_mismatch'])
 if not z or set(z)!=set(w):reason.append(['missing_scope',len(z),len(w)])
 if not reason:
  for n,b in z.items():
   vv=w[n];missing=set(v0)-set(vv)
   if missing and all(v0[no]==0 for no in missing) and all(x is not None for x in vv.values()) and b[2] is not None and sum(vv.values())==b[2]:
    for no in missing:vv[no]=0
   if any(x is None for x in b) or set(vv)!=set(v0) or any(x is None for x in vv.values()) or sum(vv.values())!=b[2] or b[1]!=b[2]+b[3] or b[1]>b[0]:reason.append(['village_row_conflict',n,b,vv]);break
   out.append(dict(nameOfficial=n,stats=b,votes=vv,derivedInvalidZero=(K,n)in derived,derivedVoteZeros=sorted(missing),key=[*k[:4],hashlib.sha256(n.encode()).hexdigest()[:14]]))
 if not reason and ([sum(x['stats'][i]for x in out)for i in range(4)]!=a or {no:sum(x['votes'][no]for x in out)for no in v0}!=v0):reason.append(['rollup_diff'])
 if reason:bad.append(dict(county=c,town=t,code=k,rows=len(z),reason=reason[:4]));continue
 counts.update(groups=len(out),votes=sum(len(x['votes'])for x in out),statistics=4*len(out),derivedInvalidZero=sum(x['derivedInvalidZero']for x in out),derivedVoteZero=sum(len(x['derivedVoteZeros'])for x in out))
 good.append(dict(key=k,county=c,countyOfficial=cO,town=t,townOfficial=tO,code=r['ris_prv_code']+r['ris_city_code'],townCode=r['ris_prv_code']+r['ris_city_code']+r['ris_dept_code'],contest=con['contest_id'],date=con['election_date'],candidateNameVariants=variants[K],units=out))
print('accepted towns',len(good),counts,'held',len(bad),C.Counter(a['reason'][0][0]for a in bad),'sample',str(bad[:4])[:1700])
json.dump(dict(good=good,bad=bad,counts=counts),open('1998-official-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
