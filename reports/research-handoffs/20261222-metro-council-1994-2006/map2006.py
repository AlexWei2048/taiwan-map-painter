import csv,json,re,glob,zipfile,collections as C,hashlib
from pathlib import Path
P=Path('/tmp/isl1288/main');r=json.load(open('adjudication.json'));rows=[x for x in r['accepted']if x['year']==2006 and x['countyCode']=='64000'];by=C.defaultdict(list)
for x in rows:by[x['town']].append(x)
rs=[];pins=[]
for f in sorted(glob.glob('/tmp/isl2004/ris-*.zip')):
 b=Path(f).read_bytes();z=zipfile.ZipFile(f);d={}
 for l in z.read(z.namelist()[0]).decode('cp950','replace').splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m;k,n=m.groups();assert k not in d;d[k]=n.strip()
 rs.append(d);pins.append([Path(f).name,hashlib.sha256(b).hexdigest(),len(b)])
assert len(rs)==13
mayor=list(csv.reader(open('/tmp/islcitymayor/2006-elbase.csv',encoding='utf-8-sig')));mt={tuple(x[:4]):x[5]for x in mayor if x[0]=='02' and x[4]=='0000'};mn=C.defaultdict(set)
for x in mayor:
 if x[0]=='02'and x[4]!='0000':mn[mt[tuple(x[:4])]].add(x[5])
prev=json.load(open(P/'assets/village-elections/2002-mayor-regional/64000.json'));tc={u['townOfficial']:u['townCode']for u in prev['units']};f=P/'assets/village-history/2011-01-01/64000-2008-reference.json';features={x['id']:x for x in json.load(open(f))};mapped={};held={}
for t,us in by.items():
 tid=tc[t];d={k:n for k,n in rs[0].items()if k.startswith(tid)};names=[x['name']for x in us]
 if not d or any({k:n for k,n in x.items()if k.startswith(tid)}!=d for x in rs) or len(names)!=len(set(names))or set(names)!=set(d.values())or set(names)!=mn[t]:held[t]='complete roster mismatch or unstable';continue
 v={}
 for r0 in us:
  fid=next(k for k,n in d.items()if n==r0['name']);ft=features.get(fid)
  if not ft or ft['townId']!=tid or ft['townOfficial']!=t or ft['nameOfficial']!=r0['name']:break
  v[':'.join(r0['key'])]=fid
 if len(v)!=len(names):held[t]='reference feature missing';continue
 mapped.update(v)
print(len(mapped),held);json.dump({'mapped':mapped,'held':held,'risPins':pins,'mayorRosterSHA256':hashlib.sha256(Path('/tmp/islcitymayor/2006-elbase.csv').read_bytes()).hexdigest()},open('map2006.json','w'),ensure_ascii=False,indent=2)
