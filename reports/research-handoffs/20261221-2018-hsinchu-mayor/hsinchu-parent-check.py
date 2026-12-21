import json,re,hashlib,subprocess,pathlib
p=pathlib.Path('hsinchu-2018-2.pdf')
assert hashlib.sha256(p.read_bytes()).hexdigest()=='2d48001fc96a68024d32e2ea0105cf096284ee2ce3b60b93789eac44da4e75f1'
d=json.load(open('hsinchu-verified.json'))
text=subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',str(p),'-'],text=True)
all_={}
for l in text.splitlines():
 c=re.split(r' {2,}',l.strip())
 if c[0] in d['parents'] or c[0]=='總計':
  assert len(c)==13,(c,c[0])
  n=[int(re.sub(r'[, ]','',v)) for v in c[1:-1]]
  all_[c[0]]=n[:4]+[n[10],n[6],n[4],n[5]]
assert all(d['parents'][k]==all_[k] for k in d['parents']) and len(all_) in (13,14)
printed_county=all_.get('總計')
assert printed_county is None or printed_county==d['totals']
print('13 town totals exact; printed county total included:',printed_county is not None)
