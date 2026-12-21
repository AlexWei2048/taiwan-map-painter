from pathlib import Path
import re,json,sys,unicodedata as U, subprocess
from hashlib import sha256
ROOT=Path(sys.argv[1])
SOURCE='https://web.cec.gov.tw/api/file/bf2ad3fb-c7b3-4f00-bba5-6d6019a6910b.pdf'
GATE='reports/research-handoffs/20261220-2010-taoyuan-d2-village-scope-gate.json'
RETURNS='assets/historical-by-election-returns/2010-01-09-taoyuan-d2-village-results.json'
read=lambda p: json.loads((ROOT/p).read_text())
digest=sha256(Path('original.pdf').read_bytes()).hexdigest()
assert digest=='c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e'
pages=U.normalize('NFKC',subprocess.check_output(['pdftotext','-layout','original.pdf','-'],text=True)).split('\f')
assert len(pages)>82
g,d=read(GATE),read(RETURNS)
assert g['contestId']==d['contestId'] and len(g['held'])==6 and d['mapRenderable'] is False
assert g['date']=='2010-01-09' and g['municipalSplit']['effective']=='2010-01-01'
known={r['id'] for x in d['units'] for r in x['originalRowReferences']}
result=[];seen=set();refs={}
for ix,p in enumerate(pages):
 if not 49<=ix+1<=67:continue
 for ln in p.splitlines():
  match=re.match(r'^\s*(0[01]\d{2})\s+',ln)
  if match:
   n=int(match.group(1)); names=re.findall(r'([^\s\d，,、：]+里)\s*[0-9]',ln)
   if names:refs.setdefault(n,[]).append((ix+1,names[-1]))
for x in g['held']:
 label=x['villageNameAsPrinted'];v=[0]*3; stats=[0]*4; audit=[]
 for k in x['originalRowReferences']:
  i,p=k['id'],k['pdfPage']; assert i not in seen|known
  seen.add(i)
  rows=[re.split(r'\s+',ln.strip()) for ln in pages[p-1].splitlines() if re.match(r'^\s*'+label+r'\s+'+str(i)+r'\s+',ln)]
  assert len(rows)==1,(i,label)
  row=rows[0]
  vote=list(map(lambda s:int(s.replace(',','')),row[2:5]))
  valid,invalid,cast,_,_,_,registered=map(lambda s:int(s.replace(',','')),row[5:12])
  assert sum(vote)==valid and valid+invalid==cast<=registered
  rr=[(page,name) for page,name in refs.get(i,[]) if name==label]
  assert len(rr)==1,(i,label,refs.get(i))
  v=[a+b for a,b in zip(v,vote)]
  stats=[a+b for a,b in zip(stats,[registered,cast,valid,invalid])]
  audit.append({'sourceRow':i,'returnPage':p,'assignmentPage':rr[0][0]})
 turnout=dict(zip(('electorate','ballots','valid','invalid'),stats))
 assert v==x['ballotVotes'] and turnout==x['turnout']
 result.append(dict(labelAsPrinted=label,ballotVotes=v,turnout=turnout,officialReferences=audit))
assert len(seen)==16 and len(known)==161 and len(seen|known)==177
assert [sum(x['ballotVotes'][j] for x in result) for j in range(3)]==[4074,108,3937]
assert [sum(x['turnout'][k] for x in result) for k in ('electorate','ballots','valid','invalid')]==[26016,8145,8119,26]
p=dict(schemaVersion=1,contestId=d['contestId'],date=d['date'],office='legislative',scope='official-printed-legacy-label-only',townAsPrinted='楊梅鎮',source=SOURCE,sourceSHA256=digest,ballotOrder=d['ballotOrder'],unallocated=True,mapRenderable=False,rows=result)
Path('yangmei-2010-d2-printed-groups.json').write_text(json.dumps(p,ensure_ascii=False,indent=2)+'\n')
print(len(result),len(seen), sorted({x['assignmentPage'] for r in result for x in r['officialReferences']}),sha256(Path('yangmei-2010-d2-printed-groups.json').read_bytes()).hexdigest())
