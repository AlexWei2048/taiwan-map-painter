import json,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
R=Path('/tmp/isl1288/main');F=Path('/tmp/isl2002council/candidate')
M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2002-township-regional-corroborated')
assert not any(x['id'].startswith('2002-council-')for x in M['datasets'])
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
data=json.load(open('preflight-tv.json'));maps=json.load(open('map-preflight.json'))['maps'];H=json.load(open(R/'assets/history-local-2002.json'));P=json.load(open('pins.json'));D=json.load(open('direct-pins.json'));L=json.load(open('direct-L-pins.json'));TV=json.load(open('tv-pins.json'));T=json.load(open('tv-reconciliation.json'))
variants={x[0]:x[1] for x in data['nameVariants']};nameVariants={(x['county'],x['town'],x['districtCode'],x['nameOriginal']):x['tvName']for x in T['nameVariants']}
cs=C.defaultdict(dict);contests={};b=C.defaultdict(list);mp=C.defaultdict(dict);countyFrom={};bt={'regional':'區域','plains':'平原','mountain':'山原'}
for x in H['contests']:
 if x['election_id']=='2002-council' and x['election_date']=='2002-01-26':contests[x['contest_id']]=x
for x in H['candidacies']:
 if x['contest_id'] in contests:cs[x['contest_id']][str(int(x['ballot_number']))]=x
