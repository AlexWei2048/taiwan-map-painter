#!/usr/bin/env python3
import json,hashlib,math,sys
from pathlib import Path
from osgeo import ogr,gdal
gdal.UseExceptions()
ROOT=Path(__file__).resolve().parents[3];HERE=Path(__file__).resolve().parent
q=json.loads((HERE/'proof.json').read_bytes());s=q['source'];old=json.loads((ROOT/s['archive']).read_bytes());safe=(ROOT/q['geometry']['path']).read_bytes()
h=lambda b:hashlib.sha256(b).hexdigest()
assert h((ROOT/s['archive']).read_bytes())==s['archiveSHA256']
assert h(safe)==q['geometry']['sha256']
affected={x['villageOfficialCode']for x in q['affectedRows']}
assert len(old)==106 and len(json.loads(safe))==103 and json.loads(safe)==[x for x in old if x['id'] not in affected]
returns=(ROOT/s['returns']).read_bytes();assert hashlib.sha1(b'blob '+str(len(returns)).encode()+b'\0'+returns).hexdigest()==s['returnsBlob']
d=json.loads(returns);assert len(d['units'])==108 and [u for u in d['units']if u['villageOfficialCode']in affected]==q['affectedRows']
assert h((ROOT/s['workbookProof']).read_bytes())==s['workbookProofSHA256']
if len(sys.argv)>1:
 b=Path(sys.argv[1]).read_bytes();assert h(b)==s['rawTopoSHA256']
 a=json.loads(b);sx,sy=a['transform']['scale'];tx,ty=a['transform']['translate']
 def arc(i):
  x=y=0;v=[]
  for dx,dy in a['arcs'][i if i>=0 else ~i]:x+=dx;y+=dy;v.append((x*sx+tx,y*sy+ty))
  return v if i>=0 else v[::-1]
 def ring(indices):
  p=[]
  for i in indices:
   r=arc(i);assert not p or p[-1]==r[0];p+=(r[1:]if p else r)
  assert p[0]==p[-1];return p
 def project(lon,lat):
  l,p,d=map(math.radians,(lon-120.97,lat,-23.6));x,y,z=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
  return [round(275+10000*math.atan2(y,x*math.cos(d)-z*math.sin(d)),5),round(300-10000*math.atanh(z*math.cos(d)+x*math.sin(d)),5)]
 def geom(r):return ogr.CreateGeometryFromWkt('POLYGON('+','.join('('+','.join(' '.join(map(str,pt))for pt in x)+')'for x in r)+')')
 raw={x['properties']['VILLAGEID'][:7]+'0'+x['properties']['VILLAGEID'][7:]:x for x in a['objects']['layer1']['geometries']if x['properties']['COUNTYNAME']=='嘉義市'}
 vectors={}
 for row in q['rawDonorRecipientEvidence']['rows']:
  k=row['code'];r=raw[k];assert r['properties']['VILLAGENAM']==row['name'] and r['arcs']==row['arcs']
  g=geom([[project(*p)for p in ring(x)]for x in r['arcs']]);assert g.IsValid() and abs(g.GetArea()-row['area'])<1e-9 and list(g.GetEnvelope())==row['box']
  vectors[k]=g
 for k,j,v in q['rawDonorRecipientEvidence']['pairwiseArea']:assert abs(vectors[k].Intersection(vectors[j]).GetArea()-v)<1e-9
print('Verified 108 original returns, unchanged 106 geometry archive, 103 safe display paths')
