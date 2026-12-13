"""Replay CEC county table 3-2 against previously reviewed special-council research sources.
Run: python verify-special.py all.zip prior-station-ballot-statistics.json.gz prior-units.gz baseline.json OUTDIR
Requires xlrd. Source URLs and pinned SHA-256 are in README.md.
"""
import csv, gzip, hashlib, io, json, sys, zipfile
from collections import Counter, defaultdict
from pathlib import Path
import xlrd

archive, stats, units, baseline, out = map(Path, sys.argv[1:])
def check(p, digest):
    assert hashlib.sha256(p.read_bytes()).hexdigest() == digest, p
check(archive, '29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d')
check(stats, '7cb08ba9e834845ed83a3d6125c97f3c21007e0778815b9d96602e9cb726303c')
check(units, '80bf59c7efd8a6810f3deea357da17131806dd507fb9e571cb6677f91dc75ce9')
with zipfile.ZipFile(archive) as z:
    member, = [n for n in z.namelist() if '縣表3-2-66000' in n and n.endswith('.xls')]
    workbook = z.read(member)
assert hashlib.sha256(workbook).hexdigest() == 'd6e62ed4176adaf1c61006d09239249cafe8133b2f159565ae55d2b44658a67f'
book = xlrd.open_workbook(file_contents=workbook)
stats_by_key = {(r['contestId'], r['station']): r for r in json.load(gzip.open(stats))}
assert len(stats_by_key) == 3960
prior_units = json.load(gzip.open(units))
main = json.loads(baseline.read_text())
metrics = {'electionDate': '2026-11-28', 'resultVersion':'official_election_night_precinct_return', 'countyCode': '66000', 'member': member,
           'relatedPRs': [827,887], 'ballots': [], 'groupDisagreements': []}
rows = []
for district, ballot in [(15,'plains'),(16,'mountain'),(17,'mountain')]:
    contest_id = f'council:66000:{district:02d}'
    roster = sorted((c for c in main['candidacies'] if c['contest_id']==contest_id),key=lambda c:int(c['ballot_number']))
    ids = [c['candidate_id'] for c in roster]
    sh = book.sheet_by_name(f'第{district}選舉區')
    k = len(ids)
    assert [sh.cell_value(2,j).split('\n')[0] for j in range(3,3+k)] == list(map(str, range(1,k+1)))
    candidates = [sh.cell_value(2,j).split('\n')[1] for j in range(3,3+k)]
    town_rollup, town_subtotals, station_votes, labels, excel_rows = defaultdict(Counter), {}, {}, {}, {}
    explicit_zeros, combined = 0, []
    def values(r):
        return [int(str(n).replace(",", "")) for n in r[3:3+k+7]]
    for i in range(5,sh.nrows):
        r = sh.row_values(i)
        if r[0]:
            assert not r[2] and r[0] not in town_subtotals
            town = r[0]
            town_subtotals[town] = values(r)
        if not str(r[2]).isdigit():
            continue
        station = str(r[2]).zfill(4)
        assert station not in station_votes
        v = values(r)
        effective, invalid, cast, not_cast, issued, unused, registered = v[k:]
        assert min(v) >= 0 and sum(v[:k]) == effective and effective + invalid == cast
        assert cast + not_cast == issued and issued + unused == registered
        ref = stats_by_key[(contest_id,station)]
        assert ref['town'] == town
        assert tuple(ref['statistics'][s] for s in ('valid_votes','invalid_votes','ballots_cast','registered_voters')) == (effective,invalid,cast,registered)
        assert r[1]
        label = r[1]
        continuations = []
        j = i+1
        while label.endswith('、') and j<sh.nrows:
            after = sh.row_values(j)
            if after[0] or not after[1] or any(after[2:]):
                break
            continuations.append(j+1)
            label += after[1]
            j += 1
        continuation = ';'.join(map(str,continuations))
        labels[station] = label
        excel_rows[station] = i+1
        station_votes[station] = dict(zip(ids,v[:k]))
        if '、' in label and registered:
            combined.append({'station': station,'town':town,'label':label,'effective':effective,'excelRow':i+1,'labelContinuationExcelRow':continuation})
        town_rollup[town].update(dict(enumerate(v)))
        explicit_zeros += v[:k].count(0)
        for b,(cid,count) in enumerate(zip(ids,v[:k]),1):
            rows.append((district,ballot,town,station,label,b,cid,count,sh.name,i+1,xlrd.colname(b+2),continuation))
    assert set(station_votes) == {s for c,s in stats_by_key if c==contest_id}
    assert set(town_subtotals) == set(town_rollup) and all(list(map(town_rollup[t].__getitem__, range(k+7))) == v for t,v in town_subtotals.items())
    matched = 0
    seen = set()
    for rec in prior_units:
        if rec['contestId'] != contest_id or not rec['mappedStationNumbers']:
            continue
        stations = rec['mappedStationNumbers']
        actual = {c:sum(station_votes[s][c] for s in stations) for c in ids}
        if actual != rec['candidateVotes']:
            metrics['groupDisagreements'].append({'ballot':ballot, 'town':rec['town'],
                'priorLabel':rec['rawVillageLabel'],'stationIds':stations,'sourceLabels':[labels[s] for s in stations],
                'priorCandidateVotes':rec['candidateVotes'],'recomputedCandidateVotes':actual})
        else:
            assert not seen.intersection(stations)
            seen.update(stations)
            matched += 1
    town_total = [sum(v[j] for v in town_subtotals.values()) for j in range(k+7)]
    contest_id = f'council:66000:{district:02d}'
    main_candidates = {r['candidate_id']:r for r in main['candidacies'] if r['contest_id'] == contest_id}
    assert set(main_candidates) == set(ids)
    for i,cid in enumerate(ids):
        assert str(main_candidates[cid]['ballot_number']) == str(i+1)
        assert main_candidates[cid]['votes'] == town_total[i]
    contest, = [r for r in main['contests'] if r['contest_id'] == contest_id]
    assert tuple(contest[s] for s in ('registered_voters','ballots_cast','valid_votes','invalid_votes')) == (
        town_total[k+6],town_total[k+2],town_total[k],town_total[k+1])
    metrics['ballots'].append({'district':district,'ballot':ballot,'stations':len(station_votes),'candidateCells':k*len(station_votes),
        'zeroCandidateCells':explicit_zeros,'townSubtotalsMatched':len(town_subtotals),'priorVillageGroupsMatched':matched,
        'candidateTotals':dict(zip(ids,town_total[:k])),'candidateRoster':dict(zip(ids,candidates)),
        'effective':town_total[k],'positiveElectorateCombinedSourceRows':combined})
out.mkdir(parents=True,exist_ok=True)
buf = io.StringIO(newline='')
w = csv.writer(buf,lineterminator='\n')
w.writerow(('district','ballot','townOfficial','station','sourceVillageLabel','ballotNumber','candidateId','votes','sheet','excelRow','excelColumn','labelContinuationExcelRow'))
w.writerows(rows)
(out/'candidate-votes.csv.gz').write_bytes(gzip.compress(buf.getvalue().encode(),mtime=0))
(out/'verification.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2)+'\n')
print([(r['district'],r['candidateCells'],r['zeroCandidateCells'],r['priorVillageGroupsMatched'],len(r['positiveElectorateCombinedSourceRows'])) for r in metrics['ballots']])
print('Prior group differences:',len(metrics['groupDisagreements']))
