"""Check identifiers, current gaps, source fingerprints, and count reconciliations."""
from datetime import date
import argparse
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

parser = argparse.ArgumentParser()
parser.add_argument('repo', type=Path)
parser.add_argument('--download', action='store_true')
parser.add_argument('--local-scan-dir', type=Path, help='Directory containing downloaded scans named by archive scan ID, without 008c- prefix.')
args = parser.parse_args()
e = json.loads(Path(__file__).with_name('evidence.json').read_text())
data = json.loads((args.repo / 'assets/history-local-1994-council.json').read_text())
tasks = json.loads((args.repo / 'reports/backfill-task-library.json').read_text())['records']
ids = {x['taskId']: x for x in tasks}
contests = {d['number']: d for d in data['districts'] if d['county'] == '臺南市'}
assert set(contests) == set(range(1, 7))
keys = {}
winners = set()
for c in e['districtCoverage']:
    d = contests[c['district']]
    assert c['candidateCount'] == len(d['candidates'])
    assert c['validVotes'] == d['valid_votes'] == sum(r[2] for r in d['candidates'])
    assert c['seats'] == d['seats'] == sum(r[5] for r in d['candidates'])
    for r in d['candidates']:
        k = (d['number'], r[0])
        assert k not in keys
        keys[k] = r
        if r[5]:
            winners.add(r[1])
assert len(keys) == e['derivedChecks']['candidateCount'] == 82
assert len(winners) == e['derivedChecks']['seats'] == 41
assert sum(r[2] for r in keys.values()) == e['derivedChecks']['validVotes'] == 319048
assert (date.fromisoformat(e['electionDate']) - date(1993, 12, 23)).days == 37
seen = set()
for upd in e['recommendedFieldUpdates']:
    k = (upd['district'], upd['ballotNumber'])
    assert k not in seen
    seen.add(k)
    old = keys[k]
    assert old[1] == upd['candidateName'] == upd['originalName']
    assert old[2] == upd['votesMatchOnly'] and old[5] == upd['electedMatchOnly']
    task = ids[upd['taskId']]
    assert task['recordId'] == upd['recordId']
    assert task['field'] == upd['field'] == 'incumbent_at_election'
    assert str(k[1]) not in contests[k[0]]['incumbent_sources']
    assert upd['suggestedValue'] is True and upd['currentValue'] is None
assert len(seen) == 11
assert sum('dec' in r['evidence'] for r in e['recommendedFieldUpdates']) == 10
post = e['thirteenthTermSeatChart']
assert len(post['namesInSeatOrder']) == len(set(post['namesInSeatOrder'])) == 40
assert winners - set(post['namesInSeatOrder']) == {'謝艷德'}
assert set(post['namesInSeatOrder']) <= winners
assert keys[(5, 4)][1:3] == ['謝艷德', 7808] and keys[(5, 4)][5]
if args.download or args.local_scan_dir:
    for s in e['evidenceSources'].values():
        if args.local_scan_dir:
            scan = s['url'].rsplit('/', 1)[1].removeprefix('008c-')
            source_bytes = (args.local_scan_dir / scan).read_bytes()
        else:
            with urlopen(s['url'], timeout=25) as response:
                source_bytes = response.read()
        assert s['sha256'] == hashlib.sha256(source_bytes).hexdigest(), s['url']
print(f'{len(seen)} active gaps; 6 districts; 82 candidates; 319048 valid votes; 41 winners vs. 40 seats on March chart. Source hashes: {"verified" if args.download or args.local_scan_dir else "skipped"}.')
