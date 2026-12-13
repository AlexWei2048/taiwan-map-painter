"""python verify-gushan-yancheng.py gushan.pdf yancheng.pdf folder-with-repo-shards
Uses Poppler. Parse page headers only; no street/household fields exported.
"""
import hashlib,json,re,subprocess,sys
from collections import defaultdict
from pathlib import Path
base=Path(sys.argv[3])
configs=[
 ('鼓山區',465,52,14,('龍水里',),('北美術館里','南美術館里'),
  '315c8b542fce2a25bbdbe64959ba0b17fc2de27956e195d4affa0928f5bbfb20',
  'https://orgws.kcg.gov.tw/001/KcgOrgUploadFiles/221/RelFile/15024/528850/ce7b319f-e385-48a5-b74f-c08dbf593e6a.pdf'),
 ('鹽埕區',15,13,0,('慈愛里','博愛里'),('北端里',),
  'a83b5baee62e13fdafa701acadbf93ba5b7d35353b3d94252cfadba7f41e435b',
  'https://orgws.kcg.gov.tw/001/KcgOrgUploadFiles/221/RelFile/15024/528849/a29cb01d-7930-492d-a9d4-0b635fa88643.pdf')]
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def compact(pp):
 ret=[]
 for p in pp:
  if ret and p==ret[-1][1]+1:ret[-1][1]=p
  else:ret.append([p,p])
 return ret
def get_refs(town,names,label):
 p=base/f'{label}.json'
 j=json.loads(p.read_text())
 rows=[u for u in j['units'] if u['townOfficial']==town and u['nameOfficial'] in names]
 assert len(rows)==len(names)==len({u['nameOfficial'] for u in rows})
 o=[]
 for u in sorted(rows,key=lambda r:r['nameOfficial']):
  s=u['statistics']; assert s['valid_votes']+s['invalid_votes']==s['ballots_cast']<=s['registered_voters']
  assert sum(v for _,v in u['votes'])==s['valid_votes']
  o.append(dict(name=u['nameOfficial'],unitId=u['id'],cecVillageId=u.get('cecVillageId'),referenceMapId=u.get('referenceMapId')))
 return dict(electionDate=j['electionDate'],office=j['office'],sha256=sha(p),units=o)
rs=[]
for p,(town,n,expected,splitN,older,newer,ph,url) in zip(map(Path,sys.argv[1:3]),configs,strict=True):
 assert sha(p)==ph
 pages=subprocess.check_output(['pdftotext','-layout',str(p),'-'],text=True).split('\f')
 assert len(pages)==n+1 and not pages[-1].strip(),(len(pages),n)
 relations=defaultdict(list); outs=defaultdict(set); ins=defaultdict(set)
 for ix,page in enumerate(pages[:-1],1):
  assert re.search(r'調整日期：[ ]*115年7月1日',page)
  chunks=re.findall(r'調整([前後])\s+省市縣市：高雄市\s+鄉鎮市區：([^\s]+)\s+村里：([^\s]+)\s+鄰：([0-9]{3})鄰',page)
  assert len(chunks)==2 and [c[0] for c in chunks]==['前','後'] and all(c[1]==town for c in chunks),ix
  assert re.search(rf'第[ ]*{ix}[ ]*頁[；;][ ]*共[ ]*{n}[ ]*頁',page),ix
  a,b=(c[2:] for c in chunks);relations[a+b].append(ix);outs[a].add(b);ins[b].add(a)
 assert len(relations)==expected and sum(len(a)>1 for a in outs.values())==splitN
 assert set(older)=={k[0] for k in relations};assert set(newer)=={k[2] for k in relations}
 rows=[dict(fromVillage=a,fromNeighbor=b,toVillage=c,toNeighbor=d,pageRanges=compact(pp)) for (a,b,c,d),pp in relations.items()]
 ds=[get_refs(town,older,'2024-president-regional')]+[get_refs(town,newer,k) for k in ['2026-mayor-regional','2026-council-regional']]
 rs.append(dict(town=town,pdfURL=url,sha256=ph,pages=n,relationCount=expected,oldNeighborhoods=len(outs),newNeighborhoods=len(ins),
  oldNeighborhoodsWithMultipleDestinations=[list(k) for k,v in sorted(outs.items()) if len(v)>1],
  oldNeighborhoodsGoingToMultipleVillages=[list(k) for k,v in sorted(outs.items()) if len({a for a,_ in v})>1],
  newNeighborhoodsWithMultipleOrigins=[list(k) for k,v in sorted(ins.items()) if len(v)>1],
  relations=rows,existingElectionReferences=ds))
o=dict(taskId='village-geography:2026:64000:gushan-yancheng:2026-07-01',effectiveDate='2026-07-01',countyCode='64000',
 baseline='543cf6c1d99db264e580a6683e42df8df3ea1b08',scope='only the addresses listed in page headers; not legal polygon geometries or whole-neighborhood transfers',
 doNotRedistributeHistoricVotes=True,verifiedExactPolygon=False,districts=rs)
print(json.dumps(o,ensure_ascii=False,separators=(',',':')))
