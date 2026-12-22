"""Reproduce exact scope archive. Accept local original files first; otherwise read the two public CEC files."""
import hashlib,json,re,sys,urllib.request
from pathlib import Path
root=Path(__file__).parent
for ballot in ('plains','mountain'):
 p=json.loads((root/f'{ballot}-scope-sanitized.json').read_text())
 raw=Path(sys.argv[1],f'{ballot}-scope.json').read_bytes() if len(sys.argv)>1 else urllib.request.urlopen(p['source'],timeout=60).read()
 assert hashlib.sha256(raw).hexdigest()==p['sha256'],f'{ballot}: official scope version has changed; do not silently replace.'
 d=json.loads(raw);rows=[[dep['deptCode'],li['liCode'],li['liName'],box['tboxNo'],re.sub('<[^>]+>','',box['ScopeLiName'])] for dep in d['depts'] for li in dep['lis'] for box in li['tboxs']]
 assert rows==p['rows'],f'{ballot}: scope records changed'
 print(ballot,len(rows),'scope records exact')
