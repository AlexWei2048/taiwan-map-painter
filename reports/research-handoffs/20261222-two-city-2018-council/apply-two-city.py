from pathlib import Path
import sys,json,hashlib,collections as C
repo,proof=map(Path,sys.argv[1:3])
read=lambda p:json.loads((repo/p).read_text())
write=lambda p,v:(repo/p).write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n')
off='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip'
paper={'63000':('taipei','台北市','臺北市','101ed5fa-2ef7-4920-a04d-73ccb820906a',18,95),'65000':('newtaipei','新北市','新北市','c6d67969-46f1-40da-8bcd-f00a06f86359',38,177)}
m=json.loads((proof/'evidence.json').read_text())
manifest=read('assets/village-elections/manifest.json')
history=read('assets/history-local-2018.json')
bycontest=C.defaultdict(dict)
for x in history['candidacies']:bycontest[x['contest_id']][x['ballot_number']]=x
version='atlas-10711-two-city-council-corroborated'
for k in m['carryForward']['qualifiedSlices']:
 code,ballot=k.split('-',1);d='2018-council-'+ballot
 n,city,cityo,uuid,start,end=paper[code]
 raw=json.loads((proof/f'{code}-council-{ballot}.json').read_text()); check=m['form4'][n]['council-'+ballot]
 assert not check['missing'] and not check['differences'] and check['exactVotes']==raw['totals']['votes'] and check['exactStats']==raw['totals']['stats']
 base=read('assets/village-elections/2018-mayor-regional/'+code+'.json')
 prior={(u['townCode'],u['sourceCode'][-4:],u['nameOfficial']):u for u in base['units'] if u['unitType']=='village'}
 ids=m['historicalReference'][k]['matched']
 labels=[]
 for i in raw['signedScope']:
  for x in sorted(bycontest[i].values(),key=lambda q:int(q['ballot_number'])):
   labels.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
 rows=[]
 for u in raw['rows']:
  loc=prior[u['townCode'],u['sourceVillage'],u['nameOfficial']]
  i=f"2018-council:{city}:{ballot}:第{int(u['district'])}选举区"
  assert set(u['votes'])==set(bycontest[i])
  assert not u['combined']; assert u['id'] not in ids or base['historicalReferenceScope']['unitCodes'][loc['id']]==ids[u['id']]
  rows.append(dict(id=u['id'],county=city,countyOfficial=cityo,countyCode=code,town=loc['town'],townOfficial=loc['townOfficial'],townCode=u['townCode'],name=loc['name'],nameOfficial=u['nameOfficial'],sourceCode=u['townCode']+u['sourceVillage'],originalReportingCode=u['sourceVillage'],districtCode=u['district'],contestId=i,unitType='village',statistics=dict(zip(('registered_voters','ballots_cast','valid_votes','invalid_votes'),u['stats'])),votes=[[bycontest[i][v]['candidacy_id'],u['votes'][v]] for v in sorted(u['votes'],key=int)],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
 prefix={'regional':'區域','plains':'平原','mountain':'山原'}[ballot]
 sources=[dict(url=off,sha256=m['originals']['official.zip'],access='record',delivery='official_structured_village_as_published',members=[dict(path=f'votedata/votedata/voteData/2018-107年地方公職人員選舉/直轄市{prefix}議員/{f}',sha256=h) for f,h in raw['hashes'].items()]),dict(url='https://web.cec.gov.tw/api/file/'+uuid+'.pdf',sha256=m['originals'][n+'.pdf'],access='record',delivery='official_printed_original',physicalPages=list(range(start,end+1)))]
 file=f'assets/village-elections/{d}/{code}.json'
 assert not (repo/file).exists()
 write(file,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='council',ballot=ballot,countyCode=code,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=version,date='2018-11-30',unitCodes=ids),candidates=labels,units=rows,provenance=sources,verification=dict(cec={'status':'record','delivery':'official_printed_and_electronic_original_match'},nccu={'status':'not_checked_at_village'},taiwanvotes={'status':'not_checked_at_village'},formalChecks=raw['totals']['formalChecks'],decision='正式电子档与市选委会当届表4逐村逐候选号次核对；2018-11-30 图形仅为已核历史参考，非当届法定边界。')))
 e=next(x for x in manifest['datasets'] if x['id']==d)
 e['counties'].append(dict(code=code,name=city,file=file,units=len(rows),villages=len(rows),combined=0,unresolved=0,towns=len({x['townCode'] for x in rows})))
 e['unitCount']+=len(rows)
 e['candidateVoteCells']+=raw['totals']['votes']
 e['parentChecks']+=raw['totals']['formalChecks']
 e['coverage']['includedCounties']=len(e['counties'])
 e['coverage']['scope']='宜兰、新竹县、台北和新北已核范围的 2018 村里票表及历史参考；新北区域仍未纳入。'
 e['sourceFiles']+=sources
 print(k,len(rows),len(ids),raw['totals']['votes'])
 assert len(rows)==len({r['id'] for r in rows})
write('assets/village-elections/manifest.json',manifest)
reg=read('assets/village-geography.json')
ref=next(v for v in reg['versions'] if v['version']=='atlas-10711-mayor-corroborated')
codes=['63000','65000'];pins={c:ref['renderSHA256ByCounty'][c] for c in codes}
reg['versions'].append(dict(ref,version=version,electionScope={'2018-11-24':{'council':['regional','plains','mountain']}},countyFiles={c:ref['countyFiles'][c] for c in codes},renderSHA256ByCounty=pins,sha256=hashlib.sha256(''.join(pins.values()).encode()).hexdigest()))
(repo/'assets/village-geography.json').write_text(json.dumps(reg,ensure_ascii=False,indent=2)+'\n')
