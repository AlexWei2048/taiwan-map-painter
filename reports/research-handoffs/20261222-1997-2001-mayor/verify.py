import json,csv,collections as C,glob
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda v:cc.convert(v).replace('臺','台').strip()
out={}
for y in (1997,2001):
 H=json.load(open(f'/tmp/islnext/main/assets/history-local-{y}.json'))
 b={tuple(r[:5]):r[5] for r in csv.reader(open(str(y)+'-elbase.csv',encoding='utf-8-sig'))}
 P={tuple(r[:5]):[int(r[i]) for i in (9,8,6,7)] for r in csv.reader(open(str(y)+'-elprof.csv',encoding='utf-8-sig')) if r[5].strip()=='0'}
 V=C.defaultdict(dict)
 for r in csv.reader(open(str(y)+'-elctks.csv',encoding='utf-8-sig')):
  if r[5].strip()=='0':V[tuple(r[:5])][str(int(r[6]))]=int(r[7])
 ckeys={n:k for k,n in b.items() if k[0]!='00' and k[3]=='000' and k[4]=='0000'}
 d={}
 for file in glob.glob(f'縣市長_{y}-*'):
  rows=list(csv.DictReader(open(file,encoding='utf-8-sig')))
  if not rows or rows[0]['縣市'] not in ckeys:continue
  county=rows[0]['縣市'];co=ckeys[county];assert all(r['選舉名稱'].startswith(str(y)) and r['縣市']==county for r in rows)
  name=norm(county);can={str(int(r['ballot_number'])):r for r in H['candidacies'] if r['contest_id']==next(x['contest_id'] for x in H['contests'] if x['county_name']==name)}
  originalTown={n:k for k,n in b.items() if k[:2]==co[:2] and k[3]!='000' and k[4]=='0000'}
  vv=C.defaultdict(C.Counter);units=C.defaultdict(C.Counter);issues=[];duplicate=C.Counter()
  for r in rows:
   t=r['鄉鎮市區'];t=next((x for x in originalTown if norm(x)==norm(t)),t);n=r['村里'];no=str(int(r['號次']));v=int(r['得票數'])
   if n=='':issues.append(['no village',t,no]);continue
   if no not in can or r['候選人']!=can[no].get('candidate_name_official') and norm(r['候選人'])!=can[no]['candidate_name']:issues.append(['identity',t,n,no,r['候選人'],can.get(no,{}).get('candidate_name')])
   duplicate[t,n,no]+=1;units[t,n][no]+=v;vv[t][no]+=v
  for k in duplicate:
   if duplicate[k]>1:issues.append(['same name split',k,duplicate[k]])
  mismatch=[]
  formal=C.defaultdict(dict)
  for r in H['rows']:
   if r['level']=='town' and r['county']==name:formal[norm(r['town'])][str(int(r['number']))]=r['votes']
  for t in vv:
   if dict(vv[t])!=formal[norm(t)]:mismatch.append([t,norm(t),dict(vv[t]),formal[norm(t)]])
  for t in formal:
   if not any(norm(k)==t for k in vv):mismatch.append([t,'town absent'])
  goodtowns=[t for t in vv if not any(x[0]==t for x in mismatch) and not any(x[0]=='identity' and x[1]==t for x in issues)]
  count=C.Counter()
  for x in vv.values():count.update(x)
  d[county]={'towns':len(vv),'totalUnits':len(units),'totalVoteCells':sum(len(v) for v in units.values()),'tvRows':len(rows),'mismatch':mismatch,'issues':issues,'goodTowns':goodtowns,'goodUnits':sum(t in goodtowns for t,n in units),'goodVoteCells':sum(len(v) for (t,n),v in units.items() if t in goodtowns),'countyExact':dict(count)==V[(co[0],co[1],'01',co[3],co[4])],'units':[{ 'townOfficial':t,'nameOfficial':n,'votes':v,'originalTownKey':list(originalTown[t]) if t in originalTown else None,'partial':len(v)!=len(can),'split':any(duplicate[t,n,k]>1 for k in v)} for (t,n),v in units.items()]}
  if mismatch or issues:print(y,county,'town mismatches',len(mismatch),'other',len(issues),'examples',str(mismatch[:1])[:350],str(issues[:1])[:300])
 out[y]=d;print(y,len(d),'all units',sum(v['totalUnits'] for v in d.values()),'good units',sum(v['goodUnits'] for v in d.values()),'good votes',sum(v['goodVoteCells'] for v in d.values()),'whole county matches',sum(v['countyExact'] for v in d.values()))
Path('verified.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
