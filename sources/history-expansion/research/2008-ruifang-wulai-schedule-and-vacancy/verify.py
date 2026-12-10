import hashlib,json,sys
from pathlib import Path
root=Path(__file__).parent
obj=json.loads((root/'evidence.json').read_text())
main=json.loads(Path(sys.argv[1]).read_text())
for key,arg in zip(('minutes281','minutes283'),sys.argv[2:],strict=True):
 assert hashlib.sha256(Path(arg).read_bytes()).hexdigest()==obj['sources'][key]['sha256']
assert len({r['id'] for r in obj['records']})==2
assert obj['schedule']['draftPoll']!=obj['schedule']['actualPoll']==obj['schedule']['amendedPoll']
for r in obj['records']:
 c,=[x for x in main['contests'] if x['id']==r['id']]
 assert c['date']==r['electionDate']==obj['schedule']['actualPoll']
 assert r['vacatedDate']==r['newValue']<c['date'] and c['turnout'] is None
 if r['candidateNumber'] is not None:
  p,=[x for x in c['candidates'] if x['number']==r['candidateNumber'] and x['name']==r['name']]
  assert p['incumbent'] is r['baselineIncumbent'] and p['votes']==7040
 else:
  assert r['name'] not in {x['name'] for x in c['partial_candidate_returns']['rows']}
assert not obj['changesToCoreData']
print('2 contest identities, 2 source fingerprints and unchanged result scope verified')
