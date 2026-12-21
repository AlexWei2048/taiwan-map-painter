"""Build separate, non-map village table candidates; never writes the application."""
import csv,json,sys,hashlib
from pathlib import Path
read=lambda p:json.loads(p.read_bytes())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
base=Path(sys.argv[1]);dest=Path(sys.argv[2]);dest.mkdir(exist_ok=True)
I=read(Path('last-four-candidates.json'));R=read(Path('last-four-roster-review.json'))
V=read(base/'assets/history-local-2018.json')
maps=read(base/'assets/map-base.json')
names={x['id']:x['name'] for x in maps['towns']}
stat=['registered_voters','ballots_cast','valid_votes','invalid_votes']
arc='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip'
arcpath='votedata/votedata/voteData/2018-107年地方公職人員選舉/縣市市長/'
files=['elbase.csv','elcand.csv','elctks.csv','elprof.csv']
registry={tuple(a[:5]):a[5] for row in csv.reader(Path('elbase.csv').open(encoding='utf-8-sig')) if len(a:=[s.lstrip("'") for s in row])>=6}
summary={}
for code,display,count,ballots in [('009','云林县',391,4),('010','嘉义县',357,4),('014','台东县',147,5),('017','基隆市',157,2)]:
 E=I[code];roster=R[str(int(code))];cid='10'+code
 assert E['projectDiff']==E['nccuDiff']==[] and len(E['villages'])==count and all(not dif for _,dif in E['rollups'])
 assert roster['expectedStations']==E['stationCount']==roster['parsedStations'] and not roster['missing'] and not roster['extra']
 assert roster['matchScope'].endswith('no_jurisdiction_column') == (code=='017')
 candidates=sorted((x for x in V['candidacies'] if x['contest_id']==f'2018-mayor:{display}:regional:{display}'),key=lambda x:int(x['ballot_number']))
 c=[dict(id=x['candidacy_id'],number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x['gender'],incumbent=x['incumbent_at_election'],officialElected=x['elected_official']) for x in candidates]
 assert len(c)==ballots and [x['votes'] for x in candidates]==E['city'][:ballots]
 # If an already-reviewed local label is an exact name+code identity, reuse only its text; never its path.
 ref={r['id']:(r['townId'],r['nameOfficial'],r['name']) for r in read(base/f'assets/village-history/2019-11-21/{cid}.json')}
 u=[]
 for k,n,v in E['villages']:
  t=cid+k[3]; tid=t+k[4]; r=ref.get(t+k[4][-3:])
  assert len(v)==ballots+4 and sum(v[:ballots])==v[-2] and v[-2]+v[-1]==v[-3]<=v[-4]
  assert n==registry[tuple(k[:5])]
  u.append(dict(id='2018-mayor:'+tid,county=display,countyOfficial=E['county'],countyCode=cid,town=names[t],townOfficial=registry[tuple(k[:4]+['0000'])],townCode=t,name=r[2] if r and r[:2]==(t,n) else n,nameOfficial=n,sourceCode=tid,originalReportingCode=''.join(k[:5]),districtCode='00',unitType='village',statistics=dict(zip(stat,v[ballots:])),votes=[[x['id'],n] for x,n in zip(c,v[:ballots])],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceGrain='official_aggregate_village_record'))
 assert len(u)==len({r['sourceCode'] for r in u})==count
 assert list(map(sum,zip(*(x[-1] for x in E['villages']))))==E['city']
 prov=[dict(url=arc,sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path=arcpath+f,sha256=sha(Path(f))) for f in files]),dict(url=roster['url'],sha256=roster['pdfSha256'],access='record',delivery=roster['matchScope']),dict(url='https://vote.nccu.edu.tw/cec/F2018005.PDF',sha256='fc24c5ef5b80c4e28b0c55e5f7164cf1264c3d8019cf90da5e432144ff80a375',access='record',delivery='only_county_town_aggregated_party_votes')]
 d=dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='mayor',ballot='regional',countyCode=cid,county=display,candidates=c,units=u,provenance=prov,verification=dict(cec=dict(status='record',delivery='official_archive_village_totals_and_upper_tiers_reconciled'),nccu=dict(status='partial_crosscheck',scope='town/county party-aggregate votes, not village rows'),taiwanvotes=dict(status='not_verified_at_village',scope='not independently replayed at village level')),mapRenderable=False,boundaryVersion=None)
 p=dest/f'{cid}.proposed.json';p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
 summary[cid]=dict(units=len(u),votes=len(u)*ballots,statistics=len(u)*4,sha256=sha(p),sameScopeKind=roster['matchScope'],samePrintedScope=roster['matching'],stations=roster['expectedStations'],differencesRetained=len(roster['unresolved']),publishedGeometry=0)
(dest/'staging-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n');print(summary)
