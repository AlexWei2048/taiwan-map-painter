import json,hashlib,collections as C
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
read=lambda p:json.load(open(p));dump=lambda p,x:Path(p).write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
report='reports/research-handoffs/20261223-2002-plains-taipei-taichung-preflight';proof=read(report+'/next-proof.json');p=Path('../plains2002');mf=read('assets/village-elections/manifest.json');g=read('assets/village-geography.json');base=read('assets/history-local-2002.json');local=read('assets/history-council-town-2002.json')
d=next(x for x in mf['datasets']if x['id']=='2002-council-plains');pinned=[];controls={}
for code,county,old in [('10001','台北县','001'),('10006','台中县','004')]:
 v=next(v for v in g['versions'] if v['version']=='atlas-segis-201101-2002-county-council-corroborated');gf=v['countyFiles'][code];gb=Path(gf).read_bytes();assert hashlib.sha256(gb).hexdigest()==v['renderSHA256ByCounty'][code];gfmap={x['id']:x for x in json.loads(gb)}
 p0='assets/village-elections/2002-council-mountain/'+code+'.json';p1='assets/village-elections/2002-township-regional/'+code+'.json';other=read(p0);town=read(p1);oi={(u['townCode'],u['nameOfficial']):u for u in other['units']};ti={(u['townCode'],u['nameOfficial']):u for u in town['units']};maps={(a,b):[mid,i,j]for a,b,mid,i,j in proof['mapScope'][code]['mapLinks']};assert len(maps)==(234 if code=='10001' else 147)
 dates=[x for x in base['contests'] if x['county_name']==county and x['office'] if False] if False else [x for x in base['contests'] if x['county_name']==county and x['election_id']=='2002-council' and x['electorate']=='plains'];assert len(dates)==1
 q=dates[0];cid=q['contest_id'];roster={str(int(c['ballot_number'])):c for c in base['candidacies'] if c['contest_id']==cid};cand=[]
 for no,c in sorted(roster.items(),key=lambda a:int(a[0])):cand.append(dict(id=c['candidacy_id'],number=c['ballot_number'],name=c['candidate_name'],nameOfficial=c['candidate_name_official'],party=c['party_name'],candidacyRef=c['candidacy_id'],officialElected=c['elected_official'],contestId=cid,districtCode=str(q['district_number']),gender=c['gender'],incumbent=c['incumbent_at_election']))
 allrows=[a for a in proof['good'] if a['countyCode']==code];assert len(allrows)==(29 if code=='10001' else 21);assert {(a['townCode'],u['nameOfficial']) for a in allrows for u in a['units']}==set(oi)
 dp=read(p/(old+'-D-profiles.json'));dt=read(p/(old+'-D-tickets.json'));key=lambda x:tuple(x[y]for y in ['prv_code','city_code','area_code','dept_code','li_code']);D={key(x):x for rs in dp.values()for x in rs};DV=C.defaultdict(dict)
 for rs in dt.values():
  for x in rs:DV[key(x)][str(x['cand_no'])]=x['ticket_num']
 us=[];ref={};cert={};parents={}
 for a in allrows:
  tc=a['townCode'];pk=a['code'];z=D[tuple(pk)];v0=DV[tuple(pk)];parents[tc]={'code':pk,'town':a['town'],'townOfficial':a['townOfficial'],'stats':[z[k]for k in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']],'votes':v0}
  for r in a['units']:
   n=r['nameOfficial'];o=oi[tc,n];uid=':'.join(pk[:4])+':'+hashlib.sha256(n.encode()).hexdigest()[:14];stats=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats']));vs=[[roster[no]['candidacy_id'],x]for no,x in sorted(r['votes'].items(),key=lambda z:int(z[0]))]
   u=dict(id=uid,county=county,countyOfficial=q['county_name_official'],countyCode=code,town=a['town'],townOfficial=a['townOfficial'],townCode=tc,name=o['name'],nameOfficial=n,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=pk,originalCECRISTownCode=tc,districtCode=str(q['district_number']),contestId=cid,unitType='village',memberSourceCodes=[],statistics=stats,votes=vs,sourceGrain='nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis='derived_from_printed_cast_minus_valid'if r['derivedInvalidZero'] else 'printed',derivedVoteZeros=r['derivedVoteZeros'],directCECOriginalVillageVotesCrosschecked=False)
   if None in r['stats']:u.update(statisticsCoverage='partial_original',originalMissingStatisticsAsPrinted='--',missingStatisticsFields=[k for k,x in stats.items()if x is None])
   m=maps.get((tc,n));mid=None
   if m:
    mid,i,j=m;assert o['id']==i and ti[tc,n]['id']==j and other['historicalReferenceScope']['unitCodes'][i]==mid and town['historicalReferenceScope']['unitCodes'][j]==mid
    f=gfmap[mid];assert f['nameOfficial']==n and f['townId']==tc and f['d'];ref[uid]=mid;u['historicalHouseholdVillageCode']=mid;u['historicalHouseholdVillageCodeEvidence']='2002同日山地议员与乡镇市长原名、乡镇码及2011历史参考代码同一；非当届法定边界。'
   cert[uid]=[n,tc,a['town'],a['townOfficial'],cid,str(q['district_number']),mid,r['stats'],vs,pk,u['invalidVotesBasis'],u['derivedVoteZeros'],u.get('missingStatisticsFields'),o['id'],m[2] if m else None];us.append(u)
 assert len(us)==len(cert)==proof['mapScope'][code]['rows'] and len(ref)==len(maps)
 src=[]
 for n,url,hash0,size in proof['sourcePins']:
  if size and (n.startswith('nccu') or n.startswith('平原') or n.startswith(old+'-')):
   src.append(dict(id='nccu-votes'if n=='nccu-votes.csv' else 'nccu-stats'if n=='nccu-stats.csv' else n,url=url,sha256=hash0,access='record',delivery='nccu_published_table_mirror'if n.startswith('nccu')else'fixed_original_archive'if n.startswith('平原') else 'official_direct_town_or_constituency_parent'))
 variant=proof['districtVariants'][code];variant['decision']='直选逐人及乡级直接D总计和正式原判断闭合；直接A原印四项差1而候选票和不闭合，保留原A不覆盖，非重票。'
 cov=dict(status='partial',includedOriginalUnits=len(us),remainingTowns=[]); shard=dict(schemaVersion=1,year=2002,nature='regular',electionDate='2002-01-26',office='council',ballot='plains',countyCode=code,county=county,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=v['version'],date=v['date'],unitCodes=ref),candidates=cand,units=us,coverageScope='council2002_checked_towns',coverage=cov,sourceDistrictVariant=variant,provenance=src,verification={'cec':{'status':'record','directTownParentsCrosschecked':True,'directVillageVotesCrosschecked':False},'nccu':{'status':'record'},'taiwanvotes':{'status':'unchecked','villageCoverage':'not_listed_for_this_ballot','villageVotesCrosschecked':False},'decision':'政大村里原表逐乡核固定/直接D、正式候选票及县级完整范围。固定与直接A相差1的原印统计和逐人票和不闭合，保留原版及正式现值，不宣称原始三源村里一致。原印--保留，只有实投和有效原印相等才推导无效0；有效未知村不着色。'})
 path='assets/village-elections/2002-council-plains/'+code+'.json';dump(path,shard); assert not any(x['code']==code for x in d['counties']);d['counties'].append(dict(code=code,name=county,file=path,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len(allrows)));d['unitCount']+=len(us);d['candidateVoteCells']+=sum(len(u['votes'])for u in us);controls[code]=dict(county=county,cid=cid,units=cert,parents=parents,mapFile=gf,mapHash=v['renderSHA256ByCounty'][code],coverage=cov,sourcePins=src,sourceDistrictVariant=variant)
 print(county,len(us),sum(len(u['votes'])for u in us),sum(sum(v is not None for v in u['statistics'].values())for u in us),len(ref))
d['counties'].sort(key=lambda v:v['code']);d['coverage']['includedCounties']=len(d['counties']);d['coverage']['scope']+=' 台北县及台中县平地票原CEC A统计各1票异文保留；逐人总票、正式现值及直接D闭合，未补齐无效票原印缺栏。';dump('assets/village-elections/manifest.json',mf);dump(report+'/materialized-proof.json',controls)
