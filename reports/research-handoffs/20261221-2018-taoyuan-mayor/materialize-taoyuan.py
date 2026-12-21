"""Propose directly published Taoyuan CEC village records, no geographical inference."""
from pathlib import Path
import collections,hashlib,json,sys
from urllib.parse import quote
root=Path(sys.argv[1])
input=Path('taoyuan-verified.json')
assert hashlib.sha256(input.read_bytes()).hexdigest()=='1c1916b1f30269fb8e84689819d4cd58ce4094ab932eee71aff778292951bd63'
s=json.loads(input.read_text());load=lambda x:json.loads((root/x).read_text())
A=load('assets/history-local-2018.json');gi={u['id']:u for u in load('assets/village-history/2019-11-21/68000.json')}
CID='2018-mayor:桃园市:regional:桃园市';C=next(u for u in A['contests'] if u['contest_id']==CID);ca=sorted((r for r in A['candidacies'] if r['contest_id']==CID),key=lambda a:int(a['ballot_number']))
stats=['registered_voters','ballots_cast','valid_votes','invalid_votes']
assert [r['votes'] for r in ca]+[C[f] for f in stats]==s['city']
candidates=[dict(id=u['candidacy_id'],number=u['ballot_number'],name=u['candidate_name'],nameOfficial=u['candidate_name_official'],party=u['party_name'],gender=u['gender'],incumbent=u['incumbent_at_election'],officialElected=u['elected_official']) for u in ca]
u=[];units=set();towns={}
for r in s['villages']:
 old=r['sourceCode'];g=gi['68000'+old[7:10]+old[-3:]]
 assert r['officialName']==g['nameOfficial'] and g['id'] not in units
 units.add(g['id']);towns[r['town']]=g['town'];gid=g['townId']+'0'+old[-3:];v=r['values']
 u.append(dict(id='2018-mayor:'+gid,county='桃园市',countyOfficial='桃園市',countyCode='68000',town=g['town'],townOfficial=r['town'],townCode=g['townId'],name=g['name'],nameOfficial=r['officialName'],sourceCode=gid,originalReportingCode=old,districtCode='00',unitType='village',statistics=dict(zip(stats,v[5:])),votes=[[a['id'],k] for a,k in zip(candidates,v[:5])],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceGrain='official_aggregate_village_record'))
for r in s['districts']:
 town=towns[r['town']];x=next(p for p in A['townProfiles'] if p['office']=='mayor' and p['county']=='桃园市' and p['town']==town)
 rv=sorted((p for p in A['rows'] if p['type']=='mayor' and p['level']=='town' and p['county']=='桃园市' and p['town']==town),key=lambda a:int(a['number']))
 assert [p['votes'] for p in rv]+[x[f] for f in stats]==r['values']
assert len(u)==len(units)==504 and len(towns)==13
src='https://data.cec.gov.tw/'+quote('選舉資料庫/votedata.zip');archive='votedata/votedata/voteData/2018-107年地方公職人員選舉/直轄市市長/'
P=[dict(url=src,sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path=archive+n+'.csv',sha256=hashlib.sha256(Path(n+'.csv').read_bytes()).hexdigest()) for n in ('elbase','elctks','elprof','elcand')]),dict(url='https://web.cec.gov.tw/tyec/article/28782',access='record',delivery='original_election_record_source_scope'),dict(url='https://vote.nccu.edu.tw/cec/D2018685.PDF#page=1',access='record',delivery='parent_district_crosscheck_only')]
R=dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='mayor',ballot='regional',countyCode='68000',county='桃园市',candidates=candidates,units=u,provenance=P,verification=dict(cec=dict(status='record',delivery='official_archive_village_with_reconciled_upper_tiers'),nccu=dict(status='not_verified_at_village'),taiwanvotes=dict(status='not_verified_at_village')),mapRenderable=False,boundaryVersion=None)
Path('68000.proposed.json').write_text(json.dumps(R,ensure_ascii=False,separators=(',',':'))+'\n')
