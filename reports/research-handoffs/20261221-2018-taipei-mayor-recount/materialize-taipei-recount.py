"""Propose direct published CEC recount figures. Do not use initial Form4 values as the final source."""
from pathlib import Path
import collections,hashlib,json,sys
from urllib.parse import quote
root=Path(sys.argv[1])
input=Path('taipei-recount-verified.json')
assert hashlib.sha256(input.read_bytes()).hexdigest()=='460f9160cd89260e5fcb18d03478e1462986c969987388352b7bcf4a61c138b8'
s=json.loads(input.read_text());load=lambda x:json.loads((root/x).read_text())
A=load('assets/history-local-2018.json');gi={u['id']:u for u in load('assets/village-history/2019-11-21/63000.json')}
CID='2018-mayor:台北市:regional:台北市';C=next(u for u in A['contests'] if u['contest_id']==CID);ca=sorted((r for r in A['candidacies'] if r['contest_id']==CID),key=lambda a:int(a['ballot_number']))
stats=['registered_voters','ballots_cast','valid_votes','invalid_votes']
assert [r['votes'] for r in ca]+[C[f] for f in stats]==s['recountCity']
candidates=[dict(id=u['candidacy_id'],number=u['ballot_number'],name=u['candidate_name'],nameOfficial=u['candidate_name_official'],party=u['party_name'],gender=u['gender'],incumbent=u['incumbent_at_election'],officialElected=u['elected_official']) for u in ca]
u=[];units=set();towns={}
for r in s['villages']:
 old=r['sourceCode'];g=gi['63000'+old[7:10]+old[-3:]]
 assert r['officialName']==g['nameOfficial'] and g['id'] not in units
 units.add(g['id']);towns[r['town']]=g['town'];gid=g['townId']+'0'+old[-3:];v=r['recountValues']
 u.append(dict(id='2018-mayor:'+gid,county='台北市',countyOfficial='臺北市',countyCode='63000',town=g['town'],townOfficial=r['town'],townCode=g['townId'],name=g['name'],nameOfficial=r['officialName'],sourceCode=gid,originalReportingCode=old,districtCode='00',unitType='village',statistics=dict(zip(stats,v[5:])),votes=[[a['id'],k] for a,k in zip(candidates,v[:5])],tally_basis='certified_recount',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceGrain='official_aggregate_recount_village_record'))
for r in s['districts']:
 town=towns[r['town']];x=next(p for p in A['townProfiles'] if p['office']=='mayor' and p['county']=='台北市' and p['town']==town)
 rv=sorted((p for p in A['rows'] if p['type']=='mayor' and p['level']=='town' and p['county']=='台北市' and p['town']==town),key=lambda a:int(a['number']))
 assert x['tally_basis']=='certified_recount' and all(p['tally_basis']=='certified_recount' for p in rv)
 assert [p['votes'] for p in rv]+[x[f] for f in stats]==r['recountValues']
assert len(u)==len(units)==456 and len(towns)==12
src='https://data.cec.gov.tw/'+quote('選舉資料庫/votedata.zip');archive='votedata/votedata/voteData/2018-107年地方公職人員選舉/直轄市市長/'
P=[dict(url=src,sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_recount_as_published',members=[dict(path=archive+n+'.csv',sha256=hashlib.sha256(Path(n+'.csv').read_bytes()).hexdigest()) for n in ('elbase','elctks','elprof','elcand')]),dict(url='https://web.cec.gov.tw/api/file/7bdd5702-140d-4b72-8a50-77239de96794.pdf#page=33',access='record',delivery='cec_523rd_meeting_citywide_recount'),dict(url='https://web.cec.gov.tw/api/file/efe1c57b-efd4-4832-a406-75df2166d766.pdf#page=1',access='record',delivery='certified_recount_winner_corrected_notice')]
R=dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='mayor',ballot='regional',countyCode='63000',county='台北市',tally_basis='certified_recount',candidates=candidates,units=u,provenance=P,verification=dict(cec=dict(status='record',delivery='official_archive_recount_with_certified_city'),nccu=dict(status='not_verified_at_village'),taiwanvotes=dict(status='not_verified_at_village')),mapRenderable=False,boundaryVersion=None)
Path('63000.proposed.json').write_text(json.dumps(R,ensure_ascii=False,separators=(',',':'))+'\n')
