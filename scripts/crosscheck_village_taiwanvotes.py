#!/usr/bin/env python3
"""Crosscheck source village labels and actual vote cells, not just parent totals."""
import argparse,csv,gzip,hashlib,io,json
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
import requests
from opencc import OpenCC
R=Path(__file__).resolve().parents[1];cc=OpenCC('t2s');norm=lambda s:cc.convert(s.strip().replace('臺','台').replace('\ue006','塭').replace('\uf073','垅'))
parser=argparse.ArgumentParser();parser.add_argument('--office',choices=['president','mayor'],default='president');parser.add_argument('--year',type=int);args=parser.parse_args()
manifest=json.loads((R/'assets/village-elections/manifest.json').read_text());reports=[]
for d in manifest['datasets']:
 if d['office']!=args.office or not d['unitCount'] or args.year and d['year']!=args.year:continue
 year=d['year']
 def check(entry):
  p=R/entry['file'];s=json.loads(p.read_text());name=s['units'][0]['countyOfficial'];url='https://www.taiwanvotes.tw/data/csv/'+quote(f'{"總統" if args.office=="president" else "縣市長"}_{year}_{name}.csv');dest=R/(f'sources/villages/taiwanvotes/{year}/{entry["code"]}.csv.gz' if args.office=='president' else f'sources/villages/taiwanvotes/mayor/{year}/{entry["code"]}.csv.gz')
  try:
   if dest.exists():raw=gzip.decompress(dest.read_bytes())
   else:
    r=requests.get(url,timeout=(20,60));r.raise_for_status();raw=r.content;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(gzip.compress(raw,mtime=0))
   reader=csv.DictReader(io.StringIO(raw.decode('utf-8-sig')));actual={}
   for r in reader:
    k=tuple(norm(r[f]) for f in ['縣市','鄉鎮市區','村里','號次','候選人']);assert k not in actual,('duplicate source key',k);actual[k]=int(r['得票數'].replace(',',''))
   candidates={c['id']:c for c in s['candidates']};expected={}
   for u in s['units']:
    for cid,v in u['votes']:
     c=candidates[cid];k=tuple(norm(str(v)) for v in [u['countyOfficial'],u['townOfficial'],u['name'] if args.office=='mayor' else u['nameOfficial'],c['number'],c['name']]);assert k not in expected,('duplicate source unit key',k);expected[k]=v
   diff=[{'key':list(k),'cec':expected.get(k),'taiwanvotes':actual.get(k)} for k in sorted(expected.keys()|actual.keys()) if expected.get(k)!=actual.get(k)]
   report={'county':name,'countyCode':entry['code'],'url':url,'sha256':hashlib.sha256(raw).hexdigest(),'expectedCells':len(expected),'observedCells':len(actual),'matchingCells':sum(actual.get(k)==v for k,v in expected.items()),'differences':diff,'status':'record'}
   s['verification']['taiwanvotes']={k:v for k,v in report.items() if k!='differences'}
   if diff:s['verification']['taiwanvotes']['differenceCount']=len(diff)
   p.write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n');return report
  except Exception as e:return {'countyCode':entry['code'],'url':url,'status':'unavailable','error':str(e)}
 with ThreadPoolExecutor(max_workers=4) as e:rs=list(e.map(check,d['counties']))
 report={'dataset':d['id'],'sourceIndependence':'未将同出中选会的两种分发视为独立原件核验。政大入口可达，但逐村资料本轮未查。','counties':rs};reports.append(report);print(d['id'],sum(r.get('matchingCells',0) for r in rs),'matching cells; differences',sum(len(r.get('differences',[])) for r in rs),flush=True)
path=R/('reports/village-taiwanvotes-crosscheck.json' if args.office=='president' else 'reports/village-mayor-taiwanvotes-crosscheck.json');path.write_text(json.dumps({'checkedAt':'2026-12-12','reports':reports},ensure_ascii=False,indent=2)+'\n')
