#!/usr/bin/env python3
"""Replay PR 459's delivered scope only; no gap is changed."""
import hashlib, json, subprocess, sys
from pathlib import Path
repo=Path(sys.argv[1]); pages=Path(sys.argv[2]); source=Path(sys.argv[3])
def load(p): return json.loads(p.read_text(encoding='utf8'))
orig=repo/'sources/history-expansion/research/1993-lienchiang-mayor-poll-returns'
subprocess.run([sys.executable,str(orig/'verify.py'),str(repo/'assets/history-local-1993.json'),str(repo/'assets/history-local-1994-council.json')],check=True)
a=load(repo/'assets/historical-election-returns/1993-lienchiang-mayor.json')
b=load(repo/'assets/village-elections/1993-mayor-regional/09007.json')
assert len(a['precincts'])==len(b['units'])==7
keys=['registered_voters','ballots_cast','valid_votes','invalid_votes']
assert [sum(x[k] for x in a['precincts']) for k in keys]==[3515,2285,2001,284]
assert len({v for x in a['precincts'] for v in x['villagesAsPrinted']})==22
for x,y in zip(a['precincts'],b['units']):
    assert y['unitType']=='combined' and y['stationIds']==[x['station']]
    assert y['originalReportingName']=='、'.join(x['villagesAsPrinted'])
    assert [y['statistics'][k] for k in keys]==[x[k] for k in keys]
    assert y['votes'][0][1]==x['votes'][0]
    assert y['boundaryStatus']=='missing'
assert b['mapRenderable'] is False and b['boundaryVersion'] is None
assert b['historicalReferenceScope']['unitCodes']=={} and len(b['historicalReferenceScope']['combinedCodes'])==6
assert b['historicalReferenceScope']['date']=='2011-01-01'
for f,digest in {'matsu93.pdf':'6a8d71803a10c1cbea6d687f9785360e137200a49aca6790ed18f7699adf6000','matsu94.pdf':'f730d13747462643c211df70643870a7c430aa43be7f6ae9393f1f1205e398a0','bulletin.pdf':'ea1322889810ad3c1299997e610a230154d2fa789907641b137dc01cf8ce7d82'}.items():
    assert hashlib.sha256((source/f).read_bytes()).hexdigest()==digest
for f in ('assets/history-local-1993.json','assets/history-local-1994-council.json','assets/historical-election-returns/1993-lienchiang-mayor.json','assets/village-elections/1993-mayor-regional/09007.json','history-local.js','history-villages.js'):
    assert (repo/f).read_bytes()==(pages/f).read_bytes(), f
queue=load(repo/'reports/backfill-task-library.json')['records']
ids={x['taskId']:x for x in queue}
assert ids['b3c5ce8396863f24b8577484']['verificationState']=='pending'
assert ids['2b03187ec5a592b34d2c467e']['field']=='gender' and ids['2b03187ec5a592b34d2c467e']['auditStatus']=='missing'
assert ids['71df45b73779eca613439870']['field']=='regional_town_returns'
print('PASS: 7 combined groups / 35 existing source fields / 22 printed assignments, 4 council scopes, 6 byte-exact live files; all residual tasks retained.')
