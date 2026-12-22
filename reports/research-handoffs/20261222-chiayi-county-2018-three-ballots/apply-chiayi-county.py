from pathlib import Path
import sys,json,hashlib,collections as C
repo=Path(sys.argv[1]); rd=lambda p:json.loads((repo/p).read_text());wr=lambda p,d:(repo/p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
checked=Path('out-10010')
city='嘉义县'
T={u['townCode']:(u['town'],u['townOfficial']) for u in rd('assets/village-elections/2018-mayor-regional/10010.json')['units']}
known={u['sourceCode']:u for u in rd('assets/village-elections/2018-mayor-regional/10010.json')['units'] if u['unitType']=='village'}
H=rd('assets/history-local-2018.json')
P={i['contest_id']:i for i in H['contests'] if i['county_name']==city}
CAND=C.defaultdict(dict)
for a in H['candidacies']:
 if a['contest_id'] in P:CAND[a['contest_id']][a['ballot_number']]=a
rep=json.load(open('chiayi-county-printed-crosscheck.json')); urls=json.load(open('urls.json')); xikou=json.load(open('xikou-votetw-crosscheck.json'))
manifest=rd('assets/village-elections/manifest.json')
official="https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip"
assert not any(x['id'] in ('2018-council-regional','2018-council-mountain','2018-township-regional') and any(c['code']=='10010' for c in x['counties']) for x in manifest['datasets'])
summaries={}
for office,b,orig,pages in [('council','regional','縣市區域議員',[f'council-{i}.pdf' for i in range(1,7)]),('council','mountain','縣市山原議員',['council-7.pdf']),('township','regional','縣市鄉鎮市長',['township.pdf'])]:
 key=office+'-'+b;a=json.loads((checked/(key+'.json')).read_text());z=rep[key]
 assert z['expectedStations']==486 and not z['differences'] and not z['unknownPrinted']
 if office=='council':assert z['printedStations']==486 and not z['missing'] and not z['villageDifferences']
 else:
  assert z['printedStations']==469 and len(z['missing'])==17 and len(z['villageDifferences'])==14
  assert set(xikou['rows'])=={u['nameOfficial'] for u in a['rows'] if u['townCode']=='10010060'}
  assert all(xikou['rows'][u['nameOfficial']]==dict(stats=u['stats'],votes=u['votes']) for u in a['rows'] if u['townCode']=='10010060')
 d='2018-'+key
 cs=[];rows=[]
 for i in a['signedScope']:
  for n,x in sorted(CAND[i].items(),key=lambda p:int(p[0])):
   cs.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=n,name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
 for u in a['rows']:
  town,townOfficial=T[u['townCode']]
  i=f'2018-{office}:嘉义县:{b}:'+(f"第{int(u['district'])}选举区" if office=='council' else town)
  code=u['townCode']+u['sourceVillage']; ref=known.get(code)
  if not ref or ref['nameOfficial']!=u['nameOfficial']:raise ValueError((u,ref))
  assert set(CAND[i])==set(u['votes'])
  rows.append(dict(id=u['id'],county=city,countyOfficial='嘉義縣',countyCode='10010',town=town,townOfficial=townOfficial,townCode=u['townCode'],name=ref['name'],nameOfficial=u['nameOfficial'],sourceCode=code,originalReportingCode=u['sourceVillage'],districtCode=u['district'],contestId=i,unitType='village',statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats'])),votes=[[CAND[i][n]['candidacy_id'],v] for n,v in sorted(u['votes'].items(),key=lambda p:int(p[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
 sources=[dict(url=official,sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path=f'votedata/votedata/voteData/2018-107年地方公職人員選舉/{orig}/{f}',sha256=h) for f,h in a['hashes'].items()])]+[dict(url=urls[f],sha256=hashlib.sha256(Path(f).read_bytes()).hexdigest(),access='record',delivery='official_printed_precinct_explicit_village_crosscheck') for f in pages]
 old=rd('assets/village-elections/2018-mayor-regional/10010.json')['historicalReferenceScope']['unitCodes']
 ids={x['id']:old[known[x['sourceCode']]['id']] for x in rows if known[x['sourceCode']]['id'] in old};assert len(rows)==357 and len(set(ids.values()))==356
 refplan=dict(version='atlas-10711-chiayi-county-council-township-corroborated',date='2018-11-30',unitCodes=ids)
 f=f'assets/village-elections/{d}/10010.json';(repo/f).parent.mkdir(exist_ok=True)
 wr(f,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office=office,ballot=b,countyCode='10010',county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=refplan,candidates=cs,units=rows,provenance=sources,verification=dict(cec={'status':'record','delivery':'official_direct_village_and_printed_explicit_precinct_crosscheck'},nccu={'status':'not_checked_at_village'},taiwanvotes={'status':'not_checked_at_village'},formalChecks=a['totals']['formalChecks'],decision=('嘉义县选委会表3明列村里486所逐键复放，官方直接村里档与正式上级闭合。' if office=='council' else '嘉义县选委会表3可见469所逐键复放，缺溪口乡17所原印页，14村直接电子原表四统计及56票格与台湾Votes/VoteTW公开表逐格闭合；不称缺页已读。')+'复用356历史参考，不冒认当届法定界。')))
 e=next(x for x in manifest['datasets'] if x['id']==d)
 e['counties'].append(dict(code='10010',name=city,file=f,units=len(rows),villages=len(rows),combined=0,unresolved=0,towns=18))
 e['unitCount']+=len(rows);e['candidateVoteCells']+=a['totals']['votes'];e['parentChecks']+=a['totals']['formalChecks']
 e['coverage']['includedCounties']=len(e['counties'])
 e['coverage']['scope']+='；嘉义县357直接村里小计与356历史参考，太兴村原图待核。'
 e['sourceFiles']+=sources
 summaries[d]=a['totals']
wr('assets/village-elections/manifest.json',manifest)
p=rd('assets/village-geography.json')
v=next(v for v in p['versions'] if v['version']=='atlas-10711-mayor-corroborated')
h=v['renderSHA256ByCounty']['10010']
n=dict(v,version='atlas-10711-chiayi-county-council-township-corroborated',displayDate='2018-11-30（历史参考；嘉义县356村里历史参考，原图太兴村待核）',electionScope={'2018-11-24':{'council':['regional','mountain'],'township':['regional']}},countyFiles={'10010':v['countyFiles']['10010']},renderSHA256ByCounty={'10010':h},sha256=hashlib.sha256(h.encode()).hexdigest())
p['versions'].append(n)
(repo/'assets/village-geography.json').write_text(json.dumps(p,ensure_ascii=False,indent=2)+'\n')
print(summaries,h,n['sha256'])
