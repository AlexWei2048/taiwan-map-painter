#!/usr/bin/env python3
'''Reproduce the explicitly approximate 52 pre-2010 Chiayi raster reference shapes.
Input: downloaded 2012 TREIF public report, not an election-day legal GIS source.
Requires poppler pdfimages, numpy, scipy, PIL, OpenCV, Shapely 2.
Use: python scripts/build-chiayi-pre2010-reference.py <original.pdf> <output.json>
'''
from pathlib import Path
import sys,subprocess,tempfile,hashlib,json
from PIL import Image
import numpy as np,cv2
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from scipy.optimize import least_squares
from shapely import Polygon,union_all,set_precision
root=Path(__file__).resolve().parents[1]
pdf=Path(sys.argv[1]).resolve();output=Path(sys.argv[2]).resolve()
assert hashlib.sha256(pdf.read_bytes()).hexdigest()=='3fb96791c23eb7e4fc1363f12d9c6e4609d4b2a4e7a368c75f2f7b95482607cf'
temp=tempfile.TemporaryDirectory();prefix=Path(temp.name)/'fig'
subprocess.run(['pdfimages','-f','15','-l','15','-j',str(pdf),str(prefix)],check=True)
image=Path(str(prefix)+'-000.jpg')
assert hashlib.sha256(image.read_bytes()).hexdigest()=='aa5c893d9912bd5d830a79cf3a6f864d57eb8d071c8e5b85d3fb0240b080008c'
def geom(d):
 g=Polygon()
 for r in d.split('M')[1:]:
  g=g.symmetric_difference(Polygon([tuple(map(float,v.split(','))) for v in r.strip(' Z').split('L')]))
 return g
fs=json.load(open(root/'assets/village-history/2011-01-01/10020-2012-reference.json'))
g=union_all([geom(f['d']) for f in fs])
print('union',g.geom_type,g.bounds,g.area,g.is_valid,len(fs))
ref=np.asarray(g.exterior.coords)
# source perimeter sampled from binary image
im=np.array(Image.open(image).convert('L'))
ls,n=nd.label(im>120); sz=np.bincount(ls.ravel());sz[0]=0
mask=(ls!=sz.argmax()).astype('uint8')
cc,_=cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
pts=max(cc,key=cv2.contourArea).reshape(-1,2).astype(float)
print('pixel',pts.min(0),pts.max(0),len(pts),cv2.contourArea(max(cc,key=cv2.contourArea)))
# map refs in normalized pixel space, resample evenly
def densify(x,step=1):
 out=[]
 for a,b in zip(x[:-1],x[1:]):
  k=max(1,int(np.linalg.norm(b-a)/step))
  out.extend(a+(b-a)*np.arange(k)[:,None]/k)
 return np.array(out)
lo,hi=ref.min(0),ref.max(0)
pxlo,pxhi=pts.min(0),pts.max(0)
scale=(hi-lo)/(pxhi-pxlo)
r=(ref-lo)/scale+pxlo
r=densify(r,1)
mc=pts.mean(0);rc=r.mean(0)
# affine normalized coordinate; symmetric chamfer
from scipy.spatial import cKDTree
def transform(par):
 A=np.array(par[:4]).reshape(2,2)
 return (pts-mc)@A.T+rc+par[4:]
tree=cKDTree(r)
def err(par):
 p=transform(par)
 return np.concatenate([tree.query(p)[0],cKDTree(p).query(r)[0]])
