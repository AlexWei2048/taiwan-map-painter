import json,csv,collections as C,hashlib
from pathlib import Path
d=Path('.')
read=lambda x:json.load(open(x))
h=read('history-local-2002.json');t=read('history-council-town-2002.json');dp=read('區域-01007-profiles-D.json');dt=read('區域-01007-tickets-D.json')
contests={x['district_number']:x for x in h['contests'] if x.get('election_id')=='2002-council' and x.get('county_name_official')=='彰化縣' and x['electorate']=='regional'}
cands={x['candidacy_id']:x for x in h['candidacies'] if x['contest_id'] in {q['contest_id'] for q in contests.values()}}
CN='一二三四五六七八九'
k=lambda x:tuple(x[y] for y in ['prv_code','city_code','area_code','dept_code','li_code'])
D={k(x):x for g in dp.values()for x in g}
DV=C.defaultdict(dict)
for g in dt.values():
 for x in g:
  assert x['cand_no'] not in DV[k(x)];DV[k(x)][x['cand_no']]=x
nums={f'彰化縣第{CN[n-1]}選區':n for n in contests}
rosters={n:{int(c['ballot_number']):c for c in cands.values() if c['contest_id']==q['contest_id']} for n,q in contests.items()}
towns={(int(x['area_code']),x['area_name']):x for x in D.values()}
parent={ (x['contest_id'],r['town_official'],int(r['ballot_number'])):r['votes'] for x in t['contests'] for r in x['rows'] if x.get('county')=='彰化县' and x['electorate']=='regional'}
nv=C.defaultdict(lambda:C.defaultdict(dict)); ns=C.defaultdict(dict); tv=C.defaultdict(lambda:C.defaultdict(dict)); issues=C.defaultdict(list)
for r in csv.DictReader(open('nccu-votes.csv',encoding='utf-8-sig')):
 if r['地區別']!='臺灣省彰化縣' or r['選區'] not in nums:continue
 n=nums[r['選區']];a=r['鄉鎮區']; tname=a[len(r['選區']):] if a.startswith(r['選區']) else None
 if (n,tname) not in towns or not r['里'].startswith(a):continue
 name=r['里'][len(a):]; no=int(r['號次']); z=rosters[n].get(no)
 if not z or z['candidate_name_official']!=r['姓名'] or z['votes']!=int(r['選區_得票數']):issues[n,tname].append(['nccu-candidate',name,no,r['姓名']]);continue
 if not r['里_得票數'].isdigit():issues[n,tname].append(['nccu-blank',name,no]);continue
 if no in nv[n,tname][name]:issues[n,tname].append(['nccu-duplicate',name,no])
 nv[n,tname][name][no]=int(r['里_得票數'])
for r in csv.DictReader(open('nccu-stats.csv',encoding='utf-8-sig')):
 if not r['地區別'].startswith('彰化縣') or r['縣市選區'] not in nums:continue
 n=nums[r['縣市選區']];a=r['鄉鎮']; tname=a[len(r['縣市選區']):] if a.startswith(r['縣市選區']) else None
 if (n,tname) not in towns or not r['里'].startswith(a):continue
 name=r['里'][len(a):]; z=[r[x].strip() for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
 if name in ns[n,tname]:issues[n,tname].append(['nccu-stat-duplicate',name])
 ns[n,tname][name]=[int(v) if v.isdigit() else None for v in z]
for r in csv.DictReader(open('縣市議員_2001-02_彰化縣.csv',encoding='utf-8-sig')):
 if r['選區'] not in nums or r['縣市']!='彰化縣' or r['選舉名稱']!='2002年縣市議員選舉':continue
 n=nums[r['選區']];tname=r['鄉鎮市區'];name=r['村里']; no=int(r['號次']);z=rosters[n].get(no)
 if (n,tname) not in towns:continue
 if not z or z['candidate_name_official']!=r['候選人'] or not r['得票數'].isdigit():issues[n,tname].append(['TV-candidate',name,no,r['候選人']]);continue
 if no in tv[n,tname][name]:issues[n,tname].append(['tv-duplicate',name,no])
 tv[n,tname][name][no]=int(r['得票數'])
rawstats={};rawvotes=C.defaultdict(dict)
for r in csv.reader(open('區域-elprof.csv',encoding='utf-8-sig')):
 if r[:2]==['01','007'] and r[4]=='0000':rawstats[tuple(r[:5])]=[int(r[i]) for i in [9,8,6,7]]
for r in csv.reader(open('區域-elctks.csv',encoding='utf-8-sig')):
 if r[:2]==['01','007'] and r[4]=='0000':rawvotes[tuple(r[:5])][int(r[6])]=int(r[7])
good=[];bad=[]
for (n,tname),d in towns.items():
 roster=rosters[n]; q=contests[n]; ds=DV[k(d)]; x=nv[n,tname]; y=tv[n,tname]; s=ns[n,tname];errs=issues[n,tname][:]
 if set(x)!=set(y) or set(x)!=set(s):errs.append(['name-set',len(x),len(y),len(s),sorted(set(x)-set(y)),sorted(set(y)-set(x))])
 dvals=[d[f] for f in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
 if rawstats.get(k(d))!=dvals or rawvotes.get(k(d))!={n:z['ticket_num'] for n,z in ds.items()}:errs.append(['fixed-cec-parent'])
 dist=tuple(list(k(d))[:3]+['000','0000'])
 if rawstats.get(dist)!=[q[f] for f in ['registered_voters','ballots_cast','valid_votes','invalid_votes']] or rawvotes.get(dist)!={n:z['votes'] for n,z in roster.items()}:errs.append(['fixed-district'])
 rows=[]
 for name,vs in x.items():
  if set(vs)!=set(roster) or vs!=y.get(name):errs.append(['vote-diff',name]);continue
  z=s.get(name)
  if z is None:continue
  v=sum(vs.values());e,b,va,i=z
  if va!=v or i is None or b is None or e is None or va+i!=b or b>e:errs.append(['stat-diff',name,z,v]);continue
  rows.append(dict(nameOfficial=name,stats=z,votes=vs))
 if len(rows)!=len(x) or [sum(r['stats'][i] for r in rows) for i in range(4)]!=dvals:errs.append(['stat-rollup'])
 for no,z in roster.items():
  count=sum(r['votes'][no] for r in rows)
  if no not in ds or ds[no]['ticket_num']!=count or parent.get((q['contest_id'],tname,no))!=count:errs.append(['candidate-parent',no,count,ds.get(no,{}).get('ticket_num'),parent.get((q['contest_id'],tname,no))])
 if errs:bad.append(dict(district=n,town=tname,rows=len(x),issues=errs[:8]));continue
 code=d['ris_prv_code']+d['ris_city_code']+d['ris_dept_code']
 good.append(dict(district=n,town=tname,townCode=code,contestId=q['contest_id'],rows=rows,officialParent=dvals,officialTownKey=list(k(d)),officialCandidateVotes={no:ds[no]['ticket_num'] for no in roster}))
for n,q in contests.items():
 ys=[y for y in good if y['district']==n]
 assert [sum(y['officialParent'][i] for y in ys) for i in range(4)]==[q[f] for f in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
 assert all(sum(y['officialCandidateVotes'][no] for y in ys)==z['votes'] for no,z in rosters[n].items())
print('good' ,len(good),sum(len(x['rows']) for x in good),'bad',len(bad)); print(*[(x['district'],x['town'],x['rows'],x['issues'][:3]) for x in bad],sep='\n')
json.dump(dict(good=good,bad=bad),open('changhua-replay.json','w'),ensure_ascii=False,separators=(',',':'))
