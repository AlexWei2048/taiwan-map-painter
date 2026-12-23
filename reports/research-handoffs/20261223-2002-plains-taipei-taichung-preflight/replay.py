import csv,json,collections as C,glob,re
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(str(x)).replace('臺','台').strip()
H=json.load(open('history-local-2002.json'));T=json.load(open('history-council-town-2002.json'))
cs=C.defaultdict(dict);district={}
for x in H['contests']:
 if x['election_id']=='2002-council' and x['election_date']=='2002-01-26':district[norm(x['county_name']),x['district_number']]=x
for x in H['candidacies']:cs[x['contest_id']][str(int(x['ballot_number']))]=x
tv=C.defaultdict(dict)
for x in T['contests']:
 for r in x['rows']:tv[x['contest_id'],norm(r['town'])][str(int(r['ballot_number']))]=r['votes']
rvname=C.defaultdict(dict);rvotes=C.defaultdict(dict);dl=C.defaultdict(dict);rawstats={};rawvotes=C.defaultdict(dict);towns={};counties={};directstats={};directvotes=C.defaultdict(dict);districtstats={};districtvotes=C.defaultdict(dict)
bt={'平原':'plains'}
field=['registered_voters','ballots_cast','valid_votes','invalid_votes']
def raw(b,f):return ([a.strip()for a in x]for x in csv.reader(open(b+'-'+f+'.csv',encoding='utf-8-sig')))
key=lambda x:tuple(x[k]for k in ['prv_code','city_code','area_code','dept_code','li_code'])
for b,ballot in bt.items():
 for x in raw(b,'elbase'):
  if x[2:5]==['00','000','0000']:counties[b,tuple(x[:2])]=norm(x[5])
  elif x[3]!='000' and x[4]=='0000':towns[b,(counties.get((b,tuple(x[:2]))),int(x[2]),norm(x[5]))]=(tuple(x[:5]),x[5])
  elif b=='區域' and x[4]!='0000':rvname[tuple(x[:4])][norm(x[5])]=tuple(x[:5])
 for x in raw(b,'elprof'):
  if x[3]=='000'and x[2]!='00':districtstats[b,tuple(x[:3])]=[int(x[i])for i in (9,8,6,7)]
  if x[3]!='000':rawstats[b,tuple(x[:5])]=[int(x[i])for i in (9,8,6,7)]
 for x in raw(b,'elctks'):
  if x[3]=='000'and x[2]!='00':districtvotes[b,tuple(x[:3])][str(int(x[6]))]=int(x[7])
  if x[3]!='000'and x[4]=='0000' and int(x[5])==0:rawvotes[b,tuple(x[:5])][str(int(x[6]))]=int(x[7])
  if b=='區域'and x[4]!='0000'and int(x[5])==0:rvotes[tuple(x[:5])][str(int(x[6]))]=int(x[7])
 for f in glob.glob(b+'-*-profiles-D.json'):
  for rr in json.load(open(f)).values():
   for x in rr:directstats[b,key(x)]=x
 for f in glob.glob(b+'-*-tickets-D.json'):
  for rr in json.load(open(f)).values():
   for x in rr:directvotes[b,key(x)][str(int(x['cand_no']))]=x['ticket_num']
for f in glob.glob('區域-*-tickets-L.json'):
 for rr in json.load(open(f)).values():
  for x in rr:dl[key(x)][str(int(x['cand_no']))]=x['ticket_num']
CN={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10}
def no(d):
 z=re.search(r'第(.+?)选区',norm(d))
 if not z:return 1
 n=z.group(1)
 if n.isdigit():return int(n)
 if len(n)==1:return CN.get(n)
 q=n.split('十')
 if len(q)==2:return (CN.get(q[0],1) if q[0] else 1)*10+(CN.get(q[1],0) if q[1] else 0)
