#!/usr/bin/env python3
"""Read-only independent replay of archived official 2026 Kinmen table 3.
No research branch code runs. Printed station numbers and ballot columns only."""
import gzip,hashlib,json,re,subprocess,tempfile
from pathlib import Path
from collections import defaultdict
ROOT=Path(__file__).resolve().parents[1]
base=ROOT/'sources/villages/raw/2026/mayor/2026-kinmen-magistrate-villages'
raw=gzip.decompress((base/'returns.pdf.gz').read_bytes())
assert hashlib.sha256(raw).hexdigest()=='2609db6713acd64552435018b295e56d7c508cc66bd292dec16d95fa8f60dbb1'
with tempfile.TemporaryDirectory() as td:
 p=Path(td)/'returns.pdf';p.write_bytes(raw)
 pages=subprocess.check_output(['pdftotext','-layout','-f','1','-l','29',str(p),'-'],text=True).split('\f')[:29]
assert len(pages)==29
rowre=re.compile(r'^\s*(\S+)\s+(\d{4})\s+([\d,. ]+)\s*$')
def ints(s):return [int(x.replace(',','')) for x in s.split()]
def put(d,k,v):
 assert k not in d,k
 d[k]=v
def load(o):return json.loads((ROOT/f'assets/village-precincts/2026-{o}-regional-kinmen.json').read_text())
def st(a):return dict(zip(('registered_voters','ballots_cast','valid_votes','invalid_votes'),(a[6],a[2],a[0],a[1])))
def check(o,votes,stats):
 d=load(o);assert len(d['stations'])==len(votes)==len(stats)==101
 cells=0
 for s in d['stations']:
  k=s['station'];v,vl=votes[k];a,svl=stats[k]
  assert vl==svl==s['villageOriginal'],(o,k,vl,svl)
  if s.get('unqualifiedBallotSlotsRaw'):
   assert v.pop(2)==0 and s['unqualifiedBallotSlotsRaw']=={'2':0}
  assert v=={x['number']:x['votes'] for x in s['votes']},(o,k,v)
  assert st(a)==s['statistics'],(o,k,a)
  assert sum(v.values())==a[0] and a[0]+a[1]==a[2] and a[2]+a[3]==a[4] and a[4]+a[5]==a[6]
  cells+=len(v)
 print(o,101,cells,404)
 return cells
v={};s={}
for i,body in enumerate(pages[:8],1):
 assert '縣表3-1' in body and '115年11月28日' in body
 for line in body.splitlines():
  if (m:=rowre.fullmatch(line)):
   vl,k,val=m.groups()
   if i%2: 
    a=ints(val);assert len(a)==7;put(v,k,(dict(enumerate(a,1)),vl))
   else:
    a=ints(val.rsplit(maxsplit=1)[0]);assert len(a)==7;put(s,k,(a,vl))
assert check('mayor',v,s)==707
v={};s={}
for i,body in enumerate(pages[22:29],23):
 assert '縣表3-3' in body and '115年11月28日' in body
 ns={23:2,24:2,25:4,26:2,27:3,28:3,29:3}[i]
 for line in body.splitlines():
  if (m:=rowre.fullmatch(line)):
   vl,k,val=m.groups();a=ints(val.rsplit(maxsplit=1)[0]);assert len(a)==ns+7,(i,line);put(v,k,(dict(enumerate(a[:ns],1)),vl));put(s,k,(a[ns:],vl))
assert check('township',v,s)==274
v={};s={}
for i,body in enumerate(pages[8:22],9):
 district=re.search(r'議會議員選舉第(\d)選舉區',body)
 if not district:continue
 ns=[int(x) for x in re.findall(r'（(\d+)）',body)]
 isstats='C=A+B' in body
 for line in body.splitlines():
  if (m:=rowre.fullmatch(line)):
   vl,k,val=m.groups();a=ints(val.rsplit(maxsplit=1)[0] if isstats else val)
   assert len(a)==len(ns)+7*isstats,(i,line)
   old,oldvl=v.setdefault(k,({},vl));assert oldvl==vl
   for n,x in zip(ns,a):put(old,n,x)
   if isstats:put(s,k,(a[-7:],vl))
assert check('council',v,s)==1519
print('303 station-ballot rows; 2500 candidate cells; 1212 statistics; PDF hash matches')
