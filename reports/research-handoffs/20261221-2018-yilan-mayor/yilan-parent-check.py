import json,re,hashlib,subprocess,pathlib
p=pathlib.Path('yilan-2018-2.pdf')
assert hashlib.sha256(p.read_bytes()).hexdigest()=='9f4871b64111990d80a8702b4395fe640a658e0d5b8e45b52bfa19344dc1b3da'
d=json.load(open('yilan-verified.json'))
text=subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',str(p),'-'],text=True)
all_={}
for l in text.splitlines():
 c=re.split(r' {2,}',l.strip())
 if c[0] in d['parents'] or c[0]=='總計':
  assert len(c)==14,(c,c[0])
  n=[int(re.sub(r'[, ]','',v)) for v in c[1:-1]]
  all_[c[0]]=n[:5]+[n[11],n[7],n[5],n[6]]
assert all(d['parents'][k]==all_[k] for k in d['parents']) and len(all_) in (12,13)
printed_county=all_.get('總計')
assert printed_county is None or printed_county==d['totals']
print('12 town totals exact; printed county total included:',printed_county is not None)
