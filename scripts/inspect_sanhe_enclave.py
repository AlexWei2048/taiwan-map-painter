"""Inspect official main and separately supplied Sanhe enclave shapefiles.
Read-only acquisition; do not alter any election or production map.
"""
import hashlib, io, json, re, zipfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import requests, shapefile
from shapely.geometry import shape, mapping
from shapely import make_valid
from shapely.ops import transform
from build_current_villages import project, feature

OUT=Path("artifacts/sanhe-enclave-source");OUT.mkdir(parents=True,exist_ok=True)
ROOT="https://opdadm.moi.gov.tw/api/v1/no-auth/resource/api/dataset/16ACD8E3-6A33-4245-95B7-16819EE74DD0/resource/"
SOURCES=[
("2021-09-28",ROOT+"D6FFAEA7-A237-45CB-AC2B-355368C71628/download"),
("2022-11-18",ROOT+"923454AB-F2CA-4AA2-BC59-1920215F1ADC/download"),
("2026-11-26","https://maps.nlsc.gov.tw/download/%E6%9D%91%28%E9%87%8C%29%E7%95%8C%28TWD97%E7%B6%93%E7%B7%AF%E5%BA%A6%29.zip"),
("2026-06-24","https://www.tgos.tw/tgos/VirtualDir/Product/a04697c8-64db-450a-a105-3eb471c45abd/%E6%9D%91%28%E9%87%8C%29%E7%95%8C%28TWD97%E7%B6%93%E7%B7%AF%E5%BA%A6%291150624.zip")
]
def inspect(data,label,depth=0):
 z=zipfile.ZipFile(io.BytesIO(data))
 names=z.namelist();lookup={n.lower():n for n in names};matches=[];layers=[]
 for n in names:
  if depth==0 and n.lower().endswith(".zip"):
   a,b=inspect(z.read(n),label+"/"+n,1);layers.extend(a);matches.extend(b)
  if not n.lower().endswith(".shp"): continue
  stem=n[:-4].lower()
  if not all(stem+ext in lookup for ext in [".shx",".dbf"]):
   layers.append({"member":n,"issue":"missing companions"});continue
  def read(ext):return z.read(lookup[stem+ext])
  enc=read(".cpg").decode("ascii").strip() if stem+".cpg" in lookup else "utf-8"
  enc={"65001":"utf-8","950":"cp950","BIG5":"cp950"}.get(enc.upper(),enc)
  for encoding in [enc,"cp950"]:
   try:
    reader=shapefile.Reader(shp=io.BytesIO(read(".shp")),shx=io.BytesIO(read(".shx")),dbf=io.BytesIO(read(".dbf")),encoding=encoding)
    records=reader.shapeRecords();break
   except UnicodeDecodeError: continue
  else:
   layers.append({"member":n,"issue":"decode error"});continue
  layers.append({"member":n,"records":len(records),"fields":[f[0] for f in reader.fields[1:]],"bbox":list(reader.bbox),"prj":read(".prj").decode("ascii",errors="replace")[:300] if stem+".prj" in lookup else None})
  for i,record in enumerate(records):
   attrs={k.upper():str(v or "").strip() for k,v in record.record.as_dict().items()}
   if attrs.get("VILLCODE")!="10013280006" and not (("三和村" in str(attrs)) and ("瑪家" in str(attrs) or "10013280" in str(attrs))): continue
   g=shape(record.shape.__geo_interface__)
   item={"member":n,"row":i+1,"attributes":attrs,"bounds":list(g.bounds),"type":g.geom_type,"valid":g.is_valid}
   if not g.is_empty and 119<g.bounds[0]<122 and 21<g.bounds[1]<24 and g.geom_type in ("Polygon","MultiPolygon"):
    g=make_valid(g);item["geometry"]=mapping(g)
    projected=transform(lambda x,y:project(x,y,"屏东县","10013280"),g)
    item["displayFeature"]=feature(projected,"10013280006",{"id":"10013280","name":"玛家乡","county":"屏东县"},"三和村")
   matches.append(item)
 return layers,matches
def work(item):
 label,url=item;out={"catalogueDate":label,"url":url}
 try:
  resp=requests.get(url,timeout=(20,75));resp.raise_for_status();data=resp.content
  out.update(bytes=len(data),sha256=hashlib.sha256(data).hexdigest())
  (OUT/(label+".zip")).write_bytes(data)
  layers,matches=inspect(data,label)
  out.update(layers=layers,matches=matches)
 except Exception as e:out["error"]=str(e)
 (OUT/(label+".json")).write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n")
 summary={**out,"matches":[{k:v for k,v in x.items() if k not in ("geometry","displayFeature")} for x in out.get("matches",[])]}
 print(json.dumps(summary,ensure_ascii=False),flush=True)
 return summary
with ThreadPoolExecutor(max_workers=3) as e: results=list(e.map(work,SOURCES))
(OUT/"summary.json").write_text(json.dumps(results,ensure_ascii=False,indent=2)+"\n")
