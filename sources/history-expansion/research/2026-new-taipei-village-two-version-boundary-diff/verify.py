"""Cross-compare 2026 New Taipei official map exports. Do not assign votes or date legal boundaries."""
import hashlib,json,subprocess,sys,tempfile,zipfile,unicodedata
from pathlib import Path
from collections import Counter
from osgeo import ogr,osr
ogr.UseExceptions()
here=Path(__file__).resolve().parent
root=Path(sys.argv[1]) if len(sys.argv)>1 else here
sources=json.loads((here/'sources.json').read_text())
names={'65000010055':('板橋區','長壽里'),'65000010107':('板橋區','富貴里'),'65000100016':('淡水區','坪頂里'),'65000100019':('淡水區','民生里')}
geom=lambda g:hashlib.sha256(g.ExportToWkb()).hexdigest()
norm=lambda s:unicodedata.normalize('NFKC',s)
def get(f):
    p=root/f
    b=p.read_bytes() if p.is_file() else subprocess.check_output(['curl','-fsSL','--max-time','90',sources[f]['url']])
    assert hashlib.sha256(b).hexdigest()==sources[f]['sha256'],f
    return b
for f,keys in [('aug.pdf',('65000100016','65000100019','2026/08/17')),('dec.pdf',('65000010055','65000010107','2026/11/26'))]:
    content=subprocess.check_output(['pdftotext','-layout','-','-'],input=get(f)).decode()
    assert all(k in norm(content) for k in keys)
def read_zip(work,f,old):
    import io
    z=zipfile.ZipFile(io.BytesIO(get(f)))
    members=[m for m in z.namelist() if m.lower().endswith(('.shp','.shx','.dbf','.cpg','.prj')) and (old or m.startswith('VILLAGE_NLSC_1151126.'))]
    assert len(members)==5 and all(Path(m).name==m for m in members)
    for name in members:(work/name).write_bytes(z.read(name))
    ds=ogr.Open(str(work/next(m for m in members if m.lower().endswith('.shp'))))
    assert ds is not None
    layer=ds.GetLayer()
    s=layer.GetSpatialRef().Clone()
    assert s.IsProjected() if old else s.IsGeographic()
    cf=s.ExportToProj4()
    assert ('+lon_0=121' in cf and '+units=m' in cf) if old else ('+proj=longlat' in cf)
    target=osr.SpatialReference()
    target.ImportFromEPSG(3826)
    transform=osr.CoordinateTransformation(s,target)
    features={}
    for feat in layer:
        if not old and feat['COUNTYCODE']!='65000':continue
        code = '65000'+feat['ADMIT_ID']+'0'+feat['ADMIV_ID'] if old else feat['VILLCODE']
        if not (code and len(code)==11 and code.isdigit()):continue
        assert code not in features
        g=feat.GetGeometryRef().Clone(); orig=geom(g)
        assert g.Transform(transform)==0
        features[code]=(feat['ADMIT' if old else 'TOWNNAME'], feat['ADMIV' if old else 'VILLNAME'],g,orig,feat.GetFID())
    return features
with tempfile.TemporaryDirectory() as tmp:
    t=Path(tmp); (t/'city').mkdir();(t/'nlsc').mkdir()
    old=read_zip(t/'city','ntpc.zip',True); new=read_zip(t/'nlsc','nlsc.zip',False)
both=sorted(set(old)&set(new))
assert len(old)==1039 and len(both)==1039
codes=Counter()
mismatched=[]
nonvalid=[]
by_town={}
selected=[]
small_count=0
for code in both:
    t,v,a,h1,f1=old[code]
    t2,v2,b,h2,f2=new[code]
    assert t==t2
    if v!=v2:mismatched.append({'code':code,'town':t,'municipalName':v,'nationalName':v2})
    d=by_town.setdefault(t,dict(comparable=0,invalid=0,both=0,above1Pct=0));d['both']+=1
    if not (a.IsValid() and b.IsValid()):
        nonvalid.append(code); d['invalid']+=1; continue
    d['comparable']+=1
    aArea=a.GetArea();bArea=b.GetArea()
    du=a.Union(b).GetArea()
    assert aArea>0 and bArea>0 and du>0
    diff=a.SymDifference(b).GetArea()
    if diff/du>0.01:d['above1Pct']+=1
    if diff/du<0.001:small_count+=1
    if code in names:
        assert (t,v)==names[code] and (t2,v2)==names[code]
        selected.append(dict(villageCode=code,town=t,village=v,cityFID=f1,nlscFID=f2,cityWkbSha256=h1,nlscWkbSha256=h2,
             municipalAreaSqM=round(aArea,3),nlscAreaSqM=round(bArea,3),symmetricDifferenceSqM=round(diff,3),fractionOfUnion=round(diff/du,8),
             changeList='dec.pdf' if t=='板橋區' else 'aug.pdf',legalEffectiveDate=None,electionDateGeometryConfirmed=False))
assert len(selected)==4
pair_records=[]
for c1,c2 in [('65000010055','65000010107'),('65000100016','65000100019')]:
    x,y,u,v=old[c1][2],old[c2][2],new[c1][2],new[c2][2]
    union_old=x.Union(y); union_new=u.Union(v)
    pair_records.append(dict(codes=[c1,c2],pairUnionDifferenceSqM=round(union_old.SymDifference(union_new).GetArea(),3),
      municipalityPairOverlapSqM=round(x.Intersection(y).GetArea(),3),nlscPairOverlapSqM=round(u.Intersection(v).GetArea(),3),
      municipalityPairSharedBoundaryM=round(x.Boundary().Intersection(y.Boundary()).Length(),3),nlscPairSharedBoundaryM=round(u.Boundary().Intersection(v.Boundary()).Length(),3)))
for r in selected:r['acceptedVoteRows']=[]
for ballot in ['mayor','council']:
    raw=json.loads(get(ballot+'.json'))
    assert len(raw['units'])==1039
    for rec in selected:
        found=[u for u in raw['units'] if u['townOfficial']==rec['town'] and u['nameOfficial']==rec['village']]
        assert len(found)==1 and found[0]['unitType']=='village'
        u=found[0]
        s=u['statistics']
        assert sum(k[1] for k in u['votes'])==s['valid_votes'] and s['valid_votes']+s['invalid_votes']==s['ballots_cast']
        rec['acceptedVoteRows'].append({'ballot':ballot,'unitId':u['id'],'validVotes':s['valid_votes']})
audit={'scope':'research_reference_only','pairedCodes':len(both),'cityCount':len(old),'nlscCountyNumberedCount':len(new),'legalDateBoundaryVerified':0,
       'validPairCount':len(both)-len(nonvalid),'pairsBelowPointOnePercent':small_count,'invalidCodesNotCompared':nonvalid,'nameDifferences':mismatched,
       'townSummary':by_town,'fourNoticeFeatures':selected,'pairChecks':pair_records}
text=json.dumps(audit,ensure_ascii=False,indent=2)+'\n'
if '--generate' in sys.argv:(here/'comparison.json').write_text(text)
else:assert (here/'comparison.json').read_text()==text
print(json.dumps({k:audit[k] for k in ['pairedCodes','nlscCountyNumberedCount','validPairCount','pairsBelowPointOnePercent','pairChecks','fourNoticeFeatures']},ensure_ascii=False))
