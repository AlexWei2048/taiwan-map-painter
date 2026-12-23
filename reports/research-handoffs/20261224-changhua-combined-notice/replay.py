import xlrd,json,gzip,hashlib,re
from pathlib import Path
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('changhua-original.xls')=='3bf86d6fa07824ed2267536e88fe9e31650b2f91733a5ca3bff3dd2856c5cf10'
w=xlrd.open_workbook('changhua-original.xls');r=json.load(open('reconciliation.json'))
for d in ['09','10']:
 s=w.sheet_by_name('第'+str(int(d))+'選舉區');raw=json.load(gzip.open(f'raw-{d}.json.gz'));c=r['ballotSheets'][s.name]['candidates'];n=len(c);assert len(raw)==1087
 m=0;F=['valid_votes','invalid_votes','ballots_cast','issued_not_cast','ballots_issued','unused_ballots','registered_voters']
 for row in raw:
  rr=row['originalExcelRows'];line=s.row_values(rr[0]-1);assert str(int(float(line[2]))).zfill(4)==row['station']
  assert {c[str(i+1)]['candidateId']:int(line[3+i]) for i in range(n)}==row['candidateVotes']
  assert {k:int(line[3+n+i]) for i,k in enumerate(F)}==row['statistics']
  # Original printed text fragments may include comma suffix, preserve exact fragments.
  actual=[str(s.cell_value(q-1,1)).strip() for q in rr]
  assert actual==row['villageOriginalLines'],(d,row['station'],actual,row['villageOriginalLines'])
  m+=1
 print(d,m,n,m*n,'exact station and original rows')
