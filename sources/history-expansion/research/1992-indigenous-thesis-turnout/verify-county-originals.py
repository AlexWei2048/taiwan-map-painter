"""Verify original-PDF fingerprints and the manually read positions against fixed Git/Pages."""
from pathlib import Path
import sys,json,hashlib
read=lambda p:Path(p).read_bytes()
bundle=json.loads(read(Path(__file__).with_name('county-original-scope.json')))
pdfs,git,live=sys.argv[1:]
g,p=read(git),read(live)
assert g==p and hashlib.sha256(g).hexdigest()==bundle['assetSha256']
for s in bundle['sources']:
    assert hashlib.sha256(read(Path(pdfs,s['file']))).hexdigest()==s['sha256']
e=json.loads(read(Path(__file__).with_name('evidence.json')))
d=json.loads(g)['ballots']
for typ, b in bundle['kaohsiungCounty'].items():
    coverage=d[typ]['counties']
    county=coverage['高雄县']
    assert county['profile']==b['profile']
    assert [sum(r[1][i] for r in county['towns']) for i in range(9)]==b['votesByBallotNumber']
    registered,cast,valid,invalid=b['profile']
    assert cast==valid+invalid and valid==sum(b['votesByBallotNumber']) and cast<=registered
    x=e['buckets'][typ]
    assert all(coverage[name]['profile']==v['main'] for name,v in x['countyRows'].items())
    assert coverage['高雄市']['profile']==x['kaohsiung']['baseline']
    assert coverage['高雄市']['profile']!=x['kaohsiung']['derivedCandidateProfile']
assert d['regional']['summaryProfiles']['county']['台北县']==bundle['taipeiCountyRegionalOnly']
print('PASS: 44 fixed county rows, 18 same-election county candidate cells, 8 turnout cells; old Kaohsiung City still unresolved')
