from pathlib import Path
import json,csv,collections as C,tarfile
root=Path('/tmp/isl1253/main');cc={'65000':'新北市','68000':'桃园市','66000':'台中市','64000':'高雄市'};out={}
for y in [2014,2022,2026]:
 H=json.load(open(root/(f'assets/history-local-{y}.json' if y==2014 else f'assets/history-{y}.json')));parent={c['contest_id']:c for c in H['contests'] if c['election_id']==f'{y}-township' and (c['electorate']=='mountain' or y==2026 and c['county_name'] in cc.values())}
 cand=C.defaultdict(dict)
 for a in H['candidacies']:
  if a['contest_id'] in parent:cand[a['contest_id']][int(a['ballot_number'])]=a
 selected={}
 directory={}
 if y==2026:
  with tarfile.open(root/'sources/history-expansion/research/2026-nlsc-national-village-code-and-boundary-audit/official-cec-directory-22-counties.tar.gz') as t:
   for c in cc:
    f=next(m for m in t.getmembers() if m.name.endswith(c+'.json'));a=json.load(t.extractfile(f));directory[c]={d['deptCode']:(d['deptName'],{v['liCode'].zfill(4):v['liName'] for v in d['lis']}) for d in a['depts']}
 for c,city in cc.items():
  tt=json.load(open(f'{y}-{c}-tickets.json'));pp=json.load(open(f'{y}-{c}-profiles.json'));mayor=json.load(open(root/f'assets/village-elections/{y}-mayor-regional/{c}.json'));known=C.defaultdict(list)
  for u in mayor['units']:
   if u['unitType']=='village':known[u['townCode'],u['nameOfficial']].append(u)
  rows={};vv=C.defaultdict(dict);issues=[];mapPairs=0
  for arr in pp.values():
   for u in arr:
    if u['li_code']=='0000' or u['tbox_no']!='0000':continue
    tc=c+u['dept_code'];key=(tc,u['li_code']);assert key not in rows
    if y==2026:
     dn,names=directory[c][u['dept_code']];assert names[u['li_code'].zfill(4)]==u['area_name'];id=f'township:{c}:{tc}';assert id in parent
     tn=parent[id]['district_name'];hits=[z for z in mayor['units'] if z['townOfficial']==dn and z['nameOfficial']==u['area_name'] and z['unitType']=='village'];towns={tn};townsOfficial={dn}
    else:
     hits=known[tc,u['area_name']];towns={z['town'] for pair,us in known.items() if pair[0]==tc for z in us};townsOfficial={z['townOfficial'] for pair,us in known.items() if pair[0]==tc for z in us}
    if len(towns)!=1 or len(townsOfficial)!=1:issues.append(['townCodeMismatch',tc,list(towns),list(townsOfficial)]);continue
    town=next(iter(towns));townOfficial=next(iter(townsOfficial))
    if y==2014:id=f'{y}-township:{city}:mountain:{town}'
    elif y==2022:id=f'{y}-township:mountain:{tc}'
    else:id=f'township:{c}:{tc}'
    rows[key]={'townCode':tc,'sourceVillage':u['li_code'],'townOfficial':townOfficial,'town':town,'nameOfficial':u['area_name'],'stats':[u[k] for k in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']],'formalContestId':id,'mayorMatches':[(z['id'],z['sourceCode']) for z in hits]}
  for arr in tt.values():
   for u in arr:
    if u['li_code']=='0000' or u['tbox_no']!='0000':continue
    k=(c+u['dept_code'],u['li_code']);n=u['cand_no'];assert n not in vv[k];vv[k][n]=u['ticket_num']
  agg=C.defaultdict(C.Counter);stats=C.defaultdict(lambda:[0]*4);fchecks=0
  for k,u in rows.items():
   i=u['formalContestId'];v=vv[k];s=u['stats'];u['votes']=v
   if i not in parent or set(v)!=set(cand[i]) or sum(v.values())!=s[2] or s[2]+s[3]!=s[1] or s[1]>s[0]:issues.append(['rowOrRoster',k,i])
   agg[i].update(v);stats[i]=[a+b for a,b in zip(stats[i],s)]
   if len(u['mayorMatches'])==1:mapPairs+=1
  for i,v in agg.items():
   if i not in parent:continue
   fa={n:z['votes'] for n,z in cand[i].items()};st=[parent[i][k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
   if dict(v)!=fa or stats[i]!=st:issues.append(['parent',i,dict(v),fa,stats[i],st])
   else:fchecks+=len(v)+4
  try:
   tv={(x['鄉鎮市區'],x['村里'],int(x['號次'])):int(x['得票數']) for x in csv.DictReader(open(f'{y}-{c}-tv.csv',encoding='utf-8-sig'))};actual={(u['townOfficial'],u['nameOfficial'],int(n)):v for u in rows.values() for n,v in u['votes'].items()};diff=[(k,v,tv.get(k)) for k,v in actual.items() if tv.get(k)!=v]
  except Exception as e:tv={};actual={};diff=[str(e)]
  out[f'{y}-{c}']={'year':y,'county':city,'units':len(rows),'votes':sum(len(v['votes']) for v in rows.values()),'statistics':len(rows)*4,'formalChecks':fchecks,'towns':len(agg),'issues':issues,'tvExact':len(actual)-len(diff),'tvExtra':len(set(tv)-set(actual)),'tvDiff':diff,'priorMayorNameTownMatches':mapPairs,'rows':{':'.join(k):v for k,v in rows.items()}}
  print(y,c,len(rows),out[f'{y}-{c}']['votes'],fchecks,len(issues),len(diff),out[f'{y}-{c}']['tvExtra'],mapPairs,issues[:1],diff[:1])
Path('preflight.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
