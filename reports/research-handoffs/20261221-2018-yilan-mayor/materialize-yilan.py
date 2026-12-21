"""Create a proposed shard from the pinned 233 exact original returns, without geometry."""
import json,pathlib,sys
from urllib.parse import quote
root=pathlib.Path(sys.argv[1])
d=json.load(open('yilan-verified.json'))
load=lambda x:json.loads((root/x).read_text())
h=load('assets/history-local-2018.json')
g={x['id']:x for x in load('assets/village-history/2019-11-21/10002.json')}
c=next(x for x in h['contests'] if x['contest_id']=='2018-mayor:宜兰县:regional:宜兰县')
C=sorted((x for x in h['candidacies'] if x['contest_id']==c['contest_id']), key=lambda s:int(s['ballot_number']))
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
assert [x['votes'] for x in C]+[c[k] for k in F]==d['totals']
cand=[dict(id=x['candidacy_id'],number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x['gender'],incumbent=x['incumbent_at_election'],officialElected=x['elected_official']) for x in C]
U=[]
for u in d['units']:
    key=u['officialVillageCode']
    s=g[key[:8]+key[9:]]
    assert s['nameOfficial']==u['village'] and s['townId']==u['townCode']
    U.append(dict(id='2018-mayor:'+key,county='宜兰县',countyOfficial='宜蘭縣',countyCode='10002',town=s['town'],townOfficial=u['town'],townCode=u['townCode'],name=s['name'],nameOfficial=u['village'],sourceCode=key,districtCode='00',unitType='village',statistics=dict(zip(F,u['values'][5:])),votes=[[x['id'],n] for x,n in zip(cand,u['values'][:5])],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceGrain='explicit_village_subtotal',witnesses=[dict(page=w['page']) for w in u['witnesses']]))
for t,vals in d['parents'].items():
    q=next(u['town'] for u in U if u['townOfficial']==t)
    p=next(x for x in h['townProfiles'] if x['office']=='mayor' and x['county']=='宜兰县' and x['town']==q)
    votes=sorted((int(x['number']),x['votes']) for x in h['rows'] if x['type']=='mayor' and x['level']=='town' and x['county']=='宜兰县' and x['town']==q)
    assert votes==list(enumerate(vals[:5],1)) and [p[k] for k in F]==vals[5:]
assert len(U)==len({x['sourceCode'] for x in U})==233
assert all(sum(v for _,v in u['votes'])==u['statistics']['valid_votes'] and u['statistics']['valid_votes']+u['statistics']['invalid_votes']==u['statistics']['ballots_cast']<=u['statistics']['registered_voters'] for u in U)
src='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/voteData/'+quote('2018-107年地方公職人員選舉/縣市市長',safe='/')
P=[dict(url='https://web.cec.gov.tw/api/file/eabd12cf-b780-4471-958c-41434ac208f9.pdf',sha256=d['originalSha256'],access='record',delivery='official_printed_return',pages=list(range(1,10))),dict(url='https://web.cec.gov.tw/api/file/a3943d5d-ddff-4fcc-a1ca-b7f834cad0d4.pdf#page=1',sha256='9f4871b64111990d80a8702b4395fe640a658e0d5b8e45b52bfa19344dc1b3da',access='record',delivery='official_printed_town_totals',pages=[1])]
P.extend(dict(url=src+'/'+k,sha256=v,access='record',delivery='public_archive_of_cec_original_files') for k,v in d['baseSourcesSha256'].items())
result=dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='mayor',ballot='regional',countyCode='10002',county='宜兰县',candidates=cand,units=U,provenance=P,verification=dict(cec=dict(status='record',delivery='printed_and_structured_crosschecked'),nccu=dict(status='not_verified_at_village'),taiwanvotes=dict(status='not_verified_at_village')),mapRenderable=False,boundaryVersion=None)
pathlib.Path('10002.proposed.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
