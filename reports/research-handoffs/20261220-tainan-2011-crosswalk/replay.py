import json,pathlib,re,subprocess,unicodedata as U,hashlib,sys
r=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '.')
pdf=r/'tainan.pdf'
assert hashlib.sha256(pdf.read_bytes()).hexdigest()=='6f4b360697b8718dddf188cbb8fe582a23b39471c8c2c9f841e9cd01462a76ac'
base=json.loads((r/'targets.json').read_text())
p=re.compile(r'^\s*(6700\d{4})\s+(\d{3})\s+[臺台]南市(安平區|南區|東區)\s+(\S+)\s+(\d{8})\s+(\d{3})')
out={}
for i,page in enumerate(subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True).split('\f'),1):
 for l in page.splitlines():
  m=p.match(U.normalize('NFKC',l))
  if m:
   c,sub,t,n,prior,priorV=m.groups()
   assert (t,n) not in out
   out[t,n]=[c+sub,t,n,prior+priorV,i]
used=[];held=[]
for t,n,k in base:
 row=out.get((t,n))
 if row:used.append(row+[k])
 else:held.append([t,n,k])
assert len({x[0] for x in used})==len(used)
print(json.dumps({'exact':len(used),'total':len(base),'rows':used,'held':held,'unused':[list(k) for k in sorted(set(out)-{(t,n) for t,n,*_ in base})],'geometryCertified':False},ensure_ascii=False,separators=(',',':')))
