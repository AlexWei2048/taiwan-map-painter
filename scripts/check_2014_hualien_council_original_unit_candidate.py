#!/usr/bin/env python3
"""Read-only check of the 2014 Hualien original statistical groups; no map or data writes."""
import csv, gzip, hashlib, json
from collections import Counter, defaultdict
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
def load(p): return json.loads((ROOT/p).read_bytes())
def sha(p): return hashlib.sha256((ROOT/p).read_bytes()).hexdigest()
C=load('reports/pr-backlog/20261215-lifecycle-730-original-unit-candidate.json')
D='sources/history-expansion/research/2014-hualien-council-precinct-villages/'
assert sha(D+'cec-precinct-votes.pdf')==C['sourceSha256']
proof=load(D+'crosscheck.json')
assert proof['sha256']==C['sourceSha256']
fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
formal=load('assets/history-local-2014.json')
town=load('assets/history-council-town-2014.json')
intake=load('assets/village-precincts/hualien-intake.json')
with gzip.open(ROOT/D/'village-aggregates.csv.gz','rt',encoding='utf-8-sig',newline='') as f:
    raw={(r['ballot'],r['district_id'],r['town_original'],r['village_original']):r for r in csv.DictReader(f)}
assert len(raw)==531
seen=set(); contests=defaultdict(Counter); towns=defaultdict(Counter); cell_count=0
for batch in C['ballots']:
    ballot=batch['ballot']; p=batch['sourcePath']
    receipt,=[x for x in intake['files'] if x['file']==p]
    assert sha(p)==receipt['sha256']
    official=load(p)
    stations={x['station']:x for x in official['stations']}
    assert len(stations)==300
    station_used=set()
    for g in batch['groups']:
        k=(ballot,g['contestId'],g['townOriginal'],g['villageOriginal'])
        assert k not in seen and k in raw
        seen.add(k); orig=raw[k]
        assert g['scopeStatus']=='original_statistical_unit_only' and g['villageCode'] is None and g['boundaryStatus']=='unverified'
        assert not orig['official_village_code']
        assert {int(x['id']) for x in g['stations']}=={int(x) for x in orig['station_ids'].split(';')}
        gs=Counter(); gv=Counter()
        for ev in g['stations']:
            sid=ev['id']; s=stations[sid]
            assert sid not in station_used and s['contestId']==g['contestId'] and s['townOriginal']==g['townOriginal'] and s['villageOriginal']==g['villageOriginal']
            assert s['sourcePages']==ev['sourcePages'] and s['sourceRow']==ev['sourceRow']
            station_used.add(sid); gs.update(s['statistics'])
            gv.update({v['candidateId']:v['votes'] for v in s['votes']})
        assert dict(gs)==g['statistics'] and dict(gv)==g['votes']
        assert all(int(orig[f])==g['statistics'][f] for f in fields)
        assert {k.rsplit(':',1)[1]:v for k,v in g['votes'].items()}==json.loads(orig['candidate_votes_json'])
        assert sum(g['votes'].values())==g['statistics']['valid_votes']
        assert g['statistics']['valid_votes']+g['statistics']['invalid_votes']==g['statistics']['ballots_cast']<=g['statistics']['registered_voters']
        contests[g['contestId']].update(g['statistics']);contests[g['contestId']].update(g['votes'])
        towns[(g['contestId'],g['townOriginal'])].update(g['votes'])
        cell_count+=len(g['votes'])
    assert station_used==set(stations)
assert seen==set(raw) and cell_count==3219
parent_checks=0
for c in formal['contests']:
    if c['contest_id'] not in contests:continue
    for f in fields:
        assert c[f]==contests[c['contest_id']][f],(c['contest_id'],f)
        parent_checks+=1
assert parent_checks==40
candidate_checks=0
for cid,v in contests.items():
    for c in formal['candidacies']:
        if c['contest_id']!=cid:continue
        assert c['votes']==v[c['candidacy_id']],c['candidacy_id']
        candidate_checks+=1
assert candidate_checks==58
town_checks=0
for c in town['contests']:
    if c['county']!='花莲县':continue
    for r in c['rows']:
        k=(c['contest_id'],r['town_official'])
        cid=c['contest_id']+':'+str(r['ballot_number'])
        assert k in towns and cid in towns[k] and towns[k][cid]==r['votes'],(k,cid)
        town_checks+=1
assert town_checks==222
print(json.dumps({'originalGroups':len(seen),'groupVoteCells':cell_count,'groupStatistics':len(seen)*4,'stationRows':900,'districtStatisticsChecks':parent_checks,'candidateDistrictChecks':candidate_checks,'candidateTownChecks':town_checks,'newLegalMappings':0,'exactBoundaries':0},ensure_ascii=False))
