"""Prepare Taichung 2026 council web_rows-style staging inputs, not production files."""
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
RESEARCH = '75e40b80e509a38e24e5230b862ce4ae16bd0816'
PREVIOUS = '55f8a66d19250ff1702062a3fe593eea37d1401c'
REPO = 'https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter'
HERE = 'sources/history-expansion/research/2026-taichung-council-precinct-votes'
STATS_SPECIAL = 'sources/history-expansion/research/2026-taichung-indigenous-council-village-returns'
STATS_REGULAR = 'sources/history-expansion/research/2026-taichung-regional-council-village-returns'
INPUTS = {
    'candidate-votes.csv.gz': (RESEARCH,HERE+'/candidate-votes.csv.gz','3ad69fdfc2c7988c8576285988bd14ee530bb235f98a0e9e5dac63ff7616a3e8'),
    'regional-candidate-votes.csv.gz': (RESEARCH,HERE+'/regional-candidate-votes.csv.gz','8d849fac1fbbc733bee49e800f2b4c1565b92adb128c29afbb98e4c5766664e5'),
    'history-2026.json': (BASE,'assets/history-2026.json','22122c3afa097293f7f1a5801449cdd00035d627d48695d1b0183f7d1063e7db'),
    'village.json': (BASE,'assets/village-elections/2026-council-regional/66000.json','865882e9c40291bcc46fd8b2e79eccbd68750da0451a3cd21fb63bde86421a8a'),
    'station-statistics.json.gz': (BASE,STATS_REGULAR+'/station-statistics.json.gz','6cba2a5dc1d5680cdc4920e888b95070475e38b124f6aa9fd8a780e44d79d714'),
    'station-ballot-statistics.json.gz': (PREVIOUS,STATS_SPECIAL+'/station-ballot-statistics.json.gz','7cb08ba9e834845ed83a3d6125c97f3c21007e0778815b9d96602e9cb726303c'),
}
FIELDS = ['valid_votes','invalid_votes','ballots_cast','registered_voters']
DATE, COUNTY = '2026-11-28','66000'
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
    contests = {c['contest_id']:c for c in main['contests'] if re.fullmatch(r'council:66000:(?:0[1-9]|1[0-7])',c['contest_id'])}
    assert len(contests)==17
    roster = defaultdict(dict)
    for r in main['candidacies']:
        if r['contest_id'] in contests:
            n = str(r['ballot_number'])
            assert n not in roster[r['contest_id']]
            roster[r['contest_id']][n] = r
    base_units = json.loads(files['village.json'])['units']
    unit_by_station = {s:u for u in base_units for s in u['stationIds']}
    assert len(unit_by_station)==sum(len(u['stationIds']) for u in base_units)==1980
    turnout = {}
    for fn in ('station-statistics.json.gz','station-ballot-statistics.json.gz'):
        for r in json.loads(gzip.decompress(files[fn])):
            assert r['countyCode']==COUNTY and r['electionDate']==DATE and r['office']=='council'
            key = (r['contestId'],r['station'])
            assert key not in turnout
            turnout[key] = r
    assert len(turnout)==5940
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
                      evidence_id='cec-66000-council-xls'))
            release[ballot] += 1
    assert len(votes)==25198 and len(profiles)==5940
    assert release=={'regional':14498,'plains':3960,'mountain':6740}
    for district, count, combined in [('15',1980,27),('16',590,9),('17',1390,4)]:
        contest=f'council:{COUNTY}:{district}'
        eligible = [r for (c,s),r in turnout.items() if c==contest]
        groups = [r for (c,s),r in turnout.items() if c==contest and r['statistics']['registered_voters'] and any(x['labelContinuationExcelRow'] for x in cells[c,s].values())]
        assert len(eligible)==count and len(groups)==combined
    D4='council:66000:04'
    assert stats_totals[D4]=={'valid_votes':116834,'invalid_votes':1790,'ballots_cast':118624,'registered_voters':174472}
    for contest, c in contests.items():
        assert totals[contest]=={r['candidate_id']:r['votes'] for r in roster[contest].values()},contest
        assert stats_totals[contest]=={f:c[f] for f in FIELDS},contest
    assert len(unit_votes)==len(base_units)==625
    for u in base_units:
        assert unit_votes[u['id']]==dict(u['votes']),u['id']
        assert unit_stats[u['id']]==u['statistics'],u['id']
    def partition(rows, fields, name):
        active = [r for r in rows if r['district_id']!=D4]
        opening = [r for r in rows if r['district_id']==D4]
        return {name+'.csv':csvfile(fields,active),
                'held-d4-opening-only/'+name+'.csv':csvfile(fields,opening)}
    assert sum(r['district_id']==D4 for r in profiles)==160
    assert sum(r['district_id']==D4 for r in votes)==1440
    payload = partition(profiles,KEY+FIELDS+['unit_id','scope_status','scope_members_json','statistics_page','statistics_row','evidence_id'],'station-voting-statistics')
    payload.update(partition(votes,KEY+['ballot_number','candidate_id','votes','original_village_label','source_sheet','source_excel_row','source_excel_column','source_continuation_excel_row','evidence_id'],'station-candidate-votes'))
    bundle = io.BytesIO()
    with tarfile.open(fileobj=bundle,mode='w',format=tarfile.USTAR_FORMAT) as tf:
        for n, raw in sorted(payload.items()):
            info = tarfile.TarInfo(n)
            info.size = len(raw)
            tf.addfile(info,io.BytesIO(raw))
    archive = gzip.compress(bundle.getvalue(),mtime=0)
    manifest = dict(status='candidate_intake_not_production',baselineMain=BASE,sourceResearch=RESEARCH,
        electionDate=DATE,countyCode=COUNTY,office='council',resultVersion='official_opening_workbook',
        officialWorkbook={'url':'https://vote.cec.gov.tw/home/assets/all.zip','sheetPattern':'第1–17選舉區',
        'member':'縣表3-2-66000','zipSha256':'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d',
        'xlsSha256':'d6e62ed4176adaf1c61006d09239249cafe8133b2f159565ae55d2b44658a67f'},
        inputs={n:dict(url=f'{REPO}/{rev}/{path}',sha256=sha) for n,(rev,path,sha) in INPUTS.items()},
        package={'file':'intake-csv.tar.gz','sha256':digest(archive),'members':{n:digest(b) for n,b in payload.items()}},
        key=['election_date','county_code','office','ballot','district_id','station'],
        stationStatisticsRecords=len(profiles),candidateVoteRecords=len(votes),candidateRecordsByBallot=dict(release),
        matchedRegionalVillageUnitsOpeningReconciliation=len(base_units),matchedDistricts=len(contests),
        ordinaryImport={'regionalCandidateCells':13058,'regionalStations':1820,'specialStagingCandidateCells':10700,'heldDistrictIncluded':False},
        heldOpeningOnly={'districtId':D4,'stations':160,'candidateCells':1440,'validVotes':116834,'invalidVotes':1790,'ballotsCast':118624,
          'courtEvidence':'https://github.com/AlexWei2048/taiwan-map-painter/pull/887',
          'courtDistrictTotals':{'validVotes':116833,'invalidVotes':1806,'ballotsCast':118639},
          'courtPrecinctRowsAvailable':False,'automaticImportAllowed':False},
        statisticsIncludedFor='validation_and_join_not_new_research_values',
        productionWriteBlockers=['existing_2026_builder_registry_requires_main_chat_admission',
            'special_ballots_no_production_unit_id_asserted',
            'district_04_opening_only_not_a_recount_do_not_import_with_recount_totals',
            'historical_geometry_not_confirmed'])
    dst.mkdir(parents=True,exist_ok=True)
    (dst/'intake-csv.tar.gz').write_bytes(archive)
    (dst/'intake-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(len(profiles),len(votes),len(base_units),len(contests),digest(archive))

if __name__=='__main__':
    build(*map(Path,sys.argv[1:]))
