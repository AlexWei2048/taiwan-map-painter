import json,pathlib,copy,collections,re
from opencc import OpenCC
P=pathlib.Path.cwd();C=P.parent/'candidate';norm=OpenCC('t2s').convert
load=lambda p:json.load(open(p))
def save(p,d):
 p=pathlib.Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
p=load('group-geometry-proof.json'); manifest=load(C/'assets/village-elections/manifest.json'); proofpath='reports/research-handoffs/20261224-hsinchu-yilan-whole-groups/proof.json';yproofpath='reports/research-handoffs/20261224-yunlin-whole-groups/proof.json'
def manifest_update(s,old,n):
 ds=next(d for d in manifest['datasets'] if d['id']=='2026-council-'+s['ballot']);m=next(x for x in ds['counties'] if x['code']==s['countyCode']);m['units']=len(s['units']);m['combined']=n;m['villages']=len(old['units']);m['towns']=len({x['townOfficial'] for x in s['units']})
def make_unit(s,r,o,refs,town_display,towncode,path,sourceid):
 n=r['name'];town=r['town'];uid='2026-11-28:'+o['contestId']+':'+town+':'+n;assert all(x['id']!=uid for x in s['units'])
 mem=n.split('、');assert sum(r['votes'].values())==r['statistics']['valid_votes'] and r['statistics']['valid_votes']+r['statistics']['invalid_votes']==r['statistics']['ballots_cast']<=r['statistics']['registered_voters']
 assert set(r['votes'])=={x['id'] for x in s['candidates'] if x['id'].startswith(o['contestId']+':')}
 u={'id':uid,'county':s['county'],'countyOfficial':{'10004':'新竹縣','10002':'宜蘭縣','10009':'雲林縣'}[s['countyCode']],'countyCode':s['countyCode'],'town':town_display,'townOfficial':town,'townCode':towncode,'townCodeStatus':'same_election_cec_directory','name':norm(n),'nameOfficial':n,'sourceCode':None,'sourceCodeStatus':'combined_original_reporting_unit_no_member_allocation','districtCode':o['contestId'].rsplit(':',1)[1],'contestId':o['contestId'],'unitType':'combined','sourceGrain':'explicit_station_village_mapping','statistics':r['statistics'],'votes':list(map(list,r['votes'].items())),'stationIds':[r['station']],'stationEvidence':[{'id':r['station'],'sourceFile':path,'workbookRows':r['rows']}],'printedVillageLabels':mem,'sourceReportingKey':o['reportingKey'],'originalReportingKey':o['reportingKey'],'verification':'source_and_parent_reconciled','boundaryStatus':'missing','comparability':'unverified','sourceId':sourceid}
 if r['rows']:u['sourceRows']=[r['rows'][0]]
 return u
def set_refs(s,refs):
 s['wholeGroupReference2026']={k:v for k,v in s['scopedReference'].items() if k not in ['unitCodes','source']};s['wholeGroupReference2026'].update(kind='nlsc-2026-11-26-original-combined-return',unitCodes=refs)
for k,a in p['accepted'].items():
 co,b=k.split(':');s=load(f'{co}-{b}-village.json');old=copy.deepcopy(s);g={x['id']:x for x in load(f'{co}-geometry.json')};ar={r['reportingKey']:r for r in load(f'{co}-{b}-print.json')['units']}
 oldstations={st for x in s['units'] for st in x.get('stationIds',[])}
 if co=='10002':
  assert sum(x.get('sourceReportingKey') in ar for x in s['units'])==sum(bool(x.get('sourceReportingKey')) for x in s['units'])
  oldstations|={e['station'] for x in s['units'] if x.get('sourceReportingKey') in ar for e in ar[x['sourceReportingKey']]['stationEvidence']}
  oldstations|={r['station'] for x in load('yilan-direct-proof.json')['candidate'] if x['ballot']==b for r in x['stations']}
 used=set(oldstations);usedcodes={v[0] for v in s['scopedReference']['unitCodes'].values()}
 refs={}
 for q in a:
  r=q['raw'];o=q['original'];assert ar[o['reportingKey']]==o
  st=r['station'];town=r['town'];mem=o['originalMembers'];codes=q['mapCodes'];zs={z['station'] for z in q['zeroOutside']}
  assert not ({st}|zs)&used;used|={st}|zs
  assert not set(codes)&usedcodes;usedcodes.update(codes)
  assert set(r['name'].split('、'))==set(mem);mem=r['name'].split('、')
  assert all(x['townOfficial']!=town or x['nameOfficial'] not in mem for x in old['units'])
  cecTown=co+q['scope'][0]['dept'];assert all(g[c]['townId']==cecTown for c in codes)
  u=make_unit(s,r,o,refs,g[codes[0]]['town'],cecTown,proofpath,'20261224-hcyl-original-combined')
  refs[u['id']]=[[c,g[c]['name'],m] for c,m in zip(codes,mem)]
  s['units'].append(u);q['unit']=u;q['referencePins']=refs[u['id']]
 set_refs(s,refs)
 if 'coverage'in s:s['coverage']['selectedWholeGroups']=len(a)
 s['acceptance']['selectedWholeGroups']=len(a);s['acceptance']['wholeGroupEvidence']=proofpath
 save(C/f'assets/village-elections/2026-council-{b}/{co}.json',s);manifest_update(s,old,len(a));print(k,len(a),len(s['units']))
