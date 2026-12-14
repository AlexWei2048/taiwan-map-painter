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
check(stats, '07605cb7d9b2935b1d6fabfd5686f880ddb710b1ee7eade6d620bf4d4898a15a')
check(units, '2b2ebf4adda8673275653619815f372be7773ed10dde7fd60e333705202c5d12')
with zipfile.ZipFile(archive) as z:
    member, = [n for n in z.namelist() if '縣表3-2-68000' in n and n.endswith('.xls')]
    workbook = z.read(member)
assert hashlib.sha256(workbook).hexdigest() == '953d8d9d2ea1746d47caccff0176093d87a5f7fd26b8231a564dd35d3cc98e54'
book = xlrd.open_workbook(file_contents=workbook)
stats_by_key = {(r['electorate'], r['station']): r for r in json.load(gzip.open(stats))}
assert len(stats_by_key) == 2958
prior_units = json.load(gzip.open(units))
main = json.loads(baseline.read_text())
metrics = {'electionDate': '2026-11-28', 'countyCode': '68000', 'member': member,
           'relatedPRs': [788,830], 'ballots': [], 'groupDisagreements': [], 'accountedByAdditionalPrecinct': []}
rows = []
for district, ballot in [(13,'plains'),(14,'mountain')]:
    contest_id = f'council:68000:{district:02d}'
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
        ref = stats_by_key[(ballot,station)]
        assert ref['town'] == town
        assert tuple(ref['statistics'][s] for s in ('valid_votes','invalid_votes','ballots_cast','registered_voters')) == (effective,invalid,cast,registered)
        assert r[1]
        label = r[1]
        continuation = ''
        if label.endswith('、'):
            after = sh.row_values(i+1)
            assert not after[0] and after[1] and not any(after[2:])
            continuation = i+2
            label += after[1]
        labels[station] = label
        excel_rows[station] = i+1
        station_votes[station] = dict(zip(ids,v[:k]))
        if '、' in label and registered:
            combined.append({'station': station,'town':town,'label':label,'effective':effective,'excelRow':i+1,'labelContinuationExcelRow':continuation})
        town_rollup[town].update(dict(enumerate(v)))
        explicit_zeros += v[:k].count(0)
        for b,(cid,count) in enumerate(zip(ids,v[:k]),1):
            rows.append((district,ballot,town,station,label,b,cid,count,sh.name,i+1,xlrd.colname(b+2),continuation))
    assert set(station_votes) == {f'{i:04d}' for i in range(1,1480)}
    assert len(town_subtotals) == 13 and all(list(map(town_rollup[t].__getitem__, range(k+7))) == v for t,v in town_subtotals.items())
    matched = 0
    seen = set()
    for rec in prior_units:
        if rec['electorate'] != ballot or not rec['mappedStationNumbers']:
            continue
        stations = rec['mappedStationNumbers']
        actual = {c:sum(station_votes[s][c] for s in stations) for c in ids}
        if actual != rec['candidateVotes'] and (rec['town'],rec['rawVillageLabel'],stations) == ('八德區','大信里',['0484']):
            extra = stats_by_key[(ballot,'0483')]
            assert extra['scopeStatus']=='unresolved_ballot_scope'
            assert [x['village'] for x in extra['officialOnlineScope']]==['大信里']
            assert labels['0483']==labels['0484']=='大信里'
            revised = {c:actual[c]+station_votes['0483'][c] for c in ids}
            assert revised == rec['candidateVotes']
            metrics['accountedByAdditionalPrecinct'].append({'ballot':ballot,'town':'八德區','village':'大信里',
                'oldStations':stations,'additionalStation':'0483','additionalExcelRow':excel_rows['0483'],
                'verifiedExcelSubtotal':revised,'additionalCandidateVotes':station_votes['0483'],
                'additionalStatistics':extra['statistics'],'scopeEvidence':'official XLS printed village + vote-specific CEC lookup + exact village reconciliation; signed paper not established'})
        elif actual != rec['candidateVotes']:
            metrics['groupDisagreements'].append({'ballot':ballot, 'town':rec['town'],
                'priorLabel':rec['rawVillageLabel'],'stationIds':stations,'sourceLabels':[labels[s] for s in stations],
                'priorCandidateVotes':rec['candidateVotes'],'recomputedCandidateVotes':actual})
        else:
            assert not seen.intersection(stations)
            seen.update(stations)
            matched += 1
    town_total = [sum(v[j] for v in town_subtotals.values()) for j in range(k+7)]
    contest_id = f'council:68000:{district:02d}'
    main_candidates = {r['candidate_id']:r for r in main['candidacies'] if r['contest_id'] == contest_id}
    assert set(main_candidates) == set(ids)
    for i,cid in enumerate(ids):
        assert str(main_candidates[cid]['ballot_number']) == str(i+1)
        assert main_candidates[cid]['votes'] == town_total[i]
    contest, = [r for r in main['contests'] if r['contest_id'] == contest_id]
    assert tuple(contest[s] for s in ('registered_voters','ballots_cast','valid_votes','invalid_votes')) == (
        town_total[k+6],town_total[k+2],town_total[k],town_total[k+1])
    metrics['ballots'].append({'district':district,'ballot':ballot,'stations':1479,'candidateCells':k*1479,
        'zeroCandidateCells':explicit_zeros,'townSubtotalsMatched':13,'priorVillageGroupsMatched':matched,
        'candidateTotals':dict(zip(ids,town_total[:k])),'candidateRoster':dict(zip(ids,candidates)),
        'effective':town_total[k],'positiveElectorateCombinedSourceRows':combined})
assert len(metrics['accountedByAdditionalPrecinct'])==2 and not metrics['groupDisagreements']
out.mkdir(parents=True,exist_ok=True)
buf = io.StringIO(newline='')
w = csv.writer(buf,lineterminator='\n')
w.writerow(('district','ballot','townOfficial','station','sourceVillageLabel','ballotNumber','candidateId','votes','sheet','excelRow','excelColumn','labelContinuationExcelRow'))
w.writerows(rows)
(out/'candidate-votes.csv.gz').write_bytes(gzip.compress(buf.getvalue().encode(),mtime=0))
(out/'verification.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2)+'\n')
print([(r['district'],r['candidateCells'],r['zeroCandidateCells'],r['priorVillageGroupsMatched'],len(r['positiveElectorateCombinedSourceRows'])) for r in metrics['ballots']])
print('Prior group differences:',len(metrics['groupDisagreements']))
