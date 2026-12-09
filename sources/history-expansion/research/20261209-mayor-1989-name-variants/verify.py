"""Run from repo root: python3 sources/history-expansion/research/20261209-mayor-1989-name-variants/verify.py [directory with cec.pdf nccu.pdf ntu.pdf]."""
import hashlib,json,sys
from pathlib import Path
p=Path(__file__).with_name('evidence.json')
e=json.loads(p.read_text())
s=json.loads(Path(e['stagingPath']).read_text())
assert s['date']==e['electionDate']
assert len({r['taskId'] for r in e['records']})==2
for r in e['records']:
 c=next(c for c in s['contests'] if c['county']==r['county'])
 hits=[a for a in c['candidates'] if a['votes']==r['candidateVotesAnchor']]
 assert len(hits)==1 and hits[0]['name']==r['existingName']
 assert any(z['county']==r['county'] and z['candidate']==r['existingName'] and z['otherName'] in [r['proposedName'],*r['preserveVariants']] and z['decision'] is None for z in s['conflicts'])
 for x in r['readings']:
  assert x['source'] in e['sources']
  assert x.get('votes',r['candidateVotesAnchor'])==r['candidateVotesAnchor']
if len(sys.argv)>1:
 for key in ('cec','nccu','ntu'):
  assert hashlib.sha256((Path(sys.argv[1])/(key+'.pdf')).read_bytes()).hexdigest()==e['sources'][key]['sha256'],key
print('2 unique staging records, unresolved variants and source links verified; PDF hashes checked if provided')
