exec(open('union-proof.py').read())
prior=json.load(open('../../../assets/village-history/2011-01-01/09007-2001-legislative-reference.json'))
assert len(prior)==16 and {x['id'] for x in prior}==set(raw)-set(ids)
out=[];geoms={shape['id']:g};diffs={}
for f in prior:
 k=f['id'];gg,dd=render(raw[k],8);prev,_=render(raw[k],6);assert gg and gg.IsValid() and gg.GetArea()>0
 diffs[k]=abs(gg.GetArea()-prev.GetArea())/gg.GetArea();assert diffs[k]<1e-5
 x0,x1,y0,y1=gg.GetEnvelope();f.update(d=dd,box=[x0,y0,x1,y1],center=pt(gg.Centroid()),labelAnchor=pt(gg.PointOnSurface()));out.append(f);geoms[k]=gg
pairs=[]
for i,k in enumerate(sorted(geoms)):
 for j in sorted(geoms)[i+1:]:
  z=geoms[k].Intersection(geoms[j]).GetArea()
  if z>1e-8:pairs.append([k,j,z])
assert not pairs
Path('reference16-precision8.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
import glob
eligible={}
for file in glob.glob('../../../assets/village-elections/*/09007.json'):
 s=json.load(open(file));sc=s.get('historicalReferenceScope') or {}
 if sc.get('date')!='2011-01-01':continue
 for u in s['units']:
  if u.get('unitType')=='combined' and set(u.get('historicalHouseholdMemberCodes',[]))==set(ids) and u['id'] not in (sc.get('combinedCodes') or {}):
   assert set(u['nameOfficial'].split('、'))==set(shape['memberNames'])
   eligible[file.split('/')[-2]]=dict(unit=u['id'],scope=s.get('coverageScope'),version=sc['version'],fileSHA256=sha(file),name=u['nameOfficial'],electionDate=s['electionDate'],votes=len(u['votes']),statistics=len(u['statistics']))
assert len(eligible)==23
proof.update(precision8SiblingReferences=16,precision8SiblingRenderSHA256=sha('reference16-precision8.json'),precision8WholeGroupAndSiblingPairChecks=136,materialOverlapPairs=pairs,maxSiblingAreaChange=max(diffs.values()),eligible=eligible)
Path('union-verification.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print('23 candidates',sum(v['votes'] for v in eligible.values()),sum(v['statistics'] for v in eligible.values()),'max area change',max(diffs.values()),'pairs',len(pairs))
