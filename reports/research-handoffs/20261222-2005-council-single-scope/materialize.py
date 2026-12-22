import json,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(str(x)).replace('臺','台').strip()
R=Path('/tmp/islnext/main');F=Path('/tmp/isl2005single/candidate');M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions']if x['version']=='atlas-segis-201101-2005-county-mayor-corroborated')
M['datasets']=[d for d in M['datasets']if d['id']!='2005-council-regional'];G['versions']=[v for v in G['versions']if v['version']!='atlas-segis-201101-2005-county-council-corroborated']
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
data=json.load(open('/tmp/isl2005single/preflight.json'));map0=json.load(open('/tmp/isl2005single/map-preflight.json'));H=json.load(open(R/'assets/history-local-2005.json'));cs=C.defaultdict(dict);contests={x['contest_id']:x for x in H['contests']if x['election_id']=='2005-council' and x['election_date']=='2005-12-03'}
for x in H['candidacies']:
 if x['contest_id'] in contests:cs[x['contest_id']][str(int(x['ballot_number']))]=x
aliases={a[0]:a[1]for a in data['aliases']};b=C.defaultdict(list);mp=C.defaultdict(dict);countyFrom={};parent={};st=['registered_voters','ballots_cast','valid_votes','invalid_votes']
for t in data['good']:
 raw='|'.join(t['code'][i]for i in (0,1,3));co,tc=map0['scopes'][raw];c=t['county'];q=contests[t['contestId']];countyFrom[co]=''.join(t['code'][:2]);roster=cs[t['contestId']]
 p=data['parents'][t['contestId']+'|'+t['townCode']];parent[t['contestId']+'|'+tc]=p
 for v in t['units']:
  uid=':'.join(v['key']);name=v['nameOfficial'];votes=[[roster[no]['candidacy_id'],num]for no,num in sorted(v['votes'].items(),key=lambda a:int(a[0]))]
  row=dict(id=uid,county=c,countyOfficial=q['county_name_official'],countyCode=co,town=t['town'],townOfficial=t['townOfficial'],townCode=tc,name=norm(name),nameOfficial=name,sourceCode=None,originalReportingCode=v['key'][4],originalReportingKey=uid,originalCECRISTownCode=t['townCode'],districtCode=str(t['districtCode']),contestId=t['contestId'],unitType='village',memberSourceCodes=[],statistics=dict(zip(st,v['stats'])),votes=votes,sourceGrain='official_aggregate_village_record',sourceId='cec-village-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',nccuStatsCrosschecked=v['nccuStats'],nccuVotesCrosschecked=v['nccuVotes'],taiwanVotesCrosschecked=v['tvVotes'])
  if p.get('basis')=='official_A_single_town':row['officialParentBasis']='official_A_single_town'
  if c=='金门县' and t['town']=='乌坵乡':row['formalTownNameVariant']='乌丘乡'
  code=map0['maps'].get('|'.join(v['key']))
  if code:assert code.startswith(tc);mp[co][uid]=code;row['historicalHouseholdVillageCode']=code;row['historicalHouseholdVillageCodeEvidence']='2005-12-03同日县市长原电子档完整乡镇及逐村原码、原名吻合；已核2011参考几何，非当届法定边界，未移用其他票种票数'
  b[co].append(row)
