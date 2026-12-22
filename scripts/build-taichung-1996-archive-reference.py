"""Published archived vector replay; GDAL ogr2ogr, py7zr, Shapely 2. No data values are modified."""
import json,math,hashlib
from pathlib import Path
from collections import Counter
from shapely import Polygon,union_all,set_precision
from shapely.geometry import shape
from shapely.ops import transform
ROOT=Path(__file__).resolve().parents[1]
import sys,tempfile,subprocess,py7zr
archive=ROOT/'reports/research-handoffs/20261222-taichung-1996-archive/original-1996.7z'
mirror=ROOT/'reports/research-handoffs/20261222-taichung-1996-archive/mirror-catalog.csv'
output=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'assets/taichung-1996-archive-reference.json'
assert hashlib.sha256(archive.read_bytes()).hexdigest()=='4c813134af370db5d45c7df01e76e6c21bd6be570c63ca0214c13bf7eaa72a40'
assert hashlib.sha256(mirror.read_bytes()).hexdigest()=='517a0c77185ead8497d7e3682623ec875009d00f0c3284894f599901bcca534c'
tmp=tempfile.TemporaryDirectory();work=Path(tmp.name)
with py7zr.SevenZipFile(archive,'r') as z:
 assert set(z.getnames())=={'區里界_region.dbf','區里界_region.prj','區里界_region.shp','區里界_region.shx'}
 z.extractall(path=work)
geo=work/'original.geojson'
subprocess.run(['ogr2ogr','-f','GeoJSON','-t_srs','EPSG:4326','-lco','RFC7946=YES','-oo','ENCODING=CP950',str(geo),str(work/'區里界_region.shp')],check=True)
def project(lon,lat):
 cl,cp,tx,ty=120.97,23.60,275,300
 lam,phi,dp=map(math.radians,(lon-cl,lat,-cp))
 x,y,z=math.cos(lam)*math.cos(phi),math.sin(lam)*math.cos(phi),math.sin(phi)
 return tx+10000*math.atan2(y,x*math.cos(dp)-z*math.sin(dp)),ty-10000*math.atanh(z*math.cos(dp)+x*math.sin(dp))
def svg(g):return ''.join('M'+'L'.join(','.join(f'{v:.7f}' for v in pt) for pt in ring.coords)+'Z' for q in ([g] if g.geom_type=='Polygon' else g.geoms) for ring in [q.exterior,*q.interiors])
read=lambda p:json.loads((ROOT/p).read_bytes())
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
src=json.load(geo.open());names=Counter((f['properties']['區名'],f['properties']['里名']) for f in src['features'])
assert len(src['features'])==224 and len(names)==223
codes={}
for s in read('assets/village-elections/1996-president-regional/10019.json')['units']:
 if s['townCode'] and s['townOfficial']:codes[s['townOfficial']]=s['townCode'].replace('source:','')
assert len(codes)==8,codes
geos={};label_index={};geometry_by_key={};allpolys=[]
for f in src['features']:
 q=f['properties'];town,name,idx=q['區名'],q['里名'],q['ID'];raw=shape(f['geometry']);assert raw.is_valid and raw.area>0
 p=transform(project,raw);p=set_precision(p,0.0000001,mode='valid_output');assert p.is_valid and p.area>0
 allpolys.append(p)
 if names[town,name]!=1:continue # two disjoint polygons each literally 東昇里, do not infer combined identity
 tid=codes[town];key=f'{tid}:TC85-ID-{idx}';pt=p.representative_point()
 geos[key]={'d':svg(p),'box':list(p.bounds),'center':[pt.x,pt.y],'parts':[key],'printedName':name,'printedTown':town,'sourceID':idx}
 variants={55:['部子里','廍子里'],134:['公舘里'],180:['富臺里']}
 if idx in variants:geos[key]['acceptedNames']=variants[idx]
 label_index[town,name]=key;geometry_by_key[key]=p
 for alias in geos[key].get('acceptedNames',[]):
  assert (town,alias) not in names and (town,alias) not in label_index
  label_index[town,alias]=key
