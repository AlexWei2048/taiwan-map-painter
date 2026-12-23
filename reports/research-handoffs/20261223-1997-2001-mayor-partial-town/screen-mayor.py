import csv,json,collections as C,re
from opencc import OpenCC
from pathlib import Path
norm=lambda x:OpenCC('t2s').convert(x).replace('臺','台').strip()
# Reuse converter to avoid repeated dictionary loading.
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
targets={'10005':'苗栗縣','10007':'彰化縣','10010':'嘉義縣','10015':'花蓮縣','10017':'基隆市','10019':'臺中市','09020':'金門縣','10006':'臺中縣'}
allout={}
for y,lev in [(1997,13),(2001,14)]:
 H=json.load(open(f'{y}-formal.json'));vs=C.defaultdict(dict);ss={};duplicates=set();bad=set();countylookup={v:k for k,v in targets.items()}
 for r in csv.DictReader(open(f'{lev}-votes.csv',encoding='utf-8-sig')):
  c=r['地區'];t=r['鄉鎮區'];n=r['里'];no=str(int(r['號次']));v=r['里_得票數']
  if c not in countylookup or (y==2001 and c=='臺中縣'):continue
  if not t.startswith(c) or not n.startswith(t) or not v.isdigit():bad.add((c,t));continue
  k=(c,t[len(c):],n[len(t):]); 
  if no in vs[k]:duplicates.add(k)
  vs[k][no]=[r['姓名'],int(v)]
 for r in csv.DictReader(open(f'{lev}-stats.csv',encoding='utf-8-sig')):
  c=r['地區別'];t=r['鄉鎮'];n=r['里'];raw=[r['里_'+k] for k in ['選舉人數','投票數','有效票數','無效票數']]
  if c not in countylookup or (y==2001 and c=='臺中縣'):continue
  if not t.startswith(c) or not n.startswith(t):bad.add((c,t));continue
  k=(c,t[len(c):],n[len(t):]);basis='printed'
  if raw[-1]=='--' and all(i.isdigit() for i in raw[:3]) and raw[1]==raw[2]:raw[-1]='0';basis='derived_from_printed_cast_minus_valid'
  if not all(i.isdigit() for i in raw):bad.add((c,t));continue
  if k in ss:duplicates.add(k)
  ss[k]=([int(i) for i in raw],basis)
 for co,c in targets.items():
  if y==2001 and co=='10006':continue
  con=next(a for a in H['contests'] if a['election_id']==f'{y}-mayor' and a['county_name']==norm(c))
  cand={str(int(r['ballot_number'])):r for r in H['candidacies'] if r['contest_id']==con['contest_id']}
  parent={r['town']:[r[f] for f in ['registered_voters','ballots_cast','valid_votes','invalid_votes']] for r in H['townProfiles'] if r['county']==norm(c) and r['office']=='mayor'}
  pv=C.defaultdict(dict)
  for r in H['rows']:
   if r['level']=='town' and r['county']==norm(c) and r['type']=='mayor': pv[r['town']][r['number']]=r['votes']
  ts=C.defaultdict(list)
  for k in vs.keys()|ss.keys():
   if k[0]==c:ts[k[1]].append(k)
  accepted=[];held={}
  for t,ks in ts.items():
   if (c,c+t) in bad:held[t]='bad scope/number';continue
   if any(k in duplicates or k not in ss or k not in vs or set(vs[k])!=set(cand) or any(norm(vs[k][n][0])!=cand[n]['candidate_name'] for n in vs[k]) for k in ks):held[t]='row/identity/duplicate';continue
   if any(sum(v[1] for v in vs[k].values())!=ss[k][0][2] or ss[k][0][2]+ss[k][0][3]!=ss[k][0][1] or ss[k][0][1]>ss[k][0][0] for k in ks):held[t]='row arithmetic';continue
   stat=[sum(ss[k][0][i] for k in ks) for i in range(4)];v={n:sum(vs[k][n][1] for k in ks) for n in cand}
   if stat!=parent.get(norm(t)) or v!=pv.get(norm(t)):held[t]=['parent',stat,parent.get(norm(t)),v,pv.get(norm(t))];continue
   accepted.extend(dict(townOfficial=t,nameOfficial=k[2],stats=ss[k][0],invalidVotesBasis=ss[k][1],votes={n:vs[k][n][1] for n in cand}) for k in sorted(ks))
  allout[f'{y}-{co}']=dict(county=c,accepted=accepted,held=held,sourceTowns=len(ts),totalUnits=sum(map(len,ts.values())),goodTowns=len(set(r['townOfficial'] for r in accepted)))
  print(y,co,c,'good',len(accepted),'/',sum(map(len,ts.values())),len(set(r['townOfficial'] for r in accepted)),'/',len(ts),'held',[(t,str(v)[:90]) for t,v in held.items()][:4],flush=True)
Path('screen.json').write_text(json.dumps(allout,ensure_ascii=False,separators=(',',':')))
print('TOTAL',sum(len(a['accepted']) for a in allout.values()),sum(a['goodTowns'] for a in allout.values()))
