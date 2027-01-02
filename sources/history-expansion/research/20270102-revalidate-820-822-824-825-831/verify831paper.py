import json,re,hashlib,pdfplumber
from pathlib import Path
P=Path('main/sources/history-expansion/research/2026-taipei-indigenous-official-report-unit-statistics');a=json.load(open(P/'verified-scope-addendum.json'));assert hashlib.sha256(Path('taipei-scope.pdf').read_bytes()).hexdigest()==a['sources']['scopeAttachment']['sha256']; relation=[];town=no=identity=None
with pdfplumber.open('taipei-scope.pdf') as pdf:
 for i,page in enumerate(pdf.pages,1):
  for table in page.extract_tables():
   assert len(table[0])==8
   for row in table[1:]:
    q=lambda s:re.sub(r'\s+','',s or '')
    if q(row[0]):
     m=re.fullmatch(r'臺北市(.+區)第(\d{4})投開票所',q(row[0]));assert m;town,no=m.groups();identity=None
    identity=q(row[5]) or identity;village,extent=q(row[6]),q(row[7]);
    if village and extent:relation.append((town,no,identity,village,extent,i))
for u in a['verifiedCombinedStations']+a['verifiedSingleVillageScope']:
 category={'plains':'平地','mountain':'山地'}[u['ballot']];rows=[r for r in relation if r[0]==u['town'] and r[1]==u['station'] and r[2] and category in r[2]];assert rows and all(r[4]=='全里' for r in rows);members=sorted(r[3] for r in rows);assert members==(u['confirmedPaperMembers'] if 'confirmedPaperMembers'in u else [u['officialVillage']]); pages=sorted(set(r[5] for r in rows));assert pages==(u['pages'] if 'pages'in u else [u['attachmentPage']]);
assert sum(len(u['heldOriginalZeros']) for u in a['verifiedCombinedStations'])==37;assert len(a['verifiedCombinedStations'])==19 and len(a['verifiedSingleVillageScope'])==2
print('fresh official scope PDF: 19 entire groups, 2 exact 糖廍里 aliases, 37 original zero labels NOT village-zero; no geometry claim')
