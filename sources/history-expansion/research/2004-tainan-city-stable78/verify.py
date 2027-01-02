import json,hashlib,tarfile,zipfile,io,re,subprocess,collections,pathlib
J=lambda p:json.load(open(p)); B=lambda p:pathlib.Path(p).read_bytes(); H=lambda b:hashlib.sha256(b).hexdigest()
P=J('reports/research-handoffs/20270101-2005-tainan-city-stable-three-ballots255/proof.json'); t=tarfile.open(P['originals']['file']); l=tarfile.open(P['laterArchive']); s=J(P['ref2004']['file']);s.pop('tainanCity2004Stable78Reference'); s8=J(P['ref2008']['file']); G=J(P['geometry']['file']); L=J(P['geometry']['sameOfficialReference2008']['file']); proof=J('reports/research-handoffs/20270102-2004-tainan-city-stable78/proof.json'); rawarch=tarfile.open(proof['ancillaryArchive']['file']);assert H(B(proof['ancillaryArchive']['file']))==proof['ancillaryArchive']['sha256'];neworiginals={x['file']:rawarch.extractfile(x['file']).read() for x in proof['ancillaryArchive']['members']};assert all(H(neworiginals[x['file']])==x['sha256'] and len(neworiginals[x['file']])==x['bytes'] for x in proof['ancillaryArchive']['members']);b=json.loads(subprocess.check_output(['node','-e',"const C=require('./history-village-core.js'),G=require('./assets/village-geography.json'),s=require('./assets/village-elections/2004-legislative-regional/10021.json'),fs=require('fs');delete s.tainanCity2004Stable78Reference;const p=C.shardGeometrySelection(G,s),f=p.files.flatMap(x=>JSON.parse(fs.readFileSync(x))),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f),l=C.displayLocations(s,p,f,m,g,G);console.log(JSON.stringify({matched:[...m].map(([i,v])=>[i,v.id]),locations:[...l].map(([i,v])=>[i,v.id])}))"]))
by4={u['id']:u for u in s['units']};by8={(u['townOfficial'],u['nameOfficial']):u for u in s8['units']};names={u['id']:u['nameOfficial'] for u in s['units']}
assert H((json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n').encode())==P['ref2004']['sha256'] and H(B(P['ref2008']['file']))==P['ref2008']['sha256'] and H(B(P['geometry']['file']))==P['geometry']['sha256'] and H(B(P['geometry']['sameOfficialReference2008']['file']))==P['geometry']['sameOfficialReference2008']['sha256']
assert H(B(P['originals']['file']))==P['originals']['sha256'] and H(B(P['laterArchive']))==P['laterSHA256']
arch={f['file']:f for f in P['raw']}
def prior(f):
 x=t.extractfile(f).read();assert H(x)==arch[f]['sha256'];return x
def source(s):return [r for arr in s.values() for r in arr]
tk=source(json.loads(prior('ref2004-tickets-L.json')));pf=source(json.loads(prior('ref2004-profiles-L.json')));pd=source(json.loads(prior('ref2004-profiles-D.json')));dt=source(json.loads(neworiginals['ref2004-tickets-D.json']))
key=lambda r:':'.join(r[x] for x in ('prv_code','city_code','area_code','dept_code','li_code'))
stkeys=['registered_voters','ballots_cast','valid_votes','invalid_votes']; srckeys=['votable_population','vote_ticket','valid_ticket','invalid_ticket']; num={u['id']:int(u['number']) for u in s['candidates']}
tks=collections.defaultdict(dict); pfs={}; sums=collections.defaultdict(collections.Counter); ss=collections.defaultdict(collections.Counter)
for r in tk:
 if r['li_code']!='0000' and r['tbox_no']=='0000':assert r['cand_no'] not in tks[key(r)];tks[key(r)][r['cand_no']]=r['ticket_num']
for r in pf:
 if r['li_code']!='0000' and r['tbox_no']=='0000':assert key(r) not in pfs;pfs[key(r)]=r
assert set(tks)==set(pfs)==set(by4)
for u in s['units']:
 k=u['id'];v={num[c]:n for c,n in u['votes']};p=pfs[k]; assert v==tks[k] and p['area_name']==u['nameOfficial'] and dict(zip(stkeys,[p[x] for x in srckeys]))==u['statistics']; assert sum(v.values())==u['statistics']['valid_votes'];sums[k.rsplit(':',1)[0]].update(v);ss[k.rsplit(':',1)[0]].update(u['statistics'])
parents=collections.defaultdict(dict)
for r in dt: parents[key(r).rsplit(':',1)[0]][r['cand_no']]=r['ticket_num']
assert sums==parents
for r in pd: assert ss[key(r).rsplit(':',1)[0]]==dict(zip(stkeys,[r[x] for x in srckeys]))
print('All CEC',len(by4),sum(len(x) for x in tks.values()), len(pfs)*4,len(parents))
def ris(zb):
 z=zipfile.ZipFile(io.BytesIO(zb)); raw=z.read(z.namelist()[0]); out={}
 for line in raw.splitlines():
  if not re.match(rb'\d{11}',line):continue
  code=line[:11].decode(); tail=line[11:].decode('big5hkscs',errors='replace').strip(' ,\t\u3000')
  if tail.startswith(code[:8]):tail=tail[8:].strip(' ,\t\u3000')
  assert code not in out;out[code]=tail
 return out
r0=ris(neworiginals['ris9301.zip']); checks=[('ris9301.zip',r0)]
for i in range(12):name='ris%d.zip'%i;checks.append((name,ris(prior(name))))
for f in sorted(x for x in l.getnames() if x.endswith('.zip')):checks.append((f,ris(l.extractfile(f).read())))
print('RIS periods',len(checks))
# Exact official reform crosswalk (no alias expansion).
cross=subprocess.check_output(['pdftotext','-layout','-','-'],input=prior('crosswalk.pdf')).decode()
cw={}
for line in cross.splitlines():
 m=re.match(r'\s*(67000\d{3})\s+(\d{3})\s+臺南市(\S+)\s+(\S+)\s+(10021\d{3})\s+(\d{3})\s+臺南市(\S+)\s+(\S+)\s*$',line)
 if m:
  new,n,town,nm,old,o,ot,on=m.groups()
  if town==ot and nm==on: cw[old+o]=(new+n,town,nm)
east=neworiginals['east.html'].decode('utf8');assert '民國95年1月9日重新調整，將關聖里劃分為關聖、文聖、南聖3里' in east and '民國99年7月27日中興、復國里併入後甲里' in east
gm={f['id']:f for f in G};lm={f['id']:f for f in L};oldm=dict(b['matched']);oldl=dict(b['locations']);heldEast={'關聖里','中興里','復國里','後甲里'};rows=[]
for u in s['units']:
 if u['townOfficial']!='東區' or u['nameOfficial'] in heldEast:continue
 fs=[f for f in L if f['townId']==u['townCode'] and f['nameOfficial']==u['nameOfficial']]
 assert len(fs)==1
 f=fs[0];code=f['id'];assert code not in gm and u['id'] not in oldm and u['id'] not in oldl and u['sourceCode'] is None
 v=by8[(u['townOfficial'],u['nameOfficial'])];assert s8['historicalReferenceScope']['unitCodes'][v['id']]==code and v['townCode']==u['townCode']
 new,town,nm=cw[code];assert (town,nm)==(u['townOfficial'],u['nameOfficial'])
 for name,r in checks:
  k=new if name in ['99-11.zip','101-12.zip'] else code
  assert r.get(k)==u['nameOfficial'],(name,k,r.get(k),u['nameOfficial'])
 rows.append({'id':u['id'],'code':code,'town':u['townOfficial'],'name':u['nameOfficial'],'postReformCode':new,'ref2008Id':v['id'],'kind':'new-render'})
assert len(rows)==41
for q in P['rows']:
 if q['ref2004Id'] not in oldl:continue
 u=by4[q['ref2004Id']];assert u['id'] not in oldm and q['code']==oldl[u['id']] and gm[q['code']]==lm[q['code']]
 assert r0[q['code']]==q['name']; new,town,nm=cw[q['code']];assert (new,town,nm)==(q['postReformCode'],q['town'],q['name'])
 for name,r in checks:
  k=new if name in ['99-11.zip','101-12.zip'] else q['code']
  assert r.get(k)==q['name'],(name,k,r.get(k),q['name'])
 rows.append({'id':u['id'],'code':q['code'],'town':q['town'],'name':q['name'],'postReformCode':new,'ref2008Id':q['ref2008Id'],'kind':'location-upgrade'})
assert len(rows)==78
print('Proven',collections.Counter(x['kind'] for x in rows))
assert rows==proof['rows']
