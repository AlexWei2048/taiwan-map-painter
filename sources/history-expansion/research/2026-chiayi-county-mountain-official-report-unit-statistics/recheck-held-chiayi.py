"""Replay the three held positive-electorate reporting scopes. Evidence only."""
import argparse, gzip, hashlib, json
from pathlib import Path
import xlrd

p = argparse.ArgumentParser(__doc__)
p.add_argument('--rollups', type=Path, required=True,
               help='Local checkout of the two NDJSON files from #873 at 6a1725ffadcb69a975b51e25e3d279156f02806d')
args = p.parse_args()
root = Path(__file__).resolve().parent
raw = gzip.decompress((root/'cec-chiayi-county-table-3-2.xls.gz').read_bytes())
sha = hashlib.sha256(raw).hexdigest()
assert sha == '525171f4c6636334051b5067abd8770bae77013e3e5e77b83a74dcb1dfdd7a8a'
s = xlrd.open_workbook(file_contents=raw).sheet_by_name('第7選舉區')
assert s.cell_value(2,3) == '1\n武清山\n無'
keys = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
def read(rows):
    r = s.row_values(rows[0]-1)
    labels = [s.cell_value(i-1,1) for i in rows]
    assert r[2] and all(not s.cell_value(i-1,2) for i in rows[1:])
    a,c,v,z = (int(r[i]) for i in (10,6,4,5))
    vote = int(r[3])
    assert 0 <= v <= c <= a and v+z == c and vote == v
    return dict(station=r[2].zfill(4), rows=rows, originalLabels=labels,
                statistics=dict(zip(keys,(a,c,v,z))), votes={'1':vote})

rollups = {}
for name, expected in {
 'final-counties':'459d80a9d5014bfee5cee3bb0bdfb69979ba885dd17399423cd20ae8499bb679',
 'additional-counties':'09e553c563ee0a2e822005e70efdfee847fb6d271677a20af38c1f5ec4ba12fe'
}.items():
    rawfile = (args.rollups/(name+'.ndjson')).read_bytes()
    assert hashlib.sha256(rawfile).hexdigest() == expected
    for n, line in enumerate(rawfile.splitlines(), 1):
        row = json.loads(line)
        if row['countyCode']=='10010' and row['town'] in ('東石鄉','竹崎鄉') and row.get('members') in (['下揖村','溪下村'],['復金村','緞繻村']):
            rollups[row['town']] = (name+'.ndjson',n,row)
held = json.loads(gzip.decompress((root/'held-original-and-prior-labels.json.gz').read_bytes()))
candidate = json.loads(gzip.decompress((root/'candidate-chiayi-county-mountain-reporting.json.gz').read_bytes()))
assert len(candidate['units']) == 148
cases = []
for town, rows in [('東石鄉',[400,401]),('鹿草鄉',[56,57]),('竹崎鄉',[569,570])]:
    original = read(rows)
    kept = next(x for x in held if x.get('town')==town and x['originalRows'][0]['excelRows']==rows)
    assert original['statistics']==kept['statistics'], (original, kept)
    assert original['votes']['1']==kept['candidateVotes']['council:10010:07:001']
    item = dict(town=town, original=original, legalMappingVerified=False, importCandidate=False)
    old = [x['priorPartialUnit'] for x in held if x.get('priorPartialUnit',{} ) and x['priorPartialUnit']['stationNumbers']==[original['station']]]
    if town != '竹崎鄉':
        assert len(old)==1 and old[0]['statistics']==original['statistics']
        assert old[0]['candidateVotes']==kept['candidateVotes']
        item.update(disposition='same_station_same_values_previous_research_alias_non_increment', priorPartialUnit=old[0])
    else:
        assert not old
        item.update(disposition='wider_vote_rollup_matches_but_no_import', priorTaiwanVotes=kept['priorTaiwanVotes'])
    if town in rollups:
        name, n, rollup = rollups[town]
        rows_replayed = [read(x['rows']) for x in rollup['originalStations']]
        assert rows_replayed==rollup['originalStations']
        totals = {k:sum(x['statistics'][k] for x in rows_replayed) for k in keys}
        assert totals==rollup['arithmeticAggregate']
        assert sum(x['votes']['1'] for x in rows_replayed)==rollup['matchedVotes']['1']
        assert original in rows_replayed
        item['rollup'] = dict(evidenceFile=name, evidenceLine=n, source=rollup['taiwanVotesSource'],
                              sourceRows=rollup['taiwanVotesRows'], arithmeticOnly=totals,
                              stations=rows_replayed)
    cases.append(item)
print(json.dumps(dict(taskId='village:2026-council-mountain:10010', sourceWorkbookSha256=sha,
                      sheet=s.name, existingCandidatesUnchanged=148, newImportCandidates=0, cases=cases),
                 ensure_ascii=False, sort_keys=True, indent=2))