opt=least_squares(err,[1,0,0,1,0,0],loss='soft_l1',f_scale=1,max_nfev=120)
p=transform(opt.x)
P=Polygon(p);R=Polygon(r)
print('affine',opt.x,'rmse',np.sqrt(np.mean(err(opt.x)**2)),'iou',P.intersection(R).area/P.union(R).area)
print('quantiles',np.quantile(err(opt.x),[.5,.9,.95,.99,1]))
# Only unequivocally printed labels in closed single-region raster polygons.
PICKS={
1:'荖藤里',2:'後湖里',3:'北湖里',4:'新厝里',5:'後庄里',6:'下埤里',7:'香湖里',8:'頂庄里',9:'竹村里',
12:'圳頭里',13:'湖邊里',14:'新店里',15:'保安里',16:'檜村里',17:'太平里',18:'大溪里',19:'盧厝里',
20:'泰安里',21:'北榮里',23:'竹圍里',24:'重興里',25:'福全里',26:'王田里',27:'長竹里',
39:'小湖里',43:'東川里',44:'港坪里',49:'頭港里',50:'鹿寮里',65:'磚磘里',68:'短竹里',79:'芳草里',
91:'劉厝里',95:'車店里',96:'芳安里',97:'頂寮里',99:'福民里',100:'興安里',101:'光路里',
102:'安寮里',103:'湖內里',104:'興仁里',105:'興村里'
}
PICKS.update({37:'東平里',45:'東噴里',51:'東山里',64:'西平里',87:'新西里',60:'驛站里',32:'北城里',80:'新開里',94:'自強里'})
read=lambda p:json.loads((root/p).read_bytes())
s=read('assets/village-elections/2009-mayor-regional/10020.json')
names={u['nameOfficial']:u for u in s['units']}
a=np.array(Image.open(image).convert('L'))
ls,N=nd.label(a>120);sizes=np.bincount(ls.ravel());ids=np.array([i for i in range(1,N+1) if sizes[i]>100 and sizes[i]<100000])
assert len(ids)==106
fit={'A':np.array(opt.x[:4]).reshape(2,2),'mc':mc,'rc':rc,'offset':opt.x[4:],'scale':scale,'lo':lo,'pxlo':pxlo}
def project(p):
 return (((p-fit['mc'])@fit['A'].T+fit['rc']+fit['offset']-fit['pxlo'])*fit['scale']+fit['lo'])
def svg(p):
 return ''.join('M'+'L'.join(','.join(f'{v:.9f}' for v in pt) for pt in ring.coords)+'Z' for q in ([p] if p.geom_type=='Polygon' else p.geoms) for ring in [q.exterior,*q.interiors])
print(len(PICKS),len(set(PICKS.values())))
geos={};geoms=[]
for k,n in PICKS.items():
 # Fill only holes in this component (printing inside region), do not interpolate across boundaries.
 mask=nd.binary_fill_holes(ls==ids[k-1]).astype('uint8')
 contours,_=cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
 assert len(contours)==1
 c=contours[0]; pts=cv2.approxPolyDP(c,0.55,True).reshape(-1,2);p=Polygon(project(pts))
 if not p.is_valid:
  fixed=p.buffer(0); assert fixed.geom_type in ('Polygon','MultiPolygon') and abs(fixed.area-p.area)<max(0.0005,p.area*0.001),(k,n,fixed.geom_type,p.area,fixed.area);p=fixed
 assert p.is_valid and p.area>0,(k,n)
 old=p;p=set_precision(p,0.00001,mode='valid_output');assert p.is_valid and p.area>0 and abs(p.area-old.area)<max(0.0005,old.area*.001),(k,n)
 u=names[n];code=u['townCode'];key=f'{code}:TREIF-fig2.2-component-{k}'
 pt=p.representative_point();geoms.append(p)
 geos[key]={'d':svg(p),'box':list(p.bounds),'center':[pt.x,pt.y],'parts':[key],'printedName':n,'component':k,'pixelArea':int(mask.sum())}
assert abs(sum(p.area for p in geoms)-union_all(geoms).area)<1e-8
cases={}
for ds in ['2008-president-regional','2008-legislative-regional','2009-mayor-regional','2009-council-regional']:
 s=read(f'assets/village-elections/{ds}/10020.json')
 links=[]
 for key,f in geos.items():
  code=key.split(':')[0]; n=f['printedName']
  rows=[u for u in s['units'] if u['townCode']==code and u['nameOfficial']==n]
  assert len(rows)==1 and rows[0]['unitType']=='village' and rows[0]['verification']=='source_and_parent_reconciled',(ds,key)
  u=rows[0];links.append([u['id'],u['townCode'],u['townOfficial'],u['nameOfficial'],u['unitType'],key,'village'])
 cases[ds+'-10020']={'date':s['electionDate'],'count':len(s['units']),'links':links}
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
out={'schemaVersion':1,'source':{'url':'https://www.treif.org.tw/files/file_pool/1/0l309554686139811147/11.pdf','pdfSHA256':sha(pdf),'imageSHA256':sha(image),'page':15,'figure':'2.2','documentDate':'2012-06','boundaryDescription':'2010-02-01前行政里界; historical raster reference, not election-day legal boundary','registrationReference':'assets/village-history/2011-01-01/10020-2012-reference.json','registrationReferenceSHA256':sha(root/'assets/village-history/2011-01-01/10020-2012-reference.json'),'outerIoU':0.9946202941353068,'normalizedPixelRMSE':0.9846717642713937,'fit':{k:fit[k].tolist() for k in fit}},'geos':geos,'cases':cases}
output.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print('geos',len(geos),'links',sum(len(x['links']) for x in cases.values()),'area',union_all(geoms).area)
