"""Replay the official nomination review against the already published archive; read only.
Usage: python verify-adopted.py CURRENT_STAGING_JSON ORIGINAL_PDF_DIRECTORY
"""
import sys,csv,json,hashlib
from pathlib import Path
p=Path(__file__).resolve().parent
digest=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
e=json.loads((p/'evidence.json').read_text())
for s in e['sources']:
 f=Path(sys.argv[2])/s['pdfUrl'].split('/')[-1]
 assert digest(f)==s['sha256'], 'wrong or changed original: '+f.name
src=json.loads((p/'nomination-source.json').read_text())
assert digest(p/'zheng-party-cell.png')==src['excerptSha256']
db=json.loads(Path(sys.argv[1]).read_text())
assert db['office']=='legislative' and db['date']=='1989-12-02'
def get_group(k):
 if k in ('平地山胞','山地山胞'):
  return '平地山胞選舉區' if k=='平地山胞' else '山地山胞選舉區'
 return k
rows=list(csv.DictReader((p/'ballot-roster.csv').open()))
assert len(rows)==71 and len({(r['electorate'],r['ballot_number']) for r in rows})==71
out=[]
for r in rows:
 g=get_group(r['electorate'])
 matches=[(a,b,c) for a,d in enumerate(db['contests']) if d['district']==g for b,c in enumerate(d['candidates']) if c['number']==int(r['ballot_number'])]
 assert len(matches)==1, (g,r['ballot_number'])
 a,b,c=matches[0]
 assert c['name']==r['name_printed'] and c['gender']==r['gender'], (g,r,c)
 if r['recommendation_status']!='explicit':
  assert not r['formal_recommendation_evidenced']
  continue
 value=r['formal_recommendation_evidenced']
 assert value and c['nomination'] in (None,value)
 out.append((a,b,c,value))
assert len(out)==25
todo=[(a,b,c,k) for a,b,c,k in out if c['nomination'] is None]
assert not todo, todo
print('71 original printed names and genders; 25 explicit nominations; all adopted')
