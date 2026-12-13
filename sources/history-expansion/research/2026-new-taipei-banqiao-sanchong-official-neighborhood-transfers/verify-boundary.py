from pathlib import Path
from hashlib import sha256
import json,re,subprocess
P=Path('ref')
def J(f):return json.loads((P/f).read_text())
a=P/'banqiao-household-crosswalk.pdf';b=P/'sanchong-crosswalk.pdf'
# The visually reviewed scan is tied to this exact source, not machine-guessed text.
assert sha256(b.read_bytes()).hexdigest()=='ed5fa386b023364e2dd0eb095ed904c7dc4ce7bb4f756fa7d3500161df5a646a'
text=subprocess.run(['pdftotext','-layout',str(a),'-'],capture_output=True,check=True).stdout.decode()
assert re.search(r'調整日期[:：]民國115年7月1日',re.sub(r'\s+','',text))
assert re.search(r'調整前\s+新北市板橋區懷翠里25鄰',text)
assert re.search(r'調整後\s+新北市板橋區福翠里15鄰',text)
pages=[p for p in text.split('\f') if p.strip()]
assert len(pages)==5
serials=[int(n) for n in re.findall(r'^\s*(\d+)\s+\S',text,re.M)];assert serials==list(range(1,178))
info=subprocess.run(['pdfinfo',str(b)],capture_output=True,check=True).stdout.decode()
assert re.search(r'^Pages:\s+10\s*$',info,re.M)
g=J('assets_village-geography.json')
e,=[r for r in g['administrativeEvents'] if r['id']=='ntpc-2026-07-01-borough-reorganization']
assert e['effectiveFrom']=='2026-07-01'
A=J('2024-president-regional-65000.json'); B=J('2026-mayor-regional-65000.json')
assert (A['electionDate'],B['electionDate'])==('2024-01-13','2026-11-28')
refA={(u['townOfficial'],u['nameOfficial']):u['id'] for u in A['units']}
refB={(u['townOfficial'],u['nameOfficial']):u['id'] for u in B['units']}
sources=[dict(town='板橋區',oldVillage='懷翠里',oldNeighbor=25,newVillage='福翠里',newNeighbor=15,document=a.name,headerPages=[1],supportingPhysicalPages=list(range(1,6)),publishedAddressTableRows=177,verification='dated_pdf_text_and_sequential_records_reconciled'),dict(town='三重區',oldVillage='五谷里',oldNeighbor=6,newVillage='德厚里',newNeighbor=5,document=b.name,headerPages=list(range(1,11)),supportingPhysicalPages=list(range(1,11)),publishedAddressTableRows=None,verification='manual_visual_verification_of_each_scanned_header')]
output=[]
for d in sources:
 t=d['town'];i=d['oldVillage'];j=d['newVillage']
 assert [i,j] in e['boundaryAdjustments'][t]
 output.append({**d,'countyCode':'65000','effectiveDate':e['effectiveFrom'],'eventId':e['id'],'old2024ReportingUnits':[refA[t,i],refA[t,j]],'new2026ReportingUnits':[refB[t,i],refB[t,j]],'transferScope':'listed_affected_areas_only_not_whole_neighborhood','verifiedExactBoundaryGeometry':False,'canTransferHistoricalVotes':False})
o=Path('results');o.mkdir(exist_ok=True)
def W(f,x):(o/f).write_text(json.dumps(x,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
W('documented-partial-neighborhood-transfers.json',output)
W('metrics.json',dict(verifiedPartialTransfers=len(output),affectedVillages=4,banqiaoPublishedTableRows=len(serials),sanchongManuallyReviewedHeaders=10,privateAddressFieldsExported=False,filesSha256={p.name:sha256(p.read_bytes()).hexdigest() for p in [a,b,*[P/n for n in ('assets_village-geography.json','2024-president-regional-65000.json','2026-mayor-regional-65000.json')]]}))
