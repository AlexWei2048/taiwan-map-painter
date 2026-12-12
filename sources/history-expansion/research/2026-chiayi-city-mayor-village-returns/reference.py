"""Chiayi City election village labels matched to existing NLSC reference; not boundary verification."""
import gzip,json
from hashlib import sha256
from pathlib import Path
u='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/08207e7dad862cd39f1d7fdfa4b82b3429a114d5/assets/map-villages-current-2.json'
b=Path('map-2.json').read_bytes(); h=sha256(b).hexdigest()
assert h=='a4dcfb4f902d28c75d84026a07b53e77735e7f284f31e68ce7aa995a57c6cda4'
refs={}
for x in json.loads(b):
 if x['county']!='嘉义市':continue
 assert x['id'] not in refs and x['d'] and len(x['box'])==4 and x['box'][0]<x['box'][2] and x['box'][1]<x['box'][3]
 refs[x['id']]=x
assert len(refs)==84
pairs='內内 劉刘 國国 圍围 導导 強强 後后 慶庆 書书 東东 楊杨 業业 榮荣 溝沟 獅狮 盧卢 磚砖 紅红 義义 興兴 華华 蘭兰 豐丰 車车 過过 遠远 邊边 長长 門门 開开 陽阳 頂顶 頭头 驛驿 區区'
tr=str.maketrans(dict(pairs.split()))
rows=[]
for r in json.load(gzip.open('village-returns.json.gz','rt')):
 t='10020'+r['townCecId']; k=t+r['villageCecId']; ref=refs[k]
 expected=r['village'].translate(tr)
 if k=='10020020018':
  assert r['village']=='磚磘里' and ref['name']=='砖[磘]里'
  expected='砖[磘]里'
 assert ref['townId']==t and ref['town']==r['town'].translate(tr) and ref['name']==expected,(k,r['village'],ref['name'])
 rows.append({'townCecId':r['townCecId'],'villageCecId':r['villageCecId'],'cecTown':r['town'],'cecVillage':r['village'],'referenceMapId':k,'referenceTown':ref['town'],'referenceVillage':ref['name']})
assert len(rows)==len({r['referenceMapId'] for r in rows})==84
Path('reference-match.json').write_text(json.dumps({'version':'nlsc-2026-11-26','sourceURL':u,'sha256':h,'count':len(rows),'rawVillageNameDifferences':sum(r['cecVillage']!=r['referenceVillage'] for r in rows),'caveat':'Only reference location. Same glyph [磘] retained as printed in map, with matching village codes; no change to polygons or official codes.','rows':rows},ensure_ascii=False,indent=2)+'\n')
