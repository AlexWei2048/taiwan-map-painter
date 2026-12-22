from pathlib import Path
from opencc import OpenCC
import collections as C,os,json
cc=OpenCC('t2s');root=Path(os.environ['ISLAND_ROOT']);src=Path(__file__).parent;load=lambda p:json.loads(Path(p).read_text())
def write(p,x,pretty=False):p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,indent=2 if pretty else None,separators=None if pretty else (',',':'))+'\n')
H=load(root/'assets/history-local-2009.json');P=load(src/'preflight.json');N=load(src/'nccu-check.json');Q=load(src/'map-preflight.json');M=load(root/'assets/village-elections/manifest.json');G=load(root/'assets/village-geography.json')
A={x['contest_id']:x for x in H['contests']};Cands=C.defaultdict(dict)
for x in H['candidacies']:Cands[x['contest_id']][str(int(x['ballot_number']))]=x
src_index={(a,b,k):(u,h,n) for a,b,k,u,h,n in load(src/'sources.json')}
town_index={(a,b):(u,h,n) for a,b,k,u,h,n in load(src/'town-source-index.json')}
archives=C.defaultdict(list)
for v in load(src/'archive-index.json'):assert 'error' not in v;archives[v['ballot']].append(v)
ver='atlas-segis-201101-2009-county-council-corroborated';pr=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2009-county-mayor-corroborated');v=dict(pr,version=ver,displayDate='2011-01（2009县市议员历史参考）',electionScope={'2009-12-05':{'council':['regional','plains','mountain']}})
scope={};summ={};maps={};dsets={}
for key,q in P.items():
 c,b=key.split('-');city=q['city'];mk=c+'-'+b;g=Q[key]
 assert not any(q[f] for f in ['archiveMissingVotes','archiveExtraVotes','archiveMissingStats','archiveExtraStats','archiveVoteDiff','archiveStatsDiff','archiveNameDiff','tvDiff','tvExtra','rosterDiff','issues'])
 assert q['tvExact']==q['votes']
 exp=17 if b=='regional' else 9
 d=dsets.setdefault(b,dict(id='2009-council-'+b,year=2009,office='council',ballot=b,counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,parentChecks=0,sourceFiles=[],coverage=dict(status='partial',expectedCounties=exp,includedCounties=exp,scope='2009县市议员当届原村里票表及2011-01历史参考地图，边界及独立村里代码尚不判定完整。')))
 rows=[];mapids={};held=[];sc={};zero=0
 for key2,r in q['rows'].items():
  oc,dc,tc,vc=key2.split(':');i=r['contestId'];id=':'.join([oc[:2],oc[2:],dc,tc,vc]);townCode=r['townCode'];town='乌丘乡' if c=='09020' and r['townOfficial']=='烏坵鄉' else cc.convert(r['townOfficial']);official=r['nameOfficial']
  assert set(r['votes'])==set(Cands[i])
  u=dict(id=id,county=city,countyOfficial=A[i]['county_name_official'],countyCode=c,town=town,townOfficial=r['townOfficial'],townCode=townCode,name=cc.convert(official),nameOfficial=official,sourceCode=None,originalReportingCode=vc,originalReportingKey=key2,archiveReportingKey=r['archiveReportingKey'],districtCode=dc,contestId=i,unitType='village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats'])),votes=[[Cands[i][n]['candidacy_id'],vote] for n,vote in sorted(r['votes'].items(),key=lambda a:int(a[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  if r['sourceTownOfficial']!=r['townOfficial']:u['sourceTownOfficial']=r['sourceTownOfficial'];u['townNameEvidence']={'basis':'same ballot code 10007060, current direct ordinary and mayor D profiles and pinned archive print 福興鄉, original minority source 褔興鄉 preserved','noBoundaryInference':True}
  if 'statisticsEvidence' in r:
   u['originalElectronicStats']=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['originalElectronicStats']));u['statisticsEvidence']=r['statisticsEvidence']
  if key2 in g['mapped']:
   gid,tcode,mayor_key=g['mapped'][key2];assert tcode==townCode;mapids[id]=gid;u['referenceMayorReportingKey']=mayor_key
  else:assert key2 in g['held'];held.append(id)
  zero+=r['stats'][2]==0;rows.append(u);sc[id]=[official,townCode,'village',None,town,i,dc,key2,mapids.get(id),u.get('referenceMayorReportingKey'),r['archiveReportingKey']]
 candidates=[]
 for i in sorted({u['contestId'] for u in rows}):
  for n,x in sorted(Cands[i].items(),key=lambda v:int(v[0])):
   candidates.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=n,name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
 prov=[]
 for t,delivery in [('tickets','official_public_direct_village_candidate_votes'),('profiles','official_public_direct_village_voting_statistics')]:
  url,h,n=src_index[c,b,t];prov.append(dict(url=url,sha256=h,access='record',delivery=delivery))
 url,h,n=town_index[c,b];prov.append(dict(url=url,sha256=h,access='record',delivery='official_direct_town_code_scope'))
 prov.append(dict(url=archives[b][0]['url'],sha256=archives[b][0]['sha256'],access='record',delivery='official_electronic_source_mirror_hash_pinned',members=archives[b],sameSourceFamilyAsCEC=True))
 url,h,n=src_index[c,b,'tv'];prov.append(dict(url=url,sha256=h,access='record',delivery='same_source_family_crosscheck',sameSourceFamilyAsCEC=True))
 prov.append(dict(url=N['url'],access='record',delivery='indexed_official_county_all_ballot_party_corroboration',physicalPages=[1],note='80县市明确有效票和党票字段；非村里级独立票表。'))
 if c=='10004' and b=='regional':
  ev=rows[[u['nameOfficial'] for u in rows].index('新崙里')]['statisticsEvidence'];prov.append(dict(url=ev['url'],sha256=ev['sha256'],access='record',delivery='printed_official_precinct_rows_aggregate_to_named_village_statistics',physicalPages=[1,3,5,7]))
 fn=f'assets/village-elections/2009-council-{b}/{c}.json'
 verify=dict(cec={'status':'record','directArchiveVoteCellsExact':q['votes'],'directArchiveStatisticsRowsExact':q['units'],'printedStatisticsCorrectedRows':len(q.get('printedStatisticsCorrections',[]))},taiwanvotes={'status':'record','sameSourceFamilyAsCEC':True,'exactRawLabelsVoteCells':q['votes'],'catalogCycle':'2009/10'},nccu={'status':'county_all_three_ballots_named_party_totals_verified_not_checked_at_village'},formalChecks=q['formalChecks']+q['townChecks'],decision='当届CEC直接与固定电子原表和TaiwanVotes得票逐格一致，正式选区和乡镇票项闭合。新竹竹北两里原电子四统计彼此错分，按官方投开票所原表明确村里名、77所逐项复算始正，两里合计与县乡正式数不变；旧电子值保留。彰化平地褔興乡原字形按同码官方资料确定福興，原名保留。历史2011-01参考图复用同日市长官档及已隔离变更，独立按本票种明确村里名称、行政区与选区对账，不以图形推定选区范围。')
 write(root/fn,dict(schemaVersion=1,year=2009,nature='regular',electionDate='2009-12-05',office='council',ballot=b,countyCode=c,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=mapids),candidates=candidates,units=rows,provenance=prov,verification=verify))
 d['counties'].append(dict(code=c,name=city,file=fn,units=len(rows),villages=len(rows),combined=0,unresolved=0,towns=len(set(u['townCode'] for u in rows))))
 d['unitCount']+=len(rows);d['candidateVoteCells']+=q['votes'];d['parentChecks']+=q['formalChecks']+q['townChecks'];d['sourceFiles']+=prov
 scope[mk]=sc;summ[mk]=dict(units=len(rows),votes=q['votes'],statistics=q['statistics'],formalChecks=q['formalChecks'],townChecks=q['townChecks'],maps=len(mapids),held=len(held),zeroValid=zero)
 maps[mk]=dict(county=city,rows=len(rows),n=len(mapids),held=held,file=pr['countyFiles'].get(c),hash=pr['renderSHA256ByCounty'].get(c))
M['datasets'].extend(dsets.values());G['versions'].append(v)
write(root/'assets/village-elections/manifest.json',M);write(root/'assets/village-geography.json',G,True);write(src/'scope-index.json',scope);write(src/'summary.json',summ,True);write(src/'registry-pins.json',{'combinedHash':pr['sha256'],'scopes':maps},True)
print('total',{k:sum(x[k] for x in summ.values()) for k in ['units','votes','statistics','formalChecks','townChecks','maps','held','zeroValid']})
