import json,gzip,tarfile,csv,io,collections,glob,hashlib
read=lambda p:json.load(open(p))
dir='sources/history-expansion/research/2026-taoyuan-ordinary-ris-cec-official-code-1058/'
P=read(dir+'evidence.json')
ro=read(dir+'roster.json');towns={t['deptCode']:t['deptName'] for t in ro['depts']}; roster={(t['deptName'],v['liName']):'68000'+t['deptCode']+v['liCode'] for t in ro['depts'] for v in t['lis']}
scope={}; globalScope=collections.defaultdict(list)
for t in read(dir+'scope.json')['depts']:
 for v in t['lis']:
  k=(towns[t['deptCode']],v['liName']);scope[k]=v
  for a in v['tboxs']:globalScope[a['tboxNo']].append((k,a['ScopeLiName']))
ris={m:{} for m in ['11509','11510','11511']};pre=P
for e in pre['risOriginalArchives']:
 raw=open(e['archivePath'],'rb').read();assert hashlib.sha256(raw).hexdigest()==e['archiveSHA256'];rb=gzip.decompress(raw);assert hashlib.sha256(rb).hexdigest()==e['rawSHA256'];b=rb.decode();m=e['name'][:5]
 if m=='11509':
  for l in b.splitlines():
   if l.startswith('68000'):
    r=l.split(',');ris[m][r[0]]=r
 else:
  for x in json.loads(b)['responseData']:
   if x['district_code'].startswith('68000'):ris[m][x['district_code']]=[x['statistic_yyymm'],x['site_id'],x['village']]
print(len(roster),[len(x) for x in ris.values()])
out={}
for o,src,archive in [('mayor','mayor','official-scope-and-original-village-csv.tar.gz'),('council','regional-council','original-village-csv.tar.gz')]:
 p='sources/history-expansion/research/2026-taoyuan-'+src+'-village-returns/'
 d=read('assets/village-elections/2026-'+o+'-regional/68000.json')
 tv=collections.defaultdict(dict);b=tarfile.open(p+archive).extractfile('raw/tv.csv').read()
 for x in csv.DictReader(io.StringIO(b.decode('utf-8-sig'))):
  k=(x['鄉鎮市區'],x['村里']);n=x['號次'];assert n not in tv[k];tv[k][n]=int(x['得票數'].replace(',',''))
 st=json.load(gzip.open(p+'station-statistics.json.gz'));station={x['station']:x for x in st};assert len(station)==len(st)==1479
 cand={x['id']:str(x['number']) for x in d['candidates']};ac=[];hold=[]
 for u in d['units']:
  k=u['townOfficial'],u['nameOfficial'];r=roster.get(k);s=scope.get(k);why=[]
  if not r or not s:why.append('name_scope')
  else:
   if ris['11509'].get(r)!=[r,r[:8],k[1]] or any(ris[m].get(r)!=[m,'桃園市'+k[0],k[1]] for m in ['11510','11511']):why.append('ris')
   if r!=u['referenceMapId'] or r[-3:]!=s['liCode']:why.append('alias_or_code')
   if sorted(a['tboxNo'] for a in s['tboxs'])!=sorted(u['stationIds']):why.append('station_set')
   if any(globalScope[a['tboxNo']]!=[(k,k[1])] for a in s['tboxs']):why.append('cross_scope')
  if tv[k]!={cand[i]:v for i,v in u['votes']}:why.append('original_vote')
  rows=[station[x] for x in u['stationIds']]
  if any((x['town'],x['village'],x['contestId'])!=(*k,u['contestId']) for x in rows):why.append('original_scope')
  if any(sum(x['statistics'][f] for x in rows)!=n for f,n in u['statistics'].items()):why.append('stats')
  if why:hold.append([u['id'],why])
  else:ac.append([u['id'],r,'not_in_source_pending',u['stationIds']])
  if not why:assert u['sourceCode']==r and u['sourceCodeStatus']=='official_ris_election_period_corroborated'
  else:assert u['sourceCode'] is None
 print(o,len(ac),sum(len(x[3]) for x in ac),len(hold),collections.Counter(y for x in hold for y in x[1]),hold[:20]);out[o]={'accepted':ac,'holds':hold}
for o,d in out.items():
 assert d['accepted']==P['ballots'][o]['acceptedRows'] and d['holds']==P['ballots'][o]['heldRows']
print('PASS original source replay')
