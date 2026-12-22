import csv,json,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
R=Path('/tmp/islnext/main');F=Path('/tmp/isl1998partial/intake');M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
M['datasets']=[x for x in M['datasets'] if not x['id'].startswith('1998-council-')];G['versions']=[x for x in G['versions'] if x['version']!='atlas-segis-201101-1998-county-council-corroborated']
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
data=json.load(open('/tmp/isl1998partial/preflight-tv.json'));maps=json.load(open('/tmp/isl1998partial/map-preflight.json'))['maps'];H=json.load(open(R/'assets/history-local-1998.json'));P=json.load(open('pins.json'));D=json.load(open('direct-pins.json'));TV=json.load(open('tv-pins.json'));X=json.load(open('/tmp/isl1998partial/tv-reconciliation.json'));variants={x[0]:x[1]for x in data['nameVariants']};nameVariants={(x['county'],x['town'],x['districtCode'],x['nameOriginal']):x['tvName']for x in X['nameVariants']}
cs=C.defaultdict(dict);contests={};b=C.defaultdict(list);mp=C.defaultdict(dict);countyFrom={};bt={'regional':'區域','plains':'平原','mountain':'山原'}
for x in H['contests']:
 if x['election_id']=='1998-council'and x['election_date']=='1998-01-24':contests[x['contest_id']]=x
for x in H['candidacies']:
 if x['contest_id'] in contests:cs[x['contest_id']][str(int(x['ballot_number']))]=x
