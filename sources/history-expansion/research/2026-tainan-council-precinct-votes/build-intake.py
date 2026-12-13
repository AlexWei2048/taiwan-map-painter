"""Prepare Tainan 2026 council web_rows-style staging inputs, not production files."""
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

BASE = '85cd1448b198c6e72cd2ccea4ca6fb607c28b547'
RESEARCH = '90054b018f8e76f9dc229c48c887a5637b9c1e99'
PREVIOUS = '8e4fd2c9492234c616ea66a7ebbeb5b1f9bc1492'
REPO = 'https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter'
HERE = 'sources/history-expansion/research/2026-tainan-council-precinct-votes'
STATS_SPECIAL = 'sources/history-expansion/research/2026-tainan-indigenous-council-village-returns'
STATS_REGULAR = 'sources/history-expansion/research/2026-tainan-regional-council-village-returns'
INPUTS = {
    'candidate-votes.csv.gz': (RESEARCH,HERE+'/candidate-votes.csv.gz','a4999588fb3fbf4c203d7de39e6f2af05864fcb5c9e3baca6c0dbf7243d5dd81'),
    'regional-candidate-votes.csv.gz': (RESEARCH,HERE+'/regional-candidate-votes.csv.gz','83d9643574c0a51328ef7961e6f79f722916e0d9c20155d19a1eea6ff3c327f8'),
    'history-2026.json': (BASE,'assets/history-2026.json','22122c3afa097293f7f1a5801449cdd00035d627d48695d1b0183f7d1063e7db'),
    'village.json': (BASE,'assets/village-elections/2026-council-regional/67000.json','ba4493d10b8d15a8f196b717f5c96bf74ad8b09769066e7ddab53d273e83a8b9'),
    'station-statistics.json.gz': (BASE,STATS_REGULAR+'/station-statistics.json.gz','440998f35f08be5363e9a7008c4c694d781f35d293763059eec1d10bc6ddafec'),
    'station-ballot-statistics.json.gz': (PREVIOUS,STATS_SPECIAL+'/station-ballot-statistics.json.gz','6cef67eb3548d86375417672f68250b82893fec355892992329294ec8c071d01'),
}
FIELDS = ['valid_votes','invalid_votes','ballots_cast','registered_voters']
DATE, COUNTY = '2026-11-28','67000'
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
    contests = {c['contest_id']:c for c in main['contests'] if re.fullmatch(r'council:67000:(?:0[1-9]|1[0-3])',c['contest_id'])}
    assert len(contests)==13
    roster = defaultdict(dict)
    for r in main['candidacies']:
        if r['contest_id'] in contests:
            n = str(r['ballot_number'])
            assert n not in roster[r['contest_id']]
            roster[r['contest_id']][n] = r
    base_units = json.loads(files['village.json'])['units']
    unit_by_station = {s:u for u in base_units for s in u['stationIds']}
    assert len(unit_by_station)==sum(len(u['stationIds']) for u in base_units)==1563
    turnout = {}
    for fn in ('station-statistics.json.gz','station-ballot-statistics.json.gz'):
        for r in json.loads(gzip.decompress(files[fn])):
            assert r['countyCode']==COUNTY and r['electionDate']==DATE and r['office']=='council'
            key = (r['contestId'],r['station'])
            assert key not in turnout
            turnout[key] = r
    assert len(turnout)==4689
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
                             statistics_page=source_page,statistics_row=station,evidence_id='cec-station-tabulations'))
        for n, r in sorted(entries.items(), key=lambda item:int(item[0])):
            cid, v = r['candidateId'],int(r['votes'])
            totals[contest][cid] += v
            if uid: unit_votes[uid][cid] += v
            votes.append(dict(common,ballot_number=n,candidate_id=cid,votes=v,
                      original_village_label=r['sourceVillageLabel'],
                      source_sheet=r['sheet'],source_excel_row=r['excelRow'],source_excel_column=r['excelColumn'],
                      source_continuation_excel_row=r.get('labelContinuationExcelRow',''),
                      evidence_id='cec-67000-council-xls'))
            release[ballot] += 1
    assert len(votes)==18809 and len(profiles)==4689
    assert release=={'regional':12557,'plains':3126,'mountain':3126}
    for ballot, district in [('plains','12'),('mountain','13')]:
        contest=f'council:{COUNTY}:{district}'
        verified = [r for (c,s),r in turnout.items() if c==contest and r['statistics']['registered_voters'] and any(x['labelContinuationExcelRow'] for x in cells[c,s].values())]
        assert len(verified)==47
        assert all(any(x['labelContinuationExcelRow'] for x in cells[contest,r['station']].values()) for r in verified)
    combo=turnout['council:67000:13','0423']
    assert set(combo['evidenceOnlyScopeVillages'])=={'中興里','興農里'} and combo['statistics']['valid_votes']==3
    assert combo['scopeStatus']=='unresolved_ballot_scope'
    for contest, c in contests.items():
        assert totals[contest]=={r['candidate_id']:r['votes'] for r in roster[contest].values()},contest
        assert stats_totals[contest]=={f:c[f] for f in FIELDS},contest
    assert len(unit_votes)==len(base_units)==650
    for u in base_units:
        assert unit_votes[u['id']]==dict(u['votes']),u['id']
        assert unit_stats[u['id']]==u['statistics'],u['id']
    payload = {
        'station-voting-statistics.csv': csvfile(KEY+FIELDS+['unit_id','scope_status','scope_members_json','statistics_page','statistics_row','evidence_id'],profiles),
        'station-candidate-votes.csv': csvfile(KEY+['ballot_number','candidate_id','votes','original_village_label','source_sheet','source_excel_row','source_excel_column','source_continuation_excel_row','evidence_id'],votes),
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
        officialWorkbook={'url':'https://vote.cec.gov.tw/home/assets/all.zip','sheetPattern':'第1–13選舉區',
        'member':'縣表3-2-67000','zipSha256':'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d',
        'xlsSha256':'e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047'},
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
