"""Compare only existing reference-map IDs, not legal historical geometry."""
import gzip,json
from hashlib import sha256
from pathlib import Path
source_url='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/08207e7dad862cd39f1d7fdfa4b82b3429a114d5/assets/map-villages-current-4.json'
b=Path('map-4.json').read_bytes()
h=sha256(b).hexdigest()
assert h=='d7795d93b77dd8e69c72e87a1a01ce6e9446c5699a2304d3825b98e074e956eb'
mp={}
for x in json.loads(b):
 if x['county']=='新竹市':
  assert x['id'] not in mp and x['d'] and len(x['box'])==4 and x['box'][0]<x['box'][2] and x['box'][1]<x['box'][3]
  mp[x['id']]=x
pairs=['內内','勢势','園园','宮宫','復复','東东','榮荣','樂乐','樹树','橋桥','潛潜','濱滨','禮礼','綠绿','興兴','舊旧','莊庄','華华','蓮莲','親亲','豐丰','賢贤','軍军','錦锦','鎮镇','長长','門门','關关','頂顶','鵬鹏','鹽盐','龍龙','區区']
tr=str.maketrans(dict(pairs))
rows=[]
for a in json.load(gzip.open('village-returns.json.gz','rt')):
 t='10018'+a['townCecId']
 i=t+a['villageCecId']
 z=mp[i]
 assert z['name']==a['village'].translate(tr) and z['townId']==t and z['town']==a['town'].translate(tr),(a['village'],z['name'])
 rows.append({'townCecId':a['townCecId'],'villageCecId':a['villageCecId'],'cecTown':a['town'],'cecVillage':a['village'],'referenceMapId':i,'referenceTown':z['town'],'referenceVillage':z['name']})
assert len(rows)==len({r['referenceMapId'] for r in rows})==len(mp)==122
Path('reference-match.json').write_text(json.dumps({'version':'nlsc-2026-11-26','sourceURL':source_url,'sha256':h,'count':len(rows),'originalVillageNameDifferences':sum(r['cecVillage']!=r['referenceVillage'] for r in rows),'status':'reference only; no election-date boundary verification','rows':rows},ensure_ascii=False,indent=2)+'\n')
