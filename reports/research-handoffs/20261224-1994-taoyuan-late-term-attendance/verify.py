#!/usr/bin/env python3
import json,pathlib,hashlib
HERE=pathlib.Path(__file__).resolve().parent
ROOT=HERE.parents[2]
p=json.loads((HERE/'proof.json').read_text())
def sha(b): return hashlib.sha256(b).hexdigest()
a=(HERE/'roster.json').read_bytes();t=(HERE/'term.json').read_bytes()
assert sha(a)==p['source']['secondaryRoster']['sha256']
assert sha(t)==p['source']['secondaryTerm']['sha256']
r=json.loads(a);term=json.loads(t)['terms'][0]
assert r['total']==len(r['councilors'])==56
assert term['就職日']<=p['electionDate']<=term['任期屆滿日']
names={v['姓名'] for v in r['councilors']}
assert len(names)==56
data=json.loads((ROOT/'assets/history-local-1994-council.json').read_text())
rows={(d['number'],c[0]):(c,d.get('incumbent_sources',{}).get(str(c[0]),{}).get('value')) for d in data['districts'] if d['county']=='桃園縣' for c in d['candidates']}
assert len(p['fields'])==12
for x in p['fields']:
 c,previous=rows[(x['district'],x['number'])]
 assert c[1]==x['name'] in names and c[2]==x['votes'] and c[3]==x['party'] and c[5]==x['elected']
 assert previous is None and x['observedOnBothAttendancePages'] and x['proposed'] is True
print('12 previously unresolved candidate fields, 2 visually verified dated attendance records, no negative inference, no production update')
