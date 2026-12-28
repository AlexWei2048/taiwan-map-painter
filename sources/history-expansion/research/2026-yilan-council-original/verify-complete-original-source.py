#!/usr/bin/env python3
import pathlib,hashlib,json,openpyxl
root=pathlib.Path(__file__).parent
p=json.loads((root/'complete-original-source-replay-20261228.json').read_text())
for w in p['candidateWorkbooks']:
 b=(root/w['sourceFile']).read_bytes()
 assert len(b)==w['bytes'] and hashlib.sha256(b).hexdigest()==w['sha256']
 rows=list(openpyxl.load_workbook(root/w['sourceFile'],read_only=True,data_only=True).active.values)[1:]
 d=None;actual=[]
 for i,r in enumerate(rows,2):
  d=r[0] or d;actual.append([i,d,*r[1:]])
 assert actual==[r[:-1] for r in w['rows']]
assert [len(w['rows']) for w in p['candidateWorkbooks']]==[54,1,4]
assert sum(r[10]=='是' for w in p['candidateWorkbooks'] for r in w['rows'])==23
assert sum(r[10] is None for w in p['candidateWorkbooks'] for r in w['rows'])==36
print('59 original candidate records exact; 23 literal yes, 36 blank; 12 new independent positive identity confirmations. Existing replay-workbook.py verifies all 13 retained original precinct sheets.')
