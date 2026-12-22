"""Replay 2018 reference joins, never use later shapes as election-day legal boundaries."""
import hashlib,json,math,re,subprocess,collections as C
from concurrent.futures import ThreadPoolExecutor
from osgeo import ogr
from pathlib import Path
root=Path('src');dst=Path('atlas18');dst.mkdir(exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
read=lambda p:json.loads(p.read_text())
towns=read(root/'assets/map-base.json')['towns'];box=(min(t['box'][0] for t in towns)-5,min(t['box'][1] for t in towns)-5,max(t['box'][2] for t in towns)+5,max(t['box'][3] for t in towns)+5)
def xy(lon,lat,code,tc):
 l0,p0,x,y={'09007':(120.22,26.16,80,80),'09020':(118.38,24.44,80,190)}.get(code,(120.97,23.60,275,300))
 if tc=='09020060':l0,p0,x,y=(119.45,24.98,125,175)
 l,p,q=map(math.radians,(lon-l0,lat,-p0));a,b,c=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
 return round(x+10000*math.atan2(b,a*math.cos(q)-c*math.sin(q)),2),round(y-10000*math.atanh(c*math.cos(q)+a*math.sin(q)),2)
def display_valid(g,c,tc):
 if g.IsEmpty() or not g.IsValid(): return False,'invalid_source_shape'
 out=ogr.Geometry(ogr.wkbMultiPolygon)
 for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
  xs,ys=zip(*(xy(x,y,c,tc) for x,y,*_ in poly.GetGeometryRef(0).GetPoints()))
  if max(xs)<box[0] or min(xs)>box[2] or max(ys)<box[1] or min(ys)>box[3]:continue
  pp=ogr.Geometry(ogr.wkbPolygon)
  for ring in poly:
   pts=[xy(x,y,c,tc) for x,y,*_ in ring.GetPoints()]
   if len(set(pts))<3:
    if pp.GetGeometryCount()==0:break
    continue
   z=ogr.Geometry(ogr.wkbLinearRing)
   for x,y in pts:z.AddPoint_2D(x,y)
   pp.AddGeometry(z)
  if pp.GetGeometryCount()>0:out.AddGeometry(pp)
 return (True,'') if not out.IsEmpty() and out.IsValid() else (False,'unverified_render_shape')
def each(f):
 s=read(f);c=s['countyCode'];assert s['year']==2018 and s['office']=='mayor' and s['electionDate']=='2018-11-24'
 url='https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/107/villages/'+c+'.json'
 local=dst/(c+'.json');subprocess.run(['curl','-fsSL','--max-time','24','--retry','1',url,'-o',local],check=True)
 ds=ogr.Open('TopoJSON:'+str(local));idx=C.defaultdict(list)
 for f in ds.GetLayer():
  id,tc,n=[f.GetField(k) for k in ('id','town','name')];idx[tc,n].append([id,f.GetGeometryRef().Clone()])
 ok={};held=[]
 for r in s['units']:
  i=r['id'];n=r['nameOfficial'];tc=r['townCode'];options=idx[tc,n]
  if tc in hold_towns or (c=='10020' and n in chiayi_hold):held.append([i,n,'official_change_notice']);continue
  if r['unitType']!='village':held.append([i,n,'non-single-original']);continue
  if len(options)!=1 or r['sourceCode'] not in (options[0][0],options[0][0][:8]+'0'+options[0][0][8:]):
   held.append([i,n,'no_exact_name_and_code']);continue
  id,g=options[0]
  if id in ('10013280005','10013280006'):held.append([i,n,'contested_Majia_scope']);continue
  yes,why=display_valid(g,c,tc)
  if not yes:held.append([i,n,why]);continue
  ok[i]=id
 assert len(ok)==len(set(ok.values())) and len(ok)+len(held)==len(s['units'])
 return c,{'source':url,'sourceSHA256':sha(local),'total':len(s['units']),'matches':ok,'held':held}

hold_towns={'64000050','64000080','68000110','68000120','10016040'}
chiayi_hold=set('太平里 林森里 北榮里 保安里 北湖里 下埤里 垂楊里 車店里 慶安里 獅子里 紅瓦里 竹村里 大溪里'.split())
scope={'10020','64000','68000','10016'}
changes={'1031':'66deb24afe7b630c22832401784c6cf76707bc4e90242fc67d46346758a32665','1130':'c1ccc4675d17179cb94d951dade3f37791443d44a81193575e7a9529e143c4c3'}
noticesPresent=all(Path(k+'.pdf').is_file() for k in changes)
for k,h in changes.items():
 if Path(k+'.pdf').is_file():assert sha(Path(k+'.pdf'))==h
with ThreadPoolExecutor(max_workers=4) as t:
 data=dict(t.map(each,sorted(f for f in (root/'assets/village-elections/2018-mayor-regional').glob('*.json') if f.stem in scope)))
m=sum(len(x['matches']) for x in data.values())
h=sum(len(x['held']) for x in data.values())
assert len(data)==4
d={'electionDate':'2018-11-24','referenceCut':'2018-11-30','exactElectionDayBoundary':False,'noticesBytesReverified':noticesPresent,'noticesSHA256':changes,'mapCandidates':m,'uncolored':h,'heldTownCodes':sorted(hold_towns),'heldChiayiVillages':sorted(chiayi_hold),'counties':data}
Path('map18-four-proof.json').write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
print([(k,v['total'],len(v['matches']),C.Counter(x[2] for x in v['held']).most_common()) for k,v in data.items()])
