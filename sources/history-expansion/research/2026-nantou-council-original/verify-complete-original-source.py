#!/usr/bin/env python3
"""Replay retained actual CEC bytes without downloading or treating blank as no."""
import json, pathlib, gzip, hashlib, re, openpyxl, xlrd
root=pathlib.Path(__file__).parent
p=json.loads((root/'complete-original-source-replay-20261228.json').read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
for w in p['candidateWorkbooks']:
 b=(root/w['sourceFile']).read_bytes()
 assert len(b)==w['bytes'] and sha(b)==w['sha256']
 rows=list(openpyxl.load_workbook(root/w['sourceFile'],read_only=True,data_only=True).active.values)[1:]
 assert len(rows)==len(w['rows'])
 assert [[i+2,*r] for i,r in enumerate(rows)]==[r[:-1] for r in w['rows']]
q=p['precinctWorkbook'];gb=(root/pathlib.Path(q['gzipPath']).name).read_bytes()
assert len(gb)==q['gzipBytes'] and sha(gb)==q['gzipSha256']
b=gzip.decompress(gb)
assert len(b)==q['memberBytes'] and sha(b)==q['memberSha256']
w=xlrd.open_workbook(file_contents=b)
def num(v):return int(str(v).replace(',','').split('.')[0])
for s,expected in zip(w.sheets(),q['sheets']):
 headers=[x for x in s.row_values(2)[3:] if x];k=len(headers);sub=[]
 for j in range(5,s.nrows):
  r=s.row_values(j)
  if r[0] and str(r[0]).endswith(('市','鎮','鄉','區')) and not r[1] and not r[2]:
   sub.append([str(r[0]),[num(v) for v in r[3:3+k]],[num(r[k+9]),num(r[k+5]),num(r[k+3]),num(r[k+4])]])
 totals=[sum(r[1][h] for r in sub) for h in range(k)]+[sum(r[2][h] for r in sub) for h in range(4)]
 assert expected=={'district':int(re.search(r'\d+',s.name).group()),'name':s.name,'headers':headers,'subtotals':sub,'totals':totals}
assert len(w.sheets())==8 and sum(len(s['subtotals']) for s in q['sheets'])==39
assert sum(len(w['rows']) for w in p['candidateWorkbooks'])==61
assert sum(r[10]=='是' for w in p['candidateWorkbooks'] for r in w['rows'])==27
assert sum(r[10] is None for w in p['candidateWorkbooks'] for r in w['rows'])==34
print('Actual retained workbooks replay: 61 candidates, 61 vote cells, 32 statistics, 39 subtotals; 27 explicit yes, 34 literal blank.')
