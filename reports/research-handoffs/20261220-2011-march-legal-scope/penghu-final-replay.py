import collections, hashlib, json, pathlib, re, subprocess, sys, unicodedata
P=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '.')
pdf=P/'penghu-book.pdf'
assert hashlib.sha256(pdf.read_bytes()).hexdigest()=='f2345efe2d390efb74bfdc8cc52e0de83451f1314e5b1a5fb8812079de576f7a'
pages=subprocess.check_output(['pdftotext','-f','201','-l','205','-layout',str(pdf),'-'],text=True).split('\f')
p=json.loads((P/'peng-candidate.json').read_text())
units={}
for u in p['units']:
 for st in u['stations']:
  assert st['id'] not in units
  units[st['id']]=u
rows={}; pp={}
pattern=re.compile(r'^\s*(\S+?[村里])\s+(\d{4})\s+((?:[0-9,]+\s+){10})[0-9.]+\s*$')
for i,page in enumerate(pages,201):
 for line in page.splitlines():
  m=pattern.match(line)
  if not m: continue
  v,s,n=m.groups()
  assert s not in rows and s in units
  a=list(map(int,n.replace(',','').split()))
  assert len(a)==10 and sum(a[:3])==a[3] and a[3]+a[4]==a[5] and a[5]<=a[9]
  rows[s]=(v,a);pp[s]=i
assert set(rows)==set(units),(len(rows),sorted(set(units)-set(rows)))
issues=[]
for u in p['units']:
 names=[]
 vv=[0,0,0]
 st=[0,0,0,0]
 for s in u['stations']:
  ident=s['id']; village,a=rows[ident]
  if unicodedata.normalize('NFKC',village)!=unicodedata.normalize('NFKC',u['nameAsPrinted']): issues.append([ident,village,u['nameAsPrinted'],pp[ident]])
  vv=[x+y for x,y in zip(vv,a[:3])]
  st=[x+y for x,y in zip(st,[a[9],a[5],a[3],a[4]])]
 assert vv==u['voteCells'],(u['nameAsPrinted'],vv,u['voteCells'])
 assert st==[u['turnout'][k] for k in ['electorate','ballots','valid','invalid']]
print(json.dumps({'villageCount':len(p['units']),'stations':len(rows),'voteCells':len(p['units'])*3,'statisticsFields':len(p['units'])*4,'villageLabelDifferences':issues,'officialPages':[201,205]},ensure_ascii=False))
