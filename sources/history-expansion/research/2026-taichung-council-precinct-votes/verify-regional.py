"""Replay CEC 3-2 Taichung regional precinct columns against current main references."""
import csv
import gzip
import hashlib
import io
import json
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
import xlrd

archive, stats, villages, baseline, out = map(Path, sys.argv[1:])
def pinned(path, sha):
    data = path.read_bytes()
    assert hashlib.sha256(data).hexdigest() == sha, path
    return data
pinned(archive,'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d')
station_stats = json.loads(gzip.decompress(pinned(stats,'6cba2a5dc1d5680cdc4920e888b95070475e38b124f6aa9fd8a780e44d79d714')))
village_data = json.loads(pinned(villages,'865882e9c40291bcc46fd8b2e79eccbd68750da0451a3cd21fb63bde86421a8a'))['units']
main = json.loads(baseline.read_bytes())
with zipfile.ZipFile(archive) as z:
    member, = [n for n in z.namelist() if '縣表3-2-66000' in n and n.endswith('.xls')]
    xls = z.read(member)
assert hashlib.sha256(xls).hexdigest() == 'd6e62ed4176adaf1c61006d09239249cafe8133b2f159565ae55d2b44658a67f'
workbook = xlrd.open_workbook(file_contents=xls)
stat_by_station = {r['station']:r for r in station_stats}
assert len(stat_by_station) == len(station_stats) == 1980
seen = set()
by_village = defaultdict(Counter)
registered_by_village = defaultdict(Counter)
candidate_cells = []
audit = {'member':member,'districts':[], 'villageCandidateDifferences':[], 'villageStatisticsDifferences':[],
         'electionDate':'2026-11-28','resultVersion':'official_election_night_precinct_return','ballot':'regional','countyCode':'66000','verifiedVillageAliases':[]}

turnout_fields = ('valid_votes','invalid_votes','ballots_cast','registered_voters')
def integer(n):
    return int(str(n).replace(',',''))
for district in range(1,15):
    district_start = len(seen)
    sh = workbook.sheet_by_name(f'第{district}選舉區')
    contest_id = f'council:66000:{district:02d}'
    candidates = {int(c['ballot_number']):c for c in main['candidacies'] if c['contest_id']==contest_id}
    k = len(candidates)
    assert set(candidates) == set(range(1,k+1))
    assert sh.cell_value(1,k+3) and '有效票數' in sh.cell_value(1,k+3).replace(' ','').replace('\n','')
    source_names = {i:sh.cell_value(2,i+2).split('\n') for i in candidates}
    assert all(int(n[0]) == i for i,n in source_names.items())
    town_totals, station_totals = {}, defaultdict(Counter)
    num_zero = 0
    for rownum in range(5,sh.nrows):
        row = sh.row_values(rownum)
        if row[0]:
            town = row[0]
            assert not row[2] and town not in town_totals
            town_totals[town] = [integer(x) for x in row[3:3+k+7]]
        if not str(row[2]).isdigit():
            continue
        station = str(row[2]).zfill(4)
        assert station not in seen
        seen.add(station)
        values = [integer(x) for x in row[3:3+k+7]]
        valid, invalid, cast, not_cast, issued, unused, registered = values[k:]
        assert min(values) >= 0 and sum(values[:k])==valid and valid+invalid==cast
        assert cast+not_cast==issued and issued+unused==registered
        ref = stat_by_station[station]
        village = row[1]
        aliases = {('大安區', '龜\ue007里'): '龜売里', ('外埔區', '\ue02d子里'): '廍子里', ('大肚區', '蔗\ue02d里'): '蔗廍里', ('北屯區', '\ue02d子里'): '廍子里'}
        if (town,village) in aliases:
            assert aliases[(town,village)] == ref['village']
            audit['verifiedVillageAliases'].append([station,sh.name,rownum+1,village,ref['village']])
            village = ref['village']
        assert (ref['contestId'],ref['town'],ref['village'])==(contest_id,town,village), (station,row[1],ref['village'])
        assert [ref['statistics'][f] for f in turnout_fields] == [valid,invalid,cast,registered],station
        key = (contest_id,town,village)
        registered_by_village[key].update(dict(zip(turnout_fields,[valid,invalid,cast,registered])))
        station_totals[town].update(dict(enumerate(values)))
        for b,v in enumerate(values[:k],1):
            cid = candidates[b]['candidate_id']
            by_village[key][cid] += v
            num_zero += v==0
            candidate_cells.append((district,town,station,row[1],b,cid,source_names[b][1],v,sh.name,rownum+1,xlrd.colname(b+2)))
    assert set(town_totals) == set(station_totals)
    assert all(v==[station_totals[town][i] for i in range(k+7)] for town,v in town_totals.items())
    totals = [sum(t[i] for t in town_totals.values()) for i in range(k+7)]
    assert totals[:k] == [candidates[i]['votes'] for i in range(1,k+1)], (district,totals[:k])
    contest, = [r for r in main['contests'] if r['contest_id']==contest_id]
    assert [contest[f] for f in turnout_fields] == [totals[k],totals[k+1],totals[k+2],totals[k+6]]
    if district == 4:
        assert len(seen)-district_start == 160 and totals[k:k+3] == [116834,1790,118624]
    audit['districts'].append({'district':district,'stations':len(seen)-district_start,'candidates':k,'cells':k*(len(seen)-district_start),
                              'explicitZeroCells':num_zero,'townSubtotalsMatched':len(town_totals),'valid':totals[k]})
assert seen == set(stat_by_station)
village_keys = set()
for u in village_data:
    key = (u['contestId'],u['townOfficial'],u['nameOfficial'])
    assert key in by_village and key not in village_keys,key
    village_keys.add(key)
    current = by_village[key]
    prior = dict(u['votes'])
    assert current.keys()==prior.keys(),key
    for cid, v in current.items():
        if v != prior[cid]:
            audit['villageCandidateDifferences'].append({'contest':key[0],'town':key[1],'village':key[2],
                  'candidateId':cid,'production':prior[cid],'recomputed':v})
    for f,v in registered_by_village[key].items():
        if v != u['statistics'][f]:
            audit['villageStatisticsDifferences'].append([key,f,u['statistics'][f],v])
assert village_keys == set(by_village)
audit.update({'villageGroupsCompared':len(village_keys),'candidateCellsComparedAtVillageLevel':sum(map(len,by_village.values())),
              'outputRows':len(candidate_cells),'precinctStatisticsMatches':len(seen)*4})
out.mkdir(parents=True,exist_ok=True)
buf = io.StringIO(newline='')
w = csv.writer(buf,lineterminator='\n')
w.writerow(('district','townOfficial','station','sourceVillageLabel','ballotNumber','candidateId','nameAsPrinted','votes','sheet','excelRow','excelColumn'))
w.writerows(candidate_cells)
(out/'regional-candidate-votes.csv.gz').write_bytes(gzip.compress(buf.getvalue().encode(),mtime=0))
(out/'regional-verification.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
print({k:v for k,v in audit.items() if k not in ('member','districts')})
