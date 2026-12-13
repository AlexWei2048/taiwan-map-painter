"""Test reference geometry labels only; not historical geometry adjudication."""
import gzip,json
from hashlib import sha256
from pathlib import Path
root='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/08207e7dad862cd39f1d7fdfa4b82b3429a114d5/assets/'
files={
 'map-2.json':('map-villages-current-2.json','a4dcfb4f902d28c75d84026a07b53e77735e7f284f31e68ce7aa995a57c6cda4'),
 'map-3.json':('map-villages-current-3.json','13ec19211114be95debad6134a309720ced61af9a7d651ad37a956156fc8ad8e')}
# Observed traditional/simplified glyph pairs, limited to this evidence.
pairs=['義义','灣湾','國国','濱滨','憲宪','長长','豐丰','興兴','強强','瑪玛','東东','實实','踐践','過过','內内','崗岗','橋桥','錦锦','愛爱','誠诚','龍龙','門门','連连','獅狮','書书','棟栋','風风','華华','協协','榮荣','慶庆','樂乐','崙仑','維维','賢贤','鶯莺','壯壮','觀观','壽寿','禮礼','儀仪','綠绿','岡冈','區区']
trans=str.maketrans(dict(pairs))
refs={}
for f,(p,h) in files.items():
 data=Path(f).read_bytes()
 assert sha256(data).hexdigest()==h
 for x in json.loads(data):
  if x['county']!='基隆市': continue
  assert x['id'] not in refs and str(x['id']).startswith('10017')
  assert x['d'] and len(x['box'])==4 and x['box'][0]<x['box'][2] and x['box'][1]<x['box'][3]
  refs[x['id']]=x
assert len(refs)==157
pairs=[]
for r in json.load(gzip.open('village-returns.json.gz','rt')):
 ident='10017'+r['townCecId']+r['villageCecId']
 ref=refs[ident]
 assert ref['townId']=='10017'+r['townCecId']
 assert ref['name']==r['village'].translate(trans) and ref['town']==r['town'].translate(trans),(r['village'],ref['name'])
 pairs.append({'countyCode':'10017','townCecCode':r['townCecId'],'cecVillageCode':r['villageCecId'],'cecVillageName':r['village'],'cecTownName':r['town'],'referenceMapId':ident,'referenceVillageName':ref['name'],'referenceTownName':ref['town']})
assert len({p['referenceMapId'] for p in pairs})==len(refs)
Path('reference-match.json').write_text(json.dumps({'version':'nlsc-2026-11-26','purpose':'reference location only, not geometry validation or certified election-date boundary','matching':'county, converted district and village names, full code; source codes and reference map IDs stored separately','count':len(pairs),'rawNameDifferences':sum(p['cecVillageName']!=p['referenceVillageName'] for p in pairs),'sources':{p:{'url':root+p,'sha256':h} for p,h in files.values()},'rows':pairs},ensure_ascii=False,indent=2)+'\n')
