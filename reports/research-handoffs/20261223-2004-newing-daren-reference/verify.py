"""Replay source pins, split notice, administrative crosswalk and exact reference joins."""
import hashlib,json,pathlib,re,subprocess,sys
root=pathlib.Path(__file__).resolve().parents[3]
files=pathlib.Path(sys.argv[1])
p=json.loads(pathlib.Path(__file__).with_name('proof.json').read_text())
read=lambda f:json.loads((root/f).read_text())
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
for k,n in [('newingChange2005','newing-2005-changes.pdf'),('tainan2010Crosswalk','tainan-2010-crosswalk.pdf')]:
 assert sha(files/n)==p['sources'][k]['sha256'],k
t=subprocess.check_output(['pdftotext','-layout',str(files/'newing-2005-changes.pdf'),'-']).decode()
assert '新東里' in t and '由王公里分割' in t
t=subprocess.check_output(['pdftotext','-layout',str(files/'tainan-2010-crosswalk.pdf'),'-']).decode()
cross={}
for line in t.splitlines():
 m=re.search(r'67000010\s+(\d{3})\s+臺南市新營區\s+(\S+)\s+10011010\s+(\d{3})\s+臺南縣新營市\s+(\S+)',line)
 if m:
  a,n,b,o=m.groups();assert a==b and n==o and o not in cross;cross[o]='10011010'+b
assert len(cross)==29
n=0
for co,x in p['scopes'].items():
 gfile=root/f'assets/village-history/2011-01-01/{co}-2008-reference.json'
 assert sha(gfile)==x['geometrySHA256']
 G={u['id']:u for u in json.loads(gfile.read_text())}
 s=read(f'assets/village-elections/2004-president-regional/{co}.json');U={u['id']:u for u in s['units']}
 d=read(f'assets/village-elections/2004-legislative-regional/{co}.json');L={u['id']:u for u in d['units']}
 for id,m in x['matches'].items():
  u=U[id];g=G[m['mapId']];l=L[m['decRosterId']]
  assert u['nameOfficial']==g['nameOfficial']==l['nameOfficial']==m['name'] and u['townCode']==g['townId']==l['townCode']==x['townCode']
  assert [v[1] for v in u['votes']]==m['votes'] and s['historicalReferenceScope']['unitCodes'][id]==m['mapId']
  assert m['referenceOnly']
  if co=='10011':assert cross[m['name']]==m['mapId']
  n+=1
 assert all(u['id'] not in s['historicalReferenceScope']['unitCodes'] for u in s['units'] if u['townOfficial']==x['town'] and u['nameOfficial'] in x['held'])
assert n==30
print('30 exact reference-only joins; no vote or legal boundary advancement')
