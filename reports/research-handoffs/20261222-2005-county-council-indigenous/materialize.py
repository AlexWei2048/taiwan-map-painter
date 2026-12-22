import json,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(str(x)).replace('臺','台').strip()
R=Path('/tmp/islnext/main');F=Path('candidate');source=Path('/tmp/isl2005council');M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions']if x['version']=='atlas-segis-201101-2005-county-mayor-corroborated')
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
data=json.load(open('preflight.json'));map0=json.load(open('map-preflight.json'));H=json.load(open(R/'assets/history-local-2005.json'));cs=C.defaultdict(dict);contests={x['contest_id']:x for x in H['contests']if x['election_id']=='2005-council'and x['election_date']=='2005-12-03'}
for x in H['candidacies']:
 if x['contest_id']in contests:cs[x['contest_id']][str(int(x['ballot_number']))]=x
aliases={a[0]:a[1]for a in data['nameVariants']};b=C.defaultdict(list);mp=C.defaultdict(dict);countyFrom={};parents={};st=['registered_voters','ballots_cast','valid_votes','invalid_votes'];bt={'plains':'平原','mountain':'山原'};rawparents={};rawvotes=C.defaultdict(dict)
for ballot,ball in bt.items():
 for f in source.glob(ball+'-*-profiles-D.json'):
  for rr in json.load(open(f)).values():
   for x in rr:rawparents[ballot,tuple(x[k]for k in ['prv_code','city_code','area_code','dept_code','li_code'])]=[x[k]for k in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
 for f in source.glob(ball+'-*-tickets-D.json'):
  for rr in json.load(open(f)).values():
   for x in rr:rawvotes[ballot,tuple(x[k]for k in ['prv_code','city_code','area_code','dept_code','li_code'])][str(int(x['cand_no']))]=x['ticket_num']
for t in data['good']:
 ballot=t['ballot'];k=ballot+'|'+t['contestId']+'|'+t['townCode'];raw=t['code'];co,tc=map0['scopes'].get(k,[t['countyCode'],t['townCode']]);assert len(co)==5
 if tc.endswith('000') and not tc.startswith('source:'):tc='source:'+':'.join(raw[:4])
 c=t['county'];q=contests[t['contestId']];g=(ballot,co);countyFrom[g]=''.join(raw[:2]);roster=cs[t['contestId']]
 kk=ballot+'|'+t['contestId']+'|'+tc;parents[kk]=dict(town=t['town'],code=raw,stats=rawparents[ballot,tuple(raw)],votes=rawvotes[ballot,tuple(raw)])
 for v in t['units']:
  name=v['nameOfficial'];uid=':'.join(raw[:4])+':'+hashlib.sha256(name.encode()).hexdigest()[:14];votes=[[roster[no]['candidacy_id'],cnt]for no,cnt in sorted(v['votes'].items(),key=lambda a:int(a[0]))]
  stats=dict(zip(st,v['stats']));row=dict(id=uid,county=c,countyOfficial=q['county_name_official'],countyCode=co,town=t['town'],townOfficial=t['townOfficial'],townCode=tc,name=norm(name),nameOfficial=name,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalCECRISTownCode=t['townCode'],originalTownKey=raw,districtCode=str(t['districtCode']),contestId=t['contestId'],unitType='village',memberSourceCodes=[],statistics=stats,votes=votes,sourceGrain='nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis='derived_from_printed_cast_minus_valid'if v['derivedInvalidZero']else 'printed',derivedVoteZeros=v['derivedVoteZeros'])
  if None in v['stats']:row.update(statisticsCoverage='partial_original',originalMissingStatisticsAsPrinted='--',missingStatisticsFields=[k0 for k0,val in stats.items()if val is None])
  code=map0['maps'].get(k+'|'+name)
  if code:assert code.startswith(tc);mp[g][uid]=code;row['historicalHouseholdVillageCode']=code;row['historicalHouseholdVillageCodeEvidence']='2005-12-03同日县市长原乡镇名册与直接D官方RIS代码及全部原村里名一致；既有2011历史参考，非当届法定边界，未移用别票种票数'
  b[g].append(row)
ver='atlas-segis-201101-2005-county-council-indigenous-corroborated';files={co:prior['countyFiles'][co]for ballot,co in b if mp[ballot,co]};hh={co:prior['renderSHA256ByCounty'][co]for co in files};h=hashlib.sha256(''.join(hh[co]for co in sorted(hh)).encode()).hexdigest()
G['versions'].append(dict(version=ver,date='2011-01-01',datePrecision='month',displayDate='2011-01（2005县市议员少数民族历史参考）',available=True,status='historical_reference',electionScope={'2005-12-03':{'council':['plains','mountain']}},countyFiles=files,sha256=h,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='同日县市长完整原乡镇、RIS码及逐村原名一致，仅参考，不认证当届法定边界。'))
sc={};pins={'versionHash':h,'ballots':{}};summary={};P=json.load(open(source/'pins.json'));D=json.load(open(source/'direct-pins.json'));TV=json.load(open(source/'tv-pins.json'))
for ballot in bt:
 ds=dict(id='2005-council-'+ballot,year=2005,office='council',ballot=ballot,counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=len({x['county_name']for x in contests.values()if x['electorate']==ballot}),includedCounties=len({co for b0,co in b if b0==ballot}),status='partial',scope='2005-12-03少数民族县市议员；政大村里原票、原有统计及固定/直接中选会乡镇、正式选区父项核验，原印--不填0，未闭合范围待核'))
 sc[ballot]={};pins['ballots'][ballot]={};summary[ballot]={}
 for (b0,co),us in sorted(b.items()):
  if b0!=ballot:continue
  g=(b0,co);c=us[0]['county'];ids=set(u['contestId']for u in us);roster=[]
  for k in sorted(ids):
   for no,x in sorted(cs[k].items(),key=lambda z:int(z[0])):
    a=dict(id=x['candidacy_id'],number=x['ballot_number'],name=norm(x['candidate_name']),nameOfficial=x['candidate_name_official'],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=k,districtCode=str(contests[k]['district_number']),gender=x['gender'],incumbent=x['incumbent_at_election'])
    if a['id']in aliases:a['originalSourceNameVariant']=aliases[a['id']]
    roster.append(a)
  src=[dict(id='nccu-votes'if 'nccu-votes'in a[0]else 'nccu-stats'if 'nccu-stats'in a[0]else Path(a[0]).stem,url=a[1],sha256=a[2],access='record',delivery='fixed_source_mirror')for a in P if a[3]and ('nccu-'in a[0]or a[0].startswith(bt[ballot]+'-'))]
  src += [dict(id=Path(a[0]).stem,url=a[1],sha256=a[2],access='record',delivery='official_direct_aggregate')for a in D if a[0].startswith(bt[ballot]+'-'+countyFrom[g]+'-')and a[3]]
  remaining=[dict(town=x['town'],district=x['district'],reason=x['reason'])for x in data['bad']if x['county']==c and x['ballot']==ballot]
  cov=dict(status='partial'if remaining or any(u.get('statisticsCoverage')for u in us)else 'complete',includedOriginalUnits=len(us),remainingTowns=remaining)
  sh=dict(schemaVersion=1,year=2005,nature='regular',electionDate='2005-12-03',office='council',ballot=ballot,countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=mp[g]),candidates=roster,units=us,coverageScope='council2005_indigenous_nccu_checked_towns',coverage=cov,provenance=src,verification={'cec':{'status':'record','directTownParentsCrosschecked':True,'directVillageTables':'not_available'},'nccu':{'status':'record'},'taiwanvotes':{'status':'unchecked','villageCoverage':'not_listed_for_this_ballot'},'decision':'政大完整候选票逐乡与中选会固定电子档及直接D原父项、正式乡镇票与选区四统计闭合；每个已知投票统计不超父项，全部印出才等于父项；未印--原样留空，完整候选票独立核验。TaiwanVotes下载未提供本两票种村里票，不能称三源村里一致。参考关联仅同日原乡镇代码与完整村里名册闭合，不当当届法定边界。'})
  fn=f'assets/village-elections/2005-council-{ballot}/{co}.json';dump(F/fn,sh);n=sum(len(u['votes'])for u in us);ds['counties'].append(dict(code=co,name=c,file=fn,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len({u['townCode']for u in us})));ds['unitCount']+=len(us);ds['candidateVoteCells']+=n
  sc[ballot][co]={'coverage':cov,'units':{u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['townOfficial'],u['contestId'],u['districtCode'],mp[g].get(u['id']),list(u['statistics'].values()),u['votes'],u['invalidVotesBasis'],u['derivedVoteZeros'],None,u['originalTownKey'],u.get('statisticsCoverage'),u.get('missingStatisticsFields'),u.get('originalMissingStatisticsAsPrinted'),u['originalCECRISTownCode']]for u in us},'variants':{x['id']:x['originalSourceNameVariant']for x in roster if 'originalSourceNameVariant'in x}}
  pins['ballots'][ballot][co]={'county':c,'rows':len(us),'n':len(mp[g]),'file':files.get(co),'hash':hh.get(co)};summary[ballot][co]={'units':len(us),'votes':n,'stats':sum(sum(v is not None for v in u['statistics'].values())for u in us),'maps':len(mp[g])}
 M['datasets'].append(ds);print(ballot,ds['unitCount'],ds['candidateVoteCells'],sum(x['maps']for x in summary[ballot].values()),len(ds['counties']))
dump(F/'assets/village-elections/manifest.json',M);(F/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=F/'reports/research-handoffs/20261222-2005-county-council-indigenous';report.mkdir(parents=True,exist_ok=True)
for name,obj in [('scope-index.json',sc),('town-parents.json',parents)]:(report/(name+'.gz')).write_bytes(gzip.compress(json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
dump(report/'registry-pins.json',pins);dump(report/'summary.json',summary);dump(report/'held-towns.json',data['bad']);dump(report/'name-variants.json',data['nameVariants'])
for f in ['preflight.py','map-preflight.py','materialize.py']:shutil.copyfile(f,report/f)