def find(co,d,t,n):
 co=norm(co).replace('台湾省','').replace('福建省','');num=no(d);q=district.get((co,num))
 if not q:
  matches=[c for c,number in district if number==num and norm(d).startswith(c)and co.startswith(c)]
  if len(set(matches))==1:co=matches[0];q=district.get((co,num))
 if not q or not t.startswith(d) or not n.startswith(t):return None
 return (q['contest_id'],norm(t[len(d):])),n[len(t):],q
np=C.defaultdict(dict);nv=C.defaultdict(lambda:C.defaultdict(dict));issues=C.defaultdict(list);derived=set();variant=set();unmatched=C.Counter()
for r in csv.DictReader(open('nccu-stats.csv',encoding='utf-8-sig')):
 co,d,t,n=[r[x].strip()for x in ['地區別','縣市選區','鄉鎮','里']];a=find(co,d,t,n)
 if not a:unmatched['stats']+=1;continue
 k,n,q=a;z=[r[x].strip()for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
 if z[-1]=='--' and all(x.isdigit()for x in z[:3])and z[1]==z[2]:z[-1]='0';derived.add((k,n))
 new=[int(x)if x.isdigit()else None for x in z]
 if n in np[k] and np[k][n]!=new:issues[k].append(['duplicate-stat',n])
 np[k][n]=new
for r in csv.DictReader(open('nccu-votes.csv',encoding='utf-8-sig')):
 co,d,t,n=[r[x].strip()for x in ['地區別','選區','鄉鎮區','里']];a=find(co,d,t,n)
 if not a:unmatched['votes']+=1;continue
 k,n,q=a;number=str(int(r['號次']));c=cs[k[0]].get(number)
 if not c or norm(c.get('candidate_name_official',c['candidate_name']))!=norm(r['姓名']):
  pp='无党籍'if r['推薦政黨']=='無黨籍及未經政黨推薦'else norm(r['推薦政黨'])
  if c and r['選區_得票數'].isdigit()and int(r['選區_得票數'])==c['votes']and pp==norm(c['party_name'])and r['性別']==('M'if c['gender']=='男'else 'F')and (r['當選否']=='Y')==c['elected_official']:variant.add((c['candidacy_id'],r['姓名'],c.get('candidate_name_official',c['candidate_name'])))
  else:issues[k].append(['candidate-name',number,r['姓名'],None if not c else c['candidate_name']])
 v=r['里_得票數'].strip();new=int(v)if v.isdigit()else None
 if number in nv[k][n] and nv[k][n][number]!=new:issues[k].append(['duplicate-vote',n,number])
 nv[k][n][number]=new
good=[];bad=[];counts=C.Counter()
for (b,(county,num,town)),(code,official) in towns.items():
 q=district.get((county,num));ballot=bt[b]
 if not q or q['electorate']!=ballot or county not in ('台北县','台中县'):continue
 id=q['contest_id'];k=(id,town);roster=cs[id];a=rawstats.get((b,code));v=rawvotes.get((b,code));d=directstats.get((b,code));dv=directvotes.get((b,code),{});z=np[k];w=nv[k];tv0=tv.get(k,{})
 if not a or not v:continue
 reason=issues[k][:]
 # Parent must agree with direct official, exact historical town roster and existing town candidate totals.
 if not d or [d[x]for x in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]!=a or any(v.get(n)!=x for n,x in dv.items())or any(v[n]!=0 for n in set(v)-set(dv)):reason.append(['direct_parent'])
 if not tv0 or any(v.get(n)!=x for n,x in tv0.items())or any(v[n]!=0 for n in set(v)-set(tv0)):reason.append(['formal_town_parent'])
 p=districtstats.get((b,code[:3]));vv=districtvotes.get((b,code[:3]),{})
 expectedVariant={'台北县':([13722,5706,5584,122],[13722,5707,5585,122],'001'),'台中县':([2666,1423,1388,35],[2666,1422,1387,35],'004')}[county]
 ap=next(iter(json.load(open(expectedVariant[2]+'-A-profiles.json')).values()))[0];av=next(iter(json.load(open(expectedVariant[2]+'-A-tickets.json')).values()))
 aps=[ap[z] for z in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
 avs={str(int(z['cand_no'])):z['ticket_num'] for z in av}
 allD=[dd for (bb,kk),dd in directstats.items() if bb==b and kk[:3]==code[:3]]
 dsum=[sum(x[z] for x in allD) for z in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
 allDV=[dd for (bb,kk),dd in directvotes.items() if bb==b and kk[:3]==code[:3]]
 dvsum={n:sum(dd.get(n,0) for dd in allDV) for n in roster}
 if p!=expectedVariant[0] or aps!=p or [q[x] for x in field]!=expectedVariant[1] or dsum!=expectedVariant[1] or dvsum!=vv or avs!=vv or any(vv.get(n)!=c['votes']for n,c in roster.items()) or sum(vv.values())!=expectedVariant[1][2]:reason.append(['formal_district_parent'])
 if not z or set(z)!=set(w):reason.append(['missing_scope',len(z),len(w),list(set(z)-set(w))[:2],list(set(w)-set(z))[:2]])
 out=[]
 if not reason:
  for n,b0 in z.items():
   vv=w[n];missing=set(roster)-set(vv)
   if missing and all(v.get(no)==0 for no in missing)and all(x is not None for x in vv.values())and sum(vv.values())==b0[2]:
    for no in missing:vv[no]=0
   if len(b0)!=4 or set(vv)!=set(roster)or any(x is None for x in vv.values()):reason.append(['row_vote_missing',n,b0,vv]);break
   r,cast,valid,invalid=b0;total=sum(vv.values())
   if (valid is not None and total!=valid) or (cast is not None and total>cast) or (cast is not None and invalid is not None and cast!=total+invalid) or (r is not None and (total>r or cast is not None and cast>r)) or (invalid is not None and r is not None and total+invalid>r):reason.append(['row_conflict',n,b0,vv]);break
   rr=rvname.get(code[:4],{}).get(norm(n)) if ballot=='regional' else None
   if ballot=='regional' and (not rr or rvotes.get(rr)!=vv or (rr in dl and dl[rr]!=vv)):reason.append(['official_village_vote',n]);break
   out.append(dict(nameOfficial=n,stats=b0,votes=vv,derivedInvalidZero=(k,n)in derived,derivedVoteZeros=sorted(missing),originalReportingKey=rr,directL=(rr in dl if rr else False)))
 if not reason:
  vv={n:sum(x['votes'][n]for x in out)for n in roster}
  for i in range(4):
   known=[x['stats'][i] for x in out if x['stats'][i] is not None]
   if sum(known)>a[i] or len(known)==len(out) and sum(known)!=a[i]:reason.append(['rollup_stats_diff',i,sum(known),a[i]])
  if any(v.get(n,0)!=x for n,x in vv.items()) or sum(vv.values())!=a[2]:reason.append(['rollup_votes_diff'])
 if reason:bad.append(dict(county=county,ballot=ballot,town=town,district=q['district_name'],code=code,n=len(z),reason=reason[:3]));continue
 counts[ballot]+=len(out);good.append(dict(county=county,countyCode=d['ris_prv_code']+d['ris_city_code'],town=town,townOfficial=official,townCode=d['ris_prv_code']+d['ris_city_code']+d['ris_dept_code'],code=code,contestId=id,districtCode=num,ballot=ballot,units=out))
print('accepted',len(good),counts,'held',len(bad),C.Counter((x['ballot'],x['reason'][0][0])for x in bad),'unmatched',unmatched,flush=True)
json.dump({'good':good,'bad':bad,'nameVariants':sorted(variant),'unmatched':unmatched},open('preflight.json','w'),ensure_ascii=False,separators=(',',':'))

