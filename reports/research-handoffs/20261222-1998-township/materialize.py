import json,csv,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
R=Path('/tmp/islnext/main');F=Path('candidate');M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
data=json.load(open('1998-official-preflight.json'));maps=json.load(open('1998-map-preflight.json'))['maps'];H=json.load(open(R/'assets/history-local-1998.json'));P=json.load(open('pins.json'));D=json.load(open('direct-pins.json'))
cs=C.defaultdict(dict)
for x in H['candidacies']:
 if x['contest_id'].startswith('1998-township:'):cs[x['contest_id']][str(x['ballot_number'])]=x
b=C.defaultdict(list);mp=C.defaultdict(dict);countyFrom={};variants={}
for t in data['good']:
 co=t['code'];c=t['county'];cO=t['countyOfficial'];countyFrom[co]=''.join(t['key'][:2]);tid=t['townCode'];ids=cs[t['contest']];variants[t['contest']]=t['candidateNameVariants']
 for v in t['units']:
  n=v['nameOfficial'];uid=':'.join(v['key']);st=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],v['stats']));vs=[[ids[no]['candidacy_id'],num]for no,num in sorted(v['votes'].items(),key=lambda a:int(a[0]))]
  row=dict(id=uid,county=c,countyOfficial=cO,countyCode=co,town=t['town'],townOfficial=t['townOfficial'],townCode=tid,name=norm(n),nameOfficial=n,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=t['key'],districtCode='00',contestId=t['contest'],unitType='village',memberSourceCodes=[],statistics=st,votes=vs,sourceGrain='nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis='derived_from_printed_cast_minus_valid' if v['derivedInvalidZero'] else 'printed')
  if uid in maps:
   assert maps[uid].startswith(tid);mp[co][uid]=maps[uid];row['historicalHouseholdVillageCode']=maps[uid];row['historicalHouseholdVillageCodeEvidence']='当届完整原乡镇村里名册、官方乡镇代码及十三版RIS稳定名册与2011参考唯一对应；非当届法定界'
  b[co].append(row)
ver='atlas-segis-201101-1998-township-corroborated';files={co:prior['countyFiles'][co]for co in b if mp[co]};hh={co:prior['renderSHA256ByCounty'][co]for co in files};h=hashlib.sha256(''.join(hh[co]for co in sorted(hh)).encode()).hexdigest()
G['versions'].append(dict(version=ver,date='2011-01-01',datePrecision='month',displayDate='2011-01（1998乡镇市长历史参考）',available=True,status='historical_reference',electionScope={'1998-01-24':{'township':['regional']}},countyFiles=files,sha256=h,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='当届完整原名册、十三版RIS稳定完整名册以及历史参考几何逐项对应；非当届法定界。连江原具名合报范围不明整县不入库，乌坵待正式父项。'))
ds=dict(id='1998-township-regional',year=1998,office='township',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=18,includedCounties=17,status='partial',scope='1998-01-24选举，314乡镇核验；连江4乡具名报告非可靠单村里，乌坵父项待核。'))
sc={};pin={'versionHash':h,'counties':{}};summary={}
for co,us in sorted(b.items()):
 m=mp[co];c=us[0]['county'];ids=set(u['contestId']for u in us);roster=[]
 for k in sorted(ids):
  for no,x in cs[k].items():
   q=dict(id=x['candidacy_id'],number=no,name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=k,gender=x['gender'],incumbent=x['incumbent_at_election'])
   if no in variants[k]:q['originalSourceNameVariant']=variants[k][no]
   roster.append(q)
 src=[dict(id='nccu-votes' if 'nccu-votes' in x[0] else 'nccu-stats' if 'nccu-stats' in x[0] else Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='fixed_original_archive_or_nccu_public_mirror')for x in P if x[3]]
 src += [dict(id=Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='official_direct_town_parent')for x in D if x[0].startswith('1998-'+countyFrom[co]+'-') and x[3]]
 rem=[t['town']for t in data['bad']if t['county']==c];cov=dict(status='partial' if rem else 'complete',includedOriginalUnits=len(us),remainingTowns=rem)
 sh=dict(schemaVersion=1,year=1998,nature='regular',electionDate='1998-01-24',office='township',ballot='regional',countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=m),candidates=roster,units=us,coverageScope='township1998_nccu_checked_towns',coverage=cov,provenance=src,verification={'cec':{'status':'record','directTownParentsCrosschecked':True,'directVillageTables':'not_available'},'nccu':{'status':'record'},'taiwanvotes':{'status':'not_listed'},'decision':'政大村里四统计及逐人原表与中选会直接乡镇、固定乡镇电子档及正式候选票逐乡闭合。21处无效--由实投=有效唯一确定；5候选姓名原印异文保留，依法定同乡同号、乡总票、正式推荐及性别逐项一致仅对账得票，未裁定名字。连江4乡村里名册/具名合报未核不入库；乌坵父项待核。2011历史参考非当届法定界。'})
 fn=f'assets/village-elections/1998-township-regional/{co}.json';dump(F/fn,sh);n=sum(len(x['votes'])for x in us);ds['counties'].append(dict(code=co,name=c,file=fn,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len({x['townCode']for x in us})));ds['unitCount']+=len(us);ds['candidateVoteCells']+=n
 sc[co]={'coverage':cov,'variants':{r['id']:r['originalSourceNameVariant']for r in roster if 'originalSourceNameVariant'in r},'units':{u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['townOfficial'],u['contestId'],m.get(u['id']),list(u['statistics'].values()),u['votes'],u['invalidVotesBasis']]for u in us}};pin['counties'][co]={'county':c,'rows':len(us),'n':len(m),'file':files.get(co),'hash':hh.get(co)};summary[co]={'units':len(us),'votes':n,'stats':4*len(us),'maps':len(m),'remaining':rem}
M['datasets'].append(ds);dump(F/'assets/village-elections/manifest.json',M);(F/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=F/'reports/research-handoffs/20261222-1998-township';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(sc,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(report/'registry-pins.json',pin);dump(report/'summary.json',summary);dump(report/'remaining-original-scopes.json',data['bad'])
for f in ('fetch.py','preflight.py','map-preflight.py','materialize.py','direct.py','pins.json','direct-pins.json'):shutil.copyfile(f,report/f)
print(ds['unitCount'],ds['candidateVoteCells'],len(maps),len(ds['counties']))
