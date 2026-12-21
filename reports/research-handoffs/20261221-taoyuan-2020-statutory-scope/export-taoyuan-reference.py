"""Emit fixed, topology-checked display shapes; no authority beyond the dated reference."""
import json, pathlib, runpy, sys
from shapely.geometry.polygon import orient
if len(sys.argv)!=6:
 raise SystemExit('usage: export-taoyuan-reference.py VILLAGE_JSON MEMBERSHIP_CSV MODERN_JSON AUDIT_JSON DISPLAY_JSON')
dst=sys.argv.pop()
a=runpy.run_path(str(pathlib.Path(__file__).with_name('audit-taoyuan-reference.py')))
audit=a['outdict']; assert not audit['invalidReferenceShapes'] and not audit['referencePairOverlaps']
def num(v): return format(v,'.15g')
def coords(pts): return 'L'.join(f'{num(x)},{num(y)}' for x,y in pts)
def path(shape):
 p=orient(shape,sign=1.0)
 return ''.join('M'+coords(r.coords)+'Z' for r in [p.exterior,*p.interiors])
bases=a['m']
rows=[]; shapes=[]
for n,p in a['unions'].items():
 assert p.geom_type=='Polygon'
 d=path(p); reconstructed=a['shape'](d)
 assert reconstructed.is_valid and p.symmetric_difference(reconstructed).area<1e-8
 assert all(old.intersection(reconstructed).area<1e-8 for old in shapes)
 shapes.append(reconstructed)
 anchor=reconstructed.representative_point(); assert reconstructed.contains(anchor)
 center=[round(anchor.x,8),round(anchor.y,8)]
 rows.append(dict(number=n,id=bases[n]['id'],county='桃园市',d=d,box=list(reconstructed.bounds),center=center,labelAnchor=center,sourceCount=len(a['groups'][n])))
out={'schemaVersion':1,'electionDate':'2020-01-11','referenceDate':'2019-11-21','kind':'historical-reference','verifiedElectionDayLegalGeometry':False,'scopeEvidence':'CEC 1083150480','sourceAudit':'topology.json','districts':rows}
assert list(r['sourceCount'] for r in rows)==[84,106,73,66,77,98]
pathlib.Path(dst).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
