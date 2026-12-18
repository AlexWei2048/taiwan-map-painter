"""Compare 34 held scopes with published aggregate reporting assets, without importing."""
import collections as C
import gzip
import hashlib
import json
from pathlib import Path
import sys

root = Path(sys.argv[1])
base = sys.argv[2]
hashes = {}
def load(name, published=False, expected=None):
    data = (root / name).read_bytes()
    sha = hashlib.sha256(data).hexdigest()
    hashes[name] = sha
    if expected:
        assert sha == expected, name
    if published:
        assert data == (root / ('live-' + name)).read_bytes(), name
    return gzip.decompress(data) if name.endswith('.gz') else data

old = json.loads(load('remaining-published-coverage-receipt.json.gz'))
index = json.loads(load('rollup-review-index.json.gz'))['records']
keys = {(r['sourceRecord']['path'], r['sourceRecord']['line']): r for r in index}
pending = [g for g in old['groups'] if g['status'] == 'no_published_station_rows']
assert len(pending) == 34 and len({tuple(g['loc']) for g in pending}) == 34
wanted = {(g['county'], g['ballot']) for g in pending}
production = {}
for ext in ('917', '919-920'):
    n = '2026-council-reporting-extension-' + ext + '.json'
    for e in json.loads(load(n, True))['files']:
        key = e['countyCode'], e['ballot']
        if key in wanted:
            assert key not in production
            units = json.loads(load(Path(e['file']).name, True, e['sha256']))['units']
            assert all(u['unitId'] is None for u in units)
            production[key] = (e['file'], units)

output = []
totals = C.Counter()
sources = {name: load(name).splitlines() for name in {g['loc'][0] for g in pending}}
for g in pending:
    path, line = g['loc']
    r = keys[path, line]
    source = json.loads(sources[path][line-1])
    records = source.get('originalStations', source.get('officialNonoverlappingRows'))
    votes = C.Counter()
    stats = C.Counter()
    for s in records:
        assert sum(s['votes'].values()) == s['statistics']['valid_votes']
        assert s['statistics']['valid_votes'] + s['statistics']['invalid_votes'] == s['statistics']['ballots_cast']
        votes.update({r['candidateIdsByOfficialBallotNumber'][n]: v for n, v in s['votes'].items()})
        stats.update(s['statistics'])
    stations = {s['station'] for s in records}
    assert stations == set(g['stations'])
    sites = {s['station']: s['excelRows'] for s in r['originalStations']}
    assert set(sites) == stations
    file, units = production.get((g['county'], g['ballot']), (None, []))
    matched = []
    for u in units:
        if u['contestId'] != g['contest'] or u['townOfficial'] != g['town']:
            continue
        us = {s['station']: s['rows'] for s in u['stationEvidence']}
        if not stations.intersection(us):
            continue
        same = stations == set(us)
        matched.append(dict(reportingKey=u['reportingKey'], researchPR=u['researchPR'],
            stations=sorted(us), stationIntersection=sorted(stations.intersection(us)),
            originalMembers=u['originalMembers'], exactStationSet=same,
            exactSourceRows=same and sites == us and all(s['sheet'] == r['worksheet'] for s in u['stationEvidence']),
            exactStatistics=dict(stats) == u['statisticsAfter'],
            exactCandidateControl=dict(votes) == u['candidateVotesControlOnly'],
            publishedStatistics=u['statisticsAfter']))
    matched.sort(key=lambda x: x['reportingKey'])
    status = ('no_reporting_asset' if not file else 'no_station_overlap' if not matched
        else 'exact_reporting_statistics_only' if any(all(m[x] for x in ('exactStationSet','exactSourceRows','exactStatistics','exactCandidateControl')) for m in matched)
        else 'same_station_set_requires_review' if any(m['exactStationSet'] for m in matched)
        else 'different_reporting_scope')
    totals[status] += 1
    output.append(dict(group=g['loc'], county=g['county'], town=g['town'], contest=g['contest'], ballot=g['ballot'],
        originalMembers=r['originalMembersAsRecorded'], originalStations=sorted(stations), originalStatistics=dict(stats),
        originalCandidateControl=dict(votes), productionFile=file, matchingUnits=matched, status=status,
        newPrecinctVotes=0, mayAllocate=False))
print(json.dumps(dict(verifiedMain=base, groups=output, counts=totals, sha256=hashes, productionWrite=False),
    sort_keys=True, ensure_ascii=False, separators=(',', ':')))
