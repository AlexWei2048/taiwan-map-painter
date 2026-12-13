"""Research only. Run fetch-inputs.sh and verify.py first; see MAYOR-INTAKE.md."""
import argparse
from collections import Counter, defaultdict
import csv
import gzip
from hashlib import sha256
import io
import json
from pathlib import Path

CITIES = {'64000': (2089, 893, 1407, 7035), '66000': (1980, 625, 1980, 5940),
          '67000': (1563, 650, 1563, 6252)}
FIELDS = ('registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes')

def read(path):
    data = path.read_bytes()
    return json.loads(gzip.decompress(data) if path.suffix == '.gz' else data)

def unique(records, key):
    result = {}
    for r in records:
        k = key(r)
        assert k not in result, k
        result[k] = r
    return result

def sha(path):
    return sha256(path.read_bytes()).hexdigest()

def csv_file(out, path, heading, rows):
    stream = io.StringIO(newline='')
    writer = csv.writer(stream, lineterminator='\n')
    writer.writerow(heading)
    writer.writerows(rows)
    dst = out / path
    dst.write_bytes(gzip.compress(stream.getvalue().encode(), mtime=0))
    return {'path': path, 'rows': len(rows), 'sha256': sha(dst)}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('inputs', type=Path)
    p.add_argument('tracked', type=Path)
    p.add_argument('baseline', type=Path)
    p.add_argument('output', type=Path)
    p.add_argument('--main', required=True)
    a = p.parse_args()
    a.output.mkdir(exist_ok=True, parents=True)
    inputs, tracked, baseline = a.inputs, a.tracked, a.baseline
    original = read(inputs/'out/sources.json')
    frozen = read(tracked/'sources.json')
    assert original == frozen, "Original replay changed"
    assert sha(inputs/'all-home.zip') == original['zipSha256']
    for path in sorted((inputs/'out').iterdir()):
        assert path.read_bytes() == (tracked/path.name).read_bytes(), path
    history = read(baseline/'current-history.json')
    released = read(baseline/'village-2026-precincts.json')
    assert released['date'] == '2026-11-28'
    assert not any(r['office']=='mayor' and r['code'] in CITIES for r in released['batches'])
    adopted = read(baseline/'village-precinct-intake.json')
    assert not any(d['id'].startswith('2026-mayor') for d in adopted['datasets'])
    queue = read(baseline/'queue.json')['tasks']
    old = unique([r for f in sorted(inputs.glob('precinct-votes-*.json.gz')) for r in read(f)],
                 lambda r:r['station'])
    assert len(old) == 682
    report = {'status':'candidate_only', 'parentResearchPR':817, 'priorResearchPR':816,
              'verifiedMain':a.main, 'electionDate':'2026-11-28', 'nature':'regular',
              'archive':{'url': original['url'], 'sha256': original['zipSha256']},
              'baselineHashes': {f:sha(baseline/f) for f in
                ('current-history.json','village-2026-precincts.json','village-precinct-intake.json','queue.json')},
              'cities':{}, 'remaining':['主 Chat 独立复验、正式逐所接入及统一发布。',
                '无当届精确村里边界声明；只用生产既有村里所号成员关系。',
                '682所既有 #816 范围参加对账但不重复输出。',
                'CEC原件重放与上级同源对账不等于三源独立验证。']}
    for code,(stations_n,villages_n,fresh_n,cells_n) in CITIES.items():
        old_scope = old if code=='64000' else {}
        meta = original['cities'][code]
        ballots = unique(meta['candidates'].values(),lambda r:r['candidateId'])
        new = unique([r for f in sorted((inputs/'out').glob(code+'-precinct-*.json.gz')) for r in read(f)],
                     lambda r:r['station'])
        assert len(new) == fresh_n and new.keys().isdisjoint(old_scope)
        all_votes = {s:r['candidateVotes'] for s,r in (old_scope | new).items()}
        station_stats = unique(read(inputs/f'{code}-station-statistics.json.gz'),lambda r:r['station'])
        assert len(all_votes) == stations_n and all_votes.keys() == station_stats.keys()
        main_file = baseline/f'{code}-main-villages.json'
        main = read(main_file)
        assert main['electionDate']=='2026-11-28' and main['office']=='mayor' and main['ballot']=='regional'
        units = unique(main['units'],lambda r:r['id'])
        assert len(units)==villages_n
        station_to_unit = {}
        town_votes, town_stats = defaultdict(Counter), defaultdict(Counter)
        for unit in units.values():
            assert unit['unitType']=='village' and unit['stationIds'],unit['id']
            votes, stats = Counter(), Counter()
            for station in unit['stationIds']:
                assert station not in station_to_unit,(code,station)
                station_to_unit[station] = unit
                evidence = station_stats[station]
                assert evidence['townCecId']==unit['cecTownId'],(code,station)
                assert evidence.get('villageCecId')==unit.get('cecVillageId'),(code,station)
                v,four = all_votes[station], evidence['statistics']
                assert v.keys()==ballots.keys()
                assert all(type(k) is int and k >= 0 for k in v.values())
                n,b,valid,invalid = (four[k] for k in FIELDS)
                assert 0 <= b <= n and b == valid+invalid and sum(v.values())==valid
                votes.update(v)
                stats.update(four)
            assert dict(votes)==dict(unit['votes']),(code,unit['id'],'votes')
            assert dict(stats)==unit['statistics'],(code,unit['id'],'stats')
            town_votes[unit['town']].update(votes)
            town_stats[unit['town']].update(stats)
        assert all_votes.keys()==station_to_unit.keys()
        official_city = [r for r in history['rows'] if r.get('candidateId') in ballots]
        town_expected = unique([r for r in official_city if r['level']=='town'],
                               lambda r:(r['town'],r['candidateId']))
        assert {(t,cid) for t in town_votes for cid in ballots}==town_expected.keys()
        for town, vals in town_votes.items():
            assert all(town_expected[town,cid]['votes']==v for cid,v in vals.items()), (code,town)
        city_rows = unique([r for r in official_city if r['level']=='county'],lambda r:r['candidateId'])
        city_votes=Counter()
        for v in town_votes.values(): city_votes.update(v)
        assert {c:(int(city_rows[c]['number']),v) for c,v in city_votes.items()}=={
          c:(int(r['ballotNumber']),city_rows[c]['votes']) for c,r in ballots.items()}
        profiles=unique([r for r in history['townProfiles'] if r['office']=='mayor'
                         and r['county']==main['county'] and r['town'] in town_stats],lambda r:r['town'])
        assert profiles.keys()==town_stats.keys()
        for town, stats in town_stats.items():
            assert {k:profiles[town][k] for k in FIELDS}==dict(stats),(code,town,stats)
        vote_rows, station_rows = [], []
        for station,row in sorted(new.items()):
            u=station_to_unit[station]
            assert row['originalRow'] > 5
            for cid,b in sorted(ballots.items(), key=lambda i:int(i[1]['ballotNumber'])):
                vote_rows.append((code,'2026-11-28','mayor','regional','00',station,
                                  int(b['ballotNumber']),cid,row['candidateVotes'][cid],row['originalRow']))
            station_rows.append((code,station,u['id'],row['town'],row['villageOriginal'],
                                  *(row['statistics'][k] for k in FIELDS),row['originalRow']))
        assert len(vote_rows)==cells_n
        keys={u['townCode'] for u in units.values()}
        tasks=[r['id'] for r in queue if r['year']==2026 and r['office']=='mayor'
               and r['ballot']=='regional' and r.get('townCode') in keys]
        report['cities'][code]={
          'member':meta['member'], 'memberSha256':meta['memberSha256'], 'sheet':meta['sheet'],
          'originalCandidateColumns':meta['candidates'], 'baselineVillageSha256':sha(main_file),
          'baselineVillagePath':f'assets/village-elections/2026-mayor-regional/{code}.json',
          'relatedVillageTasksNoClosure': sorted(set(tasks)), 'townsReconciled':len(town_stats),
          'stationTotalsReconciled':len(all_votes), 'villageTotalsReconciled':len(units),
          'priorStationsExcluded':len(old_scope),
          'votes':csv_file(a.output,code+'-candidate-votes.csv.gz',
             ('county_code','election_date','office','ballot','district_id','station','ballot_number',
              'candidate_id','votes','source_excel_row'),vote_rows),
          'supportOnly':csv_file(a.output,code+'-station-controls.csv.gz',
             ('county_code','station','baseline_village_unit_id','town_original','village_original',
               *FIELDS,'source_excel_row'),station_rows)}
    (a.output/'mayor-intake-manifest.json').write_text(
        json.dumps(report, ensure_ascii=False, sort_keys=True, indent=2)+'\n',encoding='utf-8')
    print([(c,v['votes']['rows'],v['supportOnly']['rows'],v['villageTotalsReconciled'],v['townsReconciled'])
           for c,v in report['cities'].items()])

if __name__=='__main__':
    main()
