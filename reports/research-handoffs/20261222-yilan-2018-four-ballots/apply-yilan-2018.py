from pathlib import Path
import sys,json,hashlib,collections as C
repo=Path(sys.argv[1]); rd=lambda p:json.loads((repo/p).read_text());wr=lambda p,d:(repo/p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
checked=Path('checked')
city='宜兰县'
T={u['townCode']:(u['town'],u['townOfficial']) for u in rd('assets/village-elections/2018-mayor-regional/10002.json')['units']}
known={u['sourceCode']:u for u in rd('assets/village-elections/2018-mayor-regional/10002.json')['units'] if u['unitType']=='village'}
H=rd('assets/history-local-2018.json')
P={i['contest_id']:i for i in H['contests'] if i['county_name']==city}
CAND=C.defaultdict(dict)
for a in H['candidacies']:
 if a['contest_id'] in P:CAND[a['contest_id']][a['ballot_number']]=a
F4=Path('county-form4.pdf'); identity=hashlib.sha256(F4.read_bytes()).hexdigest()
assert identity=='be41268da1027eee6f72b2c059c7898d4810f86e09b7b1e5204fd34413cbf93a'
rep=json.load(open('form4-crosscheck.json'))
manifest=rd('assets/village-elections/manifest.json')
official="https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip"
assert not any(x['id'].startswith(('2018-council-','2018-township-')) for x in manifest['datasets'])
summaries={}
for office,b,orig,pages in [('council','regional','縣市區域議員',[10,25]),('council','plains','縣市平原議員',[26,34]),('council','mountain','縣市山原議員',[35,43]),('township','regional','縣市鄉鎮市長',[44,56])]:
 key=office+'-'+b; a=json.loads((checked/(key+'.json')).read_text())
 assert rep[key]['missing']==rep[key]['differences']==[] and rep[key]['exactVotes']==a['totals']['votes'] and rep[key]['exactStats']==a['totals']['stats']
 d='2018-'+key
 cs=[];rows=[]
 for i in a['signedScope']:
  for n,x in sorted(CAND[i].items(),key=lambda p:int(p[0])):
   cs.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=n,name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
 for u in a['rows']:
  town,townOfficial=T[u['townCode']]
  i=f'2018-{office}:宜兰县:{b}:'+(f"第{int(u['district'])}选举区" if office=='council' else town)
  code=u['townCode']+u['sourceVillage']; ref=known.get(code)
  if not ref or ref['nameOfficial']!=u['nameOfficial']:raise ValueError((u,ref))
  assert set(CAND[i])==set(u['votes'])
  rows.append(dict(id=u['id'],county=city,countyOfficial='宜蘭縣',countyCode='10002',town=town,townOfficial=townOfficial,townCode=u['townCode'],name=ref['name'],nameOfficial=u['nameOfficial'],sourceCode=code,originalReportingCode=u['sourceVillage'],districtCode=u['district'],contestId=i,unitType='village',statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats'])),votes=[[CAND[i][n]['candidacy_id'],v] for n,v in sorted(u['votes'].items(),key=lambda p:int(p[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
 sources=[dict(url=official,sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path=f'votedata/votedata/voteData/2018-107年地方公職人員選舉/{orig}/{f}',sha256=h) for f,h in a['hashes'].items()]),dict(url='https://web.cec.gov.tw/api/file/eabd12cf-b780-4471-958c-41434ac208f9.pdf',sha256=identity,access='record',delivery='official_printed_original',physicalPages=list(range(pages[0],pages[-1]+1)))]
 f=f'assets/village-elections/{d}/10002.json';(repo/f).parent.mkdir(exist_ok=True)
 wr(f,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office=office,ballot=b,countyCode='10002',county=city,mapRenderable=False,candidates=cs,units=rows,provenance=sources,verification=dict(cec={'status':'record','delivery':'official_printed_and_electronic_original_match'},nccu={'status':'not_checked_at_village'},taiwanvotes={'status':'checked_for_applicable_town_parent'},decision='中选会电子原始档及宜兰县选委会当届表4逐村逐候选号次对得上；地图待找到可靠当届历史参考。')))
 manifest['datasets'].append(dict(id=d,year=2018,office=office,ballot=b,counties=[dict(code='10002',name=city,file=f,units=len(rows),villages=len(rows),combined=0,unresolved=0,towns=12)],unitCount=len(rows),candidateVoteCells=a['totals']['votes'],parentChecks=a['totals']['formalChecks'],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',coverage=dict(status='partial',expectedCounties=len({q['county_name'] for q in H['contests'] if q['election_id']=='2018-'+office and q['electorate']==b}),includedCounties=1,scope='宜兰县当届村里原表可查询；无据不显示地图'),sourceFiles=sources))
 summaries[d]=a['totals']
wr('assets/village-elections/manifest.json',manifest)
print(summaries)
