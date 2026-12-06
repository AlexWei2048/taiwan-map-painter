import hashlib, json, sys
from pathlib import Path
p=Path(__file__).resolve().parent
b=json.loads((p/'returns.json').read_text())
repo=p.parents[3]
if len(sys.argv)>1:
    assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()==b['source']['sha256']
stage=json.loads((repo/'sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json').read_text())
orig=next(x for x in stage['districts'] if x['county']=='連江縣')
assert orig['townReturns'] is None
assert [(x['number'],x['name'],x['votes'],x['elected']) for x in orig['candidates']]==[(x['number'],x['name'],x['votes'],x['elected']) for x in b['candidates']]
assert len(b['towns'])==4 and len(b['candidates'])==3
assert [sum(t['votesByNumber'][i] for t in b['towns']) for i in range(3)]==[c['votes'] for c in b['candidates']]
assert all(sum(t['votesByNumber'])==t['valid_votes_derived'] for t in b['towns'])
c=b['countyStatistics']; d=b['verification']['townBallotsDiscrepancy']
assert sum(t['registered_voters'] for t in b['towns'])==c['registered_voters']
assert sum(t['valid_votes_derived'] for t in b['towns'])==c['valid_votes']
assert c['valid_votes']+c['invalid_votes']==c['ballots_cast']
assert all(orig['statistics'][k]==v for k,v in c.items() if type(v) is int)
assert sum(t['publishedBallotsPending'] for t in b['towns'])==d['reportedTownSum']==d['publishedCounty']+d['difference']==2475
assert d['southPublishedStationSum']==1364
print('1991 Lienchiang: 12 previously unstaged town candidate values, 4 electorate totals, 4 derived valid totals, township ballots withheld pending reconciliation.')