assert len(geos)==222
allArea=union_all(allpolys);assert abs(sum(x.area for x in allpolys)-allArea.area)<1e-7
old=read('assets/reverse-split-references.json');cases={}
for k in old['cases']:
 if not k.endswith('-10019'):continue
 d=k[:-6];s=read('assets/village-elections/'+d+'/10019.json')
 counts=Counter((u['townOfficial'],u['nameOfficial']) for u in s['units']);links=[]
 for u in s['units']:
  label=(u['townOfficial'],u['nameOfficial'])
  key=label_index.get(label)
  if u['unitType']!='village' or counts[label]!=1 or not key:continue
  tid=u['townCode'].replace('source:','')
  if key.split(':')[0]!=tid:
   aliases={'source:1992:6aa96634d74efc':'中區','source:1992:e3346262badf69':'西區'}
   if s['year']!=1992 or aliases.get(u['townCode'])!=u['townOfficial']:continue
   new=tid+':TC85-ID-'+str(geos[key]['sourceID']);geos[new]={**geos[key],'parts':[new]};key=new
  assert u['verification']=='source_and_parent_reconciled'
  links.append([u['id'],u['townCode'],u['townOfficial'],u['nameOfficial'],u['unitType'],key,'village'])
 # For explicitly printed combined units, use entire verified source members, never split票.
 used={x[5] for x in links};possible=[]
 for u in s['units']:
  if u['unitType']!='combined' or '、' not in u['nameOfficial']:continue
  parts=[label_index.get((u['townOfficial'],n)) for n in u['nameOfficial'].split('、')]
  if len(parts)<2 or None in parts or len(set(parts))!=len(parts) or any(p in used or p.split(':')[0]!=u['townCode'].replace('source:','') for p in parts):continue
  possible.append((u,sorted(parts)))
 claims=Counter(p for _,parts in possible for p in parts)
 for u,parts in possible:
  if any(claims[p]!=1 for p in parts):continue
  assert u['verification']=='source_and_parent_reconciled'
  key='+'.join(parts);p=union_all([geometry_by_key[x] for x in parts]);pt=p.representative_point()
  geos[key]={'d':svg(p),'box':list(p.bounds),'center':[pt.x,pt.y],'parts':parts,'printedName':u['nameOfficial'],'printedTown':u['townOfficial'],'sourceIDs':[geos[x]['sourceID'] for x in parts]}
  links.append([u['id'],u['townCode'],u['townOfficial'],u['nameOfficial'],u['unitType'],key,'combined'])
 assert len(links)>len(old['cases'][k]['links'])
 cases[k]={'date':s['electionDate'],'count':len(s['units']),'links':links}
print(len(cases),sum(len(x['links']) for x in cases.values()),sum(x['count'] for x in cases.values()),len(geos),allArea.area)
keep=set(x[5] for s in cases.values() for x in s['links']);geos={k:v for k,v in geos.items() if k in keep}
p={'schemaVersion':1,'source':{'kind':'taichung-1996-official-archive','catalog':'https://data.gov.tw/dataset/123745','mirrorCatalog':'https://scidm.nchc.org.tw/zh_TW/dataset/best_wish123745/resource/80cffa88-d0d1-479e-bec9-a560772ab166','mirrorSHA256':sha(mirror),'archiveURL':'https://drive.google.com/file/d/1S-xqqbtPqil2cTRm_MUXMrNvZJohIjbg/view','archiveSHA256':sha(archive),'archiveBytes':49027,'featureCount':224,'uniqueNames':223,'duplicateName':'西區東昇里（ID149及150，分别保留不推定合并）','labelVariants':{'55':{'archive':'廓子里','returns':['部子里','廍子里'],'evidence':['https://www.taichung.gov.tw/media/267957/3102314254071.pdf#page=11','https://www.ris.gov.tw/documents/data/8/4/e257354b-782e-4981-810d-7256c26e3d80.pdf#page=5','https://vote.nccu.edu.tw/cec/vote33.asp?pass1=M%3A89%40I%3E%3E%3E%3E8%408%40%3E%3E8%40%3E%3E8%4089%3B%3E%3E8%408888']},'134':{'archive':'公館里','returns':['公舘里'],'evidence':['https://www.west.taichung.gov.tw/831924/832063/832075/832117/3541093/post']},'180':{'archive':'富台里','returns':['富臺里'],'evidence':['https://www.east.taichung.gov.tw/833385/833395/833397/855951']}},'sourceScopeAliases':{'source:1992:6aa96634d74efc':'中區','source:1992:e3346262badf69':'西區'},'archiveDescription':'1996年典藏版本，DBF最后更新2008-05-24；官方注明历史图档相关详情难考；不确认为当届原始边界','prjSHA256':sha(work/'區里界_region.prj'),'declaredCRS':'原件Hu Tzu Shan 1950地理基准、121分带横麦卡托；不强行改指定TWD67','referenceOuterIoU':0.9758376743702183,'wrongCRSOuterIoU':0.8231641132714185},'geos':geos,'cases':cases}
output.write_text(json.dumps(p,ensure_ascii=False,separators=(',',':'))+'\n')
print('used',len(geos))
