"""Prepare Taipei 2026 council web_rows-style staging inputs, not production files."""
from collections import Counter, defaultdict
from pathlib import Path
import csv
import gzip
import hashlib
import io
import json
import re
import sys
import tarfile

BASE = '3daacf625656d39e0281b376e146282f3d6da8e6'
RESEARCH = '3758a138676eb01d54a5e352df2a9b4cba56e087'
PREVIOUS = '5abf8d40f1c930caaddbe0190bfefe4bb7407aed'
REPO = 'https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter'
HERE = 'sources/history-expansion/research/2026-taipei-indigenous-precinct-candidate-votes'
STATS_SPECIAL = 'sources/history-expansion/research/2026-taipei-special-council-village-returns'
STATS_REGULAR = 'sources/history-expansion/research/2026-taipei-regional-council-village-returns'
INPUTS = {
    'candidate-votes.csv.gz': (RESEARCH,HERE+'/candidate-votes.csv.gz','767f148e82272e4c9c67908b6e4eae963a0dee891c82420f83ad1071f2de8d03'),
    'regional-candidate-votes.csv.gz': (RESEARCH,HERE+'/regional-candidate-votes.csv.gz','d85515cfdfa5a8ebf2c16d62a1595b53c7b14ea95493b9a27591d1e8a5e9158b'),
    'history-2026.json': (BASE,'assets/history-2026.json','22122c3afa097293f7f1a5801449cdd00035d627d48695d1b0183f7d1063e7db'),
    'regional-villages.json': (BASE,'assets/village-elections/2026-council-regional/63000.json','9f2f70abf4d7415e24d43b9ed45e7bc9d09cd5509dc19fb537791652f87d7bca'),
    'regional-statistics.json.gz': (BASE,STATS_REGULAR+'/station-statistics.json.gz','c942c797372417caf3c16a01e3312650e5c34d2399df4b235bd725f3ac3120b7'),
    'special-statistics.json.gz': (PREVIOUS,STATS_SPECIAL+'/station-ballot-statistics.json.gz','d96a592ec003d96a103996af649ecd507af83f98b2309dbef54cdea5511111f1'),
}
FIELDS = ['valid_votes','invalid_votes','ballots_cast','registered_voters']
DATE, COUNTY = '2026-11-28','63000'
KEY = ['county_code','election_date','office','ballot','district_id','station','town_name']

def digest(raw): return hashlib.sha256(raw).hexdigest()
def gzrows(raw): return csv.DictReader(io.StringIO(gzip.decompress(raw).decode('utf-8')))
def csvfile(fields,rows):
    out = io.StringIO(newline='')
    w = csv.DictWriter(out,fieldnames=fields,lineterminator='\n')
    w.writeheader()
    w.writerows(rows)
    return out.getvalue().encode()

