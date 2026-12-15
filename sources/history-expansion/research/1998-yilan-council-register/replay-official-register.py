"""Read-only: python replay-official-register.py <1998.pdf> <1994.pdf> [<chronicle text>]."""
import csv,hashlib,json,re,subprocess,sys
from pathlib import Path
here=Path(__file__).resolve().parent
d=json.loads((here/'reconciliation.json').read_bytes())
parts={}
for yr,p,hash_expected in [
 (1998,sys.argv[1],d['source']['sha256']),
 (1994,sys.argv[2],d['chronicleChecks'][0]['officialRegisterSHA256'])]:
 assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==hash_expected
 parts[yr]=subprocess.check_output(['pdftotext','-layout',p,'-'],text=True).split('\f')
assert '87.01.24' in parts[1998][0]
assert '83.01.29' in parts[1994][0]
rows=[]; dno=0
pattern=re.compile(r'^\s*(?:第[一二三四五六七八九十]+選舉?區\s+)?(\d+)\s+(\S+)\s+([男女])\s+(?:(.*?)\s+)?([\d,]+)\s+([是否])\s*(.*?)\s*$')
for i,page in enumerate(parts[1998],1):
 for line in page.splitlines():
  m=pattern.fullmatch(line)
  if not m:continue
  num,name,sex,reco,votes,winner,remark=m.groups()
  if num=='1':dno+=1
  rows.append([str(dno),num,name,sex,''.join((reco or '').split()),votes.replace(',',''),str(winner=='是'),''.join(remark.split()),str(i)])
with (here/'register.csv').open() as f:
 archived=list(csv.reader(f))[1:]
assert rows==archived,[(i,a,b) for i,(a,b) in enumerate(zip(rows,archived),1) if a!=b]
assert len(rows)==69 and dno==12
old=next(x for x in parts[1994][1].splitlines() if '賴翰霆' in x)
assert re.search(r'\b1\s+賴翰霆\s+男\s+中國國民黨\s+3,990\s+是',old),old
print('PASS: 69 exact official register rows / 12 districts; 1994 Lai 3,990 and elected.')
