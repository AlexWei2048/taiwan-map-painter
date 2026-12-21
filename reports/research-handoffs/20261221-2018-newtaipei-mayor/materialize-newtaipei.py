"""Build a candidate, not a release. 2019 map asset used solely as an ID/name lookup, not as election-date geometry."""
import collections,hashlib,json,sys
from pathlib import Path
from urllib.parse import quote
root=Path(sys.argv[1])
assert hashlib.sha256(Path('newtaipei-verified.json').read_bytes()).hexdigest()=='6dafb6c6112282e513f2e3936bad0aabc644386cb6a232b0f05261b3d0277b88'
d=json.load(open('newtaipei-verified.json'));load=lambda x:json.loads((root/x).read_text())
h=load('assets/history-local-2018.json');g={f['id']:f for f in load('assets/village-history/2019-11-21/65000.json')}
c=next(x for x in h['contests'] if x['contest_id']=='2018-mayor:新北市:regional:新北市')
cs=sorted([x for x in h['candidacies'] if x['contest_id']==c['contest_id']],key=lambda x:int(x['ballot_number']))
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
assert [a['votes'] for a in cs]+[c[k] for k in fields]==d['parentTotal']
cand=[dict(id=x['candidacy_id'],number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x['gender'],incumbent=x['incumbent_at_election'],officialElected=x['elected_official']) for x in cs]
units=[];towns=collections.defaultdict(list);identity=set()
for u in d['villages']:
 old=u['sourceCode'];f=g['65000'+old[7:10]+old[-3:]]
 assert f['nameOfficial']==u['officialName'] and f['townId']==f['id'][:8] and f['id'] not in identity
 identity.add(f['id']);code=f['townId']+'0'+old[-3:];v=u['values'];towns[f['town']].append(v)
 units.append(dict(id='2018-mayor:'+code,county='新北市',countyOfficial='新北市',countyCode='65000',town=f['town'],townOfficial=u['town'],townCode=f['townId'],name=f['name'],nameOfficial=u['officialName'],sourceCode=code,originalReportingCode=old,districtCode='00',unitType='village',statistics=dict(zip(fields,v[2:])),votes=[[x['id'],n] for x,n in zip(cand,v[:2])],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceGrain='official_printed_village_return',witnesses=[dict(page=u['page'],textLine=u['textLine'])]))
for town,vs in towns.items():
 total=[sum(a[i] for a in vs) for i in range(6)]
 tp=[x for x in h['townProfiles'] if x['office']=='mayor' and x['county']=='新北市' and x['town']==town]
 prior=sorted((int(x['number']),x['votes']) for x in h['rows'] if x['type']=='mayor' and x['level']=='town' and x['county']=='新北市' and x['town']==town)
 assert len(tp)==1 and prior==list(enumerate(total[:2],1)) and [tp[0][k] for k in fields]==total[2:],(town,total,prior)
assert len(units)==len(identity)==len(g)==1032 and len(towns)==29
archive='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/'+quote('2018-107年地方公職人員選舉/直轄市市長/')
P=[dict(url='https://web.cec.gov.tw/api/file/c6d67969-46f1-40da-8bcd-f00a06f86359.pdf#page=1',sha256=hashlib.sha256(Path('newtaipei-2018-4.pdf').read_bytes()).hexdigest(),access='record',delivery='official_printed_village_return',pages=list(range(1,38)))]
for n in ('elbase','elctks','elprof','elcand'):
 filename=n+'.csv';P.append(dict(url=archive+filename,sha256=hashlib.sha256(Path(filename).read_bytes()).hexdigest(),access='record',delivery='public_archive_of_cec_original_files'))
result=dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='mayor',ballot='regional',countyCode='65000',county='新北市',candidates=cand,units=units,provenance=P,verification=dict(cec=dict(status='record',delivery='printed_and_structured_crosschecked'),nccu=dict(status='not_verified_at_village'),taiwanvotes=dict(status='not_verified_at_village')),mapRenderable=False,boundaryVersion=None)
Path('65000.proposed.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
