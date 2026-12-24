"""Pass a cache directory with ris-*.zip and 6?000.pdf. Use --fetch for missing originals."""
import sys,json,pathlib,hashlib,zipfile,re,collections,subprocess,urllib.request
cache=pathlib.Path(sys.argv[1])
cache.mkdir(exist_ok=True,parents=True)
def source(name,url,h):
 p=cache/name
 if not p.exists() and '--fetch' in sys.argv:
  with urllib.request.urlopen(url,timeout=40) as r:p.write_bytes(r.read())
 assert hashlib.sha256(p.read_bytes()).hexdigest()==h
 return p
def read(p):return json.loads(pathlib.Path(p).read_bytes())
folder='reports/research-handoffs/'
snap=[]
for _,url,f,h,*_ in read(folder+'20261224-president2004-broad-ris-reference/proof.json')['sourcePins']:
 z=zipfile.ZipFile(source(f,url,h));d=collections.defaultdict(dict)
 for l in z.read(z.namelist()[0]).splitlines():
  k,n=re.fullmatch(rb'(\d{11})(?:,\d{8},|,)?([^,]*),?',l.strip()).groups()
  assert k.decode() not in d[k.decode()[:8]]
  d[k.decode()[:8]][k.decode()]=n.replace(b'\xa1\x40',b'').strip()
 snap.append(d)
assert len(snap)==13
stable={t:x for t,x in snap[0].items() if all(d[t]==x for d in snap)}
pairs=collections.defaultdict(list)
for c,p in read(folder+'20261222-2010-five-metro-mayor/merger-crosswalk-index.json').items():
 pdf=source(c+'.pdf',p['url'],p['sha256'])
 text=subprocess.check_output(['pdftotext','-layout',str(pdf),'-']).decode()
 for l in text.splitlines():
  r=l.split()
  if len(r)==8 and re.fullmatch(r'\d{11}',r[4]+r[5]):pairs[r[4]+r[5]].append(r)
out={}
for co in ['10001','10006','10011','10012']:
 def get(y):return read('assets/village-elections/'+y+'-regional/'+co+'.json')
 a,b,c=map(get,['1994-governor','1994-provincial-council','2004-legislative'])
 g={u['id']:u for u in read('assets/village-history/2011-01-01/'+co+'-2008-reference.json')}
 for t in sorted(set(x['townCode'] for x in a['units'])&set(stable)):
  def units(s):return [u for u in s['units'] if u['townCode']==t]
  def names(s):return collections.Counter(u['nameOfficial'] for u in units(s))
  if names(a)!=names(b) or len(names(a))!=len(stable[t]) or max(names(a).values())!=1:continue
  if any(u['unitType']!='village' for s in (a,b) for u in units(s)):continue
  hits=[]
  for k,v in sorted(stable[t].items()):
   n=v.decode('cp950','replace')
   if n not in names(a) or len(pairs[k])!=1 or k not in g:continue
   nt,nv,area,nm,ot,ov,old,on=pairs[k][0];f=g[k]
   if not (n==on==f['nameOfficial'] and old==f['countyOfficial']+f['townOfficial'] and nt+nv==f['geoOriginalId'] and nm==f['geoNameOfficial']==n[:-1]+'里' and n.endswith('村') and f['townId']==t and f['d']):continue
   us=[next(u for u in units(s) if u['nameOfficial']==n) for s in (a,b)]
   if any(u['id'] in s['historicalReferenceScope']['unitCodes'] for s,u in zip((a,b),us)):continue
   if not all(u['countyOfficial']+u['townOfficial']==old and u['verification']=='source_and_parent_reconciled' for u in us):continue
   dec=[u for u in units(c) if u['nameOfficial']==n and c['historicalReferenceScope']['unitCodes'].get(u['id'])==k]
   if len(dec)!=1:continue
   hits.append([k,n,nt+nv,*[u['id'] for u in us]])
  if hits and len(hits)>=len(stable[t])-2:out[t]=hits
print(len(out),sum(map(len,out.values())),list(out))
data=json.dumps({r[0]:r[1:] for rows in out.values() for r in rows},ensure_ascii=False,separators=(',',':'))
if '--write' in sys.argv:(cache/'conversions94.json').write_text(data)
else:assert 'const conversions94=Object.freeze('+data+');' in pathlib.Path('history-village-core.js').read_text()