for t in data['good']:
 co=t['countyCode'];c=t['county'];ballot=t['ballot'];g=(ballot,co);countyFrom[g]=''.join(t['code'][:2]);tid=t['townCode'];ids=cs[t['contestId']];q=contests[t['contestId']]
 for v in t['units']:
  n=v['nameOfficial'];raw=v['originalReportingKey'];uid=':'.join(raw) if raw else ':'.join(t['code'][:4])+':'+hashlib.sha256(n.encode()).hexdigest()[:14]
  st=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],v['stats']));vs=[[ids[no]['candidacy_id'],num]for no,num in sorted(v['votes'].items(),key=lambda a:int(a[0]))]
  assert (raw is not None)==(ballot=='regional') and v['directL']==(ballot=='regional')
  row=dict(id=uid,county=c,countyOfficial=q['county_name_official'],countyCode=co,town=t['town'],townOfficial=t['townOfficial'],townCode=tid,name=norm(n),nameOfficial=n,sourceCode=None,originalReportingCode=raw[4] if raw else None,originalReportingKey=':'.join(raw) if raw else None,originalTownKey=t['code'],originalCECRISTownCode=tid,districtCode=str(t['districtCode']),contestId=t['contestId'],unitType='village',memberSourceCodes=[],statistics=st,votes=vs,sourceGrain='official_aggregate_village_record' if raw else 'nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis='derived_from_printed_cast_minus_valid' if v['derivedInvalidZero'] else 'printed',derivedVoteZeros=v['derivedVoteZeros'],directCECOriginalVillageVotesCrosschecked=v['directL'])
  if None in v['stats']:row.update(statisticsCoverage='partial_original',originalMissingStatisticsAsPrinted='--',missingStatisticsFields=[k for k,val in st.items() if val is None])
  variant=nameVariants.get((c,t['town'],t['districtCode'],n))
  if variant:row['taiwanVotesOriginalVillageNameVariant']=variant
  k=ballot+'|'+t['contestId']+'|'+tid+'|'+n
  if k in maps:
   m=maps[k];assert m.startswith(tid);mp[g][uid]=m;row['historicalHouseholdVillageCode']=m;row['historicalHouseholdVillageCodeEvidence']='2002同日乡镇市长完整原名册及RIS乡镇码一致，区域票还核原村里选举代码；仅2011历史参考，非投票日法定界。'
  b[g].append(row)
ver='atlas-segis-201101-2002-county-council-corroborated';files={co:prior['countyFiles'][co]for ballot,co in b if mp[ballot,co]};hh={co:prior['renderSHA256ByCounty'][co]for co in files};h=hashlib.sha256(''.join(hh[co]for co in sorted(hh)).encode()).hexdigest()
G['versions'].append(dict(version=ver,date='2011-01-01',datePrecision='month',displayDate='2011-01（2002县市议员历史参考）',available=True,status='historical_reference',electionScope={'2002-01-26':{'council':['regional','plains','mountain']}},countyFiles=files,sha256=h,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='2002同日乡镇市长完整原乡镇码及村里名册、区域原村码与当届统计相同；历史参考非当届法定界。'))
sc={};pins={'versionHash':h,'ballots':{}};summary={}
for ballot in bt:
 expected=len({q['county_name']for q in contests.values()if q['electorate']==ballot});included=len({co for b0,co in b if b0==ballot})
 ds=dict(id='2002-council-'+ballot,year=2002,office='council',ballot=ballot,counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=expected,includedCounties=included,status='partial',scope='2002-01-26县市议员'+ballot+'；固定/直接中选会乡镇、正式乡镇和选区、政大村里原表；区域票另与CEC固定和直接L及TaiwanVotes核对，缺失原印--不填零。'))
 sc[ballot]={};pins['ballots'][ballot]={};summary[ballot]={}
 for (b0,co),us in sorted(b.items()):
  if b0!=ballot:continue
  g=(b0,co);m=mp[g];c=us[0]['county'];ids=set(u['contestId']for u in us);roster=[]
  assert len({u['id']for u in us})==len(us)
  for k in sorted(ids):
   for no,x in sorted(cs[k].items(),key=lambda z:int(z[0])):
    a=dict(id=x['candidacy_id'],number=x['ballot_number'],name=norm(x['candidate_name']),nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=k,districtCode=str(contests[k]['district_number']),gender=x['gender'],incumbent=x['incumbent_at_election'])
    if a['id']in variants:a['originalSourceNameVariant']=variants[a['id']]
    roster.append(a)
  src=[dict(id='nccu-votes'if 'nccu-votes'in x[0]else 'nccu-stats'if 'nccu-stats'in x[0]else Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='nccu_published_table_mirror'if 'nccu-'in x[0]else 'fixed_original_archive')for x in P if x[3]and ('nccu-'in x[0]or x[0].startswith(bt[ballot]+'-'))]
  src += [dict(id=Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='official_direct_town_parent')for x in D if x[0].startswith(bt[ballot]+'-'+countyFrom[g]+'-')and x[3]]
  if ballot=='regional':
   src += [dict(id=Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='official_direct_village_return')for x in L if x[0].startswith(bt[ballot]+'-'+countyFrom[g]+'-')and x[3]]
   src += [dict(id='tv-votes',url=x[1],sha256=x[2],access='record',delivery='taiwanvotes_village_csv')for x in TV if x[3]and norm(contests[next(iter(ids))]['county_name_official']) in norm(x[0])]
  remaining=[dict(town=x['town'],district=x['district'],reason=x['reason'][0][0])for x in data['bad']if x['county']==c and x['ballot']==ballot];cov=dict(status='partial'if remaining or any(u.get('statisticsCoverage')for u in us)else 'complete',includedOriginalUnits=len(us),remainingTowns=remaining)
  sh=dict(schemaVersion=1,year=2002,nature='regular',electionDate='2002-01-26',office='council',ballot=ballot,countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=m),candidates=roster,units=us,coverageScope='council2002_checked_towns',coverage=cov,provenance=src,verification={'cec':{'status':'record','directTownParentsCrosschecked':True,'directVillageVotesCrosschecked':ballot=='regional'},'nccu':{'status':'record'},'taiwanvotes':{'status':'record'if ballot=='regional'else 'unchecked','villageVotesCrosschecked':ballot=='regional','villageCoverage':'available'if ballot=='regional'else 'not_listed_for_this_ballot'},'decision':'逐乡正式候选票、固定和直接D父项、正式选区原统计核对；区域票逐格固定和直接L、TaiwanVotes票闭合；平地山地TV无村里CSV，不称三源村里一致。原印--缺失保留，只有印实投等于印有效票时无效票推导0。TV原名异文只核同乡同区完整票向量，不作行政界推定。'})
  fn=f'assets/village-elections/2002-council-{ballot}/{co}.json';dump(F/fn,sh);n=sum(len(x['votes'])for x in us);ds['counties'].append(dict(code=co,name=c,file=fn,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len({x['townCode']for x in us})));ds['unitCount']+=len(us);ds['candidateVoteCells']+=n
  sc[ballot][co]={'coverage':cov,'units':{u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['townOfficial'],u['contestId'],u['districtCode'],m.get(u['id']),list(u['statistics'].values()),u['votes'],u['invalidVotesBasis'],u['derivedVoteZeros'],u.get('taiwanVotesOriginalVillageNameVariant'),u['originalTownKey'],u.get('statisticsCoverage'),u.get('missingStatisticsFields'),u.get('originalMissingStatisticsAsPrinted'),u['originalReportingKey'],u['originalReportingCode'],u['directCECOriginalVillageVotesCrosschecked']]for u in us},'variants':{x['id']:x['originalSourceNameVariant']for x in roster if 'originalSourceNameVariant'in x}}
  pins['ballots'][ballot][co]={'county':c,'rows':len(us),'n':len(m),'file':files.get(co),'hash':hh.get(co)};summary[ballot][co]={'units':len(us),'votes':n,'stats':sum(sum(v is not None for v in u['statistics'].values())for u in us),'maps':len(m)}
 M['datasets'].append(ds);print(ballot,ds['unitCount'],ds['candidateVoteCells'],sum(x['maps']for x in summary[ballot].values()),len(ds['counties']))
dump(F/'assets/village-elections/manifest.json',M);(F/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=F/'reports/research-handoffs/20261222-2002-county-council';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(sc,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(report/'registry-pins.json',pins);dump(report/'summary.json',summary);dump(report/'held-towns.json',data['bad']);dump(report/'name-variants.json',data['nameVariants'])
shutil.copyfile('materialize.py',report/'materialize.py')