ver='atlas-segis-201101-2005-county-council-corroborated';files={co:prior['countyFiles'][co]for co in b if mp[co]};hh={co:prior['renderSHA256ByCounty'][co]for co in files};h=hashlib.sha256(''.join(hh[co]for co in sorted(hh)).encode()).hexdigest()
G['versions'].append(dict(version=ver,date='2011-01-01',datePrecision='month',displayDate='2011-01（2005县市议员历史参考）',available=True,status='historical_reference',electionScope={'2005-12-03':{'council':['regional']}},countyFiles=files,sha256=h,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='同日县市长完整原乡镇与逐村代码及原名一致，仅参考地图，不认证当届法定边界。'))
ds=dict(id='2005-council-regional',year=2005,office='council',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=len({x['county_name']for x in contests.values()if x['electorate']=='regional'}),includedCounties=len(b),status='partial',scope='2005-12-03区域县市议员；中选会直接L原票四统计与固定档、乡镇及选区父项逐级闭合，异文与未闭合范围待核'))
sc={};pins={'versionHash':h,'counties':{}};summary={};P=json.load(open('pins.json'));D=json.load(open('direct-pins.json'))+json.load(open('direct-L-pins.json'))+json.load(open('direct-A-pins.json'));TV=json.load(open('tv-pins.json'))
for co,us in sorted(b.items()):
 c=us[0]['county'];ids=set(u['contestId']for u in us);roster=[]
 for k in sorted(ids):
  for no,x in sorted(cs[k].items(),key=lambda z:int(z[0])):
   a=dict(id=x['candidacy_id'],number=x['ballot_number'],name=norm(x['candidate_name']),nameOfficial=x['candidate_name_official'],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=k,districtCode=str(contests[k]['district_number']),gender=x['gender'],incumbent=x['incumbent_at_election'])
   if a['id']in aliases:a['originalSourceNameVariant']=aliases[a['id']]
   roster.append(a)
 src=[dict(id='nccu-votes' if 'nccu-votes' in a[0]else 'nccu-stats'if 'nccu-stats'in a[0]else Path(a[0]).stem,url=a[1],sha256=a[2],access='record',delivery='fixed_source_mirror')for a in P if a[3]and ('nccu-'in a[0]or a[0].startswith('區域-'))]
 src += [dict(id='cec-village-votes' if a[0].endswith('tickets-L.json') else 'cec-village-statistics'if a[0].endswith('profiles-L.json')else Path(a[0]).stem,url=a[1],sha256=a[2],access='record',delivery='official_direct_aggregate')for a in D if a[0].startswith('區域-'+countyFrom[co]+'-')and a[3]]
 src += [dict(id='tv-votes',url=a[1],sha256=a[2],access='record',delivery='taiwanvotes_village_csv')for a in TV if a[3]and norm(contests[next(iter(ids))]['county_name_official']) in norm(a[0])]
 remaining=[dict(town=x[1],district=contests[x[2]]['district_name'],reason=x[3])for x in data['bad']if x[0]==c]
 cov=dict(status='partial'if remaining else 'complete',includedOriginalUnits=len(us),remainingTowns=remaining)
 sh=dict(schemaVersion=1,year=2005,nature='regular',electionDate='2005-12-03',office='council',ballot='regional',countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=mp[co]),candidates=roster,units=us,coverageScope='council2005_official_checked_towns',coverage=cov,provenance=src,verification={'cec':{'status':'record','directTownParentsCrosschecked':True,'directVillageTables':'verified'},'nccu':{'status':'record','crosscheckedVillageScopes':sum(u['nccuVotesCrosschecked'] and u['nccuStatsCrosschecked']for u in us)},'taiwanvotes':{'status':'record','villageVotesCrosschecked':all(u['taiwanVotesCrosschecked']for u in us)},'decision':'固定CEC原档与直接L票及四统计逐村逐原码一致。直接D正常乡按其核验；10个原D区乡资料错层的单乡选区以固定和直接A、官方原唯一乡镇键及正式选区/乡镇父项闭合，原D矛盾值另留。乌坵乡正式乡名乌丘乡为同区同县原范围异体，不改原名。TaiwanVotes逐村票一致；政大同范围已取得票及统计一致，缺项不作三源证明。原件冲突按乡镇保留，候选人PUA变体不覆盖正式名；2011历史参考非当届法定边界。'})
 fn=f'assets/village-elections/2005-council-regional/{co}.json';prev=R/fn
 if prev.exists():
  old=json.load(open(prev))
  if all(old.get(k)==sh.get(k)for k in ['units','coverage','historicalReferenceScope','candidates']):
   (F/fn).parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(prev,F/fn)
  else:dump(F/fn,sh)
 else:dump(F/fn,sh)
 n=sum(len(u['votes'])for u in us);ds['counties'].append(dict(code=co,name=c,file=fn,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len({u['townCode']for u in us})));ds['unitCount']+=len(us);ds['candidateVoteCells']+=n
 sc[co]={'coverage':cov,'units':{u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['townOfficial'],u['contestId'],u['districtCode'],mp[co].get(u['id']),list(u['statistics'].values()),u['votes'],u['originalReportingCode'],u['originalReportingKey'],u['originalCECRISTownCode'],u['nccuStatsCrosschecked'],u['nccuVotesCrosschecked'],u['taiwanVotesCrosschecked'],u.get('officialParentBasis'),u.get('formalTownNameVariant')]for u in us},'variants':{x['id']:x['originalSourceNameVariant']for x in roster if 'originalSourceNameVariant'in x}}
 pins['counties'][co]={'county':c,'rows':len(us),'n':len(mp[co]),'file':files.get(co),'hash':hh.get(co)};summary[co]={'units':len(us),'votes':n,'stats':4*len(us),'maps':len(mp[co])}
M['datasets'].append(ds);dump(F/'assets/village-elections/manifest.json',M);(F/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=F/'reports/research-handoffs/20261222-2005-county-council';report.mkdir(parents=True,exist_ok=True)
for name,obj in [('scope-index.json',sc),('town-parents.json',parent)]:(report/(name+'.gz')).write_bytes(gzip.compress(json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
dump(report/'registry-pins.json',pins);dump(report/'summary.json',summary);dump(report/'held-towns.json',data['bad']);dump(report/'name-variants.json',data['aliases'])
shutil.copyfile('direct-A-pins.json',report/'direct-A-pins.json')
print(ds['unitCount'],ds['candidateVoteCells'],sum(x['maps']for x in summary.values()),len(ds['counties']))
