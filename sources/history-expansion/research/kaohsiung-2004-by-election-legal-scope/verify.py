"""Check legal seat and women-reservation annotations without reimporting rows."""
from pathlib import Path
import argparse, hashlib, json

here = Path(__file__).resolve().parent
repo = here.parents[3]
p = argparse.ArgumentParser()
p.add_argument('--original-dir', type=Path)
args = p.parse_args()
e = json.loads((here/'evidence.json').read_text(encoding='utf-8'))
if args.original_dir:
    for src in e['sources'].values():
        if 'file' in src:
            assert hashlib.sha256((args.original_dir/src['file']).read_bytes()).hexdigest() == src['sha256']
regular = json.loads((repo/'assets/history-by-elections.json').read_text(encoding='utf-8'))
matches = {x['id']: x for x in regular['contests'] if x['date']==e['date'] and x['county']==e['county'] and x['office']==e['office']}
rows = e['districts']
assert len(rows) == len(matches) == 5
assert sum(x['initialSeats'] for x in rows)==e['initialAnnouncement']['seats']==17
assert sum(x['finalSeats'] for x in rows)==e['amendment']['seats']==18
assert [x['finalSeats']-x['initialSeats'] for x in rows]==[0,1,0,0,0]
assert [x['womenReservedSeats'] for x in rows]==[1,0,0,0,None]
assert [x['continuingWomenQuotaHoldersOriginal'] for x in rows]==[None,2,2,2,None]
assert len({town for x in rows for town in (x['legalAdministrativeScope'] or [])})==8
assert rows[-1]['legalAdministrativeScope'] is None and rows[-1]['ballotType']=='indigenous-combined'
for x in rows:
    m = matches[x['contestId']]
    assert m['scheduledSeats']==x['finalSeats']
    r=m['partial_candidate_returns']['rows']
    assert sum(c['elected'] for c in r)==x['finalSeats']
    assert all(town in m['source_notes'] for town in x['legalAdministrativeScope'] or [])
assert sum(len(m['partial_candidate_returns']['rows']) for m in matches.values())==47
c, = e['candidateSourceReconciliation']
m, = [x for x in matches[c['contestId']]['partial_candidate_returns']['rows'] if x['name']==c['name']]
assert m['party']==c['existingParty'] and c['existingParty']!=c['conflictingMuseumCatalogLabel']
assert c['votes'] is c['ballotNumber'] is None
print('5 district IDs, 8 named administrative areas, legal revision 17 → 18, women quotas 1/0/0/0/unknown, 47 existing candidates, 18 existing winners checked.')