for t in data['good']:
 co=t['countyCode'];c=t['county'];ballot=t['ballot'];g=(ballot,co);countyFrom[g]=''.join(t['code'][:2]);tid=t['townCode'];ids=cs[t['contestId']];q=contests[t['contestId']]
 for v in t['units']:
  n=v['nameOfficial'];uid=':'.join(t['code'][:4])+':'+hashlib.sha256(n.encode()).hexdigest()[:14];st=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],v['stats']));vs=[[ids[no]['candidacy_id'],num]for no,num in sorted(v['votes'].items(),key=lambda a:int(a[0]))];row=dict(id=uid,county=c,countyOfficial=q['county_name_official'],countyCode=co,town=t['town'],townOfficial=t['townOfficial'],townCode=tid,name=norm(n),nameOfficial=n,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=t['code'],districtCode=str(t['districtCode']),contestId=t['contestId'],unitType='village',memberSourceCodes=[],statistics=st,votes=vs,sourceGrain='nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis='derived_from_printed_cast_minus_valid' if v['derivedInvalidZero'] else 'printed',derivedVoteZeros=v['derivedVoteZeros'])
  if None in v['stats']:row.update(statisticsCoverage='partial_original',originalMissingStatisticsAsPrinted='--',missingStatisticsFields=[k for k,val in st.items() if val is None])
  variant=nameVariants.get((c,t['town'],t['districtCode'],n))
  if variant:row['taiwanVotesOriginalVillageNameVariant']=variant
  k=ballot+'|'+t['contestId']+'|'+tid+'|'+n
  if k in maps:
   m=maps[k];assert m.startswith(tid);mp[g][uid]=m;row['historicalHouseholdVillageCode']=m;row['historicalHouseholdVillageCodeEvidence']='1998同日乡镇长原乡镇RIS代码与完整原村里名册一致，并有已核2011参考几何；非当届法定界，未移用其他票种票数'
  b[g].append(row)
ver='atlas-segis-201101-1998-county-council-corroborated';files={co:prior['countyFiles'][co]for ballot,co in b if mp[ballot,co]};hh={co:prior['renderSHA256ByCounty'][co]for co in files};h=hashlib.sha256(''.join(hh[co]for co in sorted(hh)).encode()).hexdigest()
G['versions'].append(dict(version=ver,date='2011-01-01',datePrecision='month',displayDate='2011-01（1998县市议员历史参考）',available=True,status='historical_reference',electionScope={'1998-01-24':{'council':['regional','plains','mountain']}},countyFiles=files,sha256=h,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='1998同日乡镇长完整原名册及RIS乡镇码与原村里统计相同，历史参考非当届法定界；跨票种不挪用数据。'))
sc={};pins={'versionHash':h,'ballots':{}};summary={}
for ballot in bt:
 expected=len({q['county_name']for q in contests.values()if q['electorate']==ballot});included=len({co for b0,co in b if b0==ballot})
 ds=dict(id='1998-council-'+ballot,year=1998,office='council',ballot=ballot,counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=expected,includedCounties=included,status='partial',scope='1998-01-24县市议员'+ballot+'；按当届实际选区、乡镇及票种独立对账；原表缺失/冲突暂保留'))
 sc[ballot]={};pins['ballots'][ballot]={};summary[ballot]={}
 for (b0,co),us in sorted(b.items()):
  if b0!=ballot:continue
  g=(b0,co);m=mp[g];c=us[0]['county'];ids=set(u['contestId']for u in us);roster=[]
  for k in sorted(ids):
   for no,x in sorted(cs[k].items(),key=lambda z:int(z[0])):
    a=dict(id=x['candidacy_id'],number=x['ballot_number'],name=norm(x['candidate_name']),nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=k,districtCode=str(contests[k]['district_number']),gender=x['gender'],incumbent=x['incumbent_at_election'])
    if a['id']in variants:a['originalSourceNameVariant']=variants[a['id']]
    roster.append(a)
  src=[dict(id='nccu-votes' if 'nccu-votes' in x[0] else 'nccu-stats' if 'nccu-stats' in x[0] else Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='nccu_published_table_mirror'if 'nccu-'in x[0]else 'fixed_original_archive')for x in P if x[3]and ('nccu-'in x[0]or x[0].startswith(bt[ballot]+'-'))]
  src += [dict(id=Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='official_direct_town_parent')for x in D if x[0].startswith(bt[ballot]+'-'+countyFrom[g]+'-')and x[3]]
  src += [dict(id='tv-votes',url=x[1],sha256=x[2],access='record',delivery='taiwanvotes_village_csv')for x in TV if x[3]and norm(contests[next(iter(ids))]['county_name_official']) in norm(x[0])]
  remaining=[dict(town=x['town'],district=x['district'],reason=x['reason'][0][0])for x in data['bad']if x['county']==c and x['ballot']==ballot];cov=dict(status='partial' if remaining or any(u.get('statisticsCoverage') for u in us) else 'complete',includedOriginalUnits=len(us),remainingTowns=remaining)
  sh=dict(schemaVersion=1,year=1998,nature='regular',electionDate='1998-01-24',office='council',ballot=ballot,countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=m),candidates=roster,units=us,coverageScope='council1998_nccu_checked_towns',coverage=cov,provenance=src,verification={'cec':{'status':'record','directTownParentsCrosschecked':True,'directVillageTables':'not_available'},'nccu':{'status':'record'},'taiwanvotes':{'status':'record','villageVotesCrosschecked':ballot=='regional','villageCoverage':'available'if ballot=='regional'else 'not_listed_for_this_ballot'},'decision':'政大村里四统计及票表与中选会直接乡级、固定乡级、正式乡镇票及选区四统计逐项闭合。区域票TaiwanVotes全票格一致，12原里名异文按唯一完整同乡镇同选区票向量配对仅确认票数，不改各来源村里名或据此推界；少数民族票TV只核乡级已有正式票。候选姓名异文保留原表和既有名单。原印无效--仅实投等于有效时推导0。2011历史参考非当届法定界。'})
  fn=f'assets/village-elections/1998-council-{ballot}/{co}.json';dump(F/fn,sh);n=sum(len(x['votes'])for x in us);ds['counties'].append(dict(code=co,name=c,file=fn,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len({x['townCode']for x in us})));ds['unitCount']+=len(us);ds['candidateVoteCells']+=n
  sc[ballot][co]={'coverage':cov,'units':{u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['townOfficial'],u['contestId'],u['districtCode'],m.get(u['id']),list(u['statistics'].values()),u['votes'],u['invalidVotesBasis'],u['derivedVoteZeros'],u.get('taiwanVotesOriginalVillageNameVariant'),u['originalTownKey'],u.get('statisticsCoverage'),u.get('missingStatisticsFields'),u.get('originalMissingStatisticsAsPrinted')]for u in us},'variants':{x['id']:x['originalSourceNameVariant']for x in roster if 'originalSourceNameVariant'in x}}
  pins['ballots'][ballot][co]={'county':c,'rows':len(us),'n':len(m),'file':files.get(co),'hash':hh.get(co)};summary[ballot][co]={'units':len(us),'votes':n,'stats':sum(sum(v is not None for v in u['statistics'].values())for u in us),'maps':len(m)}
 M['datasets'].append(ds);print(ballot,ds['unitCount'],ds['candidateVoteCells'],sum(x['maps']for x in summary[ballot].values()),len(ds['counties']))
dump(F/'assets/village-elections/manifest.json',M);(F/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=F/'reports/research-handoffs/20261222-1998-county-council';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(sc,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(report/'registry-pins.json',pins);dump(report/'summary.json',summary);dump(report/'held-towns.json',data['bad']);dump(report/'name-variants.json',data['nameVariants'])
shutil.copyfile('/tmp/isl1998partial/tv-reconciliation.json',report/'tv-reconciliation.json')