save(C/proofpath,p)
g={x['id']:x for x in load('10009-geometry.json')};top=load('yunlin-geometry-proof.json');D=load('10009-dir.json');YP={'source':{'url':load('sources.json')['yunlin-original.pdf']['url'],'sha256':load('sources.json')['yunlin-original.pdf']['sha256']},'scopeSources':{k:v for k,v in load('sources.json').items() if k.startswith('10009') and 'scope' in k or k=='10009-dir.json'},'geometry':top,'ballots':{},'noElectionDayBoundaryCertified':True}
for b,town,mem,station,zero,page,codes in [('plains','西螺鎮',['七座里','公舘里'],'0412','0413',93,['10009040026','10009040027']),('mountain','元長鄉',['鹿北村','瓦磘村'],'0226','0229',111,['10009170016','10009170018'])]:
 co='10009';s=load(f'{co}-{b}-village.json');old=copy.deepcopy(s);o=load(f'{co}-{b}-print.json')['units'][0];rows=load(f'{co}-{b}-stations.json')['stations'];S={x['station']:x for x in rows};R=S[station];Z=S[zero];votes={x[0]:x[2] for x in R['votes']};assert R['statistics']==o['statisticsAfter'] and votes==o['candidateVotesControlOnly'];assert all(x==0 for x in Z['statistics'].values()) and all(x[2]==0 for x in Z['votes'])
 name=R['originalVillageLabel'];names=name.split('、');assert names==(['七座里','公館里'] if b=='plains' else ['鹿北村','瓦磘村'])
 rawline=next(l for l in P.joinpath('page'+str(page)+'.txt').read_text().splitlines() if re.search(r'\b'+station+r'\b',l))
 nums=[int(x) for x in re.findall(r'(?<![.\d])\d+(?![.\d])',rawline)][1:];assert nums[:len(votes)]==[x[2] for x in R['votes']];v=nums[len(votes):];assert [v[6],v[2],v[0],v[1]]==[R['statistics'][k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
 d=next(x for x in D['depts'] if x['deptName']==town);j=next(x for x in load(f'{co}-{b}-scope.json')['depts'] if x['deptCode']==d['deptCode']);sc={}
 for l in j['lis']:
  if l['liName'] in mem:
   sc[l['liName']]=[{'station':x['tboxNo'],'scope':re.sub('<[^>]*>','',x['ScopeLiName']),'neighbor':re.sub('<[^>]*>','',x['neighbor'])} for x in l['tboxs']];assert {x['station'] for x in sc[l['liName']]}<=set([station,zero])
  else:assert all(x['tboxNo']!=station for x in l['tboxs'])
 assert set(sc)==set(mem) and all(station not in u['stationIds'] and zero not in u['stationIds'] and (u['townOfficial']!=town or u['nameOfficial'] not in mem+names) for u in s['units'])
 assert not set(codes)&{x[0] for x in s['scopedReference']['unitCodes'].values()}
 assert top['groups'][b]['unionValid'] and [g[c]['townId'] for c in codes]==[co+d['deptCode']]*2
 r={'name':name,'town':town,'station':station,'statistics':R['statistics'],'votes':votes,'rows':[]};u=make_unit(s,r,o,{},g[codes[0]]['town'],co+d['deptCode'],yproofpath,'cec-scope')
 # Retain exact source-PDF locator instead of invented workbook row.
 u['stationEvidence']=[{'id':station,'sourceId':'cec-scope','sourceFile':yproofpath,'pdfPage':page}]
 for k,v in {**u['statistics'],**votes}.items():s['coverage']['checks'][k]['adopted']+=v;s['coverage']['checks'][k]['withheld']-=v;assert s['coverage']['checks'][k]['withheld']>=0
 s['coverage']['selectedWholeGroups']=1;s['units'].append(u)
 s['verification']['decision']+=' 2026-12-24 追加一个官方同票种整组合报，迁出所原表真零，不分票。'
 set_refs(s,{u['id']:[[c,g[c]['name'],m] for c,m in zip(codes,names)]})
 YP['ballots'][b]={'unit':u,'rawStation':R,'zeroStation':Z,'scope':sc,'geometryCodes':codes,'sourceArchiveReportingKey':o['reportingKey'],'memberNamesAsDirectory':mem,'sourcePage':page}
 save(C/f'assets/village-elections/2026-council-{b}/{co}.json',s);manifest_update(s,old,1);print(co,b,len(s['units']))
save(C/yproofpath,YP);save(C/'assets/village-elections/manifest.json',manifest);save(C/'assets/village-history/2026-11-26-council-canonical/10009.json',list(g.values()))
