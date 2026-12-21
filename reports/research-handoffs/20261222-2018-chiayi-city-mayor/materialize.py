"""Prepare candidate equal to the original 2018 Chiayi City village report, without map eligibility."""
from pathlib import Path
import hashlib,json,sys
from urllib.parse import quote
root=Path(sys.argv[1]); f=Path(__file__).with_name('verified.json'); E=json.loads(f.read_bytes())
D=json.loads((root/'assets/history-local-2018.json').read_bytes())
C=next(r for r in D['contests'] if r['contest_id']=='2018-mayor:嘉义市:regional:嘉义市')
ca=sorted((r for r in D['candidacies'] if r['contest_id']==C['contest_id']),key=lambda r:int(r['ballot_number']))
F=('registered_voters','ballots_cast','valid_votes','invalid_votes')
assert E['names']==[r['candidate_name_official'] for r in ca]
assert E['city']==[*[r['votes'] for r in ca],*[C[k] for k in F]]
assert E['villageNameMismatches']==E['stationNameMismatches']==[]
cs=[dict(id=c['candidacy_id'],number=c['ballot_number'],name=c['candidate_name'],nameOfficial=c['candidate_name_official'],party=c['party_name'],gender=c['gender'],incumbent=c['incumbent_at_election'],officialElected=c['elected_official']) for c in ca]
g={x['id']:x for x in json.loads((root/'assets/village-history/2019-11-21/10020.json').read_bytes())}
units=[]
for k,n,v in E['villages']:
 t='10020'+k[3];i=t+k[4];geo=g[t+k[4][-3:]]
 assert geo['nameOfficial']==n and t==geo['townId']
 units.append(dict(id='2018-mayor:'+i,county='嘉义市',countyOfficial='嘉義市',countyCode='10020',town=geo['town'],townOfficial={'010':'東區','020':'西區'}[k[3]],townCode=t,name=geo['name'],nameOfficial=n,sourceCode=i,originalReportingCode=''.join(k[:5]),districtCode='00',unitType='village',statistics=dict(zip(F,v[4:])),votes=[[c['id'],n] for c,n in zip(cs,v[:4])],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceGrain='official_aggregate_village_record'))
assert len(units)==len({u['sourceCode'] for u in units})==84
assert all(sum(x for _,x in u['votes'])==u['statistics']['valid_votes'] for u in units)
archive='votedata/votedata/voteData/2018-107年地方公職人員選舉/縣市市長/'
p=[dict(url='https://data.cec.gov.tw/'+quote('選舉資料庫/votedata.zip'),sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path=archive+n,sha256=E['hashes'][n]) for n in ('elbase.csv','elcand.csv','elctks.csv','elprof.csv')]),dict(url=E['villageSource'],sha256=E['hashes']['village.pdf'],access='record',delivery='official_form4_village_exact_replay',pages=[1,2,3]),dict(url=E['stationSource'],sha256=E['hashes']['stations.pdf'],access='record',delivery='official_form3_precinct_replay',pages=list(range(1,8)))]
shard=dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='mayor',ballot='regional',countyCode='10020',county='嘉义市',candidates=cs,units=units,provenance=p,verification=dict(cec=dict(status='record',delivery='official_same_election_form3_and_form4_match'),nccu=dict(status='not_verified_at_village'),taiwanvotes=dict(status='not_verified_at_village')),mapRenderable=False,boundaryVersion=None)
Path('10020.proposed.json').write_text(json.dumps(shard,ensure_ascii=False,separators=(',',':'))+'\n')
