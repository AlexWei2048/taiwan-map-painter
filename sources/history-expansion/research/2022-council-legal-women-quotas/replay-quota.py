import json,hashlib,subprocess,sys,re
from pathlib import Path
here=Path(__file__).resolve().parent
e=json.loads((here/'candidate-quota.json').read_text()); full=len(sys.argv)==2
f=Path(sys.argv[1]) if full else here/'cec-page-4.pdf'
assert hashlib.sha256(f.read_bytes()).hexdigest()==e['fullOriginalSha256' if full else 'pageExtractSha256']
page='4' if full else '1'
s=subprocess.check_output(['pdftotext','-layout','-f',page,'-l',page,str(f),'-'],text=True)
assert re.search(r'第\s*13\s*選舉區\s+桃園市之平地原住民\s+4\s+1\s+10,230,000',s)
for t in e['targets']:
 d=json.loads(Path(t['file']).read_text());_,array,idx,key=t['pointer'].split('/')
 row=d[array][int(idx)]
 assert row['seats']==4 and row[t['keyField']]==t['stableId'] and row[key]==t['expected']
print('Taoyuan plains District 13: both baseline keys at 0; signed announcement table prints 1 for four seats.')
