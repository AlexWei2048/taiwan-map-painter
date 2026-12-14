"""Prepare Taoyuan 2026 council web_rows-style staging inputs, not production files."""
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
RESEARCH = '7373d5721498cc5b45c8fd382a55488d9f2e8508'
PREVIOUS = '817587cd010fc0dd8bd6bdb1496db3de432896e8'
REPO = 'https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter'
HERE = 'sources/history-expansion/research/2026-taoyuan-council-precinct-votes'
STATS_SPECIAL = 'sources/history-expansion/research/2026-taoyuan-special-council-village-returns'
STATS_REGULAR = 'sources/history-expansion/research/2026-taoyuan-regional-council-village-returns'
INPUTS = {
    'candidate-votes.csv.gz': (RESEARCH,HERE+'/candidate-votes.csv.gz','1203fc5d48d42e55ac5eaa396e4457a96bb476b4780e3b826ef53c5d60ce8506'),
    'regional-candidate-votes.csv.gz': (RESEARCH,HERE+'/regional-candidate-votes.csv.gz','fdff5d3e321e81486eaeda17495a487b5361352e6917b0958684327e04f734fb'),
    'history-2026.json': (BASE,'assets/history-2026.json','22122c3afa097293f7f1a5801449cdd00035d627d48695d1b0183f7d1063e7db'),
    'village.json': (BASE,'assets/village-elections/2026-council-regional/68000.json','d30146818f6e85651fac72221fb77910fe095bdd9b85738667632621608c47f1'),
    'station-statistics.json.gz': (BASE,STATS_REGULAR+'/station-statistics.json.gz','cf06530cf242eda4463e5fb9c866c82f331f1a77541b3aab22522ff9e76cd054'),
    'station-ballot-statistics.json.gz': (PREVIOUS,STATS_SPECIAL+'/station-ballot-statistics.json.gz','07605cb7d9b2935b1d6fabfd5686f880ddb710b1ee7eade6d620bf4d4898a15a'),
}
FIELDS = ['valid_votes','invalid_votes','ballots_cast','registered_voters']
DATE, COUNTY = '2026-11-28','68000'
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
    contests = {c['contest_id']:c for c in main['contests'] if re.fullmatch(r'council:68000:(?:0[1-9]|1[0-4])',c['contest_id'])}
    assert len(contests)==14
    roster = defaultdict(dict)
    for r in main['candidacies']:
        if r['contest_id'] in contests:
            n = str(r['ballot_number'])
            assert n not in roster[r['contest_id']]
            roster[r['contest_id']][n] = r
    base_units = json.loads(files['village.json'])['units']
    unit_by_station = {s:u for u in base_units for s in u['stationIds']}
    assert len(unit_by_station)==sum(len(u['stationIds']) for u in base_units)==1479
    turnout = {}
    for fn in ('station-statistics.json.gz','station-ballot-statistics.json.gz'):
        for r in json.loads(gzip.decompress(files[fn])):
            assert r['countyCode']==COUNTY and r['electionDate']==DATE and r['office']=='council'
            key = (r['contestId'],r['station'])
            assert key not in turnout
            turnout[key] = r
    assert len(turnout)==4437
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
                      evidence_id='cec-68000-council-xls'))
            release[ballot] += 1
    assert len(votes)==36714 and len(profiles)==4437
    assert release=={'regional':16008,'plains':8874,'mountain':11832}
    for ballot, district, valid, subtotal in [('plains','13',22,86),('mountain','14',11,32)]:
        contest=f'council:{COUNTY}:{district}'
        a,b=(turnout[contest,n] for n in ('0483','0484'))
        assert a['officialOnlineScope'][0]['village']=='大信里'
        assert a['statistics']['valid_votes']==valid
        assert sum(x['statistics']['valid_votes'] for x in (a,b))==subtotal
        assert all(x['sourceVillageLabel']=='大信里' and x['excelRow']=='491' for x in cells[contest,'0483'].values())
        assert a['scopeStatus']=='unresolved_ballot_scope'
    combo=turnout['council:68000:14','0673']
    assert combo['evidenceOnlyScopeVillages']==['大海里','竹圍里'] and combo['statistics']['valid_votes']==10
    assert all(x['excelRow']=='683' and x['labelContinuationExcelRow']=='684' for x in cells['council:68000:14','0673'].values())
    for contest, c in contests.items():
        assert totals[contest]=={r['candidate_id']:r['votes'] for r in roster[contest].values()},contest
        assert stats_totals[contest]=={f:c[f] for f in FIELDS},contest
    assert len(unit_votes)==len(base_units)==529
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
        officialWorkbook={'url':'https://vote.cec.gov.tw/home/assets/all.zip','sheetPattern':'第1–14選舉區',
        'member':'縣表3-2-68000','zipSha256':'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d',
        'xlsSha256':'953d8d9d2ea1746d47caccff0176093d87a5f7fd26b8231a564dd35d3cc98e54'},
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
