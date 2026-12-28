"""Offline actual-source replay; Python 3 + xlrd. No downloads or writes."""
from pathlib import Path
import gzip,hashlib,json,xlrd
here=Path(__file__).resolve().parent
p=json.loads((here/'public-workbook-incumbent-replay-20261227.json').read_text(encoding='utf8'))['workbook']
z=(here/'official-precinct-workbook-10002.xls.gz').read_bytes()
b=gzip.decompress(z)
assert len(z)==p['gzipBytes'] and hashlib.sha256(z).hexdigest()==p['gzipSha256']
assert len(b)==p['bytes'] and hashlib.sha256(b).hexdigest()==p['workbookSha256']
w=xlrd.open_workbook(file_contents=b)
out=[]
for s in w.sheets():
    N=s.ncols-11
    totals=[0]*(N+4); rows=[]
    for i in range(5,s.nrows):
        if s.cell_value(i,0) and not s.cell_value(i,2):
            vals=[int(str(s.cell_value(i,j)).replace(',','')) for j in list(range(3,3+N))+[3+N+6,3+N+2,3+N,3+N+1]]
            totals=[a+b for a,b in zip(totals,vals)]
            rows.append([i+1,s.cell_value(i,0),vals])
    out.append({'sheet':s.name,'headers':s.row_values(2)[3:3+N],'subtotals':rows,'totals':totals,'rowCount':s.nrows,'columnCount':s.ncols})
assert out==p['sheets']
print('13 source sheets / 59 candidate cells / 52 district statistics; exact headers and locators verified')
