import json,hashlib,sys,collections as C
from pathlib import Path
repo,proof,run=map(Path,sys.argv[1:4]);load=lambda p:json.loads((repo/p).read_text())
def put(p,v):
 p=repo/p;p.parent.mkdir(parents=True,exist_ok=True)
 if p.exists():p.unlink()
 p.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n')
e=json.loads((run/'correction-evidence.json').read_text());r=json.loads((proof/'65000-council-regional.json').read_text());prior=json.loads((proof/'evidence.json').read_text());c='65000';city='新北市'
assert e['comparisons']['differentRows']==1 and e['nccu']['districtVillageRowsExact']==126 and e['taiwanVotes']['exactCandidateVoteCells']==13301 and e['formalNotice']['districtVotes']==16532
assert e['comparisons']['otherVoteCellsExact']==13300 and e['comparisons']['otherStatisticCellsExact']==4126
assert r['totals']['units']==1032 and r['totals']['votes']==13301 and r['totals']['stats']==4128
ids=prior['historicalReference']['65000-regional']['matched'];assert len(ids)==1027
base=load('assets/village-elections/2018-mayor-regional/65000.json')
info={(u['townCode'],u['sourceCode'][-4:],u['nameOfficial']):u for u in base['units']}
history=load('assets/history-local-2018.json');cand=C.defaultdict(dict)
for x in history['candidacies']:cand[x['contest_id']][x['ballot_number']]=x
cs=[];rows=[];scope={}
for i in r['signedScope']:
 for x in sorted(cand[i].values(),key=lambda w:int(w['ballot_number'])):
  cs.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
for u in r['rows']:
 loc=info[u['townCode'],u['sourceVillage'],u['nameOfficial']]; i=f"2018-council:{city}:regional:第{int(u['district'])}选举区"
 assert set(u['votes'])==set(cand[i]) and not u['combined']; assert u['id'] not in ids or ids[u['id']]==base['historicalReferenceScope']['unitCodes'][loc['id']]
 row=dict(id=u['id'],county=city,countyOfficial=city,countyCode=c,town=loc['town'],townOfficial=loc['townOfficial'],townCode=u['townCode'],name=loc['name'],nameOfficial=u['nameOfficial'],sourceCode=u['townCode']+u['sourceVillage'],originalReportingCode=u['sourceVillage'],districtCode=u['district'],contestId=i,unitType='village',statistics=dict(zip(('registered_voters','ballots_cast','valid_votes','invalid_votes'),u['stats'])),votes=[[cand[i][n]['candidacy_id'],u['votes'][n]] for n in sorted(u['votes'],key=int)],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
 rows.append(row);scope[u['id']]=[u['nameOfficial'],u['townCode'],u['district']]
assert len(rows)==1032==len(scope);a=next(u for u in rows if u['id']==e['scope']['unitId']);assert [next(v for x,v in a['votes']if x.endswith(':18')),a['statistics']['ballots_cast'],a['statistics']['valid_votes']]==[52,570,562]
proofPath='reports/research-handoffs/20261222-newtaipei-2018-regional-adjudication/correction-evidence.json'
sources=[dict(url='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip',sha256=e['publishedElectronic']['archiveSHA256'],access='record',delivery='official_structured_village_as_published',members=[dict(path=f'votedata/votedata/voteData/2018-107年地方公職人員選舉/直轄市區域議員/{f}',sha256=h) for f,h in r['hashes'].items()]),dict(url=e['earlyPrinted']['form4URL'],sha256=e['earlyPrinted']['form4SHA256'],access='record',delivery='official_printed_original_one_later_adjusted_row',physicalPages=list(range(38,178))),dict(url=e['earlyPrinted']['form3URL'],sha256=e['earlyPrinted']['form3SHA256'],access='record',physicalPages=[147,148]),dict(url=e['earlyPrinted']['form2URL'],sha256=e['earlyPrinted']['form2SHA256'],access='record',physicalPages=[8,9]),dict(url=e['formalNotice']['url'],sha256=e['formalNotice']['sha256'],access='record',physicalPages=[1,5],noticeNumber=e['formalNotice']['number']),dict(url=e['nccu']['url'],sha256=e['nccu']['sha256'],access='record',scope='板橋區18號126里逐格相符'),dict(url=e['taiwanVotes']['url'],sha256=e['taiwanVotes']['sha256'],access='record',sameSourceFamilyAsCEC=True,scope='全縣13301票格相符')]
file='assets/village-elections/2018-council-regional/65000.json'; assert not (repo/file).exists()
put(file,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='council',ballot='regional',countyCode=c,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version='atlas-10711-two-city-council-corroborated',date='2018-11-30',unitCodes=ids),candidates=cs,units=rows,provenance=sources,verification=dict(cec={'status':'record','delivery':'official_electronic_original_and_later_stamped_announcement'},nccu={'status':'record','scope':'板橋區18號126村里'},taiwanvotes={'status':'record','scope':'13301票格','sameSourceFamilyAsCEC':True},formalChecks=r['totals']['formalChecks'],decision='同一原始票格的早印差异保存在证据；正式公布区级16,532与现版电子原始表吻合，政大126里和TaiwanVotes全票格交叉印证。不是已证实的法院验票。',sourceVariant=proofPath)))
m=load('assets/village-elections/manifest.json');d=next(x for x in m['datasets']if x['id']=='2018-council-regional');d['counties'].append(dict(code=c,name=city,file=file,units=1032,villages=1032,combined=0,unresolved=0,towns=len({u['townCode'] for u in rows})));d['unitCount']+=1032;d['candidateVoteCells']+=13301;d['parentChecks']+=474;d['coverage']['includedCounties']=len(d['counties']);d['sourceFiles']+=sources;d['coverage']['scope']='宜兰、新竹县、台北、新北、澎湖当届村里原表及经核历史参考，未声称当届法定边界；新北板桥早印差值另存证据。';put('assets/village-elections/manifest.json',m)
p='reports/research-handoffs/20261222-two-city-2018-council/scope-index.json';v=load(p);v['65000-council-regional']=scope;put(p,v)
put(proofPath,e)
print('New Taipei regional',len(rows),len(ids),r['totals'])
