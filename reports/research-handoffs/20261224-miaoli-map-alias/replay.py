import json,zipfile,re,xml.etree.ElementTree as E,hashlib,collections,xlrd
from pathlib import Path
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('miaoli-amended.docx')=='d6eb41b9c8cfa16d492c33ef76769198697c260518ee055660e58148f093fee3'
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
root=E.fromstring(zipfile.ZipFile('miaoli-amended.docx').read('word/document.xml'))
stations={}
def cell(c):
 v=c.find(f'{W}tcPr/{W}vMerge')
 return ''.join(u.text or '' for u in c.iter(W+'t')).strip(),v.get(W+'val','continue') if v is not None else None
for ti,t in enumerate(root.iter(W+'tbl'),1):
 town=None; station=None;carry={}
 for ri,r in enumerate(t.findall(W+'tr'),1):
  cs=r.findall(W+'tc')
  if len(cs)==1:
   v=cell(cs[0])[0]
   if re.fullmatch(r'[\u3400-\u9fff]{2,4}[市鎮鄉]',v):town=v;station=None;carry={}
   continue
  assert len(cs)==9;cells=list(map(cell,cs))
  if cells[0][0].isdigit():
   sid=f'{int(cells[0][0]):04}';assert town and sid not in stations
   station=stations[sid]={'station':sid,'town':town,'table':ti,'rows':[]}
  if station is None:continue
  vals=[]
  for j in (5,6,7):
   raw,merge=cells[j]
   if merge=='continue':
    assert not raw and j in carry
    v,ref=carry[j]
   else:
    v,ref=raw,ri
    if merge=='restart':carry[j]=(v,ref)
    else:carry.pop(j,None)
   vals.append((v,ref))
  (v,vr),(nei,nr),(tag,tr)=vals
  ballots=(['plains'] if '平地' in tag else [])+(['mountain'] if '山地' in tag else [])
  station['rows'].append({'row':ri,'village':v,'neighbors':nei,'status':tag,'villageAnchor':vr,'neighborAnchor':nr,'statusAnchor':tr,'ballots':ballots})
assert len(stations)==508 and sum(len(x['rows']) for x in stations.values())==669
assert sha('miaoli-original.xls')=='4c414e649bdab676be6db02239af8981d29e27a28e5cc9999d19571f05632858'
w=xlrd.open_workbook('miaoli-original.xls')
F=['valid_votes','invalid_votes','ballots_cast','registered_voters']
for b,d in [('plains','7'),('mountain','8')]:
 s=w.sheet_by_name('第'+d+'選舉區')
 raw=[x for x in json.load(open('local/assets/village-precincts/2026-council-'+b+'.json'))['stations'] if x['countyCode']=='10005']
 by={u['station']:u for u in raw};assert len(by)==508
 for z in raw:
  line=s.row_values(z['sourceRow']-1);assert f'{int(line[2]):04}'==z['station']
  assert [int(line[3]),int(line[4])]==[v[2] for v in sorted(z['votes'],key=lambda v:v[1])]
  assert {f:int(line[i]) for f,i in zip(F,[5,6,7,11])}==z['statistics']
 formal=json.load(open('miaoli-formal-'+b+'.json'))['units']
 used=collections.Counter(n for u in formal for n in u.get('stationIds',[]))
 print(b,'rows',len(raw),'formal stations',len(used),'unrepresented positive',[(n,z['townOfficial'],z['originalVillageLabel'],z['statistics']) for n,z in by.items() if n not in used and z['statistics']['registered_voters']>0])
 for u in formal:
  if u['unitType']!='unresolved':continue
  actual={}
  for n in u['stationIds']:
   ms={row['village'] for row in stations[n]['rows'] if b in row['ballots'] and row['village'] and row['neighbors']}
   actual[n]=sorted(ms)
  print('unresolved',u['nameOfficial'],u['townOfficial'],u['statistics']['registered_voters'],u['stationIds'],actual)
 # All original positive scope groups overlapping in names are kept separate.
Path('miaoli-official-scope.json').write_text(json.dumps(stations,ensure_ascii=False,separators=(',',':'))+'\n')
