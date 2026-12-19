"""Inspect the two original versions and make a research-only difference layer."""
import hashlib,json,runpy,subprocess,sys
from pathlib import Path
from osgeo import osr
here=Path(__file__).resolve().parent
args=sys.argv.copy()
root=Path(args[1]) if len(args)>1 else here
sys.argv=[str(here/'verify.py'),str(root)]
using=runpy.run_path(str(here/'verify.py'))
sys.argv=args
old=using['old']; new=using['new']; names=using['names']
srs=osr.SpatialReference();srs.ImportFromEPSG(3826);srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
web=osr.SpatialReference();web.ImportFromEPSG(4326);web.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
tx=osr.CoordinateTransformation(srs,web)
def feature(g,props):
    assert g.IsValid() and not g.IsEmpty() and g.GetGeometryName() in ('POLYGON','MULTIPOLYGON')
    gg=g.Clone()
    assert gg.Transform(tx)==0
    extent=gg.GetEnvelope()
    assert 121<extent[0]<extent[1]<122 and 24.6<extent[2]<extent[3]<25.4
    return dict(type='Feature',geometry=json.loads(gg.ExportToJson()),properties={
      **props,'areaSqM':round(g.GetArea(),3),'legalEffectiveDate':None,'electionDateBoundaryVerified':False})
four=[]
for code,(town,village) in sorted(names.items()):
    for data,version in [(old,'ntpc-municipal-file-2026-08-24'),(new,'nlsc-version-2026-11-26')]:
        row=data[code]; assert row[:2]==(town,village)
        four.append(feature(row[2],dict(kind='source_version_reprojection',sourceVersion=version,villageCode=code,town=town,village=village,sourceFID=row[4],sourceWkbSha256=row[3])))
for lose,gain,lo,hi in [('65000010055','65000010107',39369,39370),('65000100019','65000100016',52763,52764)]:
    g=old[lose][2].Intersection(new[gain][2]); reverse=old[gain][2].Intersection(new[lose][2])
    assert lo < g.GetArea() < hi and reverse.GetArea()<1
    four.append(feature(g,dict(kind='interversion_label_difference_not_legal_transfer',town=names[lose][0],municipalLabel=names[lose][1],nlscLabel=names[gain][1],municipalVillageCode=lose,nlscVillageCode=gain,reverseAreaSqM=round(reverse.GetArea(),3))))
assert len(four)==10
out=json.dumps(dict(type='FeatureCollection',features=four),ensure_ascii=False,separators=(',',':'))+'\n'
destination=here/'reference-overlays.geojson'
if '--generate' in args:destination.write_text(out)
else:assert destination.read_text()==out
p=root/'july-gazette.pdf'
meta=json.loads((here/'gazette-source.json').read_text())
data=p.read_bytes() if p.exists() else subprocess.check_output(['curl','-fsSL','--max-time','90',meta['url']])
assert hashlib.sha256(data).hexdigest()==meta['sha256']
raw=subprocess.check_output(['pdftotext','-f','15','-l','15','-layout','-','-'],input=data).decode()
s=''.join(raw.split())
assert '1142385216' in s and '懷翠里與福翠里' in s and '沙崙里與油車里' in s
for unwanted in ['長壽里','富貴里','坪頂里','民生里']: assert unwanted not in s
print('10 reference features reproduced; July 1 gazette does not cover the four target villages.')
