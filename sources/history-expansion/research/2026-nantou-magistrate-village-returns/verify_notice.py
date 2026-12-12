"""Corroborate the station ID list and 0436 scope using the county notice."""
import re, json, subprocess, sys
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
doc=Path(sys.argv[1])
record=json.loads(Path('sources.json').read_text())['scopeNotice']
assert sha256(doc.read_bytes()).hexdigest()==record['sha256']
pages=subprocess.check_output(['pdftotext','-layout',str(doc),'-']).decode().split('\f')
ids=defaultdict(list)
for i,p in enumerate(pages,1):
 for s in re.findall(r'第(\d{4})投開票所',p):
  ids[s].append(i)
C=json.loads(Path('0110008.json').read_text())
api={s['tboxNo'] for t in C['depts'] for v in t['lis'] for s in v['tboxs']}
assert set(ids)==api and len(api)==496
assert {s for s,l in ids.items() if len(l)>1}=={'0144','0163'}
lines=pages[14].splitlines()
row=next(i for i,l in enumerate(lines) if '第0436投開票所' in l)
assert '廣興村' in lines[row-1] and '1-11' in lines[row-1]
assert '廣興村' in lines[row+1] and '19-20' in lines[row+1]
assert ids['0436']==[15]
print('PASS: 496 distinct notice station IDs match CEC online scope; station 0436 two same-village general elector ranges.')
