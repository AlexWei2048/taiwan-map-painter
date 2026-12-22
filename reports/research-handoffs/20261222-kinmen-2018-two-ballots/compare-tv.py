import csv,json,re,hashlib
from pathlib import Path
base=json.load(open('/tmp/isl1130/stage-four/assets/village-elections/2018-mayor-regional/09020.json'))
towns={u['townOfficial']:u['town'] for u in base['units']}
urls=json.load(open('taiwanvotes-urls.json'));results={}
for k,url in urls.items():
 s=json.load(open('/tmp/isl1200/out-09020/'+k+'.json'))
 raw={(u['town'],u['nameOfficial'],u['district'],n):v for u in s['rows'] for n,v in u['votes'].items()}
 f=Path('tv-'+k+'.csv');tv={}
 for x in csv.DictReader(f.open(encoding='utf-8-sig')):
  d='00' if k.startswith('township') else re.search(r'第(\d+)選區',x['選區'])[1].zfill(2)
  key=(towns[x['鄉鎮市區']],x['村里'],d,x['號次']);assert key not in tv;tv[key]=int(x['得票數'])
 missing=set(raw)-set(tv);extra=set(tv)-set(raw);diff=[(k,v,tv[k]) for k,v in raw.items() if k in tv and v!=tv[k]]
 print(k,len(raw),len(tv),'missing',len(missing),list(missing)[:5],'extra',len(extra),list(extra)[:5],'diff',diff[:5])
 results[k]=dict(url=url,sha256=hashlib.sha256(f.read_bytes()).hexdigest(),sameSourceFamilyAsCEC=True,exactVotes=sum(k in tv and v==tv[k] for k,v in raw.items()),missing=sorted(missing),extra=sorted(extra),differences=diff)
Path('taiwanvotes-crosscheck.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
