from pathlib import Path
import sys,json,hashlib,collections as C
repo=Path(sys.argv[1]);rd=lambda p:json.loads((repo/p).read_text());wr=lambda p,d:(repo/p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
city='台南市';county='67000';base=rd('assets/village-elections/2018-mayor-regional/67000.json')
T={u['townCode']:(u['town'],u['townOfficial']) for u in base['units']}
known={u['sourceCode']:u for u in base['units']}
H=rd('assets/history-local-2018.json');P={i['contest_id']:i for i in H['contests'] if i['county_name']==city};CAND=C.defaultdict(dict)
for a in H['candidacies']:
 if a['contest_id'] in P:CAND[a['contest_id']][a['ballot_number']]=a
rep=json.load(open('printed-crosscheck.json'));tv=json.load(open('taiwanvotes-crosscheck.json'));nccu=json.load(open('nccu-crosscheck.json'))
manifest=rd('assets/village-elections/manifest.json')
official='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip'
urls=json.load(open('tv-urls.json')); pdfurl='https://web.cec.gov.tw/api/file/6b7eab34-4283-4a00-b388-948044aa7850.pdf'
scope={};omitted={}
for o,b,orig in [('council','regional','直轄市區域議員'),('council','plains','直轄市平原議員'),('council','mountain','直轄市山原議員')]:
 key=o+'-'+b;a=json.load(open('../out-67000/'+key+'.json'));z=rep[key];assert z['expectedStations']==z['printedStations']==1322 and len(z['explicitSameStationGlyphVariants'])==6 and not(z['missing'] or z['differences'] or z['unknownPrinted'] or z['villageDifferences'])
 assert tv[key]['exactVotes']==a['totals']['votes'] and not(tv[key]['missing'] or tv[key]['extra'] or tv[key]['differences'])
 assert nccu[o]['equal']==111 and not nccu[o]['differences']
 d='2018-'+key;cs=[];rows=[]
 for i in a['signedScope']:
  for n,x in sorted(CAND[i].items(),key=lambda p:int(p[0])):
   cs.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=n,name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
 for u in a['rows']:
  town,townOfficial=T[u['townCode']]
  i=f'2018-{o}:{city}:{b}:'+(f"第{int(u['district'])}选举区" if o=='council' else town)
  code=u['townCode']+u['sourceVillage'];ref=known[code];assert ref['nameOfficial']==u['nameOfficial'] and set(CAND[i])==set(u['votes'])
  rows.append(dict(id=u['id'],county=city,countyOfficial='臺南市',countyCode=county,town=town,townOfficial=townOfficial,townCode=u['townCode'],name=ref['name'],nameOfficial=u['nameOfficial'],sourceCode=code,originalReportingCode=u['sourceVillage'],districtCode=u['district'],contestId=i,unitType='village',statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats'])),votes=[[CAND[i][n]['candidacy_id'],v] for n,v in sorted(u['votes'].items(),key=lambda p:int(p[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
 old=dict(base['historicalReferenceScope']['unitCodes']);old.update({'2018-mayor:670001400004':'67000140004','2018-mayor:670003200016':'67000320016'});ids={x['id']:old[known[x['sourceCode']]['id']] for x in rows if known[x['sourceCode']]['id'] in old};assert len(rows)==649 and len(set(ids.values()))==648
 refplan=dict(version='atlas-10711-tainan-council-precision',date='2018-11-30',unitCodes=ids)
 from urllib.parse import quote
 tvurl=urls[key]
 src=[dict(url=official,sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path=f'votedata/votedata/voteData/2018-107年地方公職人員選舉/{orig}/{f}',sha256=h) for f,h in a['hashes'].items()]),dict(url=pdfurl,sha256=z['sha256'],access='record',delivery='official_printed_precinct_explicit_village_crosscheck',physicalPages=z['pages']),dict(url=tvurl,sha256=tv[key]['sha256'],access='record',delivery='same_source_family_crosscheck'),dict(url='https://vote.nccu.edu.tw/cec/E2018675.PDF',sha256=nccu[o]['sha256'],access='record',delivery='town_party_aggregate_crosscheck')]
 f=f'assets/village-elections/{d}/{county}.json';assert not (repo/f).exists();(repo/f).parent.mkdir(exist_ok=True)
 wr(f,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office=o,ballot=b,countyCode=county,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=refplan,candidates=cs,units=rows,provenance=src,verification=dict(cec={'status':'record','delivery':'official_direct_village_and_printed_station_crosscheck'},nccu={'status':'not_checked_at_village','townPartyAggregateExact':37},taiwanvotes={'status':'record','sameSourceFamilyAsCEC':True,'exactVoteCells':a['totals']['votes']},formalChecks=a['totals']['formalChecks'],decision='台南市选委会原印表3明列1322所逐键复放，直接村里小计与正式上级闭合；6个所号的字形异文保持原读，依同届固定站号和官方电子原名核对。TaiwanVotes同源全部候选票格，政大111区乡票种党别及有效票逐项吻合。648已核历史参考（檨林里Unicode兼容等价以及大德里同源原图六位精度），公亲里原图自相交，仅表格不猜界。')))
 e=next(x for x in manifest['datasets'] if x['id']==d);e['counties'].append(dict(code=county,name=city,file=f,units=len(rows),villages=len(rows),combined=0,unresolved=0,towns=37));e['unitCount']+=len(rows);e['candidateVoteCells']+=a['totals']['votes'];e['parentChecks']+=a['totals']['formalChecks'];e['coverage']['includedCounties']=len(e['counties']);e['coverage']['scope']+='；台南市649直接村里小计、648历史参考。';e['sourceFiles']+=src
 scope[key]={x['id']:[x['nameOfficial'],x['townCode'],x['districtCode']] for x in rows};omitted[key]=[x['nameOfficial'] for x in rows if x['id'] not in ids]
wr('assets/village-elections/manifest.json',manifest)
base['historicalReferenceScope']=dict(version='atlas-10711-tainan-council-precision',date='2018-11-30',unitCodes=old);wr('assets/village-elections/2018-mayor-regional/67000.json',base)
p=rd('assets/village-geography.json');v=next(v for v in p['versions'] if v['version']=='atlas-10711-mayor-corroborated')
f='assets/village-history/2018-11-30/67000-reference-precision.json'
new=Path('67000-reference-precision.json').read_bytes();(repo/f).write_bytes(new);h=hashlib.sha256(new).hexdigest()
assert h==json.load(open('precision-proof.json'))['renderSHA256']
n=dict(v,version='atlas-10711-tainan-council-precision',displayDate='2018-11-30（历史参考；台南市648村里已核，非当届法定界）',electionScope={'2018-11-24':{'mayor':['regional'],'council':['regional','plains','mountain']}},countyFiles={county:f},renderSHA256ByCounty={county:h},sha256=hashlib.sha256(h.encode()).hexdigest());p['versions'].append(n);(repo/'assets/village-geography.json').write_text(json.dumps(p,ensure_ascii=False,indent=2)+'\n')
Path('scope-index.json').write_text(json.dumps(scope,ensure_ascii=False,separators=(',',':'))+'\n');Path('map-omitted.json').write_text(json.dumps(omitted,ensure_ascii=False,indent=2)+'\n')
