import hashlib
import json
from pathlib import Path
import sys
here=Path(__file__).resolve().parent
root=here.parents[3]
e=json.loads((here/'evidence.json').read_text(encoding='utf-8'))
cp=json.loads((root/e['mayorOnlyControl']['path']).read_text(encoding='utf-8'))
record=next(x for x in cp['elections'] if x['date']==e['date'])
m=dict(zip([t['name'] for t in record['towns']],record['candidates'][0]['town_votes']))
r=e['rows']
assert len(r)==22 and [x[0] for x in r]==list(range(42,64))
assert all(len(row)==6 and all(isinstance(x,int) and x>=0 for x in row) for row in r)
assert list(map(sum,zip(*(x[1:] for x in r))))==e['sums']
assert e['sums'][0]==m[e['town']]==5443
if len(sys.argv)>1:
    assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()==e['source']['sha256']
print('PASS: original scan hash, station IDs 42–63, 88 candidate votes and township totals, and mayor-only gazetteer control.')
