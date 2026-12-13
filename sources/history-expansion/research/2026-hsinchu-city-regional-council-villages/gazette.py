"""Verify official legal village lists against derived regional contest membership."""
import gzip,json,re,subprocess
from pathlib import Path
from hashlib import sha256
from urllib.parse import quote
units=json.load(gzip.open('village-returns.json.gz','rt'))
out=[]
for i in range(1,6):
 p=Path(f'gazette-{i}.pdf')
 text=subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',str(p),'-']).decode()
 found=[j for j,l in enumerate(text.splitlines()) if '選舉區範圍' in l]
 assert found and len(found)==1
 j=found[0]; lines=text.splitlines()
 span=''.join(lines[j-1:j+2]).replace('選舉區範圍','')
 roster=re.findall(r'[\u4e00-\u9fff]{1,7}里',span)
 observed={r['village'] for r in units if r['contestId']==f'council:10018:{i:02d}'}
 assert len(roster)==len(set(roster)) and observed==set(roster),(i,roster,observed.symmetric_difference(roster))
 stem=('修' if i==2 else '')+f'新竹市議員第{i}選舉區.pdf'
 url='https://eebulletin.cec.gov.tw/115/'+quote('19新竹市/02市議員/'+stem)
 out.append({'contestId':f'council:10018:{i:02d}','sourceURL':url,'sha256':sha256(p.read_bytes()).hexdigest(),'page':1,'label':'選舉區範圍','villages':roster,'matched':len(roster)})
Path('gazette-scope.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
