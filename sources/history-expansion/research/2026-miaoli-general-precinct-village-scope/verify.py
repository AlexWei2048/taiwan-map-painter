"""python verify.py stats.csv.gz mayor-votes.csv.gz [--write]"""
import collections as C, csv, gzip, hashlib, io, json, pathlib, re, sys, unicodedata as U, xml.etree.ElementTree as E, zipfile
p=pathlib.Path(__file__).resolve().parent
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
P='{urn:oasis:names:tc:opendocument:xmlns:text:1.0}'
def txt(c,tag): return ''.join(e.text or '' for e in c.iter(tag)).strip()
def xml(f,n): return E.fromstring(zipfile.ZipFile(f).read(n))
def rows(f): return csv.DictReader(io.StringIO(gzip.decompress(pathlib.Path(f).read_bytes()).decode()))
def nbr(s): return re.sub(r'[鄰\s]','',U.normalize('NFKC',s)).replace('、',',')
early={}
for i,r in enumerate(next(xml(p/'early.ods','content.xml').iter(T+'table')).iter(T+'table-row'),1):
 a=[''.join(''.join(e.itertext()) for e in c.iter(P+'p')).strip() for c in r]
 m=re.fullmatch(r'苗栗縣(.+)第([0-9]{4})投開票所',a[0])
 if m:
  k=int(m[2]); assert k not in early; early[k]=(m[1],a[3],a[4],i)
reg={}; settlements=C.Counter()
for ti,table in enumerate(xml(p/'amended.docx','word/document.xml').iter(W+'tbl'),1):
 town=None; saved=None
 for ri,r in enumerate(table.findall(W+'tr'),1):
  cells=r.findall(W+'tc'); a=[txt(c,W+'t') for c in cells]
  if len(a)==1:
   if re.fullmatch(r'[\u3400-\u9fff]{2,4}[市鎮鄉]',a[0]): town=a[0]; saved=None
   continue
  if not a[0].isdigit(): continue
  assert len(a)==9 and town and a[4]
  n=int(a[0]); assert n not in reg
  if a[3]: saved=a[3]; method='printed'
  else:
   assert n in {501,503} and saved and cells[3].find(f'{W}tcPr/{W}vMerge') is not None
   method='docx_vertical_merge'
  settlements[town,saved]+=1
  reg[n]=dict(station=f'{n:04}',town=town,village=saved,neighbors_raw=a[4],table=ti,row=ri,cell_method=method)
assert set(reg)==set(early)==set(range(1,509))
assert all(reg[i]['town']==early[i][0] for i in reg)
diff=[]
for n,r in reg.items():
 t,v,nei,er=early[n]
 if (r['village'],nbr(r['neighbors_raw']))!=(v,nbr(nei)):
  diff.append(dict(station=r['station'],town=t,early_village=v,early_neighbors=nei,early_row=er,amended_village=r['village'],amended_neighbors=r['neighbors_raw']))
assert len({r['town'] for r in reg.values()})==18
total=C.Counter(); report=C.defaultdict(C.Counter); obs={}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
for s in rows(sys.argv[1]):
 if s['county_code']!='10005' or s['office']!='mayor':continue
 n=int(s['station']); r=reg[n]; assert n not in obs and r['town']==s['town_name']
 z={f:int(s[f]) for f in fields}
 assert z['registered_voters']>=z['ballots_cast']==z['valid_votes']+z['invalid_votes']
 obs[n]=z['valid_votes']; report[r['town'],r['village']].update(z);total.update(z)
assert set(obs)==set(reg)
expected=[446401,290239,284378,5861]; assert [total[f] for f in fields]==expected
v=C.defaultdict(C.Counter)
for s in rows(sys.argv[2]):
 n=int(s['station']); r=reg[n]
 assert r['town']==s['town_name'] and s['office']=='mayor' and s['county_code']=='10005' and s['candidate_id'] not in v[n]
 v[n][s['candidate_id']]=int(s['votes'])
assert set(v)==set(reg)
for n,r in reg.items():
 assert len(v[n])==2 and sum(v[n].values())==obs[n]
 report[r['town'],r['village']].update(v[n])
scope=[reg[n] for n in sorted(reg)]
derived=[dict(town=t,village=w,stations=settlements[t,w],**r) for (t,w),r in sorted(report.items())]
assert all(r['valid_votes']==r['mayor:10005:001']+r['mayor:10005:002'] for r in derived)
checks=dict(stations=len(reg),villages=len(derived),towns=18,scope_differences=diff,county_totals=dict(total),input_hashes=[hashlib.sha256(pathlib.Path(x).read_bytes()).hexdigest() for x in sys.argv[1:3]],original_hashes={f:hashlib.sha256((p/f).read_bytes()).hexdigest() for f in ['early.ods','amended.docx','final.pdf']})
for f,value in [('general-precinct-scope.json',scope),('mayor-village-rollup.json',derived),('crosscheck.json',checks)]:
 b=(json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()
 if '--write' in sys.argv: (p/f).write_bytes(b)
 else: assert (p/f).read_bytes()==b
print('PASS',checks)
