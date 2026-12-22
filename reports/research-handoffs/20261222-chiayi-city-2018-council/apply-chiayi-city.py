from pathlib import Path
import sys,json,hashlib,collections as C
repo=Path(sys.argv[1]); rd=lambda p:json.loads((repo/p).read_text());wr=lambda p,d:(repo/p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
checked=Path('out-10020')
city='嘉义市'
T={u['townCode']:(u['town'],u['townOfficial']) for u in rd('assets/village-elections/2018-mayor-regional/10020.json')['units']}
known={u['sourceCode']:u for u in rd('assets/village-elections/2018-mayor-regional/10020.json')['units'] if u['unitType']=='village'}
H=rd('assets/history-local-2018.json')
P={i['contest_id']:i for i in H['contests'] if i['county_name']==city}
CAND=C.defaultdict(dict)
for a in H['candidacies']:
 if a['contest_id'] in P:CAND[a['contest_id']][a['ballot_number']]=a
F4=Path('form4.pdf'); identity=hashlib.sha256(F4.read_bytes()).hexdigest()
assert identity=='9924a7ebd09c4efdb39dd22bb0ec7815625ad2b2e2ae4d938100a759444bf1f0'
rep=json.load(open('form4-chiayi-city-crosscheck.json'))
manifest=rd('assets/village-elections/manifest.json')
official="https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip"
assert not any(x['id'] in ('2018-council-regional','2018-township-regional') and any(c['code']=='10020' for c in x['counties']) for x in manifest['datasets'])
summaries={}
for office,b,orig,pages in [('council','regional','縣市區域議員',[4,11])]:
 key=office+'-'+b;a=json.loads((checked/(key+'.json')).read_text());z=rep[key]
 assert z['rows']==84 and z['exactVotes']==1809 and z['exactStats']==336 and not z['missing'] and not z['differences']
 d='2018-'+key
 cs=[];rows=[]
 for i in a['signedScope']:
  for n,x in sorted(CAND[i].items(),key=lambda p:int(p[0])):
   cs.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=n,name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
 for u in a['rows']:
  town,townOfficial=T[u['townCode']]
  i=f'2018-{office}:嘉义市:{b}:'+(f"第{int(u['district'])}选举区" if office=='council' else town)
  code=u['townCode']+u['sourceVillage']; ref=known.get(code)
  if not ref or ref['nameOfficial']!=u['nameOfficial']:raise ValueError((u,ref))
  assert set(CAND[i])==set(u['votes'])
  rows.append(dict(id=u['id'],county=city,countyOfficial='嘉義市',countyCode='10020',town=town,townOfficial=townOfficial,townCode=u['townCode'],name=ref['name'],nameOfficial=u['nameOfficial'],sourceCode=code,originalReportingCode=u['sourceVillage'],districtCode=u['district'],contestId=i,unitType='village',statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats'])),votes=[[CAND[i][n]['candidacy_id'],v] for n,v in sorted(u['votes'].items(),key=lambda p:int(p[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
 sources=[dict(url=official,sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path=f'votedata/votedata/voteData/2018-107年地方公職人員選舉/{orig}/{f}',sha256=h) for f,h in a['hashes'].items()]),dict(url='https://web.cec.gov.tw/api/file/aa340977-ee5c-4e43-bfde-b7c6e76883f9.pdf',sha256=identity,access='record',delivery='official_printed_original',physicalPages=list(range(pages[0],pages[-1]+1)))]
 old=rd('assets/village-elections/2018-mayor-regional/10020.json')['historicalReferenceScope']['unitCodes']
 ids={x['id']:old[known[x['sourceCode']]['id']] for x in rows if known[x['sourceCode']]['id'] in old};assert len(rows)==84 and len(set(ids.values()))==71
 refplan=dict(version='atlas-10711-chiayi-city-council-corroborated',date='2018-11-30',unitCodes=ids)
 f=f'assets/village-elections/{d}/10020.json';(repo/f).parent.mkdir(exist_ok=True)
 wr(f,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office=office,ballot=b,countyCode='10020',county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=refplan,candidates=cs,units=rows,provenance=sources,verification=dict(cec={'status':'record','delivery':'official_printed_and_electronic_original_match'},nccu={'status':'not_checked_at_village'},taiwanvotes={'status':'not_checked_at_village'},formalChecks=a['totals']['formalChecks'],decision='中选会直接村里电子原档与嘉义市选委会当届原纸本表4 pp4–11 逐村逐候选号次与四统计全数吻合。复用2018-11-30已核71历史参考关联，13村里保留表格，非投票日法定界。')))
 e=next(x for x in manifest['datasets'] if x['id']==d)
 e['counties'].append(dict(code='10020',name=city,file=f,units=len(rows),villages=len(rows),combined=0,unresolved=0,towns=2))
 e['unitCount']+=len(rows);e['candidateVoteCells']+=a['totals']['votes'];e['parentChecks']+=a['totals']['formalChecks']
 e['coverage']['includedCounties']=len(e['counties'])
 e['coverage']['scope']+='；嘉义市84直接村里小计与71历史参考，13保留表格。'
 e['sourceFiles']+=sources
 summaries[d]=a['totals']
wr('assets/village-elections/manifest.json',manifest)
p=rd('assets/village-geography.json')
v=next(v for v in p['versions'] if v['version']=='atlas-10711-four-held-corroborated')
h=v['renderSHA256ByCounty']['10020']
n=dict(v,version='atlas-10711-chiayi-city-council-corroborated',displayDate='2018-11-30（历史参考；嘉义市71村里历史参考，13留表）',electionScope={'2018-11-24':{'council':['regional']}},countyFiles={'10020':v['countyFiles']['10020']},renderSHA256ByCounty={'10020':h},sha256=hashlib.sha256(h.encode()).hexdigest())
p['versions'].append(n)
(repo/'assets/village-geography.json').write_text(json.dumps(p,ensure_ascii=False,indent=2)+'\n')
print(summaries,h,n['sha256'])
