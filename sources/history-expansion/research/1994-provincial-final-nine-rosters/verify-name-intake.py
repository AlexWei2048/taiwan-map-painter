"""Replay research #343 and check the exact two candidate-name fields, read-only."""
import hashlib,json,subprocess,sys
from pathlib import Path
here=Path(__file__).resolve().parent
root=Path(sys.argv[1]).resolve()
def read(p):return json.loads(p.read_text())
src=read(here/'sources.json')['comparisonSources']['taipeiElected']
assert hashlib.sha256((here/'taipei-winners-original.pdf').read_bytes()).hexdigest()==src['sha256']
subprocess.run([sys.executable,str(here/'verify.py'),str(root)],check=True)
d=read(root/'assets/history-provincial-council-1994.json')
m=read(here/'legacy-two-scalar-audit.json')
r=read(here/'two-name-candidate.json')
assert len(m['candidates'])==len(r['rows'])==2
for c,z in zip(m['candidates'],r['rows']):
    _,key,i,field=c['pointer'].split('/')
    actual=d[key][int(i)]
    assert actual['candidacy_id']==z['candidacyId'] and actual['votes']==z['votes']
    assert actual[field] in (c['expected'],c['value'])
    assert (c['expected'],c['value'])==(z['expected'],z['value'])
    print(z['candidacyId'], 'already applied' if actual[field]==z['value'] else 'matches expected old spelling')
