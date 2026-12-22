import json,csv,collections as C,re,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
R=Path('/tmp/islnext/main');M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
roots=Path('candidate');roots.mkdir(exist_ok=True)
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,separators=(',',':'),ensure_ascii=False)+'\n')
direct=json.load(open('direct-pins.json'));archive=json.load(open('cec-pins.json'));nccu=json.load(open('nccu-pins.json'))
data=json.load(open('1994-official-preflight.json'));maps=json.load(open('1994-map-preflight.json'))['maps'];form=json.load(open(R/'assets/history-governor-1994.json'));cs={x['ballot_number']:x for x in form['candidacies']}
names={x[5].strip():x[6].strip() for x in csv.reader(open('1994-elcand.csv',encoding='utf-8-sig'))}
can=[dict(id=a['candidacy_id'],number=n,name=a['candidate_name'],nameOfficial=names[n],party=a['party_name'],candidacyRef=a['candidacy_id'],officialElected=a['elected_official'],contestId=a['contest_id'],gender=a['gender'],incumbent=a['incumbent_at_election']) for n,a in cs.items()]
b=C.defaultdict(list);mp=C.defaultdict(dict);sourceCounty={}
for r in data['good']:
 co=r['code'];c=r['county'];town=r['town'];tO=r['townOfficial'];tid=r['townCode'];sourceCounty[co]=''.join(r['key'][:2]);coO=r['countyOfficial'];dups=C.Counter(u['nameOfficial'] for u in r['units'])
 if tid.endswith('000'):tid='source:'+':'.join(r['key'][:4])
 for v in r['units']:
  name=v['nameOfficial'];kind='combined' if '、' in name else 'unresolved' if dups[name]>1 else 'village';uid=':'.join(v['key']);st=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],v['stats']));vs=[[cs[n]['candidacy_id'],val] for n,val in sorted(v['votes'].items(),key=lambda x:int(x[0]))]
  row=dict(id=uid,county=c,countyOfficial=coO,countyCode=co,town=town,townOfficial=tO,formalParentTown=r['formalTown'],townCode=tid,name=norm(name),nameOfficial=name,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=r['key'],districtCode='00',contestId=cs['1']['contest_id'],unitType=kind,memberSourceCodes=[],statistics=st,votes=vs,sourceGrain='nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis='derived_from_printed_cast_minus_valid' if v['derivedInvalidZero'] else 'printed',derivedVoteZeros=v['derivedVoteZeros'])
  if uid in maps:
   m=maps[uid];assert kind=='village' and m.startswith(tid);mp[co][uid]=m;row['historicalHouseholdVillageCode']=m;row['historicalHouseholdVillageCodeEvidence']='当届政大完整乡镇原村里名册、中选会原乡镇代码及2004至2008十三版RIS完整名册一致；2011历史参考，非当届法定界'
  b[co].append(row)
vp='atlas-segis-201101-1994-governor-corroborated';files={co:prior['countyFiles'][co] for co in b if mp[co]};hh={co:prior['renderSHA256ByCounty'][co] for co in files};vh=hashlib.sha256(''.join(hh[co] for co in sorted(hh)).encode()).hexdigest()
G['versions'].append(dict(version=vp,date='2011-01-01',datePrecision='month',displayDate='2011-01（1994省长历史参考）',available=True,status='historical_reference',electionScope={'1994-12-03':{'governor':['regional']}},countyFiles=files,sha256=vh,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='当届政大明列村里完整乡镇名册与十三版RIS全乡名册、参考几何唯一对应；投票日后参考，未认证当届法定界。'))
d=dict(id='1994-governor-regional',year=1994,office='governor',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=21,includedCounties=21,status='partial',scope='1994实际台湾省21县市，排除台北市、高雄市、金马。逐村四项和候选票已按336乡镇对账，历史法定界与部分代码仍待证。'))
scope={};pins={'versionHash':vh,'counties':{}};summary={}
for co,units in sorted(b.items()):
 c=units[0]['county'];u=C.Counter(x['unitType'] for x in units);n=sum(len(x['votes']) for x in units);m=mp[co];t=len({x['townCode'] for x in units})
 p=[dict(id='nccu-votes' if 'votes' in x[0] else 'nccu-stats',url=x[1],sha256=x[2],access='record',delivery='nccu_published_table_mirror') for x in nccu]
 p+=[dict(url=x[1],sha256=x[2],access='record',delivery='official_direct_town_parent') for x in direct if x[0].startswith('1994-'+sourceCounty[co]+'-') and x[3]]
 p+=[dict(url=x[1],sha256=x[2],access='record',delivery='official_electronic_source_mirror') for x in archive]
 assert len(p)==8,(co,len(p))
 s=dict(schemaVersion=1,year=1994,nature='regular',electionDate='1994-12-03',office='governor',ballot='regional',countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=vp,date='2011-01-01',unitCodes=m),candidates=can,units=units,coverageScope='governor1994_nccu_checked_towns',coverage={'status':'complete','includedOriginalUnits':len(units),'remainingTowns':[]},provenance=p,verification={'cec':{'status':'record','directTownParentsCrosschecked':True,'directVillageTables':'unavailable'},'taiwanvotes':{'status':'unavailable'},'nccu':{'status':'record'},'decision':'政大完整原村里票表与四统计逐村闭合，中选会直接乡级及固定电子原档/现行正式结果逐乡县核对。48处无效原印--在实投等有效时计算0，19未列候选人票由完整原始乡级零票及逐村有效票恒等式唯一确定0，逐项标注，非原印零、不估票。2011历史参考非当届法定界。'})
 fn=f'assets/village-elections/1994-governor-regional/{co}.json';dump(roots/fn,s);d['counties'].append(dict(code=co,name=c,file=fn,units=len(units),villages=u['village'],combined=u['combined'],unresolved=u['unresolved'],towns=t));d['unitCount']+=len(units);d['candidateVoteCells']+=n
 scope[co]={'units':{x['id']:[x['nameOfficial'],x['townCode'],x['town'],x['formalParentTown'],x['unitType'],m.get(x['id']),list(x['statistics'].values()),x['votes'],x['invalidVotesBasis'],x['derivedVoteZeros']] for x in units},'coverage':s['coverage']}
 pins['counties'][co]={'county':c,'rows':len(units),'n':len(m),'file':files.get(co),'hash':hh.get(co)};summary[co]={'units':len(units),'votes':n,'stats':len(units)*4,'maps':len(m)}
M['datasets'].append(d)
dump(roots/'assets/village-elections/manifest.json',M);(roots/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=roots/'reports/research-handoffs/20261222-1994-governor';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(report/'registry-pins.json',pins);dump(report/'summary.json',summary)
for p in ['preflight.py','map-preflight.py','materialize.py','fetch-direct.py','nccu-pins.json','cec-pins.json','direct-pins.json']:shutil.copyfile(p,report/p)
print(len(b),d['unitCount'],d['candidateVoteCells'],len(maps))
