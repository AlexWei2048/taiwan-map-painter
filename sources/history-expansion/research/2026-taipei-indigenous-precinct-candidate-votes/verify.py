"""Replay CEC county table 3-2 against previously reviewed #786 sources.
Run: python verify.py all.zip prior-station-ballot-statistics.json.gz prior-units.gz baseline.json OUTDIR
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
check(stats, 'd96a592ec003d96a103996af649ecd507af83f98b2309dbef54cdea5511111f1')
check(units, 'd624c6a15bc4969ecd303ee95d35f1fbc9983dcd69cd0072e74a1e0f5ceebcbf')
with zipfile.ZipFile(archive) as z:
    member, = [n for n in z.namelist() if '縣表3-2-63000' in n and n.endswith('.xls')]
    workbook = z.read(member)
assert hashlib.sha256(workbook).hexdigest() == 'd65ca9113e6ad4af2e9ac13091ab77d6ace36f7de522c280db08483bd1345612'
book = xlrd.open_workbook(file_contents=workbook)
stats_by_key = {(r['electorate'], r['station']): r for r in json.load(gzip.open(stats))}
assert len(stats_by_key) == 3580
prior_units = json.load(gzip.open(units))
main = json.loads(baseline.read_text())
metrics = {'electionDate': '2026-11-28', 'countyCode': '63000', 'member': member,
           'relatedPRs': [785,786,831], 'ballots': [], 'groupDisagreements': []}
rows = []
for district, ballot, ids in [(7,'plains',['002','001']),(8,'mountain',['003','002','001'])]:
    ids = [f'council:63000:{district:02d}:{i}' for i in ids]
    sh = book.sheet_by_name(f'第{district}選舉區')
    k = len(ids)
    assert [sh.cell_value(2,j).split('\n')[0] for j in range(3,3+k)] == list(map(str, range(1,k+1)))
    candidates = [sh.cell_value(2,j).split('\n')[1] for j in range(3,3+k)]
    town_rollup, town_subtotals, station_votes, labels = defaultdict(Counter), {}, {}, {}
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
        labels[station] = r[1]
        station_votes[station] = dict(zip(ids,v[:k]))
        if '、' in r[1] and registered:
            combined.append({'station': station,'town':town,'label':r[1],'effective':effective,'excelRow':i+1})
        town_rollup[town].update(dict(enumerate(v)))
        explicit_zeros += v[:k].count(0)
        for b,(cid,count) in enumerate(zip(ids,v[:k]),1):
            rows.append((district,ballot,town,station,r[1],b,cid,count,sh.name,i+1,xlrd.colname(b+2)))
    assert set(station_votes) == {f'{i:04d}' for i in range(1,1791)}
    assert len(town_subtotals) == 12 and all(list(map(town_rollup[t].__getitem__, range(k+7))) == v for t,v in town_subtotals.items())
    matched = 0
    seen = set()
    for rec in prior_units:
        if rec['electorate'] != ballot or not rec['mappedStationNumbers']:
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
    contest_id = f'council:63000:{district:02d}'
    main_candidates = {r['candidate_id']:r for r in main['candidacies'] if r['contest_id'] == contest_id}
    assert set(main_candidates) == set(ids)
    for i,cid in enumerate(ids):
        assert str(main_candidates[cid]['ballot_number']) == str(i+1)
        assert main_candidates[cid]['votes'] == town_total[i]
    contest, = [r for r in main['contests'] if r['contest_id'] == contest_id]
    assert tuple(contest[s] for s in ('registered_voters','ballots_cast','valid_votes','invalid_votes')) == (
        town_total[k+6],town_total[k+2],town_total[k],town_total[k+1])
    metrics['ballots'].append({'district':district,'ballot':ballot,'stations':1790,'candidateCells':k*1790,
        'zeroCandidateCells':explicit_zeros,'townSubtotalsMatched':12,'priorVillageGroupsMatched':matched,
        'candidateTotals':dict(zip(ids,town_total[:k])),'candidateRoster':dict(zip(ids,candidates)),
        'effective':town_total[k],'positiveElectorateCombinedSourceRows':combined})
out.mkdir(parents=True,exist_ok=True)
buf = io.StringIO(newline='')
w = csv.writer(buf,lineterminator='\n')
w.writerow(('district','ballot','townOfficial','station','sourceVillageLabel','ballotNumber','candidateId','votes','sheet','excelRow','excelColumn'))
w.writerows(rows)
(out/'candidate-votes.csv.gz').write_bytes(gzip.compress(buf.getvalue().encode(),mtime=0))
(out/'verification.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2)+'\n')
print([(r['district'],r['candidateCells'],r['zeroCandidateCells'],r['priorVillageGroupsMatched'],len(r['positiveElectorateCombinedSourceRows'])) for r in metrics['ballots']])
print('Prior group differences:',len(metrics['groupDisagreements']))
