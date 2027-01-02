import hashlib
import json
import sys
from pathlib import Path

d = Path(__file__).parent
e = json.loads((d / 'evidence.json').read_text())
base, tasks = [json.loads(Path(p).read_text()) for p in sys.argv[1:3]]
winners = {(w['town'], w['name']): w for r in base['partialTownshipReturns']
           if r['county'] == e['county'] for w in r.get('winners', [])}
tasks = {t['taskId']: t for t in tasks['records']}
a, = e['proposedFieldEvidence']
b, = e['independentIdentityEvidence']
for row in a, b:
    assert tasks[row['taskId']]['collectionState'] == 'gap'
    assert tasks[row['taskId']]['district'] == row['town']
    assert (row['town'], row['candidate']) in winners
lin = winners[(a['town'], a['candidate'])]
zhong = winners[(b['town'], b['candidate'])]
assert lin[a['field']] == a['currentValue'] is None and not a['official1994RegistrationVerified']
assert lin['votes'] is None and zhong['votes'] is None
assert zhong['gender'] == '男' and zhong['incumbent_at_election'] is None
if len(sys.argv) == 5:
    raw, pdf = (Path(p).read_bytes() for p in sys.argv[3:5])
    assert hashlib.sha256(raw).hexdigest() == a['source']['retrievedHtmlSha256']
    assert a['source']['excerpt'] in raw.decode('utf-8')
    assert hashlib.sha256(pdf).hexdigest() == b['source']['sha256']
print('Two open gaps, one new same-election nomination attestation, one identity corroboration; vote and incumbency gaps unchanged.')
