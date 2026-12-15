"""Read-only #819 vs individual candidate archives. Run in the pinned input directory."""
import csv
import gzip
import hashlib
import io
import json
import tarfile
from collections import Counter
from pathlib import Path

FOUR = ('registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes')
CITIES = {'63000': 895, '66000': 899, '67000': 898, '68000': 897}
HEADS = {
    819: '35e12d4589bd045b79c3bbdfc1ff65e2ae0752a2',
    895: '629aaa2e3f56f9bd40f31857d3c046d14f84da6e',
    897: '0291468627620e486db7f61a6eaa155e02e7f775',
    898: 'a188ce762eb68f92888a370581fcfefb06b0692e',
    899: '0a021ee7b3e19b80ed6ff6fd5791394f1cafba26',
}

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def write_once(table, key, value):
    if key in table:
        raise ValueError(f'Duplicate input key: {key}')
    table[key] = value

def compare(a, b):
    common = a.keys() & b.keys()
    different = sorted(k for k in common if a[k] != b[k])
    return {
        'legacy': len(a), 'candidate': len(b), 'identical': len(common)-len(different),
        'legacyOnly': len(a.keys()-b.keys()), 'candidateOnly': len(b.keys()-a.keys()),
        'different': len(different),
        'sampleDifferences': [[k, a[k], b[k]] for k in different[:5]],
        'matchingByBallot': dict(sorted(Counter(k[3] for k in common if a[k] == b[k]).items())),
    }

def official(city):
    votes, stats, inputs = {}, {}, {}
    for path in sorted(Path('five').glob(f'{city}-??-precinct.json.gz')):
        inputs[path.name] = digest(path)
        for r in json.loads(gzip.decompress(path.read_bytes())):
            assert r['unit']=='precinct' and r['countyCode']==city and r['office']=='council'
            k=(city,r['electionDate'],r['office'],r['electorate'],r['contestId'],r['station'])
            s=tuple(r['statistics'][f] for f in FOUR)
            assert sum(r['candidateVotes'].values())==s[2] and s[2]+s[3]==s[1]<=s[0]
            write_once(stats,k,s)
            for candidate,v in r['candidateVotes'].items():
                write_once(votes,k+(candidate,),v)
    if not inputs:
        raise ValueError(f'Missing workbook partition for {city}')
    return votes,stats,inputs

def candidate(pr,city):
    path=Path(f'{pr}.tgz')
    votes,stats,held=set(),set(),set()
    values,fields={},{}
    with tarfile.open(path, 'r:gz') as t:
        files=[m for m in t.getmembers() if m.isfile()]
        assert len({m.name for m in files})==len(files)
        for member in files:
            kind=Path(member.name).name
            if kind not in ('station-candidate-votes.csv','station-voting-statistics.csv'):
                raise ValueError(member.name)
            for r in csv.DictReader(io.TextIOWrapper(t.extractfile(member),encoding='utf-8-sig')):
                k=tuple(r[x] for x in ('county_code','election_date','office','ballot','district_id','station'))
                assert k[0]==city and k[1]=='2026-11-28' and k[2]=='council'
                isheld=member.name.startswith('held-d4-opening-only/')
                assert isheld==(pr==899 and k[4]=='council:66000:04')
                if isheld: held.add(k)
                if kind=='station-candidate-votes.csv':
                    write_once(values,k+(r['candidate_id'],),int(r['votes']))
                    votes.add(k)
                else:
                    write_once(fields,k,tuple(int(r[f]) for f in FOUR))
                    stats.add(k)
    assert votes==stats
    sums=Counter()
    for k,v in values.items(): sums[k[:-1]] += v
    assert all(sums[k]==s[2] and s[2]+s[3]==s[1]<=s[0] for k,s in fields.items())
    return values,fields,held,digest(path)

out={'baseline':'85cd1448b198c6e72cd2ccea4ca6fb607c28b547','heads':HEADS,
     'policy':'Same CEC workbook; overlap is not independent evidence or production adoption. No mapping or recount changes.',
     'cities':{}}
for city,pr in CITIES.items():
    a,s,inputs=official(city)
    b,t,held,archive=candidate(pr,city)
    out['cities'][city]={'candidatePR':pr,'archiveSha256':archive,'legacyInputsSha256':inputs,
        'voteCells':compare(a,b),'stationBallotFourFieldRows':compare(s,t),
        'heldOpeningOnlyStations':len(held),'heldOpeningOnlyVoteCells':sum(k[:-1] in held for k in b)}
    for k in ('voteCells','stationBallotFourFieldRows'):
        if any(out['cities'][city][k][q] for q in ('different','legacyOnly','candidateOnly')):
            raise ValueError(json.dumps(out['cities'][city],ensure_ascii=False))
v,s,i=official('64000')
out['notComparedWithIndividualCandidate']={'64000':{'legacyVoteCells':len(v),'legacyStationBallotRows':len(s),'legacyInputsSha256':i}}
out['totalIdenticalVoteCells']=sum(r['voteCells']['identical'] for r in out['cities'].values())
out['totalIdenticalStationBallotRows']=sum(r['stationBallotFourFieldRows']['identical'] for r in out['cities'].values())
assert out['totalIdenticalVoteCells']+len(v)==147501
print(json.dumps(out,ensure_ascii=False,indent=2,sort_keys=True))
