"""Audit dated map paths in existing SVG site coordinates (not a cadastral survey)."""
import csv, hashlib, itertools, json, pathlib, re, sys
from collections import defaultdict
from shapely.geometry import Polygon
from shapely import unary_union
from shapely.validation import explain_validity
if len(sys.argv)!=5:
 raise SystemExit('usage: audit-taoyuan-reference.py VILLAGE_JSON MEMBERSHIP_CSV MODERN_JSON OUT_JSON')
src,idx,modern,out=sys.argv[1:]
V=pathlib.Path(src).read_bytes(); C=pathlib.Path(idx).read_bytes(); M=pathlib.Path(modern).read_bytes()
finger=lambda data:hashlib.sha256(data).hexdigest()
assert finger(V)=='5f56c0488de5b4d1a3bf1dd44771fef7a7b1cc22621653628acb3e3a56abca9d'
assert finger(C)=='2dc3cce8a0268f0d33d8e69895256a17124a7de329b6e2d8cdf285af2a8d49e5'
assert finger(M)=='b77815d7d1d12dfd8406e2e42cc7ce539236dae0711b4cc4cc36dcb55a4fb7f1'
v=json.loads(V)
ref_ids={x['id'] for x in v}
with open(idx,encoding='utf8') as f: table=list(csv.DictReader(f))
assert len(v)==len(ref_ids)==len(table)==504 and {x['geometry_reference_id'] for x in table}==ref_ids
district={x['geometry_reference_id']:int(x['district']) for x in table}
def shape(path):
 rings=re.findall(r'M([^MZ]+)Z',path)
 assert rings and len(rings)==path.count('M')==path.count('Z')
 assert re.fullmatch(r'[MLZ0-9.,-]+',path)
 ps=[Polygon([tuple(map(float,p.split(','))) for p in ring.split('L')]) for ring in rings]
 if any(not p.is_valid or p.area<=0 for p in ps): raise ValueError(';'.join(explain_validity(p) for p in ps))
 a=ps[0]
 for p in ps[1:]: a=a.symmetric_difference(p)
 if not a.is_valid or a.area<=0:raise ValueError(explain_validity(a))
 return a
groups=defaultdict(list); bad=[]
for x in v:
 try:groups[district[x['id']]].append(shape(x['d']))
 except ValueError as e:bad.append({'id':x['id'],'name':x['nameOfficial'],'district':district[x['id']],'issue':str(e)})
unions={n:unary_union(gs) for n,gs in sorted(groups.items())}
outdict={'type':'SVG reference-only audit','voteDate':'2020-01-11','referenceDate':'2019-11-21','units':'projected SVG units; areas not metric','inputs':{src:finger(V),idx:finger(C),modern:finger(M)},'invalidReferenceShapes':bad,'referenceDistricts':[], 'referencePairOverlaps':[], 'comparisonLimit':'Difference from the published version may reflect shape precision, vintage or actual boundaries. This is not evidence of election-day legal geometry.'}
m={int(x['number']):x for x in json.loads(M)['legislative'] if x['county']=='桃园市'}
assert set(m)==set(unions)==set(range(1,7))
for n,u in unions.items():
 assert u.is_valid and u.area>0
 row=dict(district=n,parsed=len(groups[n]),area=round(u.area,9),parts=len(u.geoms) if u.geom_type=='MultiPolygon' else 1,withinDistrictSourceOverlap=round(max(0.0,sum(p.area for p in groups[n])-u.area),9))
 try:
  cur=shape(m[n]['d']);row.update(modernSymmetricDifference=round(u.symmetric_difference(cur).area,9),modernRelativeDifference=round(u.symmetric_difference(cur).area/u.union(cur).area,6))
 except ValueError as e: row['modernComparisonSkipped']=str(e)
 outdict['referenceDistricts'].append(row)
for (a,p),(b,q) in itertools.combinations(unions.items(),2):
 area=p.intersection(q).area
 if area>1e-10:outdict['referencePairOverlaps'].append({'districts':[a,b],'area':round(area,9)})
pathlib.Path(out).write_text(json.dumps(outdict,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(outdict,ensure_ascii=False))