def build(src, dst):
    files = {n:(src/n).read_bytes() for n in INPUTS}
    for n,raw in files.items(): assert digest(raw)==INPUTS[n][2],n
    main = json.loads(files['history-2026.json'])
    contests = {c['contest_id']:c for c in main['contests'] if re.fullmatch(r'council:63000:0[1-8]',c['contest_id'])}
    assert len(contests)==8
    roster = defaultdict(dict)
    for r in main['candidacies']:
        if r['contest_id'] in contests:
            n = str(r['ballot_number'])
            assert n not in roster[r['contest_id']]
            roster[r['contest_id']][n] = r
    base_units = json.loads(files['regional-villages.json'])['units']
    unit_by_station = {s:u for u in base_units for s in u['stationIds']}
    assert len(unit_by_station)==sum(len(u['stationIds']) for u in base_units)==1790
    turnout = {}
    for fn in ('regional-statistics.json.gz','special-statistics.json.gz'):
        for r in json.loads(gzip.decompress(files[fn])):
            assert r['countyCode']==COUNTY and r['electionDate']==DATE and r['office']=='council'
            key = (r['contestId'],r['station'])
            assert key not in turnout
            turnout[key] = r
    assert len(turnout)==5370
    cells = defaultdict(dict)
    for fn in ('regional-candidate-votes.csv.gz','candidate-votes.csv.gz'):
        for r in gzrows(files[fn]):
            contest = f"council:{COUNTY}:{int(r['district']):02d}"
            assert r.get('ballot','regional')==contests[contest]['electorate']
            key = (contest,r['station'])
            assert key in turnout and turnout[key]['town']==r['townOfficial']
            n = r['ballotNumber']
            assert n not in cells[key] and roster[contest][n]['candidate_id']==r['candidateId']
            assert int(r['votes'])>=0 and r['excelRow'].isdigit() and r['excelColumn'].isalpha()
            cells[key][n] = r
    assert set(cells)==set(turnout)
    profiles,votes = [],[]
    totals, stats_totals, unit_votes, unit_stats = (defaultdict(Counter) for _ in range(4))
    release = Counter()
    for (contest,station), p in sorted(turnout.items()):
        entries = cells[contest,station]
        assert entries.keys()==roster[contest].keys()
        ballot = p['electorate']
        vals = {r: p['statistics'][r] for r in FIELDS}
        assert 0<=vals['valid_votes']+vals['invalid_votes']==vals['ballots_cast']<=vals['registered_voters']
        eq = sum(int(x['votes']) for x in entries.values())
        assert eq==vals['valid_votes']
        common = dict(zip(KEY,(COUNTY,DATE,'council',ballot,contest,station,p['town'])))
        if ballot=='regional':
            u = unit_by_station[station]
            assert p['contestId']==u['contestId'] and p['town']==u['townOfficial'] and p['village']==u['nameOfficial']
            uid, scope, status = u['id'], [u['nameOfficial']], 'existing_official_mapping'
            unit_stats[uid].update(vals)
        else:
            # Keep the previous research scope only as evidence, never invent a production unit id.
            uid, scope, status = '', p['evidenceOnlyScopeVillages'], p['scopeStatus']
        stats_totals[contest].update(vals)
        source_page = p.get('statisticsPage') or p['source']['statisticsPage']
        profiles.append(dict(common,**vals,unit_id=uid,scope_status=status,
                             scope_members_json=json.dumps(scope,ensure_ascii=False,separators=(',',':')),
                             statistics_page=source_page,statistics_row=station))
        for n, r in sorted(entries.items(), key=lambda item:int(item[0])):
            cid, v = r['candidateId'],int(r['votes'])
            totals[contest][cid] += v
            if uid: unit_votes[uid][cid] += v
            votes.append(dict(common,ballot_number=n,candidate_id=cid,votes=v,
                      original_village_label=r['sourceVillageLabel'],
                      source_sheet=r['sheet'],source_excel_row=r['excelRow'],source_excel_column=r['excelColumn']))
            release[ballot] += 1
    assert len(votes)==37127 and len(profiles)==5370
    for contest, c in contests.items():
        assert totals[contest]=={r['candidate_id']:r['votes'] for r in roster[contest].values()},contest
        assert stats_totals[contest]=={f:c[f] for f in FIELDS},contest
    assert len(unit_votes)==len(base_units)==456
    for u in base_units:
        assert unit_votes[u['id']]==dict(u['votes']),u['id']
        assert unit_stats[u['id']]==u['statistics'],u['id']
    payload = {
        'station-voting-statistics.csv': csvfile(KEY+FIELDS+['unit_id','scope_status','scope_members_json','statistics_page','statistics_row'],profiles),
        'station-candidate-votes.csv': csvfile(KEY+['ballot_number','candidate_id','votes','original_village_label','source_sheet','source_excel_row','source_excel_column'],votes),
    }
    bundle = io.BytesIO()
    with tarfile.open(fileobj=bundle,mode='w',format=tarfile.USTAR_FORMAT) as tf:
        for n, raw in sorted(payload.items()):
            info = tarfile.TarInfo(n)
            info.size = len(raw)
            tf.addfile(info,io.BytesIO(raw))
    archive = gzip.compress(bundle.getvalue(),mtime=0)
    manifest = dict(status='candidate_intake_not_production',baselineMain=BASE,sourceResearch=RESEARCH,
        electionDate=DATE,countyCode=COUNTY,office='council',resultVersion='official_opening_workbook',
        officialWorkbook={'url':'https://vote.cec.gov.tw/home/assets/all.zip','sheetPattern':'第1–8選舉區',
        'member':'縣表3-2-63000','zipSha256':'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d',
        'xlsSha256':'d65ca9113e6ad4af2e9ac13091ab77d6ace36f7de522c280db08483bd1345612'},
        inputs={n:dict(url=f'{REPO}/{rev}/{path}',sha256=sha) for n,(rev,path,sha) in INPUTS.items()},
        package={'file':'intake-csv.tar.gz','sha256':digest(archive),'members':{n:digest(b) for n,b in payload.items()}},
        key=['election_date','county_code','office','ballot','district_id','station'],
        stationStatisticsRecords=len(profiles),candidateVoteRecords=len(votes),candidateRecordsByBallot=dict(release),
        matchedRegionalVillageUnits=len(base_units),matchedDistricts=len(contests),
        statisticsIncludedFor='validation_and_join_not_new_research_values',
        productionWriteBlockers=['existing_2026_builder_registry_requires_main_chat_admission',
            'special_ballots_no_production_unit_id_asserted',
            'historical_geometry_not_confirmed'])
    dst.mkdir(parents=True,exist_ok=True)
    (dst/'intake-csv.tar.gz').write_bytes(archive)
    (dst/'intake-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(len(profiles),len(votes),len(base_units),len(contests),digest(archive))

if __name__=='__main__':
    build(*map(Path,sys.argv[1:]))
