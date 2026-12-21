"""Convert separately verified 2018 CEC election returns without splitting scope."""
from pathlib import Path
import json
from urllib.parse import quote
root = Path(__file__).resolve().parents[1]
def read(name):
    return json.loads((root / name).read_text())
def write(name, obj, compact=False):
    (root / name).write_text(json.dumps(obj, ensure_ascii=False, indent=None if compact else 2, separators=(',', ':') if compact else None)+'\n')
p = read('reports/research-handoffs/20261221-2018-lienchiang-mayor/matsu-preflight.json')
h = read('assets/history-local-2018.json')
c = next(c for c in h['contests'] if c['contest_id']==p['contest'])
fields = ['registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes']
cands = sorted((x for x in h['candidacies'] if x['contest_id']==p['contest']),key=lambda x:int(x['ballot_number']))
cs = [dict(id=x['candidacy_id'], number=x['ballot_number'], name=x['candidate_name'], nameOfficial=x['candidate_name_official'], party=x['party_name'], gender=x['gender'], incumbent=x['incumbent_at_election'], officialElected=x['elected_official']) for x in cands]
assert c['election_date']=='2018-11-24' and len(cs)==4
assert [a['votes'] for a in cands]==p['countyTotals'][:4]==p['additionalVerification']['cecPrintedSummary']['candidateVotesByBallotNumber']
scope=p['additionalVerification']['publishedStationScope']
geo = {x['nameOfficial']:x for x in read('assets/village-history/2019-11-21/09007.json')}
alias=scope['sourceSpellingVariants']
units=[]
seen=set()
for i, r in enumerate(p['recordedCountingUnits'],1):
    raw=r['printedLabel'].split('、')
    announcement=scope['sourceGroups'][i-1]
    assert set(raw)=={alias.get(s,s) for s in announcement.split('、')}
    assert not seen.intersection(raw)
    seen.update(raw)
    t=r['statistics']; assert sum(r['candidateVotes'])==t['valid_votes'] and t['valid_votes']+t['invalid_votes']==t['ballots_cast']<=t['registered_voters']
    places=[geo[n] for n in raw]
    assert all(x['town']==r['town'] and x['townId']==places[0]['townId'] for x in places)
    single=len(raw)==1
    assert single==(i==1)
    st=r['sourceStationId']; assert st==str(i)
    units.append(dict(id='2018-mayor:09007:station:'+st,county='连江县',countyOfficial='連江縣',countyCode='09007',town=r['town'],townOfficial={'南竿乡':'南竿鄉','北竿乡':'北竿鄉','莒光乡':'莒光鄉','东引乡':'東引鄉'}[r['town']],townCode=places[0]['townId'],name='、'.join(x['name'] for x in places),nameOfficial=r['printedLabel'],sourceCode='090070100001' if single else None,originalReportingCode=st,districtCode='00',unitType='village' if single else 'combined',memberSourceCodes=[],statistics={k:t[k] for k in fields},votes=[[cand['id'],v] for cand,v in zip(cs,r['candidateVotes'])],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceGrain='explicit_village_subtotal' if single else 'combined_reporting_unit',publishedScopeLabel=announcement))
assert len(seen)==22 and len(units)==9
assert [sum(u['statistics'][k] for u in units) for k in fields]==[c[k] for k in fields]
archive='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/voteData/'+quote('2018-107年地方公職人員選舉/縣市市長',safe='/')
prov=[dict(url=archive+'/'+k,sha256=v,access='record',delivery='public_archive_of_cec_original_files') for k,v in p['sourceSha256'].items()]
prov.extend([dict(url=p['additionalVerification']['cecPrintedSummary']['url'],sha256=p['additionalVerification']['cecPrintedSummary']['sha256'],access='record',delivery='official_printed_county_summary',pages=[328]),dict(url=scope['url'],access='record',delivery='contemporaneous_county_election_notice_explicit_voter_scope'),dict(url=p['additionalIndependentSource'],access='record',delivery='contemporaneous_dongyin_candidate_votes_and_ballots')])
file='assets/village-elections/2018-mayor-regional/09007.json'
write(file,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='mayor',ballot='regional',countyCode='09007',county='连江县',candidates=cs,units=units,provenance=prov,verification=dict(cec=dict(status='record',delivery='official_electronic_return_with_contemporaneous_scope_notice'),nccu=dict(status='not_verified_at_village'),taiwanvotes=dict(status='not_verified_at_village')),mapRenderable=False,boundaryVersion=None),True)
manifest=read('assets/village-elections/manifest.json')
d=next(d for d in manifest['datasets'] if d['id']=='2018-mayor-regional')
d['counties']=[e for e in d['counties'] if e['code']!='09007']
d['counties'].append(dict(code='09007',name='连江县',file=file,units=9,villages=1,combined=8,unresolved=0,towns=4,expectedVillageCount=None))
d['unitCount']=sum(x['units'] for x in d['counties'])
d['candidateVoteCells']=sum(sum(len(u['votes']) for u in read(x['file'])['units']) for x in d['counties'])
write('assets/village-elections/manifest.json',manifest)
