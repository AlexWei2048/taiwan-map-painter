import json,csv,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
root=Path('/tmp/islnext/main');m=json.load(open(root/'assets/village-elections/manifest.json'));G=json.load(open(root/'assets/village-geography.json'));src=json.load(open('pingtung-aggregated.json'));raw=json.load(open('pingtung-replay.json'));pins=json.load(open('pingtung-direct-pins.json'));h=json.load(open(root/'assets/history-legislative-2004.json'));turn=json.load(open(root/'assets/history-legislative-turnout-2004.json'))['ballots']
version='atlas-segis-201101-2004-pingtung-indigenous-corroborated';geo='assets/village-history/2011-01-01/10013-2008-reference.json';gh=hashlib.sha256((root/geo).read_bytes()).hexdigest();vh=hashlib.sha256(gh.encode()).hexdigest();prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
G['versions'].append(dict(version=version,date='2011-01-01',datePrecision='month',displayDate='2011-01（2004年屏东少数民族民代历史参考）',available=True,status='historical_reference',electionScope={'2004-12-11':{'legislative':['plains','mountain']}},countyFiles={'10013':geo},sha256=vh,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty={'10013':gh},source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='同届官方区域村里原表与原住民票表原印村名及历史户政代码唯一匹配，复用已核2011参考图，不是当届法定界；合报及原名未定不拆不着色。'))
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
urls={'plains':'https://web.cec.gov.tw/api/file/6a00a6d1-4cc9-41fe-80e7-ea64d2812b68.pdf','mountain':'https://web.cec.gov.tw/api/file/d31be7b9-7366-493f-8592-4bd42a91c8e6.pdf'};scope={};summary={}
for b,z in src.items():
 c=next(a for a in h['contests'] if a['electorate']==b);r=[a for a in h['candidacies'] if a['contest_id']==c['contest_id']]
 archive={a[5]:a for a in csv.reader(open(b+'-elcand.csv',encoding='utf-8-sig'))};assert len(r)==len(archive)==9
 can={}
 for a in r:
  n=a['ballot_number'];o=archive[n];assert norm(o[6])==a['candidate_name'] and (o[14].strip()=='*')==a['elected_official']
  can[n]=dict(id=a['candidacy_id'],number=n,name=a['candidate_name'],nameOfficial=o[6],party=a['party_name'],candidacyRef=a['candidacy_id'],officialElected=a['elected_official'],listBallot=False,contestId=c['contest_id'],gender=a['gender'],incumbent=a['incumbent_at_election'])
 profiles={norm(a['area_name']):a for a in next(iter(json.load(open(b+'-03013-profiles-D.json')).values()))};votes=C.defaultdict(dict)
 for a in next(iter(json.load(open(b+'-03013-tickets-D.json')).values())):votes[norm(a['area_name'])][str(a['cand_no'])]=a['ticket_num']
 units=[];proof={};groups=C.defaultdict(list)
 for u in z['units']:
  stats=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats']));vs=[[can[str(i+1)]['id'],val] for i,val in enumerate(u['voteCells'])];uid=u['id'];row=dict(id=uid,county='屏东县',countyOfficial='屏東縣',countyCode='10013',town=u['town'],townOfficial=u['townOfficial'],townCode=u['townCode'],name=u['name'],nameOfficial=u['nameOfficial'],sourceCode=None,originalReportingCode=None,originalReportingKey=None,districtCode='01',contestId=c['contest_id'],unitType=u['unitType'],memberSourceCodes=[],statistics=stats,votes=vs,sourceGrain='official_printed_aggregate_from_explicit_village_labels',sourceId='printed-return',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceRows=u['sourceRows'],regionalOriginalUnit=u['regionalOriginalUnit'])
  if u['referenceCode']:row['historicalHouseholdVillageCode']=u['referenceCode'];row['historicalHouseholdVillageCodeEvidence']='已采用2004同届区域原表唯一原名对应与13版RIS稳定参考码，2011历史参考'
  units.append(row);groups[u['town']].append(row);proof[uid]=[u['nameOfficial'],u['town'],u['townCode'],u['unitType'],u['stats'],u['voteCells'],u['sourceRows'],u['regionalOriginalUnit'],u['referenceCode']]
 for t,rs in groups.items():
  p=profiles[t];pr=[p[k] for k in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']];a=[sum(u['statistics'][k] for u in rs) for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']];assert a==pr==turn[b]['town']['屏东县'][t]
  vv={str(i+1):sum(u['votes'][i][1] for u in rs) for i in range(9)};assert vv==votes[t]=={str(a['number']):a['votes'] for a in h['rows'] if a['electorate']==b and a['county']=='屏东县' and a['town']==t and a['level']=='town'}
 cover=dict(status='partial',sourceTowns=33,includedTowns=len(groups),remainingTowns=[norm(t) for t in z['remainingTowns']],unresolvedUnits=len(z['heldUnits']));p0=[dict(id='printed-return',url=urls[b],sha256=hashlib.sha256(Path('pingtung-'+b+'.pdf').read_bytes()).hexdigest(),delivery='official_original',access='record')]
 for pin in pins:
  if pin[0].startswith(b) and pin[-1]:p0.append(dict(id=pin[0],url=pin[1],sha256=pin[2],delivery='official_town_parent',access='record'))
 shard=dict(schemaVersion=1,year=2004,nature='regular',electionDate='2004-12-11',office='legislative',ballot=b,countyCode='10013',county='屏东县',mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=version,date='2011-01-01',unitCodes=z['maps']),candidates=list(can.values()),units=units,coverageScope='pingtung2004_indigenous_checked_printed_towns',coverage=cover,provenance=p0,verification=dict(cec=dict(status='record',directParentCrosschecked=True),nccu=dict(status='unchecked'),taiwanvotes=dict(status='village_missing_in_download'),decision='当届屏东县选委会原印报告的村里标签及逐所票；仅在原名范围明确时汇总，同届区域原表及中选会直接/固定电子乡级全部13字段对账。异文、合报或不完整范围保留为未定，不拆票。49/??未核统计仍留任务。2011历史参考仅限已核区域村里原名与稳定历史码。'.replace('49/??未核统计仍留任务。','未核乡镇统计仍留任务。')))
 key='2004-legislative-'+b;path='assets/village-elections/'+key+'/10013.json';dump(root/path,shard)
 entry=dict(code='10013',name='屏东县',file=path,units=len(units),villages=sum(u['unitType']=='village' for u in units),combined=sum(u['unitType']=='combined' for u in units),unresolved=sum(u['unitType']=='unresolved' for u in units),towns=len(groups))
 m['datasets'].append(dict(id=key,year=2004,office='legislative',ballot=b,counties=[entry],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=len(units),candidateVoteCells=len(units)*9,coverage=dict(expectedCounties=25,includedCounties=1,status='partial')))
 scope[b]={'units':proof,'coverage':cover,'maps':z['maps']};summary[b]={'units':len(units),'votes':len(units)*9,'statistics':len(units)*4,'maps':len(z['maps']),'coverage':cover};print(b,summary[b])
dump(root/'assets/village-elections/manifest.json',m);(root/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=root/'reports/research-handoffs/20261222-pingtung-2004-indigenous';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));(report/'original-row-replay.json.gz').write_bytes(gzip.compress(Path('pingtung-replay.json').read_bytes(),mtime=0))
for f in ['pingtung-replay-v2.py','aggregate.py','integrate.py','pingtung-direct-pins.json','pins-archive.json']:shutil.copyfile(f,report/f)
dump(report/'summary.json',summary);dump(report/'geometry-pin.json',dict(file=geo,hash=gh,versionHash=vh))
