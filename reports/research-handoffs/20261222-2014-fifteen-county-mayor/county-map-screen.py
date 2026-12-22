from osgeo import ogr
import json,collections as C,hashlib
from pathlib import Path
a=json.load(open('county-archive-initial-review.json'));out={}
for c,q in a.items():
 if c=='10015':continue
 f=Path(c+'-atlas.json');ds=ogr.Open('TopoJSON:'+str(f));raw={v.GetField('id'):(v.GetField('name'),v.GetField('town'),bool(v.GetGeometryRef().IsValid())) for v in ds.GetLayer()}
 exact=[];held=[]
 for k,u in q['rows'].items():
  _,tc,vc=k.split(':');id=c+tc+vc[-3:];x=raw.get(id)
  if x and x[0]==u['nameOfficial'] and x[1]==c+tc and x[2]:exact.append([k,id,u['nameOfficial']])
  else:held.append([k,id,u['nameOfficial'],x])
 out[c]={'rawFeatures':len(raw),'exactValidNameCode':len(exact),'exact':exact,'held':held,'sourceSHA256':hashlib.sha256(f.read_bytes()).hexdigest()}
 print(c,len(raw),len(exact),len(held),held[:2])
Path('county-map-initial-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
