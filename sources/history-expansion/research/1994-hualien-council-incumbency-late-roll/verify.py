import csv
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path.cwd()
HERE = Path(__file__).parent
DATA = json.loads((HERE / 'evidence.json').read_text())
assets = json.loads((ROOT / 'assets/history-local-1994-council.json').read_text())
audit = json.loads((ROOT / 'reports/backfill-task-library.json').read_text())
gap = {t['taskId']:t for t in audit['records'] if t['auditStatus']=='missing'}
rolls = DATA['rolls']
roster_early = {n for p in rolls[0]['pages'] for n in p['names']}
roster_late = set(rolls[1]['pages'][0]['names'])
assert len(roster_early) == len(roster_late) == 33 and roster_early == roster_late
assert rolls[0]['date_last'] < DATA['polling_date'] < rolls[1]['date_first']
districts = {d['number']:d for d in assets['districts'] if d['county']=='花蓮縣'}
original_1990 = {
    (int(r['district_number']), r['candidate_name'])
    for r in csv.DictReader((ROOT/'sources/history-expansion/research/1990-hualien-council-elected/transcription.tsv').open(),delimiter='\t')
}
assert len(DATA['recommendations'])==13 and len({r['taskId'] for r in DATA['recommendations']})==13
for r in DATA['recommendations']:
    task=gap[r['taskId']]
    detail=districts[r['district']]
    row,=[c for c in detail['candidates'] if c[0]==r['ballot']]
    assert row[1:3]==[r['original_name'],r['votes']] and row[5] is r['elected']
    assert r['original_name'] in roster_early & roster_late
    assert task['field']=='incumbent_at_election' and task['recordId']==r['recordId']
    assert str(r['ballot']) not in (detail.get('incumbent_sources') or {})
    assert r['before'] is None and r['recommended'] is True
    assert (r['district'],r['original_name']) in original_1990
for n in {r['district'] for r in DATA['recommendations']}:
    p=districts[n]
    assert sum(c[2] for c in p['candidates']) == p['valid_votes']
    assert sum(c[5] is True for c in p['candidates']) == p['seats']
if len(sys.argv)>1:
    for p in (p for r in rolls for p in r['pages']):
        local=Path(sys.argv[1])/(str(p['scan'])+'.jpg')
        assert hashlib.sha256(local.read_bytes()).hexdigest()==p['sha256']
print('13 open tasks; both rolls, prior identity, 4 district vote sums and seat counts match')
