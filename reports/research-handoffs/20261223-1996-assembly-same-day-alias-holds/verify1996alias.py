import csv,json,collections as C,hashlib,zipfile,re,glob
from pathlib import Path
R=lambda f:json.load(open(f));sha=lambda f:hashlib.sha256(Path(f).read_bytes()).hexdigest()
pins=R('1996-pins.json')+R('alias-pins.json')
assert all(sha(f)==h for f,u,h in pins)
regs=[]
for f,u,h in pins:
 if not f.endswith('.zip'):continue
 z=zipfile.ZipFile(f);d={}
 for l in z.read(z.namelist()[0]).decode('cp950','replace').splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m,(f,l)
  k,n=m.groups();assert k not in d;d[k]=n.strip()
 regs.append(d)
assert len(regs)==13
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']; sf=['里_選舉人數','里_投票數','里_有效票數','里_無效票數']
V=C.defaultdict(lambda:C.defaultdict(dict)); S=C.defaultdict(dict)
for r in csv.DictReader(open('nccu-votes.csv',encoding='utf-8-sig')):
 if r['地區別']!='區域':continue
 t=r['鄉鎮區'].strip();n=r['里'].strip();assert n.startswith(t)
 no=str(int(r['號次']));p=V[t][n[len(t):]];assert no not in p
 p[no]=[r['姓名'].strip(),r['里_得票數'].strip()]
for r in csv.DictReader(open('nccu-stats.csv',encoding='utf-8-sig')):
 if r['選舉別']!='區域':continue
 t=r['鄉鎮'].strip();n=r['里'].strip();assert n.startswith(t)
 assert n[len(t):] not in S[t]
 S[t][n[len(t):]]=[r[k].strip() for k in sf]
targets={'10006180':'臺中縣第四選區霧峰鄉','10009160':'雲林縣第二選區臺西鄉','10009190':'雲林縣第二選區口湖鄉','10013270':'屏東縣第一選區霧臺鄉','63000020':'臺北市第二選區信義區'}
norm=lambda n:n.replace('臺','台')
out={};held={}
for tc,nk in targets.items():
 c=tc[:5]; target=R(f'1996-national-assembly-regional-{c}.json');donor=R(f'1996-president-regional-{c}.json')
 aa=[u for u in target['units'] if u['townCode']==tc];bb=[u for u in donor['units'] if u['townCode']==tc];a={u['nameOfficial']:u for u in aa};b={u['nameOfficial']:u for u in bb}
 assert len(a)==len(aa) and len(b)==len(bb) and set(a)==set(V[nk])==set(S[nk])
 assert len(set(map(norm,a)))==len(a) and len(set(map(norm,b)))==len(b) and set(map(norm,a))==set(map(norm,b))
 bnorm={norm(n):v for n,v in b.items()};variants=[(n,bnorm[norm(n)]['nameOfficial']) for n in a if n!=bnorm[norm(n)]['nameOfficial']];assert len(variants)==1
 rr=[{k:n for k,n in d.items() if k.startswith(tc)}for d in regs]
 if any(x!=rr[0] for x in rr) or set(map(norm,rr[0].values()))!=set(map(norm,a)) or len(rr[0])!=len(a):
  held[tc]='13 RIS完整名册非严格一致';continue
 g={u['id']:u for u in R(c+'-2008-reference.json')}
 cand={x['id']:x for x in target['candidates']};direct_stats=[];direct_votes={}
 for p in glob.glob(c+'-1996-*-profiles-D.json'):
  direct_stats.extend(x for y in R(p).values()for x in y if x['ris_prv_code']+x['ris_city_code']+x['ris_dept_code']==tc)
 for p in glob.glob(c+'-1996-*-tickets-D.json'):
  for x in (x for y in R(p).values()for x in y if x['ris_prv_code']+x['ris_city_code']+x['ris_dept_code']==tc):
   k=str(x['cand_no']);assert k not in direct_votes;direct_votes[k]=x['ticket_num']
 assert len(direct_stats)==1
 ds=[direct_stats[0][k]for k in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
 assert ds==[sum(u['statistics'][k]for u in aa)for k in fields]
 totals=C.Counter();pairs=[]
 for n,u in a.items():
  src=S[nk][n]; actual=[u['statistics'][k] for k in fields]
  if src[3]=='--' and actual[3]==0 and actual[1]==actual[2]:src[3]='0'
  assert [int(x)for x in src]==actual
  av={cand[i]['number']:(cand[i]['nameOfficial'],v) for i,v in u['votes']}
  for no,(name,v) in av.items():
   if no not in V[nk][n]:assert v==0 and no in u['derivedVoteZeros'] and direct_votes.get(no,0)==0
   else: assert V[nk][n][no]==[name,str(v)],(tc,n,no,V[nk][n][no],[name,str(v)])
   totals[no]+=v
  assert not set(V[nk][n])-set(av)
  z=bnorm[norm(n)];gid=z.get('historicalHouseholdVillageCode')
  if n!=z['nameOfficial']:continue
  if not gid or u.get('historicalHouseholdVillageCode'):continue
  assert u['unitType']==z['unitType']=='village' and u['verification']==z['verification']=='source_and_parent_reconciled'
  assert donor['historicalReferenceScope']['unitCodes'][z['id']]==gid and gid not in target['historicalReferenceScope']['unitCodes'].values()
  q=g[gid];assert rr[0][gid]==n and q['nameOfficial']==n and q['townId']==tc and q['townOfficial']==u['townOfficial']==z['townOfficial'] and q['county']==u['county'] and q['d']
  pairs.append([u['id'],z['id'],gid,n])
 assert all(totals[k]==v for k,v in direct_votes.items()) and all(direct_votes.get(k,0)==v for k,v in totals.items())
 out[tc]={'county':c,'scope':nk,'pairs':pairs,'risRoster':rr[0],'parentStatistics':ds,'parentVotes':dict(totals),'verifiedAllUnits':len(a),'excludedOrthographyVariant':variants}
print('eligible',[(t,len(x['pairs']))for t,x in out.items()],'total',sum(len(x['pairs'])for x in out.values()),'held',held)
json.dump({'base':'ae5bd017e47dbf6d4ce3bcf4d616e0fa7b25e8e6','pins':pins,'towns':out,'held':held,'note':'1996同日选举完整原名册，13版户政名册、政大村级原表与中选会乡级逐票对账、历史参考几何；非当届法定界。'},open('1996-alias-proof.json','w'),ensure_ascii=False,indent=2)
