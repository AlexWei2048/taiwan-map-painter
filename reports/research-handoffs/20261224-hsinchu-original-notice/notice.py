import json,collections as C,hashlib,re,pdfplumber
from pathlib import Path
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('initial.pdf')=='82fb7f280c961b829e25e199c0c65ce95db3faced2928a3113b4f4ebe63fcfdf'
assert sha('correction.pdf')=='58e106edcabbdc937ccab5bb60cc96c42b36c7a4112a18943ab080f4ca966f1d'
idx={}
for pg in pdfplumber.open('initial.pdf').pages:
 for tbl in pg.extract_tables():
  for row in tbl[1:]:
   m=re.search(r'第(\d{4})投',str(row[1])); assert m and len(row)==10 and m[1] not in idx
   idx[m[1]]=dict(page=pg.page_number,town=row[0],generalVillage=row[4],generalNeighbor=row[5],indigenousVillage=row[6],indigenousNeighbor=row[7],ballot=row[8],notes=row[9])
assert set(idx)=={f'{n:04}' for n in range(1,493)}
amended=set()
for pg in pdfplumber.open('correction.pdf').pages:
 for tbl in pg.extract_tables():
  for row in tbl[1:]:
   m=re.search(r'第(\d{4})投',str(row[1])); assert m and len(row)==10
   amended.add(m[1])
assert amended=={'0250','0251','0252','0257','0258'}
for b,rs in json.load(open('proof.json')).items():
 ballot='平地' if b=='plains' else '山地';raw=json.load(open(b+'-precinct.json'))['stations'];allby=C.defaultdict(list)
 for s in raw:
  n=idx[s['station']]
  if s['statistics']['registered_voters']>0 and ballot in n['ballot']:
   for v in n['indigenousVillage'].splitlines():allby[(s['contestId'],n['town'],v)].append(s['station'])
 ok=[];bad=[]
 for r in rs['candidates']:
  st={s['station'] for s in r['stations']};hits=[]
  for s in r['stations']:
   n=idx[s['station']]
   if s['station'] in amended:hits.append((s['station'],'amendment'))
   elif s['statistics']['registered_voters']>0 and not(n['town']==r['town'] and n['indigenousVillage']==r['name'] and ballot in n['ballot'] and n['indigenousNeighbor']):hits.append((s['station'],n))
  ext=set(allby[r['contest'],r['town'],r['name']])-st
  if ext:hits.append(('outside',sorted(ext)))
  if hits:bad.append(dict(row=r,reason=hits))
  else:ok.append(dict(**r,initialNotice={s['station']:idx[s['station']] for s in r['stations']}))
 assert len(ok)==(73 if b=='plains' else 72)
 # Full proof: original row references, counts, and notice page citations; preserve unresolved scopes.
 out=dict(schemaVersion=1,ballot=b,status='candidate_only_not_live',initialPdf='https://web.cec.gov.tw/api/file/c5a7f6ba-2d08-4b58-9ea4-7fe941286b3f.pdf',initialSha256=sha('initial.pdf'),correctionPdf='https://web.cec.gov.tw/api/file/907f1421-0d02-4d66-95e4-21ca17903c4b.pdf',correctionSha256=sha('correction.pdf'),originalWorkbookSha256='c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd',mapRenderSha256=sha('map.json'),accepted=ok,held=bad)
 Path('verified-'+b+'.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
 print(b,len(ok),len(bad),sum(len(x['votes']) for x in ok))
