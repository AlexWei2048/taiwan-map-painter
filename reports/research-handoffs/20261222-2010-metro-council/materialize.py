from pathlib import Path
from opencc import OpenCC
import collections as C,os,json,hashlib,shutil
cc=OpenCC('t2s');root=Path(os.environ['ISLAND_ROOT']);src=Path(__file__).parent;load=lambda p:json.loads(Path(p).read_text())
def write(p,x,pretty=False):p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,indent=2 if pretty else None,separators=None if pretty else (',',':'))+'\n')
H=load(root/'assets/history-local-2010.json');P=load(src/'preflight.json');N=load(src/'nccu-city-check.json');Q=load(src/'map-preflight.json');M=load(root/'assets/village-elections/manifest.json');G=load(root/'assets/village-geography.json')
A={x['contest_id']:x for x in H['contests']};Cands=C.defaultdict(dict)
for x in H['candidacies']:Cands[x['contest_id']][str(int(x['ballot_number']))]=x
src_index={(a,b,k):(u,h,n) for a,b,k,u,h,n in load(src/'sources.json')}
tv_index={(a,b):(u,h,n) for a,b,u,h,n in load(src.parent/'2010-metro-mayor/tv-results-index.json') if b!='mayor'}
archives=C.defaultdict(list)
for v in load(src/'archive-index.json'):assert 'error' not in v;archives[v['ballot']].append(v)
codes={'01000':'63000','02000':'65000','03000':'66000','04000':'67000','05000':'64000'}
ver='atlas-segis-201101-five-metro-council-corroborated';pr=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-five-metro-mayor-corroborated');v=dict(pr,version=ver,displayDate='2011-01（改制后议员历史参考）',electionScope={'2010-11-27':{'council':['regional','plains','mountain']}})
scope={};summ={};maps={};dsets={}
for key,q in P.items():
 old,b=key.split('-');c=codes[old];city=q['city'];mk=c+'-'+b;g=Q[key]
 assert not any(q[f] for f in ['archiveMissingVotes','archiveExtraVotes','archiveMissingStats','archiveExtraStats','archiveVoteDiff','archiveStatsDiff','archiveNameDiff','tvDiff','tvExtra','rosterDiff','issues'])
 assert q['tvExact']==q['votes']
 d=dsets.setdefault(b,dict(id='2010-council-'+b,year=2010,office='council',ballot=b,counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,parentChecks=0,sourceFiles=[],coverage=dict(status='partial',expectedCounties=5,includedCounties=5,scope='2010五直辖市议员当届原村里票表及2011-01历史参考地图，边界及独立村里代码尚不判定完整。')))
 rows=[];mapids={};held=[];sc={};zero=0
 for key2,r in q['rows'].items():
  oc,dc,tc,vc=key2.split(':');i=r['contestId'];id=':'.join([oc[:2],oc[2:],dc,tc,vc]);townCode=r['townCode'];town=cc.convert(r['townOfficial']);official=r['nameOfficial']
  if c=='64000' and townCode=='64000000' and r['townOfficial']=='那瑪夏區':townCode='64000380'
  assert set(r['votes'])==set(Cands[i])
  u=dict(id=id,county=city,countyOfficial=A[i]['county_name_official'],countyCode=c,town=town,townOfficial=r['townOfficial'],townCode=townCode,name=cc.convert(official),nameOfficial=official,sourceCode=None,originalReportingCode=vc,originalReportingKey=key2,districtCode=dc,contestId=i,unitType='village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats'])),votes=[[Cands[i][n]['candidacy_id'],vote] for n,vote in sorted(r['votes'].items(),key=lambda a:int(a[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  if key2 in g['mapped']:
   gid,tcode,mayor_key=g['mapped'][key2];assert tcode==townCode;mapids[id]=gid;u['referenceMayorReportingKey']=mayor_key
  else:assert key2 in g['held'];held.append(id)
  zero+=r['stats'][2]==0;rows.append(u);sc[id]=[official,townCode,'village',None,town,i,dc,key2,mapids.get(id),u.get('referenceMayorReportingKey')]
 candidates=[]
 for i in sorted({u['contestId'] for u in rows}):
  for n,x in sorted(Cands[i].items(),key=lambda v:int(v[0])):
   candidates.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=n,name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
 prov=[]
 for t,delivery in [('tickets','official_public_direct_village_candidate_votes'),('profiles','official_public_direct_village_voting_statistics')]:
  url,h,n=src_index[old,b,t];prov.append(dict(url=url,sha256=h,access='record',delivery=delivery))
 prov.append(dict(url=archives[b][0]['url'],sha256=archives[b][0]['sha256'],access='record',delivery='official_electronic_source_mirror_hash_pinned',members=archives[b],sameSourceFamilyAsCEC=True))
 url,h,n=tv_index[old,b];prov.append(dict(url=url,sha256=h,access='record',delivery='same_source_family_crosscheck',sameSourceFamilyAsCEC=True))
 prov.append(dict(url=N['url'],access='record',delivery='indexed_official_city_all_ballot_summary_corroboration',note='全市三票种四统计、候选人数、当选人数核对；不是村里级独立票表。'))
 fn=f'assets/village-elections/2010-council-{b}/{c}.json'
 verify=dict(cec={'status':'record','directArchiveVoteCellsExact':q['votes'],'directArchiveStatisticsRowsExact':q['units']},taiwanvotes={'status':'record','sameSourceFamilyAsCEC':True,'exactRawLabelsVoteCells':q['votes'],'catalogCycle':'2009/10'},nccu={'status':'city_all_three_ballots_totals_verified_not_checked_at_village'},formalChecks=q['formalChecks']+q['townChecks'],decision='每个票种当届中选会直接原票及四统计与固定电子原表完全一致；TaiwanVotes公开目录2009/10原票逐格一致，正式选区和乡镇票项闭合。历史2011-01参考图由同日市长原票的官方改制对应和图形验收复用，按该票种原直接报告明确区、村里和选区独立对应；不以图形推断选区范围，不将历史参考作当届法定界。')
 write(root/fn,dict(schemaVersion=1,year=2010,nature='regular',electionDate='2010-11-27',office='council',ballot=b,countyCode=c,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=mapids),candidates=candidates,units=rows,provenance=prov,verification=verify))
 d['counties'].append(dict(code=c,name=city,file=fn,units=len(rows),villages=len(rows),combined=0,unresolved=0,towns=len(set(u['townCode'] for u in rows))))
 d['unitCount']+=len(rows);d['candidateVoteCells']+=q['votes'];d['parentChecks']+=q['formalChecks']+q['townChecks'];d['sourceFiles']+=prov
 scope[mk]=sc;summ[mk]=dict(units=len(rows),votes=q['votes'],statistics=q['statistics'],formalChecks=q['formalChecks'],townChecks=q['townChecks'],maps=len(mapids),held=len(held),zeroValid=zero)
 maps[mk]=dict(county=city,rows=len(rows),n=len(mapids),held=held,file=pr['countyFiles'][c],hash=pr['renderSHA256ByCounty'][c])
M['datasets'].extend(dsets.values());G['versions'].append(v)
write(root/'assets/village-elections/manifest.json',M);write(root/'assets/village-geography.json',G,True);write(src/'scope-index.json',scope);write(src/'summary.json',summ,True);write(src/'registry-pins.json',{'combinedHash':pr['sha256'],'scopes':maps},True)
print('total',{k:sum(x[k] for x in summ.values()) for k in ['units','votes','statistics','formalChecks','townChecks','maps','held','zeroValid']})
