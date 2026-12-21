"""Create a proposed shard from the pinned 463 exact original returns, without geometry."""
import json,pathlib,sys
from urllib.parse import quote
root=pathlib.Path(sys.argv[1])
d=json.load(open('pingtung-verified.json'))
load=lambda x:json.loads((root/x).read_text())
h=load('assets/history-local-2018.json')
g={x['id']:x for x in load('assets/village-history/2019-11-21/10013.json')}
c=next(x for x in h['contests'] if x['contest_id']=='2018-mayor:屏东县:regional:屏东县')
C=sorted((x for x in h['candidacies'] if x['contest_id']==c['contest_id']), key=lambda s:int(s['ballot_number']))
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
assert [x['votes'] for x in C]+[c[k] for k in F]==d['totals']
cand=[dict(id=x['candidacy_id'],number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x['gender'],incumbent=x['incumbent_at_election'],officialElected=x['elected_official']) for x in C]
U=[]
for u in d['units']:
    key=u['officialVillageCode']
    s=g.get(key[:8]+key[9:])
    if s is None:
        assert u['town']=='瑪家鄉' and u['village'] in ('三和村','排灣村')
        s={'town':'玛家乡','townId':u['townCode'],'nameOfficial':u['village'],'name':{'三和村':'三和村','排灣村':'排湾村'}[u['village']]}
    assert s['nameOfficial']==u['village'] and s['townId']==u['townCode']
    U.append(dict(id='2018-mayor:'+key,county='屏东县',countyOfficial='屏東縣',countyCode='10013',town=s['town'],townOfficial=u['town'],townCode=u['townCode'],name=s['name'],nameOfficial=u['village'],sourceCode=key,districtCode='00',unitType='village',statistics=dict(zip(F,u['values'][3:])),votes=[[x['id'],n] for x,n in zip(cand,u['values'][:3])],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceGrain='explicit_printed_station_village_aggregation',witnesses=[dict(page=w['page'],station=w['station']) for w in u['witnesses']]))
for t,vals in d['parents'].items():
    q=next(u['town'] for u in U if u['townOfficial']==t)
    p=next(x for x in h['townProfiles'] if x['office']=='mayor' and x['county']=='屏东县' and x['town']==q)
    votes=sorted((int(x['number']),x['votes']) for x in h['rows'] if x['type']=='mayor' and x['level']=='town' and x['county']=='屏东县' and x['town']==q)
    assert votes==list(enumerate(vals[:3],1)) and [p[k] for k in F]==vals[3:]
assert len(U)==len({x['sourceCode'] for x in U})==463
assert all(sum(v for _,v in u['votes'])==u['statistics']['valid_votes'] and u['statistics']['valid_votes']+u['statistics']['invalid_votes']==u['statistics']['ballots_cast']<=u['statistics']['registered_voters'] for u in U)
src='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/voteData/'+quote('2018-107年地方公職人員選舉/縣市市長',safe='/')
P=[dict(url='https://web.cec.gov.tw/api/file/1a8a40a5-7a5a-41aa-ae91-07353fb95d93.pdf#page=1',sha256=d['originalSha256'],access='record',delivery='official_printed_station_return_with_explicit_village',pages=list(range(1,26)))]
P.extend(dict(url=src+'/'+k,sha256=v,access='record',delivery='public_archive_of_cec_original_files') for k,v in d['baseSourcesSha256'].items())
result=dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='mayor',ballot='regional',countyCode='10013',county='屏东县',candidates=cand,units=U,provenance=P,verification=dict(cec=dict(status='record',delivery='printed_and_structured_crosschecked'),nccu=dict(status='not_verified_at_village'),taiwanvotes=dict(status='not_verified_at_village')),mapRenderable=False,boundaryVersion=None)
pathlib.Path('10013.proposed.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
