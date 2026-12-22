from pathlib import Path
import sys,json,hashlib,collections as C
repo=Path(sys.argv[1]); rawroot=Path(sys.argv[2]);read=lambda p:json.loads((repo/p).read_text())
def write(p,d):
 p=repo/p
 if p.exists():p.unlink()
 p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
m=read('assets/village-elections/manifest.json');H=read('assets/history-local-2018.json')
CAND=C.defaultdict(dict)
for x in H['candidacies']:CAND[x['contest_id']][x['ballot_number']]=x
code='10016';city='澎湖县';cityo='澎湖縣'; base=read('assets/village-elections/2018-mayor-regional/'+code+'.json');p={(u['townCode'],u['sourceCode'][-4:],u['nameOfficial']):u for u in base['units']}
checks=json.loads((rawroot/'form4-penghu-crosscheck.json').read_text());mapplan=json.loads((rawroot/'penghu-map-proof.json').read_text())
source='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip';pdf='https://web.cec.gov.tw/api/file/c95d0257-eb60-4ceb-b040-ebd12efac11b.pdf';digest='3f3308cc846ca232da9bff1bd7bb23fcb2b0d753cba37a3491cde32c5aa89586'
assert hashlib.sha256((rawroot/'penghu-form4.pdf').read_bytes()).hexdigest()==digest
ver='atlas-10711-penghu-council-township-corroborated';scope={}
for o,original,lo,hi in [('council','縣市區域議員',5,13),('township','縣市鄉鎮市長',14,20)]:
 d='2018-'+o+'-regional';k=o+'-regional';r=json.loads((rawroot/'out-10016'/f'{k}.json').read_text());check=checks[k]
 assert check['missing']==check['differences']==[] and (check['exactVotes'],check['exactStats'])==(r['totals']['votes'],r['totals']['stats'])
 ids=mapplan[o+'ReferenceCandidates'];assert len(ids)==84
 labels=[]
 for i in r['signedScope']:
  for x in sorted(CAND[i].values(),key=lambda q:int(q['ballot_number'])):
   labels.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
 rows=[];bindings={}
 for u in r['rows']:
  loc=p[u['townCode'],u['sourceVillage'],u['nameOfficial']];suffix='第'+str(int(u['district']))+'选举区' if o=='council' else loc['town'];i='2018-'+o+':'+city+':regional:'+suffix
  assert set(u['votes'])==set(CAND[i]) and not u['combined']
  assert u['id'] not in ids or base['historicalReferenceScope']['unitCodes'][loc['id']]==ids[u['id']]
  rows.append(dict(id=u['id'],county=city,countyOfficial=cityo,countyCode=code,town=loc['town'],townOfficial=loc['townOfficial'],townCode=u['townCode'],name=loc['name'],nameOfficial=u['nameOfficial'],sourceCode=u['townCode']+u['sourceVillage'],originalReportingCode=u['sourceVillage'],districtCode=u['district'],contestId=i,unitType='village',statistics=dict(zip(('registered_voters','ballots_cast','valid_votes','invalid_votes'),u['stats'])),votes=[[CAND[i][v]['candidacy_id'],u['votes'][v]] for v in sorted(u['votes'],key=int)],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
  bindings[u['id']]=[u['nameOfficial'],u['townCode'],u['district']]
 scope[k]=bindings
 provenance=[dict(url=source,sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path=f'votedata/votedata/voteData/2018-107年地方公職人員選舉/{original}/{f}',sha256=h)for f,h in r['hashes'].items()]),dict(url=pdf,sha256=digest,access='record',delivery='official_printed_original',physicalPages=list(range(lo,hi+1)))]
 file=f'assets/village-elections/{d}/{code}.json';assert not (repo/file).exists()
 write(file,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office=o,ballot='regional',countyCode=code,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2018-11-30',unitCodes=ids),candidates=labels,units=rows,provenance=provenance,verification=dict(cec={'status':'record','delivery':'official_printed_and_electronic_original_match'},nccu={'status':'not_checked_at_village'},taiwanvotes={'status':'not_checked_at_village'},formalChecks=r['totals']['formalChecks'],decision='澎湖县选委会当届原表4独立逐村对账；同名、同正式源代码且不在异动隔离范围的2018-11-30图形只作历史参考。')))
 e=next(x for x in m['datasets'] if x['id']==d)
 e['counties'].append(dict(code=code,name=city,file=file,units=96,villages=96,combined=0,unresolved=0,towns=6))
 e['unitCount']+=96;e['candidateVoteCells']+=r['totals']['votes'];e['parentChecks']+=r['totals']['formalChecks'];e['coverage']['includedCounties']=len(e['counties']);e['sourceFiles']+=provenance
 e['coverage']['scope']=e['coverage']['scope']+'；澎湖添入96村里原表（84历史参考，12未着色）。'
 print(o,len(rows),len(ids),r['totals'])
write('assets/village-elections/manifest.json',m)
d=repo/'reports/research-handoffs/20261222-penghu-2018-council-township';d.mkdir(exist_ok=True)
(d/'scope-index.json').write_text(json.dumps(scope,ensure_ascii=False,separators=(',',':'))+'\n')
reg=read('assets/village-geography.json');ref=next(v for v in reg['versions'] if v['version']=='atlas-10711-four-held-corroborated');pin=ref['renderSHA256ByCounty'][code]
reg['versions'].append(dict(ref,version=ver,electionScope={'2018-11-24':{'council':['regional'],'township':['regional']}},countyFiles={code:ref['countyFiles'][code]},renderSHA256ByCounty={code:pin},sha256=hashlib.sha256(pin.encode()).hexdigest()))
p=repo/'assets/village-geography.json';p.write_text(json.dumps(reg,ensure_ascii=False,indent=2)+'\n')
